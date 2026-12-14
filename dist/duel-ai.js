import {clamp,angleDiff,approach} from './geometry.js?v=camera-4';

// A pilot reacts to the other model's motion, never to the user's controls.
// Store a short observation history per round. Time freezes with the game.
export function enterDuel(game,b,pilot,side){
  b.pilot=pilot;b.model=pilot.id;b.side=side;b.slot=game.wave;
  b.state='pursue';b.timer=0;b.speed=55+pilot.pace;
  b.attackWait=pilot.attackDelay+game.random()*.36;b.decoys=pilot.decoys;b.enemyRockets=pilot.rounds;
  b.duel={sample:null,next:0,breakAt:1.1,passAt:0,repeat:0,exposed:0,
    missed:0,circling:0,sway:0,vertical:side,pressure:0,limit:3.4+game.random()*2.3,arc:0,passes:0};
}
function observe(game,b){
  const d=b.duel,t=game.waveTime,old=d.sample;
  if(t<d.next)return;
  d.next=t+b.pilot.interval*(.86+.28*game.random());
  if(b.occluded&&old)return;
  const span=old?Math.max(.05,t-old.t):1;
  const yaw=game.trackYaw;
  const rate=old?clamp(angleDiff(yaw,old.yaw)/span,-1.15,1.15):0;
  const bend=old?approach(old.bend,rate,4,span):0;
  d.repeat=old&&Math.abs(bend)>.21&&bend*old.bend>0?Math.min(3,d.repeat+span):0;
  d.sample={t,x:game.x,z:game.z,h:game.alt,yaw,bend,
    pace:old?clamp(Math.hypot(game.x-old.x,game.z-old.z)/span,0,103):game.speed/9,
    climb:old?clamp((game.alt-old.h)/span,-39,39):0};
}
function manoeuvre(b,state,seconds,course){
  b.state=state;b.timer=seconds;b.goalHeading=course;
}

