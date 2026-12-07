import {approach,clamp} from './geometry.js?v=camera-4';

export const PATROL_AIRFRAMES={
  f18:{name:'F/A-18E',call:'SUPER HORNET'},
  f14:{name:'F-14A',call:'TOMCAT',rockets:6,flares:5,rounds:300,store:'AIM-54A',
    radar:570,radarCone:1.86,missileSpeed:1.12,missileTurn:.95,missileLife:5.9,lockSeconds:.64,
    liftSpeed:411,liftSlope:.330,handling:.90,stall:19,rollAuthority:.86,energyDrag:1.38,
    enginePower:1.14,spool:.76,cruise:434,dragRise:748,speedLimit:810,
    approachSpeed:202,catapultSpeed:262,swingWing:true}
};

const sweptWingStart=20,sweptWingTravel=48;
export const TOMCAT_MAX_SWEEP=(45-sweptWingStart)/sweptWingTravel;
export const sweepDegrees=sweep=>Math.round(sweptWingStart+clamp(sweep??0,0,TOMCAT_MAX_SWEEP)*sweptWingTravel);

export function advanceWingSweep(plane,dt){
  const t=clamp((plane.speed-420)/310,0,1);
  const target=plane.gearDown?0:TOMCAT_MAX_SWEEP*t*t*(3-2*t);
  const next=approach(plane.wingSweep,target,2.3,dt);
  const step=dt*TOMCAT_MAX_SWEEP;
  plane.wingSweep+=clamp(next-plane.wingSweep,-step*.27,step*.24);
}
