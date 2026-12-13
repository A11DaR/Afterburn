import {tr,flightName,PIXEL_FONT} from './interface.js?v=felon-65';
import {angleDiff,clamp,headingDegrees} from './geometry.js?v=camera-4';
import {METRES_PER_MAP_UNIT} from './interceptor-physics.js?v=damage-68';

const screenEnglish={'ОБЗОР':'RADAR','ОРУЖИЕ':'STORES','РЛС':'RADAR','ПОЛЁТ':'FLIGHT'};
const frames={
  hornet:[[.031,0],[.008,.18],[.002,.42],[.023,.65],[.092,.80],[.20,1]],
  eagle:[[.049,0],[.012,.21],[.006,.41],[.039,.63],[.11,.81],[.205,1]],
  split:[[.065,0],[.017,.19],[.012,.46],[.038,.65],[.108,.82],[.216,1]],
  bubble:[[-.02,0],[-.008,.38],[.005,.60],[.031,.72],[.099,.85],[.166,1]],
  facets:[[.055,0],[.018,.22],[.024,.52],[.053,.67],[.125,.82],[.217,1]]
};
const layouts={
  mig25:{body:'#42605a',rim:'#8b9b83',glass:'#c8d6a5',dim:'#587359',frame:'split',wide:.82,depth:.303,
    brow:[[0,48],[134,37],[239,26],[455,26],[496,10],[656,10],[699,39],[900,48]],
    screens:[[513,48,142,125,'radar','ОБЗОР','crt']],
    dials:[[212,100,29,'speed'],[286,102,31,'attitude'],[362,100,29,'altitude'],[436,101,28,'climb'],
      [245,155,17,'aoa'],[324,156,17,'load'],[409,154,17,'heading'],[716,116,22,'power'],[774,116,22,'power']],
    keypad:[685,148,104,24],lamp:[314,44,154]},
  f15c:{body:'#363d41',rim:'#8b8e81',glass:'#cae4ac',dim:'#4d6956',frame:'eagle',wide:.96,depth:.292,
    brow:[[0,59],[111,49],[169,26],[316,26],[361,11],[548,11],[601,28],[790,39],[900,60]],
    screens:[[165,58,150,117,'radar','VSD','square']],
    dials:[[373,92,24,'speed'],[450,92,31,'attitude'],[529,92,24,'altitude'],
      [372,151,19,'climb'],[450,153,22,'heading'],[529,151,19,'load']],
    engines:[577,79],keypad:[338,37,120,21],lamp:[489,39,113]},
  f18:{body:'#303b40',rim:'#7a888b',glass:'#c0eba5',dim:'#4b6c60',frame:'hornet',wide:.99,depth:.290,
    brow:[[0,53],[140,47],[160,23],[326,23],[362,32],[379,12],[521,12],[539,32],[570,23],[740,23],[760,47],[900,53]],
    screens:[[162,54,151,111,'radar','RDR','square'],[587,54,151,111,'stores','STORES','square'],
      [365,96,170,84,'flight','ADI','square']],
    keypad:[379,32,142,48],lamp:[568,37,115]},
  f14:{body:'#343f43',rim:'#82918c',glass:'#c5e5a7',dim:'#637f63',frame:'eagle',wide:.91,depth:.305,
    brow:[[0,53],[164,42],[281,32],[356,32],[378,11],[522,11],[542,34],[643,34],[803,44],[900,56]],
    screens:[[178,55,153,115,'radar','TID','crt'],[576,92,148,73,'stores','STORES','square']],
    dials:[[378,101,26,'speed'],[450,100,33,'attitude'],[524,101,26,'altitude'],[374,156,17,'aoa'],[526,155,18,'load']],
    keypad:[592,53,113,24],lamp:[392,37,118]},
  f16:{body:'#3d4447',rim:'#91a09c',glass:'#bfe7ab',dim:'#4a6c58',frame:'bubble',wide:1.04,depth:.272,
    brow:[[0,56],[147,41],[183,25],[326,25],[360,34],[383,12],[517,12],[541,34],[571,25],[720,25],[753,41],[900,56]],
    screens:[[192,62,143,114,'flight','FLIGHT','square'],[567,62,143,114,'radar','FCR','square']],
    dials:[[394,139,22,'attitude'],[461,139,23,'altitude'],[523,139,20,'power']],
    keypad:[388,35,124,62],ded:[639,39,80],lamp:[199,41,108]},
  f22:{body:'#283741',rim:'#748f99',glass:'#beeadd',dim:'#4a7483',frame:'facets',wide:1.17,depth:.292,
    brow:[[0,57],[130,42],[291,33],[343,22],[382,12],[518,12],[557,22],[609,33],[770,42],[900,57]],
    screens:[[145,83,145,92,'flight','FLIGHT','color'],[314,66,273,111,'radar','CONTACTS','color'],
      [611,83,145,92,'stores','STORES','color'],[179,43,87,27,'systems','STATUS','color'],[635,43,87,27,'systems','ENGINE','color']],
    keypad:[390,32,120,24],lamp:[515,40,107]},
  a10:{body:'#383e38',rim:'#889589',glass:'#cde3a9',dim:'#516a55',frame:'hornet',wide:.91,depth:.284,
    brow:[[0,53],[124,45],[178,26],[315,26],[360,37],[383,16],[517,16],[542,37],[731,24],[785,40],[900,53]],
    screens:[[174,57,150,106,'flight','FLIGHT','square'],[579,57,150,106,'stores','GUN','square']],
    dials:[[384,111,22,'speed'],[450,109,29,'attitude'],[518,111,22,'altitude'],[449,165,16,'load']],
    keypad:[383,37,135,21],lamp:[580,37,128]},
  su25:{body:'#425851',rim:'#83977c',glass:'#c5daae',dim:'#56745e',frame:'split',wide:.83,depth:.278,
    brow:[[0,50],[151,39],[253,29],[349,29],[381,10],[518,10],[558,35],[705,27],[804,40],[900,52]],
    screens:[[614,65,110,97,'stores','ОРУЖИЕ','crt']],
    dials:[[210,110,24,'speed'],[284,110,25,'climb'],[376,105,23,'altitude'],[449,105,30,'attitude'],[533,105,25,'power'],
      [351,157,17,'aoa'],[447,162,18,'heading'],[532,159,17,'load']],
    keypad:[607,42,126,21],lamp:[335,43,154]}
};

