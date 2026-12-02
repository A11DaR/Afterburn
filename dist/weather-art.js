import {clamp,project} from './geometry.js?v=camera-4';

const veils={
  rain:['#304454','#748999cb','#42596c59'],
  storm:['#232940','#555d78e9','#42506c8c'],
  sand:['#9a6545e2','#dcad76ef','#9b694b9c'],
  night:['#141b2a','#2b344be0','#25304778']
};
const hash=n=>{const value=Math.sin(n*91.73+5.4)*43758.55;return value-Math.floor(value);};
const particles=Array.from({length:180},(_,i)=>[hash(i*3),hash(i*3+1),hash(i*3+2)]);
const wrap=(value,span)=>((value%span)+span)%span;

export function weatherVisibility(weather,range){
  if(!weather?.intensity)return 1;
  const sand=weather.kind==='sand';
  return 1-(sand?.85:.62)*weather.intensity*clamp((range-72)/(sand?330:550),0,1);
}

function lightning(ctx,cam,v,weather,opacity){
  const top=project({bearing:weather.bearing,elev:.40,range:720},cam,v);
  const base=project({bearing:weather.bearing+.018,elev:.045,range:720},cam,v);
  if(!top.visible||!base.visible)return;
  if(Math.abs(top.x-v.cx)>v.w||Math.abs(top.y-v.cy)>v.h*2)return;
  const dx=base.x-top.x,dy=base.y-top.y;
  const points=[[top.x,top.y]];
  for(let i=1;i<8;i++){
    const bend=(hash(weather.boltSeed*180+i)-.5)*v.w*.073*Math.sin(i*Math.PI/8);
    points.push([top.x+dx*i/8+bend,top.y+dy*i/8]);
  }
  points.push([base.x,base.y]);
  ctx.globalAlpha=opacity*.42;
  ctx.strokeStyle='#b0bdff';ctx.lineWidth=5;ctx.beginPath();
  ctx.moveTo(Math.round(top.x),Math.round(top.y));
  for(const [x,y] of points.slice(1))ctx.lineTo(Math.round(x),Math.round(y));
  ctx.stroke();
  ctx.globalAlpha=opacity;ctx.strokeStyle='#e5eeff';ctx.lineWidth=1.4;ctx.stroke();
  const [x,y]=points[3];
  ctx.globalAlpha=opacity*.7;ctx.lineWidth=1;ctx.beginPath();
  const side=weather.boltSeed>.5?1:-1;
  ctx.moveTo(Math.round(x),Math.round(y));ctx.lineTo(Math.round(x+side*v.w*.033),Math.round(y+dy*.12));
  ctx.lineTo(Math.round(x+side*v.w*.048),Math.round(y+dy*.28));ctx.stroke();
}

export function drawWeatherVeil(ctx,cam,v,weather,night,reduced){
  if(!weather?.intensity)return;
  const {kind,intensity,flash}=weather;
  const colors=veils[night?'night':kind],horizon=clamp(v.cy+Math.tan(cam.pitch)*v.f,v.h*.23,v.h*.74);
  const haze=ctx.createLinearGradient(0,0,0,v.h);
  haze.addColorStop(0,colors[0]);haze.addColorStop(horizon/v.h,colors[1]);haze.addColorStop(1,colors[2]);
  ctx.save();ctx.globalAlpha*=intensity*(kind==='rain'?.82:.96);
  ctx.fillStyle=haze;ctx.fillRect(0,0,v.w,v.h);
  if(kind==='sand'){
    // Moving bands in the middle distance give the sand front depth.
    ctx.fillStyle='#deb27c';ctx.globalAlpha=intensity*.11;
    ctx.beginPath();ctx.moveTo(0,horizon);
    for(let i=0;i<=8;i++){
      const y=horizon+v.h*(.035*Math.sin(i*1.35+weather.time*.66)+.019*Math.sin(i*2-weather.time*.22));
      ctx.lineTo(Math.round(i*v.w/8),Math.round(y));
    }
    ctx.lineTo(v.w,Math.round(horizon+v.h*.18));ctx.lineTo(0,Math.round(horizon+v.h*.14));
    ctx.closePath();ctx.fill();
  }
  if(flash>.018){
    const light=ctx.createLinearGradient(0,0,0,v.h);
    light.addColorStop(0,'#bfceff');light.addColorStop(.62,'#d9e0ff21');light.addColorStop(1,'#d9e0ff00');
    ctx.fillStyle=light;ctx.globalAlpha=flash*(reduced?.045:night?.26:.21);ctx.fillRect(0,0,v.w,v.h);
    lightning(ctx,cam,v,weather,Math.min(1,flash*(reduced?.36:1.48)));
  }
  ctx.restore();
}

export function drawWeatherParticles(ctx,cam,v,weather,cockpit,quality,reduced){
  if(!weather)return;
  const {kind,intensity,gust,time,windX,windZ}=weather;
  if(intensity<.025&&gust<.36)return;
  const sand=kind==='sand',wet=kind==='rain'||kind==='storm',precip=intensity>.025;
  const count=Math.round((precip?(sand?166:wet?139:0)*(intensity*.72+.28):18*gust)*quality*(reduced?.48:1));
  const crosswind=windX*Math.cos(cam.yaw)-windZ*Math.sin(cam.yaw);
  const motion=reduced?.45:1,clock=time*motion,cos=Math.cos(cam.bank),sin=Math.sin(cam.bank);
  ctx.save();ctx.lineCap='butt';
  for(let layer=0;layer<2;layer++){
    const near=layer===1;
    ctx.lineWidth=near?1.35:1;
    ctx.strokeStyle=precip?(sand?(near?'#f4c797':'#e7b887'):(near?'#d8e8f7':'#a8c1dc')):'#d6e4dd';
    ctx.globalAlpha=precip?intensity*(near?(sand?.38:cockpit?.43:.32):sand?.21:.23):gust*(near?.18:.10);
    ctx.beginPath();
    for(let i=layer;i<count;i+=2){
      const [u,z,sz]=particles[i];
      const fall=(80+v.h*.29)*(near?1.25:.70)*(sz*.36+.82),slide=30+v.w*.24;
      const flow=sand?(crosswind<0?-1:1)*slide*(near?1.19:.64):precip?fall*(crosswind*.10-.21):slide*Math.sign(crosswind||1);
      const x=wrap(u*(v.w+100)+clock*flow,v.w+100)-50;
      const spread=sand?v.h*.72:v.h+64;
      const y=wrap(z*spread+clock*(sand?8:precip?fall:11),spread)+(sand?v.h*.25:-32);
      const length=precip?sand?4+sz*(near?29:63):3+sz*(near?16:10):6+sz*22;
      const shift=sand||!precip?Math.sign(flow)*length:(crosswind*.10-.21)*length;
      const down=sand||!precip?length*.08:length;
      const dx=shift*cos-down*sin,dy=down*cos+shift*sin;
      ctx.moveTo(Math.round(x)+.5,Math.round(y)+.5);ctx.lineTo(Math.round(x+dx)+.5,Math.round(y+dy)+.5);
    }
    ctx.stroke();
  }
  ctx.restore();
}
