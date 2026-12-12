import {cameraAxes,clamp} from './geometry.js?v=camera-4';
import {makeNightSky} from './night-sky.js?v=tomcat-39';
import {nearbyBlastZones,sweptBlastGround} from './range-bombs.js?v=free-bombs-34';

const random=(i,seed=0)=>{
  const value=Math.sin(i*127.1+seed*311.7)*43758.5453;
  return value-Math.floor(value);
};
const packed=(r,g,b)=>(255<<24)|(b<<16)|(g<<8)|r;

export function nightLandscape(art){
  const fog=art.fog.map((p,i)=>{
    const r=p&255,g=(p>>>8)&255,b=(p>>>16)&255,water=i%96>=64;
    return packed(Math.round(r*.20+5),Math.round(g*(water?.27:.22)+7),Math.round(b*.39+(water?17:23)));
  });
  return {...art,...makeNightSky(),fog,night:true};
}

export function nightGroundLights(floorAt){
  const lights=[];
  // Mark the existing airfield boundaries and a few small shoreline settlements.
  for(const side of [-1,1])for(let i=0;i<24;i++){
    const x=790+side*13.5,z=54+i*21;
    lights.push({x,z,alt:floorAt(x,z)+1,colour:i<2?'#7ae4c5':'#d9e9fa'});
  }
  for(let i=0;i<120;i++){
    const x=165+random(i,22)*715,z=random(i,31)*1024,alt=floorAt(x,z);
    if(alt<2||alt>38||Math.abs(floorAt(x+4,z+4)-alt)>3)continue;
    const colour=i%5?'#e6ae79':'#b6dbfc';
    lights.push({x,z,alt:alt+.65,colour});
  }
  return lights;
}

export function drawNightGroundLights(c,cam,v,game,lights){
  const near=(n,origin)=>n+Math.round((origin-n)/1024)*1024;
  const {forward,right,up}=cameraAxes(cam),opacity=c.globalAlpha;
  const zones=nearbyBlastZones(game.bombBay,cam.x,cam.z);
  for(const light of lights){
    const wx=near(light.x,cam.x),wz=near(light.z,cam.z),dx=wx-cam.x,dy=light.alt-cam.alt,dz=wz-cam.z;
    const distance2=dx*dx+dy*dy+dz*dz;
    if(distance2>640*640)continue;
    const depth=dx*forward.x+dy*forward.y+dz*forward.z;
    if(depth<.05)continue;
    const scale=v.f/depth,x=v.cx+(dx*right.x+dy*right.y+dz*right.z)*scale;
    const y=v.cy-(dx*up.x+dy*up.y+dz*up.z)*scale;
    if(x<0||x>v.w||y<0||y>v.h)continue;
    if(zones.some(zone=>sweptBlastGround(zone,wx,wz))||game.terrainBetween(cam,{x:wx,z:wz,alt:light.alt}))continue;
    const distance=Math.sqrt(distance2),size=Math.ceil(clamp(270/distance,1,3));
    c.globalAlpha=opacity*clamp((660-distance)/395,.18,.91);
    c.fillStyle=light.colour;c.fillRect(Math.round(x),Math.round(y),size,1);
    c.globalAlpha*=.28;c.fillRect(Math.round(x-1),Math.round(y-1),size+2,3);
  }
  c.globalAlpha=opacity;
}

function glow(c,x,y,r,rgb,alpha){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,'rgba('+rgb+','+alpha+')');light.addColorStop(.34,'rgba('+rgb+','+alpha*.43+')');
  light.addColorStop(1,'rgba('+rgb+',0)');
  c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
}

const plumeCache=new Map();
const plumeColours={
  blue:{halo:'82,133,255',edge:'#5356ef',body:'#4e9fff',core:'#b9e7ff',spark:'#ddf6ff'},
  orange:{halo:'255,113,54',edge:'#cb4c90',body:'#ff8546',core:'#ffd893',spark:'#fff0c4'},
  dry:{halo:'183,117,64',edge:'#91abbd',body:'#b9cfe4',core:'#ffc589',spark:'#ffe0ae'}
};

function exhaustTextures(tone){
  if(plumeCache.has(tone))return plumeCache.get(tone);
  const {halo,edge,body,core,spark}=plumeColours[tone];
  const canvas=document.createElement('canvas');canvas.width=160;canvas.height=60;
  const c=canvas.getContext('2d');
  glow(c,15,30,23,halo,tone==='dry'?.38:.80);
  for(const [width,stops] of [
    [20,['#ffffff00',edge+'76',body+'44',edge+'00']],
    [10,[core+'c9',body+'df',body+'91',edge+'00']],
    [5,[spark+'f5',core+'d5',core+'77',body+'00']]
  ]){
    const gradient=c.createLinearGradient(15,30,159,30);
    for(const [i,t] of [0,.25,.59,1].entries())gradient.addColorStop(t,stops[i]);
    c.fillStyle=gradient;c.beginPath();c.moveTo(9,30-width*.62);
    c.bezierCurveTo(55,30-width,110,30-width*.35,159,30);
    c.bezierCurveTo(110,30+width*.35,55,30+width,9,30+width*.62);
    c.closePath();c.fill();
  }
  // The shock diamonds sit inside the main cone rather than at its edge.
  c.fillStyle=spark;
  for(let i=0;i<(tone==='dry'?0:4);i++){
    const x=32+i*24,width=10-i*1.5,height=4.4-i*.78;
    c.globalAlpha=.73-i*.145;
    c.beginPath();c.moveTo(x-width,30);c.lineTo(x,30-height);c.lineTo(x+width,30);
    c.lineTo(x,30+height);c.closePath();c.fill();
  }
  const nozzle=document.createElement('canvas');nozzle.width=nozzle.height=64;
  const nc=nozzle.getContext('2d'),heat=nc.createRadialGradient(32,32,0,32,32,32);
  heat.addColorStop(0,spark+'ff');
  heat.addColorStop(.25,core+'f5');
  heat.addColorStop(.46,body+'ed');
  heat.addColorStop(.67,edge+'8c');
  heat.addColorStop(1,edge+'00');
  nc.fillStyle=heat;nc.fillRect(0,0,64,64);
  const textures={plume:canvas,nozzle};
  plumeCache.set(tone,textures);return textures;
}

