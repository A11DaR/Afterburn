import {cameraAxes,clamp} from './geometry.js?v=camera-4';

// Coordinates in the airport mesh are relative to the near threshold, facing +z.
function makeAirfield(length,width){
  const ground=[],buildings=[],half=width/2;
  const slab=(x0,z0,x1,z1,colour)=>ground.push({colour,points:[[x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1]]});
  const box=(x,z,w,d,bottom,top,palette)=>{
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*w/2,z+v*d/2]);
    const at=(i,y)=>[corners[i][0],y,corners[i][1]];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      buildings.push({colour:palette[i],points:[at(i,bottom),at(j,bottom),at(j,top),at(i,top)]});
    }
    buildings.push({colour:palette[4],points:corners.map((_,i)=>at(i,top))});
  };
  slab(-half-width*.09,-width*.30,half+width*.09,length+width*.30,'#918976');
  slab(-width*1.72,length*.22,-half,length*.59,'#727473');
  slab(half,length*.13,width*1.39,length*.38,'#85827a');
  slab(-half,0,half,length,'#53575c');
  const panels=clamp(Math.round(length/width),8,28),spacing=length/panels;
  for(let i=0;i<panels;i++){
    const z=i*spacing;
    if(i%2)slab(-half,z,half,z+spacing,'#575b60');
    slab(-half,z,half,z+Math.min(.2,spacing*.055),'#4a4e52');
    const x=Math.sin(i*2.63)*half*.83;
    slab(x,z+spacing*.28,x+width*.093,z+spacing*.37,i%3?'#616466':'#474d54');
  }
  for(const sign of [-1,1]){
    const side=sign*half;
    slab(side-width*.011,0,side+width*.011,length,'#d7cdb5');
    slab(sign*width*.108-width*.012,length*.06,sign*width*.108+width*.012,length*.36,'#494c50');
    for(const start of [.075,.21,.65,.84]){
      const x=sign*width*(.104+start*.085);
      slab(x-width*.022,length*start,x+width*.014,length*(start+.070),'#41464e');
    }
    for(const z of [length*.025,length*.93]){
      for(let j=0;j<4;j++){
        const x=sign*width*(.13+j*.078);
        slab(x-width*.015,z,x+width*.015,z+length*.042,'#d9d4bf');
      }
    }
  }
  for(let z=spacing;z<length-spacing*.83;z+=spacing){
    slab(-width*.016,z,width*.016,z+spacing*.43,'#e1ddc8');
    for(const side of [-1,1]){
      const x=side*width*.533;
      slab(x-width*.010,z,x+width*.010,z+width*.035,'#edc68d');
    }
  }
  const concrete=['#a59b88','#797b78','#777d7c','#88867b','#b0aa96'];
  const glass=['#51767d','#385864','#405967','#68868a','#84969a'];
  const roof=['#66676a','#55555b','#565960','#707076','#adb2a5'];
  const towerX=width*.99,towerZ=length*.26;
  box(towerX,towerZ,width*.15,width*.16,0,width*.30,concrete);
  box(towerX,towerZ,width*.27,width*.25,width*.30,width*.39,glass);
  box(towerX,towerZ,width*.29,width*.27,width*.39,width*.412,roof);
  box(towerX,towerZ,width*.017,width*.017,width*.412,width*.49,concrete);
  for(const z of [length*.32,length*.50]){
    const x=-width*1.22;
    box(x,z,width*.66,width*.43,0,width*.17,concrete);
    box(x,z,width*.70,width*.47,width*.17,width*.205,roof);
    box(x+width*.331,z,width*.008,width*.31,0,width*.125,glass);
  }
  return {length,width,ground,buildings};
}

const near=.75;
export function fillFace(ctx,view,points,colour){
  const clipped=[];
  let a=points.at(-1);
  for(const b of points){
    if((a.d>=near)!==(b.d>=near)){
      const t=(near-a.d)/(b.d-a.d);
      clipped.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:near});
    }
    if(b.d>=near)clipped.push(b);
    a=b;
  }
  if(clipped.length<3)return;
  ctx.beginPath();
  for(let i=0;i<clipped.length;i++){
    const p=clipped[i],scale=view.f/p.d;
    const x=Math.round(view.cx+p.x*scale),y=Math.round(view.cy-p.y*scale);
    if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
  }
  ctx.closePath();ctx.fillStyle=colour;ctx.fill();
}

let mesh;
export function drawRunway(ctx,view,cam,strip){
  if(!strip)return;
  const {length,width}=strip,dx=strip.x-cam.x,dy=strip.alt-cam.alt,dz=strip.z-cam.z;
  const distance=Math.hypot(dx,dy,dz+clamp(-dz,0,length));
  if(distance>=690||dy>1)return;
  if(!mesh||mesh.length!==length||mesh.width!==width)mesh=makeAirfield(length,width);
  const {right,up,forward}=cameraAxes(cam);
  const transform=([x,y,z])=>{
    x+=dx;y+=dy;z+=dz;
    return {x:x*right.x+y*right.y+z*right.z,y:x*up.x+y*up.y+z*up.z,d:x*forward.x+y*forward.y+z*forward.z};
  };
  ctx.save();
  ctx.globalAlpha*=clamp((690-distance)/340,0,1);
  for(const {points,colour} of mesh.ground)fillFace(ctx,view,points.map(transform),colour);
  const facades=mesh.buildings.map(face=>{
    const points=face.points.map(transform);
    return {points,colour:face.colour,depth:points.reduce((d,p)=>d+p.d,0)/points.length};
  }).sort((a,b)=>b.depth-a.depth);
  for(const {points,colour} of facades)fillFace(ctx,view,points,colour);
  ctx.restore();
}

export function drawStratosphere(ctx,view,cam,metres){
  if(!(metres>12000))return;
  const t=clamp((metres-12000)/13000,0,1);
  const {right,up,forward}=cameraAxes(cam);
  // The world vertical on each screen ray is affine in screen x and y. Align
  // the haze band with that plane, including side-on and inverted attitudes.
  const ax=right.y,ay=-up.y,slope=ax*ax+ay*ay;
  const zenith='rgba(8,24,55,.55)',lower='rgba(144,166,184,.16)';
  let tint=forward.y>0?zenith:lower;
  if(slope>.0025){
    const offset=elevation=>view.f*(elevation-forward.y)/slope;
    const start=offset(-.8),end=offset(.8);
    tint=ctx.createLinearGradient(view.cx+ax*start,view.cy+ay*start,view.cx+ax*end,view.cy+ay*end);
    tint.addColorStop(0,lower);
    tint.addColorStop(.41,'rgba(169,184,193,.20)');
    tint.addColorStop(.5,'rgba(191,205,202,.29)');
    tint.addColorStop(.55,'rgba(80,113,151,.21)');
    tint.addColorStop(.77,'rgba(29,55,98,.38)');
    tint.addColorStop(1,zenith);
  }
  ctx.save();ctx.globalAlpha*=t*t*(3-2*t);
  ctx.fillStyle=tint;ctx.fillRect(0,0,view.w,view.h);ctx.restore();
}
