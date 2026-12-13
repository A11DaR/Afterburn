import {angleDiff,approach,clamp} from './geometry.js?v=camera-4';
import {densityRatio,sortieAltitude} from './interceptor-physics.js?v=damage-68';

export const WHEEL_HEIGHT=2.5;
const BELLY_HEIGHT=1.22;
const standardGear={strength:1,stroke:.58};
const reinforcedGear={
  f18:{strength:1.47,stroke:.83},
  f14:{strength:1.52,stroke:.87},
  a10:{strength:1.63,stroke:.98},
  su25:{strength:1.54,stroke:.91}
};

export const landingContactHeight=p=>2+.5*p.gearPose;

export function beginPatrol(p){
  p.carrier={x:512,z:94,alt:6,length:116,width:34,line:-6,velocity:2.2,deck:true,heading:0,state:'parked'};
  Object.assign(p,{x:517,z:106,alt:p.carrier.alt+WHEEL_HEIGHT,clearance:WHEEL_HEIGHT,
    speed:0,throttle:0,thrust:0,pitch:0,pathPitch:0,gearDown:true,gearPose:1});
}

export function carrierAt(p,time=p.time){
  const ship=p.carrier;
  return ship?{...ship,z:ship.z+ship.velocity*time}:null;
}

export function deckHalfWidth(along){
  if(along<0||along>116)return 0;
  return along<8?11+along*.75:along<=96?17:17-(along-96)*.61;
}

export function onDeck(deck,x,z){
  return deck&&Math.abs(x-deck.x)<deckHalfWidth(z-deck.z);
}

export function launchFromCarrier(p,dt,keys){
  const deck=p.carrier,position=carrierAt(p),power=p.enginePowered&&!keys.has('KeyX')?
    keys.has('ShiftLeft')||keys.has('ShiftRight')?1:p.manualThrottle??0:0;
  p.throttle=approach(p.throttle,210+power*540,4,dt);
  p.boost=power>=.86;p.flapAngle=22;if(p.duelFrame?.swingWing)p.slatAngle=15;
  p.rear=keys.has('KeyC');
  if(deck.state==='parked'){
    p.z=position.z+12;
    if(power>=.83){
      deck.state='catapult';deck.launchAt=p.time;p.emit('catapult');
    }
    return;
  }
  const t=clamp((p.time-deck.launchAt)/2.35,0,1);
  p.speed=(p.equipment?.catapultSpeed??248)*t;
  p.z=position.z+12+66*t*t;
  p.pitch=.16*t*t*t;
  if(t<1)return;
  Object.assign(p,{gearDown:false,pitch:.17,pathPitch:.14,thrust:24,aoa:5.2,levelAltitude:null});
  if(p.manualThrottle!==null)p.manualThrottle=Math.max(.44,p.manualThrottle);
  deck.state='departed';deck.patrolAt=p.time+17;deck.climbUntil=p.time+10;
  p.emit('carrierDeparture');
}

function fieldPoint(field,along,cross=0){
  const s=Math.sin(field.heading),c=Math.cos(field.heading),x=cross+(field.line??0);
  return {x:field.x+along*s+x*c,z:field.z+along*c-x*s};
}

function fieldOffset(field,x,z){
  const s=Math.sin(field.heading),c=Math.cos(field.heading),dx=x-field.x,dz=z-field.z;
  return {along:dx*s+dz*c,cross:dx*c-dz*s-(field.line??0)};
}

function runwayField(p,strip,forwardBase){
  let x=strip.x,z=strip.z;
  if(forwardBase){
    // The airfields on the coastal map repeat with the terrain. Assign one
    // ahead of the intercept sector so there is space to descend to it.
    const lead=clamp((p.alt-strip.alt)*2.15,0,13200);
    x+=1024*Math.round((p.x+Math.sin(p.trackYaw)*lead-x)/1024);
    z+=1024*Math.round((p.z+Math.cos(p.trackYaw)*lead-z)/1024);
  }
  return {...strip,x,alt:p.heightAt(x,z+strip.length/2),heading:Math.PI,velocity:0,
    fieldZ:z,z:z+strip.length,forwardBase};
}

function touchdownSpeed(p){
  return p.equipment?.approachSpeed??clamp((p.equipment?.liftSpeed??385)*.55,158,217);
}

