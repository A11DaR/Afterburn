import {DYNAMICS,highLift,transonicDrag} from './airframe-dynamics.js?v=felon-65';
import {TAU,clamp,approach,angleDiff,axesFor,anglesFor,cross,unit} from './geometry.js?v=camera-4';

import {GRAVITY_KNOTS,flightDensity,sortieAltitude,machNumber,interceptorForces} from './interceptor-physics.js?v=damage-68';
import {DUEL_AIRFRAMES} from './duel-airframes.js?v=aces-66';
import {advanceWingSweep} from './patrol-airframes.js?v=damage-68';
import {COBRA_PITCH} from './cobra.js?v=felon-65';

// Low-altitude modes share the arcade force scale, with airframe coefficients in duels.
const GRAVITY=55, RAD=Math.PI/180, LIFT_SLOPE=.30, INCIDENCE=3.4;
export const WING_LIMIT=10;

export function nextVisionShade(previous,gLoad,dt){
  const target=clamp((gLoad-6)/4,0,1);
  const shade=approach(previous,target,target>previous?4.8:2.2,dt);
  return target===0&&shade<.001?0:shade;
}

function rollControls(p,dt,side,aileron,control,response,rollPower){
  const maxRate=3.15*control*rollPower;
  let rollPull=0,delta=0;
  if(aileron||p.roll)p.coordinatedRate=0;
  if(aileron){p.freeBank=true;p.roll=null;}
  p.aileronRate=approach(p.aileronRate,aileron*maxRate,(aileron?5.4:11)*response,dt);
  delta+=p.aileronRate*dt;
  if(p.roll){
    const start=p.roll.t,end=Math.min(1,start+dt*control*rollPower/1.06);
    const curve=t=>t*t*(3-2*t);
    delta+=p.roll.side*TAU*(curve(end)-curve(start));
    rollPull=3.8*Math.sin(Math.PI*end);p.roll.t=end;
    if(end>=1)p.roll=null;
  }else{
    if(Math.abs(side)>.1&&!aileron)p.freeBank=false;
    if(p.freeBank&&!aileron&&Math.abs(p.aileronRate)<.03&&Math.abs(p.baseBank)<.04)p.freeBank=false;
    if(!p.freeBank){
      // Near the poles there is no horizon reference. Carry the wing around the loop.
      const levelWeight=clamp((Math.cos(p.pathPitch)-.12)/.55,0,1);
      const inverted=Math.cos(p.baseBank)<0;
      const bankLimit=p.profile==='arcade'?clamp((p.speed-110)/230,.65,1.33):1.33;
      const coordinated=p.vector&&!p.limiterOff?Math.min(1.46,bankLimit*control):bankLimit*control;
      const target=(inverted?Math.PI:0)+(inverted?-1:1)*side*coordinated;
      const damping=side?3.4:p.limiterOff?1.55:5.5;
      // A/D commands bank, not an instantaneous rotation. Bound both rate
      // and spin-up, including when reversing the commanded bank.
      const error=angleDiff(target,p.baseBank);
      const desired=clamp(error*damping*response,-maxRate,maxRate);
      p.coordinatedRate=approach(p.coordinatedRate||0,desired,19*response,dt);
      delta+=p.coordinatedRate*dt*levelWeight;
    }
  }
  delta+=(p.weather?.rollRate??0)*dt;
  return {bank:p.baseBank+delta,rollPull,rollRate:dt>0?delta/dt:0};
}

