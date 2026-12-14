import {setup,arrange,tickOps} from './operations.js?v=pace-71';
import {beginEscape,moveEscape} from './ejection.js?v=pilot-54';
import {clamp,angleDiff,approach,project,relativeTo,recordTrail} from './geometry.js?v=camera-4';
import {newOpponent,newPatrolContact,flyOpponent,markIncoming,attackScore,rotatePatrolPass,commitCobraPass} from './opponents.js?v=pace-71';
import {advanceAirframe,nextVisionShade,WING_LIMIT} from './aerodynamics.js?v=pace-71';
import {FIELD,INTERCEPTORS,beginIntercept,rollOnRunway,advanceIntercept,availableTarget,directorPitch,toggleDirector} from './intercept.js?v=pace-71';
import {climbAirspeed,sortieAltitude} from './interceptor-physics.js?v=damage-68';
import {DUEL_AIRFRAMES,RIVALS} from './duel-airframes.js?v=aces-66';
import {PATROL_AIRFRAMES} from './patrol-airframes.js?v=damage-68';
import {MISSIONS} from './missions.js?v=tomcat-39';
import {arcadeAxes,smoothKeyAxis,AFTERBURNER_THRESHOLD,controlTuning} from './pilot-assist.js?v=flight-horizon-47';
import {beginLesson,moveDrone,advanceLesson} from './flight-school.js?v=pace-71';
import {scanTerrain,advisedRoll,METRES_PER_UNIT} from './ground-awareness.js?v=weather-22';
import {scrapeTerrain,TERRAIN_CONTACT_HEIGHT} from './terrain-contact.js?v=terrain-contact-37';
import {cardFor,loadRack,takeStation,selectNext,shotDelay} from './arcade-stores.js?v=felon-65';
import {missileStation} from './missile-stores.js?v=felon-65';
import {STRIKE_AIRFRAMES,beginGroundRaid,groundGunTarget,groundLockTarget,strikeTarget,advanceGroundRaid} from './ground-raid.js?v=felon-65';
import {desertHeight,DESERT_STRIP} from './desert-map.js?v=altitude-48';
import {RECON_AIRFRAMES,beginRecon,reconSetup} from './recon.js?v=pace-71';
import {landingContactHeight,beginPatrol,carrierAt,onDeck,launchFromCarrier,beginRecovery,updateLandingWeather,updateGear,
  updateRecovery,toggleGear,toggleApproach,cancelApproach,approachControls,touchLandingSurface,rollToStop,retryApproach} from './landing.js?v=sound-70';
import {advanceEnemyGuns,clearEnemyGuns} from './air-guns.js?v=pace-71';
import {makeBombBay,dropRangeBomb,advanceBombBay} from './range-bombs.js?v=free-bombs-34';
import {COBRA_DURATION,COBRA_PITCH,cobraStrength} from './cobra.js?v=felon-65';
import {trackMach} from './airflow-art.js?v=damage-68';
export {clamp,angleDiff,project,viewFor,cameraFor,relativeTo,headingDegrees} from './geometry.js?v=camera-4';

const RIVAL_MISSION={...MISSIONS.dogfight,stages:[1]};
export const LOCK_SECONDS=.5;
const PLAYER_MISSILE_SPEED=.8;
export const WAVES=MISSIONS.patrol.stages;
export const TOTAL=WAVES.reduce((sum,n)=>sum+n,0);
export const ASSIST_RADIUS=2.53; // All three distances are measured in HUD ring radii.
const FOLLOW_RADIUS=2.88;
const SEEK_TRAVEL=2.00;
const RADAR_TAP_GAP=1.05;
const COBRA_DODGE_WINDOW=1.15;
const leftRight=keys=>Number(keys.has('KeyD'))-Number(keys.has('KeyA'));

export function cobraCanDivert(threat){
  return threat&&!threat.free&&!threat.training&&threat.kind!=='sam'&&threat.ttl<=COBRA_DODGE_WINDOW;
}

function moveMarker(body,dt) {
  const distance=body.speed*dt, horizontal=Math.cos(body.pitch)*distance;
  body.x+=Math.sin(body.heading)*horizontal;
  body.z+=Math.cos(body.heading)*horizontal;
  body.alt+=Math.sin(body.pitch)*distance;
  recordTrail(body,dt,.055,24);
}

