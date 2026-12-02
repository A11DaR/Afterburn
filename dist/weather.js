import {TAU,clamp} from './geometry.js?v=camera-4';

export const SANDSTORM_CHANCE=.30;
const firstFront={dogfight:[13,25],patrol:[19,36],intercept:[22,48],night:[15,30],desert:[17,33]};
const smooth=value=>{const x=clamp(value,0,1);return x*x*(3-2*x);};

export class SortieWeather{
  constructor(random=Math.random){this.random=random;this.reset();}

  reset(){
    this.mission=null;this.time=0;this.kind='clear';this.intensity=0;this.gust=0;this.warnedGust=false;
    this.windX=0;this.windY=0;this.windZ=0;this.rollRate=0;
    this.gustAt=this.frontAt=this.endedAt=this.nextStrike=this.rumbleAt=Infinity;
    this.gustStart=this.struckAt=-Infinity;
    this.gustLength=1;this.course=0;this.phase=0;this.boltSeed=0;this.bearing=0;this.flash=0;
  }

  between(min,max){return min+(max-min)*this.random();}

  start(mission){
    this.reset();
    this.mission=mission;
    const window=firstFront[mission];
    if(window&&(mission!=='desert'||this.random()<SANDSTORM_CHANCE))this.frontAt=this.between(...window);
    this.course=this.between(0,TAU);this.phase=this.between(0,TAU);this.gustAt=this.between(6,12);
  }

  advance(dt,height,yaw){
    if(!this.mission)return null;
    const t=this.time+=dt,sand=this.mission==='desert';
    let notice=null;
    if(this.kind==='clear'&&t>=this.frontAt){
      this.kind=sand?'sand':this.random()<.44?'storm':'rain';
      this.startedAt=t;
      this.endedAt=t+(sand?this.between(24,39):this.between(28,49));
      if(this.kind==='storm')this.nextStrike=t+this.between(4,7);
      notice=this.kind;
    }else if(this.kind!=='clear'&&t>=this.endedAt){
      this.kind='clear';this.nextStrike=this.rumbleAt=Infinity;
      this.frontAt=sand?Infinity:t+this.between(42,80);
    }
    const weatherLayer=1-smooth((height-(sand?360:5100))/(sand?800:3500));
    this.intensity=this.kind==='clear'?0:Math.min(smooth((t-this.startedAt)/4.3),smooth((this.endedAt-t)/5.4))*weatherLayer;
    if(t>=this.gustAt){
      this.gustStart=t;this.gustLength=this.between(2.4,4.2);this.gustAt=t+this.between(14,28);
      if(!this.warnedGust){notice??='gust';this.warnedGust=true;}
    }
    const wave=Math.sin(this.phase+t*3.4),burst=Math.sin(Math.PI*clamp((t-this.gustStart)/this.gustLength,0,1));
    const gustAltitude=1-.76*smooth((height-6100)/6700);
    this.gust=burst*gustAltitude;
    const bump=this.gust+.47*this.intensity;
    const speed=(.38+.21*Math.sin(t*.36+this.phase))*gustAltitude+2.9*this.gust+(sand?2.55:1.65)*this.intensity;
    const course=this.course+.37*Math.sin(t*.69+this.phase);
    this.windX=Math.sin(course)*speed;this.windZ=Math.cos(course)*speed;
    this.windY=wave*.48*bump;
    this.rollRate=Math.sin(course-yaw)*(.11+.10*wave)*bump;
    if(t>=this.nextStrike){
      this.nextStrike=t+this.between(9,17);
      if(this.intensity>.20){
        this.struckAt=t;this.boltSeed=this.random();this.bearing=yaw+this.between(-.58,.58);
        this.rumbleAt=t+this.between(.6,1.35);
      }
    }
    this.flash=Math.max(0,1-(t-this.struckAt)/.42)**2*this.intensity;
    if(t>=this.rumbleAt){
      this.rumbleAt=Infinity;
      if(this.intensity>.10)return 'thunder';
    }
    return notice;
  }
}
