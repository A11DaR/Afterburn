import {clamp,project,cameraAxes} from './geometry.js?v=camera-4';
import {random32,windX,windZ} from './coastal-art.js?v=tomcat-39';

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const noise=random32(8149);
const values=Float32Array.from({length:65536},()=>noise());
// Periodic value noise. Use powers of two for the horizontal period so the
// distant sky and the square world maps have no seam at north.
export function field(x,y,mask=255){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  const l=i&mask,r=(i+1)&mask,a=(j&255)<<8,b=((j+1)&255)<<8;
  return lerp(lerp(values[a+l],values[a+r],u),lerp(values[b+l],values[b+r],u),v);
}

export function skyVeil(x,y,seed){
  const u=x/128+seed,v=y/27+seed;
  const curl=field(u,v,15);
  const a=field(2*u+curl*.67,2*v,31),b=field(4*u,4*v+curl,63);
  const vapour=curl*.54+a*.29+b*.17;
  return smooth((vapour-.46)*3.3);
}

// The local height map does not reach the horizon above the weather.
// Bake a distant relief and broken cloud deck once. Sample it in world
// coordinates in both daytime and night flight, including inverted views.
let wide;
export function continentalMap(){
  if(wide)return wide;
  const size=512,n=size*size;
  const relief=new Float32Array(n),land=new Uint8Array(n),cloud=new Uint8Array(n);
  for(let z=0,k=0;z<size;z++)for(let x=0;x<size;x++,k++){
    const u=x/64,v=z/64;
    const far=field(u,v,7),mid=field(u*2,v*2,15);
    const h=.48*far+.24*mid+.15*field(u*4+mid,v*4,31)+.08*field(u*8,v*8,63)+.05*field(u*16,v*16,127);
    relief[k]=h;
    const cover=.46*field(u+5,v+11,7)+.30*field(u*3+far,v*3+26,31)+
      .17*field(u*8,v*8+9,63)+.07*field(u*16,v*16+2,127);
    cloud[k]=Math.round(smooth((cover-.545)*6.8)*255);
  }
  for(let z=0,k=0;z<size;z++)for(let x=0;x<size;x++,k++){
    const h=relief[k],slope=h-relief[(z<<9)+((x-1)&511)]+h-relief[(k-512)&(n-1)];
    const light=clamp(Math.round(7+265*slope),1,15);
    land[k]=h<.502?64+clamp(Math.round(3+46*(h-.32)),2,14):h<.514?13:h<.59?16+light:32+light;
  }
  return wide={land,cloud};
}

export function cloudMist(cam,banks,clock){
  if(cam.alt<100||cam.alt>300)return 0;
  const u=(cam.x-clock*windX)/8,v=(cam.z-clock*windZ)/8;
  const x=Math.floor(u),z=Math.floor(v),fx=u-x,fz=v-z;
  const coverage=(x,z)=>{
    const i=((z&255)<<8)+(x&255);
    return smooth(Math.min(banks.ceiling[i]-cam.alt,cam.alt-banks.base[i])/13);
  };
  return lerp(lerp(coverage(x,z),coverage(x+1,z),fx),lerp(coverage(x,z+1),coverage(x+1,z+1),fx),fz);
}

export function sceneSun(sky,night){
  const az=night?.43:sky.sunAzimuth,el=night?.144:sky.sunElevation;
  const cos=Math.cos(el);
  return {x:Math.sin(az)*cos,y:Math.sin(el),z:Math.cos(az)*cos};
}

