import {AIRCRAFT_DOSSIERS} from './aircraft-dossiers.js?v=felon-65';
import {drawAircraftCard,drawInterceptContact} from './intercept-art.js?v=damage-68';
import {RECON_AIRFRAMES} from './recon.js?v=damage-68';
import {DUEL_AIRFRAMES} from './duel-airframes.js?v=aces-66';
import {PATROL_AIRFRAMES} from './patrol-airframes.js?v=damage-68';
import {INTERCEPTORS} from './intercept.js?v=damage-68';
import {STRIKE_AIRFRAMES} from './ground-raid.js?v=felon-65';
import {CARDS,shotDelay} from './arcade-stores.js?v=felon-65';
import {missileStations,missileStation} from './missile-stores.js?v=felon-65';
import {Flight} from './flight.js?v=sound-70';
import {MISSIONS} from './missions.js?v=tomcat-39';
import {angleDiff} from './geometry.js?v=camera-4';
import {tr,flightName,interfaceLanguage} from './interface.js?v=felon-65';

const ids=Object.keys(AIRCRAFT_DOSSIERS);
const modeName=mode=>flightName(MISSIONS[mode].name);
const copy=value=>Array.isArray(value)?tr(...value):value;
const numbers={ru:new Intl.NumberFormat('ru-RU'),en:new Intl.NumberFormat('en-US')};
const number=value=>numbers[interfaceLanguage()].format(value);
const km=value=>number(value)+tr(' км',' km');
const metres=value=>number(value)+tr(' м',' m');
const mass=value=>number(value)+tr(' т',' t');
const factoryModes=[['intercept',INTERCEPTORS],['dogfight',DUEL_AIRFRAMES],['desert',STRIKE_AIRFRAMES],['patrol',PATROL_AIRFRAMES]];

export function hangarModes(id){
  if(!Object.hasOwn(AIRCRAFT_DOSSIERS,id))return [];
  const modes=factoryModes.filter(([,fleet])=>Object.hasOwn(fleet,id)).map(([mode])=>mode);
  return [...modes,'night'];
}

export function hangarLoadout(id,mode){
  if(!hangarModes(id).includes(mode))return null;
  const flight=new Flight(()=>{},()=>.5);
  flight.selectInterceptor(id);flight.selectDuelAircraft(id);flight.selectPatrolAircraft(id);
  flight.selectStrikeAircraft(id);flight.selectReconAircraft(id);flight.start(mode);
  const missiles=new Map();
  for(const {type} of missileStations[id].slice(0,flight.rockets)){
    missiles.set(type.name,(missiles.get(type.name)??0)+1);
  }
  return {missiles,rounds:flight.rounds,flares:flight.flares,lock:flight.lockSeconds,
    speed:flight.speed,radar:flight.equipment?.radar};
}

function node(tag,text,css){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(css)el.className=css;
  return el;
}

function readings(rows,css){
  const list=node('dl',null,css);
  for(const [title,value,extra] of rows){
    if(value==null)continue;
    const item=node('div'),dt=node('dt',title),dd=node('dd',value);
    if(extra)dd.append(node('small',extra));
    item.append(dt,dd);list.append(item);
  }
  return list;
}

function showSpecs(panel,record){
  const s=record.specs;
  if(!s){
    panel.replaceChildren(node('p',tr('У этого вымышленного самолёта характеристики на вкладке «В игре».',
      'This fictional aircraft’s performance is listed on the In game tab.'),'hangar-note'));
    return;
  }
  const speed=s.speed.unit==='mach'?tr('М ','Mach ')+number(s.speed.value):number(s.speed.value)+tr(' км/ч',' km/h');
  panel.replaceChildren(
    readings([
      [tr('Макс. скорость','Top speed'),(s.speed.prefix??'')+speed],
      [tr('Потолок','Ceiling'),(s.ceilingPrefix??'')+km(s.ceiling)],
      [tr('Дальность','Range'),s.range!=null?(s.rangePrefix??'')+km(s.range):null,copy(s.rangeType)]
    ],'hangar-metrics'),
    readings([
      [tr('Экипаж','Crew'),number(s.crew)],
      [tr('Длина','Length'),metres(s.length)],
      [tr('Размах крыла','Wingspan'),s.sweptSpan?metres(s.sweptSpan)+' – '+metres(s.wingspan):metres(s.wingspan)],
      [tr('Высота самолёта','Aircraft height'),metres(s.height)],
      [tr('Макс. взлётная масса','Max takeoff weight'),s.mtow!=null?mass(s.mtow):null],
      [tr('Взлётная масса','Takeoff weight'),s.loadedMass!=null?mass(s.loadedMass):null],
      [tr('Двигатели','Engines'),copy(s.engines)],
      [tr('Тяга двигателей','Engine thrust'),s.thrust?s.thrust+tr(' кН',' kN'):null],
      [tr('Встроенная пушка','Internal cannon'),copy(s.gun)]
    ],'hangar-readings'));
  if(record.note)panel.append(node('p',copy(record.note),'hangar-note'));
}

