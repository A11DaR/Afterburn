import {clamp} from './geometry.js?v=camera-4';
import {METRES_PER_UNIT} from './ground-awareness.js?v=weather-22';

// These are encounter limits for the fictional range.
const NUCLEAR_CEILING=3000/METRES_PER_UNIT;
const charges={
  standard:{radius:65,wave:.72,damage:47,life:3.4},
  nuclear:{radius:5000/METRES_PER_UNIT,wave:2.65,life:31}
};
const CRITICAL_DOSE=.50;
const REGION_SIZE=1024;
const NO_BLASTS=[];
const regionOf=value=>Math.floor(value/REGION_SIZE);
const regionKey=(x,z)=>x+','+z;

export function nearbyBlastZones(bay,x,z){
  return bay?.blastRegions.get(regionKey(regionOf(x),regionOf(z)))??NO_BLASTS;
}

function rememberNuclearBlast(bay,blast){
  bay.latestNuclear=blast;
  // The coast and lights render one nearby copy of the repeating night map.
  const reach=blast.radius+REGION_SIZE/2;
  for(let z=regionOf(blast.z-reach);z<=regionOf(blast.z+reach);z++){
    for(let x=regionOf(blast.x-reach);x<=regionOf(blast.x+reach);x++){
      const key=regionKey(x,z);
      if(!bay.blastRegions.has(key))bay.blastRegions.set(key,[]);
      bay.blastRegions.get(key).push(blast);
    }
  }
}

export function sweptBlastGround(zone,x,z){
  return Boolean(zone&&((zone.x-x)**2+(zone.z-z)**2)<=zone.front**2);
}

export function timeSinceBlastArrival(zone,x,z,now){
  if(!sweptBlastGround(zone,x,z))return -1;
  const fraction=clamp(Math.hypot(x-zone.x,z-zone.z)/zone.radius,0,1);
  return now-zone.startedAt-zone.wave*(1-Math.sqrt(1-fraction));
}

export function makeBombBay(){
  return {drops:[],blasts:[],readyAt:0,blastRegions:new Map(),
    latestNuclear:null,loss:null,flash:0,shock:0,dose:0,inCloud:false,warning:0,tickAt:0};
}

export function dropRangeBomb(plane,kind){
  const bay=plane.bombBay;
  if(plane.mode!=='live'||!plane.night||!bay||bay.loss||plane.wingLoss||!Object.hasOwn(charges,kind))return false;
  if(plane.time<bay.readyAt)return false;
  const start={x:plane.x,z:plane.z,alt:plane.alt-2.8};
  const clearance=Math.max(0,start.alt-plane.heightAt(start.x,start.z));
  const duration=1.03+clamp(clearance*.016,0,2.8);
  const drift=plane.speed/9*duration*.51;
  const end={x:start.x+Math.sin(plane.trackYaw)*drift,z:start.z+Math.cos(plane.trackYaw)*drift};
  end.alt=plane.heightAt(end.x,end.z)+.35;
  bay.drops.push({...start,start,end,duration,kind,age:0});
  bay.readyAt=plane.time+.46;
  plane.emit('bombRelease',kind);
  return true;
}

function detonate(plane,bay,bomb,floor){
  const model=charges[bomb.kind];
  const blast={x:bomb.x,z:bomb.z,alt:floor+.35,kind:bomb.kind,age:0,front:0,startedAt:plane.time,
    caught:false,seed:plane.random(),...model};
  bay.blasts.push(blast);
  if(blast.kind==='nuclear')rememberNuclearBlast(bay,blast);
  else{
    const distance=Math.hypot(plane.x-blast.x,plane.z-blast.z,plane.alt-blast.alt);
    bay.flash=Math.max(bay.flash,.23*clamp(1-distance/286,0,1));
  }
  plane.emit('bombImpact',bomb.kind);
}

function moveDrops(plane,bay,dt){
  for(let i=bay.drops.length-1;i>=0;i--){
    const bomb=bay.drops[i],{start,end}=bomb;
    bomb.age+=dt;
    const u=clamp(bomb.age/bomb.duration,0,1);
    bomb.x=start.x+(end.x-start.x)*u;
    bomb.z=start.z+(end.z-start.z)*u;
    bomb.alt=start.alt+(end.alt-start.alt)*u*u;
    const floor=plane.heightAt(bomb.x,bomb.z);
    if(u>=1||bomb.alt<=floor+.35){
      bay.drops.splice(i,1);
      detonate(plane,bay,bomb,floor);
    }
  }
}

