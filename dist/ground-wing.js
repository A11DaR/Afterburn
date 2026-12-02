import {clamp,approach,angleDiff,relativeTo,recordTrail} from './geometry.js?v=camera-4';

const ATTACK_RANGE=228, WITHDRAW_HP=33;
const targetPriority={sam:62,tank:30,rifle:0};

export function makeWing(p){
  return [-1,1].map((side,i)=>({
    id:p.nextId++,side,name:'Вектор-'+(i+2),callsign:'Vector-'+(i+2),model:p.strikeAircraft,x:p.x+side*(i?30:27),z:p.z+(i?49:43),
    alt:p.alt+(i?2:7),heading:p.yaw,pitch:0,bank:0,speed:p.speed,hp:100,wait:i?6.7:3.8,
    fire:0,hit:0,fall:0,crashed:false,history:[],sampleIn:0,state:'formation',target:null,scanIn:0,
    breakSide:side,evadeIn:0,flares:3
  }));
}

function call(p,w,ru,en,urgent=false){
  if(!urgent&&p.time<(p.ground.radioUntil??0))return;
  p.ground.radio=[w.name+' · '+ru,w.callsign+' · '+en];
  p.ground.radioUntil=p.time+3;
}

export function hitWing(p,w,damage){
  if(w.hp<=0)return;
  const before=w.hp;
  w.hp=Math.max(0,w.hp-damage);w.hit=.28;
  if(!w.hp){
    w.state='lost';w.target=null;
    call(p,w,'сбит.','is down.',true);
    p.emit('wingmateLost',w);
  }else if(before>WITHDRAW_HP&&w.hp<=WITHDRAW_HP){
    w.state='withdraw';w.target=null;
    call(p,w,'повреждён, выхожу из атаки.','taking damage, breaking off.',true);
    p.emit('wingmateHit',w);
  }
}

function evadeThreat(p,w){
  for(const shot of p.ground.shots){
    if(shot.target!==w||shot.diversion||shot.evaded||shot.kind==='tracer')continue;
    const guided=shot.kind==='wingMissile';
    const dx=w.x-shot.x,dz=w.z-shot.z,dy=w.alt-shot.alt,range=Math.hypot(dx,dz,dy);
    if(range>(guided?86:92)||range<10)continue;
    const closing=(dx*shot.dx+dz*shot.dz+dy*shot.dy)/(range*Math.hypot(shot.dx,shot.dz,shot.dy)||1);
    if(closing<(guided?.25:.87))continue;
    shot.evaded=true;
    const cross=Math.cos(p.trackYaw)*dx-Math.sin(p.trackYaw)*dz;
    w.breakSide=Math.abs(cross)>9?Math.sign(cross):w.side;
    w.evadeIn=guided?1.6:1.2;
    if(guided&&w.flares){
      w.flares--;
      shot.diversion={x:w.x-Math.sin(w.heading)*18,z:w.z-Math.cos(w.heading)*18,alt:w.alt-8};
      shot.ttl=Math.min(1.35,shot.ttl);
      call(p,w,'ракета, сбрасываю ловушки.','missile incoming, dropping flares.');
      p.emit('wingmateFlare',w);
    }else if(guided)call(p,w,'ловушек нет, ухожу манёвром.','out of flares, breaking away.');
    else call(p,w,'ухожу от снаряда.','breaking away from a shell.');
    break;
  }
}

function selectTarget(p,w,reserved){
  let best=null,bestScore=Infinity;
  for(const target of p.ground.targets){
    if(target.claimed||target.id===p.lockId||reserved.has(target))continue;
    const sight=relativeTo(target,w);
    const bearing=Math.abs(angleDiff(sight.bearing,p.trackYaw));
    if(sight.range>ATTACK_RANGE+40||bearing>1.44||p.terrainBetween(w,target))continue;
    const score=sight.range+bearing*26-targetPriority[target.kind]-(target===w.target?16:0);
    if(score>=bestScore)continue;
    best=target;bestScore=score;
  }
  return best;
}

