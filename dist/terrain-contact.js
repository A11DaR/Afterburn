import {angleDiff,clamp} from './geometry.js?v=camera-4';

export const TERRAIN_CONTACT_HEIGHT=2;
const SAMPLE_SPAN=2.4;

export function scrapeTerrain(p,point,velocity,dt){
  const {x,z,alt}=point;
  const slopeX=(p.heightAt(x+SAMPLE_SPAN,z)-p.heightAt(x-SAMPLE_SPAN,z))/(2*SAMPLE_SPAN);
  const slopeZ=(p.heightAt(x,z+SAMPLE_SPAN)-p.heightAt(x,z-SAMPLE_SPAN))/(2*SAMPLE_SPAN);
  const length=Math.hypot(slopeX,1,slopeZ);
  const nx=-slopeX/length,ny=1/length,nz=-slopeZ/length;
  const closing=Math.max(0,-(velocity.x*nx+velocity.y*ny+velocity.z*nz));
  const groundSpeed=Math.hypot(velocity.x,velocity.y,velocity.z);
  const severity=closing/clamp(groundSpeed*.62,12,36);
  if(severity>=1)return false;

  const previous=p.terrainScrape;
  const fresh=!previous||p.time-previous.at>.28;
  const heading=p.trackYaw;
  // Lose speed along the surface and redirect the inward velocity away from it.
  const drag=fresh?.95-.12*severity:Math.exp(-dt*(.57+.95*severity));
  const push=closing*1.10+(fresh?1.35:.35);
  const {windX=0,windY=0,windZ=0}=p.weather??{};
  const vx=(velocity.x+nx*push)*drag-windX,vy=(velocity.y+ny*push)*drag-windY;
  const vz=(velocity.z+nz*push)*drag-windZ;
  const horizontal=Math.hypot(vx,vz);
  p.speed=9*Math.hypot(horizontal,vy);
  if(horizontal>.01){
    p.trackYaw=Math.atan2(vx,vz);
    p.yaw=angleDiff(p.yaw+angleDiff(p.trackYaw,heading)*.72,0);
  }
  if(p.speed>.09){
    const path=Math.atan2(vy,horizontal);
    p.pitch=clamp(p.pitch+(path-p.pathPitch)*.72,-Math.PI/2,Math.PI/2);
    p.pathPitch=path;
  }
  p.x=x;p.z=z;p.clearance=TERRAIN_CONTACT_HEIGHT+.18;p.alt=alt+p.clearance;
  p.levelAltitude=null;p.groundWarning=p.lowAltitude=true;p.warningIn=0;p.terrainTurn=0;

  const hit=previous??{};
  Object.assign(hit,point,{at:p.time,heading});
  p.terrainScrape=hit;
  if(fresh||p.time>=hit.nextDamageAt){
    hit.nextDamageAt=p.time+.40;
    const damage=Math.min(p.hull,fresh?2+Math.round(18*severity**2):1+Math.round(7*severity**2));
    p.hull-=damage;
    p.damageFlash=Math.max(p.damageFlash,.26+.27*severity);
    if(!p.hull){p.damageFlash=.95;p.finish(false,'terrain');}
    else p.emit('terrainScrape',p.hull);
  }
  return true;
}
