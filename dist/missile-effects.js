import {clamp,project,pointOnRay} from './geometry.js?v=camera-4';
import {contactAxes,drawMissileModel,missileView,mountedMissilePoint} from './intercept-art.js?v=damage-68';
import {genericMissile,launchPhase,ignitionTime,supportMissile} from './missile-stores.js?v=felon-65';
import {puff,glow,glint,streak} from './spark-art.js?v=damage-68';

const mix=(a,b,t)=>a+(b-a)*t;
const sat=x=>clamp(x,0,1);
const smooth=x=>{const t=sat(x);return t*t*(3-2*t);};
const between=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
const blendAxes=(a,b,t)=>a.map((axis,k)=>axis.map((value,j)=>mix(value,b[k][j],t)));
const visible=(p,v,pad=55)=>p.x>=-pad&&p.y>=-pad&&p.x<=v.w+pad&&p.y<=v.h+pad;
const scaleAt=(v,p)=>clamp(v.f*4.2/Math.max(3,p.depth),6.5,42);
const endPoint=(p,axis,size)=>({x:p.x-axis[0]*size,y:p.y-axis[1]*size});

// One mesh and a single pose all the way from the rack to the distant pixel.
// Only the presentation clock is compressed for very short-lived shots.
export function releaseTempo(target,shot){
  if(!shot?.station||!Number.isFinite(target?.range))return 1;
  const duration=ignitionTime(shot.station.internal)+.28;
  return clamp(duration*shot.speed/Math.max(1,target.range-18),1,3.8);
}
function releasePoint(game,cam,v,jet,m,phase,world){
  const {station}=m,side=Math.sign(station.x),inside=station.internal;
  const d=phase.release,travel=phase.blend;
  let from,axes,scale,depth;
  if(jet){
    const mount={...jet,wingFlex:game.wingFlex};
    const down=inside?.43:.145;
    from=mountedMissilePoint(mount,game.modelId,station,side*d*(inside?.09:.12),-down*d,travel*.62);
    axes=jet.viewAxes;scale=jet.span*.5;
    depth=Math.max(3,project(game,cam,v).depth);
  }else{
    // The pylons are below the pilot's field of view. Enter at the edge
    // of the glass and rotate towards the same world point as the chase view.
    from={x:v.cx+side*v.w*(.13+Math.abs(station.x)*.22),y:v.h*(.84-.105*d)};
    axes=missileView(Math.atan2(v.cy-from.y,v.cx-from.x));
    scale=clamp(v.h*.11,23,64);depth=9;
  }
  // Blend in screen space with a depth estimate for the smoke. Keep the real
  // endpoint outside the viewport in side views so it never sticks to an edge.
  const t=travel;
  const p=between(from,world,t);
  p.depth=mix(depth,world.depth,t);p.visible=p.depth>1.5;
  return {p,axes,scale};
}

export function missilePose(m,game,cam,v,jet,tempo=1){
  const enemy=m.sourceId!=null,station=m.station,type=station?.type??genericMissile;
  const internal=station?.internal,age=m.age*tempo;
  const hot=age-ignitionTime(internal);
  const world=project(m,cam,v);
  let p=world,scale=scaleAt(v,p),foreground=false,clip=false,hidden=false;
  let axes=contactAxes({x:m.x,z:m.z,alt:m.alt,pitch:m.pitch,heading:m.heading,bank:(m.bank??0)+.34*Math.sin(m.age*5.7)},cam);
  if(!enemy&&station&&!game.rear&&hot<.28){
    const phase=launchPhase(age,internal);
    const start=releasePoint(game,cam,v,jet,m,phase,world);
    p=start.p;scale=mix(start.scale,scale,phase.blend);
    axes=blendAxes(start.axes,axes,phase.blend);
    foreground=true;clip=!jet;hidden=internal&&age<.145;
  }else if(enemy&&station&&m.age<.22){
    const b=game.bots.find(b=>b.id===m.sourceId);
    if(b&&!b.occluded){
      const from=project(b,cam,v);
      if(from.visible&&world.visible){
        const span=clamp(v.f*28/Math.max(9,from.range)*(b.scale??1),8,245);
        const local=contactAxes(b,cam),t=smooth(m.age/.22);
        const rack=mountedMissilePoint({...from,span,wingFlex:clamp(Math.abs(b.lastTurn??0)*.074,0,.095),viewAxes:local},b.model,station);
        p={...world,...between(rack,world,t)};
        axes=blendAxes(local,axes,t);scale=mix(span*.5,scale,t);
      }
    }
  }
  const tail=endPoint(p,axes[2],type.length*scale*.5);
  return {m,p,tail,axes,type,scale,hot,enemy,foreground,clip,hidden};
}

