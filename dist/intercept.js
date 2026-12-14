import {angleDiff,approach,clamp,relativeTo,recordTrail} from './geometry.js?v=camera-4';
import {newOpponent,flyOpponent,closingShot} from './opponents.js?v=pace-71';
import {AFTERBURNER_THRESHOLD} from './pilot-assist.js?v=flight-horizon-47';

import {METRES_PER_MAP_UNIT,sortieAltitude,climbAirspeed,climbPath,densityRatio} from './interceptor-physics.js?v=damage-68';
export {sortieAltitude,sortieClimbRate} from './interceptor-physics.js?v=damage-68';

export const INTERCEPTORS={
  mig25:{name:'МиГ-25',call:'FOXBAT',rockets:4,store:'Р-40',radar:2850,engagementRange:1930,
    speedScale:1.08,handling:.78,rollAccel:8.1,rotate:205,liftSpeed:340,maxThrust:22.3,
    profileDrag:3.28,inducedDrag:.93,climbSpeed:465,speedGain:.022,climbLow:145,climbHigh:43,climbAngle:.37,stall:18.2,liftSlope:.316,thrustFloor:.148},
  f15c:{name:'F-15C',call:'EAGLE',rockets:6,store:'AIM-120C',radar:3250,engagementRange:1820,
    speedScale:.98,handling:1.12,rollAccel:8.5,rotate:185,liftSpeed:309,maxThrust:23.1,
    profileDrag:3.1,inducedDrag:.88,climbSpeed:420,speedGain:.019,climbLow:154,climbHigh:31,climbAngle:.42,stall:21,liftSlope:.30}
};
// These high-altitude variants exist only in this arcade mission.
for(const [id,name,call,store,vector] of [
  ['su57','Су-57','FELON','Р-77-1',true],['f22','F-22','RAPTOR','AIM-120C',false]
]){
  INTERCEPTORS[id]={...INTERCEPTORS.f15c,name,call,store,vector,rockets:6,
    radar:vector?3190:3360,engagementRange:vector?1770:1850,handling:vector?1.145:1.112,
    maxThrust:vector?24.1:24.7,speedScale:vector?1.01:1.03,inducedDrag:vector?.905:.87,
    climbLow:155,climbHigh:vector?38:41,stall:vector?24:23,rotate:190,rollAuthority:vector?1.06:1.04};
}
export const FIELD={x:790,z:50,length:504,width:25};
export const LEVEL_METRES=25000;

