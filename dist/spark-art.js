// Small, hard-edged cels. Randomness is a function of a single impact, never
// of the redraw rate, so freezing and rotating a photo preserves every fleck.
import {cel,stamp} from './impact-art.js?v=embers-67';
import {clamp,project} from './geometry.js?v=camera-4';
import {contactAxes,mountedGunPoint} from './intercept-art.js?v=damage-68';

const sat=x=>clamp(x,0,1);
const rnd=i=>{const n=Math.sin(i*71.137+1.223)*4193.76;return n-Math.floor(n);};
const mix=(a,b,t)=>a+(b-a)*t;
const wisps=[
 '.......222......','...22.23332.....','..233233433.22..',
 '..2344333332332.','.23333222233332.','2333222333222222',
 '2222233333221122','.12222222211112.','..111221111111..',
 '....1111..11....'
];
const star=cel([
 '.....1...1.......','......1..2....11.','...1..21.2..12...',
 '....21.22312.....','.....2233332.....','11.12233443322111',
 '..122344444432...','...123344443322..','..12.22344322..11',
 '.1...2.333.12....','....21..22...1...','...1....21.......',
 '........1........'
],[null,'#ff802c','#ffbb47','#fff0a0','#ffffee']);
const ink={
  ash:cel(wisps,[null,'#393544','#534d59','#776c70','#ae9890']),
  sand:cel(wisps,[null,'#6c4035','#aa6841','#f1bb76','#ffe7af']),
  day:cel(wisps,[null,'#9698a3','#d1d2d0','#f6f3e8','#fffbee']),
  night:cel(wisps,[null,'#444f71','#7c89a7','#aabacf','#ced9e6']),
  lit:cel(wisps,[null,'#a85a43','#ec9359','#ffc580','#fff3c4'])
};
export function puff(c,shade,x,y,w,h){
  stamp(c,ink[shade],x,y,w,h);
}
const iround=Math.round;
function box(c,x,y,w,h,color){
  c.fillStyle=color;
  c.fillRect(iround(x-w/2),iround(y-h/2),Math.max(1,iround(w)),Math.max(1,iround(h)));
}
// Prebake a small, stepped radial light. Its transparent edge keeps the
// silhouette soft even when the flight takes place against an almost black sky.
const halo=cel(Array.from({length:27},(_,y)=>Array.from({length:31},(_,x)=>{
  const distance=Math.hypot((x-15)/15.5,(y-13)/13.5);
  return Math.round(15*sat(1-distance)**1.9);
})),Array.from({length:16},(_,i)=>i?'rgba(255,'+(86+i*8)+','+(29+i*4)+','+i*.058+')':null));
export function glow(c,x,y,r,amount=1){
  const alpha=c.globalAlpha;
  c.globalAlpha=alpha*amount;
  stamp(c,halo,x,y,r*3.06,r*2.68);
  c.globalAlpha=alpha;
}
export function streak(c,x,y,u,v,w,colour){
  const n=Math.min(85,Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y)))));
  const step=Math.max(1,iround(w));
  c.fillStyle=colour;
  for(let i=0;i<=n;i++)c.fillRect(iround(mix(x,u,i/n)-step*.5),iround(mix(y,v,i/n)-step*.5),step,step);
}
export function glint(c,x,y,r,amount,reduced=false){
  const alpha=c.globalAlpha;
  glow(c,x,y,r*1.5,amount);
  c.globalAlpha=alpha*amount;
  if(!reduced){
    box(c,x,y,r*3.3,1,'#ffac4c');
    box(c,x,y,1,r*1.75,'#ffcf6a');
  }
  if(r>3&&!reduced)stamp(c,star,x,y,r*2.07,r*1.63);
  else box(c,x,y,r*.88,r*.72,'#ffd168');
  box(c,x,y,r*.55,r*.41,'#ffffe8');
  box(c,x,y,r*1.32,1,'#fff9bf');
  c.globalAlpha=alpha;
}

