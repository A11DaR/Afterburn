import {levelAirfield} from './intercept.js?v=altitude-48';
import {SteepTerrain} from './steep-terrain.js?v=altitude-48';
import {angleDiff,clamp,TAU} from './geometry.js?v=camera-4';
import {surfacePaint,weatherField,WEATHER_SHIFT,WEATHER_MASK,windX,windZ} from './coastal-art.js?v=tomcat-39';
import {GRAPHICS_LEVELS} from './render-budget.js?v=altitude-48';
import {gameAsset} from './game-assets.js?v=smooth-14';

const MAP=1024, MASK=MAP-1;
const packed=(r,g,b)=>(255<<24)|(b<<16)|(g<<8)|r;
const shadowStride=32*96;
const occlusionRanges=[35,65,100,150,220,315,440,620,840,1120,1480];
const MAX_VOXEL_BANK=.36;

function rollExtent(axis,across){
  const angle=Math.min(MAX_VOXEL_BANK,Math.atan2(across,axis));
  return axis*Math.cos(angle)+across*Math.sin(angle);
}

function shadowPalette(fog){
  const table=new Uint32Array(shadowStride*7);
  table.set(fog.subarray(0,shadowStride));
  for(let shade=1;shade<=6;shade++)for(let level=0;level<32;level++){
    const amount=shade/6*(1-level/34);
    for(let colour=0;colour<96;colour++){
      const id=level*96+colour,p=fog[id];
      table[shade*shadowStride+id]=packed(
        Math.round((p&255)*(1-.28*amount)+5*amount),
        Math.round(((p>>>8)&255)*(1-.21*amount)+6*amount),
        Math.round(((p>>>16)&255)*(1-.13*amount)+8*amount));
    }
  }
  return table;
}
async function loadImage(path) {
  const img=new Image();img.src=gameAsset('art/'+path);
  await img.decode();return img;
}
export async function loadArt() {
  const [heightData,horizon,jets,coast,palette]=await Promise.all([
    loadImage('terrain.png'),loadImage('horizon.png'),loadImage('bandits.png'),loadImage('coast.png'),
    fetch(gameAsset('art/palette.json')).then(r=>{if(!r.ok)throw new Error('palette');return r.json();})
  ]);
  const raw=document.createElement('canvas');raw.width=MAP;raw.height=MAP;
  const ctx=raw.getContext('2d',{willReadFrequently:true});ctx.drawImage(heightData,0,0);
  const pixels=ctx.getImageData(0,0,MAP,MAP).data;
  const heights=new Uint8Array(MAP*MAP), terrain=new Uint8Array(MAP*MAP), ripple=new Uint8Array(MAP*MAP);
  for(let i=0,p=0;i<heights.length;i++,p+=4){heights[i]=pixels[p];terrain[i]=pixels[p+1];ripple[i]=pixels[p+2];}
  levelAirfield(heights);
  for(let i=0;i<16;i++) {
    const k=i/15;palette.push([144+Math.round(k*90),137+Math.round(k*43),141+Math.round(k*3)]);
  }
  const fog=new Uint32Array(32*96);
  for(let level=0;level<32;level++){
    const t=level/31*.93;
    palette.forEach(([r,g,b],id)=>fog[level*96+id]=packed(
      Math.round(r*(1-t)+181*t),Math.round(g*(1-t)+143*t),Math.round(b*(1-t)+151*t)));
  }
  return {heights,terrain,ripple,fog,horizon,jets,coast};
}

