import {angleDiff,clamp} from './geometry.js';
import {METRES_PER_MAP_UNIT} from './interceptor-physics.js?v=airframes-3';

const layouts={
  mig25:{name:'МиГ-25',radar:'БОКОВОЙ ЭКРАН',body:'#37524e',rim:'#718475',glass:'#c4d6a5',scope:'round',wide:.88,radarX:524,radarW:133,
    displays:[[676,174,'stores']],dials:[[195,'СКОР'],[271,'ВЫС'],[347,'ВАР'],[421,'ОБОРОТЫ']],frame:'split'},
  f15c:{name:'F-15C',radar:'RADAR',body:'#353d43',rim:'#899094',glass:'#bfe7ab',scope:'square',wide:1.04,radarX:552,radarW:148,
    displays:[[705,144,'stores']],dials:[[206,'SPD'],[288,'ALT'],[372,'V/S']],frame:'arch'},
  f18:{name:'F/A-18E',radar:'RDR ATTK',body:'#30383e',rim:'#788488',glass:'#bceba9',scope:'square',wide:.99,radarX:171,radarW:170,
    displays:[[368,160,'flight'],[557,171,'stores']],dials:[],frame:'arch'},
  f16:{name:'F-16C',radar:'FCR',body:'#3d4244',rim:'#8a9190',glass:'#bee9a6',scope:'square',wide:1.14,radarX:584,radarW:158,
    displays:[[166,152,'flight'],[361,177,'stores']],dials:[],frame:'bubble'},
  f22:{name:'F-22',radar:'CONTACTS',body:'#28353c',rim:'#718891',glass:'#b8e4d8',scope:'wide',wide:1.23,radarX:330,radarW:240,
    displays:[[116,188,'flight'],[596,189,'stores']],dials:[],frame:'facets'}
};
export function cockpitFor(game){
  return layouts[game.airframe?game.interceptAircraft:game.duelFrame?game.duelAircraft:'f18'];
}
function line(ctx,points,color,width=1){
  ctx.beginPath();ctx.moveTo(...points[0]);for(const pt of points.slice(1))ctx.lineTo(...pt);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function polygon(ctx,points,color){
  ctx.beginPath();ctx.moveTo(...points[0]);for(const pt of points.slice(1))ctx.lineTo(...pt);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function text(ctx,value,x,y,color,size=10,align='left'){
  ctx.fillStyle=color;ctx.font='bold '+size+'px monospace';ctx.textAlign=align;ctx.textBaseline='middle';
  ctx.fillText(value,Math.round(x),Math.round(y));
}
function box(ctx,x,y,w,h,body,edge){
  ctx.fillStyle=body;ctx.fillRect(x,y,w,h);ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);
}
export function drawCockpitFrame(ctx,v,layout){
  const {w,h}=v;
  const outline={
    arch:[[.029,0],[.008,.18],[.002,.42],[.023,.65],[.092,.80],[.20,1]],
    split:[[.065,0],[.017,.19],[.012,.46],[.038,.65],[.108,.82],[.216,1]],
    bubble:[[-.02,0],[-.008,.38],[.005,.60],[.031,.72],[.099,.85],[.166,1]],
    facets:[[.055,0],[.018,.22],[.024,.52],[.053,.67],[.125,.82],[.217,1]]
  }[layout.frame];
  for(const s of [-1,1]){
    const at=([u,y])=>[(s<0?u:1-u)*w,y*h],edge=outline.map(at);
    polygon(ctx,[...edge,at([-.023,1]),at([-.023,0])],layout.body);
    line(ctx,edge,layout.rim,Math.max(1,w*.004));
    const rail=outline.slice(-3).map(([x,y])=>at([x-.012,y+.017]));
    line(ctx,rail,'#16262d',Math.max(3,w*.010));
    for(const [x,y] of outline.slice(-3,-1)){
      const [px,py]=at([x-s*.002,y+.012]);box(ctx,px-2,py-2,4,4,'#59615d','#232c32');
    }
    if(layout.frame==='split'){
      const brace=[[.010,.22],[.21,.337],[.34,.74]].map(at);
      line(ctx,brace,layout.body,Math.max(3,w*.009));line(ctx,brace,layout.rim,1);
    }
  }
}
function dial(ctx,x,y,title,fraction,number,layout){
  ctx.beginPath();ctx.arc(x,y,28,0,Math.PI*2);ctx.fillStyle='#192024';ctx.fill();ctx.strokeStyle=layout.rim;ctx.stroke();
  for(let i=0;i<9;i++){
    const a=2.36+i*Math.PI*1.50/8,cs=Math.cos(a),sn=Math.sin(a);
    line(ctx,[[x+22*cs,y+22*sn],[x+26*cs,y+26*sn]],'#c4c6a9');
  }
  const a=2.36+clamp(fraction,0,1)*Math.PI*1.50;
  line(ctx,[[x,y],[x+21*Math.cos(a),y+21*Math.sin(a)]],'#e8c19a',2);
  text(ctx,title,x,y-9,'#b3c5b4',8,'center');text(ctx,String(number),x,y+13,layout.glass,9,'center');
}
export function drawCockpitPanel(ctx,game,cam,v,layout,bots,detect,warning,clock){
  const width=Math.max(v.w,Math.min(v.h*1.26,v.w*1.55)),height=Math.min(v.h*.265,Math.max(v.w*.20,v.h*.20));
  ctx.save();ctx.translate(Math.round((v.w-width)/2),Math.round(v.h-height));ctx.scale(width/900,height/148);
  const brow=layout.frame==='split'?[[0,38],[130,31],[297,18],[604,18],[775,31],[900,38]]:
    layout.frame==='facets'?[[0,50],[150,35],[278,34],[339,13],[565,13],[631,34],[769,35],[900,50]]:
    [[0,47],[155,38],[292,23],[382,13],[517,13],[613,23],[745,38],[900,47]];
  polygon(ctx,[...brow,[900,148],[0,148]],layout.body);
  line(ctx,brow,'#121d24',10);line(ctx,brow,layout.rim,2);
  const color=layout.glass,dim=layout.frame==='facets'?'#537881':'#4a6e63';
  text(ctx,layout.name,450,42,color,12,'center');
  const altitude=Math.round(game.raid?Math.max(0,game.alt-game.raid.groundEye)*METRES_PER_MAP_UNIT:Math.max(0,game.alt)*3.048);
  const vz=Math.round(Math.sin(game.pathPitch)*game.speed/9*METRES_PER_MAP_UNIT);
  const values=[Math.round(game.speed),altitude,vz,Math.round(100*game.throttle/756)];
  const fractions=[game.speed/950,altitude/(game.raid?25000:4500),.5+vz/180,game.throttle/756];
  for(const [i,[x,title]] of layout.dials.entries())dial(ctx,x,110,title,fractions[i],values[i],layout);
  for(const [x,w,type] of layout.displays){
    box(ctx,x,64,w,75,'#11282c',layout.rim);
    text(ctx,type==='flight'?'FLIGHT':game.airframe?.store??game.duelFrame?.store??'STORES',x+8,78,color,10);
    if(type==='flight'){
      text(ctx,values[0]+' KTS',x+9,99,color,12);text(ctx,values[1]+' M',x+w-8,99,color,12,'right');
      const tilt=clamp(cam.bank,-1,1)*12,base=119+clamp(game.pathPitch,-.6,.6)*12;
      line(ctx,[[x+17,base+tilt],[x+w-17,base-tilt]],dim,2);
      line(ctx,[[x+w*.37,119],[x+w*.47,119],[x+w*.50,123],[x+w*.53,119],[x+w*.63,119]],color,2);
    }else{
      text(ctx,'R '+game.rockets+'   F '+game.flares,x+8,99,color,15);
      text(ctx,game.lock>=game.lockSeconds?'LOCK':game.lockId?'TRACK':'READY',x+8,121,game.lockId?'#ffc999':dim,10);
      text(ctx,game.gLoad.toFixed(1)+' G',x+w-8,121,color,10,'right');
    }
  }
  const x=layout.radarX,w=layout.radarW,cx=x+w*.50,cy=114,range=game.equipment?.radar??470;
  box(ctx,x,64,w,75,'#0e2429',layout.rim);text(ctx,layout.radar,x+6,76,color,9);
  const spread=layout.scope==='wide'?w*.43:w*.36;
  if(layout.scope==='round'){
    for(const r of [9,16,24]){ctx.beginPath();ctx.arc(cx,cy-2,r,0,Math.PI*2);ctx.strokeStyle=dim;ctx.stroke();}
    const sweep=clock*1.7;line(ctx,[[cx,cy-2],[cx+Math.sin(sweep)*24,cy-2-Math.cos(sweep)*24]],color);
  }else{
    for(const y of [92,106,120])line(ctx,[[cx-spread,y],[cx+spread,y]],dim);
    for(const dx of [-.65,0,.65])line(ctx,[[cx+dx*spread,87],[cx+dx*spread,133]],dim);
  }
  for(const b of bots){
    if(!detect(game,b))continue;
    const bearing=angleDiff(b.bearing,cam.yaw),r=clamp(b.range/range,0,1);
    const px=cx+Math.sin(bearing)*(layout.scope==='round'?23:spread)*r;
    const py=cy-Math.cos(bearing)*22*r;
    box(ctx,px-2,py-2,5,5,b.runner?'#ffcd96':color,game.lockId===b.id?'#efad68':color);
  }
  if(warning){
    box(ctx,341,49,218,14,'#632e34','#ff8d79');
    text(ctx,warning,450,56,'#ffe8d9',10,'center');
  }
  ctx.restore();
}
