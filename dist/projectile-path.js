import {clamp} from './geometry.js?v=camera-4';

// Closest separation in one simulation step, accounting for both paths.
export function sweptDistance(start,end,otherStart,otherEnd){
  const x=start.x-otherStart.x,z=start.z-otherStart.z,y=start.alt-otherStart.alt;
  const dx=end.x-otherEnd.x-x,dz=end.z-otherEnd.z-z,dy=end.alt-otherEnd.alt-y;
  const t=clamp(-(x*dx+z*dz+y*dy)/(dx*dx+dz*dz+dy*dy||1),0,1);
  return Math.hypot(x+dx*t,z+dz*t,y+dy*t);
}
