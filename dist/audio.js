import {WARNINGS,WarningQueue,warningClip} from './warnings.js?v=desert-10';
import {createChipBank} from './chip.js?v=sky-fx-45';
import {FlightMusic} from './music.js?v=smooth-14';
import {gameAsset} from './game-assets.js?v=smooth-14';

const CHIP_NAMES={dodged:'dodge',cobraEvade:'dodge',cobra:'roll',botFlare:'decoy',wingmateCrash:'enemyMissileImpact',wingmateFlare:'decoy',
  rangeImpact:'enemyMissileImpact',radarTap:'track1',radarLock:'locked'};
const CHIP_INTERVAL={gun:.06,enemyArmorHit:.11,denied:.30,acquire:.34,lockBreak:.27,boost:.4,brake:.36,skim:12,menuSelect:.10,flapDown:.5,flapUp:.5};
const strikeEngines={
  a10:{pitch:39,span:44,noise:174,hiss:305,rpm:.59,rpmSpan:.52,chip:.15,roar:.128,twin:.42,twinRatio:1.065},
  su25:{pitch:62,span:78,noise:375,hiss:620,rpm:.91,rpmSpan:.80,chip:.23,roar:.10,twin:.26,twinRatio:1.16}
};

function localVoice(synth,language,failed,preferredOnly){
  if(!synth||!window.SpeechSynthesisUtterance)return null;
  const locale=language==='ru'?'ru-ru':'en-us';
  let best=null,bestScore=-1;
  for(const voice of synth.getVoices()){
    const tag=voice.lang.toLowerCase().replaceAll('_','-');
    if(!voice.localService||tag.split('-')[0]!==language||failed.has(voice.voiceURI||voice.name))continue;
    if(/espeak|festival|compact|novelty/i.test(voice.name))continue;
    const enhanced=/natural|neural|premium|enhanced|siri/i.test(voice.name);
    const standard=/microsoft|apple|samsung|rhvoice|milena|yuri|samantha|daniel|alex\b/i.test(voice.name);
    if(preferredOnly&&!enhanced&&!standard)continue;
    const score=(enhanced?8:0)+(standard?4:0)+(tag===locale?2:0)+Number(voice.default);
    if(score>bestScore){bestScore=score;best=voice;}
  }
  return best;
}

