import {cameraAxes,clamp,project} from './geometry.js?v=camera-4';
import {fillFace,paintNumber} from './intercept-scenery.js?v=altitude-48';
import {deckHalfWidth} from './landing.js?v=altitude-48';
import {daylight} from './daylight.js?v=altitude-48';
import {random32} from './coastal-art.js?v=tomcat-39';

export function oceanArt(base){
  const n=base.heights.length,terrain=new Uint8Array(n),ripple=new Uint8Array(n),fog=base.fog.slice();
  for(let z=0,i=0;z<1024;z++)for(let x=0;x<1024;x++,i++){
    const swell=Math.sin((x+2*z)*Math.PI/32)+.70*Math.cos((3*x-z)*Math.PI/64);
    const chop=Math.sin((x*3+z)*Math.PI/16)*Math.cos((x-z*3)*Math.PI/32);
    const swellTip=Math.max(0,swell-.83);
    terrain[i]=69+Math.round(swell*2+chop*1.25+swellTip*2.5);
    ripple[i]=Math.round(124+swell*36+chop*32);
  }
  for(let distance=0;distance<32;distance++)for(let i=0;i<16;i++){
    const t=distance/31,level=(i-2)/13;
    const r=Math.round((19+123*level)*(1-t)+135*t);
    const g=Math.round((52+139*level)*(1-t)+159*t);
    const b=Math.round((72+127*level)*(1-t)+172*t);
    fog[distance*96+64+i]=(255<<24)|(b<<16)|(g<<8)|r;
    const glint=i/15,red=Math.round(81+161*glint),green=Math.round(107+100*glint),blue=Math.round(123+47*glint);
    fog[distance*96+80+i]=(255<<24)|(blue<<16)|(green<<8)|red;
  }
  return {...base,...daylight('patrol'),terrain,fog,heights:new Uint8Array(n),ripple};
}

