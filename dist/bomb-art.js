import {clamp,project,TAU} from './geometry.js?v=camera-4';
import {drawMissileBurst} from './impact-art.js?v=embers-67';

function drawFallingBomb(c,v,cam,bomb){
  const p=project(bomb,cam,v);
  if(!p.visible||p.depth<1.8||p.range>690||p.x< -21||p.x>v.w+21||p.y< -24||p.y>v.h+24)return;
  const down=project({...bomb,alt:bomb.alt-1},cam,v);
  const size=clamp(v.f*2.05/Math.max(8,p.depth),2,14);
  const nuke=bomb.kind==='nuclear';
  c.save();
  c.translate(Math.round(p.x),Math.round(p.y));
  c.rotate(Math.atan2(down.y-p.y,down.x-p.x)-Math.PI/2);
  const pixel=Math.max(1,Math.round(size/4));
  const block=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x*pixel,y*pixel,w*pixel,h*pixel);};
  block(-2,-4,4,2,'#374952');
  block(-1,-4,2,7,nuke?'#a9bfc5':'#77876d');
  block(0,-3,1,5,nuke?'#e2e5c0':'#aab39a');
  block(-1,0,2,1,nuke?'#e7ac60':'#c4aa62');
  block(-.5,3,1,1,nuke?'#a5a982':'#82886b');
  c.restore();
}

function drawShockRing(c,cam,v,game,blast,reduced){
  const phase=blast.age/blast.wave;
  const nuclear=blast.kind==='nuclear';
  const visibleFor=nuclear?2.5:1.27;
  if(phase>=visibleFor)return;
  const spread=nuclear?blast.front:blast.radius*clamp(phase,0,1.10),samples=reduced?25:nuclear?60:32;
  const alpha=clamp(1-phase/visibleFor,0,1);
  c.save();
  const opacity=c.globalAlpha;
  for(const [radius,lift,width,color,intensity] of nuclear?
    [[spread*.66,15,4,'#a4564d',.54],[spread*.85,9,7,'#d57b57',.49],
      [spread*.96,5,9,'#f4a775',.54],[spread,3,phase<.62?4:2,'#fff1c9',.98]]:
    [[spread,.6,phase<.48?2:1,'#ead1a0',.68]]){
    c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=opacity*alpha*intensity;
    c.beginPath();
    let drawing=false;
    for(let i=0;i<=samples;i++){
      const a=i/samples*TAU,x=blast.x+Math.cos(a)*radius,z=blast.z+Math.sin(a)*radius;
      const p=project({x,z,alt:game.heightAt(x,z)+lift},cam,v);
      if(!p.visible||p.depth<2||p.x< -v.w||p.x>v.w*2||p.y< -v.h||p.y>v.h*2){drawing=false;continue;}
      if(drawing)c.lineTo(Math.round(p.x),Math.round(p.y));
      else{c.moveTo(Math.round(p.x),Math.round(p.y));drawing=true;}
    }
    c.stroke();
  }
  c.restore();
}

const puffWidths=[.32,.56,.75,.88,.96,1,.99,.94,.82,.65,.41];
function puff(c,x,y,w,h,colour,seed){
  c.fillStyle=colour;
  for(let row=0;row<puffWidths.length;row++){
    const half=w*(.5*puffWidths[row]+Math.sin(row*1.11+seed)*.023);
    const offset=Math.sin(row*1.56+seed)*w*.038;
    const top=Math.round(y+h*(row/puffWidths.length-.5));
    const bottom=Math.round(y+h*((row+1)/puffWidths.length-.5));
    c.fillRect(Math.round(x-half+offset),top,Math.max(1,Math.round(2*half)),Math.max(1,bottom-top));
  }
}

