import {angleDiff,approach,clamp,relativeTo,recordTrail} from './geometry.js';
import {newOpponent,flyOpponent} from './opponents.js?v=intercept-2-20261201';

export const INTERCEPTORS={
  mig25:{name:'МиГ-25',call:'FOXBAT',rockets:4,store:'Гром',radar:410,missileSpeed:1.32,missileTurn:.85,missileLife:5.7,
    speedScale:1.47,power:1.30,handling:.78,turnDrag:2.6,rollAccel:43,rotate:255,timeScale:.105,ceilingPitch:.20},
  f15c:{name:'F-15C',call:'EAGLE',rockets:6,store:'Стрела',radar:525,missileSpeed:1.10,missileTurn:1.25,missileLife:4.7,
    speedScale:1.22,power:1.15,handling:1.12,turnDrag:.8,rollAccel:51,rotate:248,timeScale:.085,ceilingPitch:.16}
};
export const FIELD={x:416,z:408,length:182,width:25};
export const LEVEL_METRES=25000;

// The sortie compresses vertical distances above the airfield into the playable world.
const METRES=3.048;
function layerHeight(metres){
  const k=METRES+45,b=METRES*85-metres;
  return (-b+Math.sqrt(b*b+4*k*metres*85))/(2*k);
}
export function sortieAltitude(p){
  const h=Math.max(0,p.alt-p.raid.groundEye);
  return h*(METRES+45*h/(h+85));
}
export function sortieClimbRate(p){
  const h=Math.max(0,p.alt-p.raid.groundEye);
  return (p.raid.onGround?0:p.airframe.timeScale)*p.speed/9*Math.sin(p.pathPitch)*(METRES+45*(1-(85/(h+85))**2));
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
  Object.assign(b,{role:'bomber',runner:true,x:strip.x+55,z:strip.z+1840,alt:level+3,
    heading:0,pitch:0,bank:0,speed:25,hp:100,attackWait:Infinity,decoys:2,reactAt:null,state:'egress',timer:0});
  r.bomber=b;const leg=2980;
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
  const accel=(p.boost?a.rollAccel:-7)-(p.braking?67:0);
  p.speed=clamp(p.speed+accel*dt,0,a.rotate+125);
  p.throttle=p.boost?510:0;p.thrust=p.boost?48:0;p.flapAngle=18;
  p.rear=keys.has('KeyC');p.z+=p.speed*dt/9;
  const pull=keys.has('KeyW')||(p.touchStick?.y??0)>.22||(p.pointerAim?.pitch??0)>.04;
  if(p.speed>=a.rotate&&pull){
    r.onGround=false;r.stage=1;r.director=p.profile==='arcade';r.ignorePull=true;
    p.pitch=.29;p.pathPitch=.19;p.aoa=9;p.throttle=520;p.thrust=65;p.lowSpeed=false;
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
  const thinning=clamp((sortieAltitude(p)-12000)/13000,0,1);
  const climbPitch=.40+thinning*(p.airframe.ceilingPitch-.40);
  const pitch=clamp((r.level+5-p.alt)*.006,-.30,climbPitch);
  return clamp((pitch-p.pathPitch)*2.65+(pitch-p.pitch)*.65,-.65,.84);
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
  if(!b.defending && !p.raid.onGround && leader.range<500 && p.alt>p.raid.level-160){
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
    r.borderCall=remaining<.15?2:1;radarFix(p);report(p,'До границы '+Math.round(p.exit.remaining/(b.speed*p.airframe.timeScale))+' с. Цель '+sector(p,b)+'.');
  }else if(!r.qualified&&Math.floor(h/10000)>r.altitudeBand){
    r.altitudeBand=Math.floor(h/10000);report(p,'Прошёл '+r.altitudeBand*10+' км. Продолжай набор.');
  }else if(r.elapsed>=r.nextCall&&r.elapsed-r.sentAt>3){
    radarFix(p);const seconds=Math.ceil(p.exit.remaining/(b.speed*p.airframe.timeScale));
    const escorts=p.bots.filter(j=>j.role==='escort').length;
    const call=r.onGround?'Борт на полосе. Shift для разгона.':!r.qualified?'Группа '+sector(p,b)+'. Эшелон цели 25 км.':
      localContact(p,b)?'Цель в зоне бортового радара. Охранение: '+escorts+'.':'Обновляю отметку. Группа '+sector(p,b)+'.';
    report(p,call+' До границы '+seconds+' с.');
  }else return;
  r.nextCall=r.elapsed+15;
}
