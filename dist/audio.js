import {Soundscape,tension} from './flight-sound.js?v=sound-70';
import {Intercom,exchange} from './comms.js?v=sound-70';
import {WARNINGS,WarningQueue,warningClip} from './warnings.js?v=sound-70';
import {createChipBank} from './chip.js?v=sound-70';
import {FlightMusic} from './music.js?v=sound-70';
import {gameAsset} from './game-assets.js?v=smooth-14';

const CHIP_NAMES={dodged:'dodge',cobraEvade:'dodge',cobra:'roll',botFlare:'decoy',wingmateCrash:'enemyMissileImpact',wingmateFlare:'decoy',
  rangeImpact:'enemyMissileImpact',radarTap:'track1',radarLock:'locked'};
const CHIP_INTERVAL={gun:.06,enemyArmorHit:.11,denied:.30,acquire:.34,lockBreak:.27,boost:.4,brake:.36,skim:12,menuSelect:.10,flapDown:.5,flapUp:.5};
const defaults={engine:.84,fx:.77,music:.59,radio:.91,voice:1,pilot:.86};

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
    this.levels={...defaults};this.external=false;this.comms=new Intercom(this);
    this.enabled=true;this.musicEnabled=true;this.language='en';
    try{
      this.enabled=localStorage.getItem('afterburn-audio')!=='off';
      this.musicEnabled=localStorage.getItem('afterburn-music')!=='off';
      const pinned=localStorage.getItem('afterburn-warning-language');
      this.pinnedLanguage=pinned==='ru'||pinned==='en';
      this.language=(pinned||localStorage.getItem('afterburn-interface'))==='ru'?'ru':'en';
      const saved=JSON.parse(localStorage.getItem('afterburn-mix-70')||'{}');
      for(const k of Object.keys(defaults))if(Number.isFinite(saved[k]))this.levels[k]=Math.max(0,Math.min(1,saved[k]));
    }catch{}
    this.live=false;this.musicTrack='flight';this.nightOverride=null;this.warning=null;this.queue=new WarningQueue();
    this.playingChips=new Set();this.lastChip=new Map();
    this.voices=new Map();this.failedVoices=new Set();
    globalThis.speechSynthesis?.getVoices();
  }
  voiceBuffer(w) {
    return this.loadClip(warningClip(w,this.language));
  }
  loadClip(path) {
    if(!this.voices.has(path)){
      const buffer=fetch(globalThis.afterburnGameAssets?gameAsset(path):gameAsset(path)+'?v=sound-70').then(r=>r.ok?r.arrayBuffer():null)
        .then(bytes=>bytes?this.ctx.decodeAudioData(bytes):null).catch(()=>null);
      this.voices.set(path,buffer);
      buffer.then(clip=>{if(!clip&&this.voices.get(path)===buffer)this.voices.delete(path);});
    }
    return this.voices.get(path);
  }
  warmVoices() {
    for(const w of WARNINGS)if(w.urgent)this.voiceBuffer(w);
  }
  setLanguage(language,pin=true) {
    if(!['ru','en'].includes(language)||this.language===language)return;
    this.comms.reset();this.stopWarning();this.queue.reset();this.language=language;
    if(pin){
      this.pinnedLanguage=true;
      try{localStorage.setItem('afterburn-warning-language',language);}catch{}
    }
    if(this.enabled&&this.ctx)this.warmVoices();
  }
  activate() {
    if(!this.enabled)return;
    try{
      if(!this.ctx){
        const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
        this.ctx=new Context();const a=this.ctx;
        const limiter=a.createDynamicsCompressor();
        limiter.threshold.value=-7;limiter.knee.value=6;limiter.ratio.value=10;limiter.attack.value=.004;limiter.release.value=.19;
        this.output=a.createGain();this.output.gain.value=.74;this.output.connect(limiter);limiter.connect(a.destination);
        this.effects=a.createGain();this.effects.connect(this.output);
        this.cabin=a.createBiquadFilter();this.cabin.type='lowpass';this.cabin.Q.value=-2;
        this.shell=a.createGain();this.shell.connect(this.cabin);this.cabin.connect(this.effects);
        this.setCamera(this.external,true);
        this.bus={};
        for(const [key,level] of Object.entries(this.levels)){
          const channel=a.createGain();channel.gain.value=level;
          channel.connect(['engine','fx'].includes(key)?this.shell:key==='pilot'?this.effects:this.output);
          this.bus[key]=channel;
        }
        this.music=new FlightMusic(a,this.bus.music);
        this.music.setNightOverride(this.nightOverride);
        this.music.setTrack(this.musicTrack);
        this.chips=createChipBank(a);
        this.warmVoices();
        this.noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate);
        const data=this.noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        this.scene=new Soundscape(a,this.noise,this.bus.engine,this.bus.pilot);
        const source=a.createBufferSource();source.buffer=this.noise;source.loop=true;source.start();
        const wind=a.createBiquadFilter();wind.type='bandpass';wind.frequency.value=1050;wind.Q.value=.65;
        this.groundRush=a.createGain();this.groundRush.gain.value=0;
        source.connect(wind);wind.connect(this.groundRush);this.groundRush.connect(this.bus.fx);
        this.weatherFilter=a.createBiquadFilter();this.weatherFilter.type='bandpass';this.weatherFilter.Q.value=.68;
        this.weatherGain=a.createGain();this.weatherGain.gain.value=0;
        source.connect(this.weatherFilter);this.weatherFilter.connect(this.weatherGain);this.weatherGain.connect(this.bus.fx);
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
      this.flight(this.live);
    }catch(error){
      this.ctx?.close?.().catch(()=>{});
      this.ctx=this.scene=this.bus=this.output=this.shell=this.music=null;
      this.voices.clear();
      console.warn('Afterburn audio unavailable',error);
    }
  }
  toggle() {
    this.enabled=!this.enabled;
    try{localStorage.setItem('afterburn-audio',this.enabled?'on':'off');}catch{}
    if(this.enabled)this.activate();else{this.comms.reset();this.stopPreview();this.stopWarning();this.stopChips();}
    this.queue.reset();
    if(this.output)this.output.gain.setTargetAtTime(this.enabled ? .74:0,this.ctx.currentTime,.022);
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
      this.comms.reset();this.scene?.quiet();
      this.groundRush?.gain.setTargetAtTime(0,this.ctx.currentTime,.05);
      this.weatherGain?.gain.setTargetAtTime(0,this.ctx.currentTime,.06);
      this.thunderVoice?.stop();this.thunderVoice=null;
    }
  }
  setCamera(external,force=false){
    if(this.external===external&&!force)return;
    this.external=external;
    if(!this.shell)return;
    const t=this.ctx.currentTime;
    this.cabin.frequency.setTargetAtTime(external?17800:1470,t,.085);
    this.shell.gain.setTargetAtTime(external?1:.54,t,.07);
  }
  mix(key,value){
    if(!(key in defaults))return;
    this.levels[key]=Math.min(1,Math.max(0,value));
    this.bus?.[key].gain.setTargetAtTime(this.levels[key],this.ctx.currentTime,.04);
    if(!value&&key==='radio')this.comms.reset();
    if(!value&&key==='voice')this.stopWarning();
    try{localStorage.setItem('afterburn-mix-70',JSON.stringify(this.levels));}catch{}
  }
  resetMix(){for(const [key,v] of Object.entries(defaults))this.mix(key,v);}
  preview(id,inside,kind='engine'){
    if(!this.scene||!this.enabled||this.live)return;
    this.stopPreview();
    this.previewState={camera:this.external,kind};
    const isMotor=kind==='engine',score=kind==='score';
    const duration=score?9:kind==='breath'?5:3.6;
    if(score){
      this.music.setTrack('flight');this.music.reset();this.music.setPlaying(true);
    }else this.setCamera(isMotor&&!inside);
    const start=this.ctx.currentTime;
    const tick=()=>{
      const at=this.ctx.currentTime-start;
      if(at>duration||this.live||!this.enabled){this.stopPreview();return;}
      if(score){this.music.setTension(at<2.2||at>6.3?0:1);return;}
      const power=Math.sin(Math.PI*at/duration)**2;
      this.scene.update({modelId:id,enginePowered:isMotor,throttle:225+520*power,speed:120+525*power,
        boost:power>.84&&!['a10','su25','bomber'].includes(id),gLoad:kind==='breath'&&at<3.3?7:1,
        hull:kind==='wind'?32:100,lastHitSide:kind==='wind'?-1:0},isMotor&&!inside);
    };
    this.previewTimer=setInterval(tick,75);tick();
  }
  stopPreview(){
    if(!this.previewState)return;
    clearInterval(this.previewTimer);this.scene.quiet();
    if(this.previewState.kind==='score'){
      this.music.setPlaying(false);this.music.setTrack(this.musicTrack);this.music.reset();
    }
    this.setCamera(this.previewState.camera);this.previewState=null;this.previewEnded?.();
  }
  duck(){
    const busy=!!this.warning||!!this.comms.open;
    this.music?.setDucked(busy);
    this.effects?.gain.setTargetAtTime(this.warning?.32:busy?.54:1,this.ctx.currentTime,busy?.023:.16);
  }
  engineSpeed(game) {
    if(!this.scene||!this.live||!this.enabled)return;
    this.scene.update(game,this.external);
    this.music.setTension(tension(game));
    this.comms.tick(game);
    const {speed,clearance}=game;
    const power=Math.max(0,Math.min(1,(speed-210)/540)),t=this.ctx.currentTime;
    const proximity=Math.max(0,Math.min(1,1-clearance/48));
    this.groundRush.gain.setTargetAtTime(.15*proximity**2*(.28+.72*power),t,.22);
    const {kind='clear',intensity=0,gust=0}=game.weather??{};
    this.weatherFilter.frequency.setTargetAtTime(390+(kind==='sand'?260:1760)*intensity,t,.24);
    this.weatherGain.gain.setTargetAtTime((kind==='sand'?.23:.19)*intensity+.22*gust,t,.18);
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
    source.connect(filter);filter.connect(gain);gain.connect(this.bus.fx);
    this.thunderVoice=source;
    source.onended=()=>{
      if(this.thunderVoice===source)this.thunderVoice=null;
      source.disconnect();filter.disconnect();gain.disconnect();
    };
    source.start(t);source.stop(t+2.52);
  }
  tone(frequency,duration,level=.1,delay=0,type='sine',end=frequency,bus=this.bus?.fx) {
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
    source.connect(filter);filter.connect(gain);gain.connect(this.bus.fx);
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
    const source=this.ctx.createBufferSource();source.buffer=buffer;source.connect(this.bus.fx);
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
    this.duck();
  }
  speakLocal(w,active,speechAt,finish,fallback,preferredOnly=true){
    const synth=window.speechSynthesis,voice=localVoice(synth,this.language,this.failedVoices,preferredOnly);
    if(!voice)return false;
    const line=new window.SpeechSynthesisUtterance(w[this.language].speech);
    active.utterance=line;line.voice=voice;line.lang=voice.lang;line.rate=w.urgent?1.06:1;line.pitch=w.urgent?1.04:1;line.volume=.85*this.levels.voice;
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
    if(!this.levels.voice)return;
    const a=this.ctx,bus=a.createGain(),active={w,bus,pending:true};
    this.warning=active;bus.connect(this.bus?.voice??this.output);
    this.comms.interrupt();this.duck();
    w.notes.forEach((hz,i)=>this.tone(hz,.061,w.urgent?.105:.06,i*.058,'triangle',hz,bus));
    const speechAt=a.currentTime+w.notes.length*.058+.009;
    const finish=()=>{
      if(this.warning!==active)return;
      this.warning=null;clearTimeout(active.timer);active.source?.disconnect();bus.disconnect();
      this.duck();this.comms.next=a.currentTime+.32;onDone?.();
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
  event(type,data,game) {
    if(type==='thunder')this.thunder();
    if(['start','resume','pause','won','lost','rescued','briefing','lessonRetry','approachRetry'].includes(type)){
      this.stopPreview();this.comms.reset();this.stopWarning();if(type!=='lost'||data!=='missile')this.stopChips();this.queue.reset();
    }
    if(type==='start'||type==='briefing'){this.music?.reset();}
    if(type==='start'||type==='resume'||type==='lessonRetry'||type==='approachRetry')this.flight(true);
    if(['pause','won','lost','rescued','breakup','eject','briefing'].includes(type))this.flight(false);
    if(this.live&&game){
      const important=['returnToBase','goAround','touchdown','wire'].includes(type);
      this.comms.request(exchange(type,game),important?1:0);
    }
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