export function flyDuel(game,b,dt){
  observe(game,b);
  const d=b.duel,p=b.pilot,s=d.sample,t=game.waveTime;
  const age=clamp(t-s.t,0,.74);
  const x=s.x+Math.sin(s.yaw)*s.pace*age,z=s.z+Math.cos(s.yaw)*s.pace*age;
  const height=s.h+s.climb*age;
  const toward=Math.atan2(x-b.x,z-b.z),delta=angleDiff(toward,b.heading);
  const aspect=Math.cos(toward+Math.PI-s.yaw);
  const dist=Math.hypot(x-b.x,z-b.z,height-b.alt);
  const behind=aspect<-.50&&Math.abs(delta)<1.03;
  const across=aspect>.90&&dist<255&&Math.abs(height-b.alt)<38;
  d.exposed=clamp(d.exposed+(across?1:-2)*dt,0,.8);
  d.missed=clamp(d.missed+(Math.abs(delta)>1.2?1:-1.6)*dt,0,3.8);
  // A long, close chase builds up commitment. Even an ace should be
  // vulnerable to a direction change while following its own arc.
  const chase=behind&&dist<195&&b.state==='pursue'&&!b.occluded;
  d.pressure=clamp(d.pressure+dt*(chase?1+Math.abs(s.bend)*.42:-1.9),0,8);
  // Break a mutual orbit. Roll out for a short, fast pass before rejoining.
  d.circling=clamp(d.circling+dt*(dist<250&&!chase&&b.state==='pursue'?1:-1.5),0,8);
  const reset=dist<165&&Math.abs(delta)>.72&&(d.circling>p.reset*0.77||b.recovering&&d.circling>1.8);
  if(b.state==='extend'&&dist>235&&d.arc===0)b.timer=0;
  const committing=b.state==='evade'||b.state==='extend'||b.state==='flank';
  if(!committing||b.timer<=0){
    if(b.state!=='pursue'){
      manoeuvre(b,'pursue',0,toward);d.arc=0;
      d.passAt=Math.max(d.passAt,t+.7);
      d.breakAt=Math.max(d.breakAt,t+1.05);
    }
    if(t>=d.passAt&&reset){
      const duration=3.25+game.random()*.85;
      d.passes++;d.circling=0;d.pressure=0;d.missed=0;d.arc=0;
      d.vertical=b.alt-game.heightAt(b.x,b.z)<50?1:-d.vertical;
      manoeuvre(b,'extend',duration,b.heading);
      d.passAt=t+duration+2.7;
    }else if(t>=d.passAt&&chase&&(d.pressure>d.limit||dist<23&&d.pressure>1.45)){
      b.side=Math.abs(s.bend)>.14?Math.sign(s.bend):-b.side;
      d.vertical=b.alt-game.heightAt(b.x,b.z)<53?1:-d.vertical;
      const long=(++d.passes%2===0);
      const fast=b.model==='f22'||b.model==='su57';
      const duration=(fast?1.85:b.model==='f16'?2.05:2.36)+p.extendTime*.52+game.random()*1.08+(long?1.12:0);
      d.arc=b.side*(b.model==='f16'?1.48:b.model==='su30'?1.05:b.model==='su35'?1.48:1.24);
      manoeuvre(b,'extend',duration,s.yaw+d.arc*(long?.8:fast?.31:.54));
      d.limit=3.4+game.random()*2.3;d.pressure=0;
      d.passAt=t+duration+1.1;d.missed=0;
    }else if(!b.occluded&&t>=d.passAt&&((dist<48&&Math.abs(delta)>1.18)||dist<140&&d.missed>2.6)){
      // Clear a close pass briefly. Rejoin sooner than in a group flight.
      b.side=Math.sign(delta)||b.side;
      d.passes++;
      const duration=p.extendTime*(.89+game.random()*.28);
      manoeuvre(b,'extend',duration,b.heading+b.side*(b.model==='f16'?1.14:.77));
      d.passAt=t+duration+2.2;d.missed=0;d.vertical*=-1;
    }else if(t>d.breakAt&&!b.occluded&&d.exposed>.22&&Math.abs(delta)>.85){
      // Vary the next curve when watched for more than a moment.
      b.side=b.model==='su30'||b.model==='f16'?-b.side:Math.sign(delta)||b.side;
      d.vertical=b.alt-game.heightAt(b.x,b.z)<42?1:-d.vertical;
      manoeuvre(b,'flank',p.extendTime*.79+.24,b.heading+b.side*(b.model==='su57'?1.82:1.46));
      d.breakAt=t+2.7+game.random()*1.4;d.exposed=0;
    }
  }
  const wave=Math.sin(t*p.rhythm+b.phase);
  let desired=b.goalHeading,turn=.95,speed=61,targetAlt=height;
  if(b.state==='evade'){
    targetAlt=height+d.vertical*(29+p.height);
    speed=72;turn=1.42;
  }else if(b.state==='extend'){
    targetAlt=height+d.vertical*(d.arc?6+p.height*.41:18+p.height*.70);
    speed=b.model==='f22'?79:74;
    if(b.model==='su35')targetAlt+=wave*12;
    if(d.arc&&b.timer<.7)desired+=d.arc*(.7-b.timer)*.38;
  }else if(b.state==='flank'){
    speed=68;turn=1.04;
    targetAlt=height+d.vertical*(22+p.height);
  }else{
    const curve=clamp(d.repeat*.57,0,1);
    const delay=clamp((dist-49)/220,.05,.64)*(behind?.58:1);
    const arc=s.yaw+s.bend*delay*(.45+.46*curve);
    const stride=s.pace*delay;
    desired=Math.atan2(x+Math.sin(arc)*stride-b.x,z+Math.cos(arc)*stride-b.z);
    const near=clamp((dist-35)/107,0,1);
    const lateral=(b.model==='f16'?.18:b.model==='su30'?.14:.1);
    d.sway=approach(d.sway,behind||dist>263?0:lateral*wave*near,4,dt);
    desired+=d.sway;
    const follow=behind?.21:dist<130?.48:1;
    targetAlt=height+clamp(s.climb*.52,-12,12)+p.height*wave*follow;
    // Keep the jet moving through a merge even against a slow player.
    const cruise=behind?58:62;
    speed=clamp(s.pace+(dist-p.orbit)*.14+(behind?0:4),cruise,b.model==='f22'?83:78);
    // Accelerate toward the other jet, not away from it on a wide return.
    if(Math.abs(delta)>.92)speed=clamp(speed,63,64);
    turn=.89+.11*curve;
    if(b.model==='su57'&&b.speed<53)turn+=.12;
    if(b.model==='f16'&&dist<115)turn+=.07;
  }
  return {desired,turn,speed,targetAlt};
}