const flankerPanel={...layouts.su25,
  screens:[[599,56,148,109,'radar','РЛС','crt']],
  dials:[[236,104,29,'speed'],[324,102,33,'attitude'],[407,104,29,'altitude'],[495,108,24,'climb'],
    [305,160,16,'load'],[397,160,16,'heading'],[496,160,17,'power']],
  keypad:[626,38,95,16]};
layouts.su57={body:'#243341',rim:'#7192a6',glass:'#83faee',dim:'#417687',frame:'facets',wide:1.2,depth:.284,
  brow:[[0,50],[126,33],[249,32],[302,21],[381,18],[398,9],[502,9],[519,18],[598,21],[651,32],[774,33],[900,50]],
  screens:[[139,58,240,113,'flight','ПОЛЁТ','color'],[522,58,240,113,'radar','РЛС','color'],
    [383,85,135,86,'stores','БК','color'],[386,39,128,41,'vector','УВТ','color']],lamp:[537,36,128]};
layouts.su27=flankerPanel;
layouts.su30={...flankerPanel,screens:[[164,70,141,90,'flight','ПОЛЁТ','crt'],[581,52,170,113,'radar','РЛС','crt']],
  dials:[[418,108,31,'attitude'],[497,110,26,'altitude'],[464,164,17,'load']]};
layouts.su35={...layouts.su30,screens:[[170,54,234,113,'flight','ПОЛЁТ','color'],[490,54,242,113,'radar','РЛС','color']],dials:[]};
layouts.f35={...layouts.f22,frame:'bubble',
  screens:[[171,60,276,111,'flight','FLIGHT','color'],[450,60,278,111,'radar','SITUATION','color']]};
