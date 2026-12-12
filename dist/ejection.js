// The pilot commits while the airframe is alive. All later cues are presentation
// events on the same simulation clock, so pause also stops the cinematic.
export const bailout=Object.freeze({
  launch:.24, detach:1.24, drogue:1.63, lines:2.04, inflate:2.53, open:3.08, safe:5.85
});
const cues=[[bailout.launch,'seatLaunch'],[bailout.detach,'seatRelease'],
  [bailout.drogue,'pilotChute'],[bailout.inflate,'chuteFill'],[bailout.open,'chute']];

export function beginEscape(p){
  const wind=p.weather??{};
  const lateral=(wind.windX??0)*Math.cos(p.yaw)-(wind.windZ??0)*Math.sin(p.yaw);
  return {age:0,wind:Math.tanh(lateral*.27),gust:wind.gust??0,side:p.lastHitSide||p.lastSide||1,
    pace:Math.max(.5,Math.min(1.6,p.speed/440)),burning:p.engineFire,
    roll:p.bank,pitch:p.pitch,seed:p.time%13};
}

export function moveEscape(p,dt){
  const e=p.escape,previous=e.age;
  e.age=Math.min(bailout.safe,e.age+dt);
  p.damageFlash=Math.max(0,p.damageFlash-dt*2.7);
  for(const [at,signal] of cues)if(previous<at&&e.age>=at)p.emit(signal);
  if(e.age>=bailout.safe-1e-8){
    e.age=bailout.safe;
    p.mode='rescued';p.deathCause='';p.emit('rescued','bailout');
  }
}
