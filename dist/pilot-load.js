import {approach,clamp} from './geometry.js?v=camera-4';

export const ARCADE_GRAVITY=55;
export const WING_LIMIT=10;

export function nextVisionShade(previous,gLoad,dt){
  const target=clamp((gLoad-6)/4,0,1);
  const shade=approach(previous,target,target>previous?4.8:2.2,dt);
  return target===0&&shade<.001?0:shade;
}

export function trackPilotLoad(p,dt){
  p.visionShade=nextVisionShade(p.visionShade??0,p.gLoad,dt);
  const load=Math.abs(p.gLoad);
  p.peakG=Math.max(p.peakG??1,load);p.highG=load>(p.highG?7.7:8.5);
  p.wingStress=clamp((p.wingStress??0)+dt*(load>WING_LIMIT ? .32+.84*(load-WING_LIMIT) : -.53),0,1);
}
