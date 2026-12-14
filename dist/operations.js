import {relativeTo,angleDiff,clamp} from './geometry.js?v=camera-4';
import {tr,flightName} from './interface.js?v=felon-65';
import {steerBot,moveBot} from './bot-flight.js?v=pace-71';
import {RIVALS,DUEL_AIRFRAMES} from './duel-airframes.js?v=aces-66';
export const types={
 career:['Карьера пилота','Pilot career','Три дуэли и посадка. Набирай опыт и открывай самолёты.','Three duels and a landing. Earn XP to unlock jets.'],
 endless:['Выживание','Survival','Волны без конца. Между волнами — пополнение и ремонт.','Endless waves with repairs and resupply between rounds.'],
 pair:['Команда 2 × 2','Team 2 × 2','Один ведомый. Победи пару соперников.','One wingman. Defeat the opposing pair.'],
 squad:['Команда 4 × 4','Team 4 × 4','Три ведомых отмечены голубым. Победи команду соперников.','Three blue wingmen. Defeat the rival team.'],
 sos:['Аварийная ситуация','Emergency','Случайный отказ в полёте. Вернись на полосу. L — помощь при посадке.','Random failure in flight. Return to the runway. L assists landing.'],
 race:['Воздушные гонки','Canyon race','Пролети 12 ворот по порядку. Пропустил — вернись к стрелке.','Fly through 12 gates in order. Follow the arrow back to missed gates.']
};
export const title=k=>tr(...types[k]);
const ranks=[['Курсант','Cadet'],['Лейтенант','Lieutenant'],['Капитан','Captain'],['Майор','Major'],['Полковник','Colonel']];
const fleet=['f18','su27','f16','su57','f22'],xp=[0,80,200,380,600];
const key='afterburn.logbook.1';
export const book={xp:0,flights:0,wins:0,kills:0,seconds:0,best:0,wave:0,clean:0};
try{const data=JSON.parse(localStorage.getItem(key));for(const k in book)if(Number.isFinite(data?.[k]))book[k]=Math.max(0,data[k]);}catch{}
let volatile=false;
const rank=()=>xp.filter(n=>n<=book.xp).length-1;
function medals(){
 return [book.kills&&tr('Первый успех','First kill'),book.wins&&tr('Первый вылет с победой','First victory'),book.clean&&tr('Без царапин','Clean return'),book.kills>=10&&tr('Ас','Ace')].filter(Boolean);
}
export function record(g){
 const o=g.op;if(!o||o.saved)return;
 o.saved=true;
 if(o.kind==='career'){
   const won=g.mode==='won'&&!g.recovery?.emergency;
   const old=rank(),count=medals().length;
   book.flights++;book.wins+=+won;book.kills+=g.kills;book.seconds+=Math.round(g.time);
   if(won&&g.hull===100)book.clean++;
   o.gain=25*g.kills+(won?90:0);book.xp+=o.gain;
   o.reward=[rank()>old?tr(...ranks[rank()])+' / '+flightName(DUEL_AIRFRAMES[fleet[rank()]].name):'',medals().length>count?medals().join(' · '):''].filter(Boolean).join(' · ');
 }
 if(o.kind==='race'&&g.mode==='won'&&(!book.best||g.time<book.best)){book.best=g.time;o.pb=true;}
 if(o.kind==='endless')book.wave=Math.max(book.wave,o.round);
 try{localStorage.setItem(key,JSON.stringify(book));}catch{volatile=true;}
}
export function openOps(dialog,g,launch){
 let kind='career',aircraft=g.duelAircraft;
 function draw(){
  const n=rank(),career=kind==='career';
  if(career&&fleet.indexOf(aircraft)>n)aircraft=fleet[n];
  const stats=career?[tr(...ranks[n]),book.xp+(xp[n+1]?' / '+xp[n+1]:'')+' XP',tr('Вылеты ','Flights ')+book.flights,tr('Победы ','Wins ')+book.wins,tr('Сбито ','Kills ')+book.kills,Math.floor(book.seconds/60)+tr(' мин',' min')].join(' · '):
   kind==='race'?tr('Рекорд ','Best ')+(book.best?book.best.toFixed(2)+' s':'—'):kind==='endless'?tr('Лучшая волна ','Best wave ')+(book.wave||'—'):'';
  dialog.innerHTML='<header>AFTERBURN / '+tr('РЕЖИМЫ','MODES')+'<button id="opsClose" aria-label="'+tr('Закрыть','Close')+'">×</button></header><section><div>'+
   Object.keys(types).map((k,i)=>'<button data-op="'+k+'" aria-pressed="'+(kind===k)+'"><small>0'+(i+1)+'</small> '+title(k)+'</button>').join('')+
   '</div><article><h2>'+title(kind)+'</h2><p>'+tr(...types[kind].slice(2))+'</p><strong>'+stats+'</strong>'+
   (career?'<p>★ '+(medals().join(' · ')||tr('Наград пока нет','No decorations yet'))+'</p>':'')+
   '<label>'+tr('Самолёт','Aircraft')+'<select>'+fleet.map((id,i)=>'<option value="'+id+'" '+(id===aircraft?'selected ':'')+(career&&i>n?'disabled':'')+'>'+flightName(DUEL_AIRFRAMES[id].name)+(career&&i>n?' · '+xp[i]+' XP':'')+'</option>').join('')+'</select></label>'+
   '<button id="opsGo">'+tr('Вылет','Fly')+' ↗</button><small>'+(volatile?tr('Сохранение недоступно','Storage unavailable'):tr('Рекорды и карьера сохраняются в браузере','Records and career saved in this browser'))+'</small></article></section>';
  dialog.querySelector('select').onchange=e=>aircraft=e.target.value;
  dialog.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{kind=b.dataset.op;draw();dialog.querySelector('[aria-pressed=true]').focus();});
  dialog.querySelector('#opsClose').onclick=()=>dialog.close();
  dialog.querySelector('#opsGo').onclick=()=>{dialog.close();launch(kind,aircraft);};
 }
 draw();dialog.showModal();
}
const course=[[564,245,52],[602,425,47],[571,597,40],[493,774,38],[445,953,44],[490,1134,54],[569,1300,46],[610,1470,36],[562,1640,44],[472,1820,43],[421,1996,50],[506,2190,57]];
export function setup(g,kind){
 const size=kind==='pair'?2:kind==='squad'?4:0;
 const o=g.op={kind,size,round:1,allies:[],index:0,failAt:5+g.random()*8};
 if(kind==='race'){
  g.alt=54;g.pitch=g.pathPitch=0;g.clearance=g.alt-g.heightAt(g.x,g.z);
  o.gates=course.map(([x,z,alt],i)=>({x,z,alt:Math.max(alt,g.heightAt(x,z)+30),radius:28,yaw:0,number:i+1,total:course.length}));
 }
 for(let i=1;i<size;i++)o.allies.push({id:i,x:g.x+(i%2?-1:1)*i*14,z:g.z+18+i*5,alt:g.alt+i*4,heading:0,bank:0,pitch:0,speed:59,hp:100,cool:1.1+i*.23,model:'f16'});
}
export function arrange(g){
 const o=g.op;
 g.bots.forEach((b,i)=>{
  if(o.size||o.kind==='endless'){
   b.x=g.x+Math.sin(g.yaw)*265+Math.cos(g.yaw)*(i-(g.bots.length-1)/2)*80;
   b.z=g.z+Math.cos(g.yaw)*265-Math.sin(g.yaw)*(i-(g.bots.length-1)/2)*80;
   b.alt=Math.max(g.alt+i*6,g.heightAt(b.x,b.z)+32);b.heading=g.yaw+Math.PI;
   b.slot=i;Object.assign(b,relativeTo(b,g));
   if(o.kind==='endless')b.hp=Math.min(135,65+o.round*6);
  }
 });
}
function follow(g,a,b,dt){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),turn=angleDiff(Math.atan2(dx,dz),a.heading);
 const p=a.pilot??RIVALS.f16;
 const ground=g.heightAt(a.x+Math.sin(a.heading)*62,a.z+Math.cos(a.heading)*62);
 const pace=clamp(58+d*.055,60,76)+p.pace,wear=clamp(1-a.hp/100,0,1);
 a.range=d;
 steerBot(a,p,turn,Math.max(b.alt,ground+22),pace*(1-.18*wear),p.turn*(1-.35*wear),dt);
 if(!moveBot(g,a,dt,15))return;
 a.cool=(a.cool??1.65)-dt;a.beam=null;
 if(!a.blackout&&d<210&&Math.abs(turn)<.88&&!g.terrainBetween(a,b)){
  if(a.cool<=0){a.cool=2.4+g.random()*1.6;b.hp-=18+g.random()*11;a.flash=.14;}
  if(a.flash>0){a.beam=b;a.flash-=dt;}
 }
}
export function tickOps(g,dt,old){
 const o=g.op;
 if(o.kind==='sos'&&!o.failed&&g.time>=o.failAt){
  o.failed=true;const side=g.random()<.5?-1:1,i=side>0?1:0;
  const fault=Math.floor(g.random()*4);
  g.hull=76;
  if(fault===0){g.systems.engines[g.singleMotor?0:i]=g.singleMotor?28:0;}
  if(fault===1)g.systems.bus=2;
  if(fault===2)g.systems.leaks[i]=.49;
  if(fault===3){g.scars[i]=53;g.systems.fin=true;}
  g.damageFlash=.3;g.emergencyReturn();return;
 }
 if(o.kind==='race'){
  const t=o.gates[o.index],dz=g.z-old.z;
  const u=(t.z-old.z)/dz;
  if(u>=0&&u<=1&&Math.hypot(old.x+(g.x-old.x)*u-t.x,old.alt+(g.alt-old.alt)*u-t.alt)<=t.radius){
   if(++o.index===o.gates.length)g.finish(true);else g.emit('gatePass');
  }
 }
 if(!o.size)return;
 for(const b of g.bots)b.paired=false;
 for(const [i,a] of o.allies.entries()){
   const b=g.bots[(i+1)%g.bots.length];if(!b)break;
   follow(g,a,b,dt);
   if(a.hp<=0)continue;
   if(b.hp<=0){g.destroy(b,'wing');continue;}
   if(i+1<g.bots.length){
    b.paired=true;follow(g,b,a,dt);
    if(b.hp<=0){g.destroy(b,'terrain');continue;}
    Object.assign(b,relativeTo(b,g));b.occluded=g.terrainBetween(g,b);
   }
 }
 o.allies=o.allies.filter(a=>a.hp>0);
}
export function status(g){
 const o=g.op;
 if(o.size)return tr('Синие ','Blue ')+(o.allies.length+1)+' × '+g.bots.length+tr(' Красные',' Red');
 if(o.kind==='race')return o.index+'/12  ·  '+g.time.toFixed(2)+' s';
 if(o.kind==='sos')return o.failed?tr('Вернись на базу','Return to base'):tr('Проверка систем','System check');
 if(o.kind==='endless')return tr('Волна ','Wave ')+o.round+' · '+tr('Сбито ','Kills ')+g.kills;
 return tr(...ranks[rank()])+' · '+book.xp+' XP';
}
