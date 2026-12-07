import {TAU,clamp} from './geometry.js?v=camera-4';
import {METRES_PER_UNIT} from './ground-awareness.js?v=weather-22';

const WIDTH=2048,SCALE=WIDTH/TAU,ZERO=WIDTH/4,HEIGHT=ZERO+80;
const pack=(r,g,b)=>(255<<24)|(Math.min(255,b)<<16)|(Math.min(255,g)<<8)|Math.min(255,r);
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const bell=t=>Math.exp(-t*t);
const skyColour=['#070f20','#070f20'];
const random=(i,seed)=>{
  const n=Math.imul(i+seed,0x1b873593);
  return (Math.imul(n^(n>>>15),0x85ebca6b)>>>0)/4294967296;
};

export function nightSkyExposure(alt){
  return ease(clamp((alt*METRES_PER_UNIT-1200)/1800,0,1));
}

function noiseGrid(columns,rows,seed){
  const cells=Float32Array.from({length:columns*rows},(_,i)=>random(i,seed));
  const at=(x,y)=>cells[(y&(rows-1))*columns+(x&(columns-1))];
  return (u,v)=>{
    const x=u*columns,y=v*rows,ix=Math.floor(x),iy=Math.floor(y),fx=ease(x-ix),fy=ease(y-iy);
    return lerp(lerp(at(ix,iy),at(ix+1,iy),fx),lerp(at(ix,iy+1),at(ix+1,iy+1),fx),fy);
  };
}

function layer(){
  const canvas=document.createElement('canvas');
  canvas.width=WIDTH;canvas.height=HEIGHT;
  const c=canvas.getContext('2d'),image=c.createImageData(WIDTH,HEIGHT);
  return {canvas,c,image,pixels:new Uint32Array(image.data.buffer)};
}

function tint(pixel,r,g,b){
  return pack((pixel&255)+r,((pixel>>>8)&255)+g,((pixel>>>16)&255)+b);
}

function star(pixels,x,y,light,hue){
  const at=(x,y,strength)=>{
    const i=y*WIDTH+(x&(WIDTH-1));
    pixels[i]=tint(pixels[i],strength*(.76+.20*hue),strength*(.86+.05*hue),strength*(1.07-.28*hue));
  };
  at(x,y,light);
  if(light<125)return;
  at(x+1,y,light*.42);at(x-1,y,light*.27);
  at(x,y+1,light*.44);at(x,y-1,light*.28);
}

function drawMoon(pixels){
  const cx=Math.round(WIDTH/8+.43*SCALE),cy=Math.round(ZERO-.144*SCALE),radius=.024*SCALE;
  const reach=Math.ceil(radius*5);
  for(let y=-reach;y<=reach;y++)for(let x=-reach;x<=reach;x++){
    const distance=Math.hypot(x,y)/radius;
    if(distance>5)continue;
    const i=(cy+y)*WIDTH+cx+x,halo=bell(distance*.55)*13+bell(distance*1.62)*20;
    const sky=tint(pixels[i],halo*.56,halo*.76,halo);
    const disk=clamp(radius+.5-distance*radius,0,1);
    if(!disk){pixels[i]=sky;continue;}
    const nx=x/radius,ny=y/radius,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
    const light=clamp(nz*.79-nx*.40-ny*.30,0,1);
    const mare=bell(Math.hypot(nx+.24,ny-.08)*2.7)*26+bell(Math.hypot(nx-.13,ny+.38)*5.3)*21;
    const shade=29+light*(218-mare+(random(i,713)-.5)*21);
    pixels[i]=pack(lerp(sky&255,shade*.91,disk),lerp((sky>>>8)&255,shade*.97,disk),lerp((sky>>>16)&255,shade*1.06,disk));
  }
}

// Two matching panoramas blend as the horizon haze thins. The star positions
// stay fixed in world space and the same textures serve both terrain renderers.
export function makeNightSky(){
  const low=layer(),high=layer(),dust=noiseGrid(32,32,37),clouds=noiseGrid(8,16,691),grain=noiseGrid(128,64,877);
  const ridge=new Float32Array(WIDTH),core=new Float32Array(WIDTH),moonward=new Float32Array(WIDTH);
  for(let x=0;x<WIDTH;x++){
    const heading=(x-WIDTH/8)/SCALE;
    ridge[x]=Math.atan(Math.tan(.62)*Math.cos(heading+1.20));
    core[x]=.38+.62*(.5+.5*Math.cos(heading+.18))**4;
    moonward[x]=.65+.35*Math.cos(heading-.43);
  }
  for(let y=0;y<HEIGHT;y++){
    const elevation=(ZERO-y)/SCALE,edge=ease(clamp((elevation+.24)/.15,0,1));
    const air=edge*Math.exp(-Math.abs(elevation)*(elevation>=0?5.6:10.8));
    const clear=clamp(elevation/.13,0,1),v=y/HEIGHT;
    for(let x=0,i=y*WIDTH;x<WIDTH;x++,i++){
      const dither=(random(i,613)-.5)*2.1,haze=air*moonward[x];
      const r=6+dither+27*haze,g=13+dither+25*haze,b=29+dither+49*haze;
      low.pixels[i]=pack(r,g,b);
      let light=0,rose=0;
      const latitude=elevation-ridge[x];
      if(clear>0&&Math.abs(latitude)<.31){
        const u=x/WIDTH,cloud=clouds(u,v),detail=dust(u,v),filament=grain(u,v);
        const drift=(cloud-.5)*.094,band=latitude-drift;
        const lanes=bell((band+(detail-.5)*.076+.012)/.021);
        const wings=bell((band-.041)/.064)*.14+bell((band+.074)/.082)*.16;
        const body=bell(band/.157)*.29+bell(band/.069)*(.91-.72*lanes)+wings;
        light=clear*core[x]*body*(.22+.50*cloud+.51*detail+.23*filament);
        rose=light*(.52+.48*detail);
      }
      high.pixels[i]=pack(r*(1-.24*edge)+light*81+rose*46,g*(1-.23*edge)+light*101+rose*16,b*(1-.14*edge)+light*149);
    }
  }
  for(let i=0;i<2800;i++){
    const x=Math.floor(random(i,211)*WIDTH),height=Math.asin(random(i,133)*.999);
    const y=Math.max(1,Math.floor(ZERO-height*SCALE)),hue=random(i,956);
    const magnitude=16+random(i,409)**3.3*172,spark=magnitude*clamp(height/.16,.13,1);
    star(low.pixels,x,y,spark*.79,hue);star(high.pixels,x,y,spark,hue);
  }
  for(let i=0;i<7400;i++){
    const x=Math.floor(random(i,1352)*WIDTH),scatter=random(i,2781)+random(i,571)+random(i,944)-1.5;
    const height=ridge[x]+scatter*.20;
    if(height<=.012)continue;
    const y=Math.floor(ZERO-height*SCALE),light=(5+random(i,1034)**3*145)*core[x]*clamp(height/.14,0,1);
    star(high.pixels,x,y,light,random(i,71));
  }
  for(const target of [low,high]){
    drawMoon(target.pixels);
    target.c.putImageData(target.image,0,0);
  }
  return {horizon:low.canvas,skyColours:skyColour,sky:{zero:ZERO,low:low.pixels,
    high:high.pixels,upper:high.canvas,exposure:nightSkyExposure}};
}