function showHistory(panel,record){
  const story=node('div',null,'hangar-story');
  story.append(...record.history.map(paragraph=>node('p',copy(paragraph))));
  story.append(node('p',copy(record.fact),'hangar-fact'));
  panel.replaceChildren(story);
}

function showGame(panel,id,record){
  const profile=RECON_AIRFRAMES[id];
  panel.replaceChildren(node('p',copy(record.play),'hangar-game-note'),readings([
    [tr('Управляемость','Handling'),number(profile.handling)+'×'],
    [tr('Угол сваливания','Stall angle'),number(profile.stall)+'°'],
    [tr('Скорость на старте ночью','Night starting airspeed'),number(profile.cruise??profile.climbSpeed)+tr(' уз',' kt')]
  ],'hangar-readings'));
  const internal=missileStation(id,1)?.internal;
  const stores=[...new Set(missileStations[id].map(m=>m.type.name))];
  panel.append(node('h4',tr('Роли ракет в игре','Missile roles in game')));
  panel.append(readings(stores.map(name=>{
    const card=CARDS[name],secs=n=>number(n)+tr(' с',' s');
    const delay=tr('Пауза ','Delay ')+secs(shotDelay(card,internal));
    const lock=card.style==='training'?'':tr('Захват ','Lock ')+secs(card.lock)+' · ';
    return [flightName(name),copy(card.role),lock+delay];
  }),'hangar-readings'));
  panel.append(node('p',tr('Время и поведение условны. Если на борту несколько типов, нажми M или коснись названия ракеты.',
    'Arcade timings and effects. With mixed stores, press M or tap the missile name to switch types.'),'hangar-note'));
  for(const mode of hangarModes(id)){
    const data=hangarLoadout(id,mode),night=mode==='night';
    const missiles=[...data.missiles].map(([type,count])=>(night?'':count+' × ')+flightName(type)).join(', ');
    panel.append(node('h4',modeName(mode)),readings([
      [tr('Ракеты','Missiles'),missiles,night?tr('Боезапас пополняется','Unlimited ammunition'):null],
      [tr('Боезапас пушки','Gun ammunition'),night?'∞':number(data.rounds)],
      [tr('Ловушки','Flares'),number(data.flares)],
      [tr('Пуск','Launch'),night?tr('Свободный','Free'):tr('После захвата','After lock')],
      [tr('Радиус радара','Radar radius'),!night&&data.radar?number(data.radar)+tr(' иг. ед.',' game units'):null]
    ],'hangar-readings'));
  }
}