const plumeGrowth=age=>1-Math.exp(-age*.46);
const plumeHeight=growth=>34+1260*growth;
const plumeWidth=growth=>98+1040*growth;
const capPuffs=[
  [-.29,.11,.78,.46,'#3d2a3f'],[.28,.12,.83,.45,'#422c42'],[0,.17,1.34,.37,'#534053'],
  [-.43,.012,.64,.40,'#6b404c'],[.42,.026,.69,.44,'#633d4b'],
  [-.25,-.105,.76,.51,'#825058'],[.26,-.124,.77,.48,'#774653'],
  [-.04,-.240,.84,.49,'#a06565'],[.13,-.297,.60,.29,'#b07972'],
  [-.44,-.091,.40,.27,'#a3655e'],[.46,-.078,.40,.25,'#985b57'],
  [-.14,.087,.66,.16,'#5f3d4a'],[.29,.115,.48,.14,'#54394a'],
];
const hotCapPuffs=[
  [-.37,-.069,.52,.29,'#e17345'],[.41,-.072,.52,.26,'#d76343'],
  [.20,-.193,.66,.29,'#f58c4d'],[-.16,-.202,.72,.37,'#ef9254'],
  [0,-.288,.65,.26,'#ffc06e'],[-.13,-.281,.39,.16,'#ffdf9d'],
  [.33,-.188,.32,.13,'#ffcb7b'],[-.39,-.087,.26,.12,'#ffba6f'],
];

function drawCloud(c,cam,v,blast,ground){
  const age=blast.age,grow=plumeGrowth(age),heat=Math.exp(-age*.167);
  const crown=project({x:blast.x+grow*84,z:blast.z+grow*28,alt:blast.alt+plumeHeight(grow)},cam,v);
  if(!crown.visible||crown.depth<2||crown.x< -v.w||crown.x>v.w*2)return;
  const span=clamp(v.f*plumeWidth(grow)/crown.depth,8,v.w*1.28);
  const haze=clamp((blast.life-age)/8,0,1);
  const x=crown.x,y=crown.y,seed=blast.seed*47;
  c.save();
  const opacity=c.globalAlpha*haze*.97;
  c.globalAlpha=opacity;
  if(ground.visible&&ground.depth>3){
    const steps=14;
    const belly=clamp(v.f*(62+535*grow)/ground.depth,5,v.w*.91);
    puff(c,ground.x,ground.y-belly*.037,belly*2.60,belly*.23,'#473442',seed+2);
    puff(c,ground.x-belly*.65,ground.y-belly*.12,belly*1.21,belly*.27,'#77505a',seed+3);
    puff(c,ground.x+belly*.57,ground.y-belly*.13,belly*1.40,belly*.28,'#674650',seed+6);
    c.globalAlpha=opacity*heat;
    puff(c,ground.x-belly*.28,ground.y-belly*.192,belly*.96,belly*.19,'#eb8450',seed+3);
    puff(c,ground.x+belly*.32,ground.y-belly*.15,belly*.92,belly*.17,'#c66c45',seed+8);
    for(let i=steps;i>=1;i--){
      const t=i/steps;
      const spiral=t*13+seed-age*.70;
      const u=x+t*(ground.x-x)+Math.sin(spiral)*span*.054;
      const high=y+t*(ground.y-y);
      const width=span*(.22+.34*t*t);
      c.globalAlpha=opacity;
      puff(c,u+width*.13,high,width,width*.69,'#553346',seed+i*.8);
      puff(c,u-width*.02,high-width*.045,width*.75,width*.56,'#885457',seed-i*.58);
      c.globalAlpha=opacity*heat;
      puff(c,u-width*(.13+.16*Math.cos(spiral)),high-width*.104,width*.50,width*.39,'#db8050',seed+i);
    }
  }
  c.globalAlpha=opacity;
  const cap=(puffs)=>puffs.forEach(([dx,dy,w,h,colour],i)=>{
    const billow=Math.sin(age*.71+i*1.43+seed)*.028;
    puff(c,x+span*(dx+billow),y+span*(dy-billow*.53),span*w,span*h,colour,seed+i*1.7);
  });
  cap(capPuffs);
  c.globalAlpha=opacity*heat;
  cap(hotCapPuffs);
  c.restore();
}

