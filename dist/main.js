import {bailout} from './ejection.js?v=pilot-54';
import {PHYSICS_TICK,simulationTicks} from './simulation.js?v=altitude-48';
import {INTERCEPTORS,sortieAltitude,sortieClimbRate,localContact,availableTarget} from './intercept.js?v=damage-68';
import {METRES_PER_MAP_UNIT} from './interceptor-physics.js?v=damage-68';
import {DUEL_AIRFRAMES,RIVALS} from './duel-airframes.js?v=aces-66';
import {PATROL_AIRFRAMES,sweepDegrees,cycleWingSweep,sweepLocked} from './patrol-airframes.js?v=damage-68';
import {STRIKE_AIRFRAMES} from './ground-raid.js?v=felon-65';
import {drawAircraftCard} from './intercept-art.js?v=damage-68';
import {Flight,LOCK_SECONDS,headingDegrees,clamp,cobraCanDivert} from './flight.js?v=sound-70';
import {loadArt} from './scenery.js?v=damage-68';
import {Display} from './display.js?v=sound-70';
import {Radio} from './audio.js?v=sound-70';
import {WARNINGS,WARNING_UI,warningMask} from './warnings.js?v=sound-70';
import {METRES_PER_UNIT} from './ground-awareness.js?v=weather-22';
import {paintIcon} from './icons.js';
import {paintModeTile} from './flight-art.js?v=night-13';
import {WING_LIMIT} from './aerodynamics.js?v=damage-68';
import {LESSONS,LESSONS_EN} from './flight-school.js?v=aces-66';
import {bindPointControls,bindFlightStick,bindFlightButtons} from './pilot-input.js?v=rescue-53';
import {AFTERBURNER_THRESHOLD} from './pilot-assist.js?v=flight-horizon-47';
import {HangarScene} from './hangar-scene.js?v=sound-70';
import {bindPhotoMode} from './photo-mode.js?v=felon-65';
import {bindHangar} from './hangar.js?v=sound-70';
import {RECON_AIRFRAMES,RECON_ALTITUDE} from './recon.js?v=damage-68';
import {openOps,record,status as opsStatus,title as opsTitle,book} from './operations.js?v=ops-69';
import {preferences} from './preferences.js?v=sound-70';
import {interfaceLanguage,setInterfaceLanguage,staticCopy,tr,decimal,flightName,flightNameEnglish,PIXEL_FONT} from './interface.js?v=felon-65';
import {SortieWeather} from './weather.js?v=free-flight-35';
import {weatherVisibility} from './weather-art.js?v=free-flight-35';

const el=id=>document.getElementById(id);
const ui=Object.fromEntries(['shell','viewport','world','menu','kicker','mission-title','brief','launch','launch-text','restart','notice','threat','threat-time','threat-action','threat-bearing','rear-label','ground-alert','speed','powerbar','lock-status','status','lamp','wave','kills','hull','healthbar','missiles','ammo','flares','sound','pause','full'].map(id=>[id,el(id)]));
const radio=new Radio(),localizeStatic=staticCopy(document);
const interfaceButtons=[...el('interface-language').querySelectorAll('button')];
try{setInterfaceLanguage(localStorage.getItem('afterburn-interface'));}catch{}
const keys=new Set(), keyButtons=new Map([...document.querySelectorAll('[data-code]')].map(b=>[b.dataset.code,b]));
const bombButtons=new Map([...document.querySelectorAll('[data-bomb-key]')].map(b=>[b.dataset.bombKey,b]));
const touchMode=window.matchMedia('(pointer: coarse)');
const portrait=window.matchMedia('(orientation: portrait)'),rotateScreen=el('rotate-screen');
const needsLandscape=()=>touchMode.matches&&portrait.matches;
for(const canvas of document.querySelectorAll('canvas[data-icon]'))paintIcon(canvas);
const pad=n=>String(n).padStart(2,'0');
function clock(s){return Math.floor(s/60)+':'+pad(Math.floor(s%60));}
function setText(node,s){if(node.textContent!==String(s))node.textContent=String(s);}
let display,loadError=false,noticeLife=0,noticeCopy='',lastFrame=performance.now(),readoutTimer=0;
let lastDraw=0,nextDraw=0,sceneWarmPending=false;
const game=new Flight(onEvent,Math.random,new SortieWeather()),hangarScene=new HangarScene(el('hangar-art'),touchMode.matches);
const weatherStatus=el('weather-status'),weatherForecast=el('weather-forecast'),forecastCopy=el('forecast-copy');
const weatherCopy={gust:['ПОРЫВЫ','GUSTS'],cloud:['ОБЛАКА','CLOUD BANK'],dust:['ПЫЛЬ','DUST FRONT'],
  fog:['ТУМАН','FOG'],rain:['ДОЖДЬ','RAIN'],downpour:['ЛИВЕНЬ','DOWNPOUR'],storm:['ГРОЗА','STORM'],sand:['БУРЯ','SANDSTORM']};
const forecastConditions={rain:['Низкие облака, затем ливень','Low clouds, then heavy rain'],
  storm:['Растущие тучи, ожидается гроза','Tall clouds, thunderstorm expected'],
  sand:['Пыль на горизонте, возможна буря','Dust on the horizon, sandstorm possible']};
try{
  game.selectInterceptor(localStorage.getItem('afterburn-interceptor'));
  game.selectInterceptStart(localStorage.getItem('afterburn-intercept-start')||'merge');
  game.selectDuelAircraft(localStorage.getItem('afterburn-duel-aircraft'));
  game.selectRival(localStorage.getItem('afterburn-duel-rival'));
  game.selectPatrolAircraft(localStorage.getItem('afterburn-patrol-aircraft'));
  game.selectStrikeAircraft(localStorage.getItem('afterburn-strike-aircraft'));
  game.selectReconAircraft(localStorage.getItem('afterburn-recon-aircraft'));
}catch{}
try{game.setReconSettings(JSON.parse(localStorage.getItem('afterburn-free-flight')));}catch{}
try{game.setControlTuning(JSON.parse(localStorage.getItem('afterburn-control-tuning')));}catch{}
const selectedPlane=()=>game.night?RECON_AIRFRAMES[game.nightAircraft]:game.carrier?PATROL_AIRFRAMES[game.patrolAircraft]:
  game.equipment??(game.mode!=='ready'?null:game.missionId==='intercept'
  ?INTERCEPTORS[game.interceptAircraft]:game.missionId==='dogfight'?DUEL_AIRFRAMES[game.duelAircraft]:
    game.missionId==='patrol'?PATROL_AIRFRAMES[game.patrolAircraft]:game.missionId==='desert'?STRIKE_AIRFRAMES[game.strikeAircraft]:null);
