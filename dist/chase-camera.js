import {angleDiff,clamp,project,axesFor,anglesFor,cameraFor,pointOnRay,TAU,unit} from './geometry.js?v=camera-4';

export const ORBIT_STEP=Math.PI/4;

// Retract the camera along its boom when a ridge crosses the line to the jet.
function clearBoom(plane,dx,dy,dz,length,heightAt){
  const clearance=Math.min(1.35,Math.max(0,plane.alt-heightAt(plane.x,plane.z)-.01));
  const clear=t=>plane.alt+dy*t>=heightAt(plane.x+dx*t,plane.z+dz*t)+clearance;
  const steps=Math.max(1,Math.ceil(length/1.25));
  for(let i=1;i<=steps;i++){
    if(clear(i/steps))continue;
    let near=(i-1)/steps,far=i/steps;
    for(let n=0;n<5;n++){
      const mid=(near+far)/2;
      if(clear(mid))near=mid;else far=mid;
    }
    return near;
  }
  return 1;
}

const chaseHistory=new WeakMap();

function viewAttitude(plane){
  const {trackYaw,pathPitch,baseBank}=plane;
  if(plane.wingLoss||![trackYaw,pathPitch,baseBank].every(Number.isFinite))return plane;
  const steep=(Math.abs(pathPitch)-.78)/.43;
  const highAngle=(Math.abs(plane.indicatedAoa??plane.aoa??0)-10)/14;
  const weight=clamp(Math.max(steep,highAngle),0,1);
  if(weight===0)return plane;
  if(weight===1)return {yaw:trackYaw,pitch:pathPitch,bank:baseBank};
  // Follow the velocity frame as the nose pitches away from it. The wing
  // frame carries intentional rolls and loops through either vertical pole.
  const blend=weight*weight*(3-2*weight);
  const mix=(body,path)=>({x:body.x+(path.x-body.x)*blend,
    y:body.y+(path.y-body.y)*blend,z:body.z+(path.z-body.z)*blend});
  const body=axesFor(plane.yaw,plane.pitch,plane.bank),path=axesFor(trackYaw,pathPitch,baseBank);
  return anglesFor(unit(mix(body.forward,path.forward)),mix(body.right,path.right),trackYaw);
}

export function cockpitView(plane){
  const attitude=viewAttitude(plane);
  if(attitude===plane)return cameraFor(plane);
  return cameraFor({x:plane.x,z:plane.z,alt:plane.alt,rear:plane.rear,...attitude});
}

function followBank(plane,heading,pitch,full,stable,blend,rear,reduced){
  const arc=angleDiff(full,stable),target=stable+arc*blend;
  if(!Number.isFinite(plane.time))return target;
  let views=chaseHistory.get(plane);
  if(!views){views=[];chaseHistory.set(plane,views);}
  const index=Number(rear)+2*Number(reduced),last=views[index],dt=last?plane.time-last.time:Infinity;
  let bank=target;
  if(last&&dt>=0&&dt<.5){
    const forward=axesFor(heading,pitch).forward;
    const previous=anglesFor(forward,last.right,heading).bank;
    let change=angleDiff(target,previous);
    // Both ways around the roll circle describe the same aircraft attitude.
    // Follow the nearby camera solution when a roll crosses +180 / -180.
    for(const winding of [-1,1]){
      const alternative=angleDiff(target+winding*TAU*blend,previous);
      if(Math.abs(alternative)<Math.abs(change))change=alternative;
    }
    bank=previous+clamp(change,-dt*4,dt*4);
  }
  views[index]={time:plane.time,right:axesFor(heading,pitch,bank).right};
  return bank;
}

