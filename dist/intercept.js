import {angleDiff,approach,clamp,relativeTo,recordTrail} from './geometry.js';
import {newOpponent,flyOpponent} from './opponents.js?v=intercept-3-physics';

export const INTERCEPTORS={
  mig25:{name:'МиГ-25',call:'FOXBAT',rockets:4,store:'Гром',radar:410,missileSpeed:1.32,missileTurn:.85,missileLife:5.7,
    speedScale:1.47,power:1.30,handling:.78,turnDrag:2.6,rollAccel:43,rotate:255,mass:31500,wing:61.4,maxThrust:270000,cd0:.022,k:.105,maxMach:2.8,maxG:4.5,wingLimit:6,climbLow:105,climbHigh:45},
  f15c:{name:'F-15C',call:'EAGLE',rockets:6,store:'Стрела',radar:525,missileSpeed:1.10,missileTurn:1.25,missileLife:4.7,
    speedScale:1.22,power:1.15,handling:1.12,turnDrag:.8,rollAccel:51,rotate:248,mass:18800,wing:56.5,maxThrust:210000,cd0:.022,k:.075,maxMach:2.5,maxG:9,wingLimit:10,climbLow:95,climbHigh:40}
};
export const FIELD={x:416,z:408,length:182,width:25};
export const LEVEL_METRES=25000;