export const BORDER_SECONDS=15*60;
const AIR_START_HEIGHT=21000,AIR_BORDER_SECONDS=5*60;
const routeChanges=[
  {height:7500,offset:138,call:['Цель отклонилась вправо. Проверь новую отметку АВАКС.','The target turned right. Check the new AWACS fix.']},
  {height:14500,offset:-152,call:['Бомбардировщик меняет курс. Су-30СМ расходятся по высоте.','The bomber is turning. Its Su-30SM escorts are splitting by altitude.']},
  {height:20500,offset:33,call:['Группа возвращается к маршруту. Готовься к сближению.','The group is back on its route. Get ready to close in.']}
];
export function radioTime(seconds,language='ru'){
  const n=Math.max(0,Math.ceil(seconds)),minutes=Math.floor(n/60),rest=n%60;
  const minute=language==='en'?' min ':' мин ',second=language==='en'?' s':' с';
  return minutes?minutes+minute+String(rest).padStart(2,'0')+second:rest+second;
}
export function levelAirfield(heights){
  const {x,z,length}=FIELD,level=heights[(z+length/2)*1024+x];
  for(let dz=-37;dz<=length+37;dz++)for(let dx=-56;dx<=56;dx++){
    const blend=clamp(1-Math.max(0,Math.abs(dx)-35,-dz-16,dz-length-16)/20,0,1);
    const i=(z+dz)*1024+x+dx;heights[i]=Math.round(heights[i]+(level-heights[i])*blend);
  }
}
function sector(p,point,language){
  const d=angleDiff(Math.atan2(point.x-p.x,point.z-p.z),p.trackYaw);
  if(Math.abs(d)<.32)return language==='en'?'straight ahead':'прямо по курсу';
  if(Math.abs(d)>2.52)return language==='en'?'behind you':'позади';
  return d<0?(language==='en'?'left of course':'слева от курса'):(language==='en'?'right of course':'справа от курса');
}
export function report(p,text,english,touchCopy=null){
  const r=p.raid;
  r.message=text;r.messageEn=english;r.touchCopy=touchCopy;r.transmission++;r.sentAt=p.time;
  p.emit('awacs',text);
}
function radarFix(p){
  const r=p.raid,b=r.bomber;
  r.fix={x:b.x,z:b.z,alt:b.alt,time:p.time};
}
export function beginIntercept(p){
  const airframe=INTERCEPTORS[p.interceptAircraft],strip={...FIELD,alt:p.heightAt(FIELD.x,FIELD.z)};
  const groundEye=strip.alt+3,level=groundEye+LEVEL_METRES/METRES_PER_MAP_UNIT;
  const merge=p.interceptStart==='merge',airborne=p.interceptStart!=='runway';
  const startingHeight=merge?LEVEL_METRES+35:AIR_START_HEIGHT;
  Object.assign(p,{airframe,x:strip.x,z:strip.z+4,alt:groundEye,clearance:3,
    pitch:0,pathPitch:0,aoa:3.4,speed:0,throttle:0,thrust:0,rockets:airframe.rockets,fireWait:7});
  const r=p.raid={strip,groundEye,level,onGround:!airborne,airborneAt:airborne?-5:null,qualified:merge,merge,fast:false,
    turnSide:p.random()<.5?-1:1,legIndex:0,passAt:null,
    director:airborne&&p.profile==='arcade',ignorePull:false,stage:merge?2:airborne?1:0,transmission:0,sentAt:0,
    message:'',nextCall:15,altitudeBand:airborne?4:0,borderCall:0,escortCall:false,
    routeIndex:merge?3:airborne?2:0,routeX:strip.x+24,contact:merge,launchWindow:false};
  if(airborne){
    const speed=climbAirspeed(p,startingHeight)+(merge?78:60),pathPitch=merge?0:.048;
    const q=densityRatio(startingHeight)*(speed/airframe.liftSpeed)**2;
    const aoa=Math.cos(pathPitch)/(q*airframe.liftSlope);
    Object.assign(p,{z:strip.z+17000,alt:groundEye+startingHeight/METRES_PER_MAP_UNIT,
      pitch:pathPitch+(aoa-3.4)*Math.PI/180,pathPitch,aoa,throttle:625,thrust:7,speed});
    p.clearance=p.alt-p.heightAt(p.x,p.z);
  }
  const b=newOpponent(p,0);
  Object.assign(b,{role:'bomber',runner:true,x:strip.x+(merge?131*r.turnSide:24),z:merge?p.z+2380:airborne?p.z+10350:strip.z+26200,alt:level+3,lateral:0,
    heading:0,pitch:0,bank:0,speed:merge?32:25,hp:100,attackWait:Infinity,decoys:merge?1:2,reactAt:null,state:'egress',timer:0});
  r.bomber=b;const leg=b.speed*(merge?95:airborne?AIR_BORDER_SECONDS:BORDER_SECONDS);
  p.exit={leader:b,x:b.x,z:b.z+leg,leg,remaining:leg};
  p.bots=[b,...[-1,1].map((s,i)=>{
    const wing=newOpponent(p,i+1);
    return Object.assign(wing,{role:'escort',model:'su30',runner:false,side:s,station:s,x:b.x+s*56,z:b.z+(i?48:-84),alt:b.alt+9*s,
      heading:0,pitch:0,bank:0,speed:b.speed,decoys:1,defending:false,attackWait:3+i*2,state:'escort'});
  })];
  for(const enemy of p.bots)Object.assign(enemy,relativeTo(enemy,p));
  radarFix(p);r.message=airborne
    ?'Ты на 21 км. До границы пять минут. Набери 25 км. H переключает помощь.'
    :'Полоса свободна. Удерживай Shift или подними рычаг тяги, затем нажми W для отрыва.';
  r.messageEn=airborne
    ?'You are at 21 km. Five minutes to the border. Climb to 25 km. H toggles climb assist.'
    :'Runway clear. Hold Shift or raise the throttle, then press W to lift off.';
  r.touchCopy=airborne
    ?['Ты на 21 км. До границы пять минут. Кнопка «Набор» помогает подняться до 25 км.','Start at 21 km. Five minutes to the border. Climb assist can take you to 25 km.']
    :['Полоса свободна. Подними рычаг тяги. Набери скорость и потяни джойстик вверх.','Runway clear. Raise the throttle. Build speed, then push the stick up.'];
  if(merge){
    r.routeX=b.x;r.nextCall=9;
    r.message='Группа впереди. До границы 95 секунд. После перехвата возвращайся на аэродром.';
    r.messageEn='Group ahead. Border in 95 seconds. Return to the airfield after the intercept.';
    r.touchCopy=null;
  }
  r.transmission=1;
}
export function rollOnRunway(p,dt,keys){
  const r=p.raid,a=p.airframe,thrust=keys.has('ShiftLeft')||keys.has('ShiftRight');
  const lever=p.enginePowered?(p.manualThrottle??0):0;
  p.braking=keys.has('KeyX');p.boost=p.enginePowered&&!p.braking&&(thrust||lever>=AFTERBURNER_THRESHOLD);
  const power=p.braking?0:lever;
  const rollPower=p.boost?1:power**1.3;
  const rolling=p.speed>.01?.65:0;
  p.thrust=approach(p.thrust,a.rollAccel*rollPower,rollPower>0?.72:1.3,dt);
  const accel=p.thrust-rolling-.000018*p.speed**2-(p.braking?12:0);
  p.speed=clamp(p.speed+accel*dt,0,a.rotate+125);
  p.throttle=680*(p.boost?1:power);p.flapAngle=approach(p.flapAngle,18,4,dt);
  p.rear=keys.has('KeyC');p.z+=p.speed*dt/9;
  const pull=keys.has('KeyW')||(p.touchStick?.y??0)>.22||(p.pointerAim?.pitch??0)>.04;
  const rotating=pull&&p.speed>=a.rotate;
  p.elevatorAngle=approach(p.elevatorAngle,rotating?-22:0,10,dt);
  p.pitch=approach(p.pitch,rotating?.19:0,.90,dt);
  p.aoa=3.4+p.pitch*180/Math.PI;
  const lift=.30*(p.speed/a.liftSpeed)**2*p.aoa;
  if(p.z>r.strip.z+r.strip.length){p.finish(false,'runway');return;}
  if(rotating&&lift>=1.04){
    r.onGround=false;r.airborneAt=p.time;r.stage=1;r.director=p.profile==='arcade';r.ignorePull=true;p.pointerAim=null;
    p.pathPitch=0;p.lowSpeed=false;
    report(p,r.director?'Отрыв. Держу набор до 25 км. H — отключить помощь.':'Отрыв. Набери 25 км. H включает помощь в наборе.',
      r.director?'Liftoff. Climb assist is holding a climb to 25 km. Press H to turn it off.':'Liftoff. Climb to 25 km. Press H to enable climb assist.',
      r.director?['Отрыв. Набор до 25 км включён.','Liftoff. Climb assist to 25 km active.']:['Отрыв. Кнопка «Набор» включает помощь.','Liftoff. Tap Climb for assistance.']);
  }
}
export function localContact(p,b){
  if(p.raid)return !p.raid.onGround&&b.range<=p.airframe.radar&&!b.occluded;
  if(!p.duelFrame)return true;
  return !b.occluded&&b.range<=p.duelFrame.radar&&Math.abs(angleDiff(b.bearing,p.yaw))<=p.duelFrame.radarCone;
}
export function availableTarget(p,b){
  if(!localContact(p,b))return false;
  if(!p.lesson&&!p.night&&p.station&&b.range>p.arcadeReach)return false;
  return !p.raid||(b.range<=p.airframe.engagementRange&&(b.role!=='bomber'||p.raid.qualified));
}
export function toggleDirector(p){
  if(p.mode!=='live'||!p.raid||p.raid.onGround||p.wingLoss)return false;
  p.raid.director=!p.raid.director;
  if(p.raid.director)p.pointerAim=null;
  p.emit('info',p.raid.director?['Помощь включена · эшелон 25 км','Climb assist on · 25 km']:['Ручное управление','Manual flight']);return true;
}
export function directorPitch(p,manualPitch,elevator){
  const r=p.raid;
  if(!r.director)return elevator;
  const stick=p.touchStick?.y??0;
  if(!manualPitch&&Math.abs(stick)<=.2)r.ignorePull=false;
  const inheritedPull=r.ignorePull&&manualPitch>=0&&stick>=0;
  if(p.pointerAim||(!inheritedPull&&(manualPitch||Math.abs(stick)>.2))){
    r.director=false;return elevator;
  }
  const target=climbPath(p,LEVEL_METRES+35-sortieAltitude(p));
  return clamp((target-p.pathPitch)*4.2,-.60,.70);
}
// A changing route with a mirrored opening and staggered escort arrivals.
function updateRoute(p,b,dt){
  const r=p.raid;
  if(r.onGround||!r.qualified||b.range>2900)return;
  if(r.passAt===null)r.passAt=p.time;
  const age=p.time-r.passAt;
  const legs=[[-1,128,23],[1,174,-34],[-1,105,17],[1,204,-12]];
  const step=Math.floor(age/10);
  if(step>=r.legIndex){
    const [sign,lateral,alt]=legs[step%legs.length];
    r.routeX=r.strip.x+sign*r.turnSide*lateral;
    r.routeH=r.level+alt;
    r.legIndex=step+1;
    radarFix(p);
  }
  const climb=clamp((r.routeH-b.alt)*.29,-6,6);
  b.alt+=dt*climb;b.pitch=approach(b.pitch,Math.atan2(climb,b.speed),2.2,dt);
}
function moveBomber(p,b,dt){
  updateRoute(p,b,dt);
  const lateral=clamp((p.raid.routeX-b.x)*(p.raid.passAt!==null?.115:.052)+Math.cos(p.time*.078)*1.3,-14,14);
  b.lateral=approach(b.lateral,lateral,1.3,dt);
  b.z+=b.speed*dt;b.x+=b.lateral*dt;
  b.heading=Math.atan2(b.lateral,b.speed);
  b.bank=approach(b.bank,clamp((lateral-b.lateral)*.12,-.3,.3),1.6,dt);b.defenseWait=Math.max(0,b.defenseWait-dt);b.signal=Math.max(0,b.signal-dt);
  if(b.reactAt!==null){
    b.reactAt-=dt;
    if(b.reactAt<=0){
      b.reactAt=null;
      if(b.claimed&&b.decoys>0&&!closingShot(p,b,146)){
        b.reactAt=.11;
      }else if(b.claimed&&b.decoys>0){
        b.decoys--;b.defenseWait=2.2;b.signal=1;p.shedPursuer(b,true);p.emit('botFlare',b);
        if(b.claimed)report(p,'Цель выпустила ловушки. Контакт сохраняется.','Flares released. Contact maintained.');
        else report(p,'Цель сбросила ловушки. Проверь захват.','The target dropped flares. Check your lock.');
      }
    }
  }
  Object.assign(b,relativeTo(b,p));recordTrail(b,dt,.12,22);
}
function moveEscort(p,b,leader,dt){
  const opened=p.raid.routeIndex>=2;
  const station={x:leader.x+b.station*(opened?80:60),z:leader.z+(b.station>0?60:-100),
    alt:leader.alt+b.station*(opened?38:12)};
  const releaseDistance=b.station===p.raid.turnSide?2180:1290;
  if(!b.defending && !p.raid.onGround && leader.range<releaseDistance && p.alt>p.raid.level-170){
    b.defending=true;b.state=b.station===p.raid.turnSide?'pursue':'flank';b.timer=2+b.slot*.35;
    b.attackWait=1.35+b.slot*.7;
  }else if(b.defending && leader.range>2850 && !b.claimed){b.defending=false;b.state='escort';}
  if(b.defending||b.claimed||b.cobraLift||b.blackout>0){flyOpponent(p,b,dt);return;}
  const dx=station.x-b.x,dz=station.z-b.z,dh=station.alt-b.alt;
  b.x+=(leader.lateral+clamp(dx*.75,-36,36))*dt;b.z+=(leader.speed+clamp(dz*.75,-30,42))*dt;b.alt+=clamp(dh*.7,-15,15)*dt;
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
  const change=routeChanges[r.routeIndex];
  if(change&&h>=change.height&&(p.interceptStart!=='air'||p.time>=12)){
    r.routeIndex++;r.routeX=r.strip.x+24+change.offset;radarFix(p);report(p,...change.call);
    r.nextCall=p.time+14;return;
  }
  if(!r.qualified&&h>=LEVEL_METRES){
    r.fast=false;
    r.qualified=true;r.stage=2;radarFix(p);
    report(p,'Эшелон 25 км занят. Бомбардировщик '+sector(p,b)+'.','25 km reached. Bomber '+sector(p,b,'en')+'.');
  }else if(!r.contact&&localContact(p,b)){
    r.contact=true;radarFix(p);
    report(p,'Группа на радаре. Держи бомбардировщик у центра прицела.','Group on radar. Keep the bomber near the center of your sight.');
  }else if(!r.launchWindow&&availableTarget(p,b)&&p.time-r.sentAt>1.6){
    r.launchWindow=true;
    report(p,'Цель в зоне пуска. Удерживай захват, затем R.','Target in range. Hold lock, then press R.',
      ['Цель в зоне пуска. Дождись захвата и нажми «Ракета».','Target in range. Wait for lock, then tap Missile.']);
  }else if(!r.escortCall&&p.bots.some(j=>j.defending)){
    r.escortCall=true;report(p,'Первый Су-30СМ покинул строй. Второй ещё с группой.','One Su-30SM has broken formation. The second is still with the group.');
  }else if(!r.split&&p.bots.filter(j=>j.defending).length===2&&p.time-r.sentAt>2){
    r.split=true;report(p,'Оба самолёта сопровождения покинули строй.','Both escorts have broken formation.');
  }else if((remaining<.15&&r.borderCall<2)||(remaining<.38&&r.borderCall<1)){
    r.borderCall=remaining<.15?2:1;radarFix(p);
    const seconds=p.exit.remaining/b.speed;
    report(p,'До границы '+radioTime(seconds)+'. Цель '+sector(p,b)+'.',
      radioTime(seconds,'en')+' to the border. Target '+sector(p,b,'en')+'.');
  }else if(!r.qualified&&Math.floor(h/5000)>r.altitudeBand){
    r.altitudeBand=Math.floor(h/5000);report(p,'Прошёл '+r.altitudeBand*5+' км. Продолжай набор.','Passing '+r.altitudeBand*5+' km. Keep climbing.');
  }else if(p.time>=r.nextCall&&p.time-r.sentAt>3){
    radarFix(p);const seconds=Math.ceil(p.exit.remaining/b.speed);
    const escorts=p.bots.filter(j=>j.role==='escort').length;
    const distance=Math.round(Math.hypot(r.fix.x-p.x,r.fix.z-p.z)*METRES_PER_MAP_UNIT/1000);
    const call=r.onGround?'Борт на полосе. Shift для разгона.':!r.qualified?'Группа '+sector(p,b)+', '+distance+' км. Эшелон цели 25 км.':
      localContact(p,b)?'Цель в зоне бортового радара. Охранение: '+escorts+'.':'Обновляю отметку. Группа '+sector(p,b)+', '+distance+' км.';
    const bearing=sector(p,b,'en');
    const english=r.onGround?'Aircraft on the runway. Hold Shift to accelerate.':!r.qualified?'Group '+bearing+', '+distance+' km out at 25 km altitude.':
      localContact(p,b)?'Target on your radar. Escorts: '+escorts+'.':'Fix updated. Group '+bearing+', '+distance+' km out.';
    report(p,call+' До границы '+radioTime(seconds)+'.',english+' '+radioTime(seconds,'en')+' to the border.');
  }else return;
  r.nextCall=p.time+(r.onGround?32:localContact(p,b)?8:r.qualified?14:28);
}
