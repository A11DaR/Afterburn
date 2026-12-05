import {clamp,project} from './geometry.js?v=camera-4';
import {contactAxes,drawMissileModel,missileView,mountedMissilePoint} from './intercept-art.js?v=blast-cinematic-33';
import {ignitionTime,supportMissile} from './missile-stores.js?v=night-13';

function plume(ctx,back,nx,ny,length,width,color){
  ctx.beginPath();
  ctx.moveTo(back.x-ny*width,back.y+nx*width);
  ctx.lineTo(back.x+ny*width,back.y-nx*width);
  ctx.lineTo(back.x-nx*length,back.y-ny*length);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}

function rocket(ctx,p,type,scale,axes,aircraft,flame=0){
  const [x,y]=drawMissileModel(ctx,p,type,scale,axes,aircraft);
  if(!flame)return;
  const tail=type.length*scale*.5,back={x:p.x-x*tail,y:p.y-y*tail};
  const projected=Math.hypot(x,y);
  if(projected<.14){
    const pixel=scale>14?2:1;
    ctx.fillStyle='#ffcc8b';ctx.fillRect(Math.round(back.x),Math.round(back.y),pixel,pixel);
    return;
  }
  const nx=x/projected,ny=y/projected;
  const length=clamp(scale*type.length*.32*(.43+.57*projected)*flame,1,15);
  const width=clamp(scale*type.radius*.91,.55,2.1);
  plume(ctx,back,nx,ny,length,width,'#e99b5f');
  plume(ctx,back,nx,ny,length*.57,width*.53,'#ffe1a0');
}

function vapor(ctx,a,b,width,alpha){
  ctx.globalAlpha=alpha;
  ctx.beginPath();ctx.moveTo(Math.round(a.x),Math.round(a.y));
  ctx.lineTo(Math.round(b.x),Math.round(b.y));
  ctx.lineWidth=width;ctx.lineCap='butt';ctx.strokeStyle='#d7d6c6';ctx.stroke();
}

function pointBetween(a,b,t){
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}

export function drawFlyingMissile(ctx,m,p,cam,v,type,enemy,opacity){
  const scale=clamp(v.f*3.1/Math.max(2,p.depth),4,28);
  const ignition=ignitionTime(m.station?.internal);
  ctx.save();
  let nearer=null;
  for(let i=1;i<m.history.length;i++){
    if(m.age-i*.055<ignition)break;
    const s=project(m.history[i],cam,v);
    if(!s.visible||s.depth<4||s.x< -20||s.y< -20||s.x>v.w+20||s.y>v.h+20){
      nearer=null;continue;
    }
    if(nearer&&Math.abs(nearer.x-s.x)<v.w*.25&&Math.abs(nearer.y-s.y)<v.h*.24){
      const fade=(1-i/m.history.length)**1.6;
      const width=clamp(v.f*(.17+.046*i)/s.depth,.7,3.6);
      vapor(ctx,s,nearer,width,fade*.47*opacity);
    }
    nearer=s;
  }
  if(p.visible&&p.range>=3&&p.x>-40&&p.y>-40&&p.x<v.w+40&&p.y<v.h+40){
    ctx.globalAlpha=opacity;
    const axes=contactAxes({...m,bank:m.bank??0},cam);
    rocket(ctx,p,type,scale,axes,null,m.age>ignition?(enemy?.73:.81):0);
  }
  ctx.restore();
}

export function drawCloseLaunch(ctx,v,model,shot,phase,age,jet,reduced,world){
  if(phase.blend>=1||age<(shot.station.internal?.15:0))return;
  const station=shot.station,internal=station.internal,hot=age>=phase.ignition;
  const travel=clamp((age-phase.ignition)/.28,0,1),drop=phase.release*(internal?.35:.095);
  let origin,target,axes;
  if(jet){
    origin=mountedMissilePoint(jet,model,station);
    const lateral=Math.sign(station.x)*(internal?.035:.15)*phase.release;
    const from=mountedMissilePoint(jet,model,station,lateral,-drop,travel*.95);
    target={x:from.x+(from.x-v.cx)*travel*.30,y:from.y+(v.cy-from.y)*travel*.60};
    axes=jet.viewAxes;
  }else{
    origin={x:v.cx+station.x*v.w*.27,y:v.h*.849};
    target={x:origin.x+(v.cx-origin.x)*travel*.64,y:origin.y-v.h*(.067*phase.release+.39*travel)};
    axes=missileView(Math.atan2(v.cy-target.y,v.cx-target.x));
  }
  if(world?.visible){
    const merge=phase.blend*phase.blend;
    target=pointBetween(target,{x:clamp(world.x,0,v.w),y:clamp(world.y,0,v.h)},merge);
  }
  const fade=1-phase.blend;
  const scale=(jet?jet.span*.5:clamp(v.h*.045,15,34))*(1-.45*phase.blend);
  ctx.save();
  if(!jet){
    ctx.beginPath();ctx.rect(0,0,v.w,v.h*.793);ctx.clip();
  }
  if(hot){
    let a=pointBetween(target,origin,.09);
    for(let i=1;i<=6;i++){
      const b=pointBetween(target,origin,.11+i*.145);
      b.x+=Math.round(Math.sin(i*3.4)*scale*.018);
      b.y+=Math.round(Math.cos(i*2.6)*scale*.014);
      vapor(ctx,b,a,clamp(scale*(.018+i*.005),.8,4.2),fade*(.56-i*.058));
      a=b;
    }
  }
  ctx.globalAlpha=fade;
  const flare=reduced?.86:.98+Math.sin(age*92)*.14;
  rocket(ctx,target,station.type,scale,axes,jet?model:null,hot?flare:0);
  ctx.restore();
}

export function drawAllyLaunch(ctx,rack,target,age,span,reduced){
  if(age<.13)return;
  const travel=clamp((age-.32)/.34,0,1),hot=age>=.32;
  const drop=Math.min(span*.12,12)*clamp((age-.13)/.19,0,1);
  const from={x:rack.x,y:rack.y+drop},p=pointBetween(from,target,travel);
  const axes=missileView(Math.atan2(target.y-from.y,target.x-from.x));
  const scale=clamp(span*.30,6,28);
  ctx.save();
  if(hot){
    const a=pointBetween(from,target,Math.max(0,travel-.16));
    vapor(ctx,a,p,clamp(scale*.04,.8,2.1),.42);
  }
  ctx.globalAlpha=1;
  rocket(ctx,p,supportMissile,scale,axes,null,hot?(reduced?.80:1.02):0);
  ctx.restore();
}
