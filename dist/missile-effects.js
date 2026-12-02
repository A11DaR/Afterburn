import {clamp,project,direction} from './geometry.js?v=camera-4';
import {mountedMissilePoint} from './intercept-art.js?v=launch-8';
import {ignitionTime,supportMissile} from './missile-stores.js?v=launch-8';

function shape(ctx,vertices,color){
  ctx.beginPath();ctx.moveTo(...vertices[0]);
  for(const v of vertices.slice(1))ctx.lineTo(...v);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}

function missileSprite(ctx,p,axis,size,type,flame,enemy=false){
  if(size<1)return;
  ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));
  ctx.rotate(Math.hypot(axis.x,axis.y)>.4?Math.atan2(axis.y,axis.x):-Math.PI*.5);
  ctx.scale(size/16,size/16);
  const r=type.radius*34,tail=type.tail*33,mid=type.mid*31,wing=-8+16*type.wing;
  if(flame){
    shape(ctx,[[-7,-1.8],[-11,-2.5],[-8-13*flame,-.2],[-11,2.1],[-7,1.3]],enemy?'#fa8355':'#ee9f60');
    shape(ctx,[[-7,-1.0],[-11,-1.3],[-8-7*flame,0],[-11,1.1],[-7,.9]],'#fff0be');
  }
  for(const side of [-1,1]){
    const back=type.grid?-4:-5;
    shape(ctx,[[back,0],[-5,tail*side],[-8,tail*side],[-8,0]],side>0?'#839794':'#cbd2c8');
    shape(ctx,[[wing+1.4,0],[wing-1,mid*side],[wing-2.8,mid*side],[wing-2.8,0]],side>0?'#909e98':'#dae0d0');
  }
  shape(ctx,[[-8,-r],[4,-r],[8,0],[4,r],[-8,r]],'#e2e5d8');
  shape(ctx,[[-8,0],[8,0],[4,r],[-8,r]],'#aab7ad');
  shape(ctx,[[4,-r],[8,0],[4,r]],'#'+type.nose);
  ctx.fillStyle='#af9565';ctx.fillRect(2,-r,1.15,r*2);
  ctx.fillStyle='#4b5b5b';ctx.fillRect(-8,-r,.85,r*2);
  ctx.restore();
}

function smoke(ctx,x,y,r,alpha){
  const d=Math.max(1,Math.round(r)),u=Math.round(x),v=Math.round(y);
  ctx.globalAlpha=alpha;
  ctx.fillStyle='#c4c2b0';ctx.fillRect(u-d,v-Math.floor(d*.7),2*d,Math.ceil(d*1.4));
  ctx.fillStyle='#ede5d0';ctx.fillRect(u-Math.ceil(d*.7),v-d,Math.ceil(d*1.35),d);
}

export function drawFlyingMissile(ctx,m,p,cam,v,type,enemy,opacity){
  const size=clamp(v.f*1.9/Math.max(2,p.depth),2.6,13);
  const forward=direction(m.heading,m.pitch);
  const tip=project({x:m.x+forward.x*2,z:m.z+forward.z*2,alt:m.alt+forward.y*2},cam,v);
  const last=m.history[1]&&project(m.history[1],cam,v);
  let axis={x:tip.x-p.x,y:tip.y-p.y};
  if(Math.hypot(axis.x,axis.y)<.35 && last?.visible)axis={x:p.x-last.x,y:p.y-last.y};
  const ignition=ignitionTime(m.station?.internal);
  ctx.save();
  for(let i=m.history.length-1;i>=0;i-=2){
    if(m.age-(i+1)*.055<ignition)continue;
    const s=project(m.history[i],cam,v);
    if(!s.visible||s.depth<4||s.x< -20||s.y< -20||s.x>v.w+20||s.y>v.h+20)continue;
    const fade=(1-i/m.history.length)**1.4;
    smoke(ctx,s.x,s.y,clamp(v.f*(.43+.058*i)/s.depth,.8,6),fade*.65*opacity);
  }
  if(p.visible&&p.range>=3){
    ctx.globalAlpha=opacity;
    missileSprite(ctx,p,axis,size,type,m.age>ignition ? .78 : 0,enemy);
  }
  ctx.restore();
}