export function bindHangar(dialog,openButton,{canOpen,current,mission,select}){
  const el=id=>dialog.querySelector('#'+id);
  const fleet=el('hangar-fleet'),aircraft=el('hangar-aircraft'),role=el('hangar-role'),origin=el('hangar-origin');
  const specs=el('hangar-spec'),history=el('hangar-history'),game=el('hangar-game');
  const sources=el('hangar-sources'),links=el('hangar-links'),choose=el('hangar-select');
  const canvas=el('hangar-model'),stage=canvas.parentElement,context=canvas.getContext('2d');
  const tabs=[...dialog.querySelectorAll('[role=tab]')],panes=[specs,history,game],reading=specs.parentElement;
  const buttons=new Map();
  const previewAngle=2.48,slider=el('hangar-sweep-angle'),angle=el('hangar-sweep-value');
  let elevation=.49;
  function resetView(){
    aspect=previewAngle;elevation=id==='f14'?.62:.49;
    slider.value=20;angle.textContent='20°';
  }
  slider.addEventListener('input',()=>{
    angle.textContent=slider.value+'°';queueModel();
  });
  el('hangar-plan').addEventListener('click',()=>{
    elevation=Math.PI/2;aspect=0;queueModel();
  });
  let id=ids[0],aspect=previewAngle,activeTab=0,drag=null,pending=0;
  const choice=()=>{const modes=hangarModes(id),mode=mission();return modes.includes(mode)?mode:modes[0];};

  function drawModel(){
    pending=0;
    if(!dialog.open)return;
    const width=stage.clientWidth*.96,height=stage.clientHeight*.96;
    const scale=Math.min(1.16,820/width,490/height);
    const w=Math.round(width*scale),h=Math.round(height*scale);
    if(w<3||h<3)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    context.clearRect(0,0,w,h);context.imageSmoothingEnabled=false;
    const arms=missileStations[id].length;
    const tomcat=id==='f14';
    const size=Math.min(w*.657,h*.962);
    drawInterceptContact(context,w*.5,h*.5,size,aspect,0,id,elevation,
      {showMounts:true,rounds:arms,reduced:true,portrait:true,fitFrame:true,
        wingSweep:tomcat?(Number(slider.value)-20)/48:0});
  }
  function queueModel(){
    if(!pending&&dialog.open)pending=requestAnimationFrame(drawModel);
  }
  function turnView(delta){
    if(delta===0)resetView();else aspect=angleDiff(aspect+delta,0);queueModel();
  }
  function showTab(index){
    activeTab=index;
    for(const [i,tab] of tabs.entries()){
      const active=i===index;
      tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
      panes[i].hidden=!active;
    }
    sources.hidden=!AIRCRAFT_DOSSIERS[id].sources.length||index===2;
    reading.scrollTop=0;
  }
  function paint(){
    if(!dialog.open)return;
    const record=AIRCRAFT_DOSSIERS[id],name=copy(record.title);
    for(const [plane,{button,label}] of buttons){
      label.textContent=plane==='bomber'?tr('Тяжёлый борт','Heavy bomber'):flightName(RECON_AIRFRAMES[plane].name);
      button.setAttribute('aria-pressed',String(plane===id));
      button.setAttribute('aria-label',copy(AIRCRAFT_DOSSIERS[plane].title));
    }
    el('hangar-sweep').hidden=id!=='f14';
    aircraft.textContent=name;role.textContent=copy(record.role);
    origin.textContent=[copy(record.country),copy(record.designer)].filter(Boolean).join(' · ');
    canvas.setAttribute('aria-label',tr('Модель самолёта ','Aircraft model ')+name);
    choose.textContent=tr('Выбрать · ','Select · ')+modeName(choice());
    showSpecs(specs,record);showHistory(history,record);showGame(game,id,record);
    links.replaceChildren(...record.sources.map(([url,...label])=>{
      const item=node('li'),a=node('a',copy(label.length===1?label[0]:label));
      a.href=url;a.target='_blank';a.rel='noopener noreferrer';item.append(a);return item;
    }));
    showTab(activeTab);queueModel();
  }
  for(const [index,tab] of tabs.entries()){
    tab.addEventListener('click',()=>showTab(index));
    tab.addEventListener('keydown',event=>{
      const offset=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
      if(!offset)return;
      event.preventDefault();const next=(index+tabs.length+offset)%tabs.length;
      showTab(next);tabs[next].focus();
    });
  }
  for(const [name,delta] of [['hangar-rotate-left',-Math.PI/4],['hangar-reset',0],['hangar-rotate-right',Math.PI/4]]){
    el(name).addEventListener('click',()=>turnView(delta));
  }
  canvas.addEventListener('keydown',event=>{
    const step=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
    if(!step)return;
    event.preventDefault();turnView(step*Math.PI/4);
  });
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||drag)return;
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    const change=event.clientX-drag.x,tilt=event.clientY-drag.y;
    drag.x=event.clientX;drag.y=event.clientY;
    elevation=Math.max(-Math.PI/2,Math.min(Math.PI/2,elevation+tilt*.011));
    if(change)turnView(change*.016);else if(tilt)queueModel();
  });
  canvas.addEventListener('lostpointercapture',()=>{
    drag=null;canvas.classList.remove('dragging');
  });
  new ResizeObserver(queueModel).observe(stage);
  el('hangar-close').addEventListener('click',()=>dialog.close());

  openButton.addEventListener('click',()=>{
    if(!canOpen()||dialog.open)return;
    const selected=current();
    id=Object.hasOwn(AIRCRAFT_DOSSIERS,selected)?selected:ids[0];resetView();activeTab=0;sources.open=false;
    if(!buttons.size)for(const plane of ids){
      const button=node('button'),thumb=node('canvas'),label=node('span');
      thumb.width=76;thumb.height=37;thumb.setAttribute('aria-hidden','true');
      button.type='button';button.append(thumb,label);fleet.append(button);buttons.set(plane,{button,label});
      drawAircraftCard(thumb.getContext('2d'),plane);
      button.addEventListener('click',()=>{
        if(id===plane)return;
        id=plane;resetView();sources.open=false;paint();
      });
    }
    dialog.showModal();paint();
    buttons.get(id).button.scrollIntoView({block:'nearest',inline:'nearest'});
  });
  choose.addEventListener('click',()=>{
    if(!canOpen())return;
    const mode=choice();dialog.close();select(id,mode);
  });
  return {get open(){return dialog.open;},paint};
}
