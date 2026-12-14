import {makeTracer,confirmContact,drawContact,drawConnectingTrace,drawIncomingStrike} from './spark-art.js?v=damage-68';
import {drawFallingContact,drawEscape,drawBreakup,escapeView} from './rescue-art.js?v=damage-68';
import {flareVolley,drawFlareVolley} from './flare-art.js?v=rescue-53';
import {axesFor} from './geometry.js?v=camera-4';
import {FlightTrails} from './flight-trails.js?v=damage-68';
import {continentalMap,sceneSun,drawAtmosphere,seaHighlights} from './atmosphere.js?v=altitude-48';
import {nightLandscape,nightGroundLights,drawNightGroundLights,drawNightCockpitLight} from './night-art.js?v=fleet-51';
import {daylight} from './daylight.js?v=altitude-48';
import {RenderBudget,canvasSize} from './render-budget.js?v=altitude-48';
import {tr,decimal,flightName,PIXEL_FONT} from './interface.js?v=felon-65';
import {cockpitFor,drawCockpitFrame,drawCockpitPanel} from './cockpits.js?v=damage-68';
import {availableTarget,localContact,sortieAltitude} from './intercept.js?v=pace-71';
import {planform,wheelContacts,drawInterceptorJet,drawInterceptContact,contactAxes,drawCockpitAft,mountedMissilePoint,mountedGunPoint} from './intercept-art.js?v=damage-68';
import {launchPhase} from './missile-stores.js?v=felon-65';
import {MissileWakes,releaseTempo,missilePose,drawRocket,drawAllyLaunch} from './missile-effects.js?v=damage-68';
import {desertArt,desertHeight,DESERT_STRIP} from './desert-map.js?v=altitude-48';
import {drawGroundScene,drawGroundArrow} from './ground-art.js?v=felon-65';
import {METRES_PER_MAP_UNIT} from './interceptor-physics.js?v=damage-68';
import {drawRunway,drawStratosphere} from './intercept-scenery.js?v=altitude-48';
import {viewFor,project,clamp,angleDiff,headingDegrees} from './flight.js?v=pace-71';
import {Scenery} from './scenery.js?v=pace-71';
import {Coast} from './coast.js?v=embers-67';
import {WARNINGS,WARNING_UI} from './warnings.js?v=sound-70';
import {drawWingBreak} from './flight-art.js?v=night-13';
import {WING_LIMIT} from './aerodynamics.js?v=pace-71';
import {chaseView,stillView,cockpitView,chaseSight,ORBIT_STEP} from './chase-camera.js?v=tomcat-50';
import {drawSupportF35} from './support-f35.js?v=damage-68';
import {drawGunPipper,drawSeeker,drawLessonGate,drawPilotCursor} from './pilot-hud.js?v=felon-65';
import {drawMissileBurst,drawCanopyDamage} from './impact-art.js?v=embers-67';
import {drawWeatherVeil,drawWeatherParticles,weatherVisibility} from './weather-art.js?v=free-flight-35';
import {carrierAt,onDeck} from './landing.js?v=sound-70';
import {oceanArt,drawCarrier,drawRecoveryCue,clipDeckShadow} from './carrier-art.js?v=sound-70';
import {blastWreckView,drawBombWorld,drawBombInterference,drawNuclearLighting,drawBombWreck} from './bomb-art.js?v=embers-67';
import {drawCobraWake,drawCobraCanopy,drawSonicWave} from './airflow-art.js?v=damage-68';
import {COBRA_PITCH} from './cobra.js?v=felon-65';

const TAU=Math.PI*2;
const integer=Math.round;
function drawTerrainScrape(c,v,cam,plane,reduced){
  const contact=plane.terrainScrape;
  if(!contact||plane.mode==='lost')return;
  const age=plane.time-contact.at;
  if(age>.72)return;
  const sn=Math.sin(contact.heading),cs=Math.cos(contact.heading);
  const count=reduced?9:21,opacity=c.globalAlpha,life=1-age/.72;
  c.save();
  for(let i=0;i<count;i++){
    const seed=(i*.618)%1,back=seed*(3+19*age);
    const lane=Math.sin(i*3.61)*(.65+age*3.7);
    const x=contact.x-back*sn+lane*cs,z=contact.z-back*cs-lane*sn;
    const spark=i%4===0&&age<.32;
    const alt=plane.heightAt(x,z)+.28+seed*(.65+age*(spark?5:3.2));
    const p=project({x,z,alt},cam,v);
    if(!p.visible||p.depth<2||p.x< -10||p.x>v.w+10||p.y< -10||p.y>v.h+10)continue;
    const size=clamp(v.f*(spark?.066:.10+age*.48)/p.depth,1,spark?3:9);
    c.globalAlpha=opacity*life*(spark?.91:.44-seed*.19);
    c.fillStyle=spark?(i%8===0?'#fff0b3':'#ff9b4f'):plane.ground?'#dcb783':'#bca993';
    c.fillRect(integer(p.x-size/2),integer(p.y),integer(size*(spark?2:1)),integer(size));
  }
  c.restore();
}
function drawTouchdownTrail(c,v,cam,plane,reduced){
  const r=plane.recovery,touch=r?.touchdown;
  if(!touch||r.phase!=='rollout'||plane.speed<12||(!touch.collapsed&&touch.age>.9))return;
  const sn=Math.sin(plane.trackYaw),cs=Math.cos(plane.trackYaw),alt=r.nav.field.alt;
  const sparks=touch.collapsed&&touch.fold>.15;
  const steps=reduced?7:sparks?46:15,opacity=c.globalAlpha,travel=plane.speed/9*.66;
  c.save();
  for(let i=0;i<steps;i++){
    const t=(touch.age*(sparks?3.4:1.8)+i*.382)%1;
    const lane=(i%2?1:-1)*(sparks?.35:1.13)+Math.sin(i*3.46)*t*(sparks?2.6:1.2);
    const back=.9+t*travel,point=project({x:plane.x-back*sn+lane*cs,z:plane.z-back*cs-lane*sn,
      alt:alt+.14+t*(1-t)*(sparks?2.6:3.6)},cam,v);
    if(!point.visible||point.depth<2||point.x< -14||point.x>v.w+14||point.y< -14||point.y>v.h+14)continue;
    c.globalAlpha=opacity*(1-t)*(sparks?.91:.44*clamp(1-touch.age/.95,0,1));
    const width=clamp(v.f*(sparks?.13:.28+.25*t)/point.depth,1,sparks?4:10);
    c.fillStyle=sparks?(i%3===0?'#fff3c2':'#f9894c'):'#c2c4c2';
    if(sparks){
      const tail=project({x:plane.x-(back+1.4)*sn+lane*cs,z:plane.z-(back+1.4)*cs-lane*sn,alt:alt+.16+t*(1-t)*2.9},cam,v);
      if(tail.visible)path(c,[[point.x,point.y],[tail.x,tail.y]],i%4?'#ff973e':'#fff6c1',width);
    }
    c.fillRect(integer(point.x-width/2),integer(point.y),integer(width*(sparks?2.1:1)),integer(width));
  }
  c.restore();
}
const point=(c,p,i)=>i?c.lineTo(integer(p[0])+.5,integer(p[1])+.5):c.moveTo(integer(p[0])+.5,integer(p[1])+.5);
function path(c,pts,colour,width=1) {c.strokeStyle=colour;c.lineWidth=width;c.beginPath();pts.forEach((p,i)=>point(c,p,i));c.stroke();}
function poly(c,pts,colour){c.fillStyle=colour;c.beginPath();pts.forEach((p,i)=>point(c,p,i));c.closePath();c.fill();}
function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(integer(x),integer(y),Math.max(1,integer(w)),Math.max(1,integer(h)));}
function circle(c,x,y,r,col,width=1,start=0,end=TAU){c.lineWidth=width;c.strokeStyle=col;c.beginPath();c.arc(integer(x)+.5,integer(y)+.5,r,start,end);c.stroke();}
function dot(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(integer(x),integer(y),Math.max(.6,r),0,TAU);c.fill();}
function drawGunTrace(c,jet,model,progress,seed){
  const heavy=model==='a10',lead=.19+progress*(heavy?2.95:2.60);
  const tail=Math.max(.02,lead-(heavy?.52:.36)),spread=(seed-.5)*.085;
  const a=mountedGunPoint(jet,model,tail,tail*spread);
  const b=mountedGunPoint(jet,model,lead,lead*spread);
  const width=heavy?2.8:1.8;
  c.save();
  c.globalAlpha*=1-.78*progress;
  path(c,[[a.x,a.y],[b.x,b.y]],'#ff9d55',width+1.3);
  path(c,[[a.x+(b.x-a.x)*.40,a.y+(b.y-a.y)*.40],[b.x,b.y]],'#fff4b0',width*.58);
  if(progress<.40){
    const muzzle=mountedGunPoint(jet,model),tip=mountedGunPoint(jet,model,.25);
    const radius=clamp(jet.span*(heavy?.034:.024),2,7);
    c.globalAlpha*=1-progress/.48;
    dot(c,muzzle.x,muzzle.y,radius*1.65,'#ffa54e57');
    path(c,[[muzzle.x,muzzle.y],[tip.x,tip.y]],'#ffc378',radius);
    dot(c,muzzle.x,muzzle.y,radius*.58,'#fff5c9');
  }
  c.restore();
}
function drawCockpitTrace(c,v,model,t,seed,target){
  const nose={x:v.cx,y:v.h*.762,span:Math.min(v.w*.59,v.h*.95),viewAxes:[[1,0],[0,-1],[0,-.094]]};
  const muzzle=mountedGunPoint(nose,model);
  const spread=(seed-.5)*v.r*.23;
  const aim={x:(target?.x??v.cx)+spread,y:(target?.y??v.cy)+spread*.38};
  const point=instant=>{
    const travel=1-(1-clamp(instant,0,1))**2.3;
    return [muzzle.x+(aim.x-muzzle.x)*travel,muzzle.y+(aim.y-muzzle.y)*travel];
  };
  const from=point(t-.21),to=point(t+.04),heavy=model==='a10';
  c.save();
  c.globalAlpha*=1-.70*t;
  path(c,[from,to],'#ffb35e',heavy?3:2);
  path(c,[point(t-.08),to],'#fff0a1',1);
  if(t<.33){
    c.globalAlpha*=1-t/.33;
    dot(c,muzzle.x,muzzle.y,heavy?5:3.5,'#ffac5a80');
    dot(c,muzzle.x,muzzle.y,heavy?2.5:1.8,'#fff2c5');
  }
  c.restore();
}
function drawAirTracers(c,game,cam,v){
  for(const shot of game.airTracers){
    const head=project(shot,cam,v);
    if(!head.visible||head.depth<2||head.x< -30||head.x>v.w+30||head.y< -30||head.y>v.h+30)continue;
    const age=Math.min(.071,shot.age);
    const tail=project({x:shot.x-shot.dx*age,z:shot.z-shot.dz*age,alt:shot.alt-shot.dy*age},cam,v);
    if(!tail.visible||tail.depth<1.4||Math.hypot(head.x-tail.x,head.y-tail.y)>v.w*.48)continue;
    if(game.terrainBetween(cam,shot))continue;
    c.save();c.globalAlpha*=weatherVisibility(game.weather,head.range);
    path(c,[[tail.x,tail.y],[head.x,head.y]],'#f28857',2);
    path(c,[[tail.x+(head.x-tail.x)*.47,tail.y+(head.y-tail.y)*.47],[head.x,head.y]],'#ffdda6');
    if(shot.age<.061)dot(c,tail.x,tail.y,clamp(v.f/Math.max(1,tail.range)*.39,1,4),'#fff1ad');
    c.restore();
  }
}
function label(c,text,x,y,col,size=8,align='center'){
  c.fillStyle=col;c.font='700 '+Math.max(10,integer(size))+'px '+PIXEL_FONT;
  c.textAlign=align;c.textBaseline='middle';c.fillText(text,integer(x),integer(y));
}
function insideSight(p,v){
  return p.visible&&p.x>v.w*.055&&p.x<v.w*.945&&p.y>v.h*.07&&p.y<v.h*.72;
}
function brackets(c,x,y,half,col,arm=5) {
  for(const sx of [-1,1])for(const sy of [-1,1]){
    path(c,[[x+sx*(half-arm),y+sy*half],[x+sx*half,y+sy*half],[x+sx*half,y+sy*(half-arm)]],col);
  }
}
export function drawLoadShade(c,v,strength){
  if(strength<=0)return;
  const core=.60*strength**3,edge=.98*strength;
  const clearRadius=.55-.44*strength;
  const ink=alpha=>'rgba(2,3,5,'+alpha+')';
  c.save();
  c.translate(v.cx,v.cy);c.scale(v.w*.5,v.h*.47);
  const shade=c.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,ink(core));
  shade.addColorStop(clearRadius,ink(core));
  shade.addColorStop(clearRadius+(1-clearRadius)*.58,ink(core+(edge-core)*.70));
  shade.addColorStop(1,ink(edge));
  c.fillStyle=shade;c.fillRect(-1,-2,2,4);
  c.restore();
}
const demoCam={yaw:0,bank:0,pitch:.043,x:550,z:95,alt:55};
const demoBots=[
  {id:2,slot:1,bearing:.33,elev:.124,range:170,course:-.84,scale:1.18},
  {id:3,slot:2,bearing:.63,elev:.181,range:282,course:-1.32,scale:1.02},
  {id:4,slot:0,bearing:.137,elev:.093,range:345,course:.81,scale:.90}
];
function attractJet(base,cam,t,i){
  const phase=t*.24+i*.6;
  const bearing=base.bearing+Math.sin(phase)*.12,elev=base.elev+Math.sin(phase*.8)*.032;
  const heading=bearing+base.course+Math.sin(phase*.84)*.82;
  const bank=-.48*Math.cos(phase*.84+i*.45),pitch=.07*Math.sin(phase);
  const range=base.range*(1+Math.sin(phase*.41)*.14);
  const x=cam.x+Math.sin(bearing)*range,z=cam.z+Math.cos(bearing)*range,alt=cam.alt+Math.tan(elev)*range;
  const history=Array.from({length:17},(_,j)=>{
    const age=j*3.1;
    return {x:x-Math.sin(heading)*age+Math.sin(heading+Math.PI*.5)*age*age*.0015,
      z:z-Math.cos(heading)*age,alt:alt-(Math.sin(pitch)+.05)*age};
  });
  return {...base,x,z,alt,bearing,elev,range,heading,bank,pitch,history,speed:66,hp:100};
}

