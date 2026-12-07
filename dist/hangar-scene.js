import {drawInterceptContact} from './intercept-art.js?v=tomcat-delta-42';
import {clamp} from './geometry.js?v=camera-4';
import {TOMCAT_MAX_SWEEP} from './patrol-airframes.js?v=tomcat-sweep-41';

const scenes={
  intercept:{sky:['#19283d','#6f596a','#eda372','#edbf90'],sun:[.82,.40,.047,'#ffe0a7'],horizon:.59,
    land:['#676171','#535369','#303449','#262d3c'],cloud:['#f3b893','#8d6a7c'],seed:41},
  dogfight:{sky:['#253452','#746986','#c3a1ac','#ffc2a0'],sun:[.81,.38,.062,'#ffcfaf'],horizon:.72,
    land:['#857a91','#696784','#485673','#384664'],cloud:['#f9d6c6','#605d86'],seed:56},
  patrol:{sky:['#172b49','#375d80','#d28672','#f1bc86'],sun:[.80,.42,.042,'#ffe2a2'],horizon:.58,
    land:['#8c879e','#656b84','#435973','#263c56'],cloud:['#ffcfad','#776a8c'],seed:24},
  desert:{sky:['#3e343d','#a66357','#e5a06c','#ffc082'],sun:[.80,.35,.049,'#ffe0a1'],horizon:.61,
    land:['#a97161','#8e594c','#673f39','#432c32'],cloud:['#ffe1ac','#89555a'],seed:68},
  night:{sky:['#080f24','#172343','#4a4168','#715377'],sun:[.79,.33,.045,'#cfe1fd'],horizon:.62,
    land:['#474663','#373750','#242944','#111d35'],cloud:['#777797','#2e365b'],seed:94}
};

const random=(i,seed)=>{
  const n=Math.sin(i*27.433+seed*51.257)*43758.5453;
  return n-Math.floor(n);
};
const block=(c,x,y,w,h)=>c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
function texture(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  return canvas;
}
function pixelDisc(c,x,y,r,colour){
  c.fillStyle=colour;
  for(let row=-Math.round(r);row<=Math.round(r);row++){
    const half=Math.round(Math.sqrt(Math.max(0,r*r-row*row)));
    block(c,x-half,y+row,half*2+1,1);
  }
}

function makeSky(w,h,scene,mode){
  const canvas=texture(w,h),c=canvas.getContext('2d');
  const horizon=h*scene.horizon,gradient=c.createLinearGradient(0,0,0,horizon);
  scene.sky.forEach((value,i)=>gradient.addColorStop(i/3,value));
  c.fillStyle=gradient;c.fillRect(0,0,w,h);
  for(let y=0;y<horizon;y+=2){
    const light=y/horizon,s=light*.038;
    c.fillStyle='rgba(234,211,210,'+(s*(y%4?.45:1))+')';c.fillRect(0,y,w,1);
  }
  const [u,v,ratio,colour]=scene.sun,x=w*u,y=h*v,r=h*ratio;
  const glow=c.createRadialGradient(x,y,r*.43,x,y,r*(mode==='night'?5.0:5.6));
  glow.addColorStop(0,colour+'66');glow.addColorStop(.34,colour+'32');glow.addColorStop(1,colour+'00');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  if(mode==='night'){
    for(let i=0;i<240;i++){
      const sy=random(i,scene.seed+9)*horizon,sx=random(i,scene.seed+3)*w;
      c.fillStyle='rgba(205,222,255,'+(.13+random(i,scene.seed)*.62*(1-sy/h)) +')';
      block(c,sx,sy,random(i,scene.seed+14)>.97?2:1,1);
    }
  }
  pixelDisc(c,x,y,r,colour);
  if(mode==='night'){
    c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();c.fillStyle='#94a8ce75';
    for(let i=0;i<16;i++)block(c,x+r*(random(i,68)-.5)*1.7,y+r*(random(i,61)-.5)*1.8,1+random(i,62)*r*.32,1+random(i,66)*r*.16);
    c.restore();
  }else{
    c.fillStyle=scene.sky[2]+'4d';
    for(let i=1;i<=5;i++)block(c,x-r,y+i*r*.16,r*2,1);
  }
  return canvas;
}

function ridge(u,i,mode,seed){
  const a=Math.sin(u*12.3+i*3.14),b=Math.sin(u*27.3+i*1.72),s=Math.sin(u*74.2+i*2.3),grain=random(Math.floor(u*201),seed+i);
  if(mode==='desert')return Math.round((.42+clamp(a+.4*b,-.45,.72)*.56+.04*s)*8)/8;
  if(mode==='patrol')return Math.max(.02,a*.36+.19*b+.067*s+.23);
  const edge=Math.abs(a*.50+b*.25+s*.12),sharp=mode==='night'||mode==='dogfight';
  return sharp?Math.pow(edge,.67)*.73+grain*.064:edge*.51+.04*s;
}