export class Flight {
  constructor(emit=()=>{},random=Math.random,weather=null) {
    this.emit=emit;this.random=random;this.weather=weather;
    this.coastalHeightAt=()=>0;
    this.heightAt=(x,z)=>this.carrier?0:this.ground?desertHeight(x,z):this.coastalHeightAt(x,z);
    this.cameraHeightAt=(x,z)=>{
      const deck=carrierAt(this);
      return onDeck(deck,x,z)?deck.alt:this.heightAt(x,z);
    };
    this.missionId='intercept';this.interceptAircraft='mig25';this.interceptStart='runway';this.duelStyle='series';this.rivalChoice=null;this.duelAircraft='f18';
    this.patrolAircraft='f18';this.strikeAircraft='a10';this.nightAircraft='f18';
    this.reconSettings=reconSetup();this.controlTuning=controlTuning();
    this.profile='arcade';this.mode='ready';this.clear();
  }
  get rival(){return !this.op&& this.missionId==='dogfight'&&this.duelStyle==='rival'?this.rivalChoice??(this.duelAircraft==='su57'?'f22':'su57'):null;}
  get mission(){return this.rival?RIVAL_MISSION:MISSIONS[this.missionId];}
  get duelFrame(){return this.duelAirframe??null;}
  get night(){return this.missionId==='night'&&!this.lesson;}
  get nightLighting(){return this.night&&this.reconSettings.light==='night';}
  get modelId(){return this.lesson?'f18':this.night?this.nightAircraft:this.carrier?this.patrolAircraft:
    this.ground?this.strikeAircraft:this.airframe?this.interceptAircraft:this.duelFrame?this.duelAircraft:'f18';}
  get equipment(){return this.strikeFrame??this.airframe??this.duelFrame;}
  get station(){return this.rack?this.rack[0]:missileStation(this.modelId,this.rockets);}
  get missileName(){return this.station?.type.name??this.equipment?.store??'AIM-9X';}
  get shotCard(){return cardFor(this.station?.type);}
  get arcadeReach(){
    const c=this.shotCard;
    return this.raid?Math.min(this.airframe.engagementRange,c.reach*(c.style==='close'?1.68:3.53)):c.reach;
  }
  cycleStore(){return selectNext(this);}
  get canTapRadar(){
    return this.mode==='live'&&!this.escape&&!this.night&&!this.ground&&!this.rear&&!this.wingLoss&&!this.recovery&&
      !this.raid?.onGround&&!this.onCarrier&&this.station?.type.radarTap===true;
  }
  get radarMark(){
    const mark=this.radarTaps;
    if(!mark||!this.canTapRadar||(mark.taps<3&&this.time-mark.at>RADAR_TAP_GAP)||
      !this.bots.includes(mark.target)||!this.isRadarContact(mark.target))return null;
    return mark;
  }
  get lockSeconds(){return this.lesson||!this.station?LOCK_SECONDS:this.shotCard.lock;}
  get goal(){return this.mission.stages.reduce((sum,n)=>sum+n,0);}
  get searchRadius(){return this.profile==='arcade'?2.95:ASSIST_RADIUS;}
  get rollCue(){return advisedRoll(this);}
  get onCarrier(){return this.carrier?.state==='parked'||this.carrier?.state==='catapult';}
  get rollingOut(){return this.recovery?.phase==='rollout';}
  get engineFire(){return this.engineState==='fire'||this.engineState==='isolated';}
  get singleMotor(){return ['f16','f35'].includes(this.modelId);}
  get powerFactor(){
    const [l,r]=this.systems.engines;
    return this.singleMotor?Math.min(1,l/50):l&&r?1: (l||r) ? .79 : 0;
  }
  get enginePowered(){return this.systems.fuel>0&&this.powerFactor>0&&(this.engineState==='running'||this.engineState==='fire');}
  get canDivert(){
    return this.mode==='live'&&!this.escape&&!this.wingLoss&&!this.lesson&&!this.recovery&&!this.raid?.onGround&&
      (!this.carrier||this.carrier.state==='contact')&&this.hull>0&&this.hull<100;
  }
  emergencyReturn(){
    if(!this.canDivert)return false;
    if(this.raid)this.raid.fast=false;
    clearEnemyGuns(this);beginRecovery(this,FIELD,DESERT_STRIP,true);
    return true;
  }
  damageSystems(side,amount){
    const s=this.systems,i=side>0?1:0;
    this.scars[i]+=amount;
    const local=this.scars[i],total=this.scars[0]+this.scars[1];
    if(this.singleMotor)s.engines[0]=Math.max(0,100-Math.round(total*1.13));
    else s.engines[i]=Math.max(0,100-Math.floor(2.1*local));
    s.leaks[i]=local>=16?Math.min(.44,.12+local*.004):0;
    s.fin=Math.max(...this.scars)>=52;s.bus=total>=60?2:total>=29?1:0;
  }
  get canToggleLimiter(){return this.mode==='live'&&!this.escape&&(this.modelId==='su27'||this.modelId==='su57')&&!this.raid&&!this.recovery&&!this.wingLoss;}
  get cobraActive(){return this.time-this.cobraAt<COBRA_DURATION;}
  get cobraPose(){return this.cobraActive?cobraStrength(this.time-this.cobraAt):0;}
  get indicatedAoa(){return this.aoa+this.cobraPose*COBRA_PITCH*180/Math.PI;}
  get canCobra(){
    return this.canToggleLimiter&&this.limiterOff&&this.time>=this.cobraReadyAt&&!this.roll&&!this.gearDown&&
      !this.stalled&&this.speed>=280&&this.clearance>20&&Math.abs(this.pathPitch)<.58&&Math.abs(this.baseBank)<.92;
  }
  get levelAssist(){return this.controlTuning.level??(this.profile==='arcade'||this.raid?1:0);}
  setProfile(id){
    if(!['ready','paused'].includes(this.mode)||!['arcade','classic'].includes(id))return false;
    this.profile=id;this.releasePilot();return true;
  }
  setControlTuning(settings){
    if(this.mode!=='ready'&&this.mode!=='paused')return false;
    this.controlTuning=controlTuning(settings);this.releasePilot();return true;
  }
  releasePilot(){
    this.pointerAim=null;this.touchStick=null;this.mouseGun=false;this.assistSide=0;this.assistPull=0;
    this.keySide=0;this.keyPull=0;this.levelAltitude=null;
  }
  clear() {
    this.releasePilot();
    this.weather?.reset();
    Object.assign(this,{
      op:null,rack:null,rackMask:null,nextShotAt:0,vector:null,escape:null,scars:[0,0],systems:{engines:[100,100],fuel:100,leaks:[0,0],bus:0,fin:false},raid:null,airframe:null,duelAirframe:null,ground:null,strikeFrame:null,lesson:null,carrier:null,patrolPass:null,recovery:null,bombBay:null,
      gearDown:false,gearPose:0,wingSweep:0,sweepTarget:0,sweepRate:0,sweepMode:0,slatAngle:0,coordinatedRate:0,burner:0,wingFlex:0,brakePose:0,accel:0,wetness:0,roundsFired:0,gunHits:0,launches:0,missileHits:0,
      wave:0,kills:0,hull:100,rockets:this.mission.rockets,rounds:240,flares:this.mission.flares,time:0,waveTime:0,
      x:550,z:95,alt:this.missionId==='dogfight'?112:55,yaw:0,pitch:.025,bank:0,baseBank:0,yawRate:0,
      pathPitch:.025,trackYaw:0,slip:0,separation:0,aileronRate:0,freeBank:false,thrust:17.65,gLoad:1,peakG:1,visionShade:0,stalled:false,highG:false,wingStress:0,wingLoss:null,exit:null,
      speed:398,mach:0,supersonic:false,throttle:398,manualThrottle:null,boost:false,braking:false,flapAngle:0,aileronAngle:0,elevatorAngle:0,flapsExtended:false,
      lastHitSide:0,clearance:55,groundWarning:false,warningIn:0,terrainScrape:null,
      lowAltitude:false,bankWarning:false,terrainTurn:0,leftMargin:Infinity,rightMargin:Infinity,
      rear:false,lastSide:1,roll:null,deathCause:'',lock:0,lockId:null,seekX:0,seekY:0,radarTaps:null,
      aoa:3.4,highAoa:false,lowSpeed:false,overspeed:false,sinkWarning:false,
      limiterOff:false,cobraAt:-Infinity,cobraReadyAt:0,
      engineState:'running',engineClock:0,restartTapAt:-Infinity,
      sixWarning:false,rearPressure:0,
      nextId:1,bots:[],missiles:[],lastLaunch:null,threats:[],gunWait:0,reload:0,flareWait:0,flareCover:0,
      fireWait:6.8,between:0,damageFlash:0
    });
    clearEnemyGuns(this);
  }
  selectInterceptor(id){
    if(this.mode!=='ready'||!Object.hasOwn(INTERCEPTORS,id))return false;
    this.interceptAircraft=id;return true;
  }
  selectInterceptStart(id){
    if(this.mode!=='ready'||(id!=='runway'&&id!=='air'&&id!=='merge'))return false;
    this.interceptStart=id;return true;
  }
  selectDuelAircraft(id){
    if(this.mode!=='ready'||!Object.hasOwn(DUEL_AIRFRAMES,id))return false;
    this.duelAircraft=id;return true;
  }
  selectRival(id){
    if(this.mode!=='ready'||(id!=='series'&&!Object.hasOwn(RIVALS,id)))return false;
    this.duelStyle=id==='series'?'series':'rival';
    this.rivalChoice=id==='series'?null:id;
    return true;
  }
  selectPatrolAircraft(id){
    if(this.mode!=='ready'||!Object.hasOwn(PATROL_AIRFRAMES,id))return false;
    this.patrolAircraft=id;return true;
  }
  selectStrikeAircraft(id){
    if(this.mode!=='ready'||!Object.hasOwn(STRIKE_AIRFRAMES,id))return false;
    this.strikeAircraft=id;return true;
  }
  selectReconAircraft(id){
    if(this.mode!=='ready'||!Object.hasOwn(RECON_AIRFRAMES,id))return false;
    this.nightAircraft=id;return true;
  }
  setReconSettings(settings){
    if(this.mode!=='ready')return false;
    this.reconSettings=reconSetup(settings);return true;
  }
  toggleClimb(){return !this.recovery&&toggleDirector(this);}
  toggleLimiter(){
    if(!this.canToggleLimiter||this.cobraActive)return false;
    this.limiterOff=!this.limiterOff;
    this.levelAltitude=null;
    this.emit('limiter',this.limiterOff);
    return true;
  }
  startCobra(){
    if(!this.canToggleLimiter||this.cobraActive)return false;
    if(!this.canCobra){
      this.emit('info',!this.limiterOff?['Выключи ограничитель угла атаки.','Switch off the angle-of-attack limiter.']:
        this.time<this.cobraReadyAt?['Дай скорости восстановиться.','Give the jet time to recover.']:
          ['Для «Кобры» выровняй самолёт, набери скорость и высоту.','Level out and regain speed and height for Cobra.']);
      return false;
    }
    this.cobraAt=this.time;this.cobraReadyAt=this.time+5;
    commitCobraPass(this);
    this.releasePilot();this.resetLock();this.emit('cobra');
    return true;
  }
  toggleGear(){return toggleGear(this);}
  toggleApproach(){return toggleApproach(this);}
  cancelApproach(){cancelApproach(this);}
  retryApproach(){return retryApproach(this);}
  dropBomb(kind){return dropRangeBomb(this,kind);}
  selectMission(id){
    if(this.mode!=='ready'||!Object.hasOwn(MISSIONS,id))return false;
    this.missionId=id;this.clear();return true;
  }
  briefing(){
    if(this.mode==='live')return;
    this.mode='ready';this.clear();this.emit('briefing');
  }
  start(id=this.missionId,kind=this.op?.kind) {
    if(kind)id='dogfight';
    if(!Object.hasOwn(MISSIONS,id))return false;
    const restartPlan=this.mode==='paused'&&id===this.missionId?this.weather?.plan:null;
    this.missionId=id;
    this.clear();this.alt=Math.max(this.alt,this.heightAt(this.x,this.z)+40);
    this.clearance=this.alt-this.cameraHeightAt(this.x,this.z);
    this.mode='live';
    if(kind)setup(this,kind);
    if(id==='intercept')beginIntercept(this);
    else if(id==='desert')beginGroundRaid(this);
    else if(id==='night'){
      beginRecon(this);
      if(this.modelId==='bomber')this.bombBay=makeBombBay();
    }
    else if(id==='patrol'){
      const frame=PATROL_AIRFRAMES[this.patrolAircraft];
      if(frame.swingWing){
        this.duelAirframe=frame;this.rockets=frame.rockets;this.flares=frame.flares;this.rounds=frame.rounds;
      }
      beginPatrol(this);
    }
    else{
      if(id==='dogfight'){
        this.duelAirframe=DUEL_AIRFRAMES[this.duelAircraft];
        this.rockets=this.duelAirframe.rockets;this.flares=this.duelAirframe.flares;
      }
      if(kind!=='race'&&kind!=='sos')this.spawnWave();
      else this.rockets=this.rounds=0;
    }
    loadRack(this);
    // An airborne start can already be supersonic. Emit a boom only on a crossing.
    trackMach(this,this.speed,sortieAltitude(this));
    this.weather?.start(id,this.yaw,restartPlan,id==='night'?this.reconSettings.weather:'forecast',sortieAltitude(this));
    this.emit('start');
  }
  startTraining(){
    this.clear();this.mode='live';beginLesson(this);this.emit('start');
  }
  repeatLesson(){
    if(!this.lesson)return;
    const {stage,passed}=this.lesson,elapsed=this.time;
    this.clear();this.time=elapsed;this.mode='live';beginLesson(this,stage,passed);
    this.emit('lessonRetry');
  }
  resetLock(){this.lock=0;this.lockId=null;this.seekX=0;this.seekY=0;this.radarTaps=null;}
  setRear(value){
    this.rear=this.mode==='live' && !this.escape && !this.wingLoss && Boolean(value);
    if(this.rear){this.resetLock();this.releasePilot();}
  }
  pause(keepTrack=false){
    if(this.mode!=='live')return;
    this.restartTapAt=-Infinity;
    this.mode='paused';this.rear=false;this.releasePilot();if(!keepTrack)this.resetLock();this.emit('pause');
  }
  resume(){if(this.mode==='paused'){this.mode='live';this.emit('resume');}}
  spawnWave(){
    const duel=this.missionId==='dogfight';
    clearEnemyGuns(this);
    this.waveTime=0;this.between=0;this.fireWait=this.carrier?4.5:6.8-this.wave*.65;
    this.rearPressure=0;this.sixWarning=false;this.resetLock();
    const count=this.op?.size||(this.op?.kind==='endless'?Math.min(4,1+Math.floor((this.op.round-1)/3)):this.mission.stages[this.wave]);
    this.bots=Array.from({length:count},(_,i)=>this.carrier?newPatrolContact(this,i):newOpponent(this,i));
    if(this.op)arrange(this);
    if(duel)this.fireWait=this.bots[0].pilot.attackDelay;
    const leader=this.bots.find(b=>b.runner);
    if(leader){
      const leg=1820-this.wave*150,course=leader.heading;
      this.exit={leader,x:leader.x+Math.sin(course)*leg,z:leader.z+Math.cos(course)*leg,leg,remaining:leg};
    }else this.exit=null;
  }
  terrainBetween(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,dy=b.alt-a.alt;
    const steps=Math.ceil(Math.hypot(dx,dz)/11);
    for(let i=1;i<steps;i++){
      const k=i/steps;
      if(this.heightAt(a.x+dx*k,a.z+dz*k)>a.alt+dy*k+1)return true;
    }
    return false;
  }
  startRoll(side=this.lastSide) {
    if(this.mode!=='live' || this.escape || this.wingLoss || this.roll || this.cobraActive || this.raid?.onGround || this.onCarrier || this.rollingOut)return false;
    this.lastSide=side<0?-1:1;this.roll={side:this.lastSide,t:0,entryBank:this.baseBank};
    this.emit('roll',this.lastSide);return true;
  }
  igniteEngine(){
    if(this.engineFire||this.mode!=='live'||this.escape||this.wingLoss)return;
    this.engineState=this.enginePowered?'fire':'isolated';
    this.engineClock=0;this.restartTapAt=-Infinity;this.boost=false;
  }
  cutThrust(){
    if(this.mode!=='live'||this.escape||this.wingLoss||(!this.enginePowered&&this.engineState!=='starting'))return false;
    this.engineState=this.engineFire?'isolated':'off';
    this.throttle=0;this.thrust=0;this.boost=false;this.restartTapAt=-Infinity;
    if(this.manualThrottle!==null)this.manualThrottle=0;
    this.emit('engineCut');return true;
  }
  extinguishEngine(){
    if(this.mode!=='live'||this.escape||this.wingLoss||this.engineState!=='isolated')return false;
    this.engineState='off';this.engineClock=0;this.restartTapAt=-Infinity;
    this.emit('fireOut');return true;
  }
  tapRestart(now=this.time){
    if(this.mode!=='live'||this.escape||this.wingLoss||this.engineState!=='off'||!this.powerFactor||!this.systems.fuel)return false;
    const interval=now-this.restartTapAt;
    if(interval<0||interval>.5){this.restartTapAt=now;return false;}
    this.restartTapAt=-Infinity;this.engineState='starting';this.engineClock=0;
    this.emit('engineStart');return true;
  }
  advanceEngine(dt){
    const s=this.systems;
    s.fuel=Math.max(0,s.fuel-dt*(s.leaks[0]+s.leaks[1]));
    if(!s.fuel||!this.powerFactor){this.engineState='off';this.thrust=0;this.boost=false;return;}
    if(this.engineState==='starting'){
      this.engineClock+=dt;
      if(this.engineClock>=1){
        this.engineState='running';this.engineClock=0;this.throttle=398;
        this.emit('engineReady');
      }
    }else if(this.engineFire){
      this.engineClock+=dt;
      if(this.engineClock>=2.5){
        this.engineClock-=2.5;
        this.hull=Math.max(0,this.hull-(this.enginePowered?3:1));
        if(!this.hull)this.breakApart('fire');
      }
    }
  }
  movePlayer(dt,keys){
    if(this.raid?.onGround){rollOnRunway(this,dt,keys);return;}
    if(this.onCarrier){launchFromCarrier(this,dt,keys);return;}
    if(this.rollingOut){rollToStop(this,dt,keys);return;}
    const turn=leftRight(keys),manualPitch=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
    const aileron=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    const keyboardBoost=keys.has('ShiftLeft')||keys.has('ShiftRight');
    if(this.recovery||turn||manualPitch||aileron)this.pointerAim=null;
    if(turn||manualPitch||aileron||keyboardBoost||keys.has('KeyX')||keys.has('KeyQ')||
      Math.hypot(this.touchStick?.x??0,this.touchStick?.y??0)>.16||this.pointerAim)cancelApproach(this);
    this.keySide=smoothKeyAxis(this.keySide,turn,dt);
    this.keyPull=smoothKeyAxis(this.keyPull,manualPitch,dt);
    let side=this.keySide,vertical=this.keyPull;
    if(this.profile==='arcade')({side,vertical}=arcadeAxes(this,dt,side,vertical));
    else{
      if(this.airframe)vertical*=Math.abs(vertical);
      side ||= this.touchStick?.x??0;
      vertical ||= this.touchStick?.y??0;
    }
    side=clamp(side*this.controlTuning.roll,-1,1);
    vertical=clamp(vertical*this.controlTuning.pitch,-1,1);
    if(this.raid)vertical=directorPitch(this,manualPitch,vertical);
    if(Math.abs(side)>.04)this.lastSide=Math.sign(side);
    this.rear=keys.has('KeyC');
    const wasBoosting=this.boost,wasBraking=this.braking;
    const climbPower=this.raid?.director&&!keys.has('KeyX')&&
      (!this.raid.qualified||this.speed<climbAirspeed(this,sortieAltitude(this))+(wasBoosting?90:40));
    const landing=approachControls(this,dt);
    const departure=this.carrier?.state==='departed'&&this.time<this.carrier.climbUntil;
    if(departure&&(turn||manualPitch||this.pointerAim||Math.abs(this.touchStick?.y??0)>.16))this.carrier.climbUntil=this.time;
    const pathControl=landing??(departure&&this.time<this.carrier.climbUntil?{desiredRate:clamp((64-this.alt)*.23,0,7)}:null);
    if(landing)side=landing.steering;
    this.braking=landing?.brake??keys.has('KeyX');
    const lever=landing?.lever??(this.raid?.director?null:this.manualThrottle);
    const leverBoost=lever!==null&&lever>=AFTERBURNER_THRESHOLD&&!this.braking;
    this.boost=!this.braking&&this.engineState==='running'&&(keyboardBoost||climbPower||leverBoost||landing?.boost||this.time<(this.recovery?.catchUntil??0));
    if(this.boost&&!wasBoosting)this.emit('boost');
    if(this.braking&&!wasBraking)this.emit('brake');
    if(keys.has('KeyQ')&&!aileron&&!this.roll)this.startRoll();
    const levelFlight=!pathControl&&!(this.recovery?.phase==='final'&&this.gearDown)&&
      !this.raid?.director&&!this.pointerAim&&!manualPitch&&Math.abs(this.keyPull)<.10&&Math.abs(this.touchStick?.y??0)<.04;
    const [left,right]=this.scars,wear=Math.min(1,(left+right)/100);
    // Gradually reduce response. Keep the landing assist available on a damaged jet.
    const authority=1-.27*wear-(Math.max(left,right)>=49?.21:0);
    if(!landing)side=side*authority*(this.systems.fin?.78:1)+(right-left)*.0012+(this.systems.fin?.042*Math.sin(this.time*2):0);
    advanceAirframe(this,dt,side,vertical*(1-.15*wear),aileron*this.controlTuning.roll*authority,lever!==null&&keyboardBoost?1:lever,
      levelFlight?this.levelAssist:0,pathControl);
    if(!this.flapsExtended&&this.flapAngle>=8){this.flapsExtended=true;this.emit('flapDown');}
    if(this.flapsExtended&&this.flapAngle<=3){this.flapsExtended=false;this.emit('flapUp');}
    if(Math.abs(this.gLoad)>WING_LIMIT && this.wingStress>=1){
      this.wingLoss={side:this.lastSide,age:0,load:this.gLoad};this.roll=null;this.rear=false;
      this.boost=false;this.braking=false;this.threats=[];this.resetLock();this.damageFlash=.52;
      this.emit('wingBreak',this.wingLoss);return;
    }
    const airSpeed=this.speed/9,travel=airSpeed*Math.cos(this.pathPitch);
    const {windX=0,windY=0,windZ=0}=this.weather??{};
    const climb=airSpeed*Math.sin(this.pathPitch)+windY;
    const sn=Math.sin(this.trackYaw),cs=Math.cos(this.trackYaw);
    const ox=this.x,oz=this.z,oh=this.alt;
    const vx=travel*sn+windX,vz=travel*cs+windZ;
    this.x+=vx*dt;this.z+=vz*dt;
    this.alt=Math.max(-3,this.alt+climb*dt);
    this.clearance=this.alt-this.cameraHeightAt(this.x,this.z);
    const descent=dt>0?(oh-this.alt)/dt:0;
    this.sinkWarning=descent>(this.sinkWarning?9:15) && this.clearance<(this.sinkWarning?105:86);
    const pieces=Math.max(1,Math.ceil(Math.hypot(this.x-ox,this.z-oz)/2));
    for(let i=1;i<=pieces;i++) {
      const k=i/pieces,x=ox+(this.x-ox)*k,z=oz+(this.z-oz)*k;
      const h=oh+(this.alt-oh)*k,deck=carrierAt(this,this.time-dt*(1-k));
      const overDeck=onDeck(deck,x,z),surface=overDeck?deck.alt:this.heightAt(x,z);
      const field=this.recovery?.field??deck;
      if(this.recovery&&field&&h<=field.alt+landingContactHeight(this)&&oh>=field.alt+1.5){
        const s=Math.sin(field.heading),c=Math.cos(field.heading);
        if(touchLandingSurface(this,x,z,{forward:vx*s+vz*c,cross:vx*c-vz*s,sink:descent},deck))return;
      }
      if(h<=surface+TERRAIN_CONTACT_HEIGHT){
        if(!overDeck&&surface>=1&&scrapeTerrain(this,{x,z,alt:surface},{x:vx,y:climb,z:vz},dt))return;
        this.x=x;this.z=z;this.clearance=TERRAIN_CONTACT_HEIGHT;this.alt=surface+this.clearance;
        this.hull=0;this.damageFlash=.95;
        this.finish(false,overDeck?'deck':surface<1?'water':'terrain');return;
      }
    }
    this.warningIn-=dt;
    if(this.warningIn<=0){
      this.warningIn=.12;
      const nav=this.recovery?.nav;
      if(nav?.final&&this.gearDown&&Math.abs(nav.cross)<20&&nav.remaining> -40&&!this.sinkWarning){
        this.groundWarning=this.lowAltitude=this.bankWarning=false;this.terrainTurn=0;
      }else scanTerrain(this,travel,climb);
    }
  }
  fallWithoutWing(dt){
    const loss=this.wingLoss;loss.age+=dt;this.damageFlash=Math.max(0,this.damageFlash-dt*1.15);
    this.visionShade=nextVisionShade(this.visionShade,0,dt);
    this.bank=angleDiff(this.bank+loss.side*(1.5+loss.age)*dt,0);
    this.pathPitch=Math.max(-1.14,this.pathPitch-(.51+loss.age*.16)*dt);
    this.pitch=approach(this.pitch,this.pathPitch-.12,2.4,dt);
    this.trackYaw=angleDiff(this.trackYaw+loss.side*.32*dt,0);this.yaw=this.trackYaw;
    const travel=this.speed/9*dt;
    this.x+=Math.sin(this.trackYaw)*Math.cos(this.pathPitch)*travel;
    this.z+=Math.cos(this.trackYaw)*Math.cos(this.pathPitch)*travel;
    const ground=this.heightAt(this.x,this.z);this.alt=Math.max(ground+2,this.alt+Math.sin(this.pathPitch)*travel);
    this.clearance=this.alt-ground;
    if(loss.age>=1.45 || this.clearance<=2.01){this.hull=0;this.finish(false,'wing');}
  }
  sightTarget(v,forGun=false){
    if(this.rear)return null;
    if(this.ground)return forGun?{bot:groundGunTarget(this,v)}:groundLockTarget(this,v);
    let best=Infinity,result=null,tracked=null,priority=null;
    const range=!forGun&&this.raid?this.airframe.engagementRange:700;
    for(const b of this.bots){
      if((!forGun&&!availableTarget(this,b))||(forGun&&b.role==='bomber'&&!this.raid?.qualified)||b.occluded || (!forGun&&b.claimed) || b.range>range)continue;
      const p=project(b,this,v),dx=(p.x-v.cx)/v.r,dy=(p.y-v.cy)/v.r;
      const distance=Math.hypot(dx,dy),following=!forGun&&b.id===this.lockId;
      const radius=forGun?1:(following?(this.profile==='arcade'?3.27:FOLLOW_RADIUS):this.searchRadius);
      if(!p.visible || p.range>range || distance>radius)continue;
      const sight={bot:b,dx,dy,distance};
      if(following)tracked=sight;
      if(!forGun&&b.role==='bomber'&&distance<(this.profile==='arcade'?1.85:1.38))priority=sight;
      if(distance<best){best=distance;result=sight;}
    }
    return priority??tracked??result;
  }
  insideRing(sight){return sight && Math.hypot(sight.dx-this.seekX,sight.dy-this.seekY)<=1;}
  inSight(v,forGun=false){
    const sight=this.sightTarget(v,forGun);
    return sight && (forGun||this.insideRing(sight))?sight.bot:null;
  }
  isRadarContact(b){
    return b.hp>0&&!b.training&&!b.claimed&&!b.occluded&&availableTarget(this,b);
  }
  tapRadar(b){
    if(!this.canTapRadar||!this.bots.includes(b)||!this.isRadarContact(b))return false;
    const previous=this.radarMark;
    if(previous?.target===b&&previous.taps===3)return true;
    if(previous?.taps===3)this.resetLock();
    const taps=previous?.target===b?previous.taps+1:1;
    this.radarTaps={target:b,taps,at:this.time};
    this.emit(taps===3?'radarLock':'radarTap',taps);
    return true;
  }
  updateLock(dt,v){
    if(this.night||this.rear||!this.rockets){this.resetLock();return;}
    const radar=this.radarMark;
    if(!radar&&this.radarTaps){
      if(this.radarTaps.taps===3)this.resetLock();
      else this.radarTaps=null;
    }
    if(radar?.taps===3){
      const point=project(radar.target,this,v);
      this.seekX=approach(this.seekX,point.visible?clamp((point.x-v.cx)/v.r,-SEEK_TRAVEL,SEEK_TRAVEL):0,18,dt);
      this.seekY=approach(this.seekY,point.visible?clamp((point.y-v.cy)/v.r,-SEEK_TRAVEL,SEEK_TRAVEL):0,18,dt);
      this.lockId=radar.target.id;this.lock=this.lockSeconds;
      return;
    }
    const near=this.sightTarget(v);
    let wantedX=0,wantedY=0;
    if(near && near.distance>.14){
      const travel=this.profile==='arcade'?2.48:SEEK_TRAVEL;
      const weight=Math.min(travel,(near.distance-.14)*.94)/near.distance;
      wantedX=near.dx*weight;wantedY=near.dy*weight;
    }
    this.seekX=approach(this.seekX,wantedX,18,dt);this.seekY=approach(this.seekY,wantedY,18,dt);
    const candidate=this.insideRing(near)?near.bot:null;
    if(!candidate || candidate.id!==this.lockId){
      const lostTrack=this.lock>=this.lockSeconds*.7;
      this.lockId=candidate?.id??null;this.lock=0;
      if(candidate)this.emit('acquire',candidate);else if(lostTrack)this.emit('lockBreak');
      return;
    }
    const old=this.lock,limit=this.lockSeconds;this.lock=Math.min(limit,old+dt+Number.EPSILON);
    if(old<limit && this.lock===limit)this.emit('locked',candidate);
    else if(Math.floor(this.lock*2)>Math.floor(old*2))this.emit('trackBeat',Math.floor(this.lock*2));
  }
  missile(v){
    if(this.mode!=='live' || this.escape || this.wingLoss || this.rear || this.recovery || this.bombBay?.loss)return false;
    if(this.raid?.onGround||this.onCarrier){this.emit('info',['Сначала выполни взлёт.','Take off first.']);return false;}
    const mark=this.radarMark,radarTarget=mark?.taps===3?mark.target:null;
    const b=this.night?null:radarTarget??this.inSight(v);
    if(this.raid&&!this.raid.qualified&&!b){this.emit('info',['Сначала набери 25 км.','Climb to 25 km first.']);return false;}
    if(!this.rockets){this.emit('denied');this.emit('info',['Ракеты закончились · E — пулемёт','Missiles depleted · E for gun']);return false;}
    if(!this.night&&(!b||(!radarTarget&&(this.lockId!==b.id||this.lock<this.lockSeconds))||this.terrainBetween(this,b))){
      this.emit('denied');
      const beyond=this.raid&&this.raid.bomber.range>this.arcadeReach;
      const reason=radarTarget?['Цель закрыта рельефом','Target behind terrain']:
        beyond?['Цель вне зоны пуска · смотри отметку АВАКС','Target out of range · check the AWACS fix']:
          ['Подведи цель к меткам и дождись захвата · '+this.lockSeconds+' с','Keep the target in the ring to lock · '+this.lockSeconds+' s'];
      this.emit('info',reason);
      return false;
    }
    if(this.time<this.nextShotAt||!this.station)return false;
    const card=this.shotCard,station=takeStation(this);
    this.nextShotAt=this.time+shotDelay(card,station.internal);
    this.launches++;
    if(b)b.claimed=true;
    const side=Math.sign(station.x||1),cs=Math.cos(this.yaw),sn=Math.sin(this.yaw);
    const corridor=this.raid&&!this.recovery;
    const missileSpeed=this.lesson?1:card.pace*(corridor?1.28:1);
    const missileTurn=this.lesson?1:card.agility;
    const missileLife=this.lesson?5.2:card.life*(corridor?1.83:1);
    const protectedRoll=card.bonus+(radarTarget?.id===b?.id&&radarTarget?.id!=null?.19:0);
    const shot={target:b,x:this.x+side*5*cs+4*sn,z:this.z-side*5*sn+4*cs,alt:this.alt-2,
      heading:this.yaw,pitch:this.pitch-.045,speed:178*PLAYER_MISSILE_SPEED*missileSpeed,topSpeed:218*PLAYER_MISSILE_SPEED*missileSpeed,
      turn:missileTurn,age:0,life:missileLife,radarTrack:Boolean(b&&station?.type.radarTap),
      free:this.night,history:[],sampleIn:0,station,card,guard:protectedRoll,launchedAt:this.time};
    this.missiles.push(shot);this.lastLaunch=shot;
    if(b&&!this.ground){
      if(b.role==='bomber'){if(b.decoys>0&&!b.defenseWait)b.reactAt=.37;}else if(!b.training)markIncoming(this,b);
    }
    this.resetLock();this.emit('missile',b);return true;
  }
  shedPursuer(b,decoy=false){
    for(const m of this.missiles){
      if(m.target!==b)continue;
      if(decoy&&!b.training&&this.random()<(m.guard??0))continue;
      m.free=true;m.life=Math.min(m.life,m.age+1);m.target=null;
    }
    b.claimed=decoy&&this.missiles.some(m=>m.target===b);
  }
  gun(v){
    if(this.mode!=='live'||this.escape||this.wingLoss||this.rear||this.gunWait>0||this.reload>0||
      !this.rounds||this.raid?.onGround||this.onCarrier||this.recovery||this.bombBay?.loss)return;
    this.gunWait=this.strikeFrame?.gunInterval??.087;
    if(!this.night)this.rounds--;
    this.roundsFired++;
    const b=this.inSight(v,true);this.emit('gun',b);
    if(this.strikeFrame)this.speed=Math.max(0,this.speed-this.strikeFrame.recoil);
    if(this.ground){
      if(b){this.gunHits++;strikeTarget(this,b);}
    }else if(b && b.range<590){
      this.gunHits++;
      const protectedJet=b.training||b.role==='bomber'&&!this.raid?.qualified;
      b.hp=Math.max(protectedJet?25:0,b.hp-25);
      if(b.hp>0){
        if(!protectedJet){
          const side=Math.sign(Math.sin(b.bearing-b.heading))||b.side;
          b.scars??=[0,0];b.scars[side>0?1:0]+=25;
          b.hitAt=this.time;
        }
        this.emit('hit',b);
      }
      if(b.hp<=0)this.destroy(b);
      else if(b.state==='approach' && this.waveTime>3.2){b.timer=0;}
    }
    if(!this.rounds){this.reload=2.7;this.emit('reload');this.emit('info',this.ground?['Перезарядка пушки','Reloading cannon']:['Перезарядка пулемёта','Reloading gun']);}
  }
  deployFlares(){
    if(this.mode!=='live'||this.escape||this.wingLoss||this.flareWait>0)return false;
    if(!this.flares){this.emit('denied');this.emit('info',['Ловушки закончились · Q — бочка','Flares depleted · Q to barrel roll']);return false;}
    this.flares--;this.flareWait=.8;this.flareCover=1.15;
    const threats=this.threats.filter(t=>!t.free);
    for(const t of threats)this.divert(t,'flare');
    this.emit('flares',threats.length);return true;
  }
  destroy(b,weapon='gun'){
    if(!this.bots.includes(b)||(b.role==='bomber'&&!this.raid?.qualified))return;
    this.bots=this.bots.filter(other=>other!==b);this.kills++;this.shedPursuer(b);
    if(b.runner&&!this.raid)this.exit=null;
    if(this.lockId===b.id)this.resetLock();
    this.emit('kill',{x:b.x,z:b.z,alt:b.alt,range:b.range,id:b.id,weapon,
      model:b.model??b.role??'su27',bank:b.bank,heading:b.heading,pitch:b.pitch,speed:b.speed,scale:b.scale,side:b.side,scars:b.scars});
    if(b.role==='bomber'){this.finish(true);return;}
    if(!this.bots.length){this.between=1.7;this.threats=[];clearEnemyGuns(this);}
  }
  moveShots(dt){
    const live=[];
    for(const m of this.missiles){
      m.age+=dt;
      if(m.age>=m.life){
        if(m.target){m.target.claimed=false;this.emit('miss',m.target);}
        continue;
      }
      if(!m.free && m.target){
        const target=m.target,aim=relativeTo(target,m);
        if(m.radarTrack&&m.cobraAt!==undefined&&target.cobraAt===m.cobraAt&&cobraStrength(this.time-m.cobraAt)>.80){
          m.free=true;m.target=null;m.life=m.age+.85;m.heading+=.21*(target.side??1);
          target.claimed=this.missiles.some(other=>other.target===target&&!other.free);
          this.emit('cobraEvade',target);
        }else if(aim.range<(this.ground?7:12)){
          this.missileHits++;
          if(this.ground){target.claimed=false;strikeTarget(this,target,m.card?.bonus??this.strikeFrame.missileDamage,'missile');}
          else this.destroy(target,'missile');
          if(this.recovery)return;
          continue;
        }else{
          const yaw=angleDiff(aim.bearing,m.heading),up=aim.elev-m.pitch;
          const crossing=target.state==='evade' && aim.range<96 && Math.abs(target.lastTurn)>.70
            && Math.abs(angleDiff(target.heading,m.heading))>.78 && Math.abs(yaw)>.11;
          if(m.age>.35&&(Math.abs(yaw)>1.52||crossing&&(m.turn??1)<1)&&this.bots.includes(target)){
            target.claimed=false;m.free=true;m.target=null;m.life=m.age+.8;this.emit('miss',target);
          }else{
            const turn=(target.state==='evade'?1.49:2.55)*(m.turn??1);
            m.heading+=clamp(yaw,-turn*dt,turn*dt);m.pitch+=clamp(up,-turn*dt,turn*dt);
          }
        }
      }
      m.speed=approach(m.speed,m.topSpeed??218*PLAYER_MISSILE_SPEED,1.7,dt);moveMarker(m,dt);
      const ground=this.heightAt(m.x,m.z);
      if(m.alt<ground+(this.ground?.32:1)) {
        if(this.night)this.emit('rangeImpact',{x:m.x,z:m.z,alt:ground+1.2});
        if(m.target){m.target.claimed=false;this.emit(m.radarTrack?'terrainMiss':'miss',m.target);}continue;
      }
      live.push(m);
    }
    this.missiles=live;
    for(const m of live)if(m.target&&!m.free)m.target.claimed=true;
  }
  launchThreat(b,kind){
    const aim=relativeTo(this,b),duration=clamp(aim.range/77,2.45,4.15)+(this.profile==='arcade'?.65:0);
    const lateral=(b.x-this.x)*Math.cos(this.trackYaw)-(b.z-this.z)*Math.sin(this.trackYaw);
    const rack=missileStation(b.model,b.enemyRockets??(2-(b.shotsFired??0)%2));
    b.shotsFired=(b.shotsFired??0)+1;
    const card=cardFor(rack?.type),warningTime=b.training?duration:duration*clamp(1.18-.18*card.pace,.92,1.08);
    const t={x:b.x,z:b.z,alt:b.alt,heading:aim.bearing,pitch:aim.elev,speed:98,sourceId:b.id,station:rack,
      duration:warningTime,ttl:warningTime,card,age:0,evade:0,evadeSide:Math.abs(lateral)>5?-Math.sign(lateral):this.lastSide,kind,
      free:false,training:Boolean(b.training),history:[],sampleIn:0};
    this.threats.push(t);if(b.enemyRockets!==undefined)b.enemyRockets--;
    b.attackWait=b.duelist?b.pilot.reset+this.random()*1.25:(b.patrol?12.5:b.pilot?7.5+b.pilot.attackDelay:10)+this.random()*4;
    this.emit('warning',b);
    if(this.flareCover>0)this.divert(t,'flare');
    return t;
  }
  divert(t,reason){
    if(t.free)return;
    t.free=true;t.freeTime=1.1;t.heading+=(reason==='cobra'?.33:.18)*this.lastSide;
    if(t.training && this.lesson && (reason==='flare'||(reason==='maneuver'&&t.evade>.46)))this.lesson.avoided=true;
    if(reason==='maneuver')this.emit('dodged');
    if(reason==='cobra')this.emit('dodged',reason);
  }
  get canEject(){
    return this.mode==='live'&&this.hull>0&&!this.wingLoss&&!this.escape&&
      !this.raid?.onGround&&!this.onCarrier&&!this.rollingOut&&!this.bombBay?.loss;
  }
  leaveControls(){
    this.resetLock();this.releasePilot();clearEnemyGuns(this);
    this.rear=false;this.roll=null;this.boost=false;this.braking=false;
    this.missiles=[];this.threats=[];this.visionShade=0;
    if(this.ground)this.ground.shots=[];
  }
  breakApart(cause){
    if(this.mode!=='live'||this.escape)return;
    if(this.lesson&&!this.recovery){this.finish(false,cause);return;}
    const impact={cause,side:this.lastHitSide||this.lastSide};
    this.hull=0;this.engineState='off';this.thrust=0;this.burner=0;
    this.leaveControls();
    // The outcome is final on this tick. Debris belongs to the renderer.
    this.finish(false,cause);
    this.emit('breakup',impact);
  }
  eject(){
    if(!this.canEject)return false;
    this.escape=beginEscape(this);
    this.leaveControls();this.emit('eject',this.escape);
    return true;
  }
  receiveHit(t,damage,cause){
    if(this.mode!=='live'||this.escape||!this.hull||t.training)return;
    const before=this.hull;
    this.hull=cause==='missile'?0:Math.max(0,this.hull-damage);
    const lateral=(t.x-this.x)*Math.cos(this.yaw)-(t.z-this.z)*Math.sin(this.yaw);
    this.lastHitSide=Math.sign(lateral)||1;
    const heavy=cause!=='tracers'&&cause!=='airGun';
    if(this.hull)this.damageSystems(this.lastHitSide,before-this.hull);
    this.damageFlash=heavy?1:Math.max(this.damageFlash,.37);
    if(heavy&&this.hull>0&&this.hull<=55)this.igniteEngine();
    this.emit('damage',{side:this.lastHitSide,amount:before-this.hull,fatal:this.hull===0,cause,
      torn:!heavy&&this.scars[this.lastHitSide>0?1:0]>=49&&this.scars[this.lastHitSide>0?1:0]-(before-this.hull)<49});
    if(!this.hull){
      if(!heavy||cause==='missile'||cause==='shell')this.breakApart(cause);
      else this.finish(false,cause);
    }
  }
  incoming(dt){
    this.fireWait-=dt;
    if(!this.ground&&this.fireWait<=0&&!this.airBurst&&!this.threats.some(t=>!t.free)){
      let shooter=null,best=-Infinity;
      for(const b of this.bots){if(b.paired)continue;const score=attackScore(this,b);if(score>best){best=score;shooter=b;}}
      if(shooter){this.fireWait=shooter.duelist?shooter.pilot.reset:(shooter.patrol?11:6.6-this.wave*.65)+this.random()*2;this.launchThreat(shooter);}
    }
    const active=[];
    for(const t of this.threats){
      t.age+=dt;
      if(t.free){t.freeTime-=dt;moveMarker(t,dt);if(t.freeTime>0&&t.alt>this.heightAt(t.x,t.z))active.push(t);continue;}
      const old=relativeTo(this,t);
      t.ttl-=dt;
      // The remaining warning time is an arcade countdown; the projectile exists in world space.
      t.speed=clamp(old.range/Math.max(.13,t.ttl)+this.speed/9*Math.cos(this.yaw-old.bearing),45,290);
      const dy=angleDiff(old.bearing,t.heading);
      t.heading+=clamp(dy,-2.8*dt,2.8*dt);
      t.pitch+=clamp(old.elev-t.pitch,-2.1*dt,2.1*dt);
      if(this.cobraActive&&cobraCanDivert(t)){
        this.divert(t,'cobra');
      }else if(t.ttl<2.25){
        const rollEffort=this.roll?Math.sin(this.roll.t*Math.PI)*2.5:0;
        const turnEffort=Math.max(0,Math.abs(this.yawRate)*this.speed/395-.28)*1.35
          +clamp((this.speed-320)/220,0,1)*clamp((Math.abs(this.baseBank)-.72)/.46,0,1)*.40;
        t.evade+=dt*(rollEffort+turnEffort);
        if(t.evade>.46)this.divert(t,'maneuver');
      }
      moveMarker(t,dt);
      if(t.free){active.push(t);continue;}
      if(t.alt<this.heightAt(t.x,t.z)+.5){this.emit('terrainMiss');continue;}
      const separation=Math.hypot(t.x-this.x,t.z-this.z,t.alt-this.alt);
      if(t.ttl<=0 && separation>18){this.divert(t,'maneuver');active.push(t);continue;}
      if(t.ttl<=0 || separation<5.5){
        if(t.training){this.emit('info',['Ещё попытка. Выпусти ловушки, пока идёт отсчёт.','Try again. Deploy flares while the timer is running.']);continue;}
        this.receiveHit(t,this.hull,'missile');
        if(!this.hull)return;
      }else active.push(t);
    }
    this.threats=active;
  }
  finish(won,cause=''){
    if(won&&!this.night&&!((this.op?.size||this.op?.kind==='race')&&!this.recovery)){
      if(!this.recovery){clearEnemyGuns(this);beginRecovery(this,FIELD,DESERT_STRIP);return;}
      if(this.recovery.phase!=='complete')return;
    }
    if(this.lesson&&!won&&!this.recovery){this.repeatLesson();return;}
    this.mode=won?'won':'lost';this.deathCause=cause;this.threats=[];this.rear=false;
    clearEnemyGuns(this);
    if(this.ground)this.ground.shots=[];
    this.roll=null;this.resetLock();this.emit(this.mode,cause);
  }
  checkTail(dt){
    const closeBehind=this.waveTime>2 && this.bots.some(b=>!b.blackout && !b.occluded && b.range<235 && b.state!=='evade' && b.state!=='extend'
      && !(b.patrol&&b.state==='flank')
      && Math.cos(b.bearing-this.yaw)<-.65 && Math.cos(b.heading-b.bearing-Math.PI)>.55);
    this.rearPressure=clamp(this.rearPressure+dt*(closeBehind?1:-2),0,1);
    this.sixWarning=this.rearPressure>(this.sixWarning ? .22 : .65);
  }
  step(dt,keys,v){
    if(this.mode!=='live')return;
    if(this.escape){moveEscape(this,dt);return;}
    this.time+=dt;this.waveTime+=dt;
    if(this.bombBay?.loss){advanceBombBay(this,dt);return;}
    if(this.wingLoss){this.fallWithoutWing(dt);return;}
    if(this.weather){
      const height=this.ground?this.clearance*METRES_PER_UNIT:this.raid?sortieAltitude(this):this.alt*METRES_PER_UNIT;
      const event=this.weather.advance(dt,height,this.yaw);
      if(event)this.emit(event==='thunder'?'thunder':'weather',event);
    }
    updateLandingWeather(this,dt);updateGear(this,dt);
    this.advanceEngine(dt);
    if(this.mode!=='live'||this.escape)return;
    if(this.recovery)updateRecovery(this);
    const before=this.op||this.ground||this.bots.length||this.airTracers.length?{x:this.x,z:this.z,alt:this.alt}:null;
    const oldSpeed=this.speed;
    this.movePlayer(dt,keys);
    if(dt>0)this.accel=approach(this.accel,(this.speed-oldSpeed)/dt,3.4,dt);
    const spool=this.equipment?.spool??(this.modelId==='mig25'?.72:1);
    const burner=this.boost&&this.enginePowered&&!this.wingLoss&&!this.strikeFrame&&this.modelId!=='bomber';
    this.burner=approach(this.burner,burner?1:0,(burner?5:7)*spool,dt);
    this.brakePose=approach(this.brakePose,this.braking&&!this.rollingOut?1:0,5.4,dt);
    const flex=clamp((this.gLoad-1)*.014,-.082,.12)*(1-.56*this.wingSweep);
    this.wingFlex=approach(this.wingFlex,this.wingLoss?0:flex,8,dt);
    if(this.mode!=='live'||this.escape||this.wingLoss)return;
    if(trackMach(this,this.speed,this.raid?sortieAltitude(this):this.alt*METRES_PER_UNIT)){
      this.emit('sonicBoom',{anchor:{x:this.x,z:this.z,alt:this.alt},heading:this.trackYaw,
        pitch:this.pathPitch,bank:this.baseBank,travel:this.speed/9,self:true});
    }
    if(this.recovery){
      updateRecovery(this);this.damageFlash=Math.max(0,this.damageFlash-dt*1.5);return;
    }
    if(this.op){
      tickOps(this,dt,before);
      if(this.mode!=='live'||this.recovery||['race','sos'].includes(this.op.kind))return;
    }
    if(this.carrier&&this.carrier.state!=='contact'){
      if(this.carrier.state==='departed'&&this.time>=this.carrier.patrolAt){
        this.carrier.state='contact';this.spawnWave();this.emit('patrolContact');
      }else return;
    }
    if(this.carrier)rotatePatrolPass(this);
    if(this.lesson)moveDrone(this,dt);
    else if(this.raid){advanceIntercept(this,dt);if(this.mode!=='live')return;}
    else for(const b of this.bots)if(!b.paired)flyOpponent(this,b,dt);
    for(const b of this.bots){
      const metres=this.raid?sortieAltitude({alt:b.alt,raid:this.raid}):b.alt*METRES_PER_UNIT;
      if(trackMach(b,b.speed*9,metres)){
        this.emit('sonicBoom',{anchor:{x:b.x,z:b.z,alt:b.alt},heading:b.heading,pitch:b.pitch,bank:b.bank,
          travel:b.speed,audible:b.range<420});
      }
    }
    if(this.exit&&!this.raid){
      const leader=this.exit.leader;
      this.exit.remaining=Math.hypot(this.exit.x-leader.x,this.exit.z-leader.z);
      if(this.exit.remaining<35){this.finish(false,'escape');return;}
    }
    this.checkTail(dt);
    this.gunWait=Math.max(0,this.gunWait-dt);this.flareWait=Math.max(0,this.flareWait-dt);
    this.flareCover=Math.max(0,this.flareCover-dt);this.damageFlash=Math.max(0,this.damageFlash-dt*1.5);
    if(this.reload>0){this.reload=Math.max(0,this.reload-dt);if(!this.reload){this.rounds=this.equipment?.rounds??240;this.emit('rearmed');}}
    this.updateLock(dt,v);if(keys.has('KeyE')||this.mouseGun)this.gun(v);
    this.moveShots(dt);
    if(this.mode!=='live'||this.recovery)return;
    if(this.ground){
      advanceGroundRaid(this,dt,before);
      if(this.mode==='live'&&!this.escape)this.incoming(dt);
      return;
    }
    if(this.lesson){advanceLesson(this,dt);return;}
    if(this.night){advanceBombBay(this,dt);return;}
    if(!this.raid?.onGround)advanceEnemyGuns(this,dt,before);
    if(this.mode!=='live'||this.escape)return;
    if(this.raid){if(!this.raid.onGround)this.incoming(dt);return;}
    if(this.between>0){
      this.between-=dt;
      if(this.between<=0){
        if(this.op?.kind==='endless'){
          const n=++this.op.round;this.wave=Math.min(2,Math.floor((n-1)/2));
          this.hull=Math.min(100,this.hull+Math.max(10,36-n));this.scars=[0,0];
          this.systems={engines:[100,100],fuel:100,leaks:[0,0],bus:0,fin:false};
          this.engineState='running';this.rockets=this.duelFrame.rockets;this.flares=this.duelFrame.flares;
          this.rounds=240;this.reload=0;loadRack(this);this.spawnWave();this.emit('wave');
        }else if(this.op?.size||this.wave===this.mission.stages.length-1)this.finish(true);
        else{
          const duel=this.missionId==='dogfight';
          this.wave++;this.rockets=duel?this.duelFrame.rockets:Math.min(6,this.rockets+4);loadRack(this);
          this.flares=duel?this.duelFrame.flares:Math.min(6,this.flares+3);
          this.rounds=240;this.reload=0;this.hull=Math.min(100,this.hull+15);this.spawnWave();this.emit('wave');
        }
      }
    }else this.incoming(dt);
  }
}
