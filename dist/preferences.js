import {tr,flightName} from './interface.js?v=felon-65';
import {RECON_AIRFRAMES} from './recon.js?v=damage-68';

const el=id=>document.getElementById(id);
const speakers={
  tower:['ВЫШКА','TOWER'],pilot:['СОКОЛ','FALCON'],control:['ДОЗОР','WATCH'],wing:['ВТОРОЙ','TWO']
};

export function preferences(radio,airframe,paint,clear){
  const dialog=el('preferences'),tabs=[...dialog.querySelectorAll('nav button')];
  const faders=[...dialog.querySelectorAll('[data-level]')];
  const subs=el('subs'),jet=el('test-jet'),ear=el('test-ear'),sample=el('audition'),demo=el('engine-try');
  const effects=[...dialog.querySelectorAll('[data-audio]')];
  const moved=[el('profiles'),el('profile-help'),el('control-tuning'),document.querySelector('.annunciators')].map(node=>{
    const slot=document.createComment('control');node.before(slot);return {node,slot};
  });
  try{subs.checked=localStorage.getItem('afterburn-subs')!=='off';}catch{}
  let line;
  radio.caption=data=>{
    line=data;
    for(const box of [el('mic-sample'),el('radio-caption')]){
      box.hidden=!data||(box.id==='mic-sample'?!dialog.open:!subs.checked||!radio.live);
      if(box.hidden)continue;
      box.firstChild.textContent=tr(...speakers[data.who]);
      box.lastChild.textContent=tr(data.ru,data.en);
    }
  };
  subs.onchange=()=>{
    try{localStorage.setItem('afterburn-subs',subs.checked?'on':'off');}catch{}
    radio.caption(line);
  };
  function sliders(){
    for(const input of faders){
      input.value=Math.round(100*radio.levels[input.dataset.level]);
      input.previousElementSibling.value=input.value+'%';
      input.style.setProperty('--fill',input.value+'%');
    }
    el('silent-note').hidden=radio.enabled;
    sample.disabled=demo.disabled=!radio.levels.engine;
    for(const b of effects)b.disabled=!radio.levels[b.dataset.audio==='score'?'music':'pilot'];
    el('radio-check').disabled=!radio.levels.radio;
  }
  for(const input of faders)input.oninput=()=>{radio.mix(input.dataset.level,input.valueAsNumber/100);sliders();};
  el('mix-reset').onclick=()=>{radio.resetMix();sliders();};
  function activate(){
    if(!radio.enabled){radio.toggle();paint();sliders();}else radio.activate();
  }
  el('silent-note').onclick=activate;
  function stop(){
    radio.stopPreview();radio.comms.reset();radio.stopWarning();clear();
  }
  function page(key){
    stop();
    for(const tab of tabs){
      const chosen=tab.dataset.page===key;
      tab.setAttribute('aria-pressed',String(chosen));el(tab.dataset.page).hidden=!chosen;
    }
  }
  for(const tab of tabs)tab.onclick=()=>page(tab.dataset.page);
  radio.previewEnded=()=>{
    for(const b of effects)b.setAttribute('aria-pressed','false');
    demo.setAttribute('aria-pressed','false');sample.textContent=tr('Прослушать','Play sample');
    sample.setAttribute('aria-pressed','false');
  };
  function preview(button){
    if(radio.previewState&&button.getAttribute('aria-pressed')==='true'){radio.stopPreview();return;}
    activate();
    radio.preview(button===demo?airframe():jet.value,button===demo?false:ear.value==='cockpit',button.dataset.audio);
    if(!radio.previewState)return;
    button.setAttribute('aria-pressed','true');
    if(button===sample)sample.textContent=tr('Остановить','Stop');
  }
  for(const b of [sample,demo,...effects])b.onclick=()=>preview(b);
  for(const select of [jet,ear])select.onchange=()=>{
    if(radio.previewState?.kind!=='engine')return;
    radio.stopPreview();preview(sample);
  };
  el('radio-check').onclick=()=>{
    stop();activate();
    radio.comms.request(['check','copy'],1,true);
  };
  dialog.addEventListener('close',()=>{
    stop();for(const {node,slot} of moved)slot.after(node);
  });
  el('home-options').onclick=()=>{
    for(const {node} of moved)el(node.classList.contains('annunciators')?'test-lamps':'inputs').append(node);
    jet.replaceChildren(...Object.entries(RECON_AIRFRAMES).map(([id,p])=>new Option(flightName(p.name)+' · '+p.call,id)));
    jet.value=airframe();ear.value=radio.external?'chase':'cockpit';
    sliders();page('mixer');dialog.showModal();
  };
  el('close-prefs').onclick=()=>dialog.close();
  sliders();
  return {refresh:()=>{radio.caption(line);if(!radio.previewState)radio.previewEnded();},stop};
}