export function drawAtmosphere(c,v,cam,game,scene,clock,night,compact){
  const strength=cloudMist(cam,scene.weather,clock);
  const weather=game.weather?.intensity??0;
  const sun=sceneSun(scene.skyArt,night);
  const light=project({x:cam.x+sun.x*2300,z:cam.z+sun.z*2300,alt:cam.alt+sun.y*2300},cam,v);
  if(light.depth>0&&light.x>-v.h*.48&&light.x<v.w+v.h*.48&&light.y>-v.h*.5&&light.y<v.h*1.35){
    let visible=1;
    if(cam.alt<scene.bounds.ceiling){
      for(let d=6;d<1200;d=d*1.14+2){
        const above=cam.alt+sun.y*d;
        if(above>scene.bounds.ceiling)break;
        visible=Math.min(visible,smooth((above-scene.heightAt(cam.x+d*sun.x,cam.z+d*sun.z)+d*.014)/Math.max(.1,d*.032)));
        if(visible===0)break;
      }
    }
    if(visible>0){
      const radius=v.h*(night?.31:.53),x=light.x,y=light.y;
      c.save();c.globalAlpha*=visible*(1-.91*weather)*(1-strength*.9);
      const halo=c.createRadialGradient(x,y,0,x,y,radius);
      halo.addColorStop(0,night?'#b8ddff58':'#fff4ba98');
      halo.addColorStop(.105,night?'#7db7ff1a':'#ffd7944c');
      halo.addColorStop(.37,night?'#596dcb0b':'#ffaf6718');
      halo.addColorStop(1,night?'#596dcb00':'#ff955100');
      c.fillStyle=halo;c.fillRect(x-radius,y-radius,radius*2,radius*2);
      if(!night&&!compact){
        const streak=c.createLinearGradient(x-radius*.59,0,x+radius*.59,0);
        streak.addColorStop(0,'#ffefbe00');streak.addColorStop(.5,'#ffefbe77');streak.addColorStop(1,'#ffefbe00');
        c.fillStyle=streak;c.fillRect(x-radius*.59,y-1,radius*1.18,2);
      }
      c.restore();
    }
  }
  // Condensation is sampled in the same moving cloud volume as the shadow map.
  if(strength>.003){
    c.save();c.globalAlpha*=strength*(.48+.06*Math.cos(clock*2.3));
    c.fillStyle=night?'#7b90b2':weather>.45?'#a6b2bd':'#f6f1e8';c.fillRect(0,0,v.w,v.h);c.restore();
  }
}

// Project the light on the water with the actual camera. The moving glitter
// fades into the haze and is clipped by land so the reflection stays on water.
export function seaHighlights(c,v,cam,scene,clock,night,compact){
  if(cam.alt>270||cam.alt<0)return;
  const sun=sceneSun(scene.skyArt,night),axes=cameraAxes(cam),sn=sun.x,cs=sun.z;
  if(sn*axes.forward.x+cs*axes.forward.z<.15)return;
  const count=compact?68:165,range=clamp(cam.alt*9,135,930);
  c.save();
  const alpha=c.globalAlpha*(night?.38:.74)*(1-smooth((cam.alt-110)/160));
  const centreX=cam.x*cs-cam.z*sn;
  const along=cam.x*sn+cam.z*cs;
  const period=1024;
  for(let i=0;i<count;i++){
    const id=i*7,d=(values[id]*period-along%period+period)%period;
    if(d<14||d>range)continue;
    const width=d*.42;
    const lateral=((values[id+1]*width-centreX%width+width)%width)-width*.5;
    const x=(along+d)*sn+(centreX+lateral)*cs,z=(along+d)*cs-(centreX+lateral)*sn;
    if(scene.heightAt(x,z)>.025)continue;
    const beam=1-Math.abs(lateral)/(.21*d);
    const pulse=Math.sin(clock*(2+values[id+2]*2.1)+i*16.5);
    if(pulse<-.57)continue;
    const p=project({x,z,alt:.28},cam,v);
    if(p.depth<1||p.x<0||p.y<0||p.x>v.w||p.y>v.h)continue;
    if(scene.bounds.ceiling>0){
      let hidden=false;
      for(let j=1;j<12;j++)if(scene.heightAt(lerp(cam.x,x,j/12),lerp(cam.z,z,j/12))>cam.alt*(1-j/12)){hidden=true;break;}
      if(hidden)continue;
    }
    c.globalAlpha=alpha*beam*(.49+.43*pulse)*smooth((range-d)/60);
    c.fillStyle=night?'#b5dbff':i%3?'#ffeabc':'#fff8db';
    const len=clamp((1+values[id+3]*3)*v.f/p.depth,1,26);
    c.save();c.translate(p.x,p.y);c.rotate(-cam.bank);c.fillRect(-len*.5,0,len,clamp(len*.114,.78,2.5));c.restore();
  }
  c.restore();
}
