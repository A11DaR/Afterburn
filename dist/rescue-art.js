import {chaseView} from './chase-camera.js?v=tomcat-50';
import {bailout} from './ejection.js?v=pilot-54';
import {drawPilot} from './pilot-art.js?v=pilot-54';
import {clamp,project} from './geometry.js?v=camera-4';
import {cockpitPoint,drawInterceptorJet,drawInterceptContact,contactAxes} from './intercept-art.js?v=pilot-54';
import {drawMissileBurst} from './impact-art.js';

const sat=x=>clamp(x,0,1);
const ease=x=>{const a=sat(x);return a*a*(3-2*a);};
const random=i=>Math.sin(i*153.71+1.17)*.5+.5;
function line(c,x,y,u,v,color,width=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function face(c,color,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function chip(c,x,y,size,turn){
  c.save();c.translate(x,y);c.rotate(turn);
  face(c,'#252932',-size,-size*.4,size,-size*.12,size*.54,size*.47,-size*.63,size*.29);
  face(c,'#aeae9d',-size,-size*.4,size,-size*.12,size*.6,size*.1);
  c.restore();
}
function embers(c,x,y,size,t,side,compact){
  const n=compact?11:22;c.save();c.globalAlpha*=sat((2-t)*1.36);
  for(let i=0;i<n;i++){
    const u=t*(.48+random(i)*1.46),angle=i*2.39996;
    const X=x+size*side*(Math.cos(angle)*u*.66+.12),Y=y+size*(Math.sin(angle)*u*.48+u*u*.36);
    if(i%4===0)chip(c,X,Y,Math.max(1.5,size*(.012+.033*random(i+3))),i+u*6.7);
    else{
      const d=1+random(i)*.65;
      line(c,X,Y,X-Math.cos(angle)*side*size*.048,Y-(Math.sin(angle)*.52+u)*size*.047,
        i%3?'#ffb550':'#fff4af',d);
    }
  }
  c.restore();
}
function smoke(c,at,age,scale,compact){
  c.save();
  const alpha=c.globalAlpha;
  for(let i=compact?10:18;i>=0;i--){
    const lag=i*(compact?.086:.048),u=age-lag;
    if(u<0)continue;
    const p=at(u);
    if(p.visible===false||p.depth<1)continue;
    const x=p.x+scale*.11*lag*Math.sin(i*5+age*2),y=p.y-scale*lag*.25;
    const r=scale*(.065+lag*.17)*(.74+random(i)*.48);
    c.globalAlpha=alpha*(1-lag)*.77;
    c.fillStyle=lag<.18?(i%2?'#ffbf69':'#e36331'):i%2?'#43414a':'#5c5350';
    c.fillRect(Math.round(x-r*.74),Math.round(y-r),r*1.5,r*2);
    c.fillRect(Math.round(x-r),Math.round(y-r*.64),r*2,r*1.32);
  }
  c.restore();
}

export function drawSkinStrike(c,v,jet,fx,reduced){
  const side=fx.side,t=fx.age/fx.ttl;
  const [xAxis,,forward]=jet?.viewAxes??[];
  const x=jet?jet.x+jet.span*(side*.33*xAxis[0]-.1*forward[0]):v.cx+side*v.w*.38;
  const y=jet?jet.y+jet.span*(side*.33*xAxis[1]-.1*forward[1]):v.h*.60;
  const size=jet?.span??v.h*.43;
  c.save();c.globalAlpha*=1-t;
  if(fx.torn&&jet)chip(c,x+side*t*size*.39,y+t*t*size*.65,size*.103,side*t*5);
  for(let i=0;i<(reduced?3:8);i++){
    const t0=Math.max(0,t-.22),speed=(.07+.21*random(i))*size;
    const dx=side*(.83-random(i+fx.seed)),dy=random(i+3)-.34;
    line(c,x+speed*t0*dx,y+speed*t0*(dy+.41*t0),x+speed*t*dx,y+speed*t*(dy+.41*t),
      i%2?'#fff2b4':'#ff9132',i%2?1:1.65);
  }
  c.restore();
}

// Debris keeps the original contact's position and orientation, independently
// of the game object removed from the opponent list on the impact tick.
export function drawFallingContact(c,cam,v,fx,ground,compact,reduced){
  const b=fx.anchor,t=fx.age,side=b.side||1;
  const sn=Math.sin(b.heading),cs=Math.cos(b.heading);
  const travel=u=>b.speed*(1-Math.exp(-u*.76))/.76;
  const location=u=>({x:b.x+sn*travel(u),z:b.z+cs*travel(u),
    alt:b.alt+Math.sin(b.pitch)*travel(u)-13*u*u});
  const wreck=location(t),p=project(wreck,cam,v),impact=project(b,cam,v);
  const size=clamp(v.f*(b.model==='bomber'?57:28)*(b.scale??1)/Math.max(12,p.range),7,226);
  const radius=clamp(v.f*(b.weapon==='gun'?13:20)/Math.max(12,impact.range),12,98);
  if(p.depth>3&&wreck.alt>=ground(wreck.x,wreck.z)&&p.x>-250&&p.x<v.w+250){
    c.save();c.globalAlpha*=sat((fx.ttl-t)*1.8);
    smoke(c,u=>project(location(u),cam,v),t,size,compact);
    const pose={...wreck,heading:b.heading+side*t*.15,bank:b.bank+t*side*(reduced?.42:1.86),pitch:b.pitch-.67*t};
    drawInterceptContact(c,p.x,p.y,size,0,0,b.model,0,{viewAxes:contactAxes(pose,cam),
      powered:false,scars:b.scars,breakup:t*(b.weapon==='gun'?.79:1.25),compact:true,reduced});
    c.restore();
  }
  if(impact.depth>1){
    drawMissileBurst(c,impact.x,impact.y,radius,t/1.67,fx.seed,reduced);
    embers(c,impact.x,impact.y,radius,t,side,compact);
  }
}


export function drawBreakup(c,v,jet,p,impact,t,night,compact,reduced){
  const hand=impact.side||1,size=Math.min(v.h*.43,v.w*.34);
  const x=v.cx,y=v.h*.55;
  const at=u=>({x:x+hand*size*(.21*u+.082*u*u),y:y+size*(.045*u+.35*u*u)});
  const pos=at(t),span=size/(1+t*.46);
  smoke(c,at,t,size*.91,compact);
  if(pos.y<v.h+span*1.7){
    c.save();c.translate(pos.x,pos.y);c.rotate(hand*t*(reduced?.19:1.82));
    drawInterceptorJet(c,{...jet,x:0,y:0,span,scars:p.scars,wingSweep:p.wingSweep,
      gear:p.gearPose,breakup:t,powered:false,night,compact,reduced,time:t},p.modelId);
    c.restore();
  }
  drawMissileBurst(c,x,y,size*(impact.cause==='missile'?.79:.58),t/1.68,17,reduced);
  embers(c,x,y,size,t,hand,compact);
}

const mix=(a,b,t)=>a+(b-a)*t;
const phase=(age,start,end)=>ease((age-start)/(end-start));

// The rescue camera pans up with the seat and levels out as the lines tighten.
// It has its own subject so it never steers or moves the actual flight.
export function escapeView(p,v,reduced,mobile){
  const e=p.escape,t=e.age,k=reduced?.23:1;
  const aim=phase(t,.12,1.23),drift=phase(t,1.1,bailout.safe);
  const rise=k*(9*aim-3*drift),travel=k*e.pace*13*(1-Math.exp(-t*.75));
  const x=p.x+Math.sin(p.yaw)*travel,z=p.z+Math.cos(p.yaw)*travel;
  const alt=Math.max(p.alt+rise,p.cameraHeightAt(x,z)+3);
  const pitch=k*(.115*aim-.146*phase(t,1.45,3.83)+.044*Math.sin(t*1.62)*drift);
  const anchor={x,z,alt,yaw:p.yaw,pitch,pathPitch:pitch,bank:0,baseBank:0,speed:p.speed,modelId:p.modelId};
  const chase=chaseView(anchor,v,p.cameraHeightAt,true,0,1.01+k*(.22*aim+.24*drift),0,mobile);
  chase.subject={x,z,alt,heading:p.yaw,pitch:clamp(e.pitch,-.43,.43)-.18*aim,
    bank:e.roll+.39*e.side*aim};
  return chase;
}

function puff(c,x,y,r,opacity,night){
  c.save();c.globalAlpha*=opacity;
  c.fillStyle=night?'#726d87':'#a4a3ab';
  c.fillRect(x-r*.86,y-r*.68,1.72*r,r*1.39);
  c.fillRect(x-r*.61,y-r*.9,1.22*r,r*1.78);
  c.fillStyle=night?'#aaa4b6':'#eeeae0';
  c.fillRect(x-r*.69,y-r*.68,1.09*r,.56*r);
  c.fillRect(x-r*.4,y-r*.82,.87*r,r*.27);
  c.restore();
}

function releaseGlass(c,p,jet,socket,ax,ay,span,night,compact,reduced){
  const t=p.escape.age;
  if(t>1.69)return;
  const kick=1-Math.exp(-t*4.1);
  const x=ax-span*(.42*t+.34*t*t),y=ay+span*(-.63*kick+.37*t*t);
  const size=span/(1+t*.46);
  c.save();c.globalAlpha*=sat((1.69-t)*2.6);
  c.translate(x,y);c.rotate(-t*(reduced?1.2:4.47));
  if(p.modelId==='bomber'){
    const a=size*.062;
    face(c,'#263e4d',-a,-a*.46,a,-a*.46,a*.85,a*.4,-a,a*.3);
    face(c,'#a5bac1',-a,-a*.46,a,-a*.46,a*.76,.08*a,-a,.01*a);
  }else{
    // Reuse only the detached mesh section. Its pivot follows the actual
    // cockpit, including the long canopies and swept-wing aircraft.
    drawInterceptorJet(c,{...jet,x:-socket.x*size,y:-socket.y*size,span:size,
      powered:false,glassOnly:true,night,compact,reduced},p.modelId);
    if(!reduced&&t<1.15){
      const glint=Math.pow(Math.max(0,Math.cos(t*12-2.8)),6);
      c.globalAlpha*=glint;
      line(c,-size*.061,-size*.017,size*.028,-size*.025,'#def8ff',1.4);
      line(c,-size*.018,-size*.035,-size*.018,0,'#fffef2',1);
    }
  }
  c.restore();
}
function launchCloud(c,index,h,t,origin,pilot,night,compact,reduced){
  const dt=t-bailout.launch;
  if(dt<-.2||dt>1.85)return;
  const n=compact||reduced?12:27;
  for(let i=0;i<n;i++){
    const s=i/(n-1),a=dt+.15-s*.54;
    if(a<0||a>1.36)continue;
    const w=random(index+i),l=random(i+6),col=.7+random(i+22)*.3;
    const x=mix(origin.x,pilot.x,ease(s))+(w-.5)*h*(.039+.13*a)-a*h*.073;
    const y=mix(origin.y,pilot.y,Math.pow(s,1.46))+(l-.5)*h*(.08+.07*a)+h*(.05+a*.081);
    puff(c,x,y,h*(.007+.036*a+.016*w),(.97-s*.53)*(1-a/1.36)*col,night);
  }
  if(!reduced&&dt<.55)for(let i=0;i<22;i++){
    const a=dt+.15-.24*random(i);if(a<0)continue;
    const dx=(random(i+14)-.53)*.53*h,dy=(random(i*2.3)-.29)*.32*h;
    const x=origin.x+a*dx,y=origin.y+a*(dy+.51*h*a);
    c.save();c.globalAlpha*=sat((.54-a)*3.2);
    line(c,x,y,x+.044*dx,y+.04*(dy+a*h),i%2?'#ffd675':'#fff5bf',1.34);c.restore();
  }
}
export function drawEscape(c,v,jet,p,night,compact,reduced){
  const e=p.escape,t=e.age,elapsed=Math.max(0,t-bailout.launch),k=reduced?.32:1;
  const h=Math.min(v.h,v.w*1.12),span=Math.min(v.w*.54,h*.77);
  const socket=cockpitPoint(p.modelId,jet.viewAxes);
  const start={x:v.cx+Math.min(span*.21,v.w*.09),y:v.h*.534};
  const rise=1-Math.exp(-elapsed*4.4);
  const seatOut=phase(t,bailout.detach,1.99);
  const full=phase(t,bailout.inflate,bailout.open);
  const drift=phase(t,2.65,bailout.safe);
  const follow=phase(t,.39,1.55);
  const zoom=phase(t,.37,1.43);
  const crosswind=e.wind*.077*drift;
  // Absorb the opening shock at the end of the line stretch, then damp it.
  const u=Math.max(0,t-2.68),snap=Math.sin(9*u)*Math.exp(-u*2.7);
  const offset=.021*k*Math.sin(t*2.56+e.seed)*full;
  const px=mix(start.x,v.cx,follow)+h*(crosswind+offset-.041*rise*(1-follow));
  const py=start.y+h*(-.218*rise+.269*phase(t,.7,2.39)+.055*full+.06*drift-k*.046*snap);
  const pilotSize=h*(.00218+.00273*zoom-.00177*phase(t,1.71,2.94)-.00026*drift);
  const away=Math.max(0,t-.24);
  const path=age=>{
    const a=Math.max(0,age-.24);
    return {x:start.x+span*(a*a*.196*e.pace+a*.048),y:start.y+span*(a*.069+.163*a*a)};
  };
  const origin=path(t),bank=away*away*(e.burning?.52:.254)*k;
  const size=span/(1+away*away*.41);
  c.save();
  if(away<3.46){
    if(e.burning||p.hull<50)smoke(c,path,t,size*.53,compact);
    c.save();c.translate(origin.x,origin.y);c.rotate(bank);
    c.globalAlpha*=sat((3.46-away)*1.9);
    drawInterceptorJet(c,{...jet,x:-socket.x*size,y:-socket.y*size,span:size,scars:p.scars,wingSweep:p.wingSweep,
      gear:p.gearPose,ejected:true,rounds:p.rockets,showMounts:true,powered:p.enginePowered,night,compact,
      onFire:e.burning,reduced,throttle:p.throttle,time:p.time+t,dayLights:true,flapAngle:p.flapAngle},p.modelId);
    // Dark well stays on the abandoned aircraft.
    const a=size*.054;
    face(c,'#162631',-a*1.6,.11*a,-a*.88,-.4*a,a,-a*.25,a*1.34,.15*a,.22*a,.4*a);
    line(c,-a*1.45,a*.09,a*1.35,a*.19,night?'#637283':'#aebcbb',1.35);
    c.restore();
  }
  launchCloud(c,e.seed,h,t,origin,{x:px,y:py},night,compact,reduced);
  const pose=clamp(Math.sin(e.roll),-1,1)*.33*(1-seatOut);
  drawPilot(c,px,py,pilotSize,e,pose,night,compact,reduced);
  releaseGlass(c,p,jet,socket,start.x,start.y,span,night,compact,reduced);
  c.restore();
}
