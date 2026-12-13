import {drawInterceptContact} from './intercept-art.js?v=damage-68';
import {clamp} from './geometry.js?v=camera-4';
import {TOMCAT_MAX_SWEEP} from './patrol-airframes.js?v=damage-68';

const scenes={
  intercept:{sky:['#19283d','#6f596a','#eda372','#edbf90'],sun:[.855,.235,.047,'#ffe0a7'],horizon:.59,
    land:['#676171','#535369','#303449','#262d3c'],cloud:['#f3b893','#8d6a7c'],seed:41},
  dogfight:{sky:['#253452','#746986','#c3a1ac','#ffc2a0'],sun:[.85,.24,.062,'#ffcfaf'],horizon:.72,
    land:['#857a91','#696784','#485673','#384664'],cloud:['#f9d6c6','#605d86'],seed:56},
  patrol:{sky:['#172b49','#375d80','#d28672','#f1bc86'],sun:[.83,.22,.042,'#ffe2a2'],horizon:.58,
    land:['#8c879e','#656b84','#435973','#263c56'],cloud:['#ffcfad','#776a8c'],seed:24},
  desert:{sky:['#3e343d','#a66357','#e5a06c','#ffc082'],sun:[.87,.238,.049,'#ffe0a1'],horizon:.61,
    land:['#a97161','#8e594c','#673f39','#432c32'],cloud:['#ffe1ac','#89555a'],seed:68},
  coast:{sky:['#14345e','#447fa9','#94c8d8','#ffdfb6'],sun:[.84,.215,.045,'#fff9d7'],horizon:.62,
    land:['#638195','#4e7084','#365873','#183c54'],cloud:['#fff2db','#6986a5'],seed:36},
  night:{sky:['#080f24','#172343','#4a4168','#715377'],sun:[.84,.22,.045,'#cfe1fd'],horizon:.62,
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
    // A dense oblique band of small stars behind the more prominent ones.
    for(let i=0;i<1450;i++){
      const sx=random(i,84),sy=.49-.73*(sx-.45)+(random(i,85)+random(i,87)-1)*.21;
      c.fillStyle=i%11?'#a4b8f22a':'#fdf7e492';
      block(c,sx*w,sy*h,1,1);
    }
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
  if(mode==='patrol'||mode==='coast')return Math.max(.02,a*.36+.19*b+.067*s+.23);
  const edge=Math.abs(a*.50+b*.25+s*.12),sharp=mode==='night'||mode==='dogfight';
  return sharp?Math.pow(edge,.67)*.73+grain*.064:edge*.51+.04*s;
}

function makeRidges(w,h,scene,mode){
  const extra=Math.ceil(w*.18),base=scene.horizon*h;
  return scene.land.map((colour,i)=>{
    const layer=texture(w+extra*2,h),c=layer.getContext('2d');
    const spread=h*(mode==='desert'?.33:['patrol','coast'].includes(mode)?.17:.34)*(.69+i*.14);
    const level=base+h*(i*.111+.031);
    const peaks=new Int16Array(layer.width);
    for(let x=0;x<layer.width;x++){
      const crag=Math.sin(x*.143+i)*.012+Math.sin(x*.311+i)*.009+random(x,i)*.018;
      peaks[x]=Math.round(level-spread*(ridge(x/w,i,mode,scene.seed)+crag));
      c.fillStyle=colour;c.fillRect(x,peaks[x],1,h-peaks[x]);
    }
    // Clip the angular rock faces and snow veins to each ridge's silhouette.
    c.globalCompositeOperation='source-atop';
    const snow=(mode==='intercept'||mode==='dogfight')&&i<2;
    for(let x=1;x<layer.width-6;x+=3){
      const y=peaks[x],lit=peaks[x+5]>y;
      const len=spread*(.12+random(x,scene.seed)*.51),dx=(lit?-1:1)*len*.65;
      const angle=(scene.sun[0]-(x-extra)/w)*dx;
      c.fillStyle=angle<0?scene.cloud[0]+'39':'#08163037';
      c.beginPath();c.moveTo(x,y-2);c.lineTo(x+5,peaks[x+5]-1);
      c.lineTo(x+dx*.45+7,y+len*.5);c.lineTo(x+dx,y+len);
      c.lineTo(x+dx*.51,y+len*.37);c.closePath();c.fill();
      if(snow&&y<level-spread*.27){
        c.fillStyle=lit?'#ffefdaaa':'#b7ccea5b';
        const fall=clamp((level-y-spread*.27)*.62,0,len*.55);
        c.beginPath();c.moveTo(x-2,y-1);c.lineTo(x+5,y-3);
        c.lineTo(x+dx*.16,y+fall);c.closePath();c.fill();
      }
    }
    const mist=c.createLinearGradient(0,level-spread*.45,0,level+h*.08);
    mist.addColorStop(0,colour+'00');mist.addColorStop(1,i===3?'#0a142b8a':scene.sky[3]+(mode==='night'?'20':'49'));
    c.fillStyle=mist;c.fillRect(0,0,layer.width,h);
    return {layer,extra};
  });
}

// Pre-render the tops, shadows and the tiny torn wisps once per scene.
function makeClouds(w,h,scene){
  return Array.from({length:17},(_,i)=>{
    const r=k=>random(i*71+k,scene.seed+4),depth=.24+r(0)*.76;
    const span=Math.ceil(w*(.09+r(1)*.21)),height=Math.ceil(h*(.025+r(2)*.098)*depth)+3;
    const layer=texture(span,height),c=layer.getContext('2d');
    const lobes=Array.from({length:10},(_,j)=>[.12+.79*r(10+j),.05+.16*r(30+j),.10+.77*r(50+j)]);
    const light=c.createLinearGradient(0,0,0,height);
    light.addColorStop(0,scene.cloud[0]);light.addColorStop(.71,scene.cloud[1]);light.addColorStop(1,scene.cloud[1]+'00');
    for(let x=0;x<span;x++){
      const u=x/span,fade=Math.sin(u*Math.PI);
      let top=0;
      for(const [p,b,a] of lobes)top=Math.max(top,a*Math.sqrt(Math.max(0,1-((u-p)/b)**2)));
      const rise=height*fade*(top*.67+.10+.03*Math.sin(x*.38)+.04*r(x+100)),y=Math.round(height*.79-rise);
      c.fillStyle=light;c.fillRect(x,y,1,height-y);
      c.fillStyle=scene.cloud[0]+'ad';c.fillRect(x,y,1,Math.min(1+rise*.12,3));
    }
    c.fillStyle=scene.cloud[0]+'67';
    for(let j=0;j<9;j++)block(c,r(80+j)*span*.89,height*(.72+.27*r(90+j)),r(200+j)*span*.18,1);
    return {layer,depth,offset:r(3),y:Math.floor(h*(.04+r(4)*(scene.horizon-.13)))};
  });
}
function paintClouds(c,w,clouds,time){
  for(const {layer,depth,offset,y} of clouds){
    const period=w+layer.width;
    c.globalAlpha=.31+depth*.54;
    c.drawImage(layer,Math.floor((offset*period+time*(1+4*depth))%period)-layer.width,y);
  }
  c.globalAlpha=1;
}

function paintSurface(c,w,h,mode,scene,time){
  const horizon=h*(scene.horizon+.02);
  if(mode==='intercept'){
    c.fillStyle='#303144';c.fillRect(0,horizon,w,h);
    for(let i=0;i<35;i++){
      const x=random(i,19)*w,b=(.01+random(i,68)*.027)*h;
      if(Math.abs(x/w-.735)<.045)continue;
      c.fillStyle='#20273b';block(c,x,horizon-b,w*.041,b+1);
      c.fillStyle='#edae7e9c';block(c,x+1,horizon-b,w*.031,1);
      for(let j=0;j<4;j++)block(c,x+j*w*.007,horizon-b*.4,2,1);
    }
    const t=w*.88;
    c.fillStyle='#1e2637';block(c,t,horizon-h*.073,w*.014,h*.077);
    block(c,t-w*.011,horizon-h*.084,w*.037,h*.024);block(c,t,horizon-h*.119,1,h*.044);
    c.fillStyle='#ffc385';block(c,t-w*.009,horizon-h*.079,w*.032,2);
    if(Math.sin(time*4)>.08){c.fillStyle='#ff5c45';block(c,t-1,horizon-h*.12,3,2);}
    const strip=(d,colour)=>{
      c.fillStyle=colour;c.beginPath();c.moveTo(w*(.732-.012*d),horizon);c.lineTo(w*(.732+.012*d),horizon);
      c.lineTo(w*(.682+.31*d),h);c.lineTo(w*(.682-.31*d),h);c.closePath();c.fill();
    };
    strip(1.08,'#3d4050');strip(.977,'#a79990');strip(.956,'#222939');
    for(let i=0;i<22;i++){
      const t=(i/22+time*.10)%1,k=t*t,y=horizon+(h-horizon)*k;
      const x=w*(.732-.05*k),edge=w*(.012+.298*k);
      c.fillStyle='#100f205c';block(c,x-edge,y,edge*2,1);
      if(i%2===0){c.fillStyle='#e7d4bca8';block(c,x-k*3,y,1+k*6,1+k*h*.046);}
      for(const side of [-1,1]){
        c.fillStyle=i%3?'#ffba7b':'#99ebe6';block(c,x+side*edge,y,k*3+1,k*2+1);
        c.fillStyle='#ffc38134';block(c,x+side*edge-k*3,y-1,k*8+2,k*5+2);
      }
    }
  }else if(mode==='patrol'||mode==='night'||mode==='coast'){
    const bottom=h*(mode==='night'?.81:.73),water=c.createLinearGradient(0,bottom,0,h);
    water.addColorStop(0,mode==='night'?'#22324c':mode==='coast'?'#6bafc8':'#667588');water.addColorStop(1,mode==='night'?'#101a32':'#152d47');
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

function paintAircraft(c,w,h,scene,mode,id,time,reduced,compact,rival){
  const tight=w/h<1.07,scale=Math.min(w*(compact?.32:.39),h*.61)*(id==='f14'?.91:1);
  const x=w*(tight?.52:compact?.64:.585),y=h*(tight?.39:.388);
  const attitude=.29+.095*Math.sin(time*.38),aspect=.73+.26*Math.sin(time*.24);
  const night=mode==='night';
  const wing=mode==='dogfight'?(rival??'su27'):mode==='desert'?'su25':mode==='patrol'?'f18':null;
  if(wing){
    const pace=mode==='dogfight'?1:.43,delta=Math.sin(time*.39*pace);
    drawInterceptContact(c,x+w*(compact?.18+delta*.021:.19+delta*.042),y-h*.163+Math.cos(time*.38)*h*.032,scale*.36,
      mode==='dogfight'?-1.80+delta*.20:aspect+.08,-.11,wing,.22,{time,reduced,powered:true});
  }
  drawInterceptContact(c,x+Math.sin(time*.43)*w*(compact?.012:.023),y+Math.sin(time*.32)*h*.028,scale,aspect,
    .22*Math.sin(time*.45),id,attitude,{time,reduced,night,dayLights:!night,powered:true,boost:night||mode==='intercept',throttle:593,
      vector:id==='su57'&&!reduced?{pitch:.14*Math.sin(time*.94),yaw:.12*Math.cos(time*.84),roll:.075*Math.sin(time*1.2)}:null,wingFlex:.031+.016*Math.sin(time*.63),aileronAngle:7*Math.cos(time*.45),elevatorAngle:5*Math.sin(time*.39),
      gear:0,wingSweep:TOMCAT_MAX_SWEEP*(reduced?.32:.50+.43*Math.sin(time*.53))});
}

export class HangarScene{
  constructor(canvas,mobile=false){
    this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');this.last=-Infinity;this.mobile=mobile;
  }
  resize(){
    const {clientWidth,clientHeight}=this.canvas;
    if(!clientWidth||!clientHeight)return;
    const w=this.mobile?clamp(Math.round(clientWidth*.62),210,512):clamp(Math.round(clientWidth*.72),280,880);
    const h=Math.round(w*clientHeight/clientWidth);
    if(w===this.canvas.width&&h===this.canvas.height)return;
    this.canvas.width=w;this.canvas.height=h;this.sky=null;this.previous=null;this.last=-Infinity;
  }
  draw(now,mode,id,day=false,rival=null){
    if(day)mode='coast';
    const {canvas,c}=this,scene=scenes[mode];
    if(!scene)return;
    if(!this.sky)this.resize();
    const w=canvas.width,h=canvas.height,reduced=this.motion.matches;
    const changed=this.mode!==mode||!this.sky;
    if(changed){
      if(this.sky&&!reduced){
        this.previous=texture(w,h);this.previous.getContext('2d').drawImage(canvas,0,0);this.changedAt=now;
      }
      this.mode=mode;this.clouds=makeClouds(w,h,scene);this.sky=makeSky(w,h,scene,mode);this.ridges=makeRidges(w,h,scene,mode);
    }else if(this.id===id&&this.rival===rival&&reduced===this.reduced&&(reduced||now-this.last<1000/(this.mobile?18:25)))return;
    this.id=id;this.rival=rival;this.reduced=reduced;this.last=now;
    const time=reduced?0:now/1000;
    c.imageSmoothingEnabled=false;c.drawImage(this.sky,0,0);
    paintClouds(c,w,this.clouds,time);
    for(const [i,{layer,extra}] of this.ridges.entries()){
      c.drawImage(layer,Math.round(-extra+Math.sin(time*.16+i*.4)*extra*(.10+i*.14)),0);
    }
    paintSurface(c,w,h,mode,scene,time);
    paintAircraft(c,w,h,scene,mode,id,time,reduced,this.mobile&&w/h>1.33,rival);
    if(this.previous){
      const fade=clamp(1-(now-this.changedAt)/510,0,1);
      if(fade&&!reduced){c.globalAlpha=fade*fade;c.drawImage(this.previous,0,0);c.globalAlpha=1;}
      else this.previous=null;
    }
  }
}