export class Radio {
  constructor() {
    this.enabled=true;this.musicEnabled=true;this.language='en';
    try{
      this.enabled=localStorage.getItem('afterburn-audio')!=='off';
      this.musicEnabled=localStorage.getItem('afterburn-music')!=='off';
      if(localStorage.getItem('afterburn-warning-language')==='ru')this.language='ru';
    }catch{}
    this.live=false;this.engineAudible=true;this.musicTrack='flight';this.nightOverride=null;this.warning=null;this.queue=new WarningQueue();
    this.playingChips=new Set();this.lastChip=new Map();
    this.voices=new Map();this.failedVoices=new Set();
    globalThis.speechSynthesis?.getVoices();
  }
  voiceBuffer(w) {
    const path=warningClip(w,this.language);
    if(!this.voices.has(path)){
      const buffer=fetch(gameAsset(path)).then(r=>r.ok?r.arrayBuffer():null)
        .then(bytes=>bytes?this.ctx.decodeAudioData(bytes):null).catch(()=>null);
      this.voices.set(path,buffer);
    }
    return this.voices.get(path);
  }
  warmVoices() {
    for(const w of WARNINGS)if(w.urgent)this.voiceBuffer(w);
  }
  setLanguage(language) {
    if(!['ru','en'].includes(language)||this.language===language)return;
    this.stopWarning();this.queue.reset();this.language=language;
    try{localStorage.setItem('afterburn-warning-language',language);}catch{}
    if(this.enabled&&this.ctx)this.warmVoices();
  }
  activate() {
    if(!this.enabled)return;
    try{
      if(!this.ctx){
        const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
        this.ctx=new Context();const a=this.ctx;
        this.output=a.createGain();this.output.gain.value=.52;this.output.connect(a.destination);
        this.effects=a.createGain();this.effects.connect(this.output);
        this.music=new FlightMusic(a,this.output);
        this.music.setNightOverride(this.nightOverride);
        this.music.setTrack(this.musicTrack);
        this.chips=createChipBank(a);
        this.chipEngineGain=a.createGain();this.chipEngineGain.gain.value=0;this.chipEngineGain.connect(this.effects);
        this.chipEngine=a.createBufferSource();this.chipEngine.buffer=this.chips.get('engineLoop');
        this.chipEngine.loop=true;this.chipEngine.connect(this.chipEngineGain);this.chipEngine.start();
        this.warmVoices();
        this.noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate);
        const data=this.noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        this.engine=a.createGain();this.engine.gain.value=0;this.engine.connect(this.effects);
        const source=a.createBufferSource();source.buffer=this.noise;source.loop=true;
        const filter=a.createBiquadFilter();filter.type='lowpass';filter.frequency.value=270;filter.Q.value=.58;
        this.engineFilter=filter;source.connect(filter);filter.connect(this.engine);source.start();
        const wind=a.createBiquadFilter();wind.type='bandpass';wind.frequency.value=1050;wind.Q.value=.65;
        this.groundRush=a.createGain();this.groundRush.gain.value=0;
        source.connect(wind);wind.connect(this.groundRush);this.groundRush.connect(this.effects);
        this.weatherFilter=a.createBiquadFilter();this.weatherFilter.type='bandpass';this.weatherFilter.Q.value=.68;
        this.weatherGain=a.createGain();this.weatherGain.gain.value=0;
        source.connect(this.weatherFilter);this.weatherFilter.connect(this.weatherGain);this.weatherGain.connect(this.effects);
        this.turbine=a.createOscillator();this.turbine.type='sine';this.turbine.frequency.value=57;
        const base=a.createGain();base.gain.value=.28;this.turbine.connect(base);base.connect(this.engine);this.turbine.start();
        this.twin=a.createOscillator();this.twin.type='triangle';this.twin.frequency.value=65;
        this.twinGain=a.createGain();this.twinGain.gain.value=0;
        this.twin.connect(this.twinGain);this.twinGain.connect(this.engine);this.twin.start();
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
      this.flight(this.live);
    }catch{/* A silent flight remains playable when Web Audio is unavailable. */}
  }
  toggle() {
    this.enabled=!this.enabled;
    try{localStorage.setItem('afterburn-audio',this.enabled?'on':'off');}catch{}
    if(this.enabled)this.activate();else{this.stopWarning();this.stopChips();}
    this.queue.reset();
    if(this.output)this.output.gain.setTargetAtTime(this.enabled ? .52:0,this.ctx.currentTime,.022);
    this.flight(this.live);
  }
  toggleMusic() {
    this.musicEnabled=!this.musicEnabled;
    try{localStorage.setItem('afterburn-music',this.musicEnabled?'on':'off');}catch{}
    if(this.musicEnabled&&this.enabled)this.activate();
    this.music?.setPlaying(this.live&&this.enabled&&this.musicEnabled);
  }
  setMusicTrack(track){
    this.musicTrack=track;this.music?.setTrack(track);
  }
  setNightMusic(buffer){
    this.nightOverride=buffer;this.music?.setNightOverride(buffer);
  }
  flight(live) {
    this.live=live;
    this.music?.setPlaying(live&&this.enabled&&this.musicEnabled);
    if(!live||!this.enabled){
      this.groundRush?.gain.setTargetAtTime(0,this.ctx.currentTime,.05);
      this.weatherGain?.gain.setTargetAtTime(0,this.ctx.currentTime,.06);
      this.thunderVoice?.stop();this.thunderVoice=null;
    }
    const audible=live&&this.enabled&&this.engineAudible;
    if(this.engine)this.engine.gain.setTargetAtTime(audible ? .085:0,this.ctx.currentTime,.09);
    if(this.chipEngineGain)this.chipEngineGain.gain.setTargetAtTime(audible ? .30:0,this.ctx.currentTime,.04);
  }
  engineSpeed(game) {
    this.engineAudible=game.enginePowered;
    if(!this.ctx||!this.live||!this.enabled)return;
    const {speed,boost,clearance}=game;
    const power=Math.max(0,Math.min(1,(speed-210)/540)),t=this.ctx.currentTime;
    const proximity=Math.max(0,Math.min(1,1-clearance/48));
    this.groundRush.gain.setTargetAtTime(.15*proximity**2*(.28+.72*power),t,.22);
    const {kind='clear',intensity=0,gust=0}=game.weather??{};
    this.weatherFilter.frequency.setTargetAtTime(390+(kind==='sand'?260:1760)*intensity,t,.24);
    this.weatherGain.gain.setTargetAtTime((kind==='sand'?.23:.19)*intensity+.22*gust,t,.18);
    if(!this.engineAudible){
      this.chipEngineGain.gain.setTargetAtTime(0,t,.10);
      this.engine.gain.setTargetAtTime(0,t,.14);
      return;
    }
    const sputter=game.engineFire?Math.max(0,Math.sin(t*20)+.35*Math.sin(t*33)):0;
    const frame=strikeEngines[game.modelId];
    if(frame){
      const throttle=Math.max(0,Math.min(1,((game.throttle??400)-215)/425));
      const rpm=frame.pitch+frame.span*throttle-sputter*9;
      this.turbine.frequency.setTargetAtTime(rpm,t,.11);
      this.twin.frequency.setTargetAtTime(Math.max(23,rpm*frame.twinRatio+(game.modelId==='a10'?4:11)),t,.10);
      this.twinGain.gain.setTargetAtTime(frame.twin+throttle*.13,t,.10);
      this.engineFilter.frequency.setTargetAtTime(frame.noise+frame.hiss*throttle+sputter*400,t,.10);
      this.engine.gain.setTargetAtTime(frame.roar*(.58+.68*throttle)+sputter*.04,t,.11);
      this.chipEngine.playbackRate.setTargetAtTime(frame.rpm+throttle*frame.rpmSpan-sputter*.08,t,.13);
      this.chipEngineGain.gain.setTargetAtTime(frame.chip+throttle*.095,t,.12);
      return;
    }
    this.twinGain.gain.setTargetAtTime(0,t,.08);
    this.chipEngine.playbackRate.setTargetAtTime(.82+power*1.26+(boost ? .16 : 0)-sputter*.12,t,.12);
    this.chipEngineGain.gain.setTargetAtTime(.28+power*.14+(boost ? .09 : 0),t,.12);
    this.turbine.frequency.setTargetAtTime(42+power*78+(boost?9:0)-sputter*15,t,.14);
    this.engineFilter.frequency.setTargetAtTime(185+power*530+(boost?155:0)+sputter*720,t,.12);
    this.engine.gain.setTargetAtTime(.065+power*.052+(game.roll ? .024:0)+sputter*.045,t,.10);
  }
  thunder(){
    if(!this.enabled||!this.live||!this.noise||this.thunderVoice)return;
    const a=this.ctx,t=a.currentTime,source=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();
    source.buffer=this.noise;source.playbackRate.value=.68;
    filter.type='lowpass';filter.Q.value=.72;
    filter.frequency.setValueAtTime(345,t);filter.frequency.exponentialRampToValueAtTime(68,t+2.4);
    gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.58,t+.13);
    gain.gain.exponentialRampToValueAtTime(.27,t+.65);gain.gain.exponentialRampToValueAtTime(.39,t+.84);
    gain.gain.exponentialRampToValueAtTime(.0001,t+2.5);
    source.connect(filter);filter.connect(gain);gain.connect(this.effects);
    this.thunderVoice=source;
    source.onended=()=>{
      if(this.thunderVoice===source)this.thunderVoice=null;
      source.disconnect();filter.disconnect();gain.disconnect();
    };
    source.start(t);source.stop(t+2.52);
  }
  tone(frequency,duration,level=.1,delay=0,type='sine',end=frequency,bus=this.effects) {
    if(!this.enabled || !this.ctx)return;
    const a=this.ctx,t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain();
    o.type=type;o.frequency.setValueAtTime(frequency,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g);g.connect(bus);o.start(t);o.stop(t+duration+.02);
    o.onended=()=>{o.disconnect();g.disconnect();};
  }
  airRush(startHz,endHz,seconds,volume){
    if(!this.enabled||!this.ctx||!this.noise)return;
    const a=this.ctx,t=a.currentTime,source=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();
    source.buffer=this.noise;source.loop=true;filter.type='lowpass';filter.Q.value=.58;
    filter.frequency.setValueAtTime(startHz,t);
    filter.frequency.exponentialRampToValueAtTime(endHz,t+seconds);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+.017);
    gain.gain.exponentialRampToValueAtTime(volume*.42,t+seconds*.51);
    gain.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    source.connect(filter);filter.connect(gain);gain.connect(this.effects);
    this.playingChips.add(source);
    source.onended=()=>{this.playingChips.delete(source);source.disconnect();filter.disconnect();gain.disconnect();};
    source.start(t);source.stop(t+seconds+.01);
  }
  playChip(name) {
    if(!this.enabled||!this.ctx)return;
    const buffer=this.chips.get(name);if(!buffer)return;
    const t=this.ctx.currentTime;
    if(t-(this.lastChip.get(name)??-Infinity)<(CHIP_INTERVAL[name]??0))return;
    this.lastChip.set(name,t);
    const source=this.ctx.createBufferSource();source.buffer=buffer;source.connect(this.effects);
    this.playingChips.add(source);
    source.onended=()=>{this.playingChips.delete(source);source.disconnect();};
    source.start();
  }
  stopChips() {
    for(const source of this.playingChips){source.onended=null;source.stop();source.disconnect();}
    this.playingChips.clear();this.lastChip.clear();
  }
  stopWarning() {
    const active=this.warning;if(!active)return;
    this.warning=null;
    clearTimeout(active.timer);
    if(active.utterance)window.speechSynthesis?.cancel();
    if(active.source){active.source.onended=null;active.source.stop();active.source.disconnect();}
    active.bus.disconnect();
    this.music?.setDucked(false);
    this.effects.gain.setTargetAtTime(1,this.ctx.currentTime,.07);
  }
  speakLocal(w,active,speechAt,finish,fallback,preferredOnly=true){
    const synth=window.speechSynthesis,voice=localVoice(synth,this.language,this.failedVoices,preferredOnly);
    if(!voice)return false;
    const line=new window.SpeechSynthesisUtterance(w[this.language].speech);
    active.utterance=line;line.voice=voice;line.lang=voice.lang;line.rate=this.language==='ru' ? .98 : .96;line.volume=.76;
    const current=()=>this.warning===active&&active.utterance===line;
    const failed=()=>{
      if(!current())return;
      clearTimeout(active.timer);active.utterance=null;this.failedVoices.add(voice.voiceURI||voice.name);
      synth.cancel();fallback();
    };
    line.onerror=failed;
    line.onstart=()=>{
      if(!current())return;
      active.pending=false;clearTimeout(active.timer);active.timer=setTimeout(failed,5000);
    };
    line.onend=()=>{if(current())finish();};
    active.timer=setTimeout(()=>{
      if(!current())return;
      active.timer=setTimeout(failed,650);
      try{synth.speak(line);}catch{failed();}
    },Math.max(0,(speechAt-this.ctx.currentTime)*1000));
    return true;
  }
  announce(w,onDone) {
    if(!this.enabled||!this.ctx)return;
    this.stopWarning();
    const a=this.ctx,bus=a.createGain(),active={w,bus,pending:true};
    this.warning=active;bus.connect(this.output);
    this.music?.setDucked(true);
    this.effects.gain.setTargetAtTime(.46,a.currentTime,.025);
    w.notes.forEach((hz,i)=>this.tone(hz,.065,.092,i*.075,i%2?'triangle':'square',hz,bus));
    const speechAt=a.currentTime+w.notes.length*.075+.015;
    const finish=()=>{
      if(this.warning!==active)return;
      this.warning=null;clearTimeout(active.timer);active.source?.disconnect();bus.disconnect();
      this.music?.setDucked(false);
      this.effects.gain.setTargetAtTime(1,a.currentTime,.10);onDone?.();
    };
    const playRecording=()=>this.voiceBuffer(w).then(buffer=>{
      if(this.warning!==active)return;
      if(buffer){
        active.pending=false;
        const s=a.createBufferSource();active.source=s;s.buffer=buffer;s.connect(bus);s.onended=finish;
        s.start(Math.max(a.currentTime,speechAt));return;
      }
      if(!this.speakLocal(w,active,speechAt,finish,finish,false))finish();
    });
    if(!this.speakLocal(w,active,speechAt,finish,playRecording))playRecording();
  }
  monitor(mask,time) {
    if(!this.live||!this.enabled||!this.ctx)return;
    if(this.warning && !(mask&this.warning.w.bit) && (this.warning.pending||this.warning.w.id==='engine'||this.warning.w.id.startsWith('roll-')))this.stopWarning();
    const next=this.queue.next(mask,time,this.warning?.w);
    if(next){
      if(this.warning)this.queue.interrupted(this.warning.w,time);
      this.announce(next);
    }
  }
  event(type,data) {
    if(type==='thunder'){this.thunder();return;}
    if(['start','resume','pause','won','lost','rescued','briefing','lessonRetry','approachRetry'].includes(type)){
      this.stopWarning();if(type!=='lost'||data!=='missile')this.stopChips();this.queue.reset();
    }
    if(type==='start'||type==='briefing'){this.music?.reset();this.engineAudible=true;}
    if(type==='start'||type==='resume'||type==='lessonRetry'||type==='approachRetry')this.flight(true);
    if(['pause','won','lost','rescued','breakup','eject','briefing'].includes(type))this.flight(false);
    if(type==='breakup'||type==='eject'){this.stopWarning();this.queue.reset();}
    if(type==='breakup'){
      if(!['missile','shell'].includes(data.cause))this.playChip('playerMissileImpact');
    }
    if(type==='eject'){
      this.stopChips();this.airRush(4300,890,.33,.24);
      this.tone(820,.073,.041,0,'square',157);this.tone(210,.18,.11,.043,'triangle',82);
    }
    if(type==='seatLaunch'){
      this.airRush(3500,200,.96,.43);this.tone(100,.31,.13,0,'triangle',41);
      this.tone(240,.41,.039,.04,'sawtooth',820);
    }
    if(type==='seatRelease'){
      this.tone(679,.094,.05,0,'square',185);this.tone(470,.13,.04,.077,'triangle',138);
      this.airRush(1320,380,.48,.18);
    }
    if(type==='pilotChute')this.airRush(650,2020,.96,.118);
    if(type==='chuteFill'){
      this.airRush(2800,215,.83,.32);this.tone(158,.34,.15,.047,'triangle',49);
    }
    if(type==='chute'){
      this.tone(111,.32,.086,0,'triangle',38);this.airRush(1000,460,2.7,.088);
    }
    if(type==='rescued')[330,494,660].forEach((n,i)=>this.tone(n,.32,.08,i*.15,'triangle'));
    if(type==='engineCut')this.tone(220,.25,.10,0,'triangle',65);
    if(type==='fireOut'){this.tone(690,.12,.075,0,'triangle',410);this.tone(520,.11,.075,.13,'triangle',330);}
    if(type==='engineStart')this.tone(70,.76,.13,0,'triangle',245);
    if(type==='catapult')this.tone(108,.71,.12,0,'sawtooth',387);
    if(type==='returnToBase'||type==='patrolContact'){
      this.tone(660,.085,.038,0,'triangle');this.tone(880,.14,.035,.11,'triangle');
    }
    if(type==='gearDown'||type==='gearUp')this.tone(type==='gearDown'?240:180,.21,.042,0,'triangle',type==='gearDown'?110:300);
    if(type==='touchdown'||type==='wire'){
      this.tone(126,.19,.09,0,'triangle',47);
      if(type==='wire')this.tone(390,.27,.059,.08,'sawtooth',120);
      if(data?.collapsed)this.playChip('gearCollapse');
      else if(data?.damage||data?.load>.85)this.playChip('landingStress');
    }
    let name=CHIP_NAMES[type]??type;
    if(type==='kill'&&data?.weapon==='missile')name='enemyMissileImpact';
    if(type==='damage')name=['tracers','airGun','bombBlast'].includes(data?.cause)?'damage':'playerMissileImpact';
    if(type==='bombImpact'&&data==='nuclear')name='nuclearImpact';
    if(type==='hit')name='enemyArmorHit';
    if(type==='start'||type==='resume')name='menuConfirm';
    if(type==='lost'&&data==='missile')return;
    if(type==='trackBeat')name=data===1?'track1':'track2';
    if(type==='roll')name=data<0?'rollLeft':'rollRight';
    if(type==='flares'&&data>0)name='flareSave';
    this.playChip(name);
  }
}