// A tapered pixel flame with a hot centre, gaps in the outer flame and
// short-lived flecks. Looking straight into the tail reveals the hot core.
function exhaust(c,tail,axis,scale,type,hot,enemy,night,compact,reduced){
  if(hot<0)return;
  const forward=Math.hypot(axis[0],axis[1]),s=Math.min(1,forward);
  const dx=-axis[0]/(forward||1),dy=-axis[1]/(forward||1);
  const beat=reduced?1:1+.089*Math.sin(hot*75)+.065*Math.cos(hot*123);
  const flash=reduced?0:1-smooth(hot/.145);
  const swell=1+.56*flash+.26*(1-smooth(hot/.53));
  const head=axis[2]>.31?.79:1;
  const size=clamp(scale*type.radius*1.76+.75,1.03,5.2)*swell;
  const length=clamp(scale*type.length*.92,4,42)*swell*beat*(.05+.95*s);
  const x=tail.x,y=tail.y,a=c.globalAlpha;
  const amount=(enemy?.78:1)*head;
  const color=enemy?'#ff5833':'#ff8231';
  c.globalAlpha=a*amount;
  if(flash>0&&night)glow(c,x,y,size*7.35,.40*flash);
  glow(c,x+dx*length*.24,y+dy*length*.24,size*(night?4.05:2.97),night?.98:.75);
  if(s>.035){
    const n=Math.min(58,Math.ceil(length)),w=size*(.75+.25*s);
    for(let k=n;k>=0;k--){
      const t=k/n,bump=1+.15*Math.cos(t*19-(reduced?0:hot*41));
      const radius=w*(1-t)**.76*bump;
      const drift=reduced?0:w*.18*t*Math.sin(t*14-hot*56);
      const px=x+dx*t*length-dy*drift,py=y+dy*t*length+dx*drift;
      const segment=(r,col)=>{
        const width=Math.max(1,Math.round(r*2));
        c.fillStyle=col;c.fillRect(Math.round(px-width*.5),Math.round(py-width*.5),width,width);
      };
      c.globalAlpha=a*amount*(1-.6*t);
      segment(radius,color);
      if(t<.81)segment(radius*.75,'#ffcb65');
      if(t<.53)segment(radius*.46,enemy?'#fff1bd':'#ffffe2');
    }
    if(!compact&&!reduced&&length>10){
      for(let i=0;i<5;i++){
        const t=(i*.379+hot*6)%1,across=Math.sin(i*13.1+1)*size*(.9+t*.81);
        const px=x+dx*length*(t+.19)-across*dy,py=y+dy*length*(t+.19)+across*dx;
        c.globalAlpha=a*(1-t)*amount;
        streak(c,px,py,px+dx*length*.098,py+dy*length*.098,1,i%2?'#ff9e39':'#ffe195');
      }
    }
  }
  c.globalAlpha=a*amount;
  glint(c,x,y,size*(1.52-.48*s),.93,true);
  if(flash>0){
    glint(c,x,y,size*2.23,flash*.91,false);
    if(!compact)for(let i=0;i<7;i++){
      const theta=i*2.39,r=size*(.69+(1-flash)*3.9)*(1+.4*Math.sin(i*9));
      const ex=Math.cos(theta)+dx*.66,ey=Math.sin(theta)+dy*.66;
      c.globalAlpha=a*flash*.88;
      streak(c,x+ex*r*.68,y+ey*r*.68,x+ex*r,y+ey*r,1,i%2?'#fff4af':'#ff9e3b');
    }
  }
  c.globalAlpha=a;
}