export function blastWreckView(plane,v,blast,loss,reduced){
  const reveal=1-Math.exp(-loss.age*1.55),grow=plumeGrowth(blast.age);
  const top=blast.alt+plumeHeight(grow)+plumeWidth(grow)*.51;
  const range=Math.hypot(plane.x-blast.x,plane.z-blast.z);
  const bearing=loss.viewYaw+(reduced?.11:.11+reveal*.21);
  const boom=Math.max(108+reveal*265,(top-blast.alt)*1.74-range);
  const x=plane.x-Math.sin(bearing)*boom,z=plane.z-Math.cos(bearing)*boom;
  const alt=Math.max(plane.cameraHeightAt(x,z)+12,plane.alt+27+reveal*104);
  const dx=blast.x-x,dz=blast.z-z,depth=Math.hypot(dx,dz);
  const low=Math.atan2(blast.alt-alt,depth),high=Math.atan2(Math.max(top,plane.alt+85)-alt,depth);
  const camera={x,z,alt,yaw:Math.atan2(dx,dz)+.09,pitch:(low+high)*.5,bank:0};
  const pos=project(plane,camera,v);
  const span=clamp(v.f*40/Math.max(1,pos.depth),v.h*.15,v.h*.42);
  return {camera,modelCamera:camera,jet:{x:pos.x,y:pos.y,span,bank:plane.bank,attitude:plane.pitch,slip:0,rear:false}};
}

export function drawNuclearLighting(c,v,cam,zone,reduced){
  if(!zone||zone.age>14)return;
  const distance=Math.hypot(cam.x-zone.x,cam.z-zone.z,cam.alt-zone.alt);
  const bound=1/(1+(distance/(zone.radius*5))**2);
  const age=zone.age;
  const pulse=Math.exp(-age*(reduced?3.1:2.8)),wash=Math.exp(-age*.29);
  const strength=clamp(bound*(pulse*(reduced?.22:.86)+wash*(reduced?.33:.62)),0,1);
  if(strength<.008)return;
  c.save();c.globalCompositeOperation='screen';
  const gradient=c.createLinearGradient(0,0,0,v.h);
  gradient.addColorStop(0,'rgba(199,137,149,'+(strength*.56)+')');
  gradient.addColorStop(.51,'rgba(255,197,134,'+(strength*.91)+')');
  gradient.addColorStop(.70,'rgba(255,158,87,'+(strength*.76)+')');
  gradient.addColorStop(1,'rgba(189,95,68,'+(strength*.55)+')');
  c.fillStyle=gradient;c.fillRect(0,0,v.w,v.h);
  const source=project({x:zone.x,z:zone.z,alt:zone.alt+plumeHeight(plumeGrowth(age))*.57},cam,v);
  if(source.visible){
    const x=clamp(source.x,-v.w*.41,v.w*1.41),y=clamp(source.y,-v.h*.38,v.h*1.38),r=Math.max(v.w*.82,v.h*1.05);
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'rgba(255,232,191,'+(strength*.79)+')');
    light.addColorStop(.24,'rgba(255,198,126,'+(strength*.55)+')');
    light.addColorStop(.56,'rgba(246,127,81,'+(strength*.27)+')');
    light.addColorStop(1,'rgba(237,106,78,0)');
    c.fillStyle=light;c.fillRect(0,0,v.w,v.h);
  }
  c.restore();
}

