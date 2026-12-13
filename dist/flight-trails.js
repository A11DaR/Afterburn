import {clamp,axesFor,project} from './geometry.js?v=camera-4';
import {sortieAltitude} from './interceptor-physics.js?v=damage-68';
import {wingtip,engineOutlets} from './intercept-art.js?v=damage-68';

const saturate=x=>clamp(x,0,1);
function strength(p){
  const wet=p.weather?.cloudiness??0;
  const load=saturate((Math.abs(p.gLoad)-2.25+wet*.82)/3.2);
  const cold=saturate((sortieAltitude(p)-6900)/2600);
  const speed=saturate((p.speed-130)/180);
  return {vapour:load*speed*(1-p.cobraPose),cold:cold*speed};
}

// Record positions rather than stretching a straight streak behind the current
// bank angle. This keeps the wake in the air when the jet reverses its roll.
export class FlightTrails{
  constructor(){this.clear();}
  clear(){this.points=[];this.last=-Infinity;}
  sample(p){
    if(p.time<this.last)this.clear();
    if(p.time-this.last<.034)return;
    this.last=p.time;
    const {vapour,cold}=strength(p);
    const surface=p.clearance<12&&!p.onCarrier&&!p.raid?.onGround&&!p.rollingOut&&
      (p.ground||p.heightAt(p.x,p.z)<.1);
    const wash=surface?saturate((12-p.clearance)/9)*saturate((p.speed-140)/190):0;
    const smoke=p.engineFire?.94:p.hull<43?.65:p.hull<78?.28:0;
    const leaks=p.systems?.fuel?p.systems.leaks:[0,0],leak=leaks[0]+leaks[1];
    if(leak+vapour+cold+smoke+wash<.008&&!this.points.length)return;
    this.points.unshift({x:p.x,z:p.z,alt:p.alt,at:p.time,leak,leaks:[...leaks],vapour,cold,wash,smoke,
      floor:p.alt-p.clearance,axes:axesFor(p.yaw,p.pitch,p.bank),tip:wingtip(p.modelId,p)});
    while(this.points.length>58||p.time-this.points.at(-1)?.at>2.15)this.points.pop();
    if(this.points.every(h=>h.vapour+h.cold+h.smoke+h.leak+h.wash===0))this.clear();
  }
  draw(c,v,cam,p,jet,compact){
    if(this.points.length<2)return;
    const wind=p.weather;
    const half=jet?clamp(jet.span*.5*project(p,cam,v).depth/v.f,1.1,11):4;
    c.save();c.lineCap='round';c.lineJoin='round';
    const opacity=c.globalAlpha,scale=clamp(v.h/540,.65,1.85);
    const path=(type,side,colour,width,life,outlet)=>{
      let last=null;
      for(let i=0;i<this.points.length;i+=compact?2:1){
        const h=this.points[i],age=p.time-h.at;
        if(age>life)break;
        if(!h[type]||(type==="leak"&&!h.leaks[side>0?1:0])){last=null;continue;}
        const {forward,right,up}=h.axes;
        const wing=type==='vapour',floor=type==='wash',smoke=type==='smoke';
        const speed=age/life;
        const lateral=side*(wing?h.tip[0]*half+age*.81:floor?2.5+age*13:smoke?0:half*outlet[0]);
        const vertical=wing?h.tip[1]*half-age*.3:smoke?age*2.25:outlet?half*outlet[1]:0;
        const back=wing?half*h.tip[2]:outlet?half*(outlet[2]-.32): -half*.98;
        const x=h.x+lateral*right.x+vertical*up.x+back*forward.x+age*(wind?.windX??0);
        const z=h.z+lateral*right.z+vertical*up.z+back*forward.z+age*(wind?.windZ??0);
        const alt=floor?h.floor+.30+age*.89:h.alt+lateral*right.y+vertical*up.y+back*forward.y;
        const mark=project({x,z,alt},cam,v);
        if(mark.depth<2){last=null;continue;}
        if((wing||outlet)&&jet&&i===0&&age<.08){
          const [ax,ay,az]=jet.viewAxes,[u,y,f]=wing?h.tip:outlet;
          mark.x=jet.x+jet.span*.5*(u*side*ax[0]+y*ay[0]+f*az[0]);
          mark.y=jet.y+jet.span*.5*(u*side*ax[1]+y*ay[1]+f*az[1]);
        }
        if(last&&Math.abs(last.x-mark.x)<v.w*.68&&Math.abs(last.y-mark.y)<v.h*.90){
          const k=saturate(1-speed);
          const intensity=opacity*(type==="leak"?1.55:h[type])*k*k*(wing?.62:floor?.38:smoke?.72:.49);
          if(intensity<.008){last=mark;continue;}
          const w=scale*width*(1+speed*2.2)*clamp(40/mark.depth,.4,2);
          c.beginPath();c.moveTo(last.x,last.y);c.lineTo(mark.x,mark.y);
          c.strokeStyle=colour;
          if(!compact){c.globalAlpha=.32*intensity;c.lineWidth=w*2.7;c.stroke();}
          c.globalAlpha=intensity;c.lineWidth=w;c.stroke();
        }
        last=mark;
      }
    };
    for(const side of [-1,1]){
      path('leak',side,'#c0f5ff',3.4,2.7,[.39,-.04,-.32]);
      path('vapour',side,p.nightLighting?'#a4cde7':'#effcff',1.88,.86);
      path('wash',side,p.ground?'#ffd691':'#ccf4fa',4.4,.96);
    }
    for(const outlet of engineOutlets(p.modelId)){
      path('cold',1,p.nightLighting?'#9abce0':'#ffffff',2.7,2.15,outlet);
    }
    path('smoke',0,'#3c3d46',6.8,2.1);
    c.restore();
  }
}
