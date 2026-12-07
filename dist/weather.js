import {TAU,clamp} from './geometry.js?v=camera-4';

export const SANDSTORM_CHANCE=.30;
export const FREE_FLIGHT_WEATHER=['forecast','clear','fog','rain','storm'];
const firstFront={
  dogfight:{chance:.50,arrival:[65,100]},
  patrol:{chance:.65,arrival:[64,100]},
  intercept:{chance:.78,arrival:[105,165]},
  night:{chance:.72,arrival:[75,120]},
  desert:{chance:SANDSTORM_CHANCE,arrival:[58,92]}
};
const frontTiming={
  rain:{lead:17,rise:13,hold:[12,23],fade:14,tail:10},
  storm:{lead:20,rise:14,hold:[18,29],fade:17,tail:12},
  sand:{lead:18,rise:14,hold:[10,19],fade:14,tail:10}
};
const smooth=value=>{const x=clamp(value,0,1);return x*x*(3-2*x);};
const swell=(time,start,peak,ease,end)=>smooth((time-start)/(peak-start))*(1-smooth((time-ease)/(end-ease)));

export class SortieWeather{
  constructor(random=Math.random){this.random=random;this.forecasts=new Map();this.reset();}

  reset(){
    this.mission=null;this.plan=null;this.front=null;this.frontHeading=0;this.preset=null;
    this.time=0;this.kind='clear';this.cloudiness=0;this.intensity=0;this.gust=0;this.warnedGust=false;
    this.windX=0;this.windY=0;this.windZ=0;this.rollRate=0;
    this.gustAt=this.nextStrike=this.rumbleAt=Infinity;
    this.gustStart=this.struckAt=-Infinity;
    this.gustLength=1;this.course=0;this.phase=0;this.boltSeed=0;this.bearing=0;this.flash=0;
  }

  between(min,max){return min+(max-min)*this.random();}

  makeFront(mission,arrival,kind=mission==='desert'?'sand':this.random()<.44?'storm':'rain'){
    const {lead,rise,hold,fade,tail}=frontTiming[kind];
    const peak=arrival+rise,ease=peak+this.between(...hold);
    return {kind,arrival,cloudAt:Math.max(0,arrival-lead),peak,ease,end:ease+fade,clear:ease+fade+tail,
      offset:this.between(-.32,.32),shape:Math.floor(this.between(0,4)),strike:kind==='storm'?peak+this.between(1,4):Infinity};
  }

  makePlan(front=null){
    return {front,course:this.between(0,TAU),phase:this.between(0,TAU),gustAt:this.between(20,37)};
  }

  forecast(mission){
    if(!this.forecasts.has(mission)){
      const window=firstFront[mission];
      const front=window&&this.random()<window.chance?this.makeFront(mission,this.between(...window.arrival)):null;
      this.forecasts.set(mission,this.makePlan(front));
    }
    return this.forecasts.get(mission);
  }

  setFront(front,yaw){
    this.front=front;this.frontHeading=yaw+(front?.offset??0);
    this.nextStrike=front?.strike??Infinity;this.rumbleAt=Infinity;
  }

  start(mission,yaw=0,restartPlan=null,choice='forecast',height=0){
    this.reset();
    this.mission=mission;
    this.preset=mission==='night'&&choice!=='forecast'&&FREE_FLIGHT_WEATHER.includes(choice)?choice:null;
    const precip=this.preset==='rain'||this.preset==='storm';
    this.plan=restartPlan??(this.preset?this.makePlan(precip?this.makeFront(mission,0,this.preset):null):this.forecast(mission));
    if(!restartPlan&&!this.preset)this.forecasts.delete(mission);
    this.setFront(this.plan.front,yaw);
    this.course=this.plan.course;this.phase=this.plan.phase;this.gustAt=this.plan.gustAt;
    if(this.preset)this.advance(0,height,yaw);
  }

  advance(dt,height,yaw){
    if(!this.mission)return null;
    const t=this.time+=dt,sand=this.mission==='desert';
    if(!this.preset&&this.front&&t>=this.front.clear){
      const longSortie=this.mission==='intercept'||this.mission==='night';
      this.setFront(longSortie?this.makeFront(this.mission,t+this.between(150,240)):null,yaw);
    }
    const front=this.front;
    const weatherLayer=1-smooth((height-(sand?360:5100))/(sand?800:3500));
    this.kind=this.preset??(front&&t>=front.cloudAt?front.kind:'clear');
    if(this.preset==='fog'){
      this.cloudiness=1-smooth((height-700)/1100);
      this.intensity=.94*this.cloudiness;
    }else if(this.preset){
      this.cloudiness=front?weatherLayer:0;
      this.intensity=front?weatherLayer*(this.preset==='storm'?.89:.67):0;
    }else{
      this.cloudiness=front?swell(t,front.cloudAt,front.peak,front.ease,front.clear)*weatherLayer:0;
      this.intensity=front?swell(t,front.arrival,front.peak,front.ease,front.end)*weatherLayer:0;
    }
    let notice=!this.preset&&front&&t>=front.arrival&&t-dt<front.arrival?front.kind:null;
    if(t>=this.gustAt){
      this.gustStart=t;this.gustLength=this.between(3.2,5.1);this.gustAt=t+this.between(46,78);
      if(!this.warnedGust){notice??='gust';this.warnedGust=true;}
    }
    const wave=Math.sin(this.phase+t*3.4),burst=Math.sin(Math.PI*clamp((t-this.gustStart)/this.gustLength,0,1))**2;
    const gustAltitude=1-.76*smooth((height-6100)/6700);
    this.gust=burst*gustAltitude;
    const turbulence=this.preset==='fog'?0:this.intensity;
    const bump=this.gust+.47*turbulence;
    const speed=(.38+.21*Math.sin(t*.36+this.phase))*gustAltitude+2.9*this.gust+.32*this.cloudiness+(sand?2.23:1.33)*turbulence;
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
