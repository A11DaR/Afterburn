export const GRAPHICS_LEVELS=[
  {terrain:.86,nightTerrain:.73,relief:.27,nightRelief:.22,refresh:32,props:1},
  {terrain:.74,nightTerrain:.64,relief:.23,nightRelief:.19,refresh:30,props:.88},
  {terrain:.62,nightTerrain:.54,relief:.19,nightRelief:.16,refresh:27,props:.75},
  {terrain:.50,nightTerrain:.46,relief:.16,nightRelief:.135,refresh:24,props:.61}
];

export class RenderBudget{
  constructor(){this.level=0;this.reset();}

  get profile(){return GRAPHICS_LEVELS[this.level];}

  reset(){this.gap=1/60;this.work=0;this.underLoad=0;this.headroom=0;}

  sample(gap,work){
    if(gap<=0)return false;
    gap=Math.min(gap,.10);
    this.gap+=(gap-this.gap)*.10;
    this.work+=(work-this.work)*.11;
    this.underLoad=this.gap>.0215||this.work>13?this.underLoad+gap:Math.max(0,this.underLoad-gap*1.5);
    this.headroom=this.gap<.0185&&this.work<7.6?this.headroom+gap:0;
    if(this.underLoad>.80&&this.level<GRAPHICS_LEVELS.length-1)this.level++;
    else if(this.headroom>7&&this.level>0)this.level--;
    else return false;
    this.reset();return true;
  }
}
