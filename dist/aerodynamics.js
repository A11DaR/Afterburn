import {TAU,clamp,approach,angleDiff,axesFor,anglesFor,cross,unit} from './geometry.js?v=camera-4';

import {GRAVITY_KNOTS,flightDensity,sortieAltitude,machNumber,interceptorForces} from './interceptor-physics.js?v=altitude-48';
import {DUEL_AIRFRAMES} from './duel-airframes.js?v=cobra-44';
import {advanceWingSweep} from './patrol-airframes.js?v=tomcat-sweep-41';
import {COBRA_PITCH} from './cobra.js?v=cobra-44';

// Low-altitude modes share the arcade force scale, with airframe coefficients in duels.
const GRAVITY=55, RAD=Math.PI/180, LIFT_SLOPE=.30, INCIDENCE=3.4;
export const WING_LIMIT=10;

export function nextVisionShade(previous,gLoad,dt){
  const target=clamp((gLoad-6)/4,0,1);
  const shade=approach(previous,target,target>previous?4.8:2.2,dt);
  return target===0&&shade<.001?0:shade;
}

function rollControls(p,dt,side,aileron,control){
  let rollPull=0,delta=0;
  if(aileron){p.freeBank=true;p.roll=null;}
  p.aileronRate=approach(p.aileronRate,aileron*3.15*control*((p.strikeFrame??p.duelFrame)?.rollAuthority??1),aileron?5.4:11,dt);
  delta+=p.aileronRate*dt;
  if(p.roll){
    const start=p.roll.t,end=Math.min(1,start+dt*control/1.06);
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
      const target=(inverted?Math.PI:0)+(inverted?-1:1)*side*bankLimit*control;
      const damping=side?3.4:p.limiterOff?1.55:5.5;
      delta+=angleDiff(target,p.baseBank)*(1-Math.exp(-damping*dt))*levelWeight;
    }
  }
  delta+=(p.weather?.rollRate??0)*dt;
  return {bank:p.baseBank+delta,rollPull,rollRate:dt>0?delta/dt:0};
}

