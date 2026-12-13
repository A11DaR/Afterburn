// Original chiptune arrangements. Melody notes use beat, MIDI pitch and duration.
const RATE=16000,NORMAL_LEVEL=.71,NIGHT_LEVEL=1.04,RADIO_LEVEL=.073,FADE_IN=.16;
const voicing={
  dm:[38,[50,53,57,60]],bb:[34,[50,53,58,62]],f:[41,[53,57,60,65]],c:[36,[52,55,60,64]],
  gm:[43,[50,55,58,62]],a:[45,[52,57,61,64]],
  bm:[35,[47,50,54,59]],g:[43,[47,50,55,59]],d:[38,[50,54,57,62]],em:[40,[47,52,55,59]],
  fs:[42,[49,54,58,61]],a7:[45,[49,52,55,57]],
  cm9:[36,[51,55,58,62]],abMaj7:[32,[48,55,56,60]],fm7:[41,[48,53,56,63]],
  eb:[39,[51,55,58,63]],g7:[43,[50,53,55,59]],bbAdd9:[34,[53,58,60,62]]
};
const flight=[
  ['dm',[[.25,69,.74],[1.25,72,.45],[2,74,1.5]]],['bb',[[0,77,.74],[1,76,.45],[1.65,74,.68],[3,72,.72]]],
  ['f',[[.25,69,1.2],[1.8,72,.48],[2.5,77,1.2]]],['c',[[0,76,1.2],[1.5,72,.54],[2.5,67,.95]]],
  ['dm',[[.25,69,.72],[1.2,72,.45],[2,81,1.38]]],['bb',[[0,79,.85],[1,77,.42],[1.7,74,.7],[2.7,72,1.05]]],
  ['gm',[[.25,70,.72],[1.25,74,.55],[2,79,.9],[3.25,77,.45]]],['a',[[0,76,2.1],[2.6,73,.66]]],
  ['bb',[[0,77,1.1],[1.5,81,.52],[2.5,82,1.37]]],['f',[[0,81,1.6],[2,77,.6],[3,72,.79]]],
  ['c',[[.5,76,.7],[1.5,79,.51],[2.25,84,1.37]]],['dm',[[0,81,2.01],[2.5,77,.42],[3.2,74,.51]]],
  ['gm',[[0,79,.68],[1,77,.62],[2,74,1.22]]],['bb',[[0,77,1],[1.5,74,.58],[2.5,70,.97]]],
  ['a',[[.5,73,.66],[1.5,76,1.02],[2.75,69,.72]]],['dm',[[0,74,2.31],[2.75,65,.54]]]
];
const strike=[
  ['bm',[[0,71,.44],[.75,71,.42],[1.5,74,.45],[2,78,1.16],[3.45,76,.42]]],
  ['g',[[0,74,.55],[.75,71,.4],[1.5,79,.88],[2.75,78,.47],[3.42,74,.52]]],
  ['d',[[0,74,.56],[.85,76,.43],[1.5,78,.62],[2.4,81,1.4]]],
  ['fs',[[0,78,1.21],[1.5,73,.45],[2.25,70,.53],[3,73,.71]]],
  ['bm',[[0,71,.44],[.75,74,.43],[1.5,78,.48],[2,83,1.47]]],
  ['g',[[0,81,.63],[1,79,.45],[1.65,78,.5],[2.5,74,1.1]]],
  ['em',[[0,76,.61],[.85,79,.53],[1.7,83,1.12],[3.17,79,.56]]],
  ['fs',[[0,78,2.18],[2.58,73,.36],[3.13,70,.54]]],
  ['g',[[.5,79,.73],[1.5,83,.54],[2.25,86,1.34]]],
  ['d',[[0,85,.64],[1,81,.58],[2.18,78,1.32]]],
  ['em',[[0,79,.53],[.72,81,.51],[1.5,83,.69],[2.5,88,1.12]]],
  ['bm',[[0,86,1.12],[1.5,83,.61],[2.5,78,1.17]]],
  ['g',[[0,79,.63],[1,78,.46],[1.75,74,.57],[2.5,71,1.16]]],
  ['a7',[[0,73,.63],[.85,76,.55],[1.65,79,.55],[2.5,81,1.20]]],
  ['fs',[[0,82,.74],[1,78,.49],[1.72,73,.59],[2.55,78,1.06]]],
  ['bm',[[0,83,1.22],[1.6,78,.53],[2.3,74,.48],[3,71,.7]]]
];