function makeRidges(w,h,scene,mode){
  const extra=Math.ceil(w*.18),base=scene.horizon*h;
  return scene.land.map((colour,i)=>{
    const layer=texture(w+extra*2,h),c=layer.getContext('2d');
    const spread=h*(mode==='desert'?.35:mode==='patrol'?.16:.31)*(.64+i*.14);
    const level=base+h*(i*.111+.031);
    const peaks=new Int16Array(layer.width);
    for(let x=0;x<layer.width;x++)peaks[x]=Math.round(level-spread*ridge(x/w,i,mode,scene.seed));
    for(let x=0;x<layer.width;x++){
      const y=peaks[x];
      c.fillStyle=colour;c.fillRect(x,y,1,h-y);
      if(y>=h)continue;
      const profile=peaks[Math.max(0,x-3)]-peaks[Math.min(layer.width-1,x+3)];
      c.fillStyle=profile>0?'#fbe1c524':'#05091420';
      const depth=3+Math.abs(profile)*2+random(x,scene.seed+i)*h*.084;
      c.fillRect(x,y,1,depth);
      if(i>0&&x%3===0){
        c.fillStyle=i%2?'#050b161f':'#ffcfab17';
        c.fillRect(x,y+depth,1,3+random(x,i)*h*.14);
      }
    }
    return {layer,extra};
  });
}

function paintClouds(c,w,h,scene,time){
  // Overlapping horizontal strata move at different rates above the ridge line.
  for(let i=0;i<24;i++){
    const distance=.24+random(i,scene.seed)*.76,span=w*(.095+random(i,scene.seed+13)*.24);
    const drift=time*(2+distance*6),x=(random(i,scene.seed+1)*(w*1.65)+drift)%(w*1.65)-w*.29;
    const y=h*(.105+random(i,scene.seed+2)*(scene.horizon-.12));
    const height=h*(.021+random(i,scene.seed+5)*.075)*distance;
    c.globalAlpha=.18+distance*.56;
    for(let row=0;row<=height;row+=2){
      const round=Math.sqrt(Math.max(0,1-(row/height*2-.91)**2));
      const shift=(random(row+i*10,scene.seed)-.5)*w*.035;
      c.fillStyle=row<height*.45?scene.cloud[0]:scene.cloud[1];
      block(c,x+(1-round)*span*.51+shift,y+row,round*span,2);
      if(row%4===0&&round>.5){
        c.fillStyle=row<height*.53?'#fbf0c63d':'#342e6742';
        block(c,x+span*.24+shift,y+row,span*.47*round,1);
      }
    }
  }
  c.globalAlpha=1;
}

function paintSurface(c,w,h,mode,scene,time){
  const horizon=h*(scene.horizon+.02);
  if(mode==='intercept'){
    c.fillStyle='#252833';c.beginPath();c.moveTo(w*.72,horizon);c.lineTo(w*.733,horizon);
    c.lineTo(w*.925,h);c.lineTo(w*.49,h);c.closePath();c.fill();
    for(let i=0;i<16;i++){
      const t=(i/16+time*.12)%1,k=t*t,y=horizon+(h-horizon)*k;
      c.fillStyle='#f4d6a8a1';block(c,w*(.726-.015*k),y,1+k*4,1+k*3);
      for(const side of [-1,1]){
        c.fillStyle=i%3?'#fdbb82':'#a5ddc8';block(c,w*(.727+side*(.009+.21*k)),y,k*2+1,k+1);
      }
    }
  }else if(mode==='patrol'||mode==='night'){
    const bottom=h*(mode==='night'?.81:.73),water=c.createLinearGradient(0,bottom,0,h);
    water.addColorStop(0,mode==='night'?'#22324c':'#667588');water.addColorStop(1,mode==='night'?'#101a32':'#152d47');
    c.fillStyle=water;c.fillRect(0,bottom,w,h-bottom);
    for(let i=0;i<160;i++){
      const d=random(i,42)**.91,y=bottom+(h-bottom)*d;
      const x=(random(i,21)*w+time*(1+d*4))%w;
      c.fillStyle=mode==='night'?(i%5?'#7793ac27':'#d8c8f863'):(i%4?'#c5e2d32d':'#ebb98966');
      block(c,x,y,1+d*random(i,38)*34,1);
    }
    const night=mode==='night';
    for(let i=0;i<58;i++){
      const z=(random(i,68)+time*(.035+.012*random(i,62)))%1;
      const x=w*(scene.sun[0]+(random(i,31)-.5)*(.035+.27*z));
      c.fillStyle=night?(i%3?'#9fbed632':'#b0b7d56b'):(i%3?'#fba58a66':'#ffe6af91');
      block(c,x,bottom+(h-bottom)*z,2+z*(1+random(i,13)*15),1+Math.floor(z*1.8));
    }
    if(mode==='patrol'){
      const x=w*.62,y=bottom+Math.round(h*.018),span=w*.122;
      c.fillStyle='#1a273b';block(c,x,y,span,4);block(c,x+span*.076,y+4,span*.80,3);
      c.fillStyle='#354358';block(c,x+span*.59,y-4,span*.17,4);
      c.fillStyle='#ffcf9a80';block(c,x+span*.04,y,span*.84,1);
      c.fillStyle='#adc0ba77';block(c,x+span*.07,y+9,span*.84,1);
    }
    if(mode==='night'){
      for(let i=0;i<43;i++){
        const x=w*(.46+random(i,48)*.52),y=bottom-h*.02-random(i,60)*h*.087;
        c.fillStyle=i%7?'#ffc28b90':'#8ff2d48f';block(c,x,y,i%9?1:2,1);
      }
    }
  }else if(mode==='desert'){
    for(let i=0;i<42;i++){
      const z=random(i,23),x=(random(i,52)*w+time*(5+z*15))%w;
      c.fillStyle='#e5b18b41';block(c,x,h*(.72+.25*z),9+z*29,1);
    }
  }
}

