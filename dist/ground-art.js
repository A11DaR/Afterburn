import {tr,flightName,PIXEL_FONT} from './interface.js?v=free-flight-35';
import {clamp,project} from './geometry.js?v=camera-4';
import {desertHeight} from './desert-map.js?v=tomcat-39';
import {weatherVisibility} from './weather-art.js?v=free-flight-35';

const unitPaint={tank:['#5b6251','#aa9d70','#7d7c59'],sam:['#525c50','#969c76','#686f55'],rock:['#865746','#c89364','#a16a4e']};
const outposts=[[476,249,9,5],[479,264,5,4],[565,340,8,4],[492,781,7,5],[522,853,6,4],[478,945,6,5],
  [506,1417,11,6],[427,1550,6,4],[485,1621,5,5],[539,1633,10,5]];
let desertProps;
const snap=Math.round;
function shape(c,points,fill){
  c.beginPath();c.moveTo(snap(points[0].x),snap(points[0].y));
  for(let i=1;i<points.length;i++)c.lineTo(snap(points[i].x),snap(points[i].y));
  c.closePath();c.fillStyle=fill;c.fill();
}
function stroke(c,points,color,w=1){
  c.beginPath();c.moveTo(snap(points[0].x)+.5,snap(points[0].y)+.5);
  for(let i=1;i<points.length;i++)c.lineTo(snap(points[i].x)+.5,snap(points[i].y)+.5);
  c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function pixel(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(snap(x),snap(y),Math.max(1,snap(w)),Math.max(1,snap(h)));}
function caption(c,value,x,y,fill,pt){
  c.font='bold '+pt+'px '+PIXEL_FONT;c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#302415';c.fillText(value,snap(x)+1,snap(y)+1);
  c.fillStyle=fill;c.fillText(value,snap(x),snap(y));
}
function modelPoint(t,x,y,z){
  const sn=Math.sin(t.heading),cs=Math.cos(t.heading);
  return {x:t.x+x*cs+z*sn,z:t.z-x*sn+z*cs,alt:t.surface+y};
}
function block(faces,t,base,extents,colors){
  const [x,y,z]=base,[w,h,d]=extents;
  const p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>modelPoint(t,x+w*a,y,z+d*b));
  const high=p.map(v=>({...v,alt:v.alt+h}));
  faces.push([high,colors[1]]);
  for(let i=0;i<4;i++)faces.push([[p[i],p[(i+1)&3],high[(i+1)&3],high[i]],colors[i%2?2:0]]);
}
function raisedHull(faces,t,bottom,top,y0,y1,colors){
  const low=bottom.map(([x,z])=>modelPoint(t,x,y0,z));
  const high=top.map(([x,z])=>modelPoint(t,x,y1,z));
  faces.push([high,colors[1]]);
  for(let i=0;i<low.length;i++){
    const j=(i+1)%low.length;
    faces.push([[low[i],low[j],high[j],high[i]],colors[i%2?2:0]]);
  }
}
const tankBase=[[-1.90,-2.79],[1.90,-2.79],[1.98,2.12],[1.54,2.95],[-1.54,2.95],[-1.98,2.12]];
const tankTop=[[-1.76,-2.61],[1.76,-2.61],[1.80,1.55],[1.30,2.28],[-1.30,2.28],[-1.80,1.55]];
const turretBase=[[-1.08,-1.78],[1.08,-1.78],[1.40,-.92],[1.02,.90],[-1.02,.90],[-1.40,-.92]];
const turretTop=[[-.89,-1.47],[.89,-1.47],[1.10,-.89],[.73,.63],[-.73,.63],[-1.10,-.89]];
const octagon=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
function roadWheel(faces,t,x,y,z,r,close){
  const hand=Math.sign(x),disk=(offset,radius)=>octagon.map(([a,b])=>modelPoint(t,x+hand*offset,y+a*radius,z+b*radius));
  faces.push([disk(0,r),'#343c36'],[disk(.018,r*.71),'#858568']);
  if(close)faces.push([disk(.039,r*.27),'#b6a680']);
}
function drawBlocks(c,t,cam,v,game,span){
  const faces=[];
  if(t.kind==='tank'){
    for(const s of [-1,1]){
      block(faces,t,[s*2.05,.12,0],[.70,.85,3.12],['#323a34','#696a51','#424a3c']);
      for(let n=0;n<5;n++)roadWheel(faces,t,s*2.76,.55,-2.4+n*1.18,.37,span>27);
      block(faces,t,[s*1.91,1.06,2.31],[.21,.27,.31],['#6a6d55','#d6bd80','#969879']);
    }
    raisedHull(faces,t,tankBase,tankTop,.53,1.42,unitPaint.tank);
    const bearing=Math.atan2(game.x-t.x,game.z-t.z),turret={...t,heading:bearing};
    raisedHull(faces,turret,turretBase,turretTop,1.39,2.45,['#686c50','#b0a57d','#929367']);
    block(faces,turret,[-.38,2.43,-.44],[.34,.12,.43],['#686550','#a69c75','#878466']);
    block(faces,turret,[0,1.86,.79],[.34,.43,.42],['#575b45','#9e936d','#76795e']);
    block(faces,turret,[0,1.94,2.27],[.16,.27,1.67],['#434634','#b4a378','#6f6e50']);
    block(faces,turret,[0,1.91,3.88],[.23,.34,.24],['#424738','#9c8d68','#63674e']);
  }else if(t.kind==='sam'){
    for(const s of [-1,1]){
      block(faces,t,[s*1.78,.05,-1.54],[.43,.85,.51],['#373b36','#606852','#41463b']);
      block(faces,t,[s*1.78,.05,1.36],[.43,.85,.51],['#373b36','#606852','#41463b']);
      for(const z of [-1.54,1.36])roadWheel(faces,t,s*2.22,.49,z,.42,span>27);
    }
    block(faces,t,[0,.55,0],[1.75,.65,2.75],unitPaint.sam);
    block(faces,t,[0,1.20,1.50],[1.61,1.13,.88],unitPaint.sam);
    const windscreen=[[-1.36,1.89,2.39],[1.36,1.89,2.39],[1.20,2.24,2.40],[-1.20,2.24,2.40]];
    faces.push([windscreen.map(p=>modelPoint(t,...p)),'#547a80']);
    block(faces,t,[0,1.88,2.4],[.067,.37,.044],['#56675e','#94a491','#758579']);
    for(const x of [-.62,.62]){
      const rail=[modelPoint(t,x-.32,1.65,-2.4),modelPoint(t,x+.32,1.65,-2.4),
        modelPoint(t,x+.32,3.02,.92),modelPoint(t,x-.32,3.02,.92)];
      faces.push([rail,'#c3b490']);
      faces.push([[rail[3],rail[2],modelPoint(t,x+.32,2.61,.92),modelPoint(t,x-.32,2.61,.92)],'#464c3d']);
      const mouth=octagon.map(([u,h])=>modelPoint(t,x+u*.23,2.82+h*.19,.934));
      faces.push([mouth,'#232f2c']);
    }
  }else{
    block(faces,t,[0,.05,0],[t.size,.70+t.size*.31,t.size*.58],unitPaint.rock);
    block(faces,t,[-t.size*.30,.73+t.size*.30,-t.size*.08],[t.size*.57,t.height*.34,t.size*.51],['#8a624f','#c89b72','#9f7050']);
  }
  const visible=[];
  for(const [vertices,color] of faces){
    const vs=vertices.map(p=>project(p,cam,v));
    if(vs.every(p=>p.visible))visible.push({vs,color,depth:vs.reduce((n,p)=>n+p.depth,0)/vs.length});
  }
  visible.sort((a,b)=>b.depth-a.depth);
  for(const {vs,color} of visible)shape(c,vs,color);
}
function infantry(c,t,cam,v){
  const people=[[-2.2,-1.4],[.65,-1.74],[-.75,1.42],[2.16,1.08]];
  for(let i=0;i<people.length;i++){
    const [x,z]=people[i],floor=modelPoint(t,x,0,z),p=project(floor,cam,v);
    if(!p.visible)continue;
    const h=clamp(v.f*1.95/p.depth,2.6,17),w=Math.max(1,h*.19);
    pixel(c,p.x-h*.46,p.y+.2,h*.95,1,'#6f4e35');
    pixel(c,p.x-w*.45,p.y-h,w,h*.27,'#74674a');
    pixel(c,p.x-w*.36,p.y-h*.84,w*.73,h*.09,'#b39c72');
    pixel(c,p.x-w*.65,p.y-h*.78,w*1.45,h*.47,i%2?'#4c5346':'#626048');
    if(h>7)pixel(c,p.x-w*.60,p.y-h*.69,w*.49,h*.32,'#888068');
    pixel(c,p.x-w*.61,p.y-h*.35,w*.57,h*.35,'#554c3e');
    pixel(c,p.x+w*.21,p.y-h*.34,w*.60,h*.34,'#4c4535');
    if(h>4)pixel(c,p.x+w*.47,p.y-h*.60,w,h*.12,'#382e27');
  }
}
export function drawGroundScene(c,cam,v,game,menu){
  const targets=game.ground?.targets??[];
  desertProps??=outposts.map(([x,z,size,height])=>{
    const surface=desertHeight(x,z);return {x,z,size,height,surface,alt:surface+1,heading:.13,kind:'rock'};
  });
  const nearby=[...desertProps,...targets].map(t=>({t,p:project(t,cam,v)}))
    .filter(({p})=>p.visible&&p.range<620&&p.x> -90&&p.y> -80&&p.x<v.w+90&&p.y<v.h+80);
  nearby.sort((a,b)=>b.p.depth-a.p.depth);
  const cue=menu?null:game.inSight(v,true);
  const opacity=c.globalAlpha;
  for(const {t,p} of nearby){
    if(!menu&&game.terrainBetween(cam,t))continue;
    const span=clamp((t.kind==='rifle'?3.9:t.kind==='rock'?t.size:4.4)*v.f/p.depth,4,96);
    c.globalAlpha=opacity*weatherVisibility(game.weather,p.range);
    if(t.kind==='rifle')infantry(c,t,cam,v);
    else if(p.depth>5)drawBlocks(c,t,cam,v,game,span);
    c.globalAlpha=opacity;
    if(t.kind==='rock'||menu)continue;
    if(t.flash>0){
      const r=Math.max(1.4,Math.min(9,span*.19)*(t.flash/.36+.31));
      shape(c,[{x:p.x-r,y:p.y},{x:p.x,y:p.y-r},{x:p.x+r,y:p.y},{x:p.x,y:p.y+r}],'#f9c785');
      pixel(c,p.x-1,p.y-1,3,3,'#fff0bb');
    }
    if(game.rear)continue;
    const locked=t.id===game.lockId&&game.lock>=game.lockSeconds;
    const aimed=t===cue,ink=locked||aimed?'#dcff9c':t.kind==='sam'?'#f5c596':'#ffdbaf';
    const half=clamp(span*.96,8,42),arm=clamp(half*.30,3,8);
    for(const x of [-1,1])for(const y of [-1,1]){
      const a=p.x+x*half,b=p.y+y*half;
      stroke(c,[{x:a-x*arm,y:b},{x:a,y:b},{x:a,y:b-y*arm}],ink);
    }
    if(p.range<335||aimed||locked)caption(c,flightName(t.label),p.x,p.y-half-9,ink,11);
    if(t.hp<t.maxHp){pixel(c,p.x-half,p.y+half+4,half*2,3,'#382b20');pixel(c,p.x-half,p.y+half+4,half*2*t.hp/t.maxHp,2,ink);}
  }
  for(const s of game.ground?.shots??[]){
    const p=project(s,cam,v);
    if(!p.visible||p.depth<3||p.x< -10||p.x>v.w+10||p.y< -10||p.y>v.h+10)continue;
    const big=s.kind!=='tracer';
    const tail=Math.min(s.age,s.kind==='wingMissile'?.24:s.kind==='shell'?.13:.10),b=project({x:s.x-s.dx*tail,z:s.z-s.dz*tail,alt:s.alt-s.dy*tail},cam,v);
    if(b.visible&&Math.abs(b.x-p.x)+Math.abs(b.y-p.y)<v.w*.58){
      stroke(c,[b,p],s.kind==='wingMissile'?'#dbcab1':s.kind==='shell'?'#d78b57':'#f7ca83',big?2:1);
      if(big)pixel(c,p.x-1,p.y-1,3,3,'#fff2b0');
    }
  }
}

export function drawGroundArrow(c,game,cam,v){
  if(!game.ground.targets.length)return;
  const t=game.ground.targets.reduce((a,b)=>a.range<b.range?a:b);
  const p=project(t,cam,v);
  if(p.visible&&p.x>v.w*.065&&p.x<v.w*.935&&p.y>v.h*.093&&p.y<v.h*.735&&!game.terrainBetween(cam,t))return;
  const dx=p.visible?p.x-v.cx:Math.sign(p.delta||1)*v.w,dy=p.visible?p.y-v.cy:0;
  const k=Math.min(v.w*.42/(Math.abs(dx)||1),v.h*.235/(Math.abs(dy)||1));
  const x=v.cx+dx*k,y=v.cy+dy*k;
  c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
  shape(c,[{x:7,y:0},{x:-4,y:-4},{x:-2,y:0},{x:-4,y:4}],'#ffdaae');c.restore();
  caption(c,p.visible?flightName(t.label):tr('ЦЕЛЬ ПОЗАДИ','TARGET BEHIND'),x,y+12,'#ffe0b8',11);
}
