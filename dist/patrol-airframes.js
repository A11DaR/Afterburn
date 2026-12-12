import {machNumber,sortieAltitude} from './interceptor-physics.js?v=tomcat-50';
import {approach,clamp} from './geometry.js?v=camera-4';

export const PATROL_AIRFRAMES={
  f18:{name:'F/A-18E',call:'SUPER HORNET'},
  f14:{name:'F-14A',call:'TOMCAT',rockets:6,flares:5,rounds:300,store:'AIM-54A',
    radar:570,radarCone:1.86,missileSpeed:1.12,missileTurn:.95,missileLife:5.9,lockSeconds:.64,
    liftSpeed:411,liftSlope:.330,handling:.90,stall:19,rollAuthority:.86,energyDrag:1.38,
    enginePower:1.14,spool:.76,cruise:434,
    approachSpeed:202,catapultSpeed:262,swingWing:true}
};

export const TOMCAT_MAX_SWEEP=1;
export const sweepDegrees=sweep=>Math.round(20+clamp(sweep??0,0,1)*48);

// Commanded angle and actual hinge position are separate. A manual command can
// request more sweep, but cannot override the speed schedule or landing lock.
export function sweepLocked(p){
  return p.gearDown||p.gearPose>.12||p.speed<255||!!p.recovery||!!p.onCarrier;
}
export function cycleWingSweep(p){
  if(p.mode!=='live'||!p.duelFrame?.swingWing||sweepLocked(p))return false;
  p.sweepMode=p.sweepMode===0?45:p.sweepMode===45?68:0;
  return true;
}
export function scheduledSweep(p){
  const mach=machNumber(p.speed,sortieAltitude(p));
  const t=clamp((mach-.56)/.51,0,1);
  const automatic=t*t*(3-2*t);
  const liftDemand=clamp((p.aoa-4)/10,0,1)*clamp((.96-mach)/.22,0,1);
  return automatic*(1-.26*liftDemand);
}
export function advanceWingSweep(p,dt){
  if(sweepLocked(p))p.sweepMode=0;
  const scheduled=scheduledSweep(p);
  // An early return-to-base command cancels manual sweep without forcing
  // a high-speed extension. On the deck the wings are already fully open.
  const target=p.onCarrier?0:Math.max(scheduled,((p.sweepMode||0)-20)/48);
  p.sweepTarget=target;
  // Wait for the trailing edge to clear the glove before retracting the wing.
  const allowed=p.flapAngle>12?Math.min(target,Math.max(p.wingSweep,.06)):target;
  const error=allowed-p.wingSweep;
  const speed=clamp(3*error,-.17,.155);
  p.sweepRate=approach(p.sweepRate||0,speed,9,dt);
  p.wingSweep=clamp(p.wingSweep+clamp(p.sweepRate*dt,Math.min(error,0),Math.max(error,0)),0,1);
}