export function drawRocket(c,v,pose,night,compact,reduced){
  const {p,type,axes,scale,tail,hot,enemy}=pose;
  if(pose.hidden||!p.visible||p.depth<1.45||!visible(p,v,115))return;
  c.save();c.imageSmoothingEnabled=false;
  if(pose.clip){c.beginPath();c.rect(0,0,v.w,v.h*.798);c.clip();}
  // Keep the light behind a nose-on silhouette. At a distance a two-tone
  // three-pixel sprite reads more clearly than a subpixel triangle mesh.
  const inFront=axes[2][2]<.20;
  const burn=()=>exhaust(c,tail,axes[2],scale,type,hot,enemy,night,compact,reduced);
  if(!inFront)burn();
  if(scale>=11)drawMissileModel(c,p,type,scale,axes,null);
  else{
    const half=type.length*scale*.5;
    const nose=endPoint(p,axes[2],-half);
    streak(c,tail.x,tail.y,nose.x,nose.y,2,'#384458');
    streak(c,tail.x,tail.y,nose.x,nose.y,1,enemy?'#ffc593':'#fffada');
  }
  if(inFront)burn();
  c.restore();
}

const life=1.64;
const knot=(pose,cam,v,time)=>{
  const {p,m,tail,hot}=pose;
  // The initial nozzle is over the wing. From separation on, use world
  // coordinates, even off screen. Panning never drags old smoke with the jet.
  const centre=(pose.foreground||pose.enemy&&m.age<.22)&&p.depth>1.5&&visible(p,v,120)?
    pointOnRay(cam,(tail.x-v.cx)/v.f,(tail.y-v.cy)/v.f,p.depth):
    {x:m.x,z:m.z,alt:m.alt};
  return {...centre,time,hot,phase:m.age*37+(m.station?.slot??1)*7};
};

function ribbon(c,a,b,width,colour,alpha){
  c.globalAlpha=alpha;c.lineWidth=width;c.strokeStyle=colour;
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}

