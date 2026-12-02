import {cameraAxes,clamp} from './geometry.js?v=camera-4';

const TAU=Math.PI*2;
const random=(i,seed=0)=>{
  const value=Math.sin(i*127.1+seed*311.7)*43758.5453;
  return value-Math.floor(value);
};
const packed=(r,g,b)=>(255<<24)|(b<<16)|(g<<8)|r;

export function nightLandscape(art){
  const {width,height}=art.horizon;
  const horizon=document.createElement('canvas');horizon.width=width;horizon.height=height;
  const c=horizon.getContext('2d'),sky=c.createLinearGradient(0,0,0,height);
  sky.addColorStop(0,'#071020');sky.addColorStop(.47,'#15233c');
  sky.addColorStop(.78,'#36324d');sky.addColorStop(1,'#181c34');
  c.fillStyle=sky;c.fillRect(0,0,width,height);
  for(let i=0;i<620;i++){
    const x=Math.floor(random(i,4)*width),y=Math.floor(random(i,9)**1.36*height*.66);
    const bright=random(i,16)>.92,alpha=.13+random(i,10)*.64;
    c.fillStyle='rgba(214,229,255,'+alpha+')';c.fillRect(x,y,bright?2:1,1);
    if(bright)c.fillRect(x+1,y+1,1,1);
  }
  const mx=Math.round(width*.176),my=Math.round(height*.55),radius=height*.040;
  const glow=c.createRadialGradient(mx,my,0,mx,my,radius*4.9);
  glow.addColorStop(0,'#a2bcfa55');glow.addColorStop(1,'#6873c900');
  c.fillStyle=glow;c.fillRect(mx-radius*5,my-radius*5,radius*10,radius*10);
  c.fillStyle='#c2d6f6';c.beginPath();c.arc(mx,my,radius,0,TAU);c.fill();
  c.save();c.clip();
  for(let i=0;i<30;i++){
    c.fillStyle=i%2?'#9aafd45c':'#e4e7ed64';
    c.fillRect(Math.floor(mx+(random(i,25)-.5)*radius*2),Math.floor(my+(random(i,39)-.5)*radius*2),2+random(i,33)*9,2+random(i,78)*4);
  }
  c.restore();
  const fog=art.fog.map((p,i)=>{
    const r=p&255,g=(p>>>8)&255,b=(p>>>16)&255,water=i%96>=64;
    return packed(Math.round(r*.20+5),Math.round(g*(water?.27:.22)+7),Math.round(b*.39+(water?17:23)));
  });
  return {...art,fog,horizon,skyColours:['#071020','#302e49'],night:true};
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
  for(const light of lights){
    const wx=near(light.x,cam.x),wz=near(light.z,cam.z),dx=wx-cam.x,dy=light.alt-cam.alt,dz=wz-cam.z;
    const distance2=dx*dx+dy*dy+dz*dz;
    if(distance2>640*640)continue;
    const depth=dx*forward.x+dy*forward.y+dz*forward.z;
    if(depth<.05)continue;
    const scale=v.f/depth,x=v.cx+(dx*right.x+dy*right.y+dz*right.z)*scale;
    const y=v.cy-(dx*up.x+dy*up.y+dz*up.z)*scale;
    if(x<0||x>v.w||y<0||y>v.h||game.terrainBetween(cam,{x:wx,z:wz,alt:light.alt}))continue;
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

// Layered, transparent exhaust with a narrow hot core and a feathered blue-violet edge.
export function drawNightExhaust(c,at,nozzles,{span,time=0,reduced,powered,boost,throttle=400},reheat){
  if(!powered||span<12)return;
  const power=clamp((throttle-210)/546,0,1),phase=reduced?.5:Math.sin(time*17)*.5+.5;
  for(const [x,y,z,radius] of nozzles){
    const start=at(x,y,z),heat=boost&&reheat;
    const tip=at(x,y+.009,z-(heat?.52+.25*power+.092*phase:.19+.11*power));
    const dx=tip.x-start.x,dy=tip.y-start.y,length=Math.hypot(dx,dy);
    const width=Math.max(.65,radius*span*.42);
    if(length<1.5)continue;
    c.save();c.translate(start.x,start.y);c.rotate(Math.atan2(dy,dx));
    const gradient=c.createLinearGradient(0,0,length,0);
    gradient.addColorStop(0,heat?'#ffd49cbd':'#a9bec432');
    gradient.addColorStop(.22,heat?'#8eafffc6':'#8aabcc23');
    gradient.addColorStop(.64,heat?'#9d87f87a':'#7b9cbb11');
    gradient.addColorStop(1,'#7b7cbc00');
    c.fillStyle=gradient;c.beginPath();c.moveTo(-.4,-width);
    c.bezierCurveTo(length*.28,-width*.99,length*.77,-width*.42,length,0);
    c.bezierCurveTo(length*.77,width*.42,length*.30,width*.94,-.4,width);c.closePath();c.fill();
    if(heat){
      const core=c.createLinearGradient(0,0,length*.82,0);
      core.addColorStop(0,'#fff4ddde');core.addColorStop(.31,'#ffc9a3e4');
      core.addColorStop(.56,'#b9c5f8a5');core.addColorStop(1,'#9c9bf800');
      c.fillStyle=core;c.beginPath();c.moveTo(0,-width*.49);
      for(let j=1;j<=3;j++){
        const t=j/4,r=width*(.48-t*.34),shift=length*(t*.80+(phase-.5)*.045);
        c.lineTo(shift-length*.07,-r*.55);c.lineTo(shift,-r);
      }
      c.lineTo(length*.84,0);
      for(let j=3;j>0;j--){
        const t=j/4,r=width*(.48-t*.34),shift=length*(t*.80+(phase-.5)*.045);
        c.lineTo(shift,r);c.lineTo(shift-length*.07,r*.55);
      }
      c.lineTo(0,width*.49);c.closePath();c.fill();
      glow(c,0,0,width*2.9,'240,168,106',.39);
    }
    c.restore();
  }
}

export function drawNightNavigation(c,at,tip,{span,time=0,reduced,wingLoss,powered}){
  if(span<10||!powered)return;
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
