import {LINES} from './voice-lines.js?v=sound-70';

// Short exchanges start on changes of state. Do not synthesize speech on the game loop.
export function exchange(type,g){
  if(!g)return;
  const r=g.raid;
  if(type==='start'){
    if(g.op?.kind==='race')return ['race'];
    if(g.lesson)return ['school','ack'];
    if(g.ground||g.op?.size)return ['join','welcome'];
    if(g.carrier)return ['deck'];
    if(r)return r.onGround?['clear','roll']:r.merge?['contact','visual']:['climb'];
    if(g.night||g.op?.kind==='sos')return ['check','copy'];
    return ['ready','ack'];
  }
  switch(type){
    case 'carrierDeparture':return ['depart'];
    case 'patrolContact':return ['contact','visual'];
    case 'wave':return g.ground?['sector']:['wave','ack'];
    case 'fireOut':return ['fireout'];
    case 'thunder':return ['storms'];
    case 'returnToBase':
      if(g.carrier)return ['carrier'];
      return g.recovery?.emergency?['hit','divert']:['home','receive'];
    case 'goAround':return ['missed'];
    case 'touchdown':case 'wire':return ['down'];
    case 'gatePass':return g.op?.index===6?['half']:g.op?.index===11?['last']:null;
    case 'awacs':
      if(!r?.message)return;
      if(r.airborneAt===g.time)return ['depart'];
      if(r.message.startsWith('Эшелон'))return ['level'];
      if(r.message.startsWith('Группа на'))return ['contact','visual'];
      if(r.message.includes('покинул'))return ['split'];
      if(r.message.startsWith('Прошёл'))return ['climb'];
      if(r.routeIndex&&r.message.includes('курс'))return ['plot'];
  }
}

export class Intercom{
  constructor(radio){this.radio=radio;this.seen=new Map();this.pending=null;this.open=null;}
  reset(){
    this.stop();this.seen.clear();this.pending=null;this.final=false;this.next=0;
  }
  stop(){
    const chat=this.open;if(!chat)return;
    this.open=null;
    if(chat.source){chat.source.onended=null;chat.source.stop();chat.source.disconnect();}
    this.radio.caption?.(null);this.radio.duck();
  }
  interrupt(){
    // Replay an unfinished, time-sensitive handoff at most once after the alarm.
    const chat=this.open;
    if(chat?.priority&&!chat.preview&&!chat.retried){
      this.pending={ids:chat.ids.slice(chat.index),expires:chat.expires,priority:chat.priority,retried:true};
    }
    this.stop();
  }
  request(ids,priority=0,preview=false){
    if(!ids||!this.radio.enabled||!this.radio.ctx||!this.radio.levels.radio)return;
    const now=this.radio.ctx.currentTime;
    if(!preview&&!this.radio.live)return;
    if(!preview&&!priority&&now-(this.seen.get(ids[0])??-99)<23)return;
    if(priority||preview){this.stop();this.pending=null;this.next=0;}
    if(this.pending?.priority>priority)return;
    this.pending={ids,preview,priority,expires:now+(priority?10:4)};
    this.tick();
  }
  tick(g){
    const radio=this.radio,now=radio.ctx.currentTime;
    if(g){
      const final=g.recovery?.phase==='final';
      if(final&&!this.final)this.request(['final','approach']);
      this.final=final;
    }
    const chat=this.pending;
    if(!chat||radio.warning||this.open||now<this.next)return;
    this.pending=null;
    if(now>chat.expires||!radio.enabled||!radio.levels.radio||(!radio.live&&!chat.preview))return;
    this.seen.set(chat.ids[0],now);
    this.open=chat;
    chat.buffers=chat.ids.map(id=>radio.loadClip('./art/voice/radio/'+radio.language+'/'+id+'.wav'));
    this.play(chat,0);
  }
  async play(chat,i){
    const radio=this.radio,a=radio.ctx;
    chat.index=i;
    const buf=await chat.buffers[i];
    if(this.open!==chat)return;
    if(!buf||a.currentTime>chat.expires+3){this.stop();return;}
    const src=a.createBufferSource();src.buffer=buf;
    chat.source=src;src.connect(radio.bus.radio);
    radio.duck();
    const [who,ru,en]=LINES[chat.ids[i]];
    radio.caption?.({who,ru:ru.replaceAll('+',''),en});
    src.onended=()=>{
      src.disconnect();chat.source=null;
      if(this.open!==chat)return;
      if(i+1<chat.ids.length)this.play(chat,i+1);
      else{this.next=a.currentTime+1.3;this.stop();}
    };
    src.start(a.currentTime+(i?.16:.025));
  }
}
