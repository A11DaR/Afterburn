import {clamp,project} from './geometry.js?v=camera-4';
import {drawInterceptorJet,drawInterceptContact,contactAxes} from './intercept-art.js?v=rescue-53';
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

// Units in this routine scale with the pilot. The lines pull taut before
// the canopy fills. Its outer panels lag the centre and swing in the wind.
function pilot(c,t,open,scale,reduced){
  c.save();c.scale(scale,scale);
  const block=(x,y,w,h,colour)=>{c.fillStyle=colour;c.fillRect(x,y,w,h);};
  const sway=reduced?0:Math.sin(5*t)*.08*open;
  c.rotate(sway);
  const lift=ease((t-.68)/.4);
  if(lift>0){
    const width=2+45*open,top=-8-34*lift-22*open;
    const height=5+22*open;
    const bottom=u=>top+height+(1-u*u)*1.8;
    for(let j=-4;j<=4;j++)line(c,j*width/4,bottom(j/4),Math.sign(j)*3,-3,'#2d3741',.78);
    for(let j=-4;j<4;j++){
      const l=j/4,r=(j+1)/4,m=(l+r)/2;
      const arc=u=>top+height*(1-Math.sqrt(1-u*u));
      const x=l*width,y=r*width,b=bottom(l),d=bottom(r);
      c.beginPath();c.moveTo(x,b);c.lineTo(x,arc(l));c.quadraticCurveTo(m*width,2*arc(m)-(arc(r)+arc(l))*.5-1.6,y,arc(r));
      c.lineTo(y,d);c.quadraticCurveTo(m*width,(b+d)*.5-4*open,x,b);
      const dark=(j<0?-j:j+1)%2;
      c.fillStyle=dark?(j<0?'#fff3ca':'#dddbbc'):(j<0?'#ff8247':'#d65435');
      c.fill();c.strokeStyle='#6e4539';c.lineWidth=.56;c.stroke();
      if(open>.2)line(c,x,arc(l),x,b-1,dark?'#bc9873':'#9c4539',.65);
    }
  }
  // Upright seat and separation.
  const away=ease((t-.46)/.68);
  if(away<1){
    c.save();c.translate(away*36,away*84);c.rotate(away*2.4);c.globalAlpha*=1-away;
    block(-6,-8,12,17,'#202932');block(-5,-6,10,10,'#667981');block(-7,5,14,4,'#46535a');
    if(t<.43){
      const h=19*(1-t/.43);
      face(c,'#ff8535',-4,9,0,9+h,4,9);block(-2,9,4,h*.60,'#fff5ac');
    }
    c.restore();
  }
  const kick=reduced?0:Math.sin(t*8)*open*1.6;
  line(c,-1,5,-3+kick,12,'#182830',3.7);line(c,2,5,4+kick,11,'#223039',3.7);
  for(const s of [-1,1]){
    line(c,s*2,-2,s*5,-1-5*open,'#182a31',3);block(s*5-1,-3-5*open,2,2,'#392f29');
  }
  block(-4,-5,8,12,'#172830');block(-3,-5,6,10,'#586855');
  block(-3,-3,1,7,'#d3bb78');block(2,-3,1,7,'#d3bb78');block(-3,4,6,1,'#ae8456');
  block(-3.6,-10,7.2,6,'#212d34');block(-3,-11,6,2,'#f8f2d3');block(-4,-10,8,2,'#dfdabc');
  block(-2,-8,5,2,'#2b474e');block(-1,-8,3,.85,'#9bd8d6');
  c.restore();
}

export function drawEscape(c,v,jet,p,night,compact,reduced){
  const e=p.escape,t=e.age,a=e.seatAge,evac=a!=null,hand=e.side||1;
  const size=Math.min(v.h*.43,v.w*.34),broken=e.destroyed;
  const x=v.cx,y=v.h*.55;
  const at=u=>({x:x+hand*size*(.21*u+.082*u*u),y:y+size*(.045*u+.35*u*u)});
  const pos=at(t),span=size/(1+t*.46);
  const scale=clamp(v.h/270,.8,3.9);
  c.save();
  if(broken||p.engineFire||p.wingLoss)smoke(c,at,t,size*.91,compact);
  if(pos.y<v.h+span*1.7){
    c.save();c.translate(pos.x,pos.y);c.rotate(hand*t*(reduced?.19:broken?1.82:.65));
    drawInterceptorJet(c,{...jet,x:0,y:0,span,scars:p.scars,wingSweep:p.wingSweep,gear:p.gearPose,
      wingLoss:p.wingLoss,breakup:broken?t:0,ejected:evac,rounds:p.rockets,showMounts:!broken,
      powered:!broken&&p.enginePowered,night,compact,reduced,time:t,throttle:p.throttle},p.modelId);
    c.restore();
  }
  if(broken){
    drawMissileBurst(c,x,y,size*(e.cause==='missile'?.79:.58),t/1.68,17,reduced);
    embers(c,x,y,size,t,hand,compact);
    // The separated cockpit section remains under the rescue camera.
    if(!evac&&t>.32){
      c.save();c.globalAlpha*=ease((t-.32)/.42);c.translate(x,y);c.rotate(.14*hand*t);
      face(c,'#242c35',-size*.069,0,-size*.04,-size*.061,size*.038,-size*.068,size*.065,0,0,size*.044);
      face(c,'#8eb4b7',-size*.046,0,-size*.034,-size*.055,size*.027,-size*.05,size*.04,0);
      c.restore();
    }
  }
  if(evac){
    if(a<1.34){
      c.save();c.translate(x-hand*size*(.065+a*.92),y+size*(a*a*.81-.75*a));c.rotate(hand*6*a);
      const w=size*.071;
      face(c,'#252f3a',-w,0,-w*.65,-w*.76,w*.61,-w*.58,w,0,w*.84,w*.16,-w*.91,w*.16);
      face(c,'#9ac5c8',-w*.89,-1,-w*.55,-w*.68,w*.51,-w*.54,w*.8,-1);
      c.restore();
    }
    const open=ease((a-1.02)/.49),wind=clamp((p.weather?.windX??0)*.014,-.05,.05);
    const px=x+v.w*(wind*a*.53+(reduced?0:.013*Math.sin(3.2*a)*open));
    const py=y+v.h*(-.255*(1-Math.exp(-5*a))+.259*ease((a-.48)/1.22)+.046*open*(a-1.4));
    c.translate(px,py);
    if(!reduced&&a<.49){
      for(let i=0;i<10;i++){
        const k=random(i)*a;
        c.fillStyle=i%2?'#ffab4b':'#fff5c3';
        c.fillRect(k*(i%2?1:-1)*size*.16,scale*11+k*size*.58,2,3);
      }
    }
    pilot(c,a,open,scale*(.86+.15*open),reduced);
  }
  c.restore();
}
