import {clamp,direction,project,relativeTo} from './geometry.js?v=camera-4';
import {sweptDistance} from './projectile-path.js?v=air-guns-29';
import {missileStations} from './missile-stores.js?v=rescue-53';
import {makeWing,advanceWing,hitWing} from './ground-wing.js?v=ui-12';

export const STRIKE_AIRFRAMES={
  a10:{name:'A-10C',call:'THUNDERBOLT II',maxKnots:365,cruise:263,rotate:147,liftSpeed:287,liftSlope:.319,
    handling:.88,rollAuthority:.83,stall:19.7,energyDrag:1.22,enginePower:.95,spool:.76,
    recoil:.34,gunInterval:.078,gunDamage:34,rounds:360,flares:7,armor:.79,
    rockets:missileStations.a10.length,store:'AGM-65',lockSeconds:.58,missileDamage:148,missileLife:6.8},
  su25:{name:'Су-25',call:'FROGFOOT',maxKnots:540,cruise:337,rotate:172,liftSpeed:343,liftSlope:.300,
    handling:1.04,rollAuthority:1.04,stall:17.8,energyDrag:1.04,enginePower:1.18,spool:1.07,
    recoil:.060,gunInterval:.105,gunDamage:26,rounds:260,flares:6,armor:.94,
    rockets:missileStations.su25.length,store:'Х-25МЛ',lockSeconds:.70,missileDamage:158,missileLife:6.5}
};

const sectors=[
  {name:'Южный пост',targets:[['rifle',508,237],['tank',548,320],['sam',525,398],['rifle',473,375],
    ['tank',497,451],['sam',554,488]]},
  {name:'Каменный проход',targets:[['tank',470,782],['rifle',502,839],['sam',464,907],['rifle',536,924],
    ['tank',512,994],['sam',545,1030],['tank',449,1057]]},
  {name:'Сухое русло',targets:[['rifle',487,1415],['tank',452,1499],['sam',520,1530],['rifle',557,1562],
    ['tank',572,1617],['sam',488,1653],['rifle',514,1715],['tank',548,1749]]}
];
const units={
  rifle:{label:'ПЕХОТА',hp:44,height:1.7,range:186,first:1.03,interval:1.34},
  tank:{label:'ТАНК',hp:112,height:2.4,range:249,first:2.15,interval:5.8},
  sam:{label:'РАКЕТНАЯ УСТАНОВКА',hp:72,height:3.1,range:328,first:2.42,interval:9.5}
};
const rangeTo=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,a.alt-b.alt);

export function loadSector(p){
  const sector=sectors[p.wave];
  p.ground.name=sector.name;
  p.ground.targets=sector.targets.map(([kind,x,z],i)=>{
    const attrs=units[kind],surface=p.heightAt(x,z);
    return {id:p.nextId++,kind,x,z,surface,alt:surface+attrs.height,heading:i*.85-.7,hp:attrs.hp,maxHp:attrs.hp,
      label:attrs.label,wait:attrs.first+(i%3)*.48,burst:0,flash:0,shots:0,range:Infinity,claimed:false};
  });
}

export function beginGroundRaid(p){
  const frame=STRIKE_AIRFRAMES[p.strikeAircraft],x=508,z=64,speed=frame.cruise;
  p.strikeFrame=frame;
  p.ground={name:'',targets:[],shots:[],wing:[],delay:0,radio:[
    'Звено на подходе. E — пушка · R — ракета после захвата.',
    'Flight inbound. E for cannon · R to fire after lock.'
  ]};
  const floor=p.heightAt(x,z);
  Object.assign(p,{x,z,alt:floor+37,clearance:37,pitch:-.16,pathPitch:-.10,speed,throttle:407,
    rounds:frame.rounds,flares:frame.flares,rockets:frame.rockets});
  p.ground.wing=makeWing(p);
  loadSector(p);
}

export function groundGunTarget(p,v){
  let best=null,score=Infinity;
  for(const t of p.ground.targets){
    const pos=project(t,p,v);
    if(!pos.visible||pos.range<11||pos.range>375)continue;
    const offset=Math.hypot(pos.x-v.cx,pos.y-v.cy);
    const tolerance=(p.profile==='arcade'?v.r*.68:v.r*.41)+clamp(v.f*2.3/pos.depth,1.8,13);
    if(offset>tolerance||offset>=score||p.terrainBetween(p,t))continue;
    score=offset;best=t;
  }
  return best;
}

export function groundLockTarget(p,v){
  let best=null,score=Infinity;
  for(const t of p.ground.targets){
    if(t.claimed)continue;
    const pos=project(t,p,v),dx=(pos.x-v.cx)/v.r,dy=(pos.y-v.cy)/v.r,distance=Math.hypot(dx,dy);
    const tracked=t.id===p.lockId;
    if(!pos.visible||pos.range<29||pos.range>510||distance>(tracked?3.36:p.searchRadius)||p.terrainBetween(p,t))continue;
    const weight=distance-(tracked ? .36 : t.id===p.pointerAim?.groundAimId ? .24 : 0);
    if(weight<score){score=weight;best={bot:t,dx,dy,distance};}
  }
  return best;
}

