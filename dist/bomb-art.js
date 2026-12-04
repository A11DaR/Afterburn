import {clamp,project,TAU} from './geometry.js?v=camera-4';
import {drawMissileBurst} from './impact-art.js';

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
  if(phase>=1.27)return;
  const nuclear=blast.kind==='nuclear';
  const spread=nuclear?blast.front:blast.radius*clamp(phase,0,1.10),samples=reduced?22:nuclear?48:32;
  const alpha=clamp(1-phase/1.27,0,1);
  c.save();
  const opacity=c.globalAlpha;
  for(const [radius,width,color,intensity] of nuclear?
    [[spread*.90,4,'#c66f50',.48],[spread,phase<.52?3:2,'#ffecb7',.93]]:
    [[spread,phase<.48?2:1,'#ead1a0',.68]]){
    c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=opacity*alpha*intensity;
    c.beginPath();
    let drawing=false;
    for(let i=0;i<=samples;i++){
      const a=i/samples*TAU,x=blast.x+Math.cos(a)*radius,z=blast.z+Math.sin(a)*radius;
      const p=project({x,z,alt:game.heightAt(x,z)+(nuclear?4:.6)},cam,v);
      if(!p.visible||p.depth<2||p.x< -v.w||p.x>v.w*2||p.y< -v.h||p.y>v.h*2){drawing=false;continue;}
      if(drawing)c.lineTo(Math.round(p.x),Math.round(p.y));
      else{c.moveTo(Math.round(p.x),Math.round(p.y));drawing=true;}
    }
    c.stroke();
  }
  c.restore();
}

const puffWidths=[.37,.66,.85,.98,1,.96,.76,.42];
function puff(c,x,y,w,h,colour,seed){
  c.fillStyle=colour;
  for(let row=0;row<puffWidths.length;row++){
    const half=w*.5*puffWidths[row];
    const offset=Math.sin(row*2.17+seed)*w*.027;
    const top=Math.round(y+h*(row/puffWidths.length-.5));
    const bottom=Math.round(y+h*((row+1)/puffWidths.length-.5));
    c.fillRect(Math.round(x-half+offset),top,Math.max(1,Math.round(2*half)),Math.max(1,bottom-top));
  }
}

function drawCloud(c,cam,v,blast,ground){
  const age=blast.age,grow=1-Math.exp(-age*.41),heat=clamp(1-age/9,0,1);
  const crown=project({x:blast.x+grow*61,z:blast.z+grow*23,alt:blast.alt+27+762*grow},cam,v);
  if(!crown.visible||crown.depth<2||crown.x< -v.w*.70||crown.x>v.w*1.70)return;
  const span=clamp(v.f*(64+430*grow)/crown.depth,8,v.w*.91);
  const haze=clamp((blast.life-age)/7,0,1);
  const x=crown.x,y=crown.y,seed=blast.seed*47;
  c.save();c.globalAlpha*=haze*.92;
  if(ground.visible&&ground.depth>3){
    const steps=11;
    const belly=clamp(v.f*(35+225*grow)/ground.depth,5,v.w*.68);
    puff(c,ground.x,ground.y-belly*.10,belly*1.82,belly*.31,'#66514f',seed+2);
    puff(c,ground.x-belly*.39,ground.y-belly*.08,belly,belly*.33,heat>.45?'#a05b42':'#504450',seed+3);
    puff(c,ground.x+belly*.45,ground.y-belly*.055,belly*1.08,belly*.29,heat>.44?'#956142':'#574956',seed+6);
    for(let i=steps;i>=1;i--){
      const t=i/steps;
      const u=x+t*(ground.x-x)+Math.sin(t*8.4+seed+grow*.76)*span*.068;
      const high=y+t*(ground.y-y);
      const width=span*(.19+.23*t*t);
      puff(c,u+width*.14,high,width*.95,width*.65,'#494053',seed+i*.8);
      puff(c,u-width*.02,high-width*.045,width*.75,width*.53,heat>.43?'#a35443':'#655360',seed-i*.58);
      if(heat>.16)puff(c,u-width*.07,high-width*.081,width*.28,width*.38,'#d17c4f',seed+i);
    }
  }
  puff(c,x,y+span*.116,span*1.15,span*.43,'#3e3548',seed+3);
  puff(c,x-span*.35,y+span*.036,span*.53,span*.34,heat>.38?'#a25948':'#564658',seed+1);
  puff(c,x-span*.23,y-span*.08,span*.65,span*.50,heat>.38?'#bd6847':'#64576d',seed+5);
  puff(c,x+span*.25,y+span*.025,span*.71,span*.49,heat>.52?'#a95444':'#54475c',seed+7);
  puff(c,x+span*.28,y-span*.077,span*.51,span*.37,heat>.58?'#ce7b4a':'#625266',seed+6);
  puff(c,x+span*.02,y-span*.163,span*.73,span*.49,heat>.32?'#e28c55':'#79677a',seed);
  puff(c,x-span*.108,y-span*.226,span*.38,span*.25,heat>.40?'#f1a46b':'#877384',seed+4);
  c.globalAlpha*=heat;
  if(heat>.03){
    puff(c,x-span*.06,y-span*.194,span*.57,span*.27,'#ffca84',seed+8);
    puff(c,x+span*.05,y-span*.193,span*.30,span*.16,'#fff0bd',seed+6);
    puff(c,x+span*.35,y-span*.076,span*.27,span*.135,'#ffc285',seed+7);
  }
  c.restore();
}