// The sortie compresses vertical distances above the airfield into the playable world.
const METRES=3.048;
export const MAP_METRES=20; export const KNOT=.514444; export const G=9.80665;
// ISA-inspired density profile with continuous joins; engine performance is game-tuned.
export function atmosphere(h){
  if(h<11000){const t=288.15-.0065*h;return {rho:1.225*(t/288.15)**4.25588,sound:Math.sqrt(1.4*287.05*t)};}
  if(h<20000)return {rho:.36391*Math.exp(-(h-11000)/6341.6),sound:295.07};
  const t=216.65+.001*(h-20000);return {rho:.08803*(t/216.65)**-35.16,sound:Math.sqrt(1.4*287.05*t)};
}
export function layerHeight(metres){
  const k=METRES+45,b=METRES*85-metres;
  return (-b+Math.sqrt(b*b+4*k*metres*85))/(2*k);
}
export function sortieAltitude(p){
  const h=Math.max(0,p.alt-p.raid.groundEye);
  return h*(METRES+45*h/(h+85));
}
export function sortieClimbRate(p){
  return p.raid.onGround?0:p.speed*KNOT*Math.sin(p.pathPitch);
}
export function levelAirfield(heights){
  const {x,z,length}=FIELD,level=heights[(z+length/2)*1024+x];
  for(let dz=-37;dz<=length+37;dz++)for(let dx=-56;dx<=56;dx++){
    const blend=clamp(1-Math.max(0,Math.abs(dx)-35,-dz-16,dz-length-16)/20,0,1);
    const i=(z+dz)*1024+x+dx;heights[i]=Math.round(heights[i]+(level-heights[i])*blend);
  }
}
function sector(p,point){
  const d=angleDiff(Math.atan2(point.x-p.x,point.z-p.z),p.trackYaw);
  if(Math.abs(d)<.32)return 'прямо по курсу';
  if(Math.abs(d)>2.52)return 'позади';
  return d<0?'слева от курса':'справа от курса';
}
export function report(p,text){
  const r=p.raid;
  r.message=text;r.transmission++;r.sentAt=r.elapsed;
  p.emit('awacs',text);
}
function radarFix(p){
  const r=p.raid,b=r.bomber;
  r.fix={x:b.x,z:b.z,alt:b.alt,time:p.time};
}
export function beginIntercept(p){
  const airframe=INTERCEPTORS[p.interceptAircraft],strip={...FIELD,alt:p.heightAt(FIELD.x,FIELD.z)};
  const groundEye=strip.alt+3,level=groundEye+layerHeight(LEVEL_METRES);
  Object.assign(p,{airframe,x:strip.x,z:strip.z+4,alt:groundEye,clearance:3,
    pitch:0,pathPitch:0,aoa:3.4,speed:0,throttle:0,thrust:0,rockets:airframe.rockets,fireWait:7});
  const r=p.raid={strip,groundEye,level,onGround:true,qualified:false,director:false,ignorePull:false,
    elapsed:0,stage:0,transmission:0,sentAt:0,message:'',nextCall:12,altitudeBand:0,borderCall:0,escortCall:false,defenseCall:false};
  const b=newOpponent(p,0);
  Object.assign(b,{role:'bomber',runner:true,x:strip.x+55,z:strip.z+(p.interceptAircraft==='mig25'?7000:9500),alt:level+3,
    heading:0,pitch:0,bank:0,speed:11,hp:100,attackWait:Infinity,decoys:2,reactAt:null,state:'egress',timer:0});
  r.bomber=b;const leg=10500;
  p.exit={leader:b,x:b.x,z:b.z+leg,leg,remaining:leg};
  p.bots=[b,...[-1,1].map((s,i)=>{
    const wing=newOpponent(p,i+1);
    return Object.assign(wing,{role:'escort',runner:false,side:s,station:s,x:b.x+s*56,z:b.z-36-i*20,alt:b.alt+9*s,
      heading:0,pitch:0,bank:0,speed:b.speed,decoys:1,defending:false,attackWait:3+i*2,state:'escort'});
  })];
  for(const enemy of p.bots)Object.assign(enemy,relativeTo(enemy,p));
  radarFix(p);r.message='Полоса свободна. Shift — разгон, затем W для отрыва.';r.transmission=1;
}
export function rollOnRunway(p,dt,keys){
  const r=p.raid,a=p.airframe,thrust=keys.has('ShiftLeft')||keys.has('ShiftRight');
  p.boost=thrust&&p.enginePowered;p.braking=keys.has('KeyX');
  const v=p.speed*KNOT,q=.5*1.225*v*v;
  const drag=q*a.wing*.045,rolling=.022*Math.max(0,a.mass*G-q*a.wing*.45);
  const thrustForce=p.boost?a.maxThrust:0;
  const accel=(thrustForce-drag-rolling)/a.mass-(p.braking?4:0);
  p.speed=clamp(p.speed+accel/KNOT*dt,0,a.rotate+125);
  p.throttle=p.boost?510:0;p.thrust=p.boost?48:0;p.flapAngle=18;
  p.rear=keys.has('KeyC');p.z+=p.speed*KNOT*dt/MAP_METRES;
  const pull=keys.has('KeyW')||(p.touchStick?.y??0)>.22||(p.pointerAim?.pitch??0)>.04;
  if(p.speed>=a.rotate&&pull){
    r.onGround=false;r.stage=1;r.director=p.profile==='arcade';r.ignorePull=true;
    p.pitch=.16;p.pathPitch=.075;p.aoa=8;p.throttle=520;p.thrust=65;p.lowSpeed=false;
    report(p,r.director?'Отрыв. Держу набор до 25 км. H — отключить помощь.':'Отрыв. Набери 25 км. H включает помощь в наборе.');
  }else if(p.z>r.strip.z+r.strip.length){p.finish(false,'runway');}
}
export function localContact(p,b){
  if(!p.raid)return true;
  return !p.raid.onGround&&b.range<=p.airframe.radar&&!b.occluded;
}
export function availableTarget(p,b){
  return localContact(p,b)&&(!p.raid||b.role!=='bomber'||p.raid.qualified);
}
export function toggleDirector(p){
  if(p.mode!=='live'||!p.raid||p.raid.onGround||p.wingLoss)return false;
  p.raid.director=!p.raid.director;
  p.emit('info',p.raid.director?'Помощь включена · эшелон 25 км':'Ручное управление');return true;
}
export function directorPitch(p,manualPitch,elevator){
  const r=p.raid;
  if(!r.director)return elevator;
  if(!manualPitch)r.ignorePull=false;
  if((manualPitch&&!(manualPitch>0&&r.ignorePull))||p.pointerAim||Math.abs(p.touchStick?.y??0)>.2){
    r.director=false;return elevator;
  }
  const h=sortieAltitude(p),a=p.airframe,v=Math.max(80,p.speed*KNOT);
  const thinning=clamp(h/25000,0,1);
  const climb=a.climbLow+(a.climbHigh-a.climbLow)*thinning;
  const desired=clamp((LEVEL_METRES+140-h)*.035,-60,climb);
  const pitch=Math.asin(clamp(desired/v,-.25,.25));
  return clamp((pitch-p.pathPitch)*3.2,-.7,.75);
}
function moveBomber(p,b,dt){
  b.z+=b.speed*dt;b.x+=Math.sin(p.time*.078)*3.2*dt;
  b.heading=Math.atan2(Math.sin(p.time*.078)*3.2,b.speed);
  b.bank=.10*Math.cos(p.time*.078);b.defenseWait=Math.max(0,b.defenseWait-dt);b.signal=Math.max(0,b.signal-dt);
  if(b.reactAt!==null){
    b.reactAt-=dt;
    if(b.reactAt<=0){
      b.reactAt=null;
      if(b.claimed&&b.decoys>0){
        b.decoys--;b.defenseWait=2.2;b.signal=1;p.shedPursuer(b);p.emit('botFlare',b);
        report(p,'Цель сбросила ловушки. Проверь захват.');
      }
    }
  }
  Object.assign(b,relativeTo(b,p));recordTrail(b,dt,.12,22);
}
function moveEscort(p,b,leader,dt){
  const station={x:leader.x+b.station*60,z:leader.z-55,alt:leader.alt+b.station*12};
  if(!b.defending && p.raid.qualified && leader.range<500){
    b.defending=true;b.state='pursue';b.timer=2;b.attackWait=1.8+Math.abs(b.slot);
  }else if(b.defending && leader.range>740 && !b.claimed){b.defending=false;b.state='escort';}
  if(b.defending){flyOpponent(p,b,dt);return;}
  const dx=station.x-b.x,dz=station.z-b.z,dh=station.alt-b.alt;
  b.x+=clamp(dx*.75,-36,36)*dt;b.z+=(leader.speed+clamp(dz*.75,-30,42))*dt;b.alt+=clamp(dh*.7,-15,15)*dt;
  b.heading=approach(b.heading,leader.heading,2,dt);b.bank=approach(b.bank,leader.bank,2,dt);b.pitch=approach(b.pitch,0,3,dt);
  b.speed=leader.speed;b.attackWait=4;b.occluded=false;Object.assign(b,relativeTo(b,p));recordTrail(b,dt,.11,20);
}
export function advanceIntercept(p,dt){
  const r=p.raid,b=r.bomber;
  moveBomber(p,b,dt);
  for(const jet of p.bots)if(jet!==b)moveEscort(p,jet,b,dt);
  p.exit.remaining=Math.max(0,p.exit.z-b.z);
  if(!p.exit.remaining){p.finish(false,'escape');return;}
  const h=sortieAltitude(p),remaining=p.exit.remaining/p.exit.leg;
  if(!r.qualified&&h>=LEVEL_METRES){
    r.qualified=true;r.stage=2;radarFix(p);
    report(p,'Эшелон 25 км занят. Бомбардировщик '+sector(p,b)+'.');
  }else if(!r.escortCall&&p.bots.some(j=>j.defending)){
    r.escortCall=true;report(p,'Два Су-30СМ вышли из строя для прикрытия цели.');
  }else if((remaining<.15&&r.borderCall<2)||(remaining<.38&&r.borderCall<1)){
    r.borderCall=remaining<.15?2:1;radarFix(p);report(p,'До границы '+Math.round(p.exit.remaining/b.speed)+' с. Цель '+sector(p,b)+'.');
  }else if(!r.qualified&&Math.floor(h/10000)>r.altitudeBand){
    r.altitudeBand=Math.floor(h/10000);report(p,'Прошёл '+r.altitudeBand*10+' км. Продолжай набор.');
  }else if(r.elapsed>=r.nextCall&&r.elapsed-r.sentAt>3){
    radarFix(p);const seconds=Math.ceil(p.exit.remaining/b.speed);
    const escorts=p.bots.filter(j=>j.role==='escort').length;
    const call=r.onGround?'Борт на полосе. Shift для разгона.':!r.qualified?'Группа '+sector(p,b)+'. Эшелон цели 25 км.':
      localContact(p,b)?'Цель в зоне бортового радара. Охранение: '+escorts+'.':'Обновляю отметку. Группа '+sector(p,b)+'.';
    report(p,call+' До границы '+seconds+' с.');
  }else return;
  r.nextCall=r.elapsed+15;
}

