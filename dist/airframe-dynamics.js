import {clamp} from './geometry.js?v=camera-4';

// Unitless flight-game tuning, not measured flight-test data. Roll is the
// inverse response time, pitch scales the elevator servo. Reattachment of
// attached flow is intentionally slower on the heavier, longer-span wings.
// Jets in the intercept corridor have their own dimensional thrust model.
export const DYNAMICS={
  f18:   {roll:1.00,pitch:1.00,reattach:3.70,flap:1.00,induced:1.00,wave:7.2,boost:90,dragRise:720,altGain:225},
  f14:   {roll: .79,pitch: .87,reattach:3.22,flap:1.08,induced:1.13,wave:9.6,boost:87,dragRise:774,altGain:410},
  f16:   {roll:1.28,pitch:1.13,reattach:4.15,flap: .84,induced: .86,wave:5.7,boost:98,dragRise:758,altGain:306},
  su57:  {roll:1.16,pitch:1.17,reattach:4.65,flap: .98,induced: .89,wave:4.6,boost:102,dragRise:780,altGain:336,spool:.87},
  f22:   {roll:1.14,pitch:1.16,reattach:4.48,flap: .96,induced: .83,wave:4.1,boost:105,dragRise:790,altGain:345,spool:.92},
  f35:   {roll: .93,pitch:1.04,reattach:3.97,flap: .95,induced:1.11,wave:8.1,boost:88,dragRise:694,altGain:192},
  su27:  {roll: .92,pitch:1.03,reattach:3.74,flap:1.04,induced: .97,wave:6.4,boost:92,dragRise:741,altGain:330},
  su30:  {roll: .87,pitch:1.09,reattach:3.90,flap:1.03,induced:1.07,wave:7.6,boost:89,dragRise:730,altGain:285},
  su35:  {roll:1.07,pitch:1.19,reattach:4.39,flap:1.02,induced: .87,wave:5.9,boost:101,dragRise:779,altGain:347},
  mig25: {roll: .71,pitch: .96,reattach:3.00,flap: .85,induced:1.19,wave: .48,spool:.60},
  f15c:  {roll:1.05,pitch:1.02,reattach:3.83,flap: .97,induced: .96,wave: .38,spool:.81},
  a10:   {roll: .82,pitch: .97,reattach:3.76,flap:1.18,induced: .89,wave:7.4},
  su25:  {roll: .98,pitch: .93,reattach:3.44,flap:1.06,induced:1.05,wave:9.2},
  bomber:{roll: .48,pitch: .68,reattach:2.55,flap:1.12,induced:1.45,wave:15,boost:0,dragRise:439,altGain:52}
};

export function transonicDrag(mach,q,coefficient){
  return q*coefficient*clamp((mach-.62)/.18,0,1)/(1+((mach-1.035)/.093)**2);
}

// The force calculation consumes actual actuator travel, including on the
// way back to clean flight. A gear handle alone cannot create extra lift.
export function highLift(p,dt,ias,gear,sweep,turn,frame){
  const tomcat=frame?.swingWing;
  const slow=clamp(((frame?.liftSpeed??400)*.86-ias)/115,0,1)*(p.airframe?gear:1);
  const alpha=clamp((p.aoa-8)/15,0,1);
  const turnFlap=clamp(Math.abs(turn)*.31+Math.abs(Math.sin(p.baseBank))*.23,0,.54);
  let demand=34*Math.max(slow,alpha*.64,turnFlap,p.braking?.90:0,gear*.88)*clamp((560-ias)/125,0,1);
  if(tomcat){
    const clearance=clamp(1.12-2.9*sweep,0,1);
    const manoeuvre=clamp((p.aoa-5)/8,0,1)*clamp((490-ias)/120,0,1);
    const landing=Math.max(gear,slow)*clamp((326-ias)/78,0,1);
    demand=Math.max(31*landing,10*manoeuvre)*clearance;
    if(p.sweepTarget>.12)demand=Math.min(demand,8);
    const slats=Math.max(17*landing,13*manoeuvre)*clearance;
    p.slatAngle=(p.slatAngle||0)+clamp(slats-(p.slatAngle||0),-24*dt,18*dt);
  }
  p.flapAngle+=clamp(demand-p.flapAngle,-34*dt,24*dt);
}
