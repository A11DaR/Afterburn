import {clamp,approach,angleDiff} from './geometry.js?v=camera-4';
import {DYNAMICS} from './airframe-dynamics.js?v=felon-65';
import {ARCADE_GRAVITY,trackPilotLoad} from './pilot-load.js?v=pace-71';
import {GRAVITY_KNOTS} from './interceptor-physics.js?v=damage-68';

// Integrate exposure in simulation seconds across rolls and AI state changes.
// The shared visual fade starts at 6 G. Short spikes are tolerable.
function fatigue(b,dt){
  trackPilotLoad(b,dt);
  b.blackout=Math.max(0,(b.blackout??0)-dt);
  const stress=b.visionShade;
  const rate=stress*(.083+0.39*stress)-.34*clamp((6.2-b.gLoad)/1.5,0,1);
  b.strain=clamp((b.strain??0)+rate*dt,0,1);
  if(!b.blackout&&b.strain>=1){
    b.blackout=2.1;
    b.aimTime=0;b.reactAt=null;b.flash=0;b.cobraPass=null;
    if(b.duel)Object.assign(b.duel,{sample:null,next:0,pressure:0,missed:0,exposed:0,repeat:0,circling:0,arc:0});
  }
  const urgent=b.state==='evade'||b.range<110;
  b.recovering=b.blackout>0||b.strain>(b.recovering ? .42 : urgent ? .96 : .78);
}

// Yaw and climb draw from ONE load budget. A turn costs more at higher
// speed, while an under-speed jet lacks lift even at full bank.
export function steerBot(b,p,delta,targetAlt,speed,turn,dt,cobra=0){
  if(dt<=0){b.lastTurn=0;return;}
  const model=DYNAMICS[p.id]??DYNAMICS.su30;
  const out=b.blackout>0,wide=b.patrol&&b.state!=='evade';
  const slow=clamp((b.speed-p.stall)/24,0,1);
  const gravity=b.role==='escort'?GRAVITY_KNOTS:ARCADE_GRAVITY;
  const scale=b.speed*9/gravity,horizontal=Math.cos(b.pitch);
  const maxBank=wide?.81:1.32;
  const demand=out||cobra?0:clamp(delta*(wide?1.35:2.15),-maxBank,maxBank);
  const step=p.bankRate*model.roll*(.54+.46*slow)*(wide?.68:1)*dt;
  b.bank+=clamp(demand-b.bank,-step,step);
  const climb=clamp((targetAlt-b.alt)/72,-.56,.18+.54*slow);
  const pitchRate=out?0:((cobra?.02:climb)-b.pitch)*1.8*p.lift*model.pitch;
  const roll=out||cobra?0:Math.sin(b.bank)*turn;
  const maxRate=Math.min(Math.abs(delta)/dt,wide?.31:Infinity);
  const yawRate=clamp(roll,-maxRate,maxRate);
  const lateral=scale*horizontal*yawRate;
  const vertical=horizontal+pitchRate*scale;
  const requested=Math.hypot(lateral,vertical);
  const lift=1+8.4*p.lift*slow*slow;
  const peak=clamp(5.8+2.8*p.turn,7,9.4);
  // Unload progressively after a hard pull. A late recovery can still
  // lead to a brief blackout, especially during a succession of hard turns.
  b.pullLimit=approach(b.pullLimit??peak,b.recovering?4.75:peak,b.recovering?1.55:1.45,dt);
  b.gLoad=Math.min(requested,lift,b.pullLimit);
  const fraction=requested?b.gLoad/requested:1;
  b.lastTurn=yawRate*fraction;
  b.pitch+=dt*(vertical*fraction-horizontal)/scale;
  fatigue(b,dt);

  // Thrust takes time to replenish energy. A damaged jet or a Cobra
  // can still fall well below cruise speed, without a hard speed floor.
  const drag=p.drag*(.53*model.induced*Math.max(0,b.gLoad*b.gLoad-1)/clamp((b.speed/56)**2,.68,1.45)
    +17*Math.max(0,Math.sin(b.pitch)));
  const target=out?b.speed:b.speed<49?Math.max(speed,66):speed;
  const drive=clamp((target-b.speed)*1.3,-9,p.accel);
  b.speed=cobra?approach(b.speed,31,2.3*cobra,dt):
    clamp(b.speed+dt*(drive-drag+6*Math.max(0,-Math.sin(b.pitch))),15,100);
}

// During a blackout the jet carries its existing flight path, including
// any downward motion. Terrain avoidance resumes when the pilot recovers.
export function moveBot(game,b,dt,clearance){
  b.heading=angleDiff(b.heading+b.lastTurn*dt,0);
  const step=b.speed*dt,travel=Math.cos(b.pitch)*step;
  b.x+=Math.sin(b.heading)*travel;b.z+=Math.cos(b.heading)*travel;
  const floor=game.heightAt(b.x,b.z);
  b.alt+=Math.sin(b.pitch)*step;
  if(b.blackout>0){
    if(b.alt<=floor){b.alt=floor;b.hp=0;return false;}
  }else b.alt=Math.max(floor+clearance,b.alt);
  return true;
}
