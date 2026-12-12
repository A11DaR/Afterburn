// Pixel cut-outs are articulated around the hips, shoulders and knees.
// All animation uses the simulation age so pausing freezes every piece.
import {bailout} from './ejection.js?v=pilot-54';

const mix=(a,b,t)=>a+(b-a)*t;
const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const u=unit(x);return u*u*(3-2*u);};
const phase=(x,a,b)=>smooth((x-a)/(b-a));
function shape(c,colour,...xy){
  c.fillStyle=colour;c.beginPath();c.moveTo(xy[0],xy[1]);
  for(let j=2;j<xy.length;j+=2)c.lineTo(xy[j],xy[j+1]);
  c.closePath();c.fill();
}
function stroke(c,col,width,...xy){
  c.beginPath();c.moveTo(xy[0],xy[1]);
  for(let k=2;k<xy.length;k+=2)c.lineTo(xy[k],xy[k+1]);
  c.lineWidth=width;c.strokeStyle=col;c.stroke();
}
function box(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
const ink='#101c28',rim='#9eaba9',strap='#d6b479',metal='#526675';

function seat(c,t,apart,k,night){
  const dt=Math.max(0,t-bailout.detach);
  if(dt>1.27)return;
  c.save();c.translate(-2-dt*(40+22*dt),-2+7*dt+117*dt*dt);
  c.rotate(-.14-dt*(1.07+1.88*k));c.globalAlpha*=1-phase(dt,.84,1.25);
  const s=1-dt*.28;c.scale(s,s);
  const r=(x,y,w,h,col)=>box(c,x,y,w,h,col);
  r(-10,-25,16,34,ink);r(-11,-22,3,28,metal);
  r(-9,-27,14,10,ink);r(-8,-26,12,8,'#52636a');r(-6,-24,9,5,'#293947');
  r(-9,-27,13,1,rim);
  for(let i=0;i<4;i++)r(-9+3*i,-26,1.5,2,'#f3bb4e');
  r(-8,-16,13,16,'#36434b');r(-6,-15,10,15,'#665f4b');
  for(let j=0;j<3;j++)r(-5,-13+j*4,9,2,'#897a58');
  r(-10,0,23,7,ink);r(-8,0,20,3,'#4b5b60');r(-8,4,19,1,rim);
  r(-12,-14,3,17,ink);r(-11,-13,1,15,rim);r(-10,-9,3,1,'#de7134');
  r(-7,7,5,4,ink);r(1,7,5,4,ink);r(-7,8,5,1,rim);r(1,8,5,1,rim);
  if(apart>.2)for(const side of [-1,1]){
    stroke(c,'#282e2d',1.7,0,-18,side*5,-11,side*4,-3,side*9,1);
    stroke(c,strap,.7,0,-18,side*5,-11,side*4,-3,side*9,1);
  }
  const ignition=t-bailout.launch;
  if(ignition>=0&&ignition<.63){
    const h=(32+4*Math.sin(t*57)*k)*(1-phase(ignition,.26,.63));
    c.save();c.globalAlpha*=.38;
    shape(c,night?'#fa6d35':'#f78335',-10,8,9,8,3,16+h,-3,16+h);
    c.restore();
    for(const x of [-4.5,3.5]){
      shape(c,'#ef7335',x-2.5,10,x+2.7,10,x+1,10+h*.81,x-.8,11+h);
      shape(c,'#ffdc82',x-2,10,x+2,10,x+.5,10+h*.66,x-1,10+h*.75);
      r(x-1,10,2,h*.4,'#fffde1');
    }
  }
  c.restore();
}

function helmet(c,t,night,front){
  c.save();c.translate(1.6-front*1.6,-19);
  c.rotate(.065+.16*Math.sin(t*4.5)*phase(t,1.24,1.56)*(1-phase(t,2,2.9)));
  const r=(x,y,w,h,col)=>box(c,x,y,w,h,col);
  shape(c,ink,-6,-4,-3,-7,3,-7,6,-4,6,2,3,6,-3,6,-6,2);
  shape(c,night?'#c9d6c8':'#eae6cb',-5,-4,-3,-6,3,-6,5,-4,5,2,2,4,-3,4,-5,2);
  r(-4,-5,6,1,'#fffae4');r(-5,-4,10,1,'#a7aaa0');
  r(-2,-6,2,3,'#df552f');r(-1,-6,1,2,'#ffad53');
  const x=-2.4-front*1.5;
  shape(c,ink,x,-3,5.6,-3,5.7,1,2,2,x,1);
  shape(c,'#285673',x+.5,-2.5,5,-2.5,4.6,.1,x+1,.5);
  r(x+1,-2,4.5,.8,'#6accda');r(x+1.5,-2.4,1,1.5,'#e3faff');
  r(-5.8,-1.6,2.4,4,'#455865');r(-5.3,-1,1.2,1.8,rim);
  shape(c,'#1d333b',.6,1,4,.4,5.3,3.2,3.7,5,.8,4);
  r(2,1.5,2,1,'#699096');
  // The mask hose runs down the chest.
  stroke(c,ink,1.6,3,4,5,6,4,9,1.4,10.2);
  stroke(c,'#8d9a91',.6,3,4,4.6,6,3.9,8);
  c.restore();
}
function leg(c,side,separate,t,motion){
  const kick=motion*Math.sin(t*4.6+side*1.2)*separate;
  const x=side*3,kx=mix(9+side*2,side*4.5+1.3*kick,separate),ky=mix(2+side,9,separate);
  const fx=mix(12+side*2,side*5+2.6*kick-2,separate),fy=ky+8.3-.76*kick;
  const suit=side>0?'#6d795a':'#465842';
  stroke(c,ink,6.7,x,0,kx,ky,fx,fy);
  stroke(c,suit,4.6,x,0,kx,ky,fx,fy);
  stroke(c,'#9b9c6b',1,x+1,0,kx+1,ky);
  box(c,kx-2.6,ky-2,5.2,3.8,'#293e3d');box(c,kx-1.3,ky-1.6,3,1.2,'#738575');
  box(c,fx-2.4,fy-1.9,5.2,4,ink);box(c,fx-2,fy+.7,7,2.5,ink);
  box(c,fx-.8,fy+.5,4,.8,'#667269');
}
function arm(c,side,separate,pull,t,motion){
  const float=separate*(1-pull);
  const endX=mix(4+side*2,side*8.6,pull)+side*float*9;
  const endY=mix(-3,-16,pull)-float*(4+2*motion*Math.sin(t*6+side));
  const elbow=side*(7.8+float*4+pull*1.7);
  const jointY=-5-pull*2;
  stroke(c,ink,5.5,side*4.6,-12,elbow,jointY,endX,endY);
  stroke(c,side>0?'#809066':'#56694f',3.5,side*4.6,-12,elbow,jointY,endX,endY);
  box(c,side*6-1.6,-11,3.2,2,'#ea8848');
  box(c,endX-2,endY-2,4,4.8,ink);box(c,endX-1.3,endY-1.1,2.5,1.6,'#63573e');
}
function aviator(c,t,apart,pull,k,night){
  c.lineJoin='round';c.lineCap='round';
  const r=(x,y,w,h,col)=>box(c,x,y,w,h,col);
  leg(c,-1,apart,t,k);
  r(-8,-14,9,15,ink);r(-7,-13,7,12,'#3e504c');r(-8,-10,2,2,'#d87742');
  arm(c,-1,apart,pull,t,k);
  shape(c,ink,-6,-13,-3,-17,4,-16,7,-12,6,1,0,4,-6,1);
  shape(c,'#5c734d',-5,-12,-2,-15,4,-14,6,-12,5,.4,-4,1);
  r(-3,-11,6,8,'#354839');r(-2,-10,4,2,'#859060');
  leg(c,1,apart,t,k);
  for(const s of [-1,1]){
    stroke(c,'#263037',2.9,s*4,-14,s*2.2,-5,s*4.8,.7);
    stroke(c,strap,1.45,s*4,-14,s*2.2,-5,s*4.8,.7);
    r(s*3.3-1,-11,2,2,rim);
  }
  r(-5,-4,11,2.5,'#222d2c');r(-1.5,-4,3,2.4,'#d4d6be');r(-.8,-3.4,1.4,1.2,ink);
  arm(c,1,apart,pull,t,k);
  helmet(c,t,night,apart);
}

function extractor(c,t,k){
  if(t<bailout.drogue||t>2.97)return;
  const f=phase(t,bailout.drogue,2.13),up=phase(t,2.04,2.9);
  const x=-6-23*Math.sin(f*Math.PI*.92)*(1-up)+5*k*Math.sin(7*t);
  const y=-16-f*89-up*65;
  const radius=11*phase(t,1.66,1.99)*(1-up*.32);
  c.save();c.globalAlpha*=1-phase(t,2.55,2.97);
  stroke(c,'#34434b',1.08,-4,-11,x*.8-6*(1-up),y*.55,x,y+radius);
  stroke(c,'#cfbe95',.47,-4,-11,x*.8-6*(1-up),y*.55,x,y+radius);
  c.translate(x,y);c.rotate((1-f)*-.66+.12*k*Math.sin(5*t));
  for(let i=-2;i<=2;i++)stroke(c,ink,.59,i*radius*.5,0,0,radius);
  for(let i=-2;i<2;i++){
    const a=i*.5,b=a+.5;
    shape(c,i%2?'#fff3cf':'#ed7443',radius*a,0,radius*a,-.64*radius*Math.sqrt(1-a*a),
      radius*b,-.64*radius*Math.sqrt(1-b*b),radius*b,0);
  }
  c.restore();
}

const fabricDay=[
  ['#983e2e','#c64c29','#ee682f','#ff9046','#ffd675'],
  ['#9f9282','#cdbda4','#e7dcc0','#fff2cf','#fffbe6']
];
const fabricNight=[
  ['#713442','#aa4033','#d05534','#e3794c','#ffc186'],
  ['#5e7080','#8a9dad','#b4c2c7','#d3dbd4','#f1eee0']
];

// Draw curved panels from the crown down to a scalloped lip. The centre
// catches air before the sides, followed by a short elastic overshoot.
function canopy(c,t,wind,k,night,compact){
  if(t<bailout.lines)return;
  const draw=phase(t,bailout.lines,2.57),fill=phase(t,bailout.inflate,3.14);
  const j=Math.max(0,t-2.97),flex=Math.sin(j*9.9)*Math.exp(-2.1*j)*k;
  const billow=1+.036*flex+.008*k*Math.sin(4.6*t)*fill;
  const depth=6+57*fill+9*Math.sin(fill*Math.PI)-3*flex;
  const width=(3.8+86*fill)*billow;
  const top=-27-103*draw-36*fill+2.8*flex;
  const base=top+depth;
  const centre=(1-draw)*-9+wind*6*fill+1.5*k*Math.sin(3*t);
  const palette=night?fabricNight:fabricDay;
  const n=14,points=[];
  for(let i=0;i<=n;i++){
    const u=2*i/n-1,a=u*Math.PI*.5,bow=Math.cos(a);
    const x=Math.sin(a),w=k*1.24*Math.sin(6.7*t+i*1.4)*fill;
    points.push({x,cap:base-depth*bow,rim:base+5.6*bow+w,shade:x>.69?1:x<-.46?3:2});
  }
  c.save();c.translate(centre,0);
  // Rear row of cords and the shaded underside.
  c.globalAlpha*=draw;
  shape(c,night?'#323640':'#714037',-width,base,0,base-10*fill,width,base,0,base+4.3*fill);
  for(let i=0;i<=n;i++){
    const q=points[i],side=i<n/2?-1:1,x=q.x*width;
    const Y=-27-14*draw,X=side*11-centre;
    const bow=(1-draw)*k*Math.sin(i*.84+t*9)*9;
    if(i%2===0&&!compact)stroke(c,night?'#929395':'#625950',.52,X,Y,x*.92,base-6*fill);
    const edge=i===0||i===n;
    stroke(c,night?'#babab0':'#344248',edge?1.26:.81,
      X,Y,mix(X,x,.5)+bow,mix(Y,q.rim,.5),x,q.rim);
    if(edge||i%4===1)stroke(c,night?'#f0d8aa':'#ecdcbb',.46,X+.4,Y,x+.45,q.rim);
  }
  for(const side of [-1,1]){
    const x=side*11-centre,y=-27-14*draw;
    stroke(c,ink,2.33,side*4-centre,-12,side*8.6-centre,-16,x,y);
    stroke(c,strap,1.02,side*4-centre,-12,side*8.6-centre,-16,x,y);
    box(c,x-1.3,y,2.6,1.9,rim);
  }
  // The packed canopy is drawn up the centre of the lines.
  if(fill<.32){
    for(let i=-1;i<=1;i++){
      stroke(c,i?'#873f2c':'#f5ab59',2.5,i*2,top,i*3,base+9*(1-fill));
    }
  }
  for(let i=0;i<n;i++){
    const l=points[i],r=points[i+1],a=l.x*width,b=r.x*width;
    const mid=(a+b)/2,topY=(l.cap+r.cap)*.5-Math.min(2.3,(b-a)*.12);
    const hem=(l.rim+r.rim)*.5-3.4*fill;
    const colour=palette[Number([2,3,6,7,10,11].includes(i))];
    const light=l.shade;
    // Each gore has a lit ridge, a shaded fold and a separate hem.
    shape(c,colour[light],a,l.cap,mid,topY,b,r.cap,b,r.rim,mid,hem,a,l.rim);
    shape(c,colour[light-1],b,r.cap,mix(b,mid,.42),mix(r.cap,r.rim,.38),
      mix(b,mid,.69),mix(r.rim,hem,.34),b,r.rim);
    shape(c,colour[light+1],a,l.cap,mid,topY,mix(a,mid,.42),mix(l.cap,l.rim,.62),a,l.rim);
    if(!compact&&fill>.3){
      stroke(c,colour[light+1],.71,a,l.cap,mid,topY,b,r.cap);
      stroke(c,colour[0],.58,a,l.cap,a,l.rim);
    }
    stroke(c,colour[0],1.25,a,l.rim,mid,hem,b,r.rim);
    if(fill>.54)box(c,a-1,l.rim-2.1,2.1,2.4,colour[0]);
  }
  if(fill>.44){
    box(c,-8,top-.55,16,1.8,'#655350');box(c,-5,top+.4,10,1.5,'#302e38');
    stroke(c,'#efd7a5',.85,-8,top+1,-4,top+2,4,top+2,8,top+1);
  }
  c.restore();
}

export function drawPilot(c,x,y,scale,e,pose,night,compact,reduced){
  const t=e.age,k=reduced?.14:1;
  const apart=phase(t,bailout.detach,1.79),pull=phase(t,1.96,2.64);
  const inSeat=1-apart;
  const dt=Math.max(0,t-2.68),swing=k*(.173*Math.sin(5.3*dt)*Math.exp(-1.19*dt)
    +(.041+e.gust*.014)*Math.sin(t*3.3)*pull);
  const angle=pose+inSeat*(-.14+.15*k*Math.sin(t*4.8))
    +apart*(1-pull)*k*.29*Math.cos(5*t)+swing+e.wind*.11*pull;
  c.save();c.translate(x,y);c.scale(scale,scale);
  // At release the pilot swings about the risers rather than the feet.
  const pivot=46*pull;
  c.translate(0,-pivot);c.rotate(angle);c.translate(0,pivot);
  seat(c,t,apart,k,night);
  extractor(c,t,k);
  canopy(c,t,e.wind,k,night,compact);
  aviator(c,t,apart,pull,k,night);
  if(night&&t>bailout.open){
    const blink=unit(1-Math.abs((t*1.55)%1-.3)*9);
    c.globalAlpha*=blink;box(c,-7,-10,3,2,'#94ffc8');c.globalAlpha*=.31;box(c,-9,-12,7,6,'#6df8b5');
  }
  c.restore();
}
