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
  if(phase>=1.15)return;
  const spread=blast.radius*clamp(phase,0,1.10),samples=reduced?20:32;
  c.save();
  c.lineWidth=phase<.48?2:1;
  c.strokeStyle=blast.kind==='nuclear'?'#ffdb9c':'#ead1a0';
  c.globalAlpha*=clamp(1-phase/1.15,0,1)*.68;
  c.beginPath();
  let drawing=false;
  for(let i=0;i<=samples;i++){
    const a=i/samples*TAU,x=blast.x+Math.cos(a)*spread,z=blast.z+Math.sin(a)*spread;
    const p=project({x,z,alt:game.heightAt(x,z)+.6},cam,v);
    if(!p.visible||p.depth<2||p.x< -v.w||p.x>v.w*2||p.y< -v.h||p.y>v.h*2){drawing=false;continue;}
    if(drawing)c.lineTo(Math.round(p.x),Math.round(p.y));
    else{c.moveTo(Math.round(p.x),Math.round(p.y));drawing=true;}
  }
  c.stroke();c.restore();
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
  const age=blast.age,grow=1-Math.exp(-age*.37),heat=clamp(1-age/7,0,1);
  const crown=project({x:blast.x+grow*14,z:blast.z,alt:blast.alt+9+213*grow},cam,v);
  if(!crown.visible||crown.depth<2||crown.x< -v.w*.45||crown.x>v.w*1.45)return;
  const span=clamp(v.f*(21+94*grow)/crown.depth,6,v.w*.58);
  const haze=clamp((blast.life-age)/6,0,1);
  const x=crown.x,y=crown.y,seed=blast.seed*47;
  c.save();c.globalAlpha*=haze*.92;
  if(ground.visible&&ground.depth>3){
    const steps=9;
    for(let i=steps;i>=1;i--){
      const t=i/steps;
      const u=x+t*(ground.x-x)+Math.sin(t*7.7+seed)*span*.045;
      const high=y+t*(ground.y-y);
      const width=span*(.20+.20*t*t);
      puff(c,u+width*.14,high,width*.88,width*.61,'#454051',seed+i*.8);
      puff(c,u-width*.02,high-width*.045,width*.69,width*.51,heat>.43?'#925444':'#605056',seed-i*.58);
    }
  }
  puff(c,x,y+span*.084,span*1.04,span*.46,'#3a3548',seed+3);
  puff(c,x-span*.24,y-span*.04,span*.65,span*.46,heat>.38?'#b86141':'#595164',seed+5);
  puff(c,x+span*.24,y+span*.025,span*.69,span*.49,heat>.52?'#a0523c':'#4f445a',seed+7);
  puff(c,x+span*.03,y-span*.125,span*.71,span*.47,heat>.32?'#de8851':'#726272',seed);
  c.globalAlpha*=heat;
  if(heat>.03){
    puff(c,x-span*.05,y-span*.167,span*.54,span*.29,'#ffc57b',seed+8);
    puff(c,x+span*.06,y-span*.163,span*.31,span*.16,'#ffebad',seed+6);
  }
  c.restore();
}

export function drawBombWorld(c,v,cam,game,reduced){
  const bay=game.bombBay;
  if(!bay)return;
  for(const bomb of bay.drops)drawFallingBomb(c,v,cam,bomb);
  for(const blast of bay.blasts){
    const p=project(blast,cam,v);
    if(p.range>2100)continue;
    if(blast.age<blast.wave*1.15)drawShockRing(c,cam,v,game,blast,reduced);
    const nuclear=blast.kind==='nuclear';
    if(nuclear&&blast.age>.19)drawCloud(c,cam,v,blast,p);
    const burstTime=nuclear?2.6:blast.life;
    if(p.visible&&p.depth>1.8&&p.x> -v.w*.33&&p.x<v.w*1.33&&blast.age<burstTime){
      const size=clamp(v.f*(nuclear?45:14)/p.depth,nuclear?15:5,Math.min(v.w,v.h)*(nuclear?.39:.14));
      drawMissileBurst(c,p.x,p.y,size,blast.age/burstTime,blast.seed*999,reduced);
    }
  }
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