export function strikeTarget(p,target,damage=p.strikeFrame.gunDamage,weapon='cannon'){
  target.hp=Math.max(0,target.hp-damage);
  if(target.hp){p.emit('hit',target);return;}
  if(p.pointerAim?.groundAimId===target.id)p.pointerAim=null;
  p.ground.targets=p.ground.targets.filter(t=>t!==target);p.kills++;
  p.shedPursuer(target);
  if(p.lockId===target.id)p.resetLock();
  p.emit('kill',{...target,range:rangeTo(p,target),weapon,ground:true});
  if(p.ground.targets.length===0)p.ground.delay=1.45;
}

function groundShot(p,t,victim){
  const tank=t.kind==='tank',guided=t.kind==='sam',speed=guided?114:tank?126:198;
  const ally=victim!==p;
  const lead=(rangeTo(t,victim)/speed)*(tank?.71:.49);
  const velocity=direction(victim.trackYaw??victim.heading,victim.pathPitch??victim.pitch),travel=victim.speed/9*lead;
  const spread=guided?0:tank?2:9;
  const aim=relativeTo({x:victim.x+velocity.x*travel+(p.random()-.5)*spread,z:victim.z+velocity.z*travel+(p.random()-.5)*spread,
    alt:victim.alt+velocity.y*travel+(p.random()-.5)*spread*.60},t);
  const dir=direction(aim.bearing,aim.elev);
  const ttl=guided?4:clamp(aim.range/speed+.55,.7,2.9);
  const shot={kind:guided?'wingMissile':tank?'shell':'tracer',x:t.x,z:t.z,alt:t.alt,
    dx:dir.x*speed,dz:dir.z*speed,dy:dir.y*speed,ttl,age:0,target:ally?victim:null};
  p.ground.shots.push(shot);
  if(tank&&!ally)p.emit('groundShell',shot);
}

function moveGroundShots(p,dt,before,wingBefore){
  const active=[];
  for(const s of p.ground.shots){
    const old={x:s.x,z:s.z,alt:s.alt};
    const w=s.target,guided=s.kind==='wingMissile',shell=s.kind==='shell';
    const end=w??p,start=w?(wingBefore.get(w.id)??w):before;
    if(guided&&(s.diversion||w.hp>0)){
      const aim=relativeTo(s.diversion??w,s),d=direction(aim.bearing,aim.elev),mix=Math.min(1,dt*4.5);
      s.dx+=(d.x*114-s.dx)*mix;s.dz+=(d.z*114-s.dz)*mix;s.dy+=(d.y*114-s.dy)*mix;
    }
    s.x+=s.dx*dt;s.z+=s.dz*dt;s.alt+=s.dy*dt;
    s.age+=dt;s.ttl-=dt;
    if(!s.diversion&&(!w||w.hp>0)&&sweptDistance(old,s,start,end)<(guided?4.4:shell?3.4:1.95)){
      if(w)hitWing(p,w,guided?66:shell?53:11);
      else p.receiveHit(s,Math.round((shell?46:9)*p.strikeFrame.armor),shell?'shell':'tracers');
      if(p.mode!=='live'||p.escape)return;
      continue;
    }
    if(s.ttl>0&&s.alt>p.heightAt(s.x,s.z)+.3)active.push(s);
  }
  p.ground.shots=active;
}

export function advanceGroundRaid(p,dt,before){
  const g=p.ground;
  const wingBefore=new Map(g.wing.map(w=>[w.id,{x:w.x,z:w.z,alt:w.alt}]));
  advanceWing(p,dt,(target,damage)=>strikeTarget(p,target,damage,'wing'));
  for(const t of g.targets){
    t.range=rangeTo(t,p);t.flash=Math.max(0,t.flash-dt);t.wait-=dt;
    if(t.wait>0)continue;
    const limit=units[t.kind].range,open=v=>rangeTo(t,v)<=limit&&!p.terrainBetween(t,v);
    const wing=g.wing.filter(w=>w.hp>0&&open(w));
    const playerOpen=open(p);
    const preferWing=wing.length&&(!playerOpen||(t.id+t.shots)%3!==0);
    const victim=preferWing?wing[(t.id+t.shots)%wing.length]:playerOpen?p:null;
    if(!victim)continue;
    const heavy=t.kind!=='rifle'&&victim===p;
    if(heavy&&p.time<(g.nextHeavyAt??0))continue;
    if(t.kind==='sam'&&victim===p){
      if(p.threats.some(x=>!x.free))continue;
      p.launchThreat(t,'sam');
    }else{
      if(t.kind==='sam'&&g.shots.some(s=>s.kind==='wingMissile'&&!s.diversion&&s.target===victim))continue;
      groundShot(p,t,victim);
    }
    if(heavy)g.nextHeavyAt=p.time+(t.kind==='sam'?2.55:1.18);
    t.shots++;
    if(t.kind==='rifle'){
      t.burst=(t.burst+1)%3;t.wait=t.burst?.11:units.rifle.interval;t.flash=.105;
    }else{t.wait=units[t.kind].interval;t.flash=.32;}
  }
  moveGroundShots(p,dt,before,wingBefore);
  if(p.mode!=='live'||p.escape||g.delay<=0)return;
  g.delay-=dt;
  if(g.delay>0)return;
  if(p.wave===sectors.length-1){p.finish(true);return;}
  p.wave++;p.rounds=p.strikeFrame.rounds;p.reload=0;p.flares=Math.min(p.strikeFrame.flares,p.flares+3);
  p.hull=Math.min(100,p.hull+10);
  g.radio=['Следующий сектор открыт. Боезапас пополнен.','Next sector open. Ammunition replenished.'];
  g.radioUntil=p.time+3;
  loadSector(p);p.emit('wave');
}