export function advanceWing(p,dt,attack){
  const sn=Math.sin(p.trackYaw),cs=Math.cos(p.trackYaw);
  const floorAt=p.heightAt;
  const reserved=new Set();
  for(const w of p.ground.wing){
    if(w.crashed)continue;
    w.fire=Math.max(0,w.fire-dt);w.hit=Math.max(0,w.hit-dt);
    if(w.hp<=0){
      w.fall+=dt;w.bank=angleDiff(w.bank+w.side*1.7*dt,0);
      w.heading+=w.side*.25*dt;w.pitch=approach(w.pitch,-.74,2.7,dt);
      w.x+=Math.sin(w.heading)*w.speed/14*dt;
      w.z+=Math.cos(w.heading)*w.speed/14*dt;
      w.alt-=(7+w.fall*13)*dt;
      const floor=floorAt(w.x,w.z);
      recordTrail(w,dt,.070,25);
      if(w.alt<=floor+2){
        w.alt=floor+1;w.crashed=true;p.emit('wingmateCrash',w);
      }
      continue;
    }
    evadeThreat(p,w);
    w.evadeIn=Math.max(0,w.evadeIn-dt);w.scanIn-=dt;
    const withdrawing=w.hp<=WITHDRAW_HP;
    const evading=w.evadeIn>0;
    if(withdrawing||evading)w.target=null;
    else if(w.scanIn<=0||(w.target&&(w.target.hp<=0||w.target.claimed||w.target.id===p.lockId||reserved.has(w.target)))){
      w.target=selectTarget(p,w,reserved);w.scanIn=.24+w.side*.036;
    }
    if(w.target)reserved.add(w.target);
    w.state=evading?'evade':withdrawing?'withdraw':w.target?'attack':'formation';
    const cycle=p.time*.77+(w.side<0?0:2.6);
    const targetOffset=w.target?(w.target.x-p.x)*cs-(w.target.z-p.z)*sn:0;
    const offset=evading?w.breakSide*(54+31*w.evadeIn):withdrawing?w.side*76:
      w.side*(37+12*Math.sin(cycle*.68))+clamp(targetOffset*.19,-14,14);
    const lead=evading?13:withdrawing?-57:(w.side<0?42:55)+18*Math.sin(cycle*.51);
    const x=p.x+sn*lead+cs*offset,z=p.z+cs*lead-sn*offset;
    const high=evading?23+19*w.evadeIn:withdrawing?41:w.target?3:10;
    const alt=Math.max(floorAt(x,z)+17,floorAt((x+w.x)*.5,(z+w.z)*.5)+14,p.alt+high+w.side*5+5*Math.cos(cycle));
    const dx=x-w.x,dz=z-w.z;
    const error=Math.hypot(dx,dz),step=Math.min(1,dt*((evading?1.4:.85)+Math.min(2.6,error*.03)));
    const desired=error>3?Math.atan2(dx,dz):p.trackYaw;
    const yaw=angleDiff(desired,w.heading);
    w.heading=angleDiff(w.heading+clamp(yaw,-1.45*dt,1.45*dt),0);
    w.bank=approach(w.bank,clamp(yaw*.62,-.70,.70),4.5,dt);
    w.pitch=approach(w.pitch,clamp((alt-w.alt)*.045,-.27,.38),4.1,dt);
    w.x+=dx*step;w.z+=dz*step;
    w.alt=Math.max(floorAt(w.x,w.z)+7,approach(w.alt,alt,1.9,dt));
    w.speed=approach(w.speed,p.speed+error*1.1,2.1,dt);recordTrail(w,dt,.070,25);
    w.wait-=dt;
    const target=w.target;
    if(w.wait>0||!target)continue;
    const sight=relativeTo(target,w);
    if(sight.range>ATTACK_RANGE||Math.abs(angleDiff(sight.bearing,w.heading))>1.24||p.terrainBetween(w,target))continue;
    w.fire=.31;w.aim={x:target.x,z:target.z,alt:target.alt};
    w.wait=4.8+(w.side>0?1.2:.15)+p.random()*.65;
    attack(target,target.kind==='rifle'?21:30);
  }
}