export function beginRecovery(p,coast,desert,emergency=false){
  const field=p.carrier?null:p.ground?runwayField(p,desert,false):runwayField(p,p.raid?.strip??coast,Boolean(p.raid));
  p.recovery={field,emergency,phase:'inbound',join:false,assisted:false,gearSpeed:touchdownSpeed(p),
    checkpointFuel:p.systems?.fuel,checkpointHull:p.hull,powerBias:0,catchUntil:0,rollSpeed:0,touchdown:null,wire:false};
  if(p.raid){p.raid.director=false;p.raid.onGround=false;p.raid.fix=null;}
  p.bots=[];p.exit=null;p.threats=[];p.missiles=[];p.between=0;p.sixWarning=false;p.rearPressure=0;
  p.limiterOff=false;p.cobraAt=-Infinity;
  if(p.ground)p.ground.shots=[];
  p.resetLock();p.releasePilot();
  updateRecovery(p);
  p.emit('returnToBase');
}

export function updateLandingWeather(p,dt){
  const weather=p.weather;
  const wet=weather&&(weather.kind==='rain'||weather.kind==='storm')?weather.intensity:0;
  p.wetness=approach(p.wetness,wet,wet>p.wetness?.055:.023,dt);
}

export function updateGear(p,dt){
  p.gearPose=clamp(p.gearPose+(p.gearDown?1:-1)*dt/.85,0,1);
}

export function updateRecovery(p){
  const r=p.recovery,field=r.field??carrierAt(p);
  const {along,cross}=fieldOffset(field,p.x,p.z),height=p.alt-field.alt-WHEEL_HEIGHT;
  const aimAlong=field.deck?31:66;
  const gate=p.airframe?2200:1150;
  const remaining=aimAlong-along;
  const range=Math.hypot(along,cross);
  const offset=Math.abs(angleDiff(p.trackYaw,field.heading));
  const catching=p.time<r.catchUntil;
  const shallow=field.deck?.092:.096;
  // Above the coastal ridge, start with a steeper descent and ease into the
  // same shallow final used by the lower runway and the carrier.
  const ridgeSlope=!field.deck&&!p.ground?.12:0;
  const ridgeSpan=Math.max(0,remaining-190);
  const glide=shallow*remaining+ridgeSlope*ridgeSpan-.031*clamp(remaining,0,32);
  if(r.phase!=='rollout'&&r.phase!=='complete'){
    if(!catching&&along>-1080&&along<aimAlong+90&&height<Math.max(48,glide+65)
      &&Math.abs(cross)<Math.max(12,remaining*.14)&&offset<.38){
      r.phase='final';
    }else if(catching||along>field.length||Math.abs(cross)>Math.max(32,remaining*.20)||offset>.67){
      r.phase='inbound';
    }
    const gateDistance=Math.hypot(along+gate,cross);
    if(gateDistance<(p.airframe?380:250)&&!catching&&height<(p.airframe?410:265))r.join=true;
    if(along>-210&&r.phase==='inbound')r.join=false;
  }
  const onFinal=r.phase!=='inbound';
  const markerAlong=onFinal?aimAlong:r.join?-425:-gate;
  const marker={...fieldPoint(field,markerAlong),alt:field.alt+(onFinal?.5:r.join?60:110)};
  const course=Math.atan2(marker.x-p.x,marker.z-p.z);
  const navRange=Math.hypot(marker.x-p.x,marker.z-p.z);
  const windX=p.weather?.windX??0,windZ=p.weather?.windZ??0;
  const windCross=windX*Math.cos(field.heading)-windZ*Math.sin(field.heading);
  const windForward=windX*Math.sin(field.heading)+windZ*Math.cos(field.heading)-field.velocity;
  const glideSlope=shallow+(ridgeSpan>0?ridgeSlope:0)-(remaining>0&&remaining<32?.031:0);
  const grade=onFinal?glide:Math.max(marker.alt-field.alt,110+Math.max(0,navRange-480)*(p.airframe?.09:.15));
  r.nav={field,along,cross,height,range,remaining,course,marker,navRange,windCross,windForward,glide,
    aimAltitude:field.alt+WHEEL_HEIGHT+grade,final:onFinal,glideSlope};
}

export function toggleGear(p){
  if(p.mode!=='live'||p.wingLoss||!p.recovery||p.recovery.phase==='rollout')return false;
  p.gearDown=!p.gearDown;p.recovery.manualUp=!p.gearDown;
  p.emit(p.gearDown?'gearDown':'gearUp');
  return true;
}