export function drawNuclearLighting(c,v,cam,zone,reduced){
  if(!zone||zone.age>8)return;
  const distance=Math.hypot(cam.x-zone.x,cam.z-zone.z,cam.alt-zone.alt);
  const bound=clamp(1-distance/(zone.radius*4),0,1);
  const age=zone.age;
  const pulse=Math.exp(-age*(reduced?2.7:4.5)),wash=Math.exp(-age*.56);
  const strength=bound*(pulse*(reduced?.31:.72)+wash*.39);
  if(strength<.008)return;
  c.save();c.globalCompositeOperation='screen';
  const gradient=c.createLinearGradient(0,0,0,v.h);
  gradient.addColorStop(0,'rgba(167,133,148,'+(strength*.48)+')');
  gradient.addColorStop(.49,'rgba(255,198,137,'+(strength*.82)+')');
  gradient.addColorStop(1,'rgba(210,133,85,'+(strength*.56)+')');
  c.fillStyle=gradient;c.fillRect(0,0,v.w,v.h);
  const source=project({x:zone.x,z:zone.z,alt:zone.alt+54+210*clamp(age/3,0,1)},cam,v);
  if(source.visible){
    const x=clamp(source.x,-v.w*.35,v.w*1.35),y=clamp(source.y,-v.h*.30,v.h*1.3),r=Math.max(v.w*.57,v.h*.87);
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'rgba(255,227,179,'+clamp(strength*.78,0,.75)+')');
    light.addColorStop(.32,'rgba(255,160,98,'+(strength*.35)+')');
    light.addColorStop(1,'rgba(237,121,78,0)');
    c.fillStyle=light;c.fillRect(0,0,v.w,v.h);
  }
  c.restore();
}

function drawFireball(c,v,p,blast,reduced){
  const t=blast.age/2.8;
  if(t>=1||!p.visible||p.depth<2||p.x< -v.w*.45||p.x>v.w*1.45)return;
  const rise=1-(1-clamp(t*1.9,0,1))**2;
  const size=clamp(v.f*(28+252*rise)/p.depth,12,v.h*.81);
  const x=p.x,y=p.y-size*.11,alpha=(1-t)**1.45;
  c.save();c.globalAlpha*=alpha;
  puff(c,x,y,size*1.67,size*.87,'#db733f',blast.seed*71);
  puff(c,x-size*.075,y-size*.12,size*1.12,size*.71,'#ffbc69',blast.seed*39);
  puff(c,x+size*.018,y-size*.17,size*.79,size*.55,'#ffe2a0',blast.seed*29);
  if(t<.63)puff(c,x,y-size*.20,size*.47,size*.37,'#fff8d8',blast.seed*23);
  c.restore();
  drawMissileBurst(c,x,y,size*.72,t,blast.seed*999,reduced);
}

export function drawBombWorld(c,v,cam,game,reduced){
  const bay=game.bombBay;
  if(!bay)return;
  for(const bomb of bay.drops)drawFallingBomb(c,v,cam,bomb);
  for(const blast of bay.blasts){
    const p=project(blast,cam,v);
    const nuclear=blast.kind==='nuclear';
    if(p.range>(nuclear?8100:2100))continue;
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
  [.38,.14,.13,.82,'#9b918a'],[-.45,.29,.17,-.67,'#797b7c']
];
export function drawBombWreck(c,v,jet,loss,reduced){
  const t=loss.age,span=Math.min(jet.span,v.h*.40),x=jet.x,y=jet.y;
  if(t<2.33)drawMissileBurst(c,x,y,span*.95,t/2.33,loss.seed*1157,reduced);
  if(t<.10)return;
  const travel=(1-Math.exp(-t*1.34))*span;
  c.save();c.globalAlpha*=clamp((3.45-t)/1.29,0,1);
  for(const [dx,dy,size,spin,col] of debris){
    const u=x+dx*travel*1.63,w=y+dy*travel+span*.12*t*t;
    const scale=span*size*(1-.12*t);
    c.save();c.translate(Math.round(u),Math.round(w));c.rotate(spin*(reduced?.42:t*2.7));
    c.fillStyle='#353742';c.beginPath();
    c.moveTo(-scale*.54,-scale*.14);c.lineTo(scale*.52,-scale*.48);
    c.lineTo(scale*.62,scale*.12);c.lineTo(-scale*.32,scale*.25);c.closePath();c.fill();
    c.fillStyle=col;c.fillRect(-scale*.29,-scale*.135,scale*.72,Math.max(1,scale*.11));
    if(t<1.45){c.fillStyle='#ffd99c';c.fillRect(scale*.11,0,Math.max(1,scale*.19),Math.max(1,scale*.1));}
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
