import {clamp,direction,project,relativeTo} from './geometry.js?v=camera-4';

export const STRIKE_AIRFRAMES={
  a10:{name:'A-10C',call:'THUNDERBOLT II',maxKnots:365,cruise:263,rotate:147,liftSpeed:287,liftSlope:.319,
    handling:.88,rollAuthority:.83,stall:19.7,energyDrag:1.22,enginePower:.95,spool:.76,
    recoil:.34,gunInterval:.078,gunDamage:34,rounds:360,flares:7,armor:.79},
  su25:{name:'Су-25',call:'FROGFOOT',maxKnots:540,cruise:337,rotate:172,liftSpeed:343,liftSlope:.300,
    handling:1.04,rollAuthority:1.04,stall:17.8,energyDrag:1.04,enginePower:1.18,spool:1.07,
    recoil:.060,gunInterval:.105,gunDamage:26,rounds:260,flares:6,armor:.94}
};

const sectors=[
  {name:'Южный пост',targets:[['rifle',508,237],['tank',548,318],['sam',525,398]]},
  {name:'Каменный проход',targets:[['tank',470,789],['rifle',502,860],['sam',464,951]]},
  {name:'Сухое русло',targets:[['rifle',487,1425],['tank',452,1537],['sam',520,1648]]}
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
      label:attrs.label,wait:attrs.first+i*.45,burst:0,flash:0,range:Infinity};
  });
}

export function beginGroundRaid(p){
  const frame=STRIKE_AIRFRAMES[p.strikeAircraft],x=508,z=64,speed=frame.cruise;
  p.strikeFrame=frame;
  p.ground={name:'',targets:[],shots:[],delay:0,radio:'Подведи прицел к наземной метке и удерживай E для стрельбы.'};
  const floor=p.heightAt(x,z);
  Object.assign(p,{x,z,alt:floor+37,clearance:37,pitch:-.16,pathPitch:-.10,speed,throttle:407,
    rounds:frame.rounds,flares:frame.flares,rockets:0});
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

export function strikeTarget(p,target){
  target.hp=Math.max(0,target.hp-p.strikeFrame.gunDamage);
  if(target.hp){p.emit('hit',target);return;}
  if(p.pointerAim?.groundAimId===target.id)p.pointerAim=null;
  p.ground.targets=p.ground.targets.filter(t=>t!==target);p.kills++;
  p.emit('kill',{...target,range:rangeTo(p,target),weapon:'cannon',ground:true});
  if(p.ground.targets.length===0)p.ground.delay=1.45;
}

function groundShot(p,t){
  const tank=t.kind==='tank',speed=tank?126:198;
  const lead=(t.range/speed)*(tank?.71:.49);
  const velocity=direction(p.trackYaw,p.pathPitch),travel=p.speed/9*lead;
  const spread=tank?2:9;
  const aim=relativeTo({x:p.x+velocity.x*travel+(p.random()-.5)*spread,z:p.z+velocity.z*travel+(p.random()-.5)*spread,
    alt:p.alt+velocity.y*travel+(p.random()-.5)*spread*.60},t);
  const dir=direction(aim.bearing,aim.elev);
  const ttl=clamp(aim.range/speed+.55,.7,2.9),shot={kind:tank?'shell':'tracer',x:t.x,z:t.z,alt:t.alt,
    dx:dir.x*speed,dz:dir.z*speed,dy:dir.y*speed,ttl,age:0};
  p.ground.shots.push(shot);
  if(tank)p.emit('groundShell',shot);
}

function moveGroundShots(p,dt,before){
  const active=[];
  for(const s of p.ground.shots){
    const old={x:s.x,z:s.z,alt:s.alt};
    s.x+=s.dx*dt;s.z+=s.dz*dt;s.alt+=s.dy*dt;
    s.age+=dt;s.ttl-=dt;
    const dx=s.x-p.x-(old.x-before.x),dz=s.z-p.z-(old.z-before.z),dy=s.alt-p.alt-(old.alt-before.alt);
    const t=clamp(-((old.x-before.x)*dx+(old.z-before.z)*dz+(old.alt-before.alt)*dy)/(dx*dx+dz*dz+dy*dy||1),0,1);
    const separation=Math.hypot(old.x-before.x+dx*t,old.z-before.z+dz*t,old.alt-before.alt+dy*t);
    const shell=s.kind==='shell';
    if(separation<(shell?3.4:1.95)){
      p.receiveHit(s,Math.round((shell?46:9)*p.strikeFrame.armor),shell?'shell':'tracers');
      if(p.mode!=='live')return;
      continue;
    }
    if(s.ttl>0&&s.alt>p.heightAt(s.x,s.z)+.3)active.push(s);
  }
  p.ground.shots=active;
}

export function advanceGroundRaid(p,dt,before){
  const g=p.ground;
  for(const t of g.targets){
    t.range=rangeTo(t,p);t.flash=Math.max(0,t.flash-dt);t.wait-=dt;
    if(t.wait>0||t.range>units[t.kind].range||p.terrainBetween(t,p))continue;
    if(t.kind==='sam'){
      if(p.threats.some(x=>!x.free))continue;
      p.launchThreat(t,'sam');
    }else groundShot(p,t);
    if(t.kind==='rifle'){
      t.burst=(t.burst+1)%3;t.wait=t.burst?.11:units.rifle.interval;t.flash=.105;
    }else{t.wait=units[t.kind].interval;t.flash=.32;}
  }
  moveGroundShots(p,dt,before);
  if(p.mode!=='live'||g.delay<=0)return;
  g.delay-=dt;
  if(g.delay>0)return;
  if(p.wave===sectors.length-1){p.finish(true);return;}
  p.wave++;p.rounds=p.strikeFrame.rounds;p.reload=0;p.flares=Math.min(p.strikeFrame.flares,p.flares+3);
  p.hull=Math.min(100,p.hull+10);
  g.radio='Следующий сектор открыт. Боезапас пополнен.';
  loadSector(p);p.emit('wave');
}