export function toggleApproach(p){
  const r=p.recovery;
  if(p.mode!=='live'||!r||p.wingLoss||r.phase==='rollout')return false;
  r.assisted=!r.assisted;r.powerBias=0;
  p.releasePilot();p.freeBank=false;p.roll=null;
  p.emit('approachAssist',r.assisted);
  return true;
}

export function cancelApproach(p){
  if(!p.recovery?.assisted)return;
  p.recovery.assisted=false;
  if(p.manualThrottle!==null){
    p.manualThrottle=clamp((p.throttle-(p.strikeFrame?220:210))/(p.strikeFrame?420:546),0,1);
  }
  p.emit('approachAssist',false);
}

export function approachControls(p,dt){
  const r=p.recovery;
  if(!r?.assisted)return null;
  const {field,course,cross,height,navRange,aimAltitude,windCross,windForward,remaining,glideSlope}=r.nav;
  const catchUp=p.time<r.catchUntil;
  const final=r.phase==='final';
  const groundSpeed=Math.max(12,p.speed/9);
  const intercept=clamp((-cross*.11-windCross)/groundSpeed,-.36,.36);
  const joinTurn=clamp((-cross*.046-windCross)/groundSpeed,-1.10,1.10);
  const direction=catchUp?field.heading:final?field.heading+intercept:r.join?field.heading+joinTurn:course;
  const err=angleDiff(direction,p.trackYaw);
  const steering=clamp(err*(final?3.5:1.8)-p.yawRate*.59,-1,1);
  const look=groundSpeed*2.8;
  const hx=Math.sin(p.trackYaw)*look,hz=Math.cos(p.trackYaw)*look;
  const hills=Math.max(p.heightAt(p.x,p.z),p.heightAt(p.x+hx*.55,p.z+hz*.55),p.heightAt(p.x+hx,p.z+hz));
  const terrainMargin=final?clamp((remaining-120)/10,0,19):38;
  const safeAltitude=Math.max(aimAltitude,hills+terrainMargin);
  const feed=final?-Math.max(8,groundSpeed+windForward)*glideSlope:0;
  const descend=final?8:Math.max(7,groundSpeed*.43);
  const desiredRate=catchUp?8:clamp((safeAltitude-p.alt)*(final?.50:.15)+feed,-descend,11);
  const density=p.airframe?densityRatio(sortieAltitude(p)):1;
  const cruise=p.airframe?Math.max(470,r.gearSpeed/Math.sqrt(density)*1.44):p.strikeFrame?.cruise??365;
  const blend=clamp((navRange-450)/1500,0,1);
  const approachSpeed=r.gearSpeed-(field.deck?windForward*3:0);
  const targetSpeed=catchUp?r.gearSpeed+60:final?approachSpeed:
    Math.max(p.airframe&&height>365?cruise:r.gearSpeed+30,approachSpeed+(cruise-approachSpeed)*blend);
  const error=targetSpeed-p.speed;
  r.powerBias=clamp(r.powerBias+error*dt*.0006,-.36,.41);
  if(!p.gearDown&&!r.manualUp&&!catchUp&&final&&height<145&&p.speed<=r.gearSpeed+55)toggleGear(p);
  const trim=p.airframe ? .04 : .17;
  const lever=clamp(trim+error*.021+r.powerBias,0,.77);
  return {steering,desiredRate,lever,brake:error<(p.braking?-12:-28),boost:catchUp};
}