// The contact point uses the same projected axes and apparent span as the jet.
// After the flash the flecks shed from it, losing the aircraft's motion.
function contact(fx,cam,v,age){
  const {target,at,seed,ground}=fx;
  const b=target??at;
  const weight=ground?0:1/(1+Math.max(0,age-.038)*6);
  const p=project({
    x:mix(at.x,b.x,weight),z:mix(at.z,b.z,weight),alt:mix(at.alt,b.alt,weight)
  },cam,v);
  if(!p.visible||p.depth<1||b.occluded||p.x< -160||p.y< -160||p.x>v.w+160||p.y>v.h+160)return;
  if(ground){
    const size=clamp(v.f*4.3/p.depth,4,96);
    return {x:p.x+size*(seed-.5)*.65,y:p.y+size*.09,r:clamp(size*1.08,13,39),dx:0,dy:-.42};
  }
  const span=clamp(v.f*(b.role==='bomber'?57:28)/Math.max(9,p.range)*(b.scale??1),8,245);
  const [right,up,front]=contactAxes(b,cam);
  const across=(seed-.5)*.52,along=.08-Math.abs(across)*.78;
  const x=p.x+span*(across*right[0]+.024*up[0]+along*front[0]);
  const y=p.y+span*(across*right[1]+.024*up[1]+along*front[1]);
  return {x,y,r:clamp(span*.27,10,44),dx:-front[0]*.8,dy:-front[1]*.8};
}
function burst(c,h,age,life,seed,ground,reduced,compact){
  const {x,y,r,dx,dy}=h,t=sat(age/life);
  c.save();c.imageSmoothingEnabled=false;
  const alpha=c.globalAlpha,hand=seed<.5?-1:1;
  const n=reduced?3:compact?7:ground?11:13;
  const flare=sat(1-age/.125);
  const smoke=sat(age/.047)*(1-t)**.95;
  for(let i=0;i<(compact||reduced?2:4);i++){
    const a=rnd(seed+i+6),s=r*(.22+.39*a+t*(ground?1.74:1.04));
    const spread=(i%2?1:-1)*(.18+a*.61)*t*(ground?1.65:.65);
    const px=x+r*(dx*t*.72+spread+hand*t*t*.21);
    const py=y+r*(dy*t-.16*i*t-.4*t*t);
    c.globalAlpha=alpha*smoke*(ground?.92:.55);
    puff(c,ground?'sand':'ash',px,py,s*1.46,s*.97);
    if(flare>.18&&!reduced){
      c.globalAlpha=alpha*smoke*flare*.81;
      puff(c,'lit',px,py,s,s*.68);
    }
  }
  for(let i=0;i<n;i++){
    const salt=seed*19+i*7.11;
    const a=rnd(salt),b=rnd(salt+1),angle=ground?-.10-a*2.94:i*2.4+seed*6.28+(a-.5)*.54;
    const metal=i%4===2;
    const u=(age-.012*rnd(salt+2))/((metal?.34:.19)+b*.17);
    if(u<=0||u>=1)continue;
    const energy=(reduced?.55:1)*(.69+b*1.26),vx=(Math.cos(angle)+dx*.82)*energy;
    const vy=(Math.sin(angle)*(ground?1:.84)+dy-.15)*energy;
    const fall=ground?1.48:metal?1.29:.72;
    const d=k=>k*(1.72-.72*k);
    const tx=k=>x+r*vx*d(k),ty=k=>y+r*(vy*d(k)+fall*k*k);
    const px=tx(u),py=ty(u),old=Math.max(0,u-.22*(1-u));
    const w=clamp(r*.057,1,2.6);
    c.globalAlpha=alpha*sat((1-u)*3.1);
    if(metal){
      const flip=Math.sin(salt+u*13);
      box(c,px,py,w*(1+1.56*Math.abs(flip)),w*1.16,'#332e3b');
      box(c,px,py-w*.55,w*(1+.65*flip),1,u<.26?'#ffd077':'#a5afb5');
    }else{
      if(!reduced){
        streak(c,tx(old),ty(old),px,py,w*1.28,u<.5?'#ff852a':'#ae4530');
        const k=(u+old)*.5;
        streak(c,tx(k),ty(k),px,py,w*.74,u<.46?'#ffda65':'#ff932e');
      }
      box(c,px,py,w,w,u<.45?'#fffddd':'#ffb747');
    }
  }
  c.globalAlpha=alpha;
  if(flare>0)glint(c,x,y,r*(.16+.56*flare),flare*(reduced?.45:1),reduced);
  c.restore();
}

