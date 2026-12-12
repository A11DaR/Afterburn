import {clamp} from './geometry.js?v=camera-4';
import {daylight} from './daylight.js?v=altitude-48';

const SIZE=1024,MASK=SIZE-1;
export const DESERT_STRIP={x:514,z:-214,length:187,width:24,alt:11};
const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
const wrap=x=>((x+512)&MASK)-512;
let landscape;

function land(){
  if(landscape)return landscape;
  const heights=new Uint8Array(SIZE*SIZE),terrain=new Uint8Array(heights.length);
  const mesas=[[183,278,137,148,70],[777,531,135,130,83],[882,192,94,119,59],[236,756,107,108,72],[668,891,83,102,55]];
  const rates=2*Math.PI/SIZE;
  for(let z=0,i=0;z<SIZE;z++)for(let x=0;x<SIZE;x++,i++){
    const cross=x*rates,along=z*rates,corridor=510+56*Math.sin(along-.48);
    const dune=Math.sin(cross*8+along*3+Math.sin(along*3)*1.5);
    const flat=1-smooth(48,112,Math.abs(x-corridor));
    const roll=2.8+4.1*(1-flat)+3.2*dune*(1-flat*.82)+1.2*Math.cos(cross*14-along*9);
    let mesa=0;
    for(const [mx,mz,rx,rz,height] of mesas){
      const dx=wrap(x-mx)/rx,dz=wrap(z-mz)/rz,q=dx*dx+dz*dz;
      if(q>1.5)continue;
      const edge=q+.13*Math.sin(cross*21+along*9)+.07*Math.cos(along*18-cross*14);
      mesa=Math.max(mesa,height*(1-smooth(.39,.98,edge))+.14*height*(1-smooth(.87,1.38,q)));
    }
    const road=Math.abs(x-(corridor+13*Math.sin(along*2)));
    const comb=Math.sin(cross*91+along*16+dune*1.8)+.44*Math.sin(cross*161-along*21);
    const shade=clamp(Math.round(9+dune*2+2.6*Math.sin(cross*36+along*4)*(1-flat)+comb*(1.7-.82*flat)),0,15);
    const strata=(Math.floor(mesa*.47)+(shade>>1))&15;
    terrain[i]=road<2.7?48+Math.round(8+road):mesa>25?32+strata:mesa>12?16+clamp(shade-3,0,15):shade;
    const stripX=Math.abs(wrap(x-DESERT_STRIP.x));
    const stripZ=wrap(z-DESERT_STRIP.z-DESERT_STRIP.length/2);
    const apron=1-smooth(0,23,Math.max(stripX-20,Math.abs(stripZ)-DESERT_STRIP.length/2-8));
    heights[i]=Math.round((7+roll+mesa*(1-flat))*(1-apron)+DESERT_STRIP.alt*apron);
  }
  return landscape={heights,terrain};
}

export function desertHeight(x,z){
  const {heights}=land(),ix=Math.floor(x),iz=Math.floor(z),rx=x-ix,rz=z-iz;
  const a=heights[(iz&MASK)*SIZE+(ix&MASK)],b=heights[(iz&MASK)*SIZE+((ix+1)&MASK)];
  const c=heights[((iz+1)&MASK)*SIZE+(ix&MASK)],d=heights[((iz+1)&MASK)*SIZE+((ix+1)&MASK)];
  return a+(b-a)*rx+rz*(c+(d-c)*rx-a-(b-a)*rx);
}

export function desertArt(base){
  const fog=new Uint32Array(32*96),pigments=[[185,127,76],[160,102,67],[133,75,55],[133,106,88]];
  for(let depth=0;depth<32;depth++)for(let i=0;i<96;i++){
    const t=depth/31*.96,[r,g,b]=pigments[(i>>4)%pigments.length],shade=(i&15)-8;
    const red=clamp(Math.round((r+3.16*shade)*(1-t)+204*t),0,255);
    const green=clamp(Math.round((g+2.62*shade)*(1-t)+157*t),0,255);
    const blue=clamp(Math.round((b+1.84*shade)*(1-t)+119*t),0,255);
    fog[depth*96+i]=(0xff000000|(blue<<16)|(green<<8)|red)>>>0;
  }
  const l=land();
  return {...base,...l,...daylight('desert'),fog,ripple:new Uint8Array(l.heights.length)};
}