const night=[
  ['cm9',[[.62,67,.42],[1.33,70,.73],[2.57,74,1.25]]],['abMaj7',[[.30,72,.84],[1.84,67,.91],[3.11,68,.56]]],
  ['fm7',[[.54,65,1.16],[2.10,68,.58],[3.04,72,.71]]],['g7',[[0,71,1.40],[2.08,74,.59],[3.26,67,.41]]],
  ['cm9',[[.62,67,.42],[1.33,70,.73],[2.57,75,1.18]]],['abMaj7',[[.32,72,1.03],[1.76,79,.64],[2.83,77,.81]]],
  ['fm7',[[.49,75,1.05],[1.80,72,.51],[2.70,68,.64]]],['g7',[[.21,71,1.42],[2.22,67,.75],[3.34,65,.36]]],
  ['eb',[[0,75,1.03],[1.25,79,.78],[2.75,82,.94]]],['bbAdd9',[[.35,81,.62],[1.48,77,.83],[2.99,74,.81]]],
  ['abMaj7',[[.20,72,.88],[1.25,75,.52],[2.11,80,1.05],[3.36,79,.38]]],['cm9',[[.12,77,1.07],[1.60,74,.64],[2.80,70,.95]]],
  ['fm7',[[.16,68,1.13],[1.66,72,.65],[2.64,75,.97]]],['abMaj7',[[0,79,.63],[1.03,75,.49],[2.17,72,1.21]]],
  ['g7',[[.28,71,.72],[1.39,74,.43],[2.26,77,.89],[3.43,71,.32]]],['cm9',[[0,72,2.42],[2.88,67,.60]]]
];

const triangle=new Float32Array(256),lead=new Float32Array(256),brass=new Float32Array(256);
for(let i=0;i<256;i++){
  const phase=i/256,angle=2*Math.PI*phase;
  const fundamental=Math.sin(angle);
  triangle[i]=Math.round((1-4*Math.abs(phase-.5))*16)/16;
  lead[i]=Math.round((fundamental*.74+Math.sin(angle*3)*.18+Math.sin(angle*5)*.048)*32)/32;
  brass[i]=Math.round((fundamental*.63+Math.sin(angle*2)*.27+Math.sin(angle*3)*.13+Math.sin(angle*4)*.045)*32)/32;
}