export function touchLandingSurface(p,x,z,velocity,deck){
  const r=p.recovery;
  if(!r||r.phase==='rollout')return false;
  const field=r.field??deck;
  if(!field)return false;
  const {along,cross}=fieldOffset(field,x,z);
  if(field.deck?!onDeck(field,x,z):along<0||along>field.length||Math.abs(cross)>field.width*.5)return false;
  const forwardSpeed=velocity.forward-field.velocity,relativeSpeed=Math.max(0,forwardSpeed*9);
  const sink=Math.max(0,velocity.sink),crossSpeed=velocity.cross;
  const wet=Math.max(p.wetness,(p.weather?.kind==='sand'?.20:.65)*(p.weather?.intensity??0));
  const {strength,stroke}=reinforcedGear[p.modelId]??standardGear;
  const gear=p.gearDown&&p.gearPose>=.90,bank=Math.abs(p.bank);
  const yawError=Math.abs(angleDiff(p.yaw,field.heading));
  const load=Math.hypot(sink/((field.deck?5.4:6)*strength),bank/(.53*Math.sqrt(strength)),
    yawError/.67,crossSpeed/((field.deck?9:10)*(1-wet*.24)),Math.max(0,-p.pitch-.095)/.32);
  const misaligned=yawError>1.16||bank>.98||forwardSpeed< -2;
  if(misaligned||p.pitch<-.68||load>=(gear?2.72:1.46)){
    p.x=x;p.z=z;p.alt=field.alt+landingContactHeight(p);p.clearance=p.alt-field.alt;p.damageFlash=.95;p.hull=0;
    p.finish(false,misaligned?'alignment':gear?'hardLanding':'gear');
    return true;
  }
  const collapsed=!gear||load>=1.48;
  const overWires=field.deck&&along<=78&&Math.abs(cross)<field.width*.33&&yawError<.51;
  const wire=Boolean(overWires&&p.gearPose>.4);
  const late=field.deck?along>78:along>field.length-88;
  const wide=field.deck&&!overWires&&!late;
  const fast=relativeSpeed>r.gearSpeed+(field.deck?34:60)-wet*13;
  if(!collapsed&&(late||wide||fast)){
    r.phase='inbound';r.catchUntil=p.time+5;r.join=false;
    p.x=x;p.z=z;p.alt=field.alt+WHEEL_HEIGHT+.30;
    p.pathPitch=Math.max(.11,p.pathPitch);p.pitch=Math.max(.15,p.pitch);
    p.emit('goAround',late?'late':wide?'wide':'fast');
    return true;
  }
  const damage=Math.round(!gear?(r.emergency?10+14*load:24+17*load):collapsed?16+29*(load-1.48):Math.max(0,load-1.09)*28);
  const compression=clamp(.26+load*.58,.28,1);
  const side=Math.sign(p.bank)||Math.sign(crossSpeed)||1;
  r.touchdown={load,age:0,stroke,compression,peakCompression:compression,collapsed,fold:0,side,
    gearUp:p.gearPose<.15,startHeight:landingContactHeight(p),damage:Math.min(damage,p.hull)};
  p.x=x;p.z=z;p.clearance=landingContactHeight(p)-stroke*compression*p.gearPose;p.alt=field.alt+p.clearance;
  if(damage){
    p.hull=Math.max(0,p.hull-damage);p.damageFlash=collapsed?.59:.31;
    if(!p.hull){p.damageFlash=.95;p.finish(false,gear?'hardLanding':'gear');return true;}
  }
  r.phase='rollout';r.rollAlong=along;r.rollCross=cross;r.rollSpeed=relativeSpeed;r.crossSpeed=crossSpeed;
  r.wire=wire;
  r.grade=collapsed?'emergency':damage?'hard':load<.54&&Math.abs(cross)<(field.deck?4:6)?'smooth':'firm';
  p.speed=r.rollSpeed;p.pathPitch=0;p.yawRate=0;p.roll=null;p.boost=false;p.stalled=false;
  p.highG=p.highAoa=p.lowSpeed=p.overspeed=false;
  p.groundWarning=p.lowAltitude=p.bankWarning=p.sinkWarning=false;p.terrainTurn=0;
  p.emit(wire?'wire':'touchdown',r.touchdown);
  return true;
}