function makeCarrier(){
  const deck=[],hull=[],island=[];
  const add=(layer,colour,points)=>layer.push({colour,points});
  const slab=(colour,x0,z0,x1,z1,y=.025)=>add(deck,colour,[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]]);
  const outline=[[-1,0],[1,0],[1,8],[1,96],[1,116],[-1,116],[-1,96],[-1,8]];
  const top=outline.map(([s,z])=>[s*deckHalfWidth(z),0,z]);
  const hullLip=top.map(([x,y,z])=>[x*.66,y-2.3,z*.96+2]);
  const waterline=hullLip.map(([x,y,z])=>[x*.78,y-3.35,z*.98+.8]);
  const belt=top.map(([x,y,z],i)=>[x*.88+hullLip[i][0]*.12,y-.38,z*.88+hullLip[i][2]*.12]);
  for(let i=0;i<top.length;i++){
    const j=(i+1)%top.length;
    add(hull,i%2?'#69777d':'#89969b',[top[i],top[j],belt[j],belt[i]]);
    add(hull,i%2?'#424e56':'#62727a',[belt[i],belt[j],hullLip[j],hullLip[i]]);
    add(hull,i%2?'#303e48':'#445661',[hullLip[i],hullLip[j],waterline[j],waterline[i]]);
  }
  add(deck,'#535e66',top);
  for(let z=8;z<108;z+=8){
    const width=deckHalfWidth(z+6)-.2;
    slab(z%16===0?'#505b63':'#576169',-width,z,width,z+7.9,.005);
  }
  const random=random32(6145);
  for(let i=0;i<68;i++){
    const z=4+random()*106,wide=deckHalfWidth(z)-1.2,x=(random()-.5)*2*wide;
    const grey=i%3?'#46545b':'#6b777a';
    slab(grey,x,z,x+.18+random()*.13,z+.12+random()*.50,.009);
  }
  for(const side of [-1,1])for(const x of [-8.5,-3.8]){
    for(const z of [17,23,32,43,54,63]){
      const width=.12+random()*.08;
      slab('#373f46',x+side*.77-width,z,x+side*.77+width,z+4+random()*6,.018);
    }
  }
  for(const side of [-1,1]){
    for(let z=6;z<100;z+=9){
      const edge=side*(deckHalfWidth(z)-.7);
      slab('#c5b697',edge-.15,z,edge+.15,z+2.9);
    }
    const edge=-6+side*7.3;
    slab('#f0dfba',edge-.12,7,edge+.12,79);
    for(let z=5;z<=73;z+=7.5)slab('#eff3cc',edge-.24,z,edge+.24,z+.42,.033);
  }
  for(let z=2.4;z<82;z+=6.8)slab('#ddd6b7',-6.17,z,-5.83,z+3.3);
  for(const z of [23,30,37,44])slab('#362e30',-13,z,1,z+.20,.06);
  for(const side of [-1,1]){
    for(let z=9;z<111;z+=6){
      const x=side*(deckHalfWidth(z+.2)-.46);
      slab('#34454b',x-.21,z,x+.21,z+.59,.018);
      slab(side<0?'#b1d8c5':'#e1c080',x-.08,z+.12,x+.08,z+.40,.025);
    }
  }
  for(const x of [3.9,5.9]){
    slab('#35454e',x-.14,10,x+.29,86,.035);
    slab('#aec3bf',x,10,x+.11,86,.043);
    for(let z=17;z<86;z+=4.2)slab('#63777a',x-.15,z,x+.28,z+.09,.047);
  }
  slab('#69757c',9.5,32,15.0,46,.011);
  for(const z of [32,45.9])slab('#a5956d',9.4,z,15.1,z+.13,.018);
  for(const x of [9.4,15.0])slab('#a5956d',x,32,x+.10,46,.018);
  paintNumber((x0,z0,x1,z1,colour)=>slab(colour,x0,z0,x1,z1,.029),72,9.8,96.4,2.12,'#d8ddcb');
  paintNumber((x0,z0,x1,z1,colour)=>slab(colour,x0,z0,x1,z1,.029),72,9.4,14.7,2.12,'#d8ddcb',true);
  for(let i=0;i<5;i++){
    const x=3.2+i*.94;
    slab('#efc585',x,79,x+.22,86,.045);
  }
  for(let z=7;z<10;z+=.58)slab('#f1e2b8',-12.7,z,-10.3,z+.28);
  for(let z=84;z<100;z+=3.3){
    slab('#ad9270',-7.1,z,-6.9,z+1.05);
    slab('#ad9270',-1.8,z,-1.6,z+1.05);
  }
  const tower=(x,z,w,d,bottom,top,colours)=>{
    const pts=[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
    const at=(i,y)=>[pts[i][0],y,pts[i][1]];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      add(island,colours[i%colours.length],[at(i,bottom),at(j,bottom),at(j,top),at(i,top)]);
    }
    add(island,colours.at(-1),pts.map(([x,z])=>[x,top,z]));
  };
  const steel=['#74808b','#a4adb0','#687b85','#546475','#aebbbd'];
  const windows=['#b3d6d2','#7294a1','#495c70','#627b85','#b8c6c4'];
  for(const side of [-1,1]){
    for(const [z0,z1] of [[22,40],[66,84]]){
      const wa=side*deckHalfWidth(z0),wb=side*deckHalfWidth(z1);
      const a=wa+side*1.20,b=wb+side*1.20;
      add(hull,'#72828a',[[wa,-.83,z0],[a,-.83,z0],[b,-.83,z1],[wb,-.83,z1]]);
      add(hull,'#52616a',[[a,-.83,z0],[b,-.83,z1],[b,-1.25,z1],[a,-1.25,z0]]);
      for(const z of [z0+2,(z0+z1)*.5,z1-2]){
        const x=side*(deckHalfWidth(z)+1.21);
        add(hull,'#a2aaa9',[[x,-.81,z],[x,-.81,z+.17],[x,-.43,z+.17],[x,-.43,z]]);
      }
    }
  }
  tower(12.7,59,7.0,19,0,5.5,steel);
  tower(12.1,62,7.7,8,5.5,7.4,windows);
  tower(12.1,62,7.8,8.1,5.50,5.82,steel);
  tower(12.5,62,7.1,7.6,7.4,7.8,steel);
  for(const z of [59.1,60.9,62.8,64.8]){
    tower(8.22,z,.12,.18,5.82,7.4,steel);
    tower(16.01,z,.12,.18,5.82,7.4,steel);
  }
  tower(13.5,58,1.1,1.1,7.8,13.4,steel);
  tower(13.5,58,5.2,.64,10.6,11.15,steel);
  tower(13.5,58,.28,3.2,12.8,13.10,steel);
  for(const z of [49,51.2,53.5,64,66.3,68.6]){
    tower(9.17,z,.13,1.0,3.2,3.6,windows);
  }
  return {hull,deck,island,top};
}
const carrierMesh=makeCarrier();

// The deck is higher than the water. Clip on its convex outline in world
// space before projecting to prevent a wing shadow stretching down the hull.
export function clipDeckShadow(ship,polygon){
  const edges=carrierMesh.top;
  let [x,,z]=edges.at(-1);
  for(const [bx,,bz] of edges){
    if(!polygon.length)break;
    const dx=bx-x,dz=bz-z;
    const side=p=>dx*(p.z-ship.z-z)-dz*(p.x-ship.x-x);
    const inside=[];
    let a=polygon.at(-1),da=side(a);
    for(const b of polygon){
      const db=side(b);
      if((da<0)!==(db<0)){
        const t=da/(da-db);
        inside.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
      }
      if(db>=0)inside.push(b);
      a=b;da=db;
    }
    x=bx;z=bz;polygon=inside;
  }
  return polygon;
}