function engineThrust(p,dt,lever,profile,dragRise){
  if(!p.enginePowered){p.throttle=0;p.thrust=0;return 0;}
  const frame=p.strikeFrame??p.duelFrame;
  if(p.strikeFrame){
    const cruise=lever===null?clamp(404+(frame.cruise-p.speed)*2.5,270,555):220+lever*420;
    const requested=p.boost?640:p.braking?220:cruise;
    p.throttle=approach(p.throttle,requested,1.1*frame.spool,dt);
    const thrust=16.1*(p.throttle/400)**2*frame.enginePower;
    p.thrust=approach(p.thrust,thrust*(p.powerFactor??1)*(p.engineFire?.48:1),2.45*frame.spool,dt);
    return p.thrust*(1-.73*p.separation)*Math.cos((p.aoa-INCIDENCE)*RAD);
  }
  if(lever!==null){
    const requested=p.braking?210:210+lever*546;
    p.throttle=approach(p.throttle,requested,p.boost?1.6:1.2,dt);
  }else{
    p.throttle=clamp(p.throttle+((p.boost?125:0)-(p.braking?195:0))*dt,210,756);
    if(p.profile==='arcade'&&!p.boost&&!p.braking&&!p.stalled&&Math.abs(p.pathPitch)<.34){
      const cruiseSpeed=p.duelFrame?.cruise??410;
      const cruise=clamp(410+(cruiseSpeed-p.speed)*2.8,268,680);
      p.throttle=approach(p.throttle,cruise,.86,dt);
    }
  }
  // Keep the catapult independent of the twin engines. The Tomcat must
  // spool up, then build speed through the transonic drag rise.
  const engineRamp=frame?.swingWing ? .38+.62*clamp((p.throttle-400)/356,0,1) : 1;
  const extra=p.boost?engineRamp*profile.boost*clamp((dragRise+84-p.speed)/125,0,1):0;
  const powered=17.65*(p.throttle/400)**2+extra;
  p.thrust=approach(p.thrust,powered*(p.powerFactor??1)*(p.duelFrame?.enginePower??1)*(p.engineFire ? .48 : 1),(p.boost?4.8:3.1)*(p.duelFrame?.spool??1),dt);
  return p.thrust*(1-.74*p.separation)*Math.cos((p.aoa-INCIDENCE)*RAD);
}