export function rollToStop(p,dt,keys){
  const r=p.recovery,field=r.nav.field,touch=r.touchdown;
  const wet=Math.max(p.wetness,(p.weather?.kind==='sand'?.43:.62)*(p.weather?.intensity??0));
  p.braking=r.wire||touch.collapsed||r.assisted||keys.has('KeyX');
  const drag=(r.wire?126:touch.collapsed?76:p.braking?39:17)*(1-wet*(r.wire?.20:.45));
  r.rollSpeed=Math.max(0,r.rollSpeed-drag*dt);
  r.rollAlong+=r.rollSpeed*dt/9;
  const keysSteer=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const steer=r.assisted||r.wire?0:keysSteer||(p.touchStick?.x??0);
  const lateral=steer*(touch.collapsed?1.55:4.25)*clamp(r.rollSpeed/100,0,1);
  r.crossSpeed=approach(r.crossSpeed,lateral,(r.wire?6:3.4)*(1-wet*.58),dt);
  if(r.wire||r.rollSpeed<30)r.crossSpeed=approach(r.crossSpeed,0,4.3,dt);
  r.rollCross+=r.crossSpeed*dt;
  touch.age+=dt;
  touch.compression=clamp(.23+(touch.peakCompression-.23)*Math.exp(-4*touch.age)*Math.cos(9*touch.age),0,1);
  touch.fold=touch.collapsed?clamp(touch.age/.48,0,1):0;
  const ride=touch.startHeight-touch.stroke*touch.compression*p.gearPose;
  const height=ride+(BELLY_HEIGHT-ride)*(touch.fold*touch.fold*(3-2*touch.fold));
  const pos=fieldPoint(field,r.rollAlong,r.rollCross);
  const travelYaw=field.heading+clamp(Math.atan2(r.crossSpeed,Math.max(6,r.rollSpeed/9)),-.37,.37);
  p.yaw+=angleDiff(travelYaw,p.yaw)*(1-Math.exp(-4.6*dt));p.trackYaw=travelYaw;
  p.pitch=approach(p.pitch,touch.collapsed?-.045:0,5.8,dt);
  p.bank=approach(p.bank,touch.fold*touch.side*.095,5.7,dt);p.baseBank=p.bank;
  const load=1+touch.load*1.38*Math.exp(-7.5*touch.age);
  Object.assign(p,pos,{alt:field.alt+height,clearance:height,speed:r.rollSpeed,thrust:0,boost:false,gLoad:load});
  p.peakG=Math.max(p.peakG,load);
  p.visionShade=approach(p.visionShade,0,5.4,dt);
  p.throttle=approach(p.throttle,210,4,dt);
  const offSurface=field.deck?!onDeck(field,pos.x,pos.z):r.rollAlong>=field.length||Math.abs(r.rollCross)>field.width*.57;
  if(offSurface){
    const floor=p.heightAt(pos.x,pos.z);
    const shoulder=!field.deck&&r.rollSpeed<=r.gearSpeed*.49&&r.rollAlong<field.length+20&&
      Math.abs(r.rollCross)<field.width*.83&&Math.abs(floor-field.alt)<2;
    if(!shoulder){p.damageFlash=.95;p.hull=0;p.finish(false,'overrun');return;}
    r.rollSpeed=Math.max(0,r.rollSpeed-46*dt);p.speed=r.rollSpeed;p.alt=floor+height;
  }
  if(r.rollSpeed<=0&&(!touch.collapsed||touch.fold>=1)){
    r.phase='complete';p.finish(true);
  }
}

export function retryApproach(p){
  const r=p.recovery,field=r?.field??carrierAt(p);
  if(!r||!field||p.mode!=='lost')return false;
  const pos=fieldPoint(field,-610);
  Object.assign(p,pos,{mode:'live',alt:Math.max(field.alt+72,p.heightAt(pos.x,pos.z)+36),speed:r.gearSpeed+28,
    yaw:field.heading,trackYaw:field.heading,pitch:0,pathPitch:-.05,bank:0,baseBank:0,yawRate:0,slip:0,aoa:4.4,
    wingLoss:null,wingStress:0,separation:0,aileronRate:0,coordinatedRate:0,freeBank:false,wingFlex:0,brakePose:0,burner:0,accel:0,highAoa:false,lowAltitude:false,groundWarning:false,bankWarning:false,
    gLoad:1,visionShade:0,stalled:false,damageFlash:0,terrainScrape:null,wingSweep:0,sweepMode:0,sweepTarget:0,sweepRate:0,slatAngle:0,roll:null,deathCause:'',hull:r.checkpointHull,
    engineState:'running',engineClock:0,thrust:9,throttle:315,manualThrottle:null,boost:false,braking:false,gearDown:true,gearPose:1});
  if(p.systems)p.systems.fuel=r.checkpointFuel??100;
  Object.assign(r,{manualUp:false,phase:'inbound',join:true,catchUntil:0,powerBias:0,rollSpeed:0,touchdown:null,wire:false});
  p.clearance=p.alt-p.heightAt(p.x,p.z);
  p.releasePilot();updateRecovery(p);p.emit('approachRetry');
  return true;
}