function drawFireball(c,v,p,blast,reduced){
  const t=blast.age/4.7;
  if(t>=1||!p.visible||p.depth<2||p.x< -v.w*.70||p.x>v.w*1.70)return;
  const rise=1-Math.exp(-blast.age*2.8);
  const size=clamp(v.f*(47+490*rise)/p.depth,15,v.h*1.26);
  const x=p.x,y=p.y-size*.36,alpha=(1-t)**1.27;
  c.save();c.globalAlpha*=alpha;
  const seed=blast.seed*71,swell=Math.sin(blast.age*2.6)*size*.062;
  puff(c,x,y+size*.22,size*2.06,size*.56,'#a74f41',seed);
  puff(c,x-size*.34,y+size*.037,size*1.27,size*.77,'#e66f45',seed+5);
  puff(c,x+size*.32,y-swell,size*1.32,size*.85,'#e87a42',seed+7);
  puff(c,x-swell,y-size*.12,size*1.42,size*.95,'#ff9a52',seed+3);
  puff(c,x-size*.11,y-size*.21,size*1.09,size*.76,'#ffbe68',seed+1);
  puff(c,x+size*.19,y-size*.24,size*.68,size*.63,'#ffd58b',seed+6);
  puff(c,x+size*.01,y-size*.28,size*.79,size*.56,'#ffe8aa',seed+4);
  if(t<.59)puff(c,x-swell,y-size*.31,size*.43,size*.37,'#fff7d8',seed+2);
  if(!reduced){
    const glow=1-Math.exp(-blast.age*3.3);
    for(let i=0;i<26;i++){
      const heading=(i*.61803398875+blast.seed)*TAU;
      const distance=(.46+(i%9)*.12)*size*glow;
      const u=x+Math.cos(heading)*distance,w=y+Math.sin(heading)*distance*.58;
      const pixel=Math.max(1,Math.round(size*(.010+(i%3)*.008)*(1-t)));
      c.fillStyle=i%3===0?'#ffedb3':'#ffae63';
      c.fillRect(Math.round(u),Math.round(w),pixel*(1+(i%2)),pixel);
    }
  }
  c.restore();
  drawMissileBurst(c,x,y,size*.94,t,blast.seed*999,reduced);
}

export function drawBombWorld(c,v,cam,game,reduced){
  const bay=game.bombBay;
  if(!bay)return;
  for(const bomb of bay.drops)drawFallingBomb(c,v,cam,bomb);
  for(const blast of bay.blasts){
    const p=project(blast,cam,v);
    const nuclear=blast.kind==='nuclear';
    if(p.range>(nuclear?blast.radius*13:2100))continue;
    drawShockRing(c,cam,v,game,blast,reduced);
    if(nuclear){
      if(blast.age>.18)drawCloud(c,cam,v,blast,p);
      drawFireball(c,v,p,blast,reduced);
    }else if(p.visible&&p.depth>1.8&&p.x> -v.w*.33&&p.x<v.w*1.33){
      const size=clamp(v.f*14/p.depth,5,Math.min(v.w,v.h)*.14);
      drawMissileBurst(c,p.x,p.y,size,blast.age/blast.life,blast.seed*999,reduced);
    }
  }
}