// Remains alive after a projectile disappears. The oldest knots are removed
// both during long flights and after impact. No use of the simulation RNG.
export class MissileWakes{
  constructor(){this.clear();}
  clear(){this.paths=new Map();this.last=-Infinity;}
  sample(poses,cam,v,time){
    if(time<this.last)this.clear();
    if(time===this.last)return;
    this.last=time;
    for(const pose of poses){
      if(pose.hot<0||pose.hidden)continue;
      let path=this.paths.get(pose.m);
      if(!path){path={knots:[],next:time,enemy:pose.enemy};this.paths.set(pose.m,path);}
      if(time>=path.next){
        const node=knot(pose,cam,v,time);
        path.knots.unshift(node);path.next=time+(pose.hot<.38?.022:.039);
      }
    }
    for(const [m,{knots}] of this.paths){
      while(knots.length&&(time-knots.at(-1).time>life||knots.length>48))knots.pop();
      if(!knots.length)this.paths.delete(m);
    }
  }
  draw(c,cam,v,poses,time,wind,night,compact,reduced){
    if(!this.paths.size)return;
    const alpha=c.globalAlpha;
    c.save();c.lineCap='round';c.imageSmoothingEnabled=false;
    for(const [m,path] of this.paths){
      const {knots,enemy}=path,head=poses.find(p=>p.m===m);
      const opacity=alpha*(enemy?.77:1)*(reduced?.62:1);
      const lit=night?'#ffe1ae':'#ffe7b0',cool=night?'#bcc9e0':'#fffcef';
      let prev=head&&!head.hidden&&head.p.depth>2?head.tail:null,priorWidth;
      for(let i=0;i<knots.length;i++){
        const k=knots[i],age=time-k.time,u=sat(age/life);
        if(age<0||u>=1)break;
        const drift=age*(.14+.43*u),phase=k.phase;
        const here=project({x:k.x+age*(wind?.windX??0)+drift*Math.cos(phase),
          z:k.z+age*(wind?.windZ??0)+drift*Math.sin(phase*.72),
          alt:k.alt+age*(.51+.29*Math.sin(phase*.53))+.45*u*u},cam,v);
        if(here.depth<3||!visible(here,v,90)){prev=null;continue;}
        const launch=1-smooth(k.hot/.22),heat=1-smooth(age/.18);
        const fade=opacity*(1-u)**1.42*smooth((here.depth-3)/10);
        const grain=1+.14*Math.sin(phase+age*1.6);
        const w=clamp(v.f*(.105+u*.95+.13*launch)/here.depth,.75,10)*grain;
        const gap=prev?Math.hypot(here.x-prev.x,here.y-prev.y):0;
        if(prev&&gap>.22&&gap<v.w*.45){
          if(!compact&&!reduced)ribbon(c,prev,here,w*2.20,night?'#6679a2':'#8a8490',fade*.15);
          const thick=sat((w-1)/3);
          ribbon(c,prev,here,Math.max(.86,w*.77),cool,fade*(.57+.22*heat-.36*thick));
          if(w>1.1&&gap>w*1.3&&!reduced){
            // Vary the width across each span and break up long near-camera
            // intervals. Subdivide by screen coverage, capped for mobile.
            const count=Math.min(compact?4:11,Math.ceil(gap/Math.max(2.8,w*.96)));
            for(let n=1;n<count;n++){
              const f=n/count;
              const a=phase+f*9.712,b=phase*.633+f*6.59;
              const reach=mix(priorWidth??w,w,f);
              const size=reach*(2.4+.81*Math.sin(b)+.93*launch);
              const x=mix(prev.x,here.x,f)+reach*.73*Math.sin(a);
              const y=mix(prev.y,here.y,f)+reach*.72*Math.cos(b);
              c.globalAlpha=fade*(.22+.11*thick+.08*Math.cos(a));
              puff(c,night?'night':'day',x,y,size*1.20,size);
            }
          }
          if(heat>.1)ribbon(c,prev,here,Math.max(1,w*.54),lit,fade*heat*.71);
        }
        // Sparse, asymmetrical puffs break up the ribbon as it cools.
        if(w>1.04&&(!compact||Math.sin(phase)<.37)&&(!reduced||Math.sin(phase)<-.2)){
          const diameter=clamp(w*(2.25+launch*1.3+.78*Math.sin(phase*.36)),2,38);
          const x=here.x+Math.sin(phase)*w*.67,y=here.y+Math.cos(phase*.89)*w*.52;
          c.globalAlpha=fade*(.24+.16*launch)*(.57+.43*sat(gap/diameter));
          puff(c,night?'night':'day',x,y,diameter*1.19,diameter);
          if(heat>.13&&!reduced){
            c.globalAlpha=fade*heat*(.23+.32*launch);
            puff(c,'lit',x,y,diameter*.81,diameter*.69);
          }
        }
        prev=here;priorWidth=w;
      }
    }
    c.restore();
  }
}

export function drawAllyLaunch(c,rack,target,age,span,reduced){
  if(age<.13)return;
  const hot=age-.32,t=smooth(hot/.34);
  const from={x:rack.x,y:rack.y+Math.min(span*.12,12)*smooth((age-.13)/.19)};
  const p=between(from,target,t);
  const axes=missileView(Math.atan2(target.y-from.y,target.x-from.x));
  const scale=clamp(span*.34,8,36),tail=endPoint(p,axes[2],supportMissile.length*scale*.5);
  c.save();c.imageSmoothingEnabled=false;
  if(hot>0){
    const trail=between(from,target,Math.max(0,t-.47));
    ribbon(c,trail,tail,clamp(scale*.06,.8,2.8),'#fff3dc',.53);
  }
  c.globalAlpha=1;
  drawMissileModel(c,p,supportMissile,scale,axes,null);
  exhaust(c,tail,axes[2],scale,supportMissile,hot,false,false,false,reduced);
  c.restore();
}