layouts.bomber={...layouts.mig25,body:'#45484a',rim:'#8b9792',frame:'eagle',
  screens:[[370,45,160,118,'radar','ОБЗОР','crt']],
  dials:[[198,97,25,'speed'],[265,97,30,'attitude'],[328,103,22,'altitude'],[584,107,25,'power'],
    [658,107,25,'power'],[731,107,25,'power'],[279,155,18,'climb'],[581,161,17,'load']],lamp:[374,30,150]};
const nightPanels=Object.fromEntries(Object.entries(layouts).map(([id,layout])=>[id,{
  ...layout,body:'#1c2f2d',rim:'#466e64',glass:'#c2f5bd',dim:'#73ab83'
}]));

export function cockpitFor(game){
  return (game.night?nightPanels:layouts)[game.modelId]??layouts.f18;
}
function line(ctx,points,color,width=1){
  ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function polygon(ctx,points,color){
  ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function text(ctx,value,x,y,color,size=13,align='left'){
  // The panel itself is flattened to fit the cockpit. Keep its characters in proportion.
  const {a,d}=ctx.getTransform();
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(Math.min(1,d*1.12/a),1);
  ctx.fillStyle=color;ctx.font='700 '+Math.round(size)+'px '+PIXEL_FONT;ctx.textAlign=align;ctx.textBaseline='middle';
  ctx.fillText(value,0,0);
  ctx.restore();
}
function box(ctx,x,y,w,h,body,edge){
  ctx.fillStyle=body;ctx.fillRect(x,y,w,h);ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);
}
function circle(ctx,x,y,r,fill,edge){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=edge;ctx.stroke();
}
export function drawCockpitFrame(ctx,v,layout,rear=false){
  const {w,h}=v,outline=frames[layout.frame];
  for(const s of [-1,1]){
    const at=([u,y])=>[(s<0?u*.58:1-u*.58)*w,y*h],edge=outline.map(at);
    polygon(ctx,[...edge,at([-.023,1]),at([-.023,0])],layout.body);
    line(ctx,edge,layout.rim,Math.max(1,w*.004));
    const rail=outline.slice(-3).map(([x,y])=>at([x-.012,y+.017]));
    line(ctx,rail,'#16262d',Math.max(3,w*.010));
    for(const [x,y] of outline.slice(-3,-1)){
      const [px,py]=at([x-s*.002,y+.012]);box(ctx,px-2,py-2,4,4,'#59615d','#232c32');
    }
    if(layout.frame==='split'){
      const brace=(rear?[[.013,.16],[.09,.39],[.17,.77]]:[[.010,.22],[.21,.337],[.34,.74]]).map(at);
      line(ctx,brace,layout.body,Math.max(3,w*.009));line(ctx,brace,layout.rim,1);
    }
  }
}

function horizon(ctx,x,y,r,cam,color){
  ctx.save();ctx.translate(x,y);ctx.rotate(-cam.bank);
  const hh=clamp(cam.pitch,-.43,.43)*r*1.6;
  ctx.fillStyle='#426b83';ctx.fillRect(-r*2,-r*2,r*4,r*4);
  ctx.fillStyle='#84634c';ctx.fillRect(-r*2,hh,r*4,r*2);
  line(ctx,[[-r*2,hh],[r*2,hh]],'#e4cfaa');
  for(const off of [-2,-1,1,2])line(ctx,[[-r*.29,hh+off*r*.29],[r*.29,hh+off*r*.29]],color);
  ctx.restore();
  line(ctx,[[x-r*.7,y],[x-r*.28,y],[x,y+r*.13],[x+r*.28,y],[x+r*.7,y]],'#e7ca86',1.8);
}
function dial(ctx,x,y,r,key,flight,cam,layout){
  const [title,num,fraction]=flight[key];
  circle(ctx,x,y,r+3,'#161d22',layout.rim);
  circle(ctx,x,y,r,'#172024','#3e4b4e');
  if(key==='attitude'){
    ctx.save();ctx.beginPath();ctx.arc(x,y,r-3,0,Math.PI*2);ctx.clip();
    horizon(ctx,x,y,r,cam,'#c6d8d1');
    ctx.restore();return;
  }
  for(let i=0;i<11;i++){
    const a=2.36+i*Math.PI*1.50/10,cs=Math.cos(a),sn=Math.sin(a);
    const inner=r*(i%2?.78:.67),outer=r*.90;
    line(ctx,[[x+inner*cs,y+inner*sn],[x+outer*cs,y+outer*sn]],i===10?'#d18a69':'#bfc9ae',i%2?1:1.45);
  }
  const a=2.36+clamp(fraction,0,1)*Math.PI*1.50;
  line(ctx,[[x,y],[x+r*.74*Math.cos(a),y+r*.74*Math.sin(a)]],'#e8c19a',1.65);
  circle(ctx,x,y,2,'#b7bda8','#626a66');
  text(ctx,title,x,y-r*.30,'#c8d9cc',Math.max(10,r*.44),'center');
  text(ctx,num,x,y+r*.47,layout.glass,Math.max(12,r*.49),'center');
}
function bezel(ctx,x,y,w,h,kind){
  box(ctx,x-8,y-7,w+16,h+14,'#171f24','#556568');
  box(ctx,x-4,y-4,w+8,h+8,'#202e34','#45575b');
  box(ctx,x,y,w,h,kind==='color'?'#10252e':'#101e20','#63746e');
  if(h<45)return;
  for(let i=1;i<=5;i++){
    const py=y+i*h/6;
    for(const px of [x-7,x+w+3])box(ctx,px,py-2,4,4,'#667575','#222c30');
  }
  for(let i=1;i<=5;i++){
    const px=x+i*w/6;
    for(const py of [y-6,y+h+2])box(ctx,px-2,py,4,4,'#657472','#222c30');
  }
}
function controls(ctx,[x,y,w,h],color,readouts,labels='1234567890'){
  box(ctx,x,y,w,h,'#263039','#6e7c7b');
  const band=Math.max(9,Math.min(16,h*.30));
  box(ctx,x+5,y+4,w-10,band,'#10252b','#42554e');
  text(ctx,readouts,x+w/2,y+4+band/2,color,12,'center');
  if(h<29)return;
  const rows=h>50?3:2,kw=(w-14)/5,kh=(h-band-12)/rows;
  for(let i=0;i<5*rows;i++){
    const kx=x+7+i%5*kw,ky=y+8+band+Math.floor(i/5)*kh;
    box(ctx,kx,ky,kw-4,kh-2,'#475459','#19252b');
    if(kh>7)text(ctx,labels[i]??'·',kx+(kw-4)/2,ky+(kh-2)/2,'#c9d6ce',9,'center');
  }
}
function contacts(ctx,game,cam,rect,layout,bots,detect,clock,kind){
  const [x,y,w,h]=rect,range=game.equipment?.radar??470,color=layout.glass,dim=layout.dim;
  const cx=x+w*.50,cy=y+h*.67,spread=w*.43,height=h*.42;
  if(kind==='crt'){
    for(const r of [12,25,40])circle(ctx,cx,cy-5,r,'rgba(0,0,0,0)',dim);
    const sweep=clock*1.7;line(ctx,[[cx,cy-5],[cx+Math.sin(sweep)*40,cy-5-Math.cos(sweep)*40]],color);
    line(ctx,[[cx-39,cy-5],[cx+39,cy-5]],dim);
  }else if(kind==='color'){
    for(const r of [20,32,44])circle(ctx,cx,cy-2,r,'rgba(0,0,0,0)',dim);
    line(ctx,[[cx,cy-46],[cx,cy+21]],'#638d9a');
    line(ctx,[[cx-spread,cy],[cx+spread,cy]],'#43656e');
  }else{
    for(const off of [-1,-.60,-.20,.20]){
      const py=cy+height*off;line(ctx,[[cx-spread,py],[cx+spread,py]],dim);
    }
    for(const dx of [-.7,0,.7])line(ctx,[[cx+dx*spread,y+23],[cx+dx*spread,y+h-8]],dim);
  }
  for(const b of bots){
    if(!detect(game,b))continue;
    const bearing=angleDiff(b.bearing,cam.yaw),r=clamp(b.range/range,0,1);
    const px=cx+Math.sin(bearing)*(kind==='crt'?34:spread)*r;
    const py=cy-Math.cos(bearing)*height*r;
    const ink=b.runner?'#ffcd96':kind==='color'?'#e7b784':color;
    polygon(ctx,[[px,py-3],[px+3,py],[px,py+3],[px-3,py]],ink);
    if(game.lockId===b.id)box(ctx,px-5,py-5,11,11,'rgba(0,0,0,0)','#ffaa72');
  }
  line(ctx,[[cx-6,cy+5],[cx,cy],[cx+6,cy+5]],color,1.35);
}
function screen(ctx,game,cam,layout,rect,flight,bots,detect,clock){
  const [x,y,w,h,type,title,kind]=rect,color=layout.glass,dim=layout.dim;
  bezel(ctx,x,y,w,h,kind);
  ctx.save();ctx.beginPath();ctx.rect(x+1,y+1,w-2,h-2);ctx.clip();
  text(ctx,tr(title,screenEnglish[title]??({'УВТ':'TVC','БК':'STORES'})[title]??title),x+8,y+12,color,13);
  if(type==='radar')contacts(ctx,game,cam,rect,layout,bots,detect,clock,kind);
  if(type==='flight'){
    text(ctx,flight.speed[1]+' '+flight.speed[0],x+8,y+30,color,14);
    text(ctx,flight.altitude[1]+' '+flight.altitude[0],x+w-8,y+30,color,14,'right');
    ctx.save();ctx.beginPath();ctx.rect(x+12,y+39,w-24,h-44);ctx.clip();
    horizon(ctx,x+w*.50,y+41+(h-44)*.48,(h-42)*.59,cam,color);ctx.restore();
    for(const sx of [x+6,x+w-6])for(let i=0;i<6;i++)line(ctx,[[sx-2,y+43+i*8],[sx+2,y+43+i*8]],dim);
  }
  if(type==='vector'){
    for(const s of [-1,1]){
      const v=game.vector,cx=x+68+29*s,cy=y+26;
      line(ctx,[[cx-12,cy],[cx+12,cy]],dim);line(ctx,[[cx,cy-11],[cx,cy+11]],dim);
      const dx=(v?.yaw??0)*40,dy=((v?.pitch??0)+s*(v?.roll??0))*32;
      box(ctx,cx+dx-2,cy+dy-2,5,5,'#ffc67e','#ffe5a8');
    }
  }
  if(type==='stores'){
    text(ctx,flightName(game.missileName),x+8,y+33,color,15);
    const ammo=game.night?'R ∞ E ∞':'R '+game.rockets+(game.ground?' E '+game.rounds:'');
    text(ctx,ammo+' F '+game.flares,x+8,y+51,color,game.ground||game.night?12:14);
    text(ctx,game.lock>=game.lockSeconds?'LOCK':game.lockId?'TRACK':game.reload>0?'RELOAD':'READY',
      x+8,y+70,game.lockId?'#ffc999':color,12);
    text(ctx,game.gLoad.toFixed(1)+' G',x+w-8,y+70,color,12,'right');
  }
  if(type==='systems')text(ctx,game.enginePowered?'OK':'OFF',x+w-7,y+16,game.engineFire?'#ffa28f':color,12,'right');
  ctx.restore();
}
export function drawCockpitPanel(ctx,game,cam,v,layout,bots,detect,warning,clock,height,strip){
  const width=Math.max(v.w,Math.min(v.h*1.12,v.w*1.22));
  ctx.save();ctx.translate(Math.round((v.w-width)/2),Math.round(v.h-height-strip));ctx.scale(width/900,height/190);
  polygon(ctx,[...layout.brow,[900,190],[0,190]],layout.body);
  line(ctx,layout.brow,'#121d24',10);line(ctx,layout.brow,layout.rim,2);
  for(const [x,side] of [[61,1],[839,-1]]){
    polygon(ctx,[[x-43,104],[x+43,104],[x+54,189],[x-53,189]],'#253239');
    for(let i=0;i<7;i++){
      const px=x+(i%3-1)*21,py=124+Math.floor(i/3)*22;
      box(ctx,px-5,py-4,10,8,'#60716c','#16252a');
      line(ctx,[[px-2,py],[px+4*side,py-4]],'#a5a792',1.5);
    }
  }
  const metric=['mig25','su25','su27','su30','su35','su57','bomber'].includes(game.modelId),alt=game.raid?(game.alt-game.raid.groundEye)*METRES_PER_MAP_UNIT:game.alt*3.048;
  const climb=Math.round(Math.sin(game.pathPitch)*game.speed/9*(game.raid?METRES_PER_MAP_UNIT:3.048));
  const degrees=headingDegrees(game.yaw),heading=String(Math.round(degrees)%360).padStart(3,'0');
  const power=Math.round(100*game.throttle/756);
  const flight={
    speed:[metric?tr('КМ/Ч','KM/H'):'KTS',Math.round(game.speed*(metric?1.852:1)),game.speed/1150],
    altitude:[metric?tr('М','M'):'FT',Math.round(Math.max(0,alt)/(metric?1:.3048)),alt/28000],
    climb:[metric?tr('М/С','M/S'):'V/S',metric?climb:Math.round(climb/.3048*60),.5+climb/220],
    power:[metric?tr('ОБ','RPM'):'RPM',power,game.throttle/756],load:['G',game.gLoad.toFixed(1),Math.abs(game.gLoad)/10],
    aoa:['α',Math.round(game.aoa),game.aoa/28],heading:['HDG',heading,degrees/360],attitude:['','',0]
  };
  if(layout.dials){
    const dialWidth=game.mode==='live'?Math.min(1,(height/190)/(width/900)):1;
    for(const [x,y,r,key] of layout.dials){
      ctx.save();ctx.translate(x,y);ctx.scale(dialWidth,1);
      dial(ctx,0,0,r,key,flight,cam,layout);
      ctx.restore();
    }
  }
  const failure=game.systems?.bus??0;
  layout.screens.forEach((rect,i)=>{
    if(failure===2||(failure===1&&!i)){
      const [x,y,w,h]=rect;box(ctx,x,y,w,h,'#080f13',layout.rim);
      if(failure===1)text(ctx,'OFF',x+w/2,y+h/2,'#ecac65',12,'center');
    }else screen(ctx,game,cam,layout,rect,flight,bots,detect,clock);
  });
  if(failure<2&&layout.keypad)controls(ctx,layout.keypad,layout.glass,(metric?tr('КУРС ','NAV '):'NAV ')+heading);
  if(failure<2&&layout.ded){
    const [x,y,w]=layout.ded;box(ctx,x,y,w,13,'#152c2b','#54736a');text(ctx,'NAV '+heading,x+6,y+7,layout.glass,12);
  }
  if(failure<2&&layout.engines){
    const [x,y]=layout.engines;box(ctx,x,y,154,87,'#1b262b',layout.rim);
    text(ctx,'ENG L    R',x+13,y+13,layout.glass,12);
    for(const side of [0,1]){
      const px=x+32+side*25,h=45*(game.systems?.engines[side]??100)/100*clamp(power/100,0,1);
      box(ctx,px,y+26,12,48,'#2c393b','#62756d');
      ctx.fillStyle=game.engineFire?'#d5816c':'#88ab85';ctx.fillRect(px+2,y+73-h,8,h);
    }
    text(ctx,'F '+game.flares,x+91,y+41,layout.glass,13);text(ctx,'R '+game.rockets,x+91,y+58,layout.glass,13);
  }
  const [lx,ly,lw]=layout.lamp;
  if(warning){
    box(ctx,lx,ly,lw,15,'#632e34','#ff8d79');
    const font=Math.min(13,(lw-8)/(warning.length*.47));
    text(ctx,warning,lx+lw/2,ly+8,'#ffe8d9',font,'center');
  }else{
    box(ctx,lx,ly,lw,15,'#26313a','#54656a');
    for(let i=0;i<5;i++)box(ctx,lx+6+i*(lw-10)/5,ly+4,(lw-28)/5,6,'#465b58','#293d3b');
  }
  ctx.restore();
  if(strip){
    ctx.fillStyle='#182429';ctx.fillRect(0,v.h-strip,v.w,strip);
    line(ctx,[[0,v.h-strip+.5],[v.w,v.h-strip+.5]],'#687975');
  }
}