export class Scenery {
  constructor(art,shared=null) {
    this.art=this.skyArt=art;
    this.land=document.createElement('canvas');
    this.ctx=this.land.getContext('2d',{willReadFrequently:true});
    this.world=document.createElement('canvas');
    this.wc=this.world.getContext('2d',{alpha:false});
    this.paintMap=shared?.paintMap??surfacePaint(art.terrain,art.ripple,art.heights);
    this.bounds=shared?.bounds;
    this.weather=shared?.weather??weatherField();this.shadedFog=shadowPalette(art.fog);
    this.lastPaint=-Infinity;this.steep=new SteepTerrain(this);
    this.samples=[];
    for(let z=1.8;z<1480;z+=.80+z*.0158) this.samples.push({z,fog:Math.round((1-Math.exp(-z*.00155))*31)});
  }
  useSky(art){
    if(this.skyArt===art)return;
    this.skyArt=art;this.steep.useSky(art);this.lastPaint=-Infinity;
  }
  heightAt(x,z){
    const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,h=this.art.heights;
    const col=ix&MASK,next=(ix+1)&MASK,row=(iz&MASK)<<10,forward=((iz+1)&MASK)<<10;
    const a=h[row+col]+(h[row+next]-h[row+col])*fx;
    const b=h[forward+col]+(h[forward+next]-h[forward+col])*fx;
    return a+(b-a)*fz;
  }
  resize(view,profile=GRAPHICS_LEVELS[0]) {
    if(view===this.view&&profile===this.profile)return;
    this.view=view;this.profile=profile;
    const scale=this.art.night?profile.nightTerrain:profile.terrain;
    this.scale=scale;
    const v=this.renderView={w:Math.round(view.w*scale),h:Math.round(view.h*scale),
      cx:view.cx*scale,cy:view.cy*scale,f:view.f*scale};
    const x=Math.max(v.cx,v.w-v.cx),top=v.cy,bottom=v.h-top;
    this.padX=Math.ceil(rollExtent(x,Math.max(top,bottom))-Math.min(v.cx,v.w-v.cx))+4;
    this.padY=Math.ceil(Math.max(rollExtent(top,x)-top,rollExtent(bottom,x)-bottom))+4;
    const w=v.w+this.padX*2,h=v.h+this.padY*2;
    this.world.width=this.land.width=w;this.world.height=this.land.height=h;
    this.wc.imageSmoothingEnabled=true;
    this.data=this.ctx.createImageData(w,h);this.columns=new Int16Array(w);
    this.occluders=occlusionRanges.map(range=>({range,columns:new Int16Array(w)}));
    this.colors=new Uint32Array(this.data.data.buffer);this.lastPaint=-Infinity;this.steep.clock=-Infinity;
  }
  paint(cam,v,clock) {
    const w=this.world.width,h=this.world.height,cx=v.cx+this.padX,cy=v.cy+this.padY;
    const horizon=cy+v.f*Math.tan(cam.pitch),nightSky=this.skyArt.sky,c=this.wc;
    const exposure=nightSky?.exposure?.(cam.alt)??0;
    const sky=exposure===1?nightSky.upper:this.skyArt.horizon,panoScale=sky.width/TAU;
    const tilt=Math.tan(cam.pitch);
    const [zenith,low]=this.skyArt.skyColours??['#2d3850','#a48b95'];
    c.fillStyle=zenith;c.fillRect(0,0,w,h);
    c.fillStyle=low;c.fillRect(0,Math.round(horizon),w,h);
    // Perspective-correct panorama strips keep the sun and stars fixed to
    // their bearings when a roll switches over to the full ray renderer.
    const pScale=panoScale/v.f;
    const centre=sky.width/8+cam.yaw*panoScale;
    const drawSky=(layer,alpha)=>{
      c.globalAlpha=alpha;
      for(let x=0;x<w;x+=24){
        const end=Math.min(x+24,w),u=(x-cx)/v.f,q=(end-cx)/v.f;
        const a=centre+Math.atan(u)*panoScale,b=centre+Math.atan(q)*panoScale;
        const sx=(a%sky.width+sky.width)%sky.width,sw=b-a;
        const stretch=1/pScale;
        const top=horizon-(nightSky?.zero??471)*stretch;
        const y=Math.round(top),sh=Math.ceil(sky.height*stretch);
        if(sx+sw<=sky.width)c.drawImage(layer,sx,0,sw,sky.height,x,y,end-x,sh);
        else{
          const cut=Math.round(x+(end-x)*(sky.width-sx)/sw);
          if(cut>x)c.drawImage(layer,sx,0,sky.width-sx,sky.height,x,y,cut-x,sh);
          if(end>cut)c.drawImage(layer,0,0,sw+sx-sky.width,sky.height,cut,y,end-cut,sh);
        }
      }
    };
    drawSky(sky,1);
    if(exposure>0&&exposure<1){drawSky(nightSky.upper,exposure);c.globalAlpha=1;}
    if(cam.alt>160&&!this.art.night){
      c.fillStyle='rgba(55,77,115,'+Math.min(.115,(cam.alt-160)*.00025)+')';c.fillRect(0,0,w,h);
    }
    this.colors.fill(0);this.columns.fill(h);
    const {heights}=this.art,{fine,medium,far,micro}=this.paintMap;
    const fog=this.shadedFog,shadow=this.weather.shadow;
    const left=-cx/v.f, sn=Math.sin(cam.yaw),cs=Math.cos(cam.yaw);
    const xStart=sn+left*cs, zStart=cs-left*sn;
    const sunAngle=angleDiff(this.skyArt.sunAzimuth??(729-512)/panoScale,cam.yaw),sunVisible=!this.art.night&&Math.abs(sunAngle)<1.12;
    const sunX=cx+Math.tan(sunAngle)*v.f, rayWidth=v.f*.125;
    const driftX=clock*windX,driftZ=clock*windZ;
    const aerial=Math.floor(clamp((cam.alt-110)/200,0,3));
    const columns=this.columns,colors=this.colors;
    let occluder=0;
    for(const layer of this.samples) {
      const d=layer.z, projected=v.f/d, dx=d*cs/v.f,dz=-d*sn/v.f;
      if(occluder<this.occluders.length&&d>=this.occluders[occluder].range)this.occluders[occluder++].columns.set(columns);
      const shift=d>v.f*1.44?2:d>v.f*.60?1:0,map=shift===2?far:shift===1?medium:fine;
      const rowShift=10-shift,levelFog=Math.min(31,layer.fog+aerial)*96,close=d<v.f*.18;
      let wx=cam.x+d*xStart, wz=cam.z+d*zStart;
      for(let x=0;x<w;x++,wx+=dx,wz+=dz) {
        const old=columns[x];
        if(old===0)continue;
        const ix=Math.floor(wx),iz=Math.floor(wz),row=(iz&MASK)<<10,col=ix&MASK;
        const index=row+col,base=heights[index];
        let level=base;
        if(base>0 && d<640){
          const fx=wx-ix,fz=wz-iz,right=(ix+1)&MASK,forward=((iz+1)&MASK)<<10;
          const top=base+(heights[row+right]-base)*fx;
          const lower=heights[forward+col]+(heights[forward+right]-heights[forward+col])*fx;
          level=top+(lower-top)*fz;
        }
        const offset=(cam.alt-level)*projected;
        let y=(horizon+offset*(1+tilt*tilt)/Math.max(.12,1-offset*tilt/v.f))|0;
        if(y>=old)continue;
        if(y<0)y=0;
        let colour=map[(((iz&MASK)>>shift)<<rowShift)+(col>>shift)];
        if(close){
          const grit=micro[((Math.floor(wz*3)&255)<<8)+(Math.floor(wx*3)&255)];
          if(grit)colour=(colour&240)+Math.max(0,Math.min(15,(colour&15)+grit));
        }
        if(colour>=73&&colour<79&&sunVisible) {
          const distance=Math.abs(x-sunX);
          if(distance<rayWidth && colour-64>8+distance/rayWidth*5.5)
            colour=80+Math.min(15,Math.max(0,colour-64));
        }
        const weatherX=(Math.floor(wx-driftX)>>WEATHER_SHIFT)&WEATHER_MASK;
        const weatherZ=(Math.floor(wz-driftZ)>>WEATHER_SHIFT)&WEATHER_MASK;
        const pixelColour=fog[shadow[(weatherZ<<8)+weatherX]*shadowStride+levelFog+colour];
        for(let pix=y*w+x,end=old*w+x;pix<end;pix+=w)colors[pix]=pixelColour;
        columns[x]=y;
      }
    }
    while(occluder<this.occluders.length)this.occluders[occluder++].columns.set(columns);
    this.ctx.putImageData(this.data,0,0);
    c.drawImage(this.land,0,0);
    if(this.cloudLayer)this.cloudLayer(c,{...cam,bank:0},{...v,w,h,cx,cy,occluders:this.occluders},clock);
  }
  draw(c,cam,v,clock,extendedHorizon=false) {
    const distant=extendedHorizon?clamp((cam.alt-370)/440,0,1):0;
    const roll=clamp((Math.abs(cam.bank)-.20)/(MAX_VOXEL_BANK-.20),0,1);
    const blend=Math.max(distant,roll,clamp((Math.abs(cam.pitch)-.27)/.18,0,1));
    if(blend>=1){
      this.steep.draw(c,cam,v,clock,distant>0);
      return;
    }
    const repainted=clock-this.lastPaint>=1/this.profile.refresh||clock<this.lastPaint||Math.abs(angleDiff(cam.yaw,this.lastYaw??cam.yaw))>.22;
    if(repainted){
      this.paint(cam,this.renderView,clock);this.lastPaint=clock;this.lastYaw=cam.yaw;
    }
    c.save();c.imageSmoothingEnabled=true;c.translate(v.cx,v.cy);c.rotate(-cam.bank);
    c.scale(1/this.scale,1/this.scale);
    c.drawImage(this.world,Math.round(-this.renderView.cx-this.padX),Math.round(-this.renderView.cy-this.padY));c.restore();
    if(blend>0){
      c.save();c.globalAlpha=blend*blend*(3-2*blend);
      this.steep.draw(c,cam,v,clock,distant>0,!repainted);
      c.restore();
    }
  }
}