function beginNuclearLoss(plane,bay,blast){
  const bearing=Math.atan2(blast.x-plane.x,blast.z-plane.z);
  bay.loss={blast,age:0,life:6.1,heading:plane.yaw,viewYaw:bearing,speed:plane.speed/9,seed:blast.seed};
  bay.shock=1;bay.dose=0;bay.inCloud=false;
  Object.assign(plane,{hull:0,engineState:'off',thrust:0,throttle:0,boost:false,braking:false,roll:null,rear:false});
  plane.releasePilot();plane.resetLock();plane.emit('nuclearLoss');
}

function advanceNuclearLoss(plane,loss,dt){
  loss.age+=dt;
  const speed=loss.speed*Math.exp(-loss.age*.7);
  plane.x+=Math.sin(loss.heading)*speed*dt;
  plane.z+=Math.cos(loss.heading)*speed*dt;
  const floor=plane.heightAt(plane.x,plane.z);
  plane.alt=Math.max(floor+1,plane.alt-(8+34*loss.age)*dt);
  plane.clearance=plane.alt-floor;plane.speed=speed*9;
  plane.pitch=-Math.min(.55,loss.age*.33);
  plane.bank=Math.min(1.4,loss.age*1.60);
  if(loss.age>=loss.life)plane.finish(false,'nuclearBlast');
}

function advanceBlasts(plane,bay,dt){
  let exposure=0;
  for(const blast of bay.blasts){
    blast.age+=dt;
    if(blast.kind==='nuclear'){
      const u=clamp(blast.age/blast.wave,0,1);
      blast.front=blast.radius*(1-(1-u)**2);
      if(!bay.loss&&plane.alt<NUCLEAR_CEILING&&blast.age<=blast.wave+.12&&sweptBlastGround(blast,plane.x,plane.z)){
        beginNuclearLoss(plane,bay,blast);
      }else{
        const across=Math.hypot(plane.x-blast.x,plane.z-blast.z)/blast.radius;
        const above=Math.max(0,plane.alt-NUCLEAR_CEILING*.87)/(NUCLEAR_CEILING*.44);
        const onset=clamp((blast.age-1)/1.8,0,1),fade=clamp((blast.life-blast.age)/8,0,1);
        exposure=Math.max(exposure,clamp(1-Math.hypot(across,above),0,1)*onset*fade);
      }
      continue;
    }
    if(bay.loss)continue;
    const distance=Math.hypot(plane.x-blast.x,plane.z-blast.z,plane.alt-blast.alt);
    if(!blast.caught&&blast.age<=blast.wave+.13&&distance<blast.radius*clamp(blast.age/blast.wave,0,1)){
      blast.caught=true;
      const force=clamp(1-distance/blast.radius,0,1);
      bay.shock=Math.max(bay.shock,.33+.49*force);
      plane.receiveHit(blast,Math.max(1,Math.round(blast.damage*(.17+.83*force))),'bombBlast');
      if(plane.mode!=='live')return;
    }
  }
  bay.blasts=bay.blasts.filter(b=>b.age<b.life);
  if(bay.loss)return;
  bay.inCloud=exposure>.025;
  const critical=bay.dose>=CRITICAL_DOSE;
  bay.dose=clamp(bay.dose+dt*(exposure*.39+(critical?.043:0)),0,1);
  const warning=bay.dose>=CRITICAL_DOSE?2:bay.dose>=.07?1:0;
  if(warning>bay.warning){bay.warning=warning;plane.emit('radiationWarning',warning);}
  if(bay.dose>=1){plane.finish(false,'radiation');return;}
  if((bay.inCloud||critical)&&plane.time>=bay.tickAt){
    bay.tickAt=plane.time+.86-.58*Math.max(exposure,bay.dose);
    plane.emit('radiationTick');
  }
}

export function advanceBombBay(plane,dt){
  const bay=plane.bombBay;
  if(!bay)return;
  bay.flash=Math.max(0,bay.flash-dt*1.32);
  bay.shock=Math.max(0,bay.shock-dt*1.38);
  moveDrops(plane,bay,dt);
  advanceBlasts(plane,bay,dt);
  if(bay.loss&&plane.mode==='live')advanceNuclearLoss(plane,bay.loss,dt);
}