export function advanceAirframe(p,dt,side,elevator,aileron=0,lever=null,levelFlight=0,landing=null){
  const a=p.airframe,duel=p.strikeFrame??p.duelFrame??(p.carrier?DUEL_AIRFRAMES.f18:null),gravity=a?GRAVITY_KNOTS:GRAVITY;
  const direct=p.limiterOff,cobra=p.cobraPose??0;
  const command=1-.89*cobra;
  side*=command;elevator*=command;aileron*=command;
  if(direct)levelFlight=0;
  if(duel?.swingWing)advanceWingSweep(p,dt);
  const sweep=duel?.swingWing?p.wingSweep:0;
  const frame=a??duel,profile=DYNAMICS[p.modelId]??DYNAMICS.f18;
  const gear=p.gearPose??0,density=flightDensity(p),controlSpeed=p.speed*Math.sqrt(density);
  const mach=machNumber(p.speed,sortieAltitude(p));
  highLift(p,dt,controlSpeed,gear,sweep,side,frame);
  const flap=p.flapAngle/34,slat=(p.slatAngle||0)/17;
  const configuration=flap*profile.flap*(.10+.28*gear)+.068*slat;
  const handling=(frame?.handling??1)*(1-.18*sweep)*(direct?1.25:1);
  const stall=(frame?.stall??18)-sweep*2.35+1.9*slat+.56*flap*gear;
  const liftSlope=(frame?.liftSlope??LIFT_SLOPE)*(1+configuration)*(1-.29*sweep);
  // A mild cushion beneath the wings fades away over roughly one wingspan.
  const groundEffect=clamp(1-((p.clearance??40)-2.5)/7,0,1)**2*
    clamp(Math.cos(p.baseBank),0,1)**2*clamp(1-Math.abs(p.pathPitch)*3,0,1);
  const q=density*(p.speed/(frame?.liftSpeed??400))**2;
  // Arcade thrust-vector mixer. The two independently animated nozzles
  // share pitch and yaw, with opposite vertical travel for roll.
  let tv=0,vPitch=0,vYaw=0,vRoll=0;
  if(frame?.vector){
    const vector=p.vector??={pitch:0,yaw:0,roll:0};
    const enabled=p.enginePowered&&!landing&&!p.recovery&&!p.wingLoss;
    const power=enabled?clamp((p.throttle-160)/275,0,1)*(p.engineFire?.35:1):0;
    const slow=clamp((465-controlSpeed)/275,0,1);
    tv=power*(.16+.84*slow)*(1-.6*gear);
    const authority=(.48+.52*slow)*power;
    const pitchCmd=clamp(elevator+.96*cobra-.17*p.separation,-1,1);
    const bankCmd=clamp(aileron+.76*side-.23*p.baseBank+(p.roll?.side??0),-1,1);
    vector.pitch=approach(vector.pitch,.28*pitchCmd*authority,9,dt);
    vector.yaw=approach(vector.yaw,.255*side*authority,8,dt);
    vector.roll=approach(vector.roll,.137*bankCmd*authority,11,dt);
    vPitch=vector.pitch*tv;vYaw=vector.yaw*tv;vRoll=vector.roll*tv;
  }
  const control=clamp((controlSpeed-42)/225,.11,1)*(1-.42*p.separation)*handling+tv*.21;
  const authority=(frame?.rollAuthority??1)*(1+.24*sweep)*(1-.085*gear);
  const {bank,rollPull,rollRate}=rollControls(p,dt,side,aileron,control,profile.roll*(1+.38*sweep+.16*tv),authority+Math.abs(vRoll)*1.1);
  const {forward,right,up}=axesFor(p.trackYaw,p.pathPitch,bank);
  const cb=p.roll?Math.cos(p.roll.entryBank):Math.cos(bank);
  const pathCos=Math.cos(p.pathPitch);
  const trimG=pathCos*(p.freeBank?cb:Math.sign(cb)/Math.max(.24,Math.abs(cb)));
  const trimLimit=Math.abs(elevator)<.15&&p.speed<275?8:17;
  const trim=clamp(trimG/(liftSlope*Math.max(.05,q)),-trimLimit,trimLimit);
  // Elevator effectiveness rises with airspeed, while gearing softens a full-stick input.
  const gearing=q>1&&p.profile==='classic' ? .62 : .34;
  const input=elevator*handling*(elevator>=0?18.4:15.4)/Math.pow(Math.max(.22,q),gearing);
  const noseBias=direct?(4.3+1.2*Math.sin(p.time*2.2))*(1-cobra):0;
  let targetAlpha=clamp(trim+input+rollPull+noseBias+vPitch*9,-34,direct?46:38);
  // Avoid fighting the pitch limiter when vectoring at low airspeed.
  if(frame?.vector&&!direct&&p.profile==='arcade')targetAlpha=clamp(targetAlpha,-stall-.4,stall+.4);
  const liftPerDegree=q*liftSlope,safeAlpha=stall-1.6;
  const leveling=levelFlight&&p.enginePowered&&!p.stalled&&!aileron&&!p.roll&&!p.freeBank&&cb>.48&&
    pathCos>.78&&liftPerDegree*safeAlpha>trimG+.045;
  if(leveling||landing&&cb>.35&&pathCos>.59){
    // Arrest the climb or descent first, then capture the settled height.
    // Trying to return to the release point would reverse the maneuver.
    const verticalRate=p.speed*Math.sin(p.pathPitch)/9+(p.weather?.windY??0);
    if(leveling&&p.levelAltitude===null&&Math.abs(verticalRate)<.45)p.levelAltitude=p.alt;
    const wantedRate=landing?.desiredRate??clamp(((p.levelAltitude??p.alt)-p.alt)*.28,-6,6);
    const acceleration=(wantedRate-verticalRate)*(landing?1.82:1.25);
    const correction=clamp(acceleration*9/(gravity*cb*pathCos),landing?-.88:-.56,landing?1.15:.62);
    const assistedAlpha=clamp((trimG+correction)/liftPerDegree,-safeAlpha,safeAlpha);
    targetAlpha+=(assistedAlpha-targetAlpha)*(landing?1:levelFlight);
    elevator=clamp((targetAlpha-trim)*Math.pow(Math.max(.22,q),gearing)/(handling*18.4),-1,1);
  }else p.levelAltitude=null;
  if(p.profile==='arcade'){
    if(p.pointerAim&&!direct)targetAlpha=clamp(targetAlpha,-19,20);
    const requested=targetAlpha*q*liftSlope;
    const magnitude=Math.abs(requested);
    if(magnitude>7.5){
      targetAlpha=Math.sign(requested)*(7.5+1.6*(1-Math.exp(-(magnitude-7.5)/1.6)))/(q*liftSlope);
    }
  }
  p.aoa=approach(p.aoa,targetAlpha,(leveling?3.1:elevator?3.7:5.4)*handling*profile.pitch,dt);
  const angle=Math.abs(p.aoa);
  const split=clamp((angle-stall)/10,0,1);
  p.separation=approach(p.separation,split*split*(3-2*split),split>p.separation?2.6:profile.reattach,dt);
  p.stalled=angle>(stall+(p.stalled?-.8:4.4))||p.separation>(p.stalled ? .28 : .65);
  p.highAoa=cobra>.23||angle>(stall+(p.highAoa?-2.2:.2));
  const attached=Math.min(angle,stall)+Math.min(4,Math.max(0,angle-stall))*.18;
  const lift=Math.sign(p.aoa)*(attached*(1-p.separation)+2.1*p.separation);
  p.gLoad=(q*liftSlope*lift+vPitch*1.79)*(1-.81*cobra);
  p.visionShade=nextVisionShade(p.visionShade,p.gLoad,dt);
  const load=Math.abs(p.gLoad);
  p.peakG=Math.max(p.peakG,load);p.highG=load>(p.highG?7.7:8.5);
  p.wingStress=clamp(p.wingStress+dt*(load>WING_LIMIT ? .32+.84*(load-WING_LIMIT) : -.53),0,1);
  // Visual actuator loads. Control surfaces follow the pilot and return to trim smoothly.
  const rollCommand=clamp(rollRate*.59+side*.22,-1,1);
  p.aileronAngle=approach(p.aileronAngle,29*rollCommand,12,dt);
  p.elevatorAngle=approach(p.elevatorAngle,-22*clamp(elevator+rollPull*.07+cobra,-1,1),10,dt);

  const disturbedFlow=Math.max(p.separation,split,cobra);
  const rudder=p.roll?0:side*control*(1-.78*disturbedFlow);
  const sideForce=rudder*(.85+Math.max(0,2-p.gLoad)*Math.abs(Math.sin(bank)));
  p.slip=approach(p.slip,rudder*clamp((2.9-p.gLoad)*.057,0,.23)+.44*vYaw,6+5*disturbedFlow,dt);
  // A/D is the coordinated-turn control. Its yaw assistance fades approaching vertical.
  const horizontal=Math.cos(p.pathPitch),sideX=Math.cos(p.trackYaw)*horizontal,sideZ=-Math.sin(p.trackYaw)*horizontal;
  const dragRise=profile.altGain===undefined?0:profile.dragRise+profile.altGain*clamp((1-density)/.54,0,1);
  const wave=transonicDrag(mach,q,(a&&profile.wave>1?.39:profile.wave)*(1-.59*sweep));
  const flapDrag=q*(4.1*flap**2+1.2*slat**2);
  let acceleration;
  if(a){
    acceleration=interceptorForces(p,dt,q,density,lever,profile,groundEffect,flapDrag,wave);
  }else{
    const speedDrag=p.strikeFrame?Math.pow(Math.max(0,p.speed/p.strikeFrame.maxKnots-.83),2)*450:
      .0045*Math.max(0,p.speed-dragRise)**2;
    // At high sweep the shorter effective span costs more energy under load.
    // In return, the smaller projected section reduces high-speed drag.
    const induced=(duel?.energyDrag??1)*profile.induced*(1+.64*sweep*sweep);
    const turnDrag=induced*p.gLoad**2/Math.max(.18,q)*(1-.39*groundEffect);
    const spoiler=duel?.swingWing?Math.abs(p.aileronAngle)/29*clamp(1.4-1.6*sweep,0,1):0;
    const profileDrag=q*(16-3.9*sweep+(duel?.energyDrag??1)*.139*p.aoa**2+92*p.separation+7*Math.abs(p.slip)+3*spoiler);
    const drag=speedDrag+profileDrag+turnDrag+flapDrag+wave+
      (p.braking?54*Math.min(1,p.speed/240):0)+58*q*(p.brakePose??Number(p.braking));
    const available=engineThrust(p,dt,lever,profile,dragRise)*(.42+.58*density);
    acceleration=available-drag;
    if(acceleration>0&&!p.strikeFrame){
      // Taper excess power continuously, including across the afterburner
      // detent. Gravity and drag still act at full strength on a dive or turn.
      const transonic=clamp((mach-1.045)/.38,0,1);
      const inertia=duel?.swingWing ? .0115 : p.modelId==='bomber' ? .022 : 0;
      acceleration/=1+acceleration*(inertia+.032*transonic);
    }
  }
  // Cobra spends airspeed quickly, with progressively less braking near the recovery speed.
  // Diverted thrust cannot simultaneously accelerate the aircraft.
  acceleration-=19*(Math.abs(vPitch)+Math.abs(vYaw)+.48*Math.abs(vRoll));
  const cobraDrag=2.65*Math.max(0,p.speed-138)*cobra;
  acceleration=acceleration*(1-cobra)-cobraDrag-gear*(a?2:5.5)*Math.min(2.5,q);
  const axial=Math.max(0,p.speed+acceleration*dt);
  // Resolve lift in the wing plane, and gravity straight down in world space.
  // Integrating momentum lets a vertical climb run out of speed and fall back.
  const liftStep=gravity*p.gLoad*dt,sideStep=gravity*sideForce*dt;
  const vectorStep=gravity*dt*2.22*vYaw;
  const velocity={x:forward.x*axial+up.x*liftStep+sideX*sideStep+right.x*vectorStep,
    y:forward.y*axial+up.y*liftStep-gravity*dt+right.y*vectorStep,
    z:forward.z*axial+up.z*liftStep+sideZ*sideStep+right.z*vectorStep};
  // Lift and coordinated yaw turn the velocity vector without doing work.
  // Integrate gravity using the mean vertical velocity. Taking the raw length
  // after a perpendicular impulse used to create energy at low frame rates.
  const work=gravity*dt*(forward.y*axial+velocity.y);
  const speed=Math.sqrt(Math.max(0,axial*axial-work));
  const course=Math.hypot(velocity.x,velocity.y,velocity.z)>1e-8?unit(velocity):forward;
  const nextUp=unit(cross(course,right)),nextRight=cross(nextUp,course);
  const path=anglesFor(course,nextRight,p.trackYaw);
  // Suppress the coordinate heading flip at vertical in turn-rate consumers.
  p.yawRate=gravity*(p.gLoad*Math.sin(bank)+sideForce*horizontal+vYaw*2.22*Math.cos(bank))/
    (Math.max(60,p.speed)*Math.max(.38,Math.cos(p.pathPitch)));
  p.trackYaw=path.yaw;p.pathPitch=path.pitch;p.baseBank=path.bank;
  p.speed=speed;
  const alpha=(p.aoa-INCIDENCE)*RAD+COBRA_PITCH*cobra,ca=Math.cos(alpha),sa=Math.sin(alpha),slip=Math.tan(p.slip);
  const nose=unit({x:course.x*ca+nextUp.x*sa+nextRight.x*slip,
    y:course.y*ca+nextUp.y*sa+nextRight.y*slip,z:course.z*ca+nextUp.z*sa+nextRight.z*slip});
  const bodyRight=unit(cross(cross(nose,nextRight),nose));
  const attitude=anglesFor(nose,bodyRight,p.yaw);
  p.pitch=attitude.pitch;p.yaw=attitude.yaw;p.bank=attitude.bank;
  const indicated=p.speed*Math.sqrt(density);
  const cleanLimit=a?a.rotate*(p.lowSpeed?1.02:.93):
    p.strikeFrame?p.strikeFrame.rotate*(p.lowSpeed?1.08:.95):p.lowSpeed?292:265;
  const configuredStall=((a??duel)?.liftSpeed??400)/Math.sqrt(liftSlope*(stall-1.6));
  p.lowSpeed=indicated<(gear>.65?configuredStall*(p.lowSpeed?1.23:1.12):cleanLimit);
  p.overspeed=a?p.speed>(p.overspeed?.97:1)*a.speedScale*(790+370*(1-density)):
    p.strikeFrame?p.speed>p.strikeFrame.maxKnots*(p.overspeed?.97:1.02):
      p.speed>dragRise*(p.overspeed?.88:.93);
}
