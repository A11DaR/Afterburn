// Designed timbres for the arcade fleet. These values are mix parameters, not engine specifications.
// Idle pitch, sweep, fan multiplier, top noise band, core harmonics, spool time, separation, air.
export const motors={
  f18:   [51,76,5.8,1080,[1,.35,.22,.16,.09],.19,.029,.36],
  f14:   [38,64,7.1,860,[1,.65,.26,.08,.20,.10],.35,.049,.40],
  f16:   [72,98,7.6,1460,[1,.24,.13,.09,.02],.12,0,.52],
  f22:   [44,83,4.3,920,[1,.22,.06,.21,.045],.16,.012,.70],
  f35:   [57,111,9.1,1590,[1,.32,.37,.10,.17],.20,0,.64],
  su27:  [47,86,6.6,1190,[1,.4,.29,.09,.19,.08],.25,.041,.43],
  su30:  [42,79,6.1,1270,[1,.6,.12,.32,.15,.05],.28,.032,.58],
  su35:  [54,87,7.3,1460,[1,.16,.39,.14,.09,.08,.05],.17,.022,.65],
  su57:  [46,93,9.8,1300,[1,.41,.25,.06,.17,.05,.12],.14,.017,.89],
  mig25: [34,62,4.7,730,[1,.79,.51,.19,.29,.21,.11],.43,.057,.27],
  f15c:  [58,92,5.2,1210,[1,.29,.18,.40,.06],.21,.034,.45],
  a10:   [39,48,13.4,525,[1,.47,.08,.05],.39,.061,.82],
  su25:  [63,67,4.6,955,[1,.49,.35,.21,.12],.33,.047,.32],
  bomber:[31,46,5.3,580,[1,.84,.27,.18,.06],.55,.078,.46]
};
const unit=n=>Math.min(1,Math.max(0,n));
export function soundState(g,external){
  const spec=motors[g.modelId]||motors.f18;
  const health=g.systems?.engines??[100,100];
  const throttle=g.raid?.onGround?unit(g.throttle/680):unit((g.throttle-210)/(g.strikeFrame?430:546));
  const speed=unit(g.speed/780),load=Math.abs(g.gLoad??1);
  const crack=g.lastHitSide&&g.hull<100?unit(.19+(100-g.hull)/92):0;
  return {spec,throttle,speed,load,crack,external,
    running:g.enginePowered,boost:g.boost&&!g.strikeFrame&&!g.onCarrier&&g.modelId!=='bomber',
    left:health[0]/100,right:spec[6]?health[1]/100:0,side:g.lastHitSide||0};
}
export function tension(g){
  if(g.rollingOut)return 0;
  if(g.threats?.some(t=>!t.free)||g.engineFire)return 1;
  if(g.recovery)return g.recovery.emergency?.24:.03;
  if(g.op?.kind==='race')return .36+.56*g.op.index/g.op.gates.length;
  let close=0;
  for(const b of g.bots??[])if(!b.training)close=Math.max(close,unit(1-(b.range??500)/500));
  return unit(Math.max(close*.82,g.sixWarning?.9:0,g.airBurst?.82:0,g.missiles?.length?.68:0,
    (g.damageFlash??0)*.9,g.highG?.58:0,g.ground?.shots?.length?.57:0));
}
function gain(a,dest,level=0){
  const n=a.createGain();n.gain.value=level;n.connect(dest);return n;
}
function pan(a,dest){
  if(!a.createStereoPanner)return dest;
  const n=a.createStereoPanner();n.connect(dest);return n;
}
function band(a,src,dest,hz,q,type='bandpass'){
  const f=a.createBiquadFilter(),out=gain(a,dest);
  f.type=type;f.frequency.value=hz;f.Q.value=q;
  src.connect(f);f.connect(out);
  return {hz:f.frequency,volume:out.gain};
}
function osc(a,dest){
  const n=a.createOscillator(),out=gain(a,dest);
  n.frequency.value=60;n.connect(out);n.start();
  return {node:n,hz:n.frequency,volume:out.gain};
}
export class Soundscape{
  constructor(a,noise,world,pilot){
    this.a=a;this.waves=new Map();this.strain=0;this.last=0;this.phase=0;
    this.engines=gain(a,world,1);this.inside=gain(a,pilot,1);
    this.bank=[-1,1].map(side=>{
      const pos=pan(a,this.engines),out=gain(a,pos);
      const air=a.createBufferSource();air.buffer=noise;air.loop=true;air.start(0,side>0?.73:.07);
      return {side,pos,out,core:osc(a,out),fan:osc(a,out),hiss:band(a,air,out,500,.9),
        roar:band(a,air,out,300,.63,'lowpass'),rumble:band(a,air,out,85,1.2)};
    });
    const mic=a.createBufferSource();mic.buffer=noise;mic.loop=true;mic.start(0,1.3);
    this.wind=pan(a,this.inside);
    this.jet=band(a,mic,this.wind,1700,1.6);this.flutter=band(a,mic,this.wind,388,.68);
    this.mask=band(a,mic,this.inside,980,1.2);
    this.chest=band(a,mic,this.inside,350,1.9);
    this.voice=osc(a,this.inside);
    this.voice.node.type='triangle';
  }
  quiet(){
    const now=this.a.currentTime;
    this.strain=0;this.phase=0;this.last=0;
    for(const m of this.bank)m.out.gain.setTargetAtTime(0,now,.035);
    for(const f of [this.jet,this.flutter,this.mask,this.chest,this.voice])f.volume.setTargetAtTime(0,now,.035);
  }
  update(g,external){
    const a=this.a,t=a.currentTime,dt=this.last?Math.min(.22,t-this.last):.1;
    const {spec,throttle,speed,load,crack,left,right,running,boost,side}=soundState(g,external);
    const [idle,range,fan,cutoff,partials,lag,offset,air]=spec;
    this.last=t;
    if(!this.waves.has(spec)){
      const harmonics=Float32Array.from([0,...partials]);
      this.waves.set(spec,a.createPeriodicWave(new Float32Array(harmonics.length),harmonics));
    }
    for(const m of this.bank){
      if(m.spec!==spec){m.core.node.setPeriodicWave(this.waves.get(spec));m.spec=spec;}
      const health=m.side<0?left:right;
      const pulse=.5+.5*Math.sin(t*17+m.side*2.3)*Math.cos(7*t);
      const rough=g.engineFire?.62:(1-health)*.40;
      const spool=unit(throttle*.88+speed*.12+(boost?.15:0));
      const rev=(idle+range*spool)*(1+m.side*offset*.5+.003*Math.sin(t*4+m.side)-rough*pulse*.18);
      m.pos.pan?.setTargetAtTime(offset?m.side*(external?.46:.23):0,t,.15);
      m.out.gain.setTargetAtTime(running&&health>0?(offset?.72:1.08)*(.72+.28*health)*(1-rough*pulse):0,t,running?.08:.16);
      m.core.hz.setTargetAtTime(rev,t,lag);
      m.core.volume.setTargetAtTime(.046+.041*spool,t,.11);
      m.fan.hz.setTargetAtTime(rev*fan+18*Math.sin(t*.84+m.side),t,lag*1.25);
      m.fan.volume.setTargetAtTime((.006+.019*air)*(.64+spool*.53),t,.14);
      m.hiss.hz.setTargetAtTime(510+cutoff*(.55+spool)+fan*55,t,lag);
      m.hiss.volume.setTargetAtTime(air*(.07+.13*spool),t,.12);
      m.roar.hz.setTargetAtTime(155+cutoff*spool+(boost?410:0),t,lag);
      m.roar.volume.setTargetAtTime(.19+.16*spool+(boost?.15:0)+rough*.09,t,.1);
      m.rumble.hz.setTargetAtTime(rev*.85,t,.14);
      m.rumble.volume.setTargetAtTime(.22+spool*.22+(boost?.42:0),t,.09);
    }
    // Bypass the sealed cockpit filter only for sounds reaching the pilot directly.
    const leak=external?0:crack*(.11+speed*.89)*(.87+.13*Math.sin(t*16));
    this.wind.pan?.setTargetAtTime(side*.54,t,.16);
    this.jet.hz.setTargetAtTime(880+speed*1670+Math.sin(t*8)*95,t,.08);
    this.jet.volume.setTargetAtTime(leak*.28,t,.07);
    this.flutter.volume.setTargetAtTime(leak*.41,t,.07);
    const effort=unit((load-3.2)/4.6);
    this.strain+=(effort-this.strain)*(1-Math.exp(-dt/(effort>this.strain?.22:2.2)));
    const s=this.strain;
    this.phase=s<.018?0:(this.phase+dt*(.41+s*.51))%1;
    const inhale=this.phase<.39;
    const u=inhale?this.phase/.39:(this.phase-.39)/.61;
    const breath=Math.sin(Math.PI*u)**1.35*s*(external?.26:1);
    this.mask.hz.setTargetAtTime((inhale?1380:745)+s*265+u*140,t,.04);
    this.mask.volume.setTargetAtTime(breath*(inhale?.38:.27),t,.045);
    this.chest.volume.setTargetAtTime(breath*(inhale?.18:.5),t,.05);
    this.voice.hz.setTargetAtTime(86+31*s+14*(1-u)+3*Math.sin(19*t),t,.05);
    this.voice.volume.setTargetAtTime(inhale?0:breath*.038*s,t,.055);
  }
}