const debris=[
  [-.69,.12,.34,.31,'#939ca4'],[.67,.04,.42,-.39,'#838d95'],
  [.22,-.15,.26,.65,'#b4b0a2'],[-.25,-.09,.19,-.58,'#65717f'],
  [.38,.14,.13,.82,'#9b918a'],[-.45,.29,.17,-.67,'#797b7c'],
  [.86,-.12,.10,.86,'#aa9d91'],[-.81,.28,.12,-.79,'#989292']
];
export function drawBombWreck(c,v,jet,loss,reduced){
  const t=loss.age,span=Math.min(jet.span,v.h*.40),x=jet.x,y=jet.y;
  if(t<3.2)drawMissileBurst(c,x,y,span*1.34,t/3.2,loss.seed*1157,reduced);
  if(t<.10)return;
  const travel=(1-Math.exp(-t*1.04))*span;
  c.save();c.globalAlpha*=clamp((loss.life-t)/1.42,0,1);
  const alpha=c.globalAlpha;
  for(const [dx,dy,size,spin,col] of debris){
    const drop=.21*t+.038*t*t;
    const u=x+dx*travel*2.03,w=y+dy*travel+span*drop;
    const scale=span*size/(1+.28*t);
    for(let i=3;i>=1;i--){
      c.globalAlpha=alpha*(.80-i*.13);
      puff(c,u-dx*travel*i*.112,w-travel*i*.16,scale*(1.25+i*.49),scale*(.9+i*.31),
        t>1.9||i>1?'#46333c':'#d17649',loss.seed*41+i+dx);
    }
    c.globalAlpha=alpha;
    c.save();c.translate(Math.round(u),Math.round(w));c.rotate(spin*(reduced?.42:t*2.7));
    c.fillStyle='#353742';c.beginPath();
    c.moveTo(-scale*.54,-scale*.14);c.lineTo(scale*.52,-scale*.48);
    c.lineTo(scale*.62,scale*.12);c.lineTo(-scale*.32,scale*.25);c.closePath();c.fill();
    c.fillStyle=col;c.fillRect(-scale*.29,-scale*.135,scale*.72,Math.max(1,scale*.11));
    if(t<2.6){c.fillStyle='#ffd99c';c.fillRect(scale*.11,0,Math.max(1,scale*.19),Math.max(1,scale*.1));}
    c.restore();
  }
  c.restore();
}

const grainFrames=[];
function grainFrame(c,index){
  if(grainFrames[index])return grainFrames[index];
  const width=160,height=90;
  const tile=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):c.canvas.ownerDocument?.createElement('canvas');
  if(!tile)return null;
  tile.width=width;tile.height=height;
  const ctx=tile.getContext('2d'),image=ctx.createImageData(width,height);
  let seed=5110+index*19571;
  for(let i=0;i<image.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const light=seed>>>24;
    image.data[i]=light;
    image.data[i+1]=clamp(light+16,0,255);
    image.data[i+2]=clamp(light+9,0,255);
    image.data[i+3]=12+((seed>>>14)&63);
  }
  ctx.putImageData(image,0,0);grainFrames[index]=tile;
  return tile;
}

export function drawBombInterference(c,v,bay,time,reduced,fade=0){
  if(!bay)return;
  const dose=clamp((bay.dose-.035)/.965,0,1);
  if(!dose&&!bay.flash&&!fade)return;
  c.save();
  if(dose){
    const frame=reduced?0:Math.floor(time*13);
    if(!reduced&&dose>.16){
      const stripes=2+Math.floor(dose*5);
      for(let i=0;i<stripes;i++){
        const y=Math.round((.5+.49*Math.sin(i*17.7+frame*.68))*v.h),h=1+Math.round(dose*(2+i%3));
        const shift=Math.round(Math.sin(frame*.88+i*2.12)*(1+v.w*.013*dose*dose));
        if(shift&&y+h<v.h)c.drawImage(c.canvas,0,y,v.w,h,shift,y,v.w,h);
      }
    }
    const tile=grainFrame(c,frame%4);
    c.globalAlpha=.10+dose*.66;
    if(tile)c.drawImage(tile,0,0,v.w,v.h);
    c.globalAlpha=1;
    const vignette=c.createRadialGradient(v.w*.5,v.h*.43,v.h*.11,v.w*.5,v.h*.45,v.w*.60);
    vignette.addColorStop(0,'rgba(144,166,129,'+(dose*.075)+')');
    vignette.addColorStop(1,'rgba(10,15,25,'+(dose*.72)+')');
    c.fillStyle=vignette;c.fillRect(0,0,v.w,v.h);
  }
  if(bay.flash>.01){
    c.fillStyle='rgba(255,215,163,'+(bay.flash*(reduced?.54:1))+')';
    c.fillRect(0,0,v.w,v.h);
  }
  if(fade>0){
    c.fillStyle='rgba(7,12,17,'+clamp(fade,0,.77)+')';c.fillRect(0,0,v.w,v.h);
  }
  c.restore();
}