export class Display {
  constructor(canvas,art,mobile=false) {
    this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});
    this.art=art;this.scenery=new Scenery(art);this.coast=new Coast(art,this.scenery);
    this.scenery.cloudLayer=(ctx,cam,view,time)=>this.coast.sky(ctx,cam,view,time,false,this.weather);
    this.fx=[];this.clock=0;this.demoTime=0;this.endAge=0;this.impact=null;
    this.radarContacts=[];this.trails=new FlightTrails();this.wakes=new MissileWakes();this.tempo=1;this.photo=null;
    this.reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.external=false;this.orbit=this.orbitTarget=this.below=this.belowTarget=0;
    this.warningLanguage='en';this.mobile=mobile;this.budget=new RenderBudget(mobile);this.dirty=true;
    this.resize();
  }
  setMobile(value){
    if(this.mobile===value)return;
    this.mobile=value;this.budget=new RenderBudget(value);this.dirty=true;
    this.resize();
  }
  setExternal(value){
    if(this.external===value)return;
    this.external=value;
    this.orbit=this.orbitTarget=this.below=this.belowTarget=0;
    this.dirty=true;
    this.scenery.lastPaint=this.scenery.steep.clock=-Infinity;
    if(this.desert)this.desert.lastPaint=this.desert.steep.clock=-Infinity;
    if(this.night)this.night.lastPaint=this.night.steep.clock=-Infinity;
    if(this.ocean)this.ocean.lastPaint=this.ocean.steep.clock=-Infinity;
  }
  get orbitIndex(){return ((Math.round(this.orbitTarget/ORBIT_STEP)%8)+8)%8;}
  get orbiting(){return this.external&&(this.orbit!==0||this.orbitTarget!==0||this.below>0||this.belowTarget>0);}
  turnOrbit(step){
    if(!this.external)return false;
    this.orbitTarget=step?this.orbitTarget+step*ORBIT_STEP:Math.round(this.orbit/TAU)*TAU;
    if(!step)this.belowTarget=0;
    this.dirty=true;
    return true;
  }
  toggleBelow(){
    if(!this.external)return false;
    this.belowTarget=1-this.belowTarget;this.dirty=true;
    return true;
  }
  advanceOrbit(dt){
    this.below=this.reduce?this.belowTarget:this.below+clamp(this.belowTarget-this.below,-dt*3.3,dt*3.3);
    const delta=this.orbitTarget-this.orbit;
    if(!delta)return;
    const travel=(.65+5.8*Math.abs(delta))*dt;
    if(!this.reduce&&Math.abs(delta)>travel){
      this.orbit+=Math.sign(delta)*travel;
    }else{
      const side=this.orbitIndex;
      this.orbit=this.orbitTarget=(side>4?side-8:side)*ORBIT_STEP;
    }
  }
  resize() {
    const r=this.canvas.getBoundingClientRect();
    if(!r.width || !r.height)return;
    const {w,h}=canvasSize(r.width,r.height,this.mobile,this.budget.level);
    const strip=parseFloat(getComputedStyle(this.canvas).getPropertyValue('--deck-strip-height'))||0;
    this.deckStripHeight=Math.round(strip*h/r.height);
    if(this.v?.w===w && this.v.h===h)return;
    this.canvas.width=w;this.canvas.height=h;this.c.imageSmoothingEnabled=false;
    this.v=viewFor(w,h);this.dirty=true;
  }
  prepareScene(game){
    if(game.nightLighting)this.prepareNight();
    else daylight(game.missionId);
    if((game.raid||game.missionId==='intercept')&&game.interceptStart!=='runway'||
        game.night&&game.reconSettings.altitude>1120)continentalMap();
  }
  prepareNight(){
    if(this.night)return;
    this.coast.prepareNight();
    this.night=new Scenery(nightLandscape(this.art),this.scenery);
    this.nightLights=nightGroundLights((x,z)=>this.scenery.heightAt(x,z));
    this.night.cloudLayer=(ctx,cam,view,time)=>this.coast.sky(ctx,cam,view,time,true,this.weather);
  }
  needsFrame(mode){
    return this.dirty||mode==='live'||(mode==='lost'&&(this.endAge<1.6||this.fx.length>0))||(mode==='won'&&this.fx.length>0);
  }
  event(type,data,game) {
    if(['start','pause','resume','won','lost','rescued','eject','breakup','briefing','lessonRetry','approachRetry'].includes(type))this.dirty=true;
    if(type==='start'||type==='briefing'||type==='lessonRetry'||type==='approachRetry'){
      this.budget.reset();this.trails.clear();this.wakes.clear();this.tempo=1;this.breakup=null;
      this.orbit=this.orbitTarget=this.below=this.belowTarget=0;
      this.fx=[];this.impact=null;this.endAge=0;this.scenery.lastPaint=this.scenery.steep.clock=-Infinity;
      if(this.desert)this.desert.lastPaint=this.desert.steep.clock=-Infinity;
      if(this.night)this.night.lastPaint=this.night.steep.clock=-Infinity;
      if(this.ocean)this.ocean.lastPaint=this.ocean.steep.clock=-Infinity;
      return;
    }
    if(type==='lost'){
      this.endAge=0;this.breakup=null;
      if(['terrain','water','deck','gear','alignment','hardLanding','overrun'].includes(data)){
        this.impact={water:data==='water',bits:Array.from({length:33},()=>({
          angle:Math.random()*Math.PI*2,speed:.10+Math.random()*.68,size:.7+Math.random()*2.5
        }))};
      }
    }
    if(type==='breakup'||type==='eject'||type==='rescued'){
      this.breakup=type==='breakup'?data:null;
      this.fx=[];this.trails.clear();this.wakes.clear();this.tempo=1;this.orbit=this.orbitTarget=this.below=this.belowTarget=0;
      return;
    }
    if(type==='flares'||type==='botFlare'||type==='wingmateFlare'){
      const source=type==='flares'?game:data;
      if(source)this.fx.push(flareVolley(source,type==='flares',game?.weather,type==='wingmateFlare'));
      return;
    }
    if(type==='missile'){this.tempo=releaseTempo(data,game.lastLaunch);return;}
    if(type==='gun'){this.fx.push(makeTracer(data,game));return;}
    let impactDelay=0;
    if(type==='hit'||type==='kill'&&['gun','cannon'].includes(data.weapon)){
      impactDelay=confirmContact(this.fx,data,game);
      if(type==='hit')return;
    }
    if(type==='kill'&&!data.ground&&data.model){
      this.fx.push({type:'fallingJet',anchor:data,age:0,delay:impactDelay,atTime:game.time,ttl:3.15+impactDelay,seed:Math.random()*999});
      return;
    }
    if(type==='sonicBoom')this.fx.push({...data,type,age:0,ttl:.86});
    if(type==='wingmateCrash'||type==='rangeImpact'){
      this.fx.push({type:'enemyMissileImpact',anchor:{x:data.x,z:data.z,alt:data.alt},age:0,ttl:1.75,seed:Math.random()*999});
      return;
    }
    if(type==='damage'){
      if(!data.fatal&&['tracers','airGun'].includes(data.cause)){
        this.fx.push({...data,type:'skinStrike',age:0,atTime:game.time,ttl:data.torn?.66:.44,seed:(game.hull*.618+game.time*7)%1});
      }
      if(!['tracers','airGun','bombBlast'].includes(data.cause))this.fx.push({type:'playerMissileImpact',...data,age:0,ttl:data.fatal?1.9:1.42,seed:Math.random()*999});
      return;
    }
    if(type==='kill'&&data.weapon==='missile'){
      this.fx.push({type:'enemyMissileImpact',anchor:data,age:0,ttl:1.75,seed:Math.random()*999});
      return;
    }
    if(type==='kill'){
      const sparks=Array.from({length:27},()=>({a:Math.random()*TAU,v:.23+Math.random(),size:1+Math.random()*2,shade:Math.floor(Math.random()*4)}));
      this.fx.push({type,anchor:{x:data.x,z:data.z,alt:data.alt,range:data.range},age:0,atTime:game.time,ttl:1.15+impactDelay,delay:impactDelay,sparks});
    }
  }
  photograph(game){
    // Render the actual paused scene at a higher resolution. No interface,
    // DOM capture, remote service, or update to the flight simulation.
    const canvas=document.createElement('canvas');
    const c=this.c,v=this.v;
    canvas.width=1920;canvas.height=Math.round(1920*v.h/v.w);
    try{
      this.c=canvas.getContext('2d',{alpha:false});
      this.v=viewFor(canvas.width,canvas.height);
      this.draw(game,0);
    }finally{this.c=c;this.v=v;this.dirty=true;}
    return canvas;
  }
  draw(game,dt) {
    this.radarContacts.length=0;
    const menu=game.mode==='ready',night=game.nightLighting&&!menu;
    const breakup=game.mode==='lost'&&this.breakup;
    const escape=game.escape,wreck=game.bombBay?.loss,zone=wreck?.blast??game.bombBay?.latestNuclear;
    this.weather=menu?null:game.weather;
    const ground=Boolean(game.ground)||(menu&&game.missionId==='desert');
    if(menu)this.demoTime+=dt;
    if(game.mode==='lost')this.endAge+=dt;
    if(menu || game.mode==='live')this.clock+=dt;
    if(game.mode==='live'||game.mode==='lost'||game.mode==='won'){
      for(const x of this.fx){
        x.age=game.mode==='live'&&x.atTime!=null?Math.max(0,game.time-x.atTime):x.age+dt;
      }
      this.fx=this.fx.filter(x=>x.age<x.ttl);
    }
    const t=this.demoTime,photo=this.photo,c=this.c;
    const v=photo?{...this.v,f:this.v.f*photo.zoom,cy:this.v.h*.51}:this.v;
    if(!v)return;
    this.dirty=false;
    const profile=photo?{...this.budget.levels[0],terrain:.89,nightTerrain:.84,relief:.40,nightRelief:.37,props:1}:this.budget.profile;
    const compact=this.mobile||this.budget.level>=2;
    let plane=game,bots=game.bots;
    if(menu){
      const motion=this.reduce?0:1;
      plane={...demoCam,x:550+Math.sin(t*.10)*4*motion,z:95+Math.sin(t*.10)*22*motion,
        yaw:Math.sin(t*.13)*.004*motion,pitch:.043+Math.sin(t*.15)*.002*motion,bank:-.029+Math.sin(t*.16)*.035*motion};
      bots=demoBots.map((b,i)=>attractJet(b,plane,t*motion,i));
      if(ground){
        Object.assign(plane,{x:508,z:70,alt:68,yaw:-.18,pitch:-.13,bank:0});bots=[];
      }
    }
    const shot=game.lastLaunch,launchAge=shot?(game.time-shot.launchedAt)*this.tempo:Infinity;
    const release=!menu&&!escape&&shot?.station&&launchAge<.82?launchPhase(launchAge,shot.station.internal):null;
    if(this.external&&!menu&&!wreck&&!photo)this.advanceOrbit(dt);
    if(!menu&&!escape&&!wreck&&!game.wingLoss&&game.mode==='live')this.trails.sample(game);
    let chase=null;
    if(escape)chase=escapeView(plane,v,this.reduce,this.mobile);
    else if(breakup){
      const settled=clamp(.54+this.endAge*.43,0,1);
      // Keep the canopy and pilot in view, including after an inverted hit.
      const anchor={...plane,modelId:game.modelId,yaw:plane.yaw,pitch:plane.pitch*(1-settled),
        bank:0,pathPitch:0,baseBank:0,rear:false};
      chase=chaseView(anchor,v,game.cameraHeightAt,true,0,.72,0,this.mobile);
    }else if(wreck)chase=blastWreckView(plane,v,zone,wreck,this.reduce);
    else if(photo)chase=stillView(game,v,game.cameraHeightAt,photo);
    else if(this.external)chase=chaseView(plane,v,menu&&ground?desertHeight:game.cameraHeightAt,this.reduce,release?.door,this.orbit,this.below,this.mobile);
    const cam=chase?chase.camera:cockpitView(plane);
    const pilotSight=!chase&&!menu&&!game.rear&&cam!==plane?chaseSight(game,cam,v):null;
    this.camera=cam;
    if(chase){
      if(!escape&&!breakup&&!photo&&!menu&&!game.rear&&!this.orbiting&&!game.wingLoss&&!wreck&&!game.rollingOut)chase.sight=chaseSight(game,cam,v);
    }
    c.save();
    if(game.bombBay&&!this.reduce&&game.mode==='live'){
      let shake=game.bombBay.shock*(wreck?v.h*.025:6.2);
      if(zone&&zone.age<4){
        const distance=Math.hypot(plane.x-zone.x,plane.z-zone.z,plane.alt-zone.alt);
        const envelope=Math.exp(-zone.age*1.35)/(1+distance/zone.radius);
        shake=Math.min(v.h*.034,shake+v.h*.019*envelope);
      }
      if(shake>.3){
        const x=Math.round(Math.sin(game.time*40)*shake),y=Math.round(Math.cos(game.time*29)*shake*.69);
        if(zone){
          c.translate(v.cx+x,v.h*.5+y);
          c.scale(1+2*shake/v.w,1+2*shake/v.h);
          c.translate(-v.cx,-v.h*.5);
        }else c.translate(x,y);
      }
    }
    if(!escape&&game.mode==='live' && !this.reduce && game.damageFlash>.35){
      const f=(game.damageFlash-.35)*3;
      c.translate(Math.round(Math.sin(game.time*64)*f),Math.round(Math.cos(game.time*54)*f));
    }
    if(!escape&&game.mode==='live'&&!this.reduce&&game.stalled&&!game.wingLoss){
      c.translate(Math.round(Math.sin(game.time*35)*1.1),Math.round(Math.sin(game.time*43)*1.5));
    }
    // During a paused orbit the simulation clock stays fixed. Refresh both
    // terrain projections for each new camera pose, including tiny pitch changes.
    if(photo||this.previousPhoto){
      const backdrop=ground?this.desert:game.carrier?this.ocean:night?this.night:this.scenery;
      if(backdrop){backdrop.lastPaint=-Infinity;backdrop.steep.clock=-Infinity;}
    }
    this.previousPhoto=!!photo;
    if(ground){
      if(!this.desert){
        this.desert=new Scenery(desertArt(this.art),{weather:this.scenery.weather});
        this.desert.cloudLayer=(ctx,camera,view,time)=>this.coast.sky(ctx,camera,view,time,false,this.weather,'desert');
      }
      this.desert.resize(v,profile);
      this.desert.draw(c,cam,v,this.clock);
      drawRunway(c,v,cam,DESERT_STRIP,game);
    }else if(game.carrier){
      if(!this.ocean){
        this.ocean=new Scenery(oceanArt(this.art),{weather:this.scenery.weather});
        this.ocean.cloudLayer=(ctx,camera,view,time)=>this.coast.sky(ctx,camera,view,time,false,this.weather,'patrol');
      }
      this.ocean.resize(v,profile);this.ocean.draw(c,cam,v,this.clock);
      seaHighlights(c,v,cam,this.ocean,this.clock,false,compact);
      const ship=carrierAt(game);
      drawCarrier(c,v,cam,ship,game.time,weatherVisibility(game.weather,Math.hypot(ship.x-cam.x,ship.z-cam.z)));
    }else if(night){
      this.prepareNight();this.night.resize(v,profile);
      this.night.draw(c,cam,v,this.clock,true);
      seaHighlights(c,v,cam,this.night,this.clock,true,compact);
      this.coast.surface(c,cam,v,this.clock,true,profile.props,game);
      drawNightGroundLights(c,cam,v,game,this.nightLights);
    }else{
      this.scenery.useSky(daylight(game.raid?'intercept':game.night?'night':'dogfight'));
      this.scenery.resize(v,profile);
      this.scenery.draw(c,cam,v,this.clock,true);
      seaHighlights(c,v,cam,this.scenery,this.clock,false,compact);
      this.coast.surface(c,cam,v,this.clock,false,profile.props,game);
    }
    const scene=ground?this.desert:game.carrier?this.ocean:night?this.night:this.scenery;
    const sun=sceneSun(scene.skyArt,night);
    // Add skylight to keep the wings readable against the sun.
    this.sun={x:sun.x*.72,y:sun.y*.55+.74,z:sun.z*.72};
    if(chase)chase.jet.viewAxes=contactAxes(chase.subject??{...plane,heading:plane.yaw},chase.modelCamera,this.sun);
    if(!menu)drawAtmosphere(c,v,cam,game,scene,this.clock,night,compact);
    if(game.raid)drawStratosphere(c,v,cam,sortieAltitude(game));
    const recovery=game.recovery;
    if(recovery?.field&&!ground){
      const {field}=recovery;
      drawRunway(c,v,cam,{...field,z:field.fieldZ},game);
    }else if(game.raid)drawRunway(c,v,cam,game.raid.strip,game);
    if(!menu){
      drawWeatherVeil(c,cam,v,game.weather,night,this.reduce);
      drawNuclearLighting(c,v,cam,zone,this.reduce);
      drawBombWorld(c,v,cam,game,this.reduce);
    }
    if(ground)drawGroundScene(c,cam,v,game,menu,!!photo||!!escape||!!breakup);
    if(breakup){
      drawBreakup(c,v,chase.jet,game,breakup,this.endAge,night,compact,this.reduce);
      c.restore();return;
    }
    if(escape){
      drawWeatherParticles(c,cam,v,game.weather,false,profile.props,this.reduce);
      drawEscape(c,v,chase.jet,game,night,compact,this.reduce);
      c.restore();return;
    }
    if(menu&&ground){c.restore();return;}
    if(chase&&!menu&&!game.wingLoss&&!wreck&&game.mode!=='lost')this.jetShadow(game,cam,v,chase.jet);
    if(!photo&&game.lesson?.gate&&!game.rear)drawLessonGate(c,v,cam,game.lesson.gate);
    if(!menu&&game.op&&!game.recovery){
      const o=game.op;
      if(o.gates&&!game.rear&&!photo){
        const next=o.gates[o.index+1];
        if(next){c.save();c.globalAlpha=.32;drawLessonGate(c,v,cam,next);c.restore();}
        drawLessonGate(c,v,cam,o.gates[o.index]);
      }
      if(o.size){
        for(const a of [...o.allies,...bots]){
          const p=project(a,cam,v);
          if(!p.visible||p.depth<2||game.terrainBetween(cam,a))continue;
          if(a.beam){
            const end=project(a.beam,cam,v);
            if(end.visible)path(c,[[p.x,p.y],[end.x,end.y]],a.paired?'#ff9064':'#89e9ff',1);
          }
          if(!o.allies.includes(a))continue;
          const size=clamp(v.f*11/p.depth,5,v.w*.55);
          drawInterceptContact(c,p.x,p.y,size,0,0,a.model,0,{viewAxes:contactAxes(a,cam,this.sun),powered:true,throttle:460,time:this.clock});
          if(!photo){
            label(c,'◆ '+a.id,p.x,p.y-size*.52-12,'#7df4ff',13);
            rect(c,p.x-14,p.y-size*.52-4,28,3,'#132a36');
            rect(c,p.x-14,p.y-size*.52-4,28*a.hp/100,3,'#67e5ff');
          }
        }
      }
    }
    const ordered=[...bots].sort((a,b)=>b.range-a.range);
    for(const b of ordered)this.drawBandit(b,cam,game,v,menu);
    if(game.ground)this.drawGroundWing(game,cam,v);
    if(!menu&&game.supportJet)this.drawSupportJet(game.supportJet,cam,game,v);
    let launching;
    if(!menu){
      launching=this.drawProjectiles(game,cam,v,chase?.jet,compact);
      drawAirTracers(c,game,cam,v);this.drawEffects(game,cam,v,chase,pilotSight);
      if(!this.reduce&&!this.orbiting&&!wreck&&!photo)this.airflow(game,v);
      if(!wreck&&(chase||game.rear))this.trails.draw(c,v,cam,game,chase?.jet,compact);
      if(game.cobraPose&&!game.wingLoss&&!wreck){
        if(chase)drawCobraWake(c,v,cam,game,chase.jet.span,game.cobraPose,this.clock,compact||this.reduce);
        else if(!game.rear)drawCobraCanopy(c,v,game.cobraPose,this.clock);
      }
      drawWeatherParticles(c,cam,v,game.weather,!chase,profile.props,this.reduce);
      drawTerrainScrape(c,v,cam,game,this.reduce);
      drawTouchdownTrail(c,v,cam,game,this.reduce);
    }
    if(chase){
      if((!wreck||wreck.age<.19)&&!(game.mode==='lost'&&(this.impact||game.deathCause==='missile'))){
        const gear=game.raid&&!recovery?(game.raid.onGround?1:clamp(1-(game.time-game.raid.airborneAt-.8)/3,0,1)):game.gearPose;
        const touch=recovery?.touchdown;
        drawInterceptorJet(c,{...chase.jet,scars:game.scars,systems:game.systems,vector:game.vector,rackMask:game.rackMask,rounds:game.rockets,
          emptySlot:game.night&&release?shot.station.slot:null,showMounts:true,bay:release?.door,gear,night,boost:game.boost,throttle:game.throttle,onFire:game.engineFire,powered:game.enginePowered,
          portrait:!!photo,dayLights:!night,wingFlex:game.wingFlex,brakePose:game.brakePose,burner:game.burner,
          gearCompression:touch?.compression,gearFold:touch?.fold,hook:Boolean(game.carrier&&recovery&&game.gearPose>.40),
          wingLoss:game.wingLoss,wingSweep:game.wingSweep,time:this.clock,reduced:this.reduce,flapAngle:game.flapAngle,slatAngle:game.slatAngle,
          aileronAngle:game.aileronAngle,elevatorAngle:game.elevatorAngle,compact},game.modelId);
      }
      if(chase.sight && game.mode==='live'){
        this.chaseHud(game,chase.sight);
        this.targetArrow(game,cam,v);
      }
      if(wreck)drawBombWreck(c,v,chase.jet,wreck,this.reduce);
    }else{
      if(game.wingLoss)drawWingBreak(c,v,game.wingLoss.side,game.wingLoss.age,this.reduce);
      const layout=cockpitFor(game);
      drawCockpitFrame(c,v,layout,game.rear);
      if(game.lastHitSide&&game.hull<100)drawCanopyDamage(c,v,game.hull,game.rear?-game.lastHitSide:game.lastHitSide);
      if(game.rear && !menu){
        drawCockpitAft(c,v,game.modelId,night,game.elevatorAngle,game.wingSweep,game);
        if(night)drawNightCockpitLight(c,v,v.h*.18);
      }else{
        const live=game.mode==='live',strip=live?this.deckStripHeight:0;
        const depth=live?Math.min(v.h*.125,v.w*.21):v.h*layout.depth;
        this.glass(v,layout,live?v.h-depth*.82-strip:v.h*.816);
        this.hud(game,cam,v,menu,pilotSight);
        const priority=this.warningLights&&WARNINGS.find(w=>this.warningLights&w.bit);
        const warning=game.wingLoss?WARNING_UI[this.warningLanguage].wing:priority?.[this.warningLanguage]?.label;
        drawCockpitPanel(c,game,cam,v,layout,bots,localContact,warning,this.clock,depth,strip);
        if(night)drawNightCockpitLight(c,v,depth);
      }
    }
    if(launching)for(const pose of launching)drawRocket(c,v,pose,night,compact,this.reduce);
    if(recovery?.nav&&game.mode==='live'&&!game.rear&&!this.orbiting&&!game.rollingOut)drawRecoveryCue(c,v,cam,recovery.nav);
    if(game.pointerAim && !game.rear && game.mode==='live'){
      const aim=game.pointerAim,d=aim.range??240,horizontal=d*Math.cos(aim.pitch);
      const marker=project({x:game.x+Math.sin(aim.yaw)*horizontal,z:game.z+Math.cos(aim.yaw)*horizontal,alt:game.alt+Math.sin(aim.pitch)*d},cam,v);
      if(marker.visible)drawPilotCursor(c,marker.x,marker.y);
    }
    const flash=game.mode==='lost'?Math.max(0,game.damageFlash-this.endAge):game.damageFlash;
    if(!menu && flash>.04){
      c.fillStyle=this.impact?.water?'rgba(189,222,227,'+flash*.30+')':'rgba(233,91,48,'+flash*.16+')';
      c.fillRect(0,0,v.w,v.h);
    }
    for(const fx of this.fx)if(fx.type==='skinStrike'){
      drawIncomingStrike(c,v,chase?.jet,fx,this.reduce,compact,game.rear);
    }else if(fx.type==='playerMissileImpact'){
      const jet=chase?.jet,side=game.rear?-fx.side:fx.side,t=fx.age/fx.ttl;
      const x=jet?jet.x+(fx.fatal?0:side*jet.span*.29*Math.cos(jet.bank)):v.w*(side>0 ? .86 : .14);
      const y=jet?jet.y+side*jet.span*.20*Math.sin(jet.bank):v.h*.47;
      const radius=jet?jet.span*(fx.fatal ? .72 : .46):Math.min(v.w*.21,v.h*.38);
      drawMissileBurst(c,x,y,radius,t,fx.seed,this.reduce);
    }
    if(game.mode==='lost' && this.impact)this.drawImpact(v,chase?.jet);
    c.restore();
    if(!photo&&(game.mode==='live'||game.mode==='paused'))drawLoadShade(c,v,game.visionShade);
    const blastFade=wreck?clamp((wreck.age-wreck.life+.85)*.88,0,.77):0;
    drawBombInterference(c,v,game.bombBay,this.clock,this.reduce,game.deathCause==='radiation'?this.endAge*.58:blastFade);
  }
  jetShadow(game,cam,v,jet){
    const clearance=Math.max(0,game.clearance);
    if(clearance>45)return;
    const x=game.x-clearance*(this.sun?.x??.34),z=game.z-clearance*(this.sun?.z??.65);
    const center={x,z,alt:game.cameraHeightAt(x,z)+.14};
    const p=project(center,cam,v);
    if(!p.visible||p.range<6||p.y>v.h*1.25||game.terrainBetween(cam,center))return;
    const {forward,right}=axesFor(game.yaw,game.pitch,game.bank);
    const ship=carrierAt(game),deck=onDeck(ship,x,z);
    if(deck&&cam.alt<=ship.alt)return;
    const size=jet.span*.5*project(game,cam,v).depth/v.f,flat=[],points=[];
    for(const [u,h] of planform(game.modelId,game.wingSweep)){
      const height=(right.y*u+forward.y*h)*size;
      const wx=x+(right.x*u+forward.x*h)*size-height*this.sun.x;
      const wz=z+(right.z*u+forward.z*h)*size-height*this.sun.z;
      flat.push({x:wx,z:wz});
    }
    const footprint=deck?clipDeckShadow(ship,flat):flat;
    if(footprint.length<3)return;
    for(const pt of footprint){
      const alt=deck?ship.alt+.07:game.heightAt(pt.x,pt.z)+.14;
      const vertex=project({...pt,alt},cam,v);
      if(!vertex.visible)return;
      points.push([vertex.x,vertex.y]);
    }
    const alpha=(1-clearance/45)**1.3*(center.alt<1?.31:.50);
    poly(this.c,points,'rgba(23,32,46,'+alpha+')');
    if(game.raid?.onGround||game.onCarrier||game.rollingOut&&game.gearPose>.94){
      const [ax,ay,az]=jet.viewAxes,half=jet.span/2;
      const y=-.432+.12*(game.recovery?.touchdown?.compression??0);
      const c=this.c;c.save();
      for(const [u,z] of wheelContacts(game.modelId)){
        const x1=jet.x+half*(u*ax[0]+y*ay[0]+z*az[0]),y1=jet.y+half*(u*ax[1]+y*ay[1]+z*az[1]);
        const radius=half*.163;
        c.save();c.translate(x1,y1);c.scale(1,.16+Math.abs(ay[2])*.27);
        const shade=c.createRadialGradient(0,0,0,0,0,radius);
        shade.addColorStop(0,'#080d1abc');shade.addColorStop(1,'#101d2d00');
        c.fillStyle=shade;c.fillRect(-radius,-radius,2*radius,2*radius);c.restore();
      }
      c.restore();
    }
  }
  drawImpact(v,jet){
    const c=this.c,{water,bits}=this.impact,t=this.endAge;
    if(t<.98 && !this.reduce){
      const f=1-Math.pow(1-t,2),cx=jet?.x??v.w*.54,cy=jet?.y??v.h*.64;
      c.save();c.globalAlpha=.83*(1-t);
      for(const b of bits){
        const x=cx+Math.cos(b.angle)*v.w*b.speed*f;
        const y=cy+Math.sin(b.angle)*v.h*b.speed*f+v.h*t*t*.25;
        const colors=water?['#e7eee1','#a8ced0','#76a4b1']:['#e6a573','#857366','#66574e'];
        const width=b.size*(1+t*1.4);
        rect(c,x,y,width,water?width*1.65:width*.82,colors[Math.floor(b.size*2)%3]);
      }
      c.restore();
    }
    if(!water && !jet){
      c.save();c.globalAlpha=.54;
      const origin=[v.w*.82,v.h*.77];
      for(const chain of [[[.80,.725],[.81,.695],[.785,.649]],[[.85,.74],[.872,.75],[.907,.71]],
        [[.79,.786],[.764,.777],[.727,.795]],[[.836,.797],[.833,.823]]]){
        path(c,[origin,...chain.map(([x,y])=>[x*v.w,y*v.h])],'#e2d8be');
      }
      c.restore();
    }
  }
  drawSupportJet(jet,cam,game,v){
    const c=this.c,p=project(jet,cam,v);
    if(!p.visible||p.depth<2||game.terrainBetween(cam,jet))return;
    const span=clamp(v.f*10.56/p.depth,4,Math.min(v.w*.75,v.h*.8));
    if(p.x<-span||p.x>v.w+span||p.y<-span||p.y>v.h+span)return;
    const bearing=Math.atan2(jet.x-cam.x,jet.z-cam.z),elev=Math.atan2(jet.alt-cam.alt,Math.hypot(jet.x-cam.x,jet.z-cam.z));
    const aspect=angleDiff(jet.heading,bearing),rear=Math.cos(aspect)<0;
    // Use the Adir airframe with the support pilot's own attitude.
    drawSupportF35(c,{x:p.x,y:p.y,span,bank:jet.bank*Math.cos(aspect)-cam.bank,
      attitude:clamp(jet.pitch-elev-.49,-1.2,1.2),slip:rear?angleDiff(aspect,Math.PI):aspect,rear,
      boost:true,throttle:650,time:this.clock,reduced:this.reduce,bay:jet.fire?launchPhase(jet.fire.age,true).door:0});
    if(jet.fire){
      const hit=project(jet.fire,cam,v);
      const rack=mountedMissilePoint({...p,span,viewAxes:contactAxes(jet,cam)},'f35',{x:.11,y:-.17,z:.03});
      if(hit.visible)drawAllyLaunch(c,rack,hit,jet.fire.age,span,this.reduce);
    }
    if(span>24){
      // Pixel portrait and Israeli flag, anchored at the aircraft's cockpit in world coordinates.
      const hx=jet.x+Math.sin(jet.heading)*4,hz=jet.z+Math.cos(jet.heading)*4;
      const a=project({x:hx,z:hz,alt:jet.alt+2.1},cam,v);
      if(a.visible){
        const u=clamp(Math.round(span/36),1,4),x=Math.round(a.x-3*u),y=Math.round(a.y-8*u);
        const box=(i,j,w,h,col)=>rect(c,x+i*u,y+j*u,w*u,h*u,col);
        box(1,0,5,1,'#d8dbd8');box(0,1,7,2,'#a9afad');box(1,2,5,5,'#dfb499');
        box(1,3,2,1,'#39454c');box(4,3,2,1,'#39454c');box(3,4,2,2,'#bd896f');
        box(2,6,4,1,'#875b50');box(1,7,5,2,'#263a50');box(3,7,1,2,'#e7e8db');
        box(8,0,1,9,'#c1c7c6');box(9,0,10,7,'#f5f7f0');box(9,1,10,1,'#2455b9');box(9,5,10,1,'#2455b9');
        for(const [i,j] of [[14,2],[13,3],[15,3],[12,4],[13,4],[14,4],[15,4],[16,4]])box(i,j,1,1,'#2455b9');
      }
    }
    if(span>8)label(c,tr('БИБИ · СОЮЗНИК','BIBI · ALLY'),p.x,p.y+span*.48+7,'#b8eaff',clamp(span*.11,7,11));
  }
  drawGroundWing(game,cam,v){
    const c=this.c;
    const wings=game.ground.wing.map(w=>({w,p:project(w,cam,v)})).sort((a,b)=>b.p.depth-a.p.depth);
    for(const {w,p} of wings){
      if(w.hp<50){
        let before=null;
        for(const [i,h] of w.history.entries()){
          const pos=project({...h,alt:h.alt+.12*i},cam,v);
          if(pos.visible&&before?.visible){
            const alpha=(1-i/w.history.length)*.66;
            path(c,[[before.x,before.y],[pos.x,pos.y]],'rgba(68,59,56,'+alpha+')',clamp(v.f/pos.depth*.46,1,5));
          }
          before=pos;
        }
      }
      if(w.crashed||!p.visible||p.depth<5||p.x< -95||p.x>v.w+95||p.y< -70||p.y>v.h+65||game.terrainBetween(cam,w))continue;
      const size=clamp(v.f*13/p.depth,8,130);
      const opacity=c.globalAlpha;c.globalAlpha*=weatherVisibility(game.weather,p.range);
      drawInterceptContact(c,p.x,p.y,size,0,0,w.model,0,{viewAxes:contactAxes(w,cam),
        powered:w.hp>0,onFire:w.hp<45,rounds:0,time:this.clock,reduced:this.reduce,
        throttle:w.speed,compact:this.mobile||this.budget.level>=2});
      c.globalAlpha=opacity;
      if(w.fire>0&&w.aim){
        const at=project(w.aim,cam,v),t=1-w.fire/.31;
        const start=[p.x+(at.x-p.x)*Math.max(0,t-.21),p.y+(at.y-p.y)*Math.max(0,t-.21)];
        const end=[p.x+(at.x-p.x)*t,p.y+(at.y-p.y)*t];
        if(at.visible)path(c,[start,end],'#ffe0a2',1.5);
        if(t<.25)dot(c,p.x,p.y,1.6,'#fff5c9');
      }
      if(w.hit>0)dot(c,p.x+size*.18,p.y,clamp(size*.05,2,7),'#ffc084');
      if(!this.photo&&w.hp>0&&size>17){
        const ink=w.hp<45?'#ffb797':'#c3e8ef';
        label(c,tr(w.name,w.callsign).toUpperCase(),p.x,p.y-size*.24-9,ink,8);
        if(w.hp<100){
          const x=p.x-13,y=p.y-size*.24-2;
          rect(c,x,y,26,3,'#293a3a');rect(c,x,y,26*w.hp/100,2,ink);
        }
      }
    }
  }
  drawBandit(b,cam,game,v,demo){
    const c=this.c,p=project(b,cam,v);
    const distant=game.raid&&p.range>820;
    if(distant&&!localContact(game,b))return;
    if(b.occluded || !p.visible || p.x< -135 || p.x>v.w+135 || p.y< -100 || p.y>v.h+65)return;
    if(this.external && game.terrainBetween(cam,b))return;
    if(distant&&!this.photo){this.contactMark(game,b,p,8,v);return;}
    const sightline=this.external?cam.yaw+p.delta:b.bearing;
    const elevation=this.external?Math.asin(clamp((b.alt-cam.alt)/Math.max(.001,p.range),-1,1)):b.elev;
    const size=clamp(v.f*(b.role==='bomber'?57:demo?35:28)/Math.max(9,this.external?p.range:b.range)*(b.scale??1),8,demo?177:245);
    const aspect=angleDiff(b.heading,sightline);
    const ca=Math.cos(aspect),sa=Math.sin(aspect),cb=Math.cos(b.bank);
    const viewHeight=clamp(-Math.sin(elevation)*cb+sa*Math.sin(b.bank)*Math.cos(elevation)+ca*Math.sin(b.pitch)*.9,-1,1);
    const degrees=Math.asin(viewHeight)*180/Math.PI;
    const row=degrees< -37?0:degrees< -9?1:degrees<15?2:degrees<39?3:4;
    const frame=(Math.round(aspect/TAU*32)+32)%32;
    const tilt=b.bank*ca-b.pitch*sa-cam.bank;
    const sx=Math.sin(b.heading),cz=Math.cos(b.heading);
    const smoked=b.hp<76;
    const opacity=c.globalAlpha;c.globalAlpha*=weatherVisibility(game.weather,p.range);
    for(const engine of [-1,1]){
      const side=engine*(smoked?1.5:2.0),ageOffset=demo?4.5:3.4;
      let last=null;
      for(let k=0;k<b.history.length;k++){
        const h=b.history[k];
        const near={x:h.x-sx*ageOffset+cz*side,z:h.z-cz*ageOffset-sx*side,
          alt:h.alt-.5+Math.min(k,10)*(smoked ? .24 : .032)};
        const pos=project(near,cam,v);
        if(last && last.visible && pos.visible && Math.abs(pos.x-last.x)<v.w*.4){
          const fade=(1-k/(b.history.length+1))*(smoked ? .73:demo ? .68 : .46);
          path(c,[[last.x,last.y],[pos.x,pos.y]],smoked?'rgba(76,72,76,'+fade+')':'rgba(255,230,198,'+fade+')',
            smoked?clamp(size*.034,1,3.5):clamp(size*.019,1,2.5));
        }
        last=pos;
      }
    }
    if(b.role||b.model){
      const compact=this.mobile||this.budget.level>=2;
      if(b.cobraLift>0)drawCobraWake(c,v,cam,b,size,b.cobraLift/COBRA_PITCH,this.clock,compact||this.reduce);
      drawInterceptContact(c,p.x,p.y,size,aspect,tilt,b.model??b.role,Math.asin(viewHeight),
        {viewAxes:contactAxes(b,cam,this.sun),scars:b.scars,onFire:b.hp<=25&&!b.training,dayLights:size>=28,wingFlex:clamp(Math.abs(b.lastTurn??0)*.074,0,.095),
          aileronAngle:clamp((b.lastTurn??0)*19,-20,20),elevatorAngle:-(b.cobraLift??0)*12,flapAngle:Math.abs(Math.sin(b.bank))*11,boost:b.speed>65,powered:b.hp>0,throttle:210+clamp((b.speed-18)*12,0,546),
          time:this.clock,reduced:this.reduce,compact,rounds:b.enemyRockets??(b.model?Math.max(0,2-(b.shotsFired??0)):0),showMounts:true});
    }else{
      c.save();c.translate(integer(p.x),integer(p.y));c.rotate(tilt);
      c.drawImage(this.art.jets,frame*112,(row+(b.slot%2)*5)*112,112,112,-size/2,-size/2,size,size);
      c.restore();
    }
    if((!b.role&&!b.model||size<12)&&ca>.48&&b.speed>48){
      const exhaust=project({x:b.x-sx*4,z:b.z-cz*4,alt:b.alt-.55},cam,v);
      if(exhaust.visible)dot(c,exhaust.x,exhaust.y,clamp(size*.015,.65,2.4),'#ffd19c');
    }
    c.globalAlpha=opacity;
    if(demo){
      if(b.id!==2)return;
      const h=size*.43;brackets(c,p.x,p.y,h,'rgba(253,205,144,.78)',Math.max(4,h*.19));
      label(c,'B–02',p.x+h,p.y-h-7,'#ffe0a9',8,'right');return;
    }
    if(!this.photo&&localContact(game,b))this.contactMark(game,b,p,size,v);
  }
  contactMark(game,b,p,size,v){
    const c=this.c;
    const active=!game.rear && game.lockId===b.id && game.lock>0;
    const reachable=!game.raid||availableTarget(game,b);
    const half=clamp(size*.36,7,45);
    if(game.canTapRadar&&game.isRadarContact(b)&&p.x>=0&&p.x<=v.w&&p.y>=0&&p.y<=v.h)
      this.radarContacts.push({target:b,x:p.x,y:p.y,radius:half+8});
    const radar=game.radarMark,taps=radar?.target===b?radar.taps:0;
    const col=taps?'#8ae9f5':b.claimed?'#ded5bc':active?(game.lock>=game.lockSeconds?'#c5f3a2':'#ffd082'):
      reachable?'#ffbf90':'#98d7d3';
    brackets(c,p.x,p.y,half,col,active||taps===3?5:3);
    if(taps){
      const y=p.y-half-(b.runner?24:12);
      for(let i=0;i<3;i++)rect(c,p.x-8+i*6,y,4,2,i<taps?col:'#405b60');
    }
    if(b.hp<100){
      const width=clamp(size*.67,15,42),y=p.y+half+5;
      rect(c,p.x-width/2-1,y-1,width+2,4,'#32272a');
      rect(c,p.x-width/2,y,width*b.hp/100,2,b.hp<=50?'#ff8b64':'#ffd589');
    }
    if(b.runner){
      poly(c,[[p.x,p.y-half-4],[p.x-3,p.y-half-8],[p.x+3,p.y-half-8]],'#ffd088');
      const title=b.role==='bomber'?tr('БОМБАРДИРОВЩИК','BOMBER'):tr('ВЕДУЩИЙ','LEAD');
      label(c,title,p.x,p.y-half-14,col,8);
      if(game.raid&&p.range>250)label(c,decimal(b.range*METRES_PER_MAP_UNIT/1000)+tr(' КМ',' KM'),p.x,p.y+half+8,col,7);
    }else if((!game.raid||p.range<1000||active)&&(v.w>415||active||b.training)){
      label(c,b.role==='escort'?flightName('Су-30СМ'):b.training?tr('МИШЕНЬ','TARGET'):b.pilot?flightName(b.pilot.name).toUpperCase():'B-'+String(b.id).padStart(2,'0'),p.x+half,p.y-half-5,col,7,'right');
      if(b.duel&&insideSight(p,v)&&Number.isFinite(b.gLoad)&&(game.bots.length===1||active||b.blackout>0)){
        const out=b.blackout>0;
        const text=out?tr('БЕЗ СОЗНАНИЯ','G-LOC'):Math.round(b.speed*9)+' KT  '+decimal(b.gLoad)+' G';
        const edge=43+(this.external?0:v.w*.062);
        const x=clamp(p.x,edge,v.w-edge);
        let y=p.y+half+(b.hp<100?15:9);
        // Keep the readout clear of the canopy rails and flight instruments.
        const panel=Math.abs(Math.abs(x-v.cx)-Math.min(v.w*.294,275))<86;
        if(!this.external&&panel&&Math.abs(y-v.cy)<44)y=v.cy+44;
        if(y>v.h*.79)y=p.y-half-17;
        if(y<v.h-7&&y>7){
          rect(c,x-40,y-6,80,12,'rgba(13,26,36,.72)');
          label(c,text,x,y,out?'#ff9977':b.highG?'#ffcd75':'#e6f1e9');
        }
      }
    }
  }
  radarContactAt(x,y){
    let target=null,nearest=Infinity;
    for(const contact of this.radarContacts){
      const distance=Math.hypot(x-contact.x,y-contact.y);
      if(distance<=contact.radius&&distance<=nearest){target=contact.target;nearest=distance;}
    }
    return target;
  }
  drawProjectiles(game,cam,v,jet,compact){
    if(!game.threats.length&&!game.missiles.length&&!this.wakes.paths.size)return;
    const c=this.c,night=game.nightLighting;
    const poses=[...game.threats,...game.missiles].map(m=>
      missilePose(m,game,cam,v,jet,m===game.lastLaunch?this.tempo:1));
    const time=game.time+(game.mode==='lost'?this.endAge:0);
    if(!this.photo&&game.mode!=='paused')this.wakes.sample(poses,cam,v,time);
    this.wakes.draw(c,cam,v,poses,time,game.weather,night,compact,this.reduce);
    const foreground=[];
    for(const pose of poses){
      const {m,p,enemy}=pose;
      if(pose.foreground)foreground.push(pose);
      else drawRocket(c,v,pose,night,compact,this.reduce);
      if(!this.photo&&enemy&&!m.free&&p.visible&&p.range>=3&&p.range<145)brackets(c,p.x,p.y,8,'#ffb08a',3);
    }
    return foreground;
  }
  airflow(game,v){
    const intensity=clamp((game.speed-478)/245+(game.roll ? .42:0),0,1);
    if(intensity<.04)return;
    const c=this.c,t=this.clock;
    for(let i=0;i<23;i++){
      const a=i*2.399+.37,phase=(t*(.56+intensity*.63)+i*.618)%1;
      const radial=.33+phase*.79,span=.014+.082*intensity*phase;
      const pos=n=>[v.cx+Math.cos(a)*v.w*.66*n,v.cy+Math.sin(a)*v.h*.73*n];
      path(c,[pos(radial-span),pos(radial)],'rgba(227,239,228,'+(intensity*phase*.42)+')',1);
    }
  }
  drawEffects(game,cam,v,chase,pilotSight){
    const c=this.c;
    for(const fx of this.fx){
      const delay=fx.delay??0,t=(fx.age-delay)/(fx.ttl-delay);
      if(fx.type==='volley'){
        drawFlareVolley(c,v,cam,fx,chase,game.rear,this.mobile||this.budget.level>=2,this.reduce);
        continue;
      }
      if(fx.type==='fallingJet'){
        drawFallingContact(c,cam,v,fx,game.heightAt,this.mobile||this.budget.level>=2,this.reduce);
        continue;
      }
      if(fx.type==='sonicBoom'){
        drawSonicWave(c,v,cam,fx,game,chase,this.mobile||this.reduce||this.budget.level>=2);
        continue;
      }
      if(fx.type==='enemyMissileImpact'){
        const p=project(fx.anchor,cam,v);if(!p.visible)continue;
        drawMissileBurst(c,p.x,p.y,clamp(v.f/(p.range+1)*22,17,76),t,fx.seed,this.reduce);
      }
      if(fx.type==='strike'){
        drawContact(c,fx,cam,v,this.reduce,this.mobile||this.budget.level>=2);
        if(!this.photo&&!game.rear&&fx.delay>0&&t>=0&&t<.32&&(!chase||chase.sight)){
          const aim=chase?.sight?.gun??pilotSight?.gun;
          const ax=aim?.x??v.cx,ay=aim?.y??v.cy,r=4+9*t;
          c.save();c.globalAlpha*=1-t/.32;
          for(const side of [-1,1])path(c,[[ax+side*r,ay-r],[ax+side*(r+3),ay-r-3]],'#ffe4a1');
          c.restore();
        }
        continue;
      }
      if(fx.type==='gun'){
        if(fx.contact){
          if(!game.rear||chase)drawConnectingTrace(c,fx,cam,v,chase?.jet,game.modelId,this.reduce);
          continue;
        }
        if(chase)drawGunTrace(c,chase.jet,game.modelId,t,fx.seed);
        else if(!game.rear&&pilotSight?.gun?.visible!==false)drawCockpitTrace(c,v,game.modelId,t,fx.seed,pilotSight?.gun);
      }
      if(fx.type==='kill'){
        if(t<0)continue;
        const p=project(fx.anchor,cam,v);if(!p.visible)continue;
        const scale=clamp(v.f/fx.anchor.range*26,12,43);
        c.save();
        for(const s of fx.sparks){
          const travel=scale*(.18+1.65*t)*s.v;
          const x=p.x+Math.cos(s.a)*travel,y=p.y+Math.sin(s.a)*travel+scale*.62*t*t;
          const side=s.size*(1-t*.56)*(v.w/735+.48);
          if(s.shade===0 && t>.15){c.globalAlpha=(1-t)*.72;dot(c,x,y-t*scale*.3,side*(1+t*2.1),'#686472');}
          else{c.globalAlpha=Math.min(1,(1-t)*2);rect(c,x,y,side*(1+t),side,['#ffcf81','#e9814a','#ffe5a3','#b96c53'][s.shade]);}
        }
        c.globalAlpha=1;
        if(t<.39){dot(c,p.x,p.y,(1-t/.39)*scale*.54+1,'#ffad61');dot(c,p.x,p.y,(1-t/.39)*scale*.33+.5,'#fff1ba');}
        if(t<.52)circle(c,p.x,p.y,2+scale*1.18*t,'rgba(255,216,155,'+(.75-t)+')');
        c.restore();
      }
    }
  }
  glass(v,layout,low){
    const c=this.c,cx=v.cx,cy=v.cy;
    const half=clamp(Math.min(v.w*.15*layout.wide,v.h*.34*layout.wide),46,145);
    const top=cy-v.r*2.35;
    const pts=[[cx-half*.73,low],[cx-half,top+v.r*.70],[cx-half*.78,top],[cx+half*.78,top],[cx+half,top+v.r*.70],[cx+half*.73,low]];
    poly(c,pts,'rgba(112,185,152,.041)');path(c,pts,'rgba(196,217,185,.38)',1.25);
    path(c,[[cx-half*.95,top+v.r*.83],[cx-half*.75,top+3],[cx-half*.42,top+3]],'rgba(240,235,202,.27)');
    path(c,[[cx+half*.95,top+v.r*.80],[cx+half*.79,top+4]],'rgba(237,238,205,.28)');
    for(const s of [-1,1]){
      const x=cx+s*half*.77;
      poly(c,[[x-3,low],[x-2,low-v.h*.061],[x+2,low-v.h*.073],[x+5,low]],'#39464a');
      path(c,[[x-1,low-v.h*.06],[x+1,low-v.h*.07]],'#9a9f8e');
    }
  }
  chaseHud(game,sight){
    const c=this.c,{gun,bore,ring,r}=sight;
    const tracking=game.lockId!==null,locked=game.lock>=game.lockSeconds;
    if(game.rockets){
      for(let i=0;i<4;i++){
        const a=Math.PI*(.25+i*.5);
        circle(c,bore.x,bore.y,r*game.searchRadius,'rgba(209,237,206,.64)',1,a-.075,a+.075);
      }
      if(!game.night)drawSeeker(c,ring.x,ring.y,r,game.lock/game.lockSeconds,tracking,locked);
    }
    drawGunPipper(c,gun.x,gun.y,r,Boolean(game.inSight(this.v,true)));
  }
  targetArrow(game,cam,v){
    if(game.ground){drawGroundArrow(this.c,game,cam,v);return;}
    if(!game.bots.length)return;
    if(game.raid&&!localContact(game,game.raid.bomber)){
      if(game.raid.onGround)return;
      const fix=project(game.raid.fix,cam,v),c=this.c;
      const ax=fix.visible?fix.x: v.cx+(fix.delta>=0?1:-1)*v.w;
      const x=clamp(ax,v.w*.10,v.w*.90),y=clamp(fix.visible?fix.y:v.cy,v.h*.14,v.h*.71);
      path(c,[[x,y-6],[x+6,y],[x,y+6],[x-6,y],[x,y-6]],'#a4e3de');
      label(c,tr('АВАКС','AWACS')+(fix.visible?'':tr(' · СЗАДИ',' · BEHIND')),x,y+12,'#bbf1e7',8);return;
    }
    const points=game.bots.filter(b=>localContact(game,b)).map(b=>({b,p:project(b,cam,v)}));
    if(!points.length)return;
    const leader=points.find(({b})=>b.runner);
    const shown=({b,p})=>!b.occluded&&insideSight(p,v)&&(!this.external||!game.terrainBetween(cam,b));
    if(leader?shown(leader):points.some(shown))return;
    const {p,b}=leader??points.reduce((a,b)=>Math.abs(a.p.delta)<Math.abs(b.p.delta)?a:b);
    const dx=p.visible?p.x-v.cx:Math.sign(p.delta)*v.w,dy=p.visible?p.y-v.cy:0;
    if(p.visible&&(b.occluded||(this.external&&game.terrainBetween(cam,b)))&&Math.abs(dx)<v.w*.34&&Math.abs(dy)<v.h*.23){
      label(this.c,leader?tr('ВЕДУЩИЙ ЗА РЕЛЬЕФОМ','LEAD BEHIND TERRAIN'):tr('ЦЕЛЬ ЗА РЕЛЬЕФОМ','TARGET BEHIND TERRAIN'),v.cx,v.h*.16,'#ffcf97',8);
      return;
    }
    const k=Math.min((v.w*.43)/(Math.abs(dx)||1),(dy>0?v.h*.245:v.h*.31)/(Math.abs(dy)||1));
    const x=v.cx+dx*k,y=v.cy+dy*k,a=Math.atan2(dy,dx),c=this.c;
    c.save();c.translate(x,y);c.rotate(a);poly(c,[[6,0],[-4,-4],[-2,0],[-4,4]],'#ffbd81');c.restore();
    if(b.duel&&b.blackout>0){
      label(c,tr('БЕЗ СОЗНАНИЯ','G-LOC'),clamp(x,46,v.w-46),y+12,'#ff9977');
      return;
    }
    const word=game.raid?tr('БОМБАРДИРОВЩИК','BOMBER'):leader?tr('ВЕДУЩИЙ','LEAD'):tr(game.lesson?'МИШЕНЬ':'ЦЕЛЬ','TARGET');
    label(c,!p.visible?word+tr(' · СЗАДИ',' · BEHIND'):word,x,y+12,'#ffd097',8);
  }
  hud(game,cam,v,demo,sight){
    const c=this.c,cx=v.cx,cy=v.cy,r=v.r,green=demo?'rgba(200,236,179,.60)':'#c6efad';
    c.save();c.shadowColor='rgba(35,65,46,.75)';c.shadowBlur=0;c.shadowOffsetY=1;
    c.lineWidth=1;
    const deg=headingDegrees(cam.yaw);
    const top=Math.max(14,v.h*.104),step=clamp(v.w*.032,14,26);
    const centerMark=Math.round(deg/5)*5;
    for(let i=-4;i<=4;i++){
      const mark=centerMark+i*5,x=cx+(mark-deg)/5*step, long=(mark%10===0);
      path(c,[[x,top+1],[x,top+(long?6:3)]],green,1);
      if(long)label(c,String((mark+360)%360).padStart(3,'0'),x,top-7,green,12);
    }
    poly(c,[[cx,top+4],[cx-2,top+8],[cx+2,top+8]],green);
    const wing=r*.72;
    c.save();c.translate(cx,cy);c.rotate(-cam.bank);
    for(const i of [-2,-1,1,2]){
      const off=i*r*.95+((cam.pitch-.043)*v.f*.31)%(r*.93);
      const wid=(Math.abs(i)===1 ? .98 : .73)*wing;
      for(const s of [-1,1]){
        const x1=s*r*.67,x2=x1+s*wid;
        path(c,[[x1,off],[x2,off],[x2,off+(i>0?-2:2)]],demo?'rgba(202,232,174,.36)':'rgba(198,239,172,.67)');
      }
    }c.restore();
    const tracking=!demo&&!game.night && game.lockId!==null && game.lock>0;
    const locked=tracking && game.lock>=game.lockSeconds;
    if(!demo && game.mode==='live'&&!game.wingLoss){
      const motion=project({bearing:game.trackYaw,elev:game.pathPitch,range:100},cam,v);
      const mx=motion.x,my=motion.y;
      if(motion.visible&&Math.hypot(mx-cx,my-cy)>9&&Math.abs(mx-cx)<v.w*.25&&my>v.h*.14&&my<v.h*.68){
        const col='#93e2dc';circle(c,mx,my,3,col);path(c,[[mx-8,my],[mx-3,my]],col);
        path(c,[[mx+3,my],[mx+8,my]],col);path(c,[[mx,my-6],[mx,my-3]],col);
      }
    }
    const bx=sight?.bore.x??cx,by=sight?.bore.y??cy;
    const sx=sight?.ring.x??(demo?cx:cx+game.seekX*r),sy=sight?.ring.y??(demo?cy:cy+game.seekY*r);
    const aimRadius=sight?.r??r;
    if(!demo && game.mode==='live' && game.rockets && sight?.bore.visible!==false){
      const guideRadius=r*game.searchRadius;
      for(let i=0;i<4;i++){
        const a=Math.PI*(.25+i*.5);
        circle(c,bx,by,guideRadius,'rgba(200,239,177,.68)',1,a-.11,a+.11);
      }
      const dx=sx-bx,dy=sy-by,offset=Math.hypot(dx,dy);
      if(offset>r*.44&&sight?.ring.visible!==false){
        c.save();c.setLineDash([2,3]);
        path(c,[[bx+dx*3/offset,by+dy*3/offset],[bx+dx*.83,by+dy*.83]],'rgba(223,247,184,.68)');
        c.restore();
      }
    }
    if(!game.night&&((demo&&game.missionId!=='desert')||game.rockets)&&sight?.ring.visible!==false){
      drawSeeker(c,sx,sy,aimRadius,game.lock/game.lockSeconds,tracking,locked);
    }
    if(sight?.gun.visible!==false)drawGunPipper(c,sight?.gun.x??cx,sight?.gun.y??cy,aimRadius,!demo&&Boolean(game.inSight(v,true)));
    if(v.w>275){
      const gap=Math.min(v.w*.294,275),small=v.h<355,w=small?74:90,line=small?13:16;
      const deg=a=>Math.round(a*180/Math.PI)+'°',sys=game.systems;
      const alt=Math.round(game.raid?sortieAltitude(game)/.3048:cam.alt*10);
      const rows=[
        [[Math.round(game.speed)+' KT'],['AOA '+Math.round(game.indicatedAoa)+'°',game.highAoa],
          [decimal(game.gLoad)+' G',game.highG],[tr('ТОПЛ ','FUEL ')+Math.ceil(sys.fuel)+'%',sys.fuel<25]],
        [[alt+' FT'],[tr('КРЕН ','BANK ')+deg(game.bank)],[tr('ТАНГ ','PITCH ')+deg(game.pitch)],
          [game.flapAngle>=3?'FLAP '+Math.round(game.flapAngle)+'°':Math.round(game.speed*101.27*Math.sin(game.pathPitch))+' FPM']]
      ];
      rows.forEach((items,i)=>{
        const x=cx+(i?gap:-gap),y=cy-line*1.5;
        rect(c,x-w/2,y-line*.75,w,line*4.45,'rgba(4,23,27,.60)');
        rect(c,x+(i?-w/2:w/2-2),y-line*.75,2,line*4.45,green);
        items.forEach(([value,alert],j)=>label(c,value,x,y+j*line,alert?'#ff9979':green,(small?11:13)+(j?0:2)));
      });
    }
    if(!demo && game.mode==='live')this.targetArrow(game,cam,v);
    c.restore();
  }
}