// Independent point-mass flight dynamics: SI forces, real seconds, no time dilation.
export function advanceInterceptor(p,dt,side,elevator,aileron=0){
  const a=p.airframe,h=sortieAltitude(p),{rho,sound}=atmosphere(h),v=Math.max(40,p.speed*KNOT),mach=v/sound;
  const q=.5*rho*v*v,qs=q*a.wing,weight=a.mass*G;
  const bankTarget=side*1.15;
  if(aileron){p.baseBank+=aileron*(a.name==='МиГ-25'?.7:1.45)*dt;p.freeBank=true;}
  else if(side||!p.freeBank){p.baseBank=approach(p.baseBank,bankTarget,a.handling*1.5,dt);p.freeBank=false;}
  if(p.roll){p.baseBank+=p.roll.side*1.5*dt;p.roll.t+=dt/4.2;if(p.roll.t>=1){p.roll=null;p.baseBank=0;}}
  p.bank=angleDiff(p.baseBank,0);
  const cb=Math.cos(p.bank),trim=Math.cos(p.pathPitch)/Math.max(.32,Math.abs(cb))*Math.sign(cb);
  const requested=trim+elevator*(a.maxG-1);
  const clTarget=clamp(requested*weight/Math.max(1,qs),-1.05,1.35);
  const oldCl=p.flightCL??clTarget;
  const cl=p.flightCL=approach(oldCl,clTarget,2.4*a.handling,dt);
  const lift=qs*cl;p.gLoad=lift/weight;p.peakG=Math.max(p.peakG,Math.abs(p.gLoad));
  p.aoa=cl/.095;p.highAoa=Math.abs(p.aoa)>12;p.stalled=Math.abs(clTarget)>=1.34&&v<230;
  p.highG=Math.abs(p.gLoad)>a.maxG;p.wingStress=clamp(p.wingStress+dt*(Math.abs(p.gLoad)>a.wingLimit?.32+.84*(Math.abs(p.gLoad)-a.wingLimit):-.53),0,1);
  const machLimit=1.03+(a.maxMach-1.03)*clamp(h/18000,0,1);
  const cd=a.cd0+a.k*cl*cl+.022*Math.exp(-((mach-1.02)**2)/.085)+.20*Math.max(0,mach-machLimit)**2+(p.braking?.065:0);
  const drag=qs*cd;
  const desiredMach=p.raid.director&&!p.raid.qualified?machLimit*.97:Math.min(machLimit*.90,1.65);
  const speedCommand=desiredMach*sound;
  const throttleCommand=!p.enginePowered?0:p.braking?.12:p.boost?1:clamp(.45+(speedCommand-v)*.012,.12,.96);
  p.engineFraction=approach(p.engineFraction??.65,throttleCommand,.8,dt);
  const lapse=.28+.72*Math.sqrt(rho/1.225);
  const thrust=a.maxThrust*lapse*p.engineFraction*(p.engineFire?.48:1);
  p.throttle=p.engineFraction*756;p.thrust=thrust/1000;
  const axial=(thrust-drag)/a.mass-G*Math.sin(p.pathPitch);
  const gammaDot=(lift*cb/weight-Math.cos(p.pathPitch))*G/v;
  const turnDot=lift*Math.sin(p.bank)/(a.mass*v*Math.max(.2,Math.cos(p.pathPitch)));
  p.speed=Math.max(20,(v+axial*dt)/KNOT);p.pathPitch=clamp(p.pathPitch+gammaDot*dt,-1.25,1.25);
  p.trackYaw=angleDiff(p.trackYaw+turnDot*dt,0);p.yaw=p.trackYaw;p.yawRate=turnDot;
  p.pitch=clamp(p.pathPitch+Math.atan(cl*.035),-1.4,1.4);
  p.lowSpeed=qs*1.35<weight;p.overspeed=mach>machLimit*1.04;
  p.flapAngle=approach(p.flapAngle,v<130?18:0,1.5,dt);
}
