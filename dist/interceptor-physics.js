import {DYNAMICS} from './airframe-dynamics.js?v=felon-65';
import {METRES_PER_UNIT} from './ground-awareness.js?v=weather-22';
import {approach,clamp} from './geometry.js?v=camera-4';

// True airspeed is stored in knots; the shared movement integrator advances V / 9 map units/s.
export const KNOT=1852/3600;
export const METRES_PER_MAP_UNIT=9*KNOT;
export const GRAVITY_KNOTS=9.80665/KNOT;
export function sortieAltitude(p){
  // The coastal map and the intercept corridor use different world scales.
  return Math.max(0,p.raid?(p.alt-p.raid.groundEye)*METRES_PER_MAP_UNIT:p.alt*METRES_PER_UNIT);
}
export function sortieClimbRate(p){
  return p.speed*KNOT*Math.sin(p.pathPitch);
}

// A continuous standard-atmosphere approximation for the game. Ratio to runway air density.
export function densityRatio(h){
  if(h<11000)return (1-2.25577e-5*h)**4.25588;
  return .29708*Math.exp(-(h-11000)/6600);
}
// Short-range modes compress the atmosphere to keep every aircraft flyable
// across the entire free-flight altitude selector. The climb corridor is uncompressed.
export function flightDensity(p){
  const rho=densityRatio(sortieAltitude(p));
  return p.airframe?rho:Math.max(.46,rho**.70);
}

export function machNumber(knots,metres){
  return knots/(661-88*clamp(metres/11000,0,1));
}

export function climbAirspeed(p,h){
  // Build airspeed gradually as the wing needs more true airspeed in thin air.
  return p.airframe.climbSpeed+Math.min(h,25000)*p.airframe.speedGain;
}
export function climbPath(p,altitudeError){
  const h=sortieAltitude(p),a=p.airframe;
  if(!p.enginePowered){
    const glideSpeed=a.rotate*1.45/Math.sqrt(densityRatio(h));
    return clamp((p.speed-glideSpeed)*.0004-.095,-.26,.04);
  }
  const reserve=clamp((p.speed-climbAirspeed(p,h)+160)/180,.14,1);
  // The climb trades steep initial pitch for airspeed through the middle layer.
  // Above the middle layer the available excess power falls progressively.
  const fraction=clamp(h/25000,0,1);
  const accelerationBand=1-.19*Math.exp(-(((h-10800)/4300)**2));
  const rate=clamp(altitudeError*.075,-35,(a.climbLow+(a.climbHigh-a.climbLow)*fraction)*reserve*accelerationBand);
  return Math.asin(clamp(rate/Math.max(1,p.speed*KNOT),-.22,a.climbAngle));
}
export function interceptorForces(p,dt,q,density,lever=null,tune=DYNAMICS[p.modelId]??DYNAMICS.f15c,ground=0,flaps=0,waveDrag=0){
  const a=p.airframe,load=p.gLoad;
  // Profile drag rises with dynamic pressure. Induced drag rises with the square of lift.
  const profile=q*(a.profileDrag+18*p.separation+3*Math.abs(p.slip));
  const induced=a.inducedDrag*load*load/Math.max(.04,q)*(1-.39*ground)*(1+(tune.induced-1)*clamp((Math.abs(load)-1)*.4,0,1));
  const wave=.00011*Math.max(0,p.speed-(630+310*(1-density))*a.speedScale)**2;
  const drag=profile+induced+wave+waveDrag+.36*flaps+5*Number(!!p.braking)+9*q*(p.brakePose??0);
  if(!p.enginePowered){p.throttle=0;p.thrust=0;return -drag;}
  if(lever!==null)p.throttle=approach(p.throttle,p.braking?210:210+lever*546,.9,dt);
  else if(p.boost)p.throttle=Math.min(756,p.throttle+95*dt);
  else if(p.braking)p.throttle=Math.max(210,p.throttle-115*dt);
  else if(p.profile==='arcade'&&!p.raid?.director){
    const cruise=climbAirspeed(p,sortieAltitude(p));
    p.throttle=approach(p.throttle,clamp(550+(cruise-p.speed)*1.1,360,745),.27,dt);
  }
  const floor=a.thrustFloor??.11;
  const lapse=floor+(1-floor)*density**.65;
  const demand=a.maxThrust*lapse*(.13+.55*clamp((p.throttle-210)/546,0,1)+(p.boost?.32:0));
  p.thrust=approach(p.thrust,demand*(p.powerFactor??1)*(p.engineFire?.48:1),tune.spool,dt);
  return p.thrust*Math.cos((p.aoa-3.4)*Math.PI/180)-drag;
}
