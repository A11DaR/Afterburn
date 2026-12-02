import {clamp,approach,angleDiff,relativeTo,recordTrail} from './geometry.js?v=camera-4';

export function makeWing(p){
  return [-1,1].map((side,i)=>({
    id:p.nextId++,side,name:'Вектор-'+(i+2),model:p.strikeAircraft,x:p.x+side*(i?30:27),z:p.z+(i?49:43),
    alt:p.alt+(i?2:7),heading:p.yaw,pitch:0,bank:0,speed:p.speed,hp:100,wait:i?6.7:3.8,
    fire:0,hit:0,fall:0,crashed:false,history:[],sampleIn:0
  }));
}

export function hitWing(p,w,damage){
  if(w.hp<=0)return;
  w.hp=Math.max(0,w.hp-damage);w.hit=.28;
  if(!w.hp){
    p.ground.radio=w.name+' сбит.';
    p.emit('wingmateLost',w);
  }else if(w.hp<50){
    p.ground.radio=w.name+' повреждён!';
    p.emit('wingmateHit',w);
  }
}

export function advanceWing(p,dt,attack){
  const sn=Math.sin(p.trackYaw),cs=Math.cos(p.trackYaw);
  const floorAt=p.heightAt;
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
    const cycle=p.time*.77+(w.side<0?0:2.6);
    const offset=w.side*(37+18*Math.sin(cycle*.68));
    const lead=(w.side<0?41:53)+23*Math.sin(cycle*.51);
    const x=p.x+sn*lead+cs*offset,z=p.z+cs*lead-sn*offset;
    const alt=Math.max(floorAt(x,z)+13,p.alt+5+w.side*4+5*Math.cos(cycle));
    const dx=x-w.x,dz=z-w.z;
    const error=Math.hypot(dx,dz),step=Math.min(1,dt*(.85+Math.min(2.6,error*.03)));
    const desired=error>3?Math.atan2(dx,dz):p.trackYaw;
    const yaw=angleDiff(desired,w.heading);
    w.heading=angleDiff(w.heading+clamp(yaw,-1.45*dt,1.45*dt),0);
    w.bank=approach(w.bank,clamp(yaw*.62,-.70,.70),4.5,dt);
    w.pitch=approach(w.pitch,clamp((alt-w.alt)*.045,-.27,.38),4.1,dt);
    w.x+=dx*step;w.z+=dz*step;
    w.alt=Math.max(floorAt(w.x,w.z)+7,approach(w.alt,alt,1.9,dt));
    w.speed=approach(w.speed,p.speed+error*1.1,2.1,dt);recordTrail(w,dt,.070,25);
    w.wait-=dt;
    if(w.wait>0)continue;
    let target=null,nearest=194;
    for(const t of p.ground.targets){
      if(t.claimed)continue;
      const sight=relativeTo(t,w);
      if(sight.range>=nearest||Math.abs(angleDiff(sight.bearing,w.heading))>1.19||p.terrainBetween(w,t))continue;
      nearest=sight.range;target=t;
    }
    if(target){
      w.fire=.31;w.aim={x:target.x,z:target.z,alt:target.alt};
      w.wait=5.25+(w.side>0?1.4:.15)+p.random()*.65;
      attack(target,target.kind==='rifle'?21:29);
    }
  }
}