function paintAircraft(c,w,h,scene,mode,id,time,reduced){
  const tight=w/h<1.07,scale=Math.min(w*.28,h*.47),x=w*(tight?.67:.749),y=h*(tight?.15:.42);
  const attitude=.15+.07*Math.sin(time*.38),aspect=.23+.32*Math.sin(time*.24);
  const night=mode==='night';
  const wing=mode==='dogfight'?'su35':mode==='desert'?'su25':mode==='patrol'?'f18':null;
  if(wing){
    const pace=mode==='dogfight'?1:.43,delta=Math.sin(time*.39*pace);
    drawInterceptContact(c,x+w*(.105+delta*.042),y-h*.115+Math.cos(time*.38)*h*.032,scale*.46,
      mode==='dogfight'?-1.80+delta*.20:aspect+.08,-.11,wing,.22,{time,reduced,powered:true});
  }
  drawInterceptContact(c,x+Math.sin(time*.43)*w*.037,y+Math.sin(time*.32)*h*.028,scale,aspect,
    .13*Math.sin(time*.45),id,attitude,{time,reduced,night,powered:true,boost:night||mode==='intercept',throttle:593,
      gear:mode==='intercept'?.64:0,wingSweep:TOMCAT_MAX_SWEEP*(reduced?.32:.50+.43*Math.sin(time*.53))});
}

export class HangarScene{
  constructor(canvas,mobile=false){
    this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');this.last=-Infinity;this.mobile=mobile;
  }
  resize(){
    const {clientWidth,clientHeight}=this.canvas;
    if(!clientWidth||!clientHeight)return;
    const w=this.mobile?clamp(Math.round(clientWidth*.34),176,382):clamp(Math.round(clientWidth*.39),238,560);
    const h=Math.round(w*clientHeight/clientWidth);
    if(w===this.canvas.width&&h===this.canvas.height)return;
    this.canvas.width=w;this.canvas.height=h;this.sky=null;this.previous=null;this.last=-Infinity;
  }
  draw(now,mode,id){
    const {canvas,c}=this,scene=scenes[mode];
    if(!scene)return;
    if(!this.sky)this.resize();
    const w=canvas.width,h=canvas.height,reduced=this.motion.matches;
    const changed=this.mode!==mode||!this.sky;
    if(changed){
      if(this.sky&&!reduced){
        this.previous=texture(w,h);this.previous.getContext('2d').drawImage(canvas,0,0);this.changedAt=now;
      }
      this.mode=mode;this.sky=makeSky(w,h,scene,mode);this.ridges=makeRidges(w,h,scene,mode);
    }else if(this.id===id&&reduced===this.reduced&&(reduced||now-this.last<1000/(this.mobile?18:25)))return;
    this.id=id;this.reduced=reduced;this.last=now;
    const time=reduced?0:now/1000;
    c.imageSmoothingEnabled=false;c.drawImage(this.sky,0,0);
    paintClouds(c,w,h,scene,time);
    for(const [i,{layer,extra}] of this.ridges.entries()){
      c.drawImage(layer,Math.round(-extra+Math.sin(time*.16+i*.4)*extra*(.10+i*.14)),0);
    }
    paintSurface(c,w,h,mode,scene,time);
    paintAircraft(c,w,h,scene,mode,id,time,reduced);
    if(this.previous){
      const fade=clamp(1-(now-this.changedAt)/510,0,1);
      if(fade&&!reduced){c.globalAlpha=fade*fade;c.drawImage(this.previous,0,0);c.globalAlpha=1;}
      else this.previous=null;
    }
  }
}