function engineThrust(p,dt,lever){
  if(!p.enginePowered){p.throttle=0;p.thrust=0;return 0;}
  const frame=p.strikeFrame??p.duelFrame;
  if(p.strikeFrame){
    const cruise=lever===null?clamp(404+(frame.cruise-p.speed)*2.5,270,555):220+lever*420;
    const requested=p.boost?640:p.braking?220:cruise;
    p.throttle=approach(p.throttle,requested,1.1*frame.spool,dt);
    const thrust=16.1*(p.throttle/400)**2*frame.enginePower;
    p.thrust=approach(p.thrust,thrust*(p.engineFire?.48:1),2.45*frame.spool,dt);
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
  const powered=17.65*(p.throttle/400)**2+(p.boost?90*clamp((801-p.speed)/125,0,1):0);
  p.thrust=approach(p.thrust,powered*(p.duelFrame?.enginePower??1)*(p.engineFire ? .48 : 1),(p.boost?4.8:3.1)*(p.duelFrame?.spool??1),dt);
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
  const handling=((a??duel)?.handling??1)*(1-.14*sweep)*(direct?1.25:1);
  const stall=((a??duel)?.stall??18)-sweep*2.1;
  const gear=p.gearPose??0;
  const liftSlope=((a??duel)?.liftSlope??LIFT_SLOPE)*(1+.35*gear)*(1-.22*sweep);
  const density=flightDensity(p);
  // A mild cushion beneath the wings fades away over roughly one wingspan.
  const groundEffect=clamp(1-((p.clearance??40)-2.5)/7,0,1)**2*
    clamp(Math.cos(p.baseBank),0,1)**2*clamp(1-Math.abs(p.pathPitch)*3,0,1);
  const mach=machNumber(p.speed,sortieAltitude(p));
  const q=density*(p.speed/((a??duel)?.liftSpeed??400))**2;
  const controlSpeed=p.speed*Math.sqrt(density);
  const control=clamp((controlSpeed-42)/225,.11,1)*(1-.42*p.separation)*handling;
  const {bank,rollPull,rollRate}=rollControls(p,dt,side,aileron,control);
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
  let targetAlpha=clamp(trim+input+rollPull+noseBias,-34,direct?46:38);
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
  p.aoa=approach(p.aoa,targetAlpha,(leveling?3.1:elevator?3.7:5.4)*handling,dt);
  const angle=Math.abs(p.aoa);
  const split=clamp((angle-stall)/10,0,1);
  p.separation=approach(p.separation,split*split*(3-2*split),split>p.separation?2.6:3.7,dt);
  p.stalled=angle>(stall+(p.stalled?-.8:4.4))||p.separation>(p.stalled ? .28 : .65);
  p.highAoa=cobra>.23||angle>(stall+(p.highAoa?-2.2:.2));
  const attached=Math.min(angle,stall)+Math.min(4,Math.max(0,angle-stall))*.18;
  const lift=Math.sign(p.aoa)*(attached*(1-p.separation)+2.1*p.separation);
  p.gLoad=q*liftSlope*lift*(1-.81*cobra);
  p.visionShade=nextVisionShade(p.visionShade,p.gLoad,dt);
  const load=Math.abs(p.gLoad);
  p.peakG=Math.max(p.peakG,load);p.highG=load>(p.highG?7.7:8.5);
  p.wingStress=clamp(p.wingStress+dt*(load>WING_LIMIT ? .32+.84*(load-WING_LIMIT) : -.53),0,1);
  // Visual actuator loads. Control surfaces follow the pilot and return to trim smoothly.
  const lowFlap=clamp((345-p.speed)/115,0,1),liftFlap=clamp((p.aoa-8)/15,0,1)*.64;
  const turnFlap=clamp(Math.abs(side)*.31+Math.abs(Math.sin(bank))*.23,0,.54);
  const flapTarget=34*Math.max(lowFlap,liftFlap,turnFlap,p.braking ? .90 : 0,gear*.88)*clamp((560-controlSpeed)/125,0,1);
  p.flapAngle+=clamp(flapTarget-p.flapAngle,-34*dt,24*dt);
  const rollCommand=clamp(rollRate*.59+side*.22,-1,1);
  p.aileronAngle=approach(p.aileronAngle,29*rollCommand,12,dt);
  p.elevatorAngle=approach(p.elevatorAngle,-22*clamp(elevator+rollPull*.07+cobra,-1,1),10,dt);

  const disturbedFlow=Math.max(p.separation,split,cobra);
  const rudder=p.roll?0:side*control*(1-.78*disturbedFlow);
  const sideForce=rudder*(.85+Math.max(0,2-p.gLoad)*Math.abs(Math.sin(bank)));
  p.slip=approach(p.slip,rudder*clamp((2.9-p.gLoad)*.057,0,.23),6+5*disturbedFlow,dt);
  // A/D is the coordinated-turn control. Its yaw assistance fades approaching vertical.
  const horizontal=Math.cos(p.pathPitch),sideX=Math.cos(p.trackYaw)*horizontal,sideZ=-Math.sin(p.trackYaw)*horizontal;
  let acceleration;
  if(a){
    acceleration=interceptorForces(p,dt,q,density,lever);
  }else{
    const speedDrag=p.strikeFrame?Math.pow(Math.max(0,p.speed/p.strikeFrame.maxKnots-.83),2)*450:
      .0045*Math.max(0,p.speed-(duel?.dragRise??720))**2;
    const turnDrag=(duel?.energyDrag??1)*p.gLoad**2/Math.max(.18,q)*(1-.39*groundEffect);
    // Compressibility adds a hump around transonic speed. Flaps have a drag cost
    // even after the pilot releases the stick, until the actuators return to trim.
    const wave=mach>.65?7.2*q/(1+((mach-1.035)/.093)**2):0;
    const flapDrag=q*4.1*(p.flapAngle/34)**2;
    const profileDrag=q*(16-3.9*sweep+(duel?.energyDrag??1)*.139*p.aoa**2+92*p.separation+7*Math.abs(p.slip));
    const drag=speedDrag+profileDrag+turnDrag+flapDrag+wave+
      (p.braking?54*Math.min(1,p.speed/240):0)+58*q*(p.brakePose??Number(p.braking));
    acceleration=engineThrust(p,dt,lever)*(.42+.58*density)-drag;
  }
  // Cobra spends airspeed quickly, with progressively less braking near the recovery speed.
  const cobraDrag=2.65*Math.max(0,p.speed-138)*cobra;
  acceleration=acceleration*(1-cobra)-cobraDrag-gear*(a?2:5.5)*Math.min(2.5,q);
  const axial=Math.max(0,p.speed+acceleration*dt);
  // Resolve lift in the wing plane, and gravity straight down in world space.
  // Integrating momentum lets a vertical climb run out of speed and fall back.
  const liftStep=gravity*p.gLoad*dt,sideStep=gravity*sideForce*dt;
  const velocity={x:forward.x*axial+up.x*liftStep+sideX*sideStep,
    y:forward.y*axial+up.y*liftStep-gravity*dt,
    z:forward.z*axial+up.z*liftStep+sideZ*sideStep};
  // Lift and coordinated yaw turn the velocity vector without doing work.
  // Integrate gravity using the mean vertical velocity. Taking the raw length
  // after a perpendicular impulse used to create energy at low frame rates.
  const work=gravity*dt*(forward.y*axial+velocity.y);
  const speed=Math.sqrt(Math.max(0,axial*axial-work));
  const course=Math.hypot(velocity.x,velocity.y,velocity.z)>1e-8?unit(velocity):forward;
  const nextUp=unit(cross(course,right)),nextRight=cross(nextUp,course);
  const path=anglesFor(course,nextRight,p.trackYaw);
  // Suppress the coordinate heading flip at vertical in turn-rate consumers.
  p.yawRate=gravity*(p.gLoad*Math.sin(bank)+sideForce*horizontal)/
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
      p.speed>(duel?.speedLimit??688)*(p.overspeed?.949:1);
}