export function drawCloseLaunch(ctx,v,model,shot,phase,age,jet,reduced,world){
  if(phase.blend>=1||age<(shot.station.internal?.15:0))return;
  const station=shot.station,internal=station.internal,hot=age>=phase.ignition;
  const travel=clamp((age-phase.ignition)/.28,0,1),drop=phase.release*(internal?.35:.095);
  let origin,target,aim;
  if(jet){
    origin=mountedMissilePoint(jet,model,station);
    const shotPoint=mountedMissilePoint(jet,model,station,Math.sign(station.x)*(internal?.035:.15)*phase.release,-drop,travel*.95);
    const nose=mountedMissilePoint(jet,model,station,Math.sign(station.x)*(internal?.035:.15)*phase.release,-drop,travel*.95+.44);
    aim={x:nose.x-shotPoint.x,y:nose.y-shotPoint.y};
    target={x:shotPoint.x+(shotPoint.x-v.cx)*travel*.30,y:shotPoint.y+(v.cy-shotPoint.y)*travel*.60};
  }else{
    origin={x:v.cx+station.x*v.w*.27,y:v.h*.849};
    target={x:origin.x+(v.cx-origin.x)*travel*.64,y:origin.y-v.h*(.067*phase.release+.39*travel)};
    aim={x:v.cx-target.x,y:v.cy-target.y};
  }
  if(world?.visible){
    const merge=phase.blend*phase.blend;
    target.x+=(clamp(world.x,0,v.w)-target.x)*merge;
    target.y+=(clamp(world.y,0,v.h)-target.y)*merge;
  }
  const axis=Math.hypot(aim.x,aim.y)>2?aim:{x:Math.sign(station.x)*2,y:-10};
  const size=jet?clamp(jet.span*station.type.length*.24,8,30):clamp(v.h*.032,10,26);
  ctx.save();
  if(!jet){
    ctx.beginPath();ctx.rect(0,0,v.w,v.h*.793);ctx.clip();
  }
  if(hot){
    const fade=1-phase.blend;
    const t=age-phase.ignition,flash=clamp(1-t/.14,0,1);
    for(let i=1;i<=9;i++){
      const k=i/10;
      smoke(ctx,target.x+(origin.x-target.x)*k+Math.sin(i*7)*size*.10,
        target.y+(origin.y-target.y)*k+Math.cos(i*5)*size*.07,size*(.08+.14*k),fade*(.85-.46*k));
    }
    if(!reduced&&flash>0){
      ctx.globalAlpha=flash*.9*fade;
      shape(ctx,[[target.x-size*.47,target.y],[target.x,target.y-size*.3],
        [target.x+size*.47,target.y],[target.x,target.y+size*.3]],'#ffd794');
    }
  }
  ctx.globalAlpha=1-phase.blend;
  missileSprite(ctx,target,axis,size,station.type,hot?(reduced?.80:1.04+Math.sin(age*110)*.17):0);
  ctx.restore();
}

export function drawAllyLaunch(ctx,rack,target,age,scale,reduced){
  if(age<.13)return;
  const travel=clamp((age-.32)/.34,0,1),hot=age>=.32;
  const drop=Math.min(scale*.12,12)*clamp((age-.13)/.19,0,1);
  const from={x:rack.x,y:rack.y+drop},axis={x:target.x-from.x,y:target.y-from.y};
  const tip={x:from.x+axis.x*travel,y:from.y+axis.y*travel};
  const size=clamp(scale*.16,4,18);
  ctx.save();
  if(hot){
    for(let i=0;i<7;i++){
      const behind=Math.min(travel,i*.026);
      smoke(ctx,tip.x-axis.x*behind,tip.y-axis.y*behind,size*(.13+i*.019),.63-i*.064);
    }
  }
  ctx.globalAlpha=1;
  missileSprite(ctx,tip,axis,size,supportMissile,hot?(reduced?.8:1.12):0);
  ctx.restore();
}
