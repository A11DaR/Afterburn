import {angleDiff,clamp,direction,relativeTo} from './geometry.js?v=camera-4';
import {sweptDistance} from './projectile-path.js?v=air-guns-29';

const TRACER_SPEED=216;
const TRACER_LIFE=.90;

export function clearEnemyGuns(game){
  game.airTracers=[];
  game.airBurst=null;
  game.nextAirBurst=game.time+1.8;
}

function gunScore(game,jet){
  if(jet.paired||jet.blackout>0)return -Infinity;
  if(jet.training||jet.role==='bomber'||jet.role==='escort'&&!jet.defending||jet.occluded||
    jet.state==='evade'||jet.state==='extend'||jet.patrol&&(jet.state==='flank'||jet.patrolLead===false))return -Infinity;
  const aim=relativeTo(game,jet);
  if(aim.range<27||aim.range>(jet.patrol?177:189))return -Infinity;
  if(jet.patrol&&Math.cos(jet.bearing-game.trackYaw)<-.56)return -Infinity;
  const horizontal=Math.abs(angleDiff(aim.bearing,jet.heading)),vertical=Math.abs(aim.elev-jet.pitch);
  if(horizontal>(jet.patrol?.39:.45)||vertical>.29||game.terrainBetween(jet,game))return -Infinity;
  return 1-horizontal-vertical-Math.abs(aim.range-99)*.0025;
}

function fireTracer(game,jet,before,dt){
  const forward=direction(jet.heading,jet.pitch);
  const shot={x:jet.x+forward.x*3.8,z:jet.z+forward.z*3.8,alt:jet.alt+forward.y*3.8,
    age:0,damage:jet.patrol?3:game.wave===2?5:game.wave===1?4:3,sourceX:jet.x,sourceZ:jet.z};
  const lag=relativeTo(game,shot).range/TRACER_SPEED;
  const prediction=dt>0?lag*(jet.patrol?.78:.92)/dt:0;
  const target={x:game.x+(game.x-before.x)*prediction,z:game.z+(game.z-before.z)*prediction,
    alt:game.alt+(game.alt-before.alt)*prediction};
  const aim=relativeTo(target,shot),spread=jet.patrol?.043:game.wave===2?.027:.047-game.wave*.009;
  const yaw=jet.heading+clamp(angleDiff(aim.bearing,jet.heading),-.36,.36)+(game.random()-.5)*spread;
  const pitch=jet.pitch+clamp(aim.elev-jet.pitch,-.31,.31)+(game.random()-.5)*spread;
  const ray=direction(yaw,pitch);
  shot.dx=ray.x*TRACER_SPEED;shot.dy=ray.y*TRACER_SPEED;shot.dz=ray.z*TRACER_SPEED;
  game.airTracers.push(shot);
  game.emit('airGun');
}

function moveTracers(game,dt,before){
  if(!game.airTracers.length)return;
  const active=[];
  for(const shot of game.airTracers){
    const old={x:shot.x,z:shot.z,alt:shot.alt};
    shot.x+=shot.dx*dt;shot.z+=shot.dz*dt;shot.alt+=shot.dy*dt;shot.age+=dt;
    if(shot.alt<=game.heightAt(shot.x,shot.z)+.3)continue;
    if(sweptDistance(old,shot,before,game)<3.6){
      game.receiveHit({x:shot.sourceX,z:shot.sourceZ},shot.damage,'airGun');
      if(game.mode!=='live'||game.escape)return;
    }else if(shot.age<TRACER_LIFE)active.push(shot);
  }
  game.airTracers=active;
}

function beginBurst(game){
  if(game.time<game.nextAirBurst||game.threats.some(t=>!t.free))return;
  let shooter=null,best=-Infinity;
  for(const jet of game.bots){
    if(game.time<(jet.nextGunAt??0))continue;
    const score=gunScore(game,jet);
    if(score>best){best=score;shooter=jet;}
  }
  if(!shooter)return;
  const patrol=shooter.patrol;
  game.airBurst={shooter,left:patrol?5:4+(game.wave===2),nextAt:game.time};
  game.nextAirBurst=game.time+(patrol?3.5:1.7);
  shooter.nextGunAt=game.time+(patrol?6.5:3.5)+game.random()*1.7;
  if(patrol)game.fireWait=Math.max(game.fireWait,2.4);
}

export function advanceEnemyGuns(game,dt,before){
  before??=game;
  moveTracers(game,dt,before);
  if(game.mode!=='live'||game.escape)return;
  if(!game.airBurst)beginBurst(game);
  const burst=game.airBurst;
  if(!burst||game.time<burst.nextAt)return;
  const jet=burst.shooter;
  if(!game.bots.includes(jet)||gunScore(game,jet)===-Infinity){game.airBurst=null;return;}
  fireTracer(game,jet,before,dt);
  burst.nextAt+=jet.patrol?.121:.095;
  if(--burst.left===0)game.airBurst=null;
}
