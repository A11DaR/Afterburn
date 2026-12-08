import {angleDiff,approach,clamp,project,relativeTo,pointOnRay,axesFor,dot,direction} from './geometry.js?v=camera-4';

export const AFTERBURNER_THRESHOLD=.85;

export function controlTuning(value){
  const setting=(n,low,high,fallback)=>Number.isFinite(n)?clamp(n,low,high):fallback;
  return {roll:setting(value?.roll,.5,1.5,1),pitch:setting(value?.pitch,.5,1.5,1),
    deadZone:setting(value?.deadZone,0,.35,.12),level:setting(value?.level,0,1,null)};
}

export function smoothKeyAxis(previous,target,dt){
  // A short tap nudges the controls. A held key builds to full deflection.
  const rate=target?8.7+8.5*Math.max(0,previous*target):16;
  const value=approach(previous,target,rate,dt);
  return Math.abs(value)<.002?0:value;
}

// Invert the current view, including bank and external-camera parallax. A contact
// supplies depth only. Neither its position nor its motion steers the aircraft.
export function pointFromScreen(p,cam,v,x,y){
  const u=x-v.cx,w=y-v.cy;
  let depth=240,closest=v.r*1.8,picked=null;
  const points=p.ground?.targets??(p.lesson?.gate?[p.lesson.gate,...p.bots]:p.bots);
  for(const point of points){
    if(point.occluded)continue;
    const pos=project(point,cam,v),offset=Math.hypot(pos.x-x,pos.y-y);
    if(pos.visible && offset<closest){
      depth=Math.max(15,pos.depth);closest=offset;picked=point;
    }
  }
  const aim=relativeTo(pointOnRay(cam,u/v.f,w/v.f,depth),p);
  return {yaw:aim.bearing,pitch:aim.elev,range:aim.range,
    groundAimId:p.ground&&picked&&closest<=v.r*.78?picked.id:null,
    edge:Math.sign(u)*clamp((Math.abs(u)/(v.w*.5)-.76)/.18,0,1)};
}

export function arcadeAxes(p,dt,side,pull){
  const stick=p.touchStick;
  const rawSide=side || stick?.x || 0,rawPull=pull || stick?.y || 0;
  const point=p.pointerAim;
  let turn=rawSide,elevator=rawPull*.80;
  if(point){
    const marked=point.groundAimId&&p.ground?.targets.find(t=>t.id===point.groundAimId);
    if(marked){
      const aim=relativeTo(marked,p);
      if(aim.range>22&&Math.abs(angleDiff(aim.bearing,p.trackYaw))<1.08){
        point.yaw=aim.bearing;point.pitch=aim.elev;point.range=aim.range;
      }else{
        point.groundAimId=null;point.pitch=p.pathPitch;
      }
    }
    point.yaw=angleDiff(point.yaw+point.edge*.9*dt,0);
    // The nose moves before the velocity vector in a bank. Feed both back so
    // fine adjustments settle without oscillating about the pilot's direction.
    turn=clamp(2.35*angleDiff(point.yaw,p.trackYaw)+1.15*angleDiff(point.yaw,p.yaw)-.42*p.yawRate,-1,1);
    const precision=marked?1.35:1;
    elevator=clamp(((point.pitch-p.pathPitch)*1.8+(point.pitch-p.pitch)*1.35)*precision,-.95,.95);
    const pathWeight=clamp(Math.max((.76-Math.cos(p.pathPitch))/.25,(.42-Math.cos(p.baseBank))/.55,
      (Math.abs(p.indicatedAoa??p.aoa??0)-11)/12),0,1);
    if(pathWeight>0){
      const mix=pathWeight*pathWeight*(3-2*pathWeight);
      const ray=direction(point.yaw,point.pitch),axes=axesFor(p.trackYaw,p.pathPitch,p.baseBank);
      turn+=(clamp(dot(ray,axes.right)*3,-1,1)-turn)*mix;
      elevator+=(clamp(dot(ray,axes.up)*3,-1,1)-elevator)*mix;
    }
  }else if(!rawPull){
    elevator=p.stalled||p.speed<(p.strikeFrame?p.strikeFrame.rotate*1.41:245)?0:
      clamp(-p.pathPitch*2.6*Math.cos(p.baseBank),-.84,.84)*(p.levelAssist??1);
  }
  p.assistSide=approach(p.assistSide,turn,turn?4.8:12,dt);
  p.assistPull=approach(p.assistPull,elevator,elevator?5.6:12,dt);
  return {side:Math.abs(p.assistSide)<.002?0:p.assistSide,vertical:p.assistPull};
}

