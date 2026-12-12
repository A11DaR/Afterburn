import {axesFor,clamp,project} from './geometry.js?v=camera-4';

const sat=x=>clamp(x,0,1);
const random=i=>Math.sin(i*123.78+.25)*.5+.5;

// Delayed pairs take their own snapshot. After release, the whole ribbon
// stays in the scene even if the aircraft rolls or the pilot changes views.
export function flareVolley(source,self,weather,ally=false){
  const {windX=0,windZ=0}=weather??{};
  return {type:'volley',source,self,ally,windX,windZ,age:0,ttl:2.65,pairs:[]};
}
function emission(fx,i){
  const p=fx.source,axes=axesFor(p.yaw??p.heading??0,p.pitch??0,p.bank??0);
  const speed=(p.speed??44)/(fx.self||fx.ally?9:1);
  return {x:p.x,z:p.z,alt:p.alt,...axes,speed,seed:i*17+p.x*.024};
}
function fireball(c,x,y,r,power,compact){
  if(power<.02)return;
  const alpha=c.globalAlpha;c.globalAlpha=alpha*power;
  if(compact){
    c.fillStyle='#ff8c3b38';c.fillRect(x-r*2.6,y-r*2.6,r*5.2,r*5.2);
  }else{
    const halo=c.createRadialGradient(x,y,0,x,y,r*6.5);
    halo.addColorStop(0,'#ffebbddd');halo.addColorStop(.28,'#ffab5080');halo.addColorStop(1,'#ff673100');
    c.fillStyle=halo;c.fillRect(x-r*7,y-r*7,r*14,r*14);
  }
  c.fillStyle='#ff9c49';c.fillRect(Math.round(x-1.55*r),Math.round(y-r),Math.ceil(3.1*r),Math.ceil(2*r));
  c.fillStyle='#fff8cf';c.fillRect(Math.round(x-r),Math.round(y-.74*r),Math.ceil(2*r),Math.ceil(1.5*r));
  c.fillStyle='#fff';c.fillRect(Math.round(x-.44*r),Math.round(y-.67*r),Math.ceil(r),Math.ceil(1.34*r));
  if(r>1.6){
    c.globalAlpha*=.62;c.fillStyle='#ffe693';
    c.fillRect(x-3.8*r,Math.floor(y),7.6*r,1);c.fillRect(Math.floor(x),y-2*r,1,r*4);
  }
  c.globalAlpha=alpha;
}

export function drawFlareVolley(c,v,cam,fx,chase,rear,compact,reduced){
  const cockpit=fx.self&&!chase&&!rear;
  const steps=compact||reduced?6:12;
  c.save();c.lineCap='round';c.lineJoin='round';
  const alpha=c.globalAlpha;
  for(let i=0;i<5;i++){
    const age=fx.age-i*.112;
    if(age<0)break;
    const p=fx.pairs[i]??=emission(fx,i);
    if(age>2.16||reduced&&i%2)continue;
    const {right,up,forward}=p;
    for(const side of [-1,1]){
      const seed=p.seed+side*13;
      const life=1.25+random(seed)*.47;
      const head=sat((life-age)*3.3),tail=sat((2.16-age)*1.37);
      const spread=(fx.self?10:18)*(1.06-i*.092+random(seed+2)*.17);
      const loft=(fx.self?1:1.7)*(i*2.27-2.65+random(seed+4));
      const pos=(t,lag)=>{
        // In the forward cockpit only the peripheral glow and hot streak
        // reflected in the canopy are visible.
        if(cockpit){
          return {x:v.cx+side*v.w*(.302+t*.335+i*.016),y:v.h*(.695-.36*t+i*.022+t*t*.18),
            depth:32,visible:true};
        }
        const curve=1-Math.exp(-1.34*t),drift=t+.63*lag;
        // Smoke retains a little motion along the path it came from.
        const carry=lag*.92/(1+lag*.57);
        const travel=p.speed*(curve/1.34+carry)-1.8-1.2*t;
        const lateral=side*(1.35+spread*curve)+.31*Math.sin(t*14+seed)*lag;
        const rise=-.24+loft*curve+.15*lag*Math.cos(12*t+seed);
        return project({
          x:p.x+forward.x*travel+right.x*lateral+up.x*rise+fx.windX*drift,
          z:p.z+forward.z*travel+right.z*lateral+up.z*rise+fx.windZ*drift,
          alt:p.alt+forward.y*travel+right.y*lateral+up.y*rise-2.78*t*t+lag*.62
        },cam,v);
      };
      const end=pos(age,0),length=Math.min(age,.74);
      let last=end;
      for(let k=1;k<=steps;k++){
        const f=k/steps,lag=length*f,u=age-lag;
        const q=pos(u,lag);
        if(last.depth>2&&q.depth>2&&Math.abs(q.x-last.x)<v.w*.48&&Math.abs(q.y-last.y)<v.h*.62){
          const size=clamp(v.f*.13/q.depth,.65,3.5),hot=f<.28&&head>0;
          c.globalAlpha=alpha*(1-f*.91)*tail*(cockpit?.58:1)*(hot?.88*head:.28);
          c.strokeStyle=hot?(f<.14?'#fff9cd':'#ffbb68'):(f>.58?'#c3bab0':'#ffe4c6');
          c.lineWidth=Math.max(1,size*(hot?1.4-f:1.08+f*1.76));
          c.beginPath();c.moveTo(last.x,last.y);c.lineTo(q.x,q.y);c.stroke();
          if(hot&&!compact&&!reduced){
            const flake=random(seed+k+Math.floor(age*14));
            c.fillStyle='#ffd57a';c.fillRect(q.x+side*size*flake*2,q.y+size*(1-flake)*2,size*.73,1.3);
          }
        }
        last=q;
      }
      if(end.depth>2&&end.x>-30&&end.x<v.w+30&&end.y>-30&&end.y<v.h+30){
        c.globalAlpha=alpha;
        const r=clamp(.145*v.f/end.depth,.88,4.2)*(reduced?1:1+.11*Math.sin(33*age+seed));
        fireball(c,end.x,end.y,r,head*(cockpit?.75:1),compact);
      }
    }
  }
  c.restore();
}
