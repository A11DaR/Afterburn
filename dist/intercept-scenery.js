import {cameraAxes,clamp} from './geometry.js?v=camera-4';

const numeralBars=[[.13,.89,.87,1],[.86,.55,1,.91],[.86,.09,1,.45],[.13,0,.87,.11],
  [0,.09,.14,.45],[0,.55,.14,.91],[.13,.45,.87,.55]];
const numeralMasks=[63,6,91,79,102,109,125,7,127,111];
export function paintNumber(slab,number,x,z,size,colour,reversed=false){
  const digits=String(number),direction=reversed?-1:1;
  for(const [i,digit] of [...digits].entries()){
    const left=(i-(digits.length-1)/2)*1.26-.5,mask=numeralMasks[digit];
    for(const [j,[u,v,w,h]] of numeralBars.entries()){
      if(!(mask&(1<<j)))continue;
      const x0=x+direction*size*(left+u),x1=x+direction*size*(left+w);
      const z0=z+direction*size*1.6*(v-.5),z1=z+direction*size*1.6*(h-.5);
      slab(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1),colour);
    }
  }
}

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
  slab(-half-width*.14,-width*.35,half+width*.14,length+width*.35,'#857e6f');
  slab(-width*1.72,length*.22,-half,length*.59,'#747a78');
  slab(half,length*.13,width*1.39,length*.38,'#7c807a');
  slab(-half,0,half,length,'#505960');
  slab(-half,0,-half+width*.045,length,'#5e686b');
  slab(half-width*.045,0,half,length,'#5e686b');
  const panels=clamp(Math.round(length/width),8,28),spacing=length/panels;
  for(let i=0;i<panels;i++){
    const z=i*spacing;
    if(i%2)slab(-half+width*.046,z,half-width*.046,z+spacing,'#555e64');
    slab(-half,z,half,z+Math.min(.14,spacing*.03),'#454f55');
    const x=Math.sin(i*2.63)*half*.81;
    slab(x,z+spacing*.29,x+width*.10,z+spacing*.40,i%3?'#5b6469':'#4d565d');
  }
  for(const sign of [-1,1]){
    const side=sign*width*.465;
    slab(side-width*.009,0,side+width*.009,length,'#cdd0c3');
    slab(sign*width*.108-width*.012,length*.06,sign*width*.108+width*.012,length*.36,'#494c50');
    for(const start of [.075,.21,.65,.84]){
      const x=sign*width*(.104+start*.085);
      slab(x-width*.022,length*start,x+width*.014,length*(start+.070),'#41464e');
    }
    for(const z of [length*.024,length*.937]){
      for(let j=0;j<4;j++){
        const x=sign*width*(.091+j*.087);
        slab(x-width*.017,z,x+width*.017,z+length*.035,'#e0decd');
      }
    }
  }
  paintNumber(slab,36,0,length*.118,width*.145,'#dbddcd');
  paintNumber(slab,18,0,length*.878,width*.145,'#dbddcd',true);
  for(let z=length*.19;z<length*.81;z+=spacing*.76){
    slab(-width*.012,z,width*.012,z+spacing*.33,'#d7dbcf');
  }
  for(let z=spacing*.37;z<length;z+=spacing*.62){
    for(const side of [-1,1]){
      const x=side*width*.533;
      const tone=z<length*.12?'#a7e0c4':z>length*.88?'#dda890':'#d9d3b3';
      slab(x-width*.025,z-width*.01,x+width*.025,z+width*.039,'#636b65');
      slab(x-width*.009,z,x+width*.009,z+width*.021,tone);
    }
  }
  for(const z of [length*.22,length*.72]){
    for(const side of [-1,1]){
      const x=side*width*.242;
      slab(x-width*.027,z,x+width*.027,z+length*.026,'#d8dbcd');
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
    const x=view.cx+p.x*scale,y=view.cy-p.y*scale;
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
