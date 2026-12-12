import {clamp} from './geometry.js?v=camera-4';

export const GRAPHICS_LEVELS=[
  {terrain:.79,nightTerrain:.70,relief:.32,nightRelief:.285,refresh:32,props:1},
  {terrain:.74,nightTerrain:.64,relief:.26,nightRelief:.225,refresh:30,props:.88},
  {terrain:.62,nightTerrain:.54,relief:.19,nightRelief:.16,refresh:27,props:.75},
  {terrain:.50,nightTerrain:.46,relief:.16,nightRelief:.135,refresh:24,props:.61}
];
const TOUCH_LEVELS=[
  ...GRAPHICS_LEVELS.slice(2),
  {terrain:.43,nightTerrain:.40,relief:.13,nightRelief:.11,refresh:21,props:.50}
];

export function canvasSize(width,height,mobile=false,level=0){
  if(!mobile){
    const quality=clamp(level,0,3);
    const scale=[.87,.78,.71,.65][quality],limit=[1180,1040,916,840][quality];
    const w=clamp(Math.round(width*scale),Math.min(320,Math.round(width)),limit);
    return {w,h:Math.max(160,Math.round(w*height/width))};
  }
  const scale=Math.min(.79,620/width,Math.sqrt(148000/(width*height)));
  return {w:Math.max(1,Math.round(width*scale)),h:Math.max(1,Math.round(height*scale))};
}

export class RenderBudget{
  constructor(mobile=false){
    this.level=0;
    this.levels=mobile?TOUCH_LEVELS:GRAPHICS_LEVELS;
    this.frameTime=mobile?1/30:1/60;
    this.slowGap=mobile?.039:.0215;this.slowWork=mobile?19:13;
    this.fastGap=mobile?.0355:.0185;this.fastWork=mobile?11:7.6;
    this.reset();
  }

  get profile(){return this.levels[this.level];}

  reset(){this.gap=this.frameTime;this.work=0;this.underLoad=0;this.headroom=0;}

  sample(gap,work){
    if(gap<=0)return false;
    gap=Math.min(gap,.10);
    this.gap+=(gap-this.gap)*.10;
    this.work+=(work-this.work)*.11;
    this.underLoad=this.gap>this.slowGap||this.work>this.slowWork?this.underLoad+gap:Math.max(0,this.underLoad-gap*1.5);
    this.headroom=this.gap<this.fastGap&&this.work<this.fastWork?this.headroom+gap:0;
    if(this.underLoad>.80&&this.level<this.levels.length-1)this.level++;
    else if(this.headroom>7&&this.level>0)this.level--;
    else return false;
    this.reset();return true;
  }
}