export function drawEngineExhaust(c,at,nozzles,{span,time=0,reduced,powered,boost,throttle=400,burner=boost?1:0},tone,towardTail=0){
  if(!powered||span<12)return;
  const power=clamp((throttle-210)/546,0,1),phase=reduced?.5:.5+.31*Math.sin(time*18)+.19*Math.sin(time*31);
  const amount=tone?clamp(burner,0,1):0;
  const hot=amount>.02,texture=exhaustTextures(hot?tone:'dry');
  const nozzleLight=clamp((towardTail-.18)/.58,0,1);
  const trail=.23+.23*power+.04*phase+amount*(.69+.27*power+.09*phase);
  for(const [x,y,z,radius,aspect=1] of nozzles){
    const start=at(x,y,z);
    const tip=at(x,y+.009,z-trail);
    const dx=tip.x-start.x,dy=tip.y-start.y,length=Math.hypot(dx,dy);
    const width=Math.max(.65,radius*span*.42);
    if(length>=1.5){
      c.save();c.translate(start.x,start.y);c.rotate(Math.atan2(dy,dx));
      c.globalAlpha*=hot?.27+.73*amount:.51+.29*power;
      const u=length/144,w=width*(.68+.20*power+amount*(.44+.07*phase))/10;
      c.drawImage(texture.plume,-15*u,-30*w,160*u,60*w);
      c.restore();
    }
    if(nozzleLight){
      const radius=width*(.94+.23*power+.06*phase+.61*amount);
      c.save();c.globalAlpha*=nozzleLight*Math.min(1,.49+.34*power+.42*amount);
      if(aspect===1)c.drawImage(texture.nozzle,start.x-radius,start.y-radius,radius*2,radius*2);
      else{
        // The Raptor's rectangular exhaust stays parallel to the wings in a roll.
        const edge=at(x+.1,y,z),height=radius*aspect;
        c.translate(start.x,start.y);c.rotate(Math.atan2(edge.y-start.y,edge.x-start.x));
        c.drawImage(texture.nozzle,-radius,-height,radius*2,height*2);
      }
      c.restore();
    }
  }
}

export function drawNightNavigation(c,at,tip,{span,time=0,reduced,wingLoss,powered,night=true}){
  if(span<10||!powered)return;
  c.save();if(!night)c.globalAlpha*=.55;
  const [x,y,z]=tip,r=clamp(span*.045,2.2,7.4),phase=time%1.65;
  const strobe=reduced?.24:phase<.08||phase>.24&&phase<.30?1:0;
  for(const [side,rgb,core] of [[-1,'249,76,101','#ffc0c6'],[1,'88,238,160','#bcffe3']]){
    if(wingLoss?.side===side)continue;
    const pos=at(x*side,y,z);
    glow(c,pos.x,pos.y,r,rgb,.87);c.fillStyle=core;c.fillRect(Math.round(pos.x),Math.round(pos.y),1.45,1.45);
    if(strobe){
      const flash=at(x*side*.94,y+.014,z-.13);
      glow(c,flash.x,flash.y,r*(1+strobe*.82),'224,236,255',strobe*.79);
      c.fillStyle='#e1f0ffa0';c.fillRect(Math.round(flash.x),Math.round(flash.y),strobe*1.55,strobe*1.55);
    }
  }
  const light=at(0,.20,-.8),beacon=reduced?.35:Math.max(0,1-Math.abs((time+.52)%2.1-.11)*8);
  if(beacon)glow(c,light.x,light.y,r*1.1,'255,91,84',beacon*.64);
  c.restore();
}

const cockpitLights=new WeakMap();
export function drawNightCockpitLight(c,v,depth){
  let overlay=cockpitLights.get(c.canvas);
  if(!overlay||overlay.view!==v||overlay.depth!==depth){
    const area=Math.min(v.h,Math.ceil(depth*1.4+v.w*.33)),size=Math.min(v.w,256),scale=size/v.w;
    const canvas=overlay?.canvas??document.createElement('canvas');canvas.width=size;canvas.height=Math.ceil(area*scale);
    const light=canvas.getContext('2d');light.scale(scale,scale);
    const y=area-depth*.48;
    glow(light,v.w*.25,y,v.w*.31,'73,207,142',.25);
    glow(light,v.w*.75,y,v.w*.31,'89,220,157',.21);
    const rim=light.createLinearGradient(0,area-depth*1.4,0,area);
    rim.addColorStop(0,'#143a3000');rim.addColorStop(1,'#071f1470');
    light.fillStyle=rim;light.fillRect(0,area-depth*1.4,v.w,depth*1.4);
    overlay={canvas,view:v,depth,area};cockpitLights.set(c.canvas,overlay);
  }
  c.drawImage(overlay.canvas,0,v.h-overlay.area,v.w,overlay.area);
}