export function drawCarrier(c,v,cam,ship,time,opacity=1){
  const {x,z,alt}=ship,distance=Math.hypot(x-cam.x,z+46-cam.z,alt-cam.alt);
  if(distance>1900)return;
  const {forward,right,up}=cameraAxes(cam);
  const transform=([u,h,w])=>{
    const dx=x+u-cam.x,dy=alt+h-cam.alt,dz=z+w-cam.z;
    return {x:dx*right.x+dy*right.y+dz*right.z,y:dx*up.x+dy*up.y+dz*up.z,d:dx*forward.x+dy*forward.y+dz*forward.z};
  };
  const fade=clamp((1900-distance)/450,0,1);
  c.save();c.globalAlpha*=fade*opacity;
  for(let i=0;i<16;i++){
    const drift=(time*2.62+i*6.9)%110,spread=4+drift*.12;
    c.save();c.globalAlpha*=.55*(1-drift/122);
    for(const side of [-1,1]){
      const a=side*spread,b=side*(spread+2+drift*.015),y=-alt+.09,zz=-drift;
      fillFace(c,v,[[a,y,zz],[b,y,zz+1.9],[b*.98,y,zz+5.3],[a*.97,y,zz+3.4]].map(transform),i%4?'#a3c4cb':'#dbddd3');
    }
    c.restore();
  }
  for(const group of [carrierMesh.hull,carrierMesh.deck,carrierMesh.island]){
    const faces=group.map(({colour,points})=>{
      const vertices=points.map(transform);
      return {colour,vertices,depth:vertices.reduce((sum,p)=>sum+p.d,0)/vertices.length};
    });
    if(group!==carrierMesh.deck)faces.sort((a,b)=>b.depth-a.depth);
    for(const {colour,vertices} of faces)fillFace(c,v,vertices,colour);
  }
  // Catapult steam leaves the deck in short, staggered wisps.
  if(ship.launchAt!==undefined&&time-ship.launchAt<6&&distance<300){
    for(let i=0;i<26;i++){
      const launch=Math.sqrt(i/26)*2.35,t=time-ship.launchAt-launch;
      if(t<0||t>2.55)continue;
      const phase=i*2.4,wisp=transform([5+Math.cos(phase)*t*1.4,.14+t*(.47+.34*Math.sin(phase)),12+i*2.56-t*1.2]);
      if(wisp.d<2)continue;
      const size=(.38+t*.91)*v.f/wisp.d;
      const px=v.cx+v.f*wisp.x/wisp.d,py=v.cy-v.f*wisp.y/wisp.d;
      c.save();c.globalAlpha*=.26*(1-t/2.55);c.fillStyle='#ecf7f6';
      c.beginPath();c.ellipse(px,py,size*1.4,size*.64,-cam.bank,0,Math.PI*2);c.fill();c.restore();
    }
  }
  const spin=time*.81,dx=Math.sin(spin)*2.55,dz=Math.cos(spin)*2.55;
  fillFace(c,v,[[13.5-dx,13.42,58-dz],[13.5+dx,13.42,58+dz],[13.5+dx,14.11,58+dz],
    [13.5-dx,14.11,58-dz]].map(transform),'#91a5aa');
  fillFace(c,v,[[13.5-dx,13.98,58-dz],[13.5+dx,13.98,58+dz],[13.5+dx,14.12,58+dz],
    [13.5-dx,14.12,58-dz]].map(transform),'#c1ccca');
  c.restore();
}

export function drawRecoveryCue(c,v,cam,nav){
  const p=project(nav.marker,cam,v);
  let dx=p.x-v.cx,dy=p.y-v.cy;
  const onScreen=p.visible&&p.x>20&&p.x<v.w-20&&p.y>19&&p.y<v.h*.69;
  if(!onScreen){
    if(!p.visible){dx=Math.sin(p.delta)||Math.sign(p.delta);dy=0;}
    const n=Math.max(Math.abs(dx)/(v.w*.44),Math.abs(dy)/(v.h*.22),.0001);
    dx/=n;dy/=n;
  }
  const x=Math.round(v.cx+dx),y=Math.round(v.cy+dy);
  c.save();c.translate(x+.5,y+.5);
  c.lineWidth=3;c.strokeStyle='#163547';c.beginPath();
  if(onScreen){c.moveTo(0,-8);c.lineTo(8,0);c.lineTo(0,8);c.lineTo(-8,0);}
  else{
    c.rotate(Math.atan2(dy,dx));c.moveTo(-6,-5);c.lineTo(5,0);c.lineTo(-6,5);
  }
  c.closePath();c.stroke();c.lineWidth=1;c.strokeStyle='#9feee6';c.stroke();c.restore();
}