export function chaseView(plane,v,heightAt,reduced=false,bayView=0,orbit=0,below=0,touch=false){
  const rear=Boolean(plane.rear),dir=rear?-1:1;
  if(rear)orbit=below=0;
  const around=Math.abs(Math.sin(orbit/2)),co=Math.cos(orbit),so=Math.sin(orbit);
  const {yaw,pitch,bank}=viewAttitude(plane);
  const horizontal=Math.cos(pitch);
  const turnLag=reduced?0:clamp((plane.yawRate??0)*.049+angleDiff(yaw,plane.trackYaw??yaw)*.12,-.072,.072)*horizontal;
  const peek=rear||reduced?0:bayView*clamp(((plane.clearance??40)-7)/23,0,1)*(1-clamp(around*6,0,1))*(1-below);
  const heading=angleDiff(yaw-turnLag-peek*.17+(rear?Math.PI:0),0),fullBank=dir*bank;
  // The horizon is an unreliable roll reference straight up or down. Hand the
  // camera over to the wings before crossing either pole, including in rear view.
  let blend=clamp((.83-horizontal)/.41,0,1);blend=blend*blend*(3-2*blend);
  const stableBank=reduced?0:dir*.11*Math.sin(bank);
  const cameraBank=followBank(plane,heading,dir*pitch,fullBank,stableBank,blend,rear,reduced);
  const base=axesFor(heading,dir*pitch,cameraBank);
  // Move the camera around the jet in the chase frame so the orbit stays
  // continuous through vertical climbs and loops.
  const look={x:base.forward.x*co-base.right.x*so,y:base.forward.y*co-base.right.y*so,z:base.forward.z*co-base.right.z*so};
  const right={x:base.right.x*co+base.forward.x*so,y:base.right.y*co+base.forward.y*so,z:base.right.z*co+base.forward.z*so};
  const lag=reduced?0:clamp(pitch-(plane.pathPitch??pitch),-.5,.5)*.13*horizontal;
  const normalY=(touch?.608:.706)-(touch?.046:.106)*around-peek*.135;
  const anchorY=v.h*(normalY+(.51-normalY)*below),drop=(anchorY-v.cy)/v.f;
  const loft=.053+lag*dir*co*Math.cos(cameraBank),underbody=-Math.min(Math.atan(v.h*.37/v.f),Math.atan(drop)+.20);
  const normalTilt=loft+(underbody-loft)*peek;
  const tilt=normalTilt+(-1.02-normalTilt)*below,ct=Math.cos(tilt),st=Math.sin(tilt);
  const forward={x:look.x*ct-base.up.x*st,y:look.y*ct-base.up.y*st,z:look.z*ct-base.up.z*st};
  const up={x:base.up.x*ct+look.x*st,y:base.up.y*ct+look.y*st,z:base.up.z*ct+look.z*st};
  const attitude=anglesFor(forward,right,heading-orbit);
  const speed=plane.speed??398,extension=reduced?0:clamp((speed-398)/330,0,1);
  const boom=34+extension*3.5;
  const anchorX=v.cx+clamp(turnLag*v.f*.31,-v.w*.025,v.w*.025)*(1-around),offset=(anchorX-v.cx)/v.f;
  const dx=boom*(-forward.x+drop*up.x-offset*right.x);
  const dy=boom*(-forward.y+drop*up.y-offset*right.y);
  const dz=boom*(-forward.z+drop*up.z-offset*right.z);
  const fraction=clearBoom(plane,dx,dy,dz,boom,heightAt);
  const camera={x:plane.x+dx*fraction,z:plane.z+dz*fraction,alt:plane.alt+dy*fraction,...attitude};
  const modelCamera=fraction>0?camera:{x:plane.x+dx,z:plane.z+dz,alt:plane.alt+dy,...attitude};
  const span=clamp(Math.min(v.w*.27,v.h*.47),Math.min(100,v.w*.33,v.h*.45),200)*(30/boom)*
    (plane.modelId==='f14'?.91:1);
  return {camera,modelCamera,jet:{x:anchorX,y:anchorY,span,bank:angleDiff(plane.bank,dir*cameraBank),
    attitude:dir*tilt,slip:turnLag,rear}};
}

// The hit tests use the pilot's sight. Project it at the current contact's
// depth to keep the gun pipper and seeker aligned in offset and stabilized views.
export function chaseSight(plane,cam,v){
  const depthOf=target=>target?Math.max(.5,project(target,plane,v).depth):210;
  const at=(u,w,depth)=>project(pointOnRay(plane,u/v.f,w/v.f,depth),cam,v);
  const followed=plane.bots.find(b=>b.id===plane.lockId);
  const gunTarget=plane.inSight(v,true);
  const depth=depthOf(followed??gunTarget);
  const bore=at(0,0,depth),gun=at(0,0,depthOf(gunTarget??followed));
  const ring=at(plane.seekX*v.r,plane.seekY*v.r,depth),edge=at(v.r,0,depth);
  return {bore,gun,ring,r:clamp(Math.hypot(edge.x-bore.x,edge.y-bore.y),2,v.r*1.25)};
}

// A level, world-space orbit. Raising the camera over an obstacle preserves
// framing by recomputing the sightline, without moving the aircraft itself.
export function stillView(p,v,heightAt,photo){
  const heading=p.trackYaw+photo.azimuth;
  const radius=34/photo.zoom,horizontal=radius*Math.cos(photo.elevation);
  const dx=-Math.sin(heading)*horizontal,dz=-Math.cos(heading)*horizontal;
  let dy=radius*Math.sin(photo.elevation);
  for(let i=1;i<=18;i++){
    const t=i/18;
    dy=Math.max(dy,(heightAt(p.x+t*dx,p.z+t*dz)+.7-p.alt)/t);
  }
  const pitch=-Math.atan2(dy,horizontal);
  const camera={x:p.x+dx,z:p.z+dz,alt:p.alt+dy,yaw:heading,pitch,bank:0};
  const span=Math.min(v.w*.34,v.h*.51)*photo.zoom;
  return {camera,modelCamera:camera,jet:{x:v.cx,y:v.cy,span,bank:p.bank,attitude:-pitch,slip:0,rear:false}};
}