export function makeTracer(data,game){
  const seed=rnd((game?.roundsFired??0)+.151*(game?.time??0));
  return {type:'gun',age:0,ttl:.19,seed,candidate:data,atTime:game?.time};
}
export function confirmContact(fx,data,game){
  const shot=fx.at(-1);
  const paired=shot?.type==='gun'&&shot.age===0&&shot.candidate&&shot.candidate.id===data.id;
  const ground=!!(data.ground||data.kind);
  const delay=paired?clamp(.053+(data.range||100)*.00014,.055,.119):0;
  const target=paired?shot.candidate:data;
  const spark={type:'strike',age:0,delay,ttl:delay+(ground?.58:.49),atTime:game?.time,
    seed:paired?shot.seed:rnd(data.id+(game?.time??0)),ground,target,at:{x:data.x,z:data.z,alt:data.alt}};
  if(paired)shot.contact=spark;
  fx.push(spark);
  return delay;
}
export function drawContact(c,fx,cam,v,reduced,compact){
  const age=fx.age-fx.delay;
  if(age<0)return;
  const p=contact(fx,cam,v,age);
  if(p)burst(c,p,age,fx.ttl-fx.delay,fx.seed,fx.ground,reduced,compact);
}
export function drawIncomingStrike(c,v,jet,fx,reduced,compact,rear){
  const side=fx.side,seed=fx.seed%1,span=jet?.span??v.h*.48;
  const [right,,front]=jet?.viewAxes??[];
  const across=side*(.18+.20*seed),along=-.06-seed*.13;
  const x=jet?jet.x+span*(across*right[0]+along*front[0]):v.cx+(rear?-side:side)*v.w*(.34+.11*seed);
  const y=jet?jet.y+span*(across*right[1]+along*front[1]):v.h*(.32+.27*seed);
  const r=clamp(span*(fx.torn?.24:.166),12,49);
  burst(c,{x,y,r,dx:jet?-front[0]:side*.75,dy:jet?-front[1]:.35},fx.age,fx.ttl,seed,false,reduced,compact);
  if(fx.torn&&jet&&!reduced){
    const t=fx.age/fx.ttl;
    c.save();c.globalAlpha*=sat(2*(1-t));
    c.translate(x+side*t*span*.39,y+t*t*span*.65);c.rotate(side*t*6);
    const w=r*.55;
    c.fillStyle='#303441';c.beginPath();c.moveTo(-w,-w*.35);c.lineTo(w,-w*.12);
    c.lineTo(w*.48,w*.5);c.lineTo(-w*.62,w*.31);c.fill();
    box(c,0,-w*.15,w*1.56,2,'#aeb8b6');
    c.restore();
  }
}

// Only a confirmed hit gets an endpoint. A miss still follows the old
// sight-independent trace in side and rear views.
export function drawConnectingTrace(c,fx,cam,v,jet,model,reduced){
  const t=fx.age/fx.contact.delay;
  if(t>1.24)return;
  const dest=contact(fx.contact,cam,v,0);
  if(!dest)return;
  const mount=jet??{x:v.cx,y:v.h*.762,span:Math.min(v.w*.59,v.h*.95),viewAxes:[[1,0],[0,-1],[0,-.094]]};
  const start=mountedGunPoint(mount,model);
  const u=k=>1-(1-sat(k))**1.63;
  const head=u(t+.035),tail=u(t-.32),heavy=model==='a10';
  const x=k=>mix(start.x,dest.x,k),y=k=>mix(start.y,dest.y,k);
  const light=heavy?1.22:1;
  c.save();const a=c.globalAlpha;
  c.globalAlpha=a*sat((1.24-t)*3.8)*(reduced?.67:1);
  const trace=(s,col,w)=>{
    c.beginPath();c.moveTo(x(s),y(s));c.lineTo(x(head),y(head));
    c.strokeStyle=col;c.lineWidth=w*light;c.stroke();
  };
  trace(tail,'#ff782f4f',4);trace(mix(tail,head,.19),'#f89132',2);
  trace(mix(tail,head,.52),'#fff7b0',1);
  if(!reduced&&t<.55)glint(c,start.x,start.y,heavy?6:4,1-t/.55);
  c.restore();
}
