import {TAU,clamp} from './geometry.js?v=camera-4';
import {random32} from './coastal-art.js?v=tomcat-39';

const WIDTH=2048,HEIGHT=320,ZERO=236,SCALE=WIDTH/TAU;
const palettes={
  intercept:{top:[25,39,78],blue:[66,101,151],haze:[223,175,154],sun:[255,224,175],cloud:[230,197,190],azimuth:.52,elev:.18,seed:127},
  dogfight:{top:[27,48,91],blue:[78,123,166],haze:[194,186,198],sun:[255,222,188],cloud:[231,220,226],azimuth:-.65,elev:.38,seed:271},
  patrol:{top:[21,46,73],blue:[51,96,127],haze:[235,169,126],sun:[255,230,170],cloud:[238,201,163],azimuth:.41,elev:.10,seed:653},
  desert:{top:[42,65,94],blue:[88,125,154],haze:[240,184,114],sun:[255,230,171],cloud:[255,222,177],azimuth:.65,elev:.29,seed:849},
  night:{top:[23,63,102],blue:[73,138,169],haze:[195,219,209],sun:[252,237,190],cloud:[247,237,217],azimuth:-.28,elev:.31,seed:353}
};
const cache=new Map(),mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const byte=x=>Math.round(clamp(x,0,255));
const packed=(r,g,b)=>(255<<24)|(byte(b)<<16)|(byte(g)<<8)|byte(r);
const hex=rgb=>'#'+rgb.map(v=>byte(v).toString(16).padStart(2,'0')).join('');

export function daylight(mode){
  const previous=cache.get(mode);
  if(previous)return previous;
  const profile=palettes[mode]??palettes.dogfight;
  const horizon=document.createElement('canvas');
  horizon.width=WIDTH;horizon.height=HEIGHT;
  const c=horizon.getContext('2d'),image=c.createImageData(WIDTH,HEIGHT),pixels=new Uint32Array(image.data.buffer);
  const random=random32(profile.seed),phase=Array.from({length:5},()=>random()*TAU);
  const columns=Array.from({length:WIDTH},(_,x)=>{
    const az=(x-WIDTH/8)/SCALE;
    const distance=Math.abs(Math.atan2(Math.sin(az-profile.azimuth),Math.cos(az-profile.azimuth)));
    const gold=Math.exp(-distance*distance*3.7);
    const wisps=[.037+.014*Math.sin(az*3+phase[0]),.071+.020*Math.cos(az*5+phase[1]),
      .135+.036*Math.sin(az*4+phase[2]),.239+.045*Math.cos(az*3+phase[3]),.368+.070*Math.sin(az*2+phase[4])];
    const coverage=wisps.map((_,i)=>ease(.44+.34*Math.cos(az*(4+i)*2+phase[i])+.22*Math.sin(az*(9+i)*2-phase[i])));
    return {distance,gold,wisps,coverage};
  });
  for(let y=0;y<HEIGHT;y++){
    const elev=(ZERO-y)/SCALE,high=ease(elev/.76),haze=Math.exp(-Math.abs(elev)*5.4);
    const vertical=elev-profile.elev;
    const base=profile.haze.map((v,i)=>mix(mix(profile.blue[i],profile.top[i],high),v,haze));
    for(let x=0,i=y*WIDTH;x<WIDTH;x++,i++){
      const {distance,gold,wisps,coverage}=columns[x];
      const sunRange=distance**2+vertical**2,glow=Math.exp(-sunRange*41)*.27+gold*haze*.117;
      const disc=1-ease((Math.sqrt(sunRange)-.018)/.005);
      const jitter=(random()-.5)*3.8,grain=(jitter+Math.sin((x+17*y)*.154)*1.65)*.0015;
      let cloud=0,underside=0;
      for(let j=0;j<wisps.length;j++){
        const thickness=.010+j*.004;
        const offset=(elev-wisps[j]+grain)/thickness;
        if(Math.abs(offset)>1.65)continue;
        const form=(1-ease(Math.abs(offset)/1.65))*coverage[j];
        cloud=Math.max(cloud,form*(.32+j*.03));
        if(offset<-.22)underside=Math.max(underside,form*.28);
      }
      const colour=channel=>{
        const sky=mix(base[channel],profile.sun[channel],glow);
        const lit=mix(sky,profile.cloud[channel]+gold*14-underside*(channel===2?24:52),cloud);
        return mix(lit,profile.sun[channel]+13,disc)+jitter;
      };
      pixels[i]=packed(colour(0),colour(1),colour(2));
    }
  }
  c.putImageData(image,0,0);
  const result={horizon,sky:{zero:ZERO,low:pixels},skyColours:[hex(profile.top),hex(profile.haze)],
    skyTop:packed(...profile.top),skyBottom:packed(...profile.haze),sunAzimuth:profile.azimuth};
  cache.set(mode,result);return result;
}