export function renderScore(context,track='flight',layer='theme'){
  const battle=track==='strike',recon=track==='night',score=recon?night:battle?strike:flight;
  const beat=60/(recon?90:battle?132:110);
  const buffer=context.createBuffer(2,Math.round(score.length*4*beat*RATE),RATE);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  function note(at,pitch,duration,table,volume,pan,attack=.016){
    const start=Math.round(at*beat*RATE),count=Math.min(Math.round(duration*beat*RATE),left.length-start);
    const step=440*2**((pitch-69)/12)*256/RATE;
    const a=Math.max(1,Math.min(count*.24,RATE*attack)),r=Math.max(1,Math.min(count*.38,RATE*.14));
    const lg=volume*(1-Math.max(0,pan)),rg=volume*(1+Math.min(0,pan));
    let phase=0,lp=0;
    for(let i=0;i<count;i++){
      lp+=.36*(table[phase&255]-lp);
      const s=lp*Math.min(1,i/a,(count-1-i)/r)*(1-.37*i/count);
      left[start+i]+=s*lg;right[start+i]+=s*rg;phase+=step;
    }
  }
  function percussion(at,type,volume,seed){
    const start=Math.round(at*beat*RATE),kick=type==='kick',hat=type==='hat';
    const count=Math.min(Math.round(RATE*(kick?.185:hat?.059:.148)),left.length-start);
    let phase=0,prev=0;
    for(let i=0;i<count;i++){
      const x=i/count;
      seed=(seed>>>1)|(((seed^(seed>>>1))&1)<<14);
      const raw=(seed&1)?1:-1;
      phase+=(kick?48+80*Math.exp(-x*8):115)/RATE*2*Math.PI;
      const dry=kick?Math.sin(phase)*.91+raw*.09*(1-x):hat?(raw-prev)*.61:raw*.61+Math.sin(phase)*.31;
      const s=dry*Math.min(1,i/30)*(1-x)**(hat?4:2.6)*volume;
      left[start+i]+=s*(hat?.65:.95);right[start+i]+=s;prev=raw;
    }
  }

  score.forEach(([key,melody],i)=>{
    const [bass,chord]=voicing[key],start=i*4,peak=i>=8&&i<13;
    if(layer==='drive'){
      // Same chord timeline as the main theme, so the extra band can fade in mid-bar.
      const pattern=i%4===3?[0,3,6,8,10,12,14,15]:[0,3,6,8,11,14];
      for(const [k,pos] of pattern.entries()){
        const at=start+pos/4;
        note(at,bass+(k%3===2?12:0),.23,brass,.22,.02,.004);
        note(at,chord[(i+k)%4],.19,triangle,.085,k%2?-.54:.54,.007);
        if(k%2===0)percussion(at,'kick',.29,0x236d^i^pos);
      }
      for(let j=0;j<16;j++){
        if(j%4===2)percussion(start+j/4,'hat',.065,0x3a56^i^j);
        if(j%4===1||j%4===3)note(start+j/4,chord[(j+i)%4]+12,.18,lead,.057,j%3?.73:-.77,.012);
      }
      for(const k of [1,3])percussion(start+k,'snare',.20,0x207f^i^k);
      if(i%4===3)for(const k of [3.25,3.5,3.75])percussion(start+k,'snare',.12,0x608a^i^Math.round(k*8));
      return;
    }
    if(recon){
      for(const [j,b] of [0,1.27,2.41,3.23].entries())note(start+b,bass+(j===2?7:0),j===0?1.14:.58,triangle,.23,-.05,.033);
      for(let j=0;j<8;j++){
        const p=chord[[0,2,1,3,2,1,3,1][j]]+(j===3||j===6?12:0);
        note(start+j*.5+.06,p,.49,lead,j%2?.085:.10,j%2?.49:-.57,.026);
      }
      for(const [j,p] of chord.entries())note(start+j*.062,p,3.71,triangle,.034,j%2?-.55:.53,.19);
      for(const [b,p,d] of melody){
        note(start+b,p,d,peak?brass:lead,peak?.226:.20,-.08,.035);
        note(start+b+.38,p,d*.71,lead,.063,.71,.055);
        if(peak)note(start+b+.052,p-12,d*.92,triangle,.054,-.38,.056);
      }
      percussion(start,'kick',.19,0x3a5b^i);percussion(start+2.4,'kick',.12,0x217d^i);
      for(const b of [1.04,3.02])percussion(start+b,'snare',peak?.13:.094,0x78be^i);
      for(const b of [.52,1.57,2.54,3.49])percussion(start+b,'hat',.027,0x7aff^i);
      return;
    }
    const bassBeats=battle?[0,.75,1.5,2,2.75,3.5]:[0,1.5,2.25,3.02];
    bassBeats.forEach((b,j)=>note(start+b,bass+(j===3?7:j===bassBeats.length-1&&i%4===3?12:0),
      battle?.50:.72,triangle,battle?.181:.171,-.06));
    for(const [tone,pitch] of chord.entries()){
      note(start+(tone%2)*.06,pitch,3.91,triangle,battle?.043:.056,tone%2?.58:-.56,.18);
    }
    for(let j=0;j<8;j++){
      const at=start+j*.5+.13;
      note(at,chord[(j+i)%4]+(j%4===2?12:0),battle?.29:.40,lead,battle?.048:.063,j%2?.66:-.63);
    }
    for(const [b,p,d] of melody){
      note(start+b,p,d,battle?brass:lead,battle?.193:.209,-.11);
      if(peak||d>1.12)note(start+b+.05,p-12,d*.88,triangle,battle?.082:.062,.39,.032);
      if(d>.8)note(start+b+.375,p,d*.67,lead,.036,.70,.041);
    }
    percussion(start,'kick',battle?.24:.15,0x3a5b^i);
    percussion(start+(battle?2:2.5),'kick',battle?.18:.10,0x216d^i);
    if(battle||peak||i%2===1)percussion(start+1,'snare',battle?.151:.09,0x353f^i);
    percussion(start+3,'snare',battle?.156:.082,0x51f8^i);
    for(let j=0;j<(battle?7:4);j++){
      const b=battle?j*.5+.5:j+.52;
      percussion(start+b,'hat',j%2?.025:.042,0x6e3d^i^j);
    }
  });
  for(let i=0;i<left.length;i++){
    left[i]=Math.round(Math.tanh(left[i]*1.22)*112)/128;
    right[i]=Math.round(Math.tanh(right[i]*1.22)*112)/128;
  }
  return buffer;
}

