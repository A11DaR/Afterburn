import {machNumber} from './interceptor-physics.js?v=altitude-48';
import {axesFor,clamp,project,TAU} from './geometry.js?v=camera-4';

// Game airspeed is in knots. The separate reset threshold prevents repeated
// booms when the airspeed hovers around the transition.
export function trackMach(aircraft,knots,metres){
  aircraft.mach=machNumber(knots,metres);
  if(aircraft.supersonic){
    if(aircraft.mach<.96)aircraft.supersonic=false;
    return false;
  }
  if(!(aircraft.mach>=1))return false;
  aircraft.supersonic=true;
  return true;
}

function offset(origin,{forward,right,up},along,lateral,vertical){
  return {x:origin.x+forward.x*along+right.x*lateral+up.x*vertical,
    alt:origin.alt+forward.y*along+right.y*lateral+up.y*vertical,
    z:origin.z+forward.z*along+right.z*lateral+up.z*vertical};
}

function ribbon(c,view,camera,points,width,opacity){
  if(opacity<.008)return;
  c.save();
  c.beginPath();
  let open=false,visible=false;
  for(const world of points){
    const p=project(world,camera,view);
    if(p.depth<1||p.x< -view.w||p.x>view.w*2||p.y< -view.h||p.y>view.h*2){open=false;continue;}
    if(open){c.lineTo(p.x,p.y);visible=true;}else c.moveTo(p.x,p.y);
    open=true;
  }
  if(visible){
    const alpha=c.globalAlpha;
    c.lineCap='round';c.lineJoin='round';
    c.globalAlpha=alpha*opacity*.39;c.strokeStyle='#b0d9e5';c.lineWidth=width*2.6;c.stroke();
    c.globalAlpha=alpha*opacity;c.strokeStyle='#edf7f4';c.lineWidth=width;c.stroke();
  }
  c.restore();
}

export function drawCobraWake(c,v,cam,body,span,amount,clock,compact=false){
  if(amount<.035||span<16)return;
  const centre=project(body,cam,v);
  if(centre.depth<1)return;
  const yaw=body.yaw??body.heading,pitch=body.pitch+(body.cobraLift??0);
  const airframe=axesFor(yaw,pitch,body.bank),wake=axesFor(body.trackYaw??yaw,body.pathPitch??body.pitch);
  const radius=clamp(span*.49*centre.depth/v.f,1.2,19);
  const count=compact?13:23,width=clamp(span*.017,.65,3.5);
  for(const side of [-1,1]){
    const wing=offset(body,airframe,-radius*.23,side*radius*.82,radius*.04);
    const points=[];
    for(let i=0;i<=count;i++){
      const t=i/count,roll=side*(clock*7.6-t*TAU*1.39);
      const curl=radius*t*(.23+.32*amount);
      points.push(offset(wing,wake,-radius*t*(2.6+.9*amount),
        side*radius*.46*t+Math.cos(roll)*curl,Math.sin(roll)*curl-radius*t*t*.22));
    }
    const mid=Math.floor(count*.49);
    ribbon(c,v,cam,points.slice(0,mid+1),width,amount*.59);
    ribbon(c,v,cam,points.slice(mid),width*.70,amount*.31);
    if(compact)continue;
    const mist=Array.from({length:9},(_,i)=>{
      const t=i/8;
      return offset(body,airframe,radius*(.52-.97*t),side*radius*(.21+.68*t),
        radius*(.035+.17*Math.sin(t*Math.PI)));
    });
    ribbon(c,v,cam,mist,width*2.15,amount*.26);
  }
}

export function drawCobraCanopy(c,v,strength,time){
  if(strength<.06)return;
  c.save();
  c.strokeStyle='#d9eff1';c.lineCap='round';
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const drift=Math.sin(time*5+i*.81)*v.h*.035;
    c.beginPath();c.moveTo(v.cx+side*v.w*.49,v.h*(.82+i*.041));
    c.bezierCurveTo(v.cx+side*v.w*.34,v.h*(.78+i*.035)+drift,
      v.cx+side*v.w*.32,v.h*.54-drift,v.cx+side*v.w*.47,v.h*(.37+i*.05));
    c.lineWidth=clamp(v.w*.0045-i*.6,1,4);c.globalAlpha=strength*(.15-i*.031);c.stroke();
  }
  c.restore();
}

export function drawSonicWave(c,v,cam,fx,player,chase,compact){
  const t=fx.age/fx.ttl,power=(1-t)**1.6;
  const axis=axesFor(fx.heading,fx.pitch,fx.bank),count=compact?16:30;
  const ring=(anchor,back,radius,width,alpha)=>{
    const points=Array.from({length:count+1},(_,i)=>{
      const a=i/count*TAU;
      return offset(anchor,axis,back,Math.cos(a)*radius,Math.sin(a)*radius);
    });
    ribbon(c,v,cam,points,width,alpha);
  };
  const anchor=fx.self?player:offset(fx.anchor,axis,Math.min(.28,fx.age)*fx.travel,0,0);
  if(t<.38&&(!fx.self||chase)){
    const veil=power*(1-t/.38);
    const facets=compact?8:14;
    c.save();c.fillStyle='#d5eef2';
    for(let i=0;i<facets;i++){
      const a=i/facets*TAU,b=(i+1)/facets*TAU;
      const point=(angle,back,r)=>project(offset(anchor,axis,back,Math.cos(angle)*r,Math.sin(angle)*r),cam,v);
      const rim=6.3+fx.age*12;
      const points=[point(a,-.9,2.65),point(b,-.9,2.65),point(b,-6.9,rim),point(a,-6.9,rim)];
      if(points.some(p=>p.depth<2))continue;
      c.globalAlpha=veil*(.041+.032*(1+Math.sin(a))*.5);
      c.beginPath();c.moveTo(points[0].x,points[0].y);
      for(const p of points.slice(1))c.lineTo(p.x,p.y);
      c.closePath();c.fill();
    }
    c.restore();
    ring(anchor,-1.6,4.2+fx.age*13,3,veil*.43);
    if(!compact)ring(anchor,-4.5,6.7+fx.age*14,2,veil*.26);
  }
  ring(fx.anchor,-fx.age*4,3+fx.age*41,clamp(v.w*.0038,1,3.6),power*.67);
  if(!compact&&t>.09)ring(fx.anchor,-fx.age*5-1,2.5+fx.age*33,1.25,power*.32);
  if(fx.self&&!chase&&!player.rear&&t<.42){
    c.save();c.beginPath();
    c.ellipse(v.cx,v.cy,v.w*(.13+t*.91),v.h*(.10+t*.75),0,0,TAU);
    c.lineWidth=clamp(v.w*.0045,1.5,4);c.globalAlpha=power*.23;c.strokeStyle='#def4f4';c.stroke();c.restore();
  }
}