// Optional fictional arcade easter egg; no real payments or external services.
const SUPPORT_PRICE=100,SUPPORT_COOLDOWN=120,SUPPORT_ATTACK=5.4,SUPPORT_DURATION=7;
let supportCash=100,supportReady=0,supportRun=null;
const supportBinding=document.createElement('div');
supportBinding.className='binding';
supportBinding.innerHTML='<button type="button" data-code="KeyB" aria-label="Вызвать поддержку за 100 виртуальных тенге" title="B — шуточная воздушная поддержка">B</button><span>F-35 · 100 ₸</span>';
keyButtons.get('KeyF').parentElement.after(supportBinding);
const supportButton=supportBinding.querySelector('button'),supportLabel=supportBinding.querySelector('span');
keyButtons.set('KeyB',supportButton);
function resetSupport(){
  supportCash=100;supportReady=0;supportRun=null;game.supportJet=null;
}
function paintSupport(){
  const live=game.mode==='live'&&!game.escape&&!game.lesson&&!game.ground&&!game.night&&!game.onCarrier&&!game.recovery&&!game.op?.size;
  supportBinding.hidden=!live;supportBinding.style.display=live?'':'none';
  const remaining=Math.max(0,Math.ceil(supportReady-game.time));
  supportButton.disabled=!live||!!supportRun||!!game.wingLoss||!game.bots.length||remaining>0||supportCash<SUPPORT_PRICE;
  setText(supportLabel,supportRun?(supportRun.hit?tr('F-35 · отход','F-35 · leaving'):tr('F-35 · в пути','F-35 · inbound')):remaining?'F-35 · '+remaining+tr(' с',' s'):'F-35 · 100 ₸');
  supportButton.title=tr('B — F-35 · Баланс '+supportCash+' виртуальных ₸','B — F-35 · Balance '+supportCash+' virtual ₸')+(remaining?tr(' · ожидание '+remaining+' с',' · ready in '+remaining+' s'):'');
  supportButton.setAttribute('aria-label',supportButton.title);
}
function callSupport(){
  if(game.op?.size)return;
  if(game.mode!=='live'||game.escape||game.lesson||game.ground||game.night||game.recovery||game.wingLoss||supportRun||game.time<supportReady||supportCash<SUPPORT_PRICE)return;
  const candidates=game.bots.filter(b=>!b.claimed&&(!game.raid||(b.role==='escort'&&b.defending)));
  if(!candidates.length){info(['F-35: нет свободной цели','F-35: no available target'],1.5);return;}
  const target=candidates.find(b=>b.id===game.lockId)??candidates.reduce((a,b)=>a.range<=b.range?a:b);
  supportCash-=SUPPORT_PRICE;supportReady=game.time+SUPPORT_COOLDOWN;
  const yaw=game.yaw,cp=Math.cos(game.pitch),sp=Math.sin(game.pitch);
  const forward={x:Math.sin(yaw)*cp,z:Math.cos(yaw)*cp,alt:sp};
  const right={x:Math.cos(yaw),z:-Math.sin(yaw)};
  const jet={x:game.x-forward.x*43+right.x*13,z:game.z-forward.z*43+right.z*13,
    alt:game.alt-forward.alt*43+6,heading:yaw,pitch:game.pitch,bank:0,fire:null};
  jet.alt=Math.max(jet.alt,game.heightAt(jet.x,jet.z)+8);
  game.supportJet=jet;
  supportRun={target,at:game.time,last:game.time,forward,hit:false};
  info('−100 ₸ · DIPLOMATIC SOLUTION INCOMING',3);
  radio.activate();
  [392,523.25,659.25,783.99,1046.5].forEach((hz,i)=>radio.tone(hz,.14,.035,i*.12,'square'));
  paintSupport();
}
function stepSupport(){
  if(!supportRun||game.mode!=='live'||game.lesson)return;
  const run=supportRun,jet=game.supportJet,target=run.target;
  if(game.wingLoss||(!run.hit&&!game.bots.includes(target))){
    if(!run.hit){supportCash+=SUPPORT_PRICE;supportReady=0;info(['F-35: вылет отменён · 100 ₸ возвращены','F-35: sortie canceled · 100 ₸ refunded'],2);}
    supportRun=null;game.supportJet=null;paintSupport();return;
  }
  const age=game.time-run.at,dt=Math.max(0,game.time-run.last);run.last=game.time;
  const prev={x:jet.x,z:jet.z,alt:jet.alt};
  if(age<1.65){
    // Fly through a world-space position just beside the player's original flight path.
    const velocity=game.speed/9+37;
    jet.x+=run.forward.x*velocity*dt;jet.z+=run.forward.z*velocity*dt;jet.alt+=run.forward.alt*velocity*dt;
  }else if(!run.hit){
    // Cinematic arcade chase: move toward a point behind the moving target, not a screen overlay.
    const dx=target.x-jet.x,dz=target.z-jet.z,dy=target.alt-jet.alt;
    const distance=Math.hypot(dx,dz,dy)||1,remaining=Math.max(.12,SUPPORT_ATTACK-age);
    const advance=Math.min(Math.max(0,distance-24),Math.max(35,(distance-24)/remaining)*dt);
    jet.x+=dx/distance*advance;jet.z+=dz/distance*advance;jet.alt+=dy/distance*advance;
    if(age>=SUPPORT_ATTACK-.66)jet.fire={x:target.x,z:target.z,alt:target.alt,age:age-SUPPORT_ATTACK+.66};
  }else{
    const velocity=110;
    jet.x+=Math.sin(jet.heading)*Math.cos(jet.pitch)*velocity*dt;
    jet.z+=Math.cos(jet.heading)*Math.cos(jet.pitch)*velocity*dt;
    jet.alt+=Math.max(.12,Math.sin(jet.pitch))*velocity*dt;
  }
  jet.alt=Math.max(jet.alt,game.heightAt(jet.x,jet.z)+8);
  const dx=jet.x-prev.x,dz=jet.z-prev.z,dy=jet.alt-prev.alt;
  if(Math.hypot(dx,dz,dy)>.01){
    const heading=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(heading-jet.heading),Math.cos(heading-jet.heading));
    jet.bank+=(Math.max(-.65,Math.min(.65,turn*4))-jet.bank)*Math.min(1,dt*5);
    jet.heading=heading;jet.pitch=Math.atan2(dy,Math.hypot(dx,dz));
  }
  if(!run.hit&&age>=SUPPORT_ATTACK){
    run.hit=true;jet.fire=null;
    for(const m of game.missiles)if(m.target===target){m.target=null;m.free=true;m.life=Math.min(m.life,m.age+.8);}
    game.destroy(target,'support');
    info(['БИБИ: ЦЕЛЬ СБИТА · 100 ₸ ОТРАБОТАНЫ','BIBI: TARGET DOWN · 100 ₸ EARNED'],3);paintSupport();
  }
  if(age>=SUPPORT_DURATION){supportRun=null;game.supportJet=null;paintSupport();}
}
const profileOptions=el('profiles'),profiles=[...profileOptions.querySelectorAll('input')];
const tuningDetails=el('control-tuning');
const tuningRows=[...tuningDetails.querySelectorAll('[data-tuning]')].map(input=>[input,input.closest('label').querySelector('output')]);
try{game.setProfile(localStorage.getItem('afterburn-controls')??'arcade');}catch{}
const touchControls=el('touch-controls');
const touchButtons=new Map([...touchControls.querySelectorAll('[data-action]')].map(b=>[b.dataset.action,b]));
const touchFields=Object.fromEntries(['rockets','rounds','flares'].map(id=>[id,el('touch-'+id)]));
const throttleSlider=el('throttle-slider'),powerLever=el('power-lever');
const powerMode=el('power-mode'),powerValue=el('power-value');
const touchHeld=new Set(),touchKeyboard=new Set();
const clearPointControls=bindPointControls(ui.world,game,()=>display,el('touch-stick'),()=>touchMode.matches);
const clearFlightStick=bindFlightStick(el('flight-stick'),game,()=>touchMode.matches&&!needsLandscape()&&game.mode==='live'&&!game.wingLoss);
const clearTouchButtons=bindFlightButtons(touchButtons,code=>{touchHeld.add(code);press(code);},code=>{
  touchHeld.delete(code);
  if(!touchKeyboard.has(code))release(code);
});
function paintInputMode(){
  const mobile=touchMode.matches;
  ui.shell.classList.toggle('touch-mode',mobile);
  el('flight-help').hidden=mobile;
  el('flight-help-touch').hidden=!mobile;
  ui.world.setAttribute('aria-describedby',mobile?'flight-help-touch':'flight-help');
}
function throttleFraction(){
  if(!game.enginePowered)return 0;
  if(game.onCarrier)return clamp((game.throttle-210)/540,0,1);
  if(game.raid?.onGround)return clamp(game.throttle/680,0,1);
  const [idle,range]=game.strikeFrame?[220,420]:[210,546];
  return clamp((game.throttle-idle)/range,0,1);
}
function initializeThrottle(){
  game.manualThrottle=touchMode.matches?throttleFraction():null;
}
function paintThrottle(){
  const auto=Boolean(game.raid?.director||game.recovery?.assisted)&&game.enginePowered;
  const manual=!auto&&game.manualThrottle!==null;
  const setting=manual?game.manualThrottle:throttleFraction();
  const value=String(Math.round(100*setting));
  const high=game.boost||game.engineState==='running'&&manual&&!game.braking&&setting>=AFTERBURNER_THRESHOLD;
  const band=game.strikeFrame?tr('Макс','Max'):tr('Форсаж','Boost');
  const mode=auto?tr('Авто','Auto'):high?band:tr('Тяга','Power');
  if(throttleSlider.value!==value)throttleSlider.value=value;
  throttleSlider.disabled=!game.enginePowered||Boolean(game.wingLoss);
  powerLever.classList.toggle('high',high);
  setText(powerMode,mode);setText(powerValue,value+'%');
  const spoken=auto?(game.recovery?tr('Автоматический заход','Approach assist'):tr('Автоматический набор высоты','Automatic climb')):
    value+'%'+(high?' · '+band:'');
  if(throttleSlider.getAttribute('aria-valuetext')!==spoken)throttleSlider.setAttribute('aria-valuetext',spoken);
}
throttleSlider.addEventListener('input',()=>{
  if(needsLandscape()||game.mode!=='live'||!game.enginePowered||game.wingLoss)return;
  const power=throttleSlider.valueAsNumber/100;
  game.cancelApproach();game.manualThrottle=power;
  if(game.raid?.director)game.toggleClimb();
  paintThrottle();
});
function profileState(){
  const arcade=game.profile==='arcade';
  for(const input of profiles)input.checked=input.value===game.profile;
  ui.shell.classList.toggle('arcade',arcade);
  const hint=touchMode.matches?tr('Джойстик слева, рычаг тяги и оружие справа.','Left stick to steer. Throttle and weapons on the right.'):
    (arcade?tr('Мышь или WASD — курс. ← / → — крен. ','Mouse or WASD to steer. ← / → to roll. '):
      tr('W / S — петля, A / D — вираж, ← / → — крен. ','W / S to loop, A / D to turn, ← / → to roll. '))+
    tr('ЛКМ — пушка, ПКМ — ракета, нажатие колёсика — ловушки.',
      'Left click fires the gun, right click fires a missile, middle click deploys flares.');
  setText(el('profile-help'),hint);
  setText(el('home-hint'),touchMode.matches?tr('Управляй джойстиком','Fly with the joystick'):
    arcade?tr('Мышь или WASD для пилотирования','Fly with mouse or WASD'):tr('WASD для пилотирования','Fly with WASD'));
  paintControlTuning();
}
function paintControlTuning(){
  for(const [input,output] of tuningRows){
    const kind=input.dataset.tuning;
    const value=Math.round(100*(kind==='level'?game.levelAssist:game.controlTuning[kind]));
    input.value=value;input.setAttribute('aria-valuetext',value+'%');setText(output,value+'%');
  }
}
function saveControlTuning(settings){
  if(!game.setControlTuning(settings))return;
  try{localStorage.setItem('afterburn-control-tuning',JSON.stringify(game.controlTuning));}catch{}
  paintControlTuning();
}
for(const [input] of tuningRows)input.addEventListener('input',()=>{
  saveControlTuning({...game.controlTuning,[input.dataset.tuning]:input.valueAsNumber/100});
});
el('reset-tuning').addEventListener('click',()=>saveControlTuning(null));
for(const input of profiles)input.addEventListener('change',()=>{
  if(!input.checked||!game.setProfile(input.value))return;
  radio.activate();radio.event('menuSelect');
  try{localStorage.setItem('afterburn-controls',game.profile);}catch{}
  clearKeys();profileState();refreshReadouts();
});
touchMode.addEventListener('change',()=>{
  clearKeys();paintInputMode();profileState();
  if(touchMode.matches&&game.manualThrottle===null&&(game.mode==='live'||game.mode==='paused'))initializeThrottle();
  syncOrientation();
  display?.setMobile(touchMode.matches);hangarScene.mobile=touchMode.matches;
  screen();
});
paintInputMode();profileState();
const cameraButton=el('camera');
const orbitControls=el('orbit-controls'),orbitAngle=el('orbit-angle'),orbitBelow=el('orbit-below');
const orbitKeys=new Map([['Digit1',-1],['Digit2',0],['Digit3',1]]);
const orbitNames=[
  ['Сзади','Behind'],['Справа сзади','Rear right'],['Справа','Right side'],['Справа спереди','Front right'],
  ['Спереди','Front'],['Слева спереди','Front left'],['Слева','Left side'],['Слева сзади','Rear left']
];
let external=false;
bindPhotoMode(ui,game,()=>display,screen);
try{external=localStorage.getItem('afterburn-view')==='chase';}catch{}
function paintOrbit(){
  orbitControls.hidden=!external||game.mode!=='live';
  if(orbitControls.hidden)return;
  const azimuth=display?.orbitIndex??0,below=Boolean(display?.belowTarget);
  orbitBelow.setAttribute('aria-pressed',String(below));
  const direction=tr(...orbitNames[azimuth]);
  setText(orbitAngle,below?tr('Снизу','Below')+(azimuth?' · '+direction:''):direction);
}
function cameraState(){
  display?.setExternal(external);
  if(!radio.previewState)radio.setCamera(external);
  const name=external?tr('Вид от третьего лица','Third-person view'):tr('Вид из кабины','Cockpit view');
  cameraButton.setAttribute('aria-pressed',String(external));
  cameraButton.title=(external?tr('Вернуться в кабину','Return to cockpit'):tr('Вид от третьего лица','Switch to third person'))+(touchMode.matches?'':' (V)');
  cameraButton.setAttribute('aria-label',cameraButton.title);
  paintIcon(cameraButton.querySelector('canvas'),external);
  ui.world.setAttribute('aria-label',name+' '+flightName(selectedPlane()?.name??'F/A-18E'));
  ui.viewport.classList.toggle('external',external);
  paintOrbit();
}
function switchCamera(){
  const steering=game.touchStick;
  clearPointControls();
  if(touchMode.matches)game.touchStick=steering;
  radio.stopPreview();external=!external;
  try{localStorage.setItem('afterburn-view',external?'chase':'cockpit');}catch{}
  cameraState();
}
cameraState();
cameraButton.addEventListener('click',()=>{
  switchCamera();
  if(game.mode==='live')ui.world.focus({preventScroll:true});
});
const missionFade=[{opacity:.42,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}];
const missionMotion={duration:230,easing:'ease-out'};
const sortieOptions=el('sortie-options'),sortieInputs=[...sortieOptions.querySelectorAll('input')];
for(const tile of sortieOptions.querySelectorAll('canvas'))paintModeTile(tile,tile.dataset.tile);
for(const input of sortieInputs)input.addEventListener('change',()=>{
  if(input.checked&&game.selectMission(input.value)){radio.activate();radio.event('menuSelect');screen();if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)el('brief').animate?.(missionFade,missionMotion);}
});
const aircraftChoices=[
  {mode:'intercept',box:el('aircraft-options'),storage:'afterburn-interceptor',field:'interceptAircraft',select:id=>game.selectInterceptor(id)},
  {mode:'dogfight',box:el('duel-aircraft-options'),storage:'afterburn-duel-aircraft',field:'duelAircraft',select:id=>game.selectDuelAircraft(id)},
  {mode:'patrol',box:el('patrol-aircraft-options'),storage:'afterburn-patrol-aircraft',field:'patrolAircraft',select:id=>game.selectPatrolAircraft(id)},
  {mode:'desert',box:el('strike-aircraft-options'),storage:'afterburn-strike-aircraft',field:'strikeAircraft',select:id=>game.selectStrikeAircraft(id)}
];
for(const {box,storage,select} of aircraftChoices){
  for(const canvas of box.querySelectorAll('canvas'))drawAircraftCard(canvas.getContext('2d'),canvas.dataset.plane);
  for(const input of box.querySelectorAll('input'))input.addEventListener('change',()=>{
    if(!input.checked||!select(input.value))return;
    try{localStorage.setItem(storage,input.value);}catch{}
    radio.activate();radio.event('menuSelect');screen();
  });
}
const reconOptions=el('recon-options'),reconAircraft=el('recon-aircraft'),reconPreview=el('recon-preview').getContext('2d');
const reconAltitude=el('recon-altitude'),reconLight=el('recon-light'),reconWeather=el('recon-weather');
Object.assign(reconAltitude,RECON_ALTITUDE);
function paintReconSettings(){
  const {altitude,light,weather}=game.reconSettings;
  reconAltitude.value=altitude;reconLight.value=light;reconWeather.value=weather;
  const height=altitude<1000?altitude+tr(' м',' m'):decimal(altitude/1000,altitude%1000?1:0)+tr(' км',' km');
  setText(el('recon-altitude-value'),height);reconAltitude.setAttribute('aria-valuetext',height);
}
function saveReconSettings(){
  if(!game.setReconSettings({altitude:reconAltitude.valueAsNumber,light:reconLight.value,weather:reconWeather.value}))return;
  try{localStorage.setItem('afterburn-free-flight',JSON.stringify(game.reconSettings));}catch{}
  paintReconSettings();paintForecast();menuCopy();prepareSceneInMenu();
}
reconAltitude.addEventListener('input',saveReconSettings);
reconLight.addEventListener('change',saveReconSettings);
reconWeather.addEventListener('change',saveReconSettings);
const nightFile=el('night-file'),nightDefault=el('night-default');
let nightTrack=null,trackState='ready',trackRequest=0;
function paintNightTrack(){
  nightDefault.hidden=!nightTrack;
  setText(el('night-track-name'),trackState==='loading'?tr('Открываю аудио…','Opening audio…'):
    trackState==='error'?tr('Не удалось открыть аудио','Unable to open audio'):nightTrack?.name??'');
}
el('night-pick').addEventListener('click',()=>nightFile.click());
nightFile.addEventListener('change',async()=>{
  const file=nightFile.files[0];
  if(!file)return;
  nightFile.value='';
  const request=++trackRequest;trackState='loading';paintNightTrack();
  try{
    const Context=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    const decoder=new Context(2,1,44100),buffer=await decoder.decodeAudioData(await file.arrayBuffer());
    if(trackRequest!==request)return;
    radio.setNightMusic(buffer);nightTrack={name:file.name};trackState='ready';
  }catch{
    if(trackRequest!==request)return;
    trackState='error';
  }
  paintNightTrack();
});
nightDefault.addEventListener('click',()=>{
  trackRequest++;nightTrack=null;trackState='ready';radio.setNightMusic(null);paintNightTrack();
});
reconAircraft.addEventListener('change',()=>{
  if(!game.selectReconAircraft(reconAircraft.value))return;
  try{localStorage.setItem('afterburn-recon-aircraft',game.nightAircraft);}catch{}
  radio.activate();radio.event('menuSelect');screen();
});
const hangarAirframes={intercept:'interceptAircraft',dogfight:'duelAircraft',patrol:'patrolAircraft',desert:'strikeAircraft',night:'nightAircraft'};
const hangar=bindHangar(el('aircraft-hangar'),el('hangar-open'),{
  canOpen:()=>game.mode==='ready',
  current:()=>game[hangarAirframes[game.missionId]]??'f18',
  mission:()=>game.missionId,
  select:(id,mode)=>{
    if(!game.selectMission(mode))return;
    const choice=aircraftChoices.find(item=>item.mode===mode);
    if(mode==='night')game.selectReconAircraft(id);
    else choice?.select(id);
    const key=mode==='night'?'afterburn-recon-aircraft':choice?.storage;
    try{if(key)localStorage.setItem(key,id);}catch{}
    radio.activate();radio.event('menuSelect');screen();ui.launch.focus({preventScroll:true});
  }
});
function paintHangar(now){
  if(hangar.open)return;
  hangarScene.draw(now,game.missionId,game[hangarAirframes[game.missionId]]??'f18',game.night&&!game.nightLighting,game.rival);
}
function prepareSceneInMenu(){
  if(!display||sceneWarmPending||needsLandscape())return;
  sceneWarmPending=true;
  const idle=window.requestIdleCallback?.bind(window)??(callback=>setTimeout(callback,32));
  idle(()=>{
    sceneWarmPending=false;
    if(game.mode!=='ready'||needsLandscape())return;
    display.prepareScene(game);
    if(game.nightLighting&&radio.musicEnabled)radio.music?.bufferFor('night');
  },{timeout:350});
}
const duelStyle=el('duel-style'),compactDuel=el('duel-compact');
const rivalInputs=[...duelStyle.querySelectorAll('input')];
function chooseRival(id){
  if(game.mode!=='ready'||!game.selectRival(id))return;
  try{localStorage.setItem('afterburn-duel-rival',id);}catch{}
  radio.activate();radio.event('menuSelect');screen();
}
for(const input of rivalInputs)input.onchange=()=>{if(input.checked)chooseRival(input.value);};
compactDuel.onchange=()=>chooseRival(compactDuel.value);
const fastButton=el('fast-climb'),storeButton=el('active-store');
function canFastClimb(){
  const r=game.raid;
  return !!(r&&r.director&&!r.qualified&&!r.onGround&&!game.recovery&&!game.escape&&!game.wingLoss&&game.enginePowered&&!game.engineFire&&
    r.bomber.range>game.airframe.radar+70&&Math.abs(game.bank)<.32&&!game.stalled&&!game.threats.length&&!game.roll);
}
function speedSwitch(){
  if(game.mode!=='live'||!canFastClimb())return;
  game.raid.fast=!game.raid.fast;refreshReadouts();
}
function swapStore(){
  if(!game.cycleStore())return;
  const name=game.missileName;
  info([name+' · '+game.shotCard.role[0],flightNameEnglish(name)+' · '+game.shotCard.role[1]],1.3);
  refreshReadouts();
}
fastButton.addEventListener('click',speedSwitch);
storeButton.addEventListener('click',swapStore);
const interceptStarts=el('intercept-start');
for(const input of interceptStarts.querySelectorAll('input'))input.addEventListener('change',()=>{
  if(!input.checked||!game.selectInterceptStart(input.value))return;
  try{localStorage.setItem('afterburn-intercept-start',input.value);}catch{}
  radio.activate();radio.event('menuSelect');screen();
});
const shareButton=el('share-game');
let shareTimer=0;
function paintShare(){
  setText(shareButton,shareTimer?tr('Ссылка скопирована','Link copied'):tr('Поделиться игрой','Share game'));
}
shareButton.hidden=location.protocol!=='https:';
shareButton.addEventListener('click',async()=>{
  const url=new URL('./',location.href).href;
  radio.activate();radio.event('menuSelect');
  if(navigator.share){
    try{await navigator.share({title:'AFTERBURN',url});return;}catch(error){if(error.name==='AbortError')return;}
  }
  try{
    await navigator.clipboard.writeText(url);
    clearTimeout(shareTimer);
    shareTimer=setTimeout(()=>{shareTimer=0;paintShare();},1800);paintShare();
    setText(el('share-result'),tr('Ссылка скопирована','Link copied'));
  }catch{window.prompt(tr('Скопируй ссылку на игру','Copy the game link'),url);}
});
const combatHud=el('combat-hud'),combatAlert=el('combat-alert');
const combatFields=Object.fromEntries(['speed','load','hull','rockets','rounds','flares'].map(id=>[id,el('hud-'+id)]));
const lampGroup=el('warning-lamps'),lampHint=el('lamp-hint'),warningReadout=el('warning-readout');
const enginePanel=el('engine-procedure'),engineAction=el('engine-action');
const langButtons=[...el('warning-language').querySelectorAll('button')];
const rollWarnings=new Map(WARNINGS.filter(w=>w.id.startsWith('roll-')).map(w=>[w.id==='roll-left'?-1:1,w]));
let testLamp=null,testTimer=0,paintedMask=-1,paintedMode='',paintedEngine='';
const lamps=WARNINGS.map(w=>{
  const button=document.createElement('button'),label=document.createElement('span');
  button.type='button';button.append(label);
  button.addEventListener('click',()=>{
    if(game.mode==='live')return;
    clearTimeout(testTimer);testLamp=w;radio.comms.reset();radio.activate();paintWarnings();
    const end=()=>{if(testLamp===w){clearTimeout(testTimer);testLamp=null;paintWarnings();}};
    radio.announce(w,end);testTimer=setTimeout(end,radio.enabled&&radio.levels.voice?5200:1200);
  });
  lampGroup.append(button);return button;
});
function clearLampTest(){clearTimeout(testTimer);testLamp=null;}
function paintWarnings(){
  const live=game.mode==='live';
  const lang=interfaceLanguage(),words=WARNING_UI[lang];
  const mask=live&&!game.escape?warningMask(game):(testLamp?.bit??0);
  if(live)radio.monitor(mask,game.time);
  if(mask===paintedMask && game.mode===paintedMode && paintedEngine===game.engineState)return;
  paintedMask=mask;paintedMode=game.mode;paintedEngine=game.engineState;
  if(display){display.warningLights=mask;display.warningLanguage=lang;}
  warningReadout.lang=lampHint.lang=lang;
  for(const button of langButtons)button.setAttribute('aria-pressed',String(button.dataset.lang===radio.language));
  const names=[];
  for(const [i,w] of WARNINGS.entries()){
    const lamp=lamps[i],active=Boolean(mask&w.bit);
    lamp.disabled=live;lamp.classList.toggle('lit',active);
    const copy=w[lang];lamp.lang=lang;setText(lamp.firstElementChild,copy.label);
    const name=live?copy.label+' · '+(active?words.on:words.off):words.testLabel+' · '+copy.label;
    lamp.setAttribute('aria-label',name);lamp.title=name+' · '+copy.action;
    if(active)names.push(copy.label);
  }
  const priority=live?WARNINGS.find(w=>mask&w.bit):null;
  // Missile, ground and fire warnings already have dedicated overlays.
  const alert=priority&&!['missile','pull-up','roll-left','roll-right','engine','low-altitude','flares','rockets','ammo'].includes(priority.id)?priority[lang].label:'';
  combatAlert.hidden=!alert;combatAlert.lang=lang;setText(combatAlert,alert);
  let hint=priority?.[lang].action;
  if(priority?.id==='missile'&&!game.flares)hint=words.roll;
  if(priority?.id==='engine'){
    const step=words.engine[game.engineState];
    hint=step.key+' · '+step.action;
  }
  setText(lampHint,live?(hint??words.normal):(testLamp?.[lang].action??words.test));
  setText(warningReadout,names.join('. '));
}
for(const button of langButtons)button.addEventListener('click',()=>{
  if(radio.language===button.dataset.lang)return;
  clearLampTest();radio.setLanguage(button.dataset.lang);paintedMask=-1;screen();
  if(game.mode==='live')ui.world.focus({preventScroll:true});
});
const keycap=code=>(game.bombBay?bombButtons.get(code):null)??keyButtons.get(code==='ShiftRight'?'ShiftLeft':code);
function paintNotice(){
  setText(ui.notice,Array.isArray(noticeCopy)?tr(...noticeCopy):noticeCopy);
}
function info(copy,seconds=1.65){
  noticeCopy=copy;paintNotice();noticeLife=seconds;ui.notice.classList.add('visible');
}
function clearNotice(){noticeCopy='';noticeLife=0;ui.notice.classList.remove('visible');paintNotice();}
function clearKeys(){
  keys.clear();touchKeyboard.clear();
  clearTouchButtons();clearFlightStick();clearPointControls();game.setRear(false);
  for(const b of keyButtons.values())b.classList.remove('held');
  for(const b of bombButtons.values())b.classList.remove('held');
}
function updateEnginePanel(live,lang){
  const step=WARNING_UI[lang].engine[game.engineState];
  enginePanel.hidden=!live||!game.powerFactor||!game.systems.fuel||!step||Boolean(game.wingLoss||game.bombBay?.loss);
  if(enginePanel.hidden)return;
  enginePanel.lang=lang;enginePanel.dataset.state=game.engineState;
  setText(el('engine-status'),step.title);engineAction.hidden=!step.key;
  if(step.key){
    setText(engineAction.firstElementChild,step.key);
    setText(engineAction.lastElementChild,touchMode.matches&&game.engineState==='off'?tr('Двойное нажатие для запуска','Double-tap to restart'):step.action);
  }
}
const wingRows=[...el('strike-wing').querySelectorAll('[data-wing]')];
const wingStates={
  formation:['В строю','In formation'],attack:['Атакует','Attacking'],evade:['Манёвр','Evading'],
  withdraw:['Выходит из боя','Breaking off'],lost:['Сбит','Down']
};
function paintWing(wing){
  for(const [i,w] of wing.entries()){
    const row=wingRows[i];
    if(row.dataset.state!==w.state)row.dataset.state=w.state;
    setText(row.firstElementChild,tr(w.name,w.callsign)+(w.hp>0?' · '+w.hp+'%':''));
    setText(row.lastElementChild,tr(...wingStates[w.state]));
  }
}
const lessonName=stage=>tr(LESSONS[stage],LESSONS_EN[stage]);
const compass=yaw=>String(Math.round(headingDegrees(yaw))%360).padStart(3,'0')+'°';
const knots=value=>Math.round(value)+tr(' уз',' kt');
function paintBombBay(live){
  const bay=game.bombBay,panel=el('bomb-panel');
  panel.hidden=!live||!bay||Boolean(bay.loss);
  if(panel.hidden)return;
  for(const button of bombButtons.values())button.disabled=Boolean(game.wingLoss);
  const exposure=el('exposure-readout'),percent=Math.round(100*bay.dose);
  exposure.hidden=!bay.inCloud&&!percent;
  if(exposure.hidden)return;
  exposure.dataset.critical=String(bay.warning>=2);
  setText(el('exposure-status'),bay.warning>=2?tr('КРИТИЧЕСКОЕ ОБЛУЧЕНИЕ','CRITICAL EXPOSURE'):
    tr('ОБЛУЧЕНИЕ','RADIATION EXPOSURE'));
  setText(el('exposure-percent'),percent+'%');
  el('exposure-meter').value=percent;
}
function paintLanding(live,mobile){
  const weather=game.weather,landing=game.recovery,nav=landing?.nav,carrier=game.carrier;
  el('flight-corner').hidden=!live;
  if(!live)return;
  const wind=Math.hypot(weather.windX,weather.windZ)*9;
  setText(el('wind-speed'),wind<.5?tr('ШТИЛЬ','CALM'):compass(Math.atan2(-weather.windX,-weather.windZ))+' · '+knots(wind));
  const gust=el('wind-gust'),cross=el('wind-cross');
  gust.hidden=weather.gust<.10;
  if(!gust.hidden)setText(gust,tr('ПОРЫВ ','GUST ')+knots(wind));
  setText(el('wind-visibility'),Math.round(100*weatherVisibility(weather,650))+'%');
  cross.hidden=!nav;
  if(nav)setText(cross,tr('БОК. ','XW ')+knots(Math.abs(nav.windCross)*9)+(Math.abs(nav.windCross)>.1?(nav.windCross>0?' →':' ←'):''));
  const panel=el('recovery-panel'),actions=el('recovery-actions');
  panel.hidden=!carrier&&!landing;actions.hidden=!landing||game.rollingOut||Boolean(game.wingLoss);
  if(panel.hidden)return;
  const title=el('recovery-title'),route=el('recovery-route'),approach=el('recovery-approach'),hint=el('recovery-hint');
  panel.dataset.phase=landing?.phase??carrier.state;
  const touch=landing?.touchdown;
  panel.dataset.contact=touch?.collapsed?'collapsed':touch?.damage?'damaged':'';
  if(!landing){
    const onDeck=game.onCarrier;
    setText(title,onDeck?tr('ПАЛУБНЫЙ СТАРТ','CARRIER LAUNCH'):tr('МОРСКОЙ ПАТРУЛЬ','SEA PATROL'));
    setText(route,carrier.state==='catapult'?tr('Катапульта разгоняет самолёт','Catapult accelerating'):
      carrier.state==='parked'?(mobile?tr('Подними тягу до максимума','Raise throttle to full'):tr('Удерживай Shift для запуска','Hold Shift to launch')):
        carrier.state==='departed'?tr('Лети по курсу. Группа впереди.','Continue on course. Patrol contacts ahead.'):
          tr('Су-30СМ × 1 · Су-27 × 2','Su-30SM × 1 · Su-27 × 2'));
    setText(approach,'');setText(hint,'');return;
  }
  const deck=Boolean(nav.field.deck),final=landing.phase==='final';
  const base=deck?tr('АВИАНОСЕЦ','CARRIER'):nav.field.forwardBase?tr('ПЕРЕДОВОЙ АЭРОДРОМ','FORWARD AIRFIELD'):tr('АЭРОДРОМ','AIRFIELD');
  const gear=keyButtons.get('KeyG'),assist=keyButtons.get('KeyL');
  gear.setAttribute('aria-pressed',String(game.gearDown));assist.setAttribute('aria-pressed',String(landing.assisted));
  gear.disabled=assist.disabled=game.rollingOut||Boolean(game.wingLoss);
  if(game.rollingOut){
    setText(title,touch?.collapsed?(touch.gearUp?tr('СКОЛЬЖЕНИЕ НА ФЮЗЕЛЯЖЕ','BELLY SLIDE'):tr('ШАССИ СЛОЖИЛОСЬ','GEAR COLLAPSED')):
      landing.wire?tr('ТРОС ЗАЦЕПЛЕН','WIRE CAUGHT'):tr('ПРОБЕГ ПО ПОЛОСЕ','RUNWAY ROLLOUT'));
    setText(route,knots(game.speed)+(touch?.damage?tr(' · Корпус ',' · Hull ')+game.hull+'%':''));
    setText(approach,touch?.damage?tr('Урон при касании −','Touchdown damage −')+touch.damage+'%':'');
    setText(hint,touch?.collapsed&&landing.wire?tr('Трос держит самолёт','Wire is slowing the aircraft'):
      touch?.collapsed||landing.wire||landing.assisted?'':mobile?tr('Удерживай «Тормоз»','Hold Brake'):tr('Удерживай X для торможения','Hold X to brake'));
    return;
  }
  setText(title,(final?tr('ПОСАДКА','FINAL'):tr('ВОЗВРАТ','RETURN'))+' · '+base);
  const units=game.raid?METRES_PER_MAP_UNIT:METRES_PER_UNIT;
  setText(route,final?tr('Полоса ','Course ')+compass(nav.field.heading)+' · '+knots(game.speed)+' / '+knots(landing.gearSpeed):
    tr('На метку ','To marker ')+compass(nav.course)+' · '+decimal(nav.navRange*units/1000)+tr(' км',' km'));
  const error=Math.round((nav.height-nav.glide)*units);
  const glide=Math.abs(error)<11?tr('Глиссада в норме','On glidepath'):
    error>0?tr('Выше глиссады ','Above path ')+error+tr(' м',' m'):tr('Ниже глиссады ','Below path ')+(-error)+tr(' м',' m');
  const surface=game.wetness>.25?(deck?tr('Мокрая палуба','Wet deck'):tr('Мокрая ВПП','Wet runway')):
    weather.kind==='sand'&&weather.intensity>.32?tr('Пыль на ВПП','Dust on runway'):'';
  const entry=tr('Высота входа ','Approach entry ')+Math.round((nav.marker.alt-nav.field.alt)*units)+tr(' м',' m');
  setText(approach,[final?glide:entry,surface].filter(Boolean).join(' · '));
  const gearState=game.gearDown?(game.gearPose<.94?tr('Шасси выходят','Gear in transit'):deck?
    tr('Шасси и гак выпущены','Gear and hook down'):tr('Шасси выпущены','Gear down')):
    mobile?tr('Выпусти шасси','Lower gear'):tr('G — выпустить шасси','G to lower gear');
  setText(hint,final?gearState+(mobile||landing.assisted?'':' · WASD'):landing.assisted?tr('Помощник ведёт к базе','Assist is flying to base'):
    mobile?tr('Следуй к метке или нажми «Автозаход»','Follow the marker or tap Approach assist'):
      tr('WASD · L для автозахода','WASD · L for approach assist'));
}
function paintCobra(flying){
  const show=flying&&game.canToggleLimiter;
  const panel=el('cobra-panel');
  if(panel.hidden&&!show)return;
  panel.hidden=!show;
  for(const buttons of [keyButtons,touchButtons]){
    const limiter=buttons.get('KeyJ'),cobra=buttons.get('KeyK');
    limiter.hidden=cobra.hidden=!show;
    limiter.disabled=game.cobraActive;
    limiter.setAttribute('aria-pressed',String(game.limiterOff));
    cobra.disabled=!game.canCobra;
  }
  if(!show)return;
  panel.dataset.direct=String(game.limiterOff);
  setText(el('cobra-status'),game.cobraActive?tr('КОБРА','COBRA'):
    game.canCobra?tr('КОБРА ГОТОВА','COBRA READY'):
    game.time<game.cobraReadyAt?tr('ВОССТАНОВЛЕНИЕ','RECOVERING'):
    game.limiterOff?tr('ОГР. УА ВЫКЛ','AOA LIMITER OFF'):tr('ОГР. УА ВКЛ','AOA LIMITER ON'));
}
const ejectKey=el('eject'),emergency=el('escape-hud');
ejectKey.addEventListener('click',()=>{
  if(game.eject())ui.world.focus({preventScroll:true});
});
function paintEscape(){
  const e=game.escape,active=Boolean(e&&game.mode==='live');
  const label=tr('Катапультироваться','Eject');
  ui.viewport.classList.toggle('evacuating',active);
  emergency.hidden=!active;ejectKey.hidden=!game.canEject||active;
  const hint=label+' (Y)';
  if(ejectKey.title!==hint){
    ejectKey.title=hint;ejectKey.setAttribute('aria-label',hint);
    setText(ejectKey.querySelector('span'),tr('Катапульта · Y','Eject · Y'));
  }
  if(!active)return;
  const t=e.age;
  setText(el('escape-state'),t<bailout.detach?tr('КАТАПУЛЬТИРОВАНИЕ','EJECTING'):
    t<bailout.lines?tr('ОТДЕЛЕНИЕ КРЕСЛА','SEAT SEPARATION'):
    t<bailout.open?tr('РАСКРЫТИЕ ПАРАШЮТА','CHUTE DEPLOYING'):
    tr('КУПОЛ РАСКРЫТ','UNDER CANOPY'));
}
function divert(){
  if(game.emergencyReturn())refreshReadouts();
}
el('divert').addEventListener('click',divert);
function paintDamage(){
  const panel=el('damage-panel'),btn=el('divert'),s=game.systems;
  panel.hidden=game.mode!=='live'||game.escape||game.wingLoss||game.hull>=100;
  if(panel.hidden)return;
  const codes=[],eng=s.engines.map(n=>n?Math.round(n)+'%':tr('ОТКАЗ','OUT'));
  codes.push(game.singleMotor?tr('ДВ ','ENG ')+eng[0]:tr('Л ','L ')+eng[0]+tr(' П ',' R ')+eng[1]);
  if(!s.fuel)codes.push(tr('НЕТ ТОПЛИВА','NO FUEL'));
  else if(s.leaks.some(Boolean))codes.push(tr('УТЕЧКА ','LEAK ')+Math.ceil(s.fuel)+'%');
  if(s.bus)codes.push(s.bus===2?tr('ПИТАНИЕ · РЕЗЕРВ','BACKUP PWR'):tr('ЭКРАН','MFD OFF'));
  if(s.fin)codes.push(tr('КИЛЬ','FIN'));
  game.scars.forEach((n,i)=>{if(n>=49)codes.push(i?tr('ПР. ЭЛЕРОН','R AIL'):tr('ЛЕВ. ЭЛЕРОН','L AIL'));});
  setText(el('faults'),codes.join(' · '));
  btn.hidden=!game.canDivert;setText(btn,tr('На базу [U]','Return [U]'));
  panel.classList.toggle('critical',s.fuel<20||!game.powerFactor);
}
function refreshReadouts(){
  paintDamage();
  paintEscape();
  paintWarnings();
  paintSupport();
  const lang=interfaceLanguage(),words=WARNING_UI[lang],live=game.mode==='live',mobile=touchMode.matches;
  const flying=live&&!game.escape&&!game.bombBay?.loss;
  paintCobra(flying);
  const sweep=el('wing-sweep');
  sweep.hidden=!flying||!game.equipment?.swingWing;
  if(!sweep.hidden){
    const angle=sweepDegrees(game.wingSweep),blocked=sweepLocked(game);
    const requested=game.sweepMode===45?'45°+':game.sweepMode===68?'68°':tr('АВТО','AUTO');
    const status=blocked?tr('АВТО','AUTO'):requested;
    setText(el('sweep-label'),tr('КРЫЛО ','SWEEP ')+angle+'°');
    setText(el('sweep-status'),(blocked||mobile?'':'T · ')+status);
    if(sweep.dataset.angle!==String(angle)){
      sweep.dataset.angle=String(angle);sweep.style.setProperty('--sweep',((angle-20)*100/48)+'%');
    }
    if(sweep.disabled!==blocked||sweep.dataset.lang!==lang){
      sweep.disabled=blocked;sweep.dataset.lang=lang;
      sweep.title=blocked?tr('Автоматическое управление при взлёте и посадке','Automatic during takeoff and recovery'):
        tr('T или нажатие • Авто / минимум 45° / 68°','T or tap • Auto / minimum 45° / 68°');
    }
  }
  touchControls.hidden=!mobile||!flying;
  powerLever.hidden=!flying;
  const weather=game.weather;
  const recovery=game.recovery;
  paintLanding(live,mobile);
  paintBombBay(live);
  const conditions=weather.intensity>.13?(weather.kind==='rain'&&weather.intensity>.64?'downpour':weather.kind):
    weather.cloudiness>.26?(weather.kind==='sand'?'dust':'cloud'):weather.gust>.38?'gust':null;
  weatherStatus.hidden=!live||!conditions;
  if(!weatherStatus.hidden){
    weatherStatus.dataset.kind=conditions;
    setText(weatherStatus,tr(...weatherCopy[conditions]));
  }
  updateEnginePanel(live,lang);
  const raid=game.raid,lesson=game.lesson,ground=game.ground,awacs=el('awacs-panel'),strike=el('strike-panel');
  awacs.hidden=!live||!raid||Boolean(recovery);
  strike.hidden=!live||!ground||Boolean(recovery);
  if(!strike.hidden){
    setText(el('strike-sector'),flightName(ground.name).toUpperCase());
    setText(el('strike-remaining'),ground.targets.length+' / '+game.mission.stages[game.wave]);
    setText(el('strike-message'),ground.delay>0?tr('Сектор зачищен.','Sector cleared.'):tr(...ground.radio));
    paintWing(ground.wing);
  }
  el('climb-binding').hidden=awacs.hidden;
  const climbKey=keyButtons.get('KeyH');climbKey.disabled=Boolean(raid?.onGround);
  climbKey.setAttribute('aria-pressed',String(Boolean(raid?.director)));
  if(!awacs.hidden){
    fastButton.hidden=!canFastClimb();
    if(!fastButton.hidden){
      fastButton.setAttribute('aria-pressed',String(raid.fast));
      setText(fastButton,(mobile?'':'Z · ')+(raid.fast?tr('Время ×4 · замедлить','Time ×4 · slow down'):tr('Ускорить набор ×4','Fast climb ×4')));
    }
    setText(el('awacs-time'),tr('КАНАЛ','CHANNEL')+' 04 · '+clock(raid.sentAt));
    setText(el('awacs-message'),tr(...(mobile&&raid.touchCopy||[raid.message,raid.messageEn])));
    const fix=localContact(game,raid.bomber)?raid.bomber:raid.fix;
    const dx=fix.x-game.x,dz=fix.z-game.z,distance=Math.hypot(dx,dz);
    const course=Math.round(headingDegrees(Math.atan2(dx,dz)))%360;
    const tracked=localContact(game,raid.bomber),inRange=availableTarget(game,raid.bomber);
    const fixLabel=inRange?tr('В ЗОНЕ ПУСКА','IN RANGE'):tracked?tr('КОНТАКТ','CONTACT'):tr('ОТМЕТКА','FIX');
    const kilometres=decimal(distance*METRES_PER_MAP_UNIT/1000,distance<2000?1:0);
    setText(el('awacs-fix'),raid.onGround?'':fixLabel+' · '+kilometres+tr(' км · ',' km · ')+String(course).padStart(3,'0')+'°');
    el('awacs-fix').classList.toggle('ready',inRange);
    const height=sortieAltitude(game),km=decimal(height/1000);
    const manualLabel=game.levelAltitude===null?tr('РУЧНОЕ УПРАВЛЕНИЕ','MANUAL FLIGHT'):tr('ДЕРЖУ ВЫСОТУ','ALTITUDE HOLD');
    const climbLabel=!game.enginePowered?tr('ПЛАНИРОВАНИЕ','GLIDE'):!raid.director?manualLabel:
      height<6500?tr('ФОРСАЖ · НАБОР','AFTERBURNER CLIMB'):height<13500?tr('РАЗГОН В НАБОРЕ','ACCELERATING CLIMB'):tr('ВЫСОТНЫЙ НАБОР','HIGH-ALTITUDE CLIMB');
    const rotate=mobile?tr('ОТРЫВ · ДЖОЙСТИК ВВЕРХ','LIFTOFF · STICK UP'):tr('СКОРОСТЬ НАБРАНА · W ДЛЯ ОТРЫВА','ROTATE · PRESS W');
    const accelerate=mobile?tr('ВПП · ПОДНИМИ РЫЧАГ ТЯГИ','RUNWAY · RAISE THROTTLE'):tr('ВПП · SHIFT ИЛИ РЫЧАГ','RUNWAY · SHIFT OR THROTTLE');
    const runway=game.speed>=game.airframe.rotate?rotate:accelerate;
    setText(el('intercept-phase'),raid.onGround?runway:raid.qualified?tr('ЭШЕЛОН ЗАНЯТ','AT ALTITUDE')+' · '+tr('ВСЕГО РАКЕТ ','TOTAL MISSILES ')+game.rockets:climbLabel+' · '+km+' / 25 '+tr('КМ','KM'));
  }
  const phaseCount=raid||lesson?4:game.carrier?3:game.mission.stages.length+1;
  const phase=recovery?phaseCount:game.carrier?(game.carrier.state==='contact'?2:1):(raid?.stage??lesson?.stage??game.wave)+1;
  setText(ui.wave,pad(phase));setText(ui.kills,pad(game.kills));
  setText(el('stages'),pad(phaseCount));setText(el('goal'),pad(game.goal));
  el('stage-count').hidden=game.night;
  el('kill-count').hidden=el('kill-divider').hidden=Boolean(lesson||raid||game.night);
  setText(el('kill-label'),ground?tr('ЦЕЛИ','TARGETS'):tr('СБИТО','KILLS'));
  setText(el('stage-name'),tr('ЭТАП','PHASE'));setText(el('mission-name'),lesson?tr('ЛЁТНАЯ ШКОЛА','FLIGHT SCHOOL'):flightName(game.mission.name).toUpperCase());
  const pilot=game.bots[0]?.pilot;
  const exit=el('exit-readout');exit.hidden=Boolean(lesson||recovery)||!live||(!game.night&&!pilot&&!game.exit);
  if(!exit.hidden){
    const remaining=game.exit?Math.ceil(100*game.exit.remaining/game.exit.leg):0;
    setText(exit,game.night?clock(game.time):raid?tr('ДО ГРАНИЦЫ','BORDER IN')+' '+clock(Math.ceil(game.exit.remaining/raid.bomber.speed)):pilot?flightName(pilot.name).toUpperCase():game.exit?tr('ДО РУБЕЖА','TO BOUNDARY')+' '+Math.min(100,remaining)+'%':tr('ЭСКОРТ','ESCORT')+' · '+game.bots.length);
    exit.classList.toggle('near',Boolean(game.exit)&&remaining<25);
  }
  if(game.op){
    setText(el('mission-name'),opsTitle(game.op.kind));
    if(game.op.kind!=='career'){
      el('stage-count').hidden=el('kill-count').hidden=el('kill-divider').hidden=true;
      exit.hidden=!live||!!recovery;setText(exit,opsStatus(game));
    }
  }
  const guide=el('lesson-guide');guide.hidden=!lesson||!live||Boolean(recovery);
  if(!guide.hidden){
    setText(el('lesson-name'),lessonName(lesson.stage));
    const steer=mobile?tr('Управляй джойстиком слева','Steer with the left joystick'):
      game.profile==='classic'?tr('Веди самолёт клавишами WASD','Steer with WASD'):tr('Веди самолёт мышью или WASD','Steer with the mouse or WASD');
    const locked=mobile?tr('Цель захвачена · нажми «Ракета»','Locked · tap Missile'):tr('Кольцо замкнулось · нажми R','Locked · press R');
    const defend=mobile?tr('По сигналу нажми «Ловушки» или «Бочка»','On the warning, tap Flares or Roll'):
      tr('F — ловушки · Q — бочка по сигналу','F for flares · Q to barrel roll on the warning');
    const actions=[steer+tr(' · ворота ',' · gate ')+Math.min(2,lesson.passed+1)+'/2',
      game.missiles.some(m=>m.target)?tr('Ракета в пути','Missile in flight'):game.lock>=LOCK_SECONDS?locked:
        game.lockId!==null?tr('Удерживай мишень в кольце ','Keep the target in the ring for ')+LOCK_SECONDS+tr(' с',' s'):tr('Наведи ракетное кольцо на мишень','Put the target inside the missile ring'),
      game.threats.some(t=>!t.free)?defend:tr('Приготовься к сигналу тревоги','Get ready for the missile warning')];
    setText(el('lesson-action'),actions[lesson.stage]);
  }
  setText(el('g-load'),decimal(game.gLoad));setText(el('aoa'),'α '+Math.round(game.indicatedAoa)+'°');
  const telemetry=el('flight-load');telemetry.classList.toggle('caution',game.highG);telemetry.classList.toggle('over',Math.abs(game.gLoad)>WING_LIMIT||Boolean(game.wingLoss));
  telemetry.style.setProperty('--strain',Math.round(game.wingStress*100)+'%');
  const rockets=game.night?'∞':pad(game.rockets),rounds=game.night?'∞':game.reload>0?'···':pad(game.rounds);
  setText(ui.hull,game.hull);setText(ui.missiles,rockets);setText(ui.flares,pad(game.flares));
  setText(ui.ammo,rounds);
  ui.healthbar.style.setProperty('--hp',game.hull+'%');
  ui.hull.style.color=game.hull<35?'#ffac87':'';
  const tracking=game.lockId!==null;
  const fireHint=mobile?tr('Цель захвачена. Нажми «Ракета».','Target locked. Tap Missile.'):
    tr('Цель захвачена. ПКМ или R для пуска.','Target locked. Right click or press R to fire.');
  const gunHint=mobile?tr('Ракеты закончились. Удерживай кнопку «Пушка» для очереди.','Missiles depleted. Hold Gun for a burst.'):
    tr('Ракеты закончились. E — пушка.','Missiles depleted. Press E to fire the gun.');
  const freeHint=mobile?tr('Нажми «Ракета» для пуска без захвата.','Tap Missile to launch without lock.'):
    tr('Свободный пуск · R. Пушка · E.','R fires without lock. E fires the gun.');
  const radar=game.radarMark;
  const radarHint=mobile?tr('AIM-120 · Цель захвачена. Нажми «Ракета».','AIM-120 · Target locked. Tap Missile.'):
    tr('AIM-120 · Радарный захват. ПКМ или R.','AIM-120 · Radar lock. Right click or press R.');
  const lockMessage=radar?radar.taps===3?radarHint:tr('Отметка радара ','Radar mark ')+radar.taps+'/3':
    game.night?freeHint:!game.rockets?gunHint:game.lock>=game.lockSeconds?fireHint:
    tracking?tr('Идёт захват цели.','Acquiring target.'):ground?tr('Наземные цели · ','Ground targets · ')+flightName(game.missileName):
      game.equipment?(game.bots.some(b=>localContact(game,b))?tr('Поиск · ','Searching · '):tr('Нет контакта · ','No contact · '))+flightName(game.missileName):tr('Поиск цели.','Searching for target.');
  setText(ui['lock-status'],game.mode==='live'?lockMessage:'');
  setText(ui.speed,Math.round(game.speed));
  combatHud.hidden=!live;
  storeButton.hidden=!flying||!!recovery||!!game.lesson||!game.station;
  if(!storeButton.hidden){
    const type=game.station.type,total=game.rack.filter(s=>s.type===type).length;
    const swap=game.rack.length>total;
    storeButton.disabled=!swap;
    const role=tr(...game.shotCard.role);
    setText(storeButton.querySelector('b'),flightName(type.name)+(!game.night?' ×'+total:''));
    setText(storeButton.querySelector('span'),role);
    storeButton.title=role+(swap?tr(' · M — сменить тип',' · M to switch'):'');
    storeButton.setAttribute('aria-label',flightName(type.name)+' · '+storeButton.title);
    const delay=game.nextShotAt-game.time;
    storeButton.dataset.wait=String(Number(delay>0));
    if(delay>0)storeButton.style.setProperty('--fill',Math.max(0,100-100*delay/Math.max(.1,game.nextShotAt-game.lastLaunch.launchedAt))+'%');
  }
  if(live){
    paintThrottle();
    const trend=Math.abs(game.accel)<4?'':game.accel>0?' ↗':' ↘';
    setText(combatFields.speed,knots(game.speed)+trend+(game.mach>=.92?' · M'+decimal(game.mach,2):''));
    setText(combatFields.load,decimal(game.gLoad)+' g');
    setText(combatFields.hull,game.hull+'%');
    combatFields.load.classList.toggle('hot',game.highG);
    combatFields.hull.classList.toggle('hot',game.hull<45);
    setText(combatFields.rockets,rockets);
    setText(combatFields.rounds,rounds);
    setText(combatFields.flares,pad(game.flares));
    combatFields.rockets.classList.toggle('hot',!game.rockets);
    combatFields.flares.classList.toggle('hot',!game.flares);
    if(mobile){
      setText(touchFields.rockets,rockets);setText(touchFields.rounds,rounds);setText(touchFields.flares,pad(game.flares));
      touchButtons.get('KeyR').classList.toggle('armed',!game.rear&&!game.wingLoss&&(game.night||game.rockets>0&&game.lock>=game.lockSeconds));
      const climb=touchButtons.get('KeyH');climb.hidden=!raid||Boolean(recovery);climb.disabled=Boolean(raid?.onGround||game.wingLoss);
      climb.setAttribute('aria-pressed',String(Boolean(raid?.director)));
      const support=touchButtons.get('KeyB');support.hidden=supportBinding.hidden;support.disabled=supportButton.disabled;
    }
  }
  ui.powerbar.style.setProperty('--power',(Math.max(0,Math.min(1,(game.speed-116)/704))*100).toFixed(1)+'%');
  ui.powerbar.classList.toggle('boost',game.boost && game.mode==='live');
  ui['rear-label'].hidden=!game.rear || game.mode!=='live';
  ui.viewport.classList.toggle('rear-view',game.rear);
  const altitude=el('radar-alt');altitude.hidden=!live;
  if(live){
    const metres=game.rollingOut?0:Math.round(raid?sortieAltitude(game):Math.max(0,game.night?game.alt:game.clearance)*METRES_PER_UNIT);
    const deck=game.carrier&&(game.onCarrier||game.rollingOut);
    const title=deck?tr('Высота над палубой','Height above deck'):raid?tr('Высота над аэродромом','Height above airfield'):
      game.night?tr('Высота над уровнем моря','Height above sea level'):words.altTitle;
    const caption=deck?tr('НАД ПАЛУБОЙ','ABOVE DECK'):raid?tr('НАД БАЗОЙ','ABOVE BASE'):
      game.night||game.carrier?tr('НАД МОРЕМ','ABOVE SEA'):words.altLabel;
    altitude.lang=lang;altitude.setAttribute('aria-label',title);altitude.title=title;
    setText(el('alt-caption'),caption);setText(el('alt-value'),metres);setText(el('alt-unit'),words.metres);
    const climb=game.rollingOut?0:Math.round(raid?sortieClimbRate(game)+(raid.onGround?0:weather.windY*METRES_PER_MAP_UNIT):
      (game.speed/9*Math.sin(game.pathPitch)+weather.windY)*METRES_PER_UNIT),rate=el('climb-rate');
    setText(rate,(climb>0?'↑':climb<0?'↓':'→')+' '+Math.abs(climb)+' '+words.rateUnit);
    rate.title=words.rateTitle;
    altitude.style.setProperty('--tape-shift',(metres*.6%12).toFixed(1)+'px');
    altitude.style.setProperty('--floor-offset',Math.min(60,metres*.6).toFixed(1)+'px');
    altitude.classList.toggle('caution',game.lowAltitude);altitude.classList.toggle('danger',game.groundWarning);
  }
  ui.viewport.classList.toggle('terrain-danger',live&&game.groundWarning);
  const turn=game.rollCue,turnLabel=rollWarnings.get(turn);
  const terrainTurn=Boolean(game.terrainTurn&&turnLabel);
  const groundAlert=ui['ground-alert'];groundAlert.hidden=!live||(!game.groundWarning&&!terrainTurn);
  if(!groundAlert.hidden){
    groundAlert.lang=lang;groundAlert.classList.toggle('directional',!game.groundWarning);
    setText(el('ground-message'),game.groundWarning?words.terrain:(mobile?'':turn<0?'A · ':'D · ')+turnLabel[lang].label);
  }
  const shell=ground?.shots.find(t=>t.kind==='shell'&&!t.target&&t.ttl>.06);
  const guided=game.threats.find(t=>!t.free),threat=guided??shell;
  if(threat){
    const bearing=Math.atan2(threat.x-game.x,threat.z-game.z);
    ui.threat.lang=lang;
    const mixed=Boolean(guided&&shell);
    const name=mixed?(lang==='ru'?'РАКЕТА И СНАРЯД':'MISSILE AND SHELL'):
      threat===shell?(lang==='ru'?'СНАРЯД ТАНКА':'TANK SHELL'):threat.kind==='sam'?(lang==='ru'?'РАКЕТА С ЗЕМЛИ':'GROUND MISSILE'):
      Math.cos(bearing-game.yaw)<0?words.back:words.front;
    setText(ui['threat-bearing'],name);
    const canRoll=!game.roll;
    const canCobra=game.canCobra&&cobraCanDivert(guided)&&!terrainTurn&&!game.groundWarning;
    const roll=mobile?tr('Бочка сейчас','Roll now'):words.roll;
    const maneuver=canCobra?(mobile?tr('Кобра сейчас','Cobra now'):tr('K — «Кобра»','K — Cobra')):
      turnLabel?(mobile?turnLabel[lang].label:turnLabel[lang].action):
      threat.ttl>2.25?words.ready:canRoll?roll:words.turn;
    ui.threat.classList.toggle('close',threat.ttl<=2.25);
    const evadeShell=mobile?words.turn:tr('A/D — манёвр','A/D — break turn');
    const flares=mobile?tr('Ловушки','Flares'):words.flares;
    setText(ui['threat-action'],mixed&&game.flares?flares+' · '+evadeShell:
      shell?evadeShell:game.flares?flares+' · '+maneuver:maneuver);
  }
  ui.threat.hidden=!threat || game.mode!=='live';
  if(threat)setText(ui['threat-time'],decimal(Math.max(0,threat.ttl))+' '+words.seconds);
}
const menus={
  ready:{action:['Начать вылет','Start sortie'],status:['Готов к вылету','Ready for flight']},
  paused:{tag:['ВЫЛЕТ ПРИОСТАНОВЛЕН','SORTIE PAUSED'],title:['Пауза','Paused'],action:['Продолжить','Resume'],status:['Пауза','Paused']},
  won:{tag:['ОПЕРАЦИЯ ЗАВЕРШЕНА','MISSION COMPLETE'],title:['Небо чисто','Skies clear'],action:['Новый вылет','Fly again'],status:['Победа','Victory']},
  rescued:{tag:['КАТАПУЛЬТИРОВАНИЕ','EJECTION'],title:['Пилот спасён','Pilot rescued'],action:['Новый вылет','Fly again'],status:['Пилот спасён','Pilot rescued']},
  lost:{tag:['ВЫЛЕТ ЗАВЕРШЁН','SORTIE ENDED'],title:['Самолёт потерян','Aircraft lost'],action:['Попробовать ещё','Try again'],status:['Вылет завершён','Sortie ended']}
};
const lossCopy={
  terrain:['Столкновение со склоном.','Hit a mountainside.'],
  water:['Столкновение с водой.','Hit the water.'],
  deck:['Столкновение с палубой вне посадочной линии.','Hit the deck outside the landing lane.'],
  gear:['Касание с убранным шасси.','Touched down with the gear up.'],
  alignment:['При касании самолёт был с креном или поперёк курса.','Touchdown was banked or misaligned.'],
  hardLanding:['Слишком резкое снижение или потеря скорости перед касанием.','Excessive sink or too little airspeed at touchdown.'],
  overrun:['Самолёт выкатился за пределы посадочной полосы.','The aircraft ran off the landing surface.'],
  missile:['Попадание ракеты.','Hit by a missile.'],
  fire:['Пожар двигателя вывел самолёт из строя.','An engine fire disabled the aircraft.'],
  runway:['Самолёт выкатился за пределы полосы.','The aircraft ran off the runway.'],
  shell:['Попадание танкового снаряда.','Hit by a tank shell.'],
  tracers:['Наземный огонь вывел самолёт из строя.','Ground fire disabled the aircraft.'],
  airGun:['Самолёт сбит пушечным огнём противника.','Enemy cannon fire disabled the aircraft.'],
  bombBlast:['Самолёт разрушен ударной волной.','The blast wave destroyed the aircraft.'],
  nuclearBlast:['Ударная волна ядерного взрыва уничтожила самолёт.','The nuclear blast wave destroyed the aircraft.'],
  radiation:['Пилот погиб от облучения.','The pilot succumbed to radiation exposure.']
};
const lossTips={
  terrain:['При сближении со склоном подними нос клавишей W.','Press W to pull up when approaching the slope.'],
  water:['Подними нос клавишей W.','Press W to pull up.'],
  missile:['Следи за отсчётом. F выпускает ловушки.','Watch the countdown. Press F to deploy flares.'],
  fire:['Отключи тягу клавишей O, затем нажми P для тушения.','Press O to cut throttle, then P to extinguish the fire.'],
  runway:['Удерживай Shift и нажми W, когда АВАКС разрешит отрыв.','Hold Shift and press W when AWACS calls for rotation.'],
  wing:['При опасной перегрузке отпусти W, чтобы разгрузить крыло.','Release W to unload the wing when the G-load becomes critical.']
};
const touchLossTips={
  terrain:['При сближении со склоном потяни джойстик вверх.','Push the stick up when approaching a slope.'],
  water:['Потяни джойстик вверх.','Push the stick up.'],
  missile:['Следи за отсчётом. Нажми «Ловушки» при сближении ракеты.','Watch the countdown. Tap Flares as the missile closes in.'],
  fire:['Нажми «Выключить тягу», затем «Потушить пожар».','Tap Cut thrust, then Extinguish fire.'],
  runway:['Подними рычаг тяги и потяни джойстик вверх, когда АВАКС разрешит отрыв.','Raise the throttle and push the stick up when AWACS calls for rotation.'],
  wing:['Верни джойстик к центру, чтобы разгрузить крыло.','Center the stick to unload the wing.']
};
function lossDetails(){
  const cause=game.deathCause,w=game.wingLoss;
  const tips=touchMode.matches?touchLossTips:lossTips;
  if(cause==='escape')return game.raid
    ?tr('Бомбардировщик пересёк границу. Ищи голубую метку АВАКС для дальнего контакта.','The bomber crossed the border. Look for the blue AWACS marker to find it at long range.')
    :tr('Ведущий пересёк рубеж выхода. Ищи его по золотой метке.','The lead aircraft reached the boundary. Look for its gold marker.');
  if(cause==='wing'&&w){
    const side=w.side<0?tr('левое','left'):tr('правое','right');
    return tr('При '+decimal(w.load)+' g оторвалось '+side+' крыло.','The '+side+' wing broke at '+decimal(w.load)+' g.')+' '+tr(...tips.wing);
  }
  if(['missile','airGun','tracers','fire','shell'].includes(cause)){
    const hint=touchMode.matches?tr('Чтобы спасти пилота, нажми кнопку с парашютом до разрушения самолёта.','Tap the parachute before the aircraft breaks up.'):
      tr('Чтобы спасти пилота, нажми Y до разрушения самолёта.','Press Y before the aircraft breaks up to save the pilot.');
    return [lossCopy[cause]&&tr(...lossCopy[cause]),hint].filter(Boolean).join(' ');
  }
  const details=lossCopy[cause],tip=tips[cause];
  return [details&&tr(...details),tip&&tr(...tip)].filter(Boolean).join(' ');
}
function landingDebrief(){
  const r=game.recovery,touch=r?.touchdown;
  if(!touch)return '';
  const label=r.grade==='emergency'?(touch.gearUp?tr('Посадка на фюзеляж.','Belly landing.'):
    tr('Самолёт остановился со сложившимся шасси.','The aircraft stopped with its gear collapsed.')):
    r.grade==='hard'?tr('Жёсткая посадка.','Hard landing.'):
      r.grade==='smooth'?tr('Мягкая посадка.','Smooth landing.'):tr('Посадка выполнена.','Landing complete.');
  return label+(touch.damage?tr(' Урон при посадке −',' Landing damage −')+touch.damage+'%.':'');
}
const sortieLocations={
  intercept:['ЯНТАРНЫЙ ПРОЛИВ','AMBER STRAIT'],
  dogfight:['ВЫСОТЫ ПРОЛИВА','ABOVE THE STRAIT'],
  patrol:['ОТКРЫТОЕ МОРЕ','OPEN WATERS'],
  desert:['СУХОЙ РУБЕЖ','DRY FRONTIER'],
  night:['НОЧНОЙ ПРОЛИВ','STRAIT AFTER DARK']
};
function paintForecast(){
  weatherForecast.hidden=game.mode==='live'||game.mode==='paused'||Boolean(game.lesson)||loadError||
    game.night&&game.reconSettings.weather!=='forecast';
  if(weatherForecast.hidden)return;
  const {front}=game.weather.forecast(game.missionId);
  weatherForecast.dataset.kind=front?.kind??'clear';
  if(!front){
    setText(forecastCopy,tr('Без осадков · редкие порывы ветра','Dry · occasional gusts'));
    return;
  }
  const highStart=game.missionId==='intercept'&&game.interceptStart!=='runway';
  const window=clock(Math.floor(front.arrival/10)*10)+'–'+clock(Math.ceil((front.arrival+3)/10)*10);
  const label=highStart
    ? (front.kind==='storm'?tr('Гроза ниже эшелона','Thunderstorm below flight level'):tr('Ливень ниже эшелона','Rain below flight level'))
    :tr(...forecastConditions[front.kind]);
  setText(forecastCopy,label+tr(' · через ',' · in ')+window);
}
function menuCopy(){
  const mode=game.mode,m=menus[mode],title=ui['mission-title'],mission=game.mission;
  setText(ui['launch-text'],tr(...m.action));
  if(mode==='ready'){
    setText(ui.kicker,tr(...sortieLocations[game.night&&!game.nightLighting?'intercept':game.missionId]));
    setText(title,flightName(game.mission.name).toUpperCase());
    setText(el('sortie-number'),pad(sortieInputs.findIndex(input=>input.value===game.missionId)+1)+' / '+pad(sortieInputs.length));
    const plane=selectedPlane();
    setText(el('home-model'),flightName(plane.name));setText(el('home-call'),plane.call);
    if(radio.previewState&&!el('preferences').open){radio.stopPreview();radio.setCamera(external);}
    const air=game.missionId==='intercept'&&game.interceptStart==='air';
    if(game.missionId==='intercept'&&game.interceptStart==='merge'){
      setText(ui.brief,tr('Старт на 25 км. До границы 95 секунд. Перехвати бомбардировщик под охраной двух Су-30СМ и вернись на аэродром.',
        'Start at 25 km with 95 seconds to the border. Intercept the bomber and its two Su-30SM escorts, then return to the airfield.'));return;
    }
    if(game.rival){
      const pilot=RIVALS[game.rival],rival=flightName(pilot.name);
      setText(ui.brief,tr('1 × 1 против '+rival+'. '+pilot.brief+'. После победы вернись на аэродром.',
        '1 × 1 against the '+rival+'. '+pilot.briefEn+'. Win and return to base.'));return;
    }
    const heavy=game.night&&game.nightAircraft==='bomber';
    const standard=game.night&&!game.nightLighting?tr('Свободный полёт над Янтарным проливом. Выбери самолёт и условия старта.',
      'Fly over the Amber Strait. Choose your aircraft and starting conditions.'):tr(mission.briefing,mission.briefingEn);
    setText(ui.brief,heavy?tr('Бомбы по 500 кг и ядерные заряды без лимита. В радиусе 5 км ударная волна уничтожает объекты и самолёт ниже 3 км.',
      'Unlimited 500 kg bombs and nuclear charges. Inside the 5 km blast zone, the shock wave destroys objects and aircraft below 3 km.'):air?
      tr('Старт на 21 км. Набери 25 км, перехвати бомбардировщик до границы и сядь на передовом аэродроме.',
      'Start at 21 km. Climb to 25 km, intercept the bomber before the border, then land at a forward airfield.'):standard);
    return;
  }
  if(game.op){
    const o=game.op;
    setText(ui.kicker,opsTitle(o.kind));
    setText(title,mode==='won'&&game.recovery?.emergency?tr('На базе','Back at base'):tr(...m.title));
    let report=opsStatus(game);
    if(o.kind==='career')report+=' · '+tr('Сбито ','Kills ')+game.kills+(o.saved?' · +'+o.gain+' XP '+o.reward:'');
    if(o.pb)report+=tr(' · Новый рекорд!',' · Personal best!');
    if(o.kind==='endless')report+=tr(' · Рекорд ',' · Best ')+book.wave;
    if(game.recovery&&mode==='won')report+=' · '+landingDebrief();
    if(mode==='lost'&&game.recovery)setText(ui['launch-text'],tr('Повторить заход','Retry approach'));
    setText(ui.brief,report);return;
  }
  if(game.lesson&&mode==='won'){
    setText(ui.kicker,tr('ЛЁТНАЯ ШКОЛА','FLIGHT SCHOOL'));setText(title,tr('Допуск к вылету','Cleared to fly'));
    setText(ui.brief,tr('Ворота пройдены, цель сбита, уход от ракеты и посадка выполнены.','Gates cleared, target down, missile evaded, and landing complete.')+
      tr(' Время ',' Time ')+clock(game.time)+'. '+landingDebrief());
    setText(ui['launch-text'],tr('В бой','Fly mission')+' · '+flightName(mission.name));
    return;
  }
  setText(ui.kicker,tr(...m.tag));setText(title,tr(...m.title));
  const tally=game.night?flightName(selectedPlane().name):game.raid?flightName(game.airframe.name):
    (game.ground?tr('Наземные цели','Ground targets'):tr('Сбито','Kills'))+' '+game.kills+'/'+game.goal;
  const stats=tally+tr(' · Время ',' · Time ')+clock(game.time);
  if(mode==='paused'){
    const stage=game.recovery?tr('Возвращение на базу','Return to base'):game.night?tr('Свободный полёт','Free flight'):game.lesson?tr('Лётная школа','Flight School')+' · '+lessonName(game.lesson.stage):
      flightName(mission.stageName)+' '+(game.wave+1)+'/'+mission.stages.length;
    setText(ui.brief,stage+' · '+stats);
    return;
  }
  let detail='';
  if(mode==='rescued'){
    detail=tr('Парашют раскрылся. Вылет завершён без поражения.','Your parachute opened. Sortie ended without a defeat.');
  }else if(mode==='lost'){
    if(game.deathCause==='escape')setText(title,tr('Перехват сорван','Intercept failed'));
    if(game.deathCause==='radiation')setText(title,tr('Пилот погиб','Pilot lost'));
    if(game.deathCause==='nuclearBlast')setText(title,tr('Бомбардировщик уничтожен','Bomber destroyed'));
    detail=lossDetails();
    if(game.recovery){
      setText(title,tr('Посадка сорвалась','Landing failed'));
      setText(ui['launch-text'],tr('Повторить заход','Retry approach'));
    }
  }else if(game.recovery?.emergency){
    setText(title,tr('Аварийная посадка','Emergency landing'));
    detail=tr('Пилот спасён. Задание прервано.','Pilot safe. Mission aborted.');
  }else if(game.raid){
    setText(title,tr('Перехват выполнен','Intercept complete'));
    detail=tr('Бомбардировщик сбит до границы. Самолёт на базе.','Bomber down before the border. Aircraft back at base.');
  }else if(game.ground){
    setText(title,tr('Секторы зачищены','Sectors cleared'));
    const wing=game.ground.wing;
    detail=tr('Ведомые вернулись','Wingmen returned')+' '+wing.filter(w=>w.hp>0).length+'/'+wing.length+'.';
  }else if(game.carrier){
    setText(title,tr('На палубе','Back on deck'));
    detail=tr('Три цели сбиты. Посадка на авианосец завершена.','Three contacts down. Carrier landing complete.');
  }
  if(mode==='won'&&game.recovery){
    detail=[detail,landingDebrief()].filter(Boolean).join(' ');
  }
  const peak=tr('Пик ','Peak ')+decimal(game.peakG)+' g';
  const missiles=game.night?tr(' · Пусков ',' · Launches ')+game.launches:game.launches?tr(' · Ракет в цель ',' · Missile hits ')+game.missileHits+'/'+game.launches:'';
  const gun=!game.night&&game.roundsFired?tr(' · Точность пушки ',' · Gun accuracy ')+Math.round(100*game.gunHits/game.roundsFired)+'%':'';
  setText(ui.brief,[detail,stats+' · '+peak+missiles+gun+'.'].filter(Boolean).join(' '));
}
function screen(){
  const live=game.mode==='live';
  ui.shell.dataset.sortie=game.missionId;
  ui.shell.classList.toggle('at-home',game.mode==='ready');
  ui.shell.dataset.sortie=game.lesson?'school':game.missionId;
  ui.shell.classList.toggle('night-flight',game.nightLighting&&game.mode!=='ready');
  ui.shell.classList.toggle('in-flight',live);
  ui.viewport.classList.toggle('playing',live);
  ui.viewport.classList.toggle('preflight',game.mode==='ready');
  ui.viewport.classList.toggle('missile-loss',game.mode==='lost'&&game.deathCause==='missile');
  const choosing=game.mode==='ready'||game.mode==='paused';
  profileOptions.hidden=el('profile-help').hidden=tuningDetails.hidden=!choosing;
  if(choosing)paintControlTuning();
  el('school').hidden=game.mode!=='ready';el('school').disabled=!display;
  setText(ui.restart,game.lesson?tr('Повторить этап','Retry phase'):tr('Начать заново','Restart'));
  sortieOptions.hidden=game.mode!=='ready';el('briefing').hidden=live||game.mode==='ready';
  for(const input of sortieInputs)input.checked=input.value===game.missionId;
  duelStyle.hidden=game.mode!=='ready'||game.missionId!=='dogfight';
  compactDuel.hidden=duelStyle.hidden;
  if(!duelStyle.hidden){
    if(compactDuel.lang!==interfaceLanguage()){
      compactDuel.lang=interfaceLanguage();
      compactDuel.replaceChildren(...rivalInputs.map(input=>new Option(
        (input.value==='series'?'':tr('Против ','Vs. '))+input.nextElementSibling.textContent,input.value)));
    }
    compactDuel.value=game.rival??'series';
    for(const input of rivalInputs)input.checked=input.value===compactDuel.value;
  }
  interceptStarts.hidden=game.mode!=='ready'||game.missionId!=='intercept';
  for(const input of interceptStarts.querySelectorAll('input'))input.checked=input.value===game.interceptStart;
  for(const {mode,box,field} of aircraftChoices){
    box.hidden=game.mode!=='ready'||game.missionId!==mode;
    for(const input of box.querySelectorAll('input'))input.checked=input.value===game[field];
  }
  reconOptions.hidden=game.mode!=='ready'||!game.night;
  if(!reconOptions.hidden){
    reconAircraft.value=game.nightAircraft;drawAircraftCard(reconPreview,game.nightAircraft);paintNightTrack();paintReconSettings();
  }
  const plane=selectedPlane();setText(el('plane-name'),flightName(plane?.name??'F/A-18E'));setText(el('plane-call'),plane?.call??'SUPER HORNET');
  cameraState();
  el('open-photo').hidden=game.mode!=='paused'||Boolean(game.escape)||Boolean(game.bombBay?.loss);
  ui.menu.hidden=live;ui.pause.hidden=!live;ui.restart.hidden=game.mode!=='paused';
  ui.lamp.classList.toggle('live',live || game.mode==='won');
  const status=live?(game.escape?tr('Эвакуация','Bailout'):game.bombBay?.loss?tr('Ударная волна','Shock wave'):game.recovery?tr('Возврат на базу','Return to base'):game.lesson?tr('Учебный вылет','Training flight'):tr('В полёте','In flight')):
    game.lesson&&game.mode==='won'?tr('Школа пройдена','Training complete'):tr(...menus[game.mode].status);
  setText(ui.status,status.toUpperCase());
  if(!live){
    menuCopy();
    if(loadError){
      setText(ui['launch-text'],tr('Повторить загрузку','Retry loading'));
      setText(ui.brief,tr('Не удалось загрузить сцену. Попробуй ещё раз.','The scene did not load. Try again.'));
    }else if(!display)setText(ui['launch-text'],tr('Загрузка…','Loading…'));
  }
  paintForecast();refreshReadouts();
  if(game.mode==='ready'&&!needsLandscape()){hangarScene.resize();paintHangar(performance.now());prepareSceneInMenu();}
}
function onEvent(type,data) {
  if(['lost','won','rescued'].includes(type))record(game);
  if(['start','briefing','lessonRetry'].includes(type))resetSupport();
  if(type==='start'||type==='lessonRetry'||type==='approachRetry')initializeThrottle();
  if(['won','lost','rescued','eject','returnToBase'].includes(type)){supportRun=null;game.supportJet=null;}
  if(type==='kill'&&!game.lesson&&data?.weapon!=='support')supportCash+=25;
  if(type==='start')radio.setMusicTrack(game.night?'night':game.ground?'strike':'flight');
  display?.event(type,data,game);
  if(type!=='sonicBoom'||data.self||data.audible)radio.event(type==='gun'&&game.strikeFrame?game.modelId+'Gun':type,data,game);
  if(['briefing','start','pause','resume','won','lost','rescued','eject','lessonRetry','returnToBase','approachRetry'].includes(type)){
    clearLampTest();clearKeys();clearNotice();screen();physicsCredit=0;lastFrame=performance.now();
    if(type==='start'&&game.op)info([opsTitle(game.op.kind),opsTitle(game.op.kind)],1.5);
    if(type==='start'&&!game.lesson&&!game.op){
      const pilot=game.bots[0]?.pilot;
      if(game.canToggleLimiter)info(touchMode.matches?['Для «Кобры» сначала выключи ограничитель','Switch the limiter off to unlock Cobra']:
        ['J — ограничитель угла атаки · K — «Кобра»','J toggles the AoA limiter · K performs Cobra'],3.4);
      else if(game.bombBay)info(touchMode.matches?['Кнопки сброса в бомбовом отсеке слева','Bomb release controls are in the left panel']:
        ['B — бомба 500 кг · N — ядерный заряд','B for 500 kg bomb · N for nuclear charge'],3.4);
      else if(game.night)info(touchMode.matches?['Свободный полёт · оружие справа','Free flight · weapons on the right']:
        ['Свободный полёт · R — ракета · E — пушка','Free flight · R for missile · E for gun'],3.2);
      else if(!touchMode.matches&&game.canTapRadar&&!game.raid)info(['AIM-120 · Ctrl + три клика ЛКМ по цели',
        'AIM-120 · Ctrl + three left clicks to lock'],3.4);
      else if(!game.raid&&!game.ground&&!game.carrier)info(pilot?[pilot.name+' · '+pilot.brief,flightNameEnglish(pilot.name)+' · '+pilot.briefEn]
        :['Подведи кольцо к цели · '+LOCK_SECONDS+' с до пуска','Keep the target in the ring for '+LOCK_SECONDS+' s to lock'],3.2);
    }
    if(type==='lessonRetry')info(['Этап начат заново','Phase restarted'],1.5);
    if(type==='pause'||type==='won'||type==='lost'||type==='rescued')ui.launch.focus({preventScroll:true});
  }
  if(type==='resume'&&game.escape)radio.flight(false);
  if(type==='awacs'&&radio.enabled){radio.tone(740,.055,.022,0,'triangle');radio.tone(988,.075,.016,.075,'triangle');}
  if(type==='info')info(data);
  if(type==='terrainScrape')info(['Касание склона · корпус '+Math.round(data)+'%',
    'Terrain scrape · hull '+Math.round(data)+'%'],1.8);
  if(type==='bombRelease')info(data==='nuclear'?['Ядерный заряд сброшен','Nuclear charge released']:['Бомба 500 кг сброшена','500 kg bomb released'],1.6);
  if(type==='nuclearLoss'){
    clearKeys();screen();
    info(['УДАРНАЯ ВОЛНА','SHOCK WAVE'],2.8);
  }
  if(type==='radiationWarning')info(data===2?['Критическое облучение','Critical radiation exposure']:
    ['Обнаружена радиация','Radiation detected'],2.4);
  if(type==='patrolContact')info(['Контакты впереди · Су-30СМ и два Су-27','Contacts ahead · Su-30SM and two Su-27s'],3);
  if(type==='returnToBase')info(game.recovery?.emergency?['Аварийное возвращение · L — помощь при посадке','Emergency return · L for approach assist']:game.carrier?['Задача выполнена. Возвращайся на авианосец.','Objective complete. Return to the carrier.']:
    ['Задача выполнена. Возвращайся на аэродром.','Objective complete. Return to the airfield.'],3);
  if(type==='goAround')info(data==='late'?['Касание слишком далеко. Второй круг.','Touchdown too far down. Go around.']:
    data==='wide'?['Самолёт прошёл сбоку от тросов. Второй круг.','Missed the wires to the side. Go around.']:
    ['Скорость высокая. Второй круг.','Touchdown too fast. Go around.'],3);
  if((type==='touchdown'||type==='wire')&&data?.damage){
    info(data.collapsed?(data.gearUp?['ПОСАДКА НА ФЮЗЕЛЯЖ','BELLY LANDING']:['ШАССИ СЛОЖИЛОСЬ','GEAR COLLAPSED']):
      ['ЖЁСТКОЕ КАСАНИЕ','HARD TOUCHDOWN'],2.6);
  }
  if(type==='gatePass')radio.event('gate');
  if(type==='gate')info(['Первые ворота пройдены','First gate cleared'],1.4);
  if(type==='lessonStep')clearNotice();
  if(type==='wave'){
    const pilot=game.bots[0]?.pilot;
    const stage=' '+(game.wave+1)+'/'+game.mission.stages.length+' · ';
    info(pilot?[pilot.name+' · '+pilot.brief,flightNameEnglish(pilot.name)+' · '+pilot.briefEn]:
      [game.mission.stageName+stage+'Боезапас пополнен',flightNameEnglish(game.mission.stageName)+stage+'Ammunition replenished'],2.6);
  }
  if(type==='wingBreak'){
    const side=data.side<0?'leftWing':'rightWing';
    info([WARNING_UI.ru[side]+' · '+data.load.toFixed(1).replace('.',',')+' g',WARNING_UI.en[side]+' · '+data.load.toFixed(1)+' g'],2.0);
  }
  if(type==='kill')info(data?.weapon==='wing'?['Ведомый уничтожил цель','Wingman destroyed a target']:
    data?.ground?['Наземная цель уничтожена','Ground target destroyed']:['Цель сбита','Target down'],1.05);
  if(type==='wingmateLost')info([data.name+' сбит',data.callsign+' is down'],2.8);
  if(type==='groundShell'&&radio.enabled){radio.tone(483,.15,.046,0,'triangle');radio.tone(344,.13,.039,.17,'triangle');}
  if(type==='flares')info(data?['Ракета ушла за ловушкой','Flares diverted the missile']:['Ловушки выпущены','Flares deployed'],1.5);
  if(type==='damage'){
    const hit=' −'+data.amount+'% · '+game.hull+'%';
    info([WARNING_UI.ru.damage+hit,WARNING_UI.en.damage+hit],1.7);
  }
  if(type==='engineReady'||type==='fireOut')info([WARNING_UI.ru[type],WARNING_UI.en[type]],1.6);
  if(type==='radarTap')info(['AIM-120 · отметка '+data+'/3','AIM-120 · Mark '+data+'/3'],1.05);
  if(type==='radarLock')info(['AIM-120 · Захват · ПКМ или R для пуска',
    'AIM-120 · Radar lock · Right click or press R'],2.4);
  if(type==='missile'){
    const name=game.lastLaunch?.station?.type.name??game.missileName;
    info(game.lastLaunch?.radarTrack?['AIM-120 · Радар ведёт цель','AIM-120 · Radar tracking target']:
      ['Пуск · '+name,'Launch · '+flightNameEnglish(name)],game.lastLaunch?.radarTrack?1.6:.70);
  }
  if(type==='roll')info(data<0?['Левая бочка','Left barrel roll']:['Правая бочка','Right barrel roll'],.82);
  if(type==='limiter')info(data?['Ограничитель выключен · нос тянет вверх','Limiter off · nose tends to rise']:
    ['Ограничитель включён','AoA limiter on'],1.8);
  if(type==='cobra')info(['Кобра Пугачёва','Pugachev’s Cobra'],1.4);
  if(type==='sonicBoom'&&data.self)info(['Сверхзвук · M'+game.mach.toFixed(2).replace('.',','),
    'Supersonic · M'+game.mach.toFixed(2)],1.3);
  if(type==='cobraEvade')info(['Цель ушла от AIM-120 «Коброй»','Target evaded the AIM-120 with Cobra'],2.1);
  if(type==='dodged')info(data==='cobra'?['«Кобра» · ракета потеряла цель','Cobra · missile lost track']:
    ['Ракета прошла мимо','Missile evaded'],data==='cobra'?1.65:1.4);
  if(type==='cobraOvershoot')info(['Противник проскочил вперёд','Pursuer overshot'],1.8);
  if(type==='terrainMiss')info(['Ракета разбилась о рельеф','Missile hit the terrain'],1.35);
  if(type==='miss')info(['Промах · цель ушла','Missed · target evaded'],1.15);
  if(type==='botFlare')info(['Противник сбросил ловушки','Enemy dropped flares'],1.25);
  if(type==='warning')clearNotice();
  if(!['breakup','gun','airGun','hit','boost','brake','trackBeat','denied','radiationTick'].includes(type))refreshReadouts();
}
function startOrResume(){
  if(el('preferences').open||el('ops').open||hangar.open||needsLandscape())return;
  if(loadError){init();return;}
  if(!display)return;
  radio.activate();
  if(game.mode==='paused')game.resume();
  else if(game.mode==='lost'&&game.recovery)game.retryApproach();
  else if(game.mode!=='live')game.start();
  ui.world.focus({preventScroll:true});
}
function pauseToggle(){
  if(game.mode==='live')game.pause();
  else if(game.mode==='paused')startOrResume();
}
function press(code){
  if(!display)return;
  if(code==='Escape'){pauseToggle();return;}
  if(game.mode!=='live'||game.escape||game.bombBay?.loss||keys.has(code))return;
  keys.add(code);keycap(code)?.classList.add('held');
  if(code==='Digit4'){
    if(!external)switchCamera();
    if(display.toggleBelow()){game.pointerAim=null;paintOrbit();}
    return;
  }
  if(orbitKeys.has(code)){
    if(display.turnOrbit(orbitKeys.get(code))){game.pointerAim=null;paintOrbit();}
    return;
  }
  if(code==='KeyC'){
    const steering=game.touchStick;
    clearPointControls();game.setRear(true);
    if(touchMode.matches)game.touchStick=steering;
  }
  if(['KeyW','KeyA','KeyS','KeyD'].includes(code))game.pointerAim=null;
  if(code==='KeyO')game.cutThrust();
  if(code==='KeyP'&&!game.extinguishEngine()&&game.engineState==='fire')info([WARNING_UI.ru.cutFirst,WARNING_UI.en.cutFirst]);
  if(code==='KeyW')game.tapRestart(performance.now()/1000);
  if(code==='KeyA'||code==='KeyD')game.lastSide=code==='KeyA'?-1:1;
  if(code==='KeyH')game.toggleClimb();
  if(code==='KeyT')cycleWingSweep(game);
  if(code==='KeyG')game.toggleGear();
  if(code==='KeyL')game.toggleApproach();
  if(code==='KeyJ')game.toggleLimiter();
  if(code==='KeyK')game.startCobra();
  if(code==='KeyQ')game.startRoll();
  if(code==='KeyR')game.missile(display.v);
  else if(code==='KeyE')game.gun(display.v);
  else if(code==='KeyF')game.deployFlares();
  else if(code==='KeyB'){
    if(game.bombBay)game.dropBomb('standard');
    else callSupport();
  }else if(code==='KeyN'&&game.bombBay)game.dropBomb('nuclear');
}
function release(code){
  keys.delete(code);if(code==='KeyC')game.setRear(false);
  if(!((code==='ShiftRight'||code==='ShiftLeft')&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))))keycap(code)?.classList.remove('held');
}
window.addEventListener('keydown',event=>{
  if(el('preferences').open||el('ops').open||hangar.open||needsLandscape())return;
  if(event.ctrlKey||event.altKey||event.metaKey||event.target===reconAircraft||
    event.code!=='Escape'&&event.target.closest?.('#free-flight-settings,#control-tuning,#duel-compact'))return;
  if(touchMode.matches&&event.target===throttleSlider&&event.code.startsWith('Arrow'))return;
  if(game.mode!=='live'&&event.code.startsWith('Arrow'))return;
  if(event.code==='KeyU'&&!event.ctrlKey&&!event.metaKey&&game.canDivert){
    event.preventDefault();if(!event.repeat)divert();return;
  }
  if((event.code==='KeyM'||event.code==='KeyZ')&&game.mode==='live'){
    event.preventDefault();if(!event.repeat)(event.code==='KeyM'?swapStore:speedSwitch)();return;
  }
  if(event.code==='KeyY'&&game.mode==='live'){
    event.preventDefault();if(!event.repeat)game.eject();return;
  }
  if(event.code==='KeyV'&&!game.escape){
    event.preventDefault();if(!event.repeat)switchCamera();return;
  }
  if(event.code==='Enter' && game.mode!=='live' && !event.target.closest?.('nav,#home-dock,#ops,#preferences,#engine-try,#school,#open-photo,#restart,#briefing,[data-code],#warning-lamps,#warning-language,#recon-options')){
    event.preventDefault();if(!event.repeat)startOrResume();return;
  }
  if(!keycap(event.code))return;
  event.preventDefault();
  if(!event.repeat){
    if(touchMode.matches&&game.mode==='live')touchKeyboard.add(event.code);
    press(event.code);
  }
});
window.addEventListener('keyup',e=>{
  if(!keycap(e.code))return;
  if(game.mode==='live')e.preventDefault();
  touchKeyboard.delete(e.code);
  if(!touchHeld.has(e.code))release(e.code);
});
for(const [code,b] of [...keyButtons,...bombButtons]){
  b.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);press(code);
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,()=>release(code));
  b.addEventListener('click',e=>{if(e.detail===0){press(code);setTimeout(()=>release(code),160);}});
}
engineAction.addEventListener('click',()=>{
  if(game.mode!=='live')return;
  if(game.engineState==='fire')game.cutThrust();
  else if(game.engineState==='isolated')game.extinguishEngine();
  else if(game.engineState==='off')game.tapRestart(performance.now()/1000);
});
ui.launch.addEventListener('click',startOrResume);
el('ops-open').onclick=()=>{
  if(!display||game.mode!=='ready')return;
  radio.stopPreview();
  openOps(el('ops'),game,(kind,id)=>{
    radio.activate();game.selectDuelAircraft(id);game.start('dogfight',kind);ui.world.focus({preventScroll:true});
  });
};
el('school').addEventListener('click',()=>{if(!display||needsLandscape())return;radio.activate();game.startTraining();ui.world.focus({preventScroll:true});});
el('briefing').addEventListener('click',()=>{game.briefing();sortieOptions.querySelector('input:checked').focus({preventScroll:true});});
ui.restart.addEventListener('click',()=>{radio.activate();if(game.lesson)game.repeatLesson();else game.start();ui.world.focus({preventScroll:true});});
ui.pause.addEventListener('click',pauseToggle);
function soundState(){
  ui.sound.setAttribute('aria-pressed',String(radio.enabled));const msg=radio.enabled?tr('Выключить звук','Mute sound'):tr('Включить звук','Enable sound');
  ui.sound.setAttribute('aria-label',msg);ui.sound.title=msg;paintIcon(ui.sound.querySelector('canvas'),!radio.enabled);
  const music=el('music'),label=radio.musicEnabled?tr('Выключить музыку','Mute music'):tr('Включить музыку','Enable music');
  music.setAttribute('aria-pressed',String(radio.musicEnabled));music.setAttribute('aria-label',label);music.title=label;
  paintIcon(music.querySelector('canvas'),!radio.musicEnabled);
}
ui.sound.addEventListener('click',()=>{clearLampTest();radio.toggle();soundState();paintWarnings();if(game.mode==='live')ui.world.focus({preventScroll:true});});
el('music').addEventListener('click',()=>{radio.toggleMusic();soundState();if(game.mode==='live')ui.world.focus({preventScroll:true});});
soundState();
const fullNode=()=>document.fullscreenElement||document.webkitFullscreenElement;
function fullState(){
  const active=Boolean(fullNode());ui.full.setAttribute('aria-pressed',String(active));
  const name=active?tr('Выйти из полного экрана','Exit fullscreen'):tr('Полный экран','Fullscreen');ui.full.title=name;ui.full.setAttribute('aria-label',name);display?.resize();
}
ui.full.addEventListener('click',async()=>{
  const target=touchMode.matches?document.documentElement:ui.shell;
  try{
    if(fullNode())await (document.exitFullscreen?.()??document.webkitExitFullscreen?.());
    else if(target.requestFullscreen)await target.requestFullscreen();
    else if(target.webkitRequestFullscreen)target.webkitRequestFullscreen();
    else info(['Полный экран недоступен в этом браузере','Fullscreen is unavailable in this browser'],2);
  }catch{info(['Полный экран недоступен в этом окне','Fullscreen is unavailable in this window'],2);}
});
document.addEventListener('fullscreenchange',fullState);document.addEventListener('webkitfullscreenchange',fullState);
const prefs=preferences(radio,()=>game[hangarAirframes[game.missionId]],soundState,()=>{clearLampTest();paintWarnings();});
const softPause=()=>{clearKeys();if(game.mode==='live')game.pause();else prefs.stop();};
function syncOrientation(){
  const blocked=needsLandscape();
  ui.shell.hidden=blocked;rotateScreen.hidden=!blocked;
  if(blocked){
    if(hangar.open)el('aircraft-hangar').close();
    for(const dlg of [el('preferences'),el('ops')])if(dlg.open)dlg.close();
    if(game.mode==='live')game.pause();
    return;
  }
  display?.resize();
  if(game.mode==='ready'){hangarScene.resize();prepareSceneInMenu();}
  lastFrame=performance.now();
}
portrait.addEventListener('change',()=>{if(touchMode.matches)syncOrientation();});
window.addEventListener('blur',softPause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)softPause();lastFrame=performance.now();});
new ResizeObserver(()=>{
  display?.resize();
  if(game.mode==='ready'&&!needsLandscape()){hangarScene.resize();paintHangar(performance.now());}
}).observe(ui.viewport);
// Keep the aerodynamic step independent of the display cadence, even at 144 Hz.
let physicsCredit=0;
function frame(now){
  const elapsed=Math.max(0,(now-lastFrame)/1000),dt=Math.min(elapsed,5/60);lastFrame=now;
  if(!document.hidden && !needsLandscape() && display){
    const started=performance.now();
    if(game.mode==='live'){
      physicsCredit+=dt;
      const n=simulationTicks(physicsCredit);
      physicsCredit-=n*PHYSICS_TICK;
      for(let k=0;k<n&&game.mode==='live';k++){
        for(let step=0;step<4&&game.mode==='live';step++){
          if(game.raid?.fast&&(!canFastClimb()||keys.has('KeyA')||keys.has('KeyD')||keys.has('KeyX')||game.pointerAim||Math.abs(game.touchStick?.x??0)>.15))game.raid.fast=false;
          if(step>0&&!game.raid?.fast)break;
          game.step(PHYSICS_TICK,keys,display.v);if(!game.escape)stepSupport();
        }
      }
    }else physicsCredit=0;
    if(noticeLife>0){noticeLife-=elapsed;if(noticeLife<=0)clearNotice();}
    if(game.mode==='live'){
      readoutTimer-=elapsed;
      if(readoutTimer<=0){refreshReadouts();if(!game.escape)radio.engineSpeed(game);readoutTimer=touchMode.matches?.13:.09;}
    }
    if(game.mode==='ready')paintHangar(now);
    else if(display.needsFrame(game.mode)&&now+1>=nextDraw){
      const gap=(now-lastDraw)/1000;
      display.draw(game,Math.min(gap,5/60));
      if(game.mode==='live'&&display.budget.sample(gap,performance.now()-started))display.resize();
      lastDraw=now;nextDraw=Math.max(now,nextDraw+1000*display.budget.frameTime);
    }
  }
  requestAnimationFrame(frame);
}
async function init(){
  loadError=false;ui.launch.disabled=true;setText(ui['launch-text'],tr('Загрузка…','Loading…'));
  try{
    const hudFont=document.fonts.load('700 16px '+PIXEL_FONT).catch(()=>[]);
    const [art]=await Promise.all([loadArt(),document.fonts.ready,hudFont]);display=new Display(ui.world,art,touchMode.matches);
    game.coastalHeightAt=(x,z)=>display.scenery.heightAt(x,z);
    cameraState();paintedMask=-1;
    screen();ui.launch.disabled=false;
    lastFrame=performance.now();requestAnimationFrame(frame);
  }catch(error){
    console.error('Afterburn failed to load',error);loadError=true;
    screen();ui.launch.disabled=false;
  }
}
function paintInterfaceLanguage(){
  const language=interfaceLanguage();
  document.documentElement.lang=language;
  document.title=tr('Afterburn · Янтарный пролив','Afterburn · Amber Strait');
  localizeStatic();
  hangar.paint();
  for(const button of interfaceButtons)button.setAttribute('aria-pressed',String(button.dataset.language===language));
  profileState();soundState();fullState();paintShare();paintNotice();prefs.refresh();
  paintedMask=-1;screen();
  if(game.mode!=='live'&&game.mode!=='ready')display?.draw(game,0);
}
for(const button of interfaceButtons)button.addEventListener('click',()=>{
  if(button.dataset.language===interfaceLanguage())return;
  const language=setInterfaceLanguage(button.dataset.language);
  try{localStorage.setItem('afterburn-interface',language);}catch{}
  if(!radio.pinnedLanguage)radio.setLanguage(language,false);
  radio.activate();radio.event('menuSelect');paintInterfaceLanguage();
});
syncOrientation();paintInterfaceLanguage();
init();