export class FlightMusic {
  constructor(context,destination){
    this.context=context;
    this.mix=context.createGain();
    this.mix.gain.value=NORMAL_LEVEL;
    this.mix.connect(destination);
    this.buffers=new Map();
    this.track='flight';
    this.playback=null;
    this.intensity=0;
    this.offset=0;
    this.ducked=false;
    this.nightOverride=null;
  }

  setTrack(track){
    if(this.track===track)return;
    const running=Boolean(this.playback);
    this.setPlaying(false);
    this.track=track;this.offset=0;
    this.updateLevel();
    if(running)this.setPlaying(true);
  }

  setNightOverride(buffer){
    const active=this.track==='night',running=active&&Boolean(this.playback);
    if(running)this.setPlaying(false);
    this.nightOverride=buffer;
    if(active)this.offset=0;
    if(running)this.setPlaying(true);
  }

  bufferFor(track,layer='theme'){
    if(track==='night'&&this.nightOverride)return this.nightOverride;
    const key=track+'-'+layer;
    let buffer=this.buffers.get(key);
    if(!buffer){buffer=renderScore(this.context,track,layer);this.buffers.set(key,buffer);}
    return buffer;
  }

  setPlaying(enabled){
    if(Boolean(enabled)===Boolean(this.playback))return;
    const context=this.context,now=context.currentTime;
    if(enabled){
      const source=context.createBufferSource(),gate=context.createGain();
      source.buffer=this.bufferFor(this.track);source.loop=true;
      gate.gain.setValueAtTime(0,now);
      gate.gain.linearRampToValueAtTime(1,now+FADE_IN);
      const colour=context.createBiquadFilter();
      colour.type='lowpass';colour.frequency.value=this.track==='night'?10500:2450;colour.Q.value=-2;
      source.connect(colour);colour.connect(gate);gate.connect(this.mix);
      const p={source,gate,colour};
      if(this.track!=='night'){
        p.drive=context.createBufferSource();p.drive.buffer=this.bufferFor(this.track,'drive');p.drive.loop=true;
        p.driveLevel=context.createGain();p.driveLevel.gain.value=0;
        p.drive.connect(p.driveLevel);p.driveLevel.connect(gate);
      }
      source.onended=()=>{source.disconnect();gate.disconnect();colour.disconnect();p.drive?.disconnect();p.driveLevel?.disconnect();};
      p.started=context.currentTime+.012;
      source.start(p.started,this.offset);
      p.drive?.start(p.started,this.offset);
      this.playback=p;
      this.setTension(this.intensity,true);
    }else{
      const {source,drive,gate,started}=this.playback,elapsed=Math.max(0,now-started);
      this.offset=(this.offset+elapsed)%source.buffer.duration;
      this.playback=null;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setValueAtTime(Math.min(1,elapsed/FADE_IN),now);
      gate.gain.linearRampToValueAtTime(0,now+.055);
      source.stop(now+.06);drive?.stop(now+.06);
    }
  }

  setTension(value,force=false){
    if(!Number.isFinite(value)||(!force&&Math.abs(value-this.intensity)<.024))return;
    const lag=value>this.intensity?.36:1.5;
    this.intensity=value;
    const p=this.playback;
    if(!p?.drive)return;
    const t=this.context.currentTime;
    p.driveLevel.gain.setTargetAtTime(.96*Math.max(0,(value-.15)/.85),t,lag);
    p.colour.frequency.setTargetAtTime(1950+value*7400,t,lag);
  }

  setDucked(ducked){
    if(this.ducked===ducked)return;
    this.ducked=ducked;
    this.updateLevel();
  }

  updateLevel(){
    const level=this.ducked?RADIO_LEVEL:this.track==='night'?NIGHT_LEVEL:NORMAL_LEVEL;
    this.mix.gain.setTargetAtTime(level,this.context.currentTime,this.ducked?.025:.24);
  }

  reset(){
    this.intensity=0;
    const running=Boolean(this.playback);
    this.setPlaying(false);
    this.offset=0;
    if(running)this.setPlaying(true);
  }
}
