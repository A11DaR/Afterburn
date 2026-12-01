// Original low-poly sprites. X runs outwards along the right wing, Y up, Z forward.
const BODY=0,WING=1,FLAP=2,BURNER=3,ENGINE_FIRE=4,CORE=5;
const round=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const box=[[1,.48],[.78,1],[-.78,1],[-1,.48],[-1,-.63],[-.67,-1],[.67,-1],[1,-.63]];
const cap=(x,low,high)=>Math.max(low,Math.min(x,high));
const lerp=(a,b,t)=>a+(b-a)*t;

const designs={
  mig25:{skin:'adc0bf',shadow:'697f8a',light:'d4d7c8',accent:'be6658',nose:'5c6e73',
    body:[[1.73,.012,.014,.025],[1.45,.063,.078,.026],[1.14,.097,.115,.033],[.79,.139,.135,.032],
      [.35,.242,.132,.025],[-.43,.27,.15,.014],[-.92,.24,.135,0],[-1.11,.20,.10,0]],
    wing:[[.20,.62],[.40,.49],[1,-.24],[.985,-.49],[.20,-.61]],
    tail:[[.20,-.69],[.33,-.74],[.63,-1.11],[.61,-1.24],[.20,-1.07]],
    fin:[.21,.13,-.57,.51,-1.01,-1.18,-1.10],motor:[.19,.166,.68,-1.18],canopy:[.72,1.08,.091,.109]},
  f15c:{skin:'859ba9',shadow:'566e83',light:'c4cbd0',accent:'d7ac69',nose:'aab8bc',
    body:[[1.57,.012,.016,.027],[1.29,.061,.084,.027],[.96,.104,.123,.039],[.54,.129,.135,.056],
      [.16,.219,.124,.045],[-.43,.24,.122,.019],[-.91,.191,.097,.012],[-1.05,.146,.069,0]],
    wing:[[.155,.73],[.42,.41],[.98,-.11],[1,-.18],[.96,-.48],[.155,-.50]],
    tail:[[.15,-.59],[.28,-.67],[.635,-.96],[.58,-1.225],[.18,-1.10]],
    fin:[.18,.14,-.50,.49,-.80,-1.07,-1.02],motor:[.146,.121,.70,-1.12],canopy:[.42,1.05,.115,.133]},
  escort:{skin:'8fa8b4',shadow:'536e84',light:'c9d2ce',accent:'638aa0',nose:'d9d4c1',
    body:[[1.48,.013,.016,0],[1.21,.055,.076,.013],[.89,.089,.10,.040],[.52,.118,.123,.054],
      [.16,.193,.13,.040],[-.42,.203,.108,.024],[-.82,.133,.084,.014],[-1.28,.032,.043,0]],
    wing:[[.15,.62],[.37,.35],[.98,-.19],[1,-.36],[.16,-.51]],
    tail:[[.14,-.56],[.39,-.66],[.65,-.91],[.59,-1.10],[.15,-.95]],
    fin:[.245,.19,-.47,.47,-.81,-1.06,-.95],motor:[.211,.107,.30,-1.04],canopy:[.39,.97,.11,.14]},
  bomber:{skin:'a39e90',shadow:'666a6a',light:'d4c9ac',accent:'d3a26b',nose:'bcb8a9',
    body:[[1.03,.024,.038,.024],[.86,.072,.10,.043],[.64,.11,.135,.043],[.28,.124,.143,.045],
      [-.36,.121,.135,.045],[-.72,.083,.093,.05],[-1.02,.025,.048,.048]],
    wing:[[.09,.39],[.45,.24],[.80,-.025],[1,-.16],[.99,-.235],[.55,-.24],[.09,-.18]],
    tail:[[.045,-.66],[.16,-.70],[.41,-.89],[.40,-.98],[.06,-.88]]}
};

const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const colourCache=new Map();
function palette(hex){
  if(colourCache.has(hex))return colourCache.get(hex);
  const raw=parseInt(hex,16),ramp=[];
  for(let i=0;i<8;i++){
    const level=.70+.060*i;
    const [r,g,b]=[raw>>16,(raw>>8)&255,raw&255].map(v=>Math.min(255,Math.round(v*level)));
    ramp.push(littleEndian?(r|g<<8|b<<16|255<<24)>>>0:(r<<24|g<<16|b<<8|255)>>>0);
  }
  colourCache.set(hex,ramp);return ramp;
}

function makeMesh(id){
  const design=designs[id],verts=[],faces=[],seen=new Map();
  const vertex=(p,part)=>{
    const key=part+'|'+p.map(v=>Math.round(v*100000)).join(',');
    if(!seen.has(key)){seen.set(key,verts.length);verts.push([...p,part]);}
    return seen.get(key);
  };
  function face(points,hex,part=BODY,out=[0,1,0]){
    const [a,b,c]=points,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const sign=nx*out[0]+ny*out[1]+nz*out[2]<0?-1:1;
    const normal=sign/(Math.hypot(nx,ny,nz)||1);nx*=normal;ny*=normal;nz*=normal;
    faces.push({points:points.map(p=>vertex(p,part)),ramp:palette(hex),normal:[nx,ny,nz],part});
  }
  const ring=(x,y,z,rx,ry,section=round)=>section.map(([u,v])=>[x+rx*u,y+ry*v,z]);
  function loft(rings,hex,part=BODY){
    for(let n=1;n<rings.length;n++){
      const a=rings[n-1],b=rings[n];
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length,angle=(i+.5)*Math.PI*2/a.length;
        face([a[i],a[j],b[j],b[i]],hex,part,[Math.cos(angle),Math.sin(angle),0]);
      }
    }
  }
  const panel=(side,outline,y,hex,part=BODY)=>face(outline.map(([x,z])=>[side*x,y,z]),hex,part);
  function plate(side,outline,y,thickness,hex,part=BODY){
    const top=outline.map(([x,z])=>[side*x,y,z]),base=top.map(([x,y,z])=>[x,y-thickness,z]);
    face(top,hex,part);face(base,design.shadow,part,[0,-1,0]);
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length;
      face([top[i],top[j],base[j],base[i]],i<2?design.light:design.shadow,part,[side*(outline[i][1]-outline[j][1]),0,0]);
    }
  }
  function fin(x,cant,shape){
    for(const hand of [-1,1]){
      const skin=hand=>shape.map(([y,z])=>[x+(Math.sign(x)||1)*cant*y+hand*.009,y,z]);
      const surface=skin(hand);face(surface,hand>0?design.skin:design.shadow,BODY,[hand,0,0]);
      const tip=shape.slice(1,3),band=[[lerp(shape[0][0],tip[0][0],.72),lerp(shape[0][1],tip[0][1],.72)],...tip,
        [lerp(shape[3][0],tip[1][0],.72),lerp(shape[3][1],tip[1][1],.72)]];
      face(band.map(([y,z])=>[x+(Math.sign(x)||1)*cant*y+hand*.011,y,z]),design.accent,BODY,[hand,0,0]);
      const finMark=(height,chord)=>{
        const [y0,z0]=shape[0],[y1,z1]=shape[1],front=lerp(z0,z1,height),back=lerp(shape[3][1],shape[2][1],height);
        const h=lerp(y0,y1,height);return [x+(Math.sign(x)||1)*cant*h+hand*.012,h,lerp(front,back,chord)];
      };
      face([[.38,.26],[.54,.18],[.50,.48],[.64,.40],[.38,.77],[.43,.51]].map(([h,ch])=>finMark(h,ch)),design.light,BODY,[hand,0,0]);
      if(hand===1){
        const other=skin(-1);
        for(let i=0;i<surface.length;i++){
          const j=(i+1)%surface.length;face([surface[i],surface[j],other[j],other[i]],design.light);
        }
      }
    }
  }
  function pod(cx,cy,front,back,width,tall,rectangular){
    const intake=ring(cx,cy,front,width,tall,rectangular?box:round);
    const aft=ring(cx,cy,back,width*.86,tall*.86);
    loft([intake,ring(cx,cy,front-.11,width*1.04,tall*1.06,rectangular?box:round),
      ring(cx,cy,back+.20,width,tall),aft],design.skin);
    face(intake,design.light,BODY,[0,0,1]);face(ring(cx,cy,front+.003,width*.83,tall*.76,rectangular?box:round),'293b47',BODY,[0,0,1]);
    const casing=(z,f)=>ring(cx,cy,back+z,width*f,tall*f);
    if(id!=='bomber'){
      const steel=id==='mig25'?'879390':'687d89';
      loft([casing(.355,1.04),casing(.27,1.022),casing(.188,1.003)],steel);
      loft([casing(.274,1.032),casing(.241,1.029)],'596b74');
    }
    loft([casing(.188,1.003),casing(.065,.918),aft],'6a7378');
    loft([casing(.058,.917),casing(.033,.899)],'9da29a');
    face(aft,'35424c',BODY,[0,0,-1]);face(ring(cx,cy,back-.006,width*.64,tall*.61),'6e625d',BODY,[0,0,-1]);
    face(ring(cx,cy,back-.009,width*.33,tall*.31),'d38964',CORE,[0,0,-1]);
  }

  const hull=design.body.map(([z,rx,ry,y])=>ring(0,y,z,rx,ry));
  loft(hull.slice(0,3),design.nose);loft(hull.slice(2),design.skin);
  face(hull.at(-1),design.shadow,BODY,[0,0,-1]);
  // Follow the faceted top of the hull so the access panels and spine stay in place in a roll.
  function hullTop(fraction,z){
    const stations=design.body;let front=stations[0],back=stations.at(-1);
    for(let i=1;i<stations.length;i++)if(z>=stations[i][0]){front=stations[i-1];back=stations[i];break;}
    const t=cap((front[0]-z)/(front[0]-back[0]),0,1),rx=lerp(front[1],back[1],t),ry=lerp(front[2],back[2],t);
    const side=Math.abs(fraction),contour=side<=.7071?1-side*.4142:(1-side)*2.4142;
    return [fraction*rx,lerp(front[3],back[3],t)+ry*contour+.006,z];
  }
  const dorsal=(points,hex)=>face(points.map(([fraction,z])=>hullTop(fraction,z)),hex);
  for(const s of [-1,1]){
    dorsal([[s*.09,.36],[s*.38,.22],[s*.31,-.42],[s*.09,-.66]],design.shadow);
    dorsal([[s*.10,.29],[s*.27,.20],[s*.22,-.41],[s*.10,-.53]],design.skin);
    for(const z of [.06,-.08,-.22]){
      dorsal([[s*.45,z],[s*.70,z-.018],[s*.69,z-.048],[s*.44,z-.028]],design.shadow);
    }
  }
  for(const s of [-1,1]){
    if(id==='bomber'){
      plate(s,design.wing,.041,.045,design.skin);
      panel(s,[[.13,.345],[.43,.215],[.77,-.046],[.95,-.165],[.90,-.16],[.42,.185],[.13,.304]],.045,design.light);
      panel(s,[[.22,-.09],[.75,-.126],[.91,-.181],[.55,-.217],[.22,-.16]],.046,design.shadow);
      for(const [x,z] of [[.33,.26],[.59,.102]]){
        plate(s,[[x-.032,z+.01],[x+.026,z+.01],[x+.026,z-.27],[x-.025,z-.28]],-.015,.08,design.shadow);
        pod(s*x,-.13,z,z-.39,.055,.058,false);
      }
    }else{
      const wing=design.wing,root=wing.at(-1),tip=wing.at(-2);
      const hingeRoot=[root[0],root[1]+.135],hingeTip=[tip[0],tip[1]+.082];
      plate(s,[...wing.slice(0,-2),hingeTip,hingeRoot],.035,.035,design.skin,s*WING);
      plate(s,[hingeRoot,hingeTip,tip,root],.034,.023,design.shadow,s*FLAP);
      const [rx,rz]=wing[0],leadingTip=wing.at(-3);
      const front=(t,offset)=>[lerp(rx,leadingTip[0],t),lerp(rz,leadingTip[1],t)-offset];
      panel(s,[front(.05,.022),front(.98,.010),front(.92,.032),front(.06,.060)],.039,design.light,s*WING);
      const wingPanel=(coords,hex)=>{
        panel(s,coords.map(([t,chord])=>[lerp(rx,leadingTip[0],t),lerp(lerp(rz,leadingTip[1],t),lerp(hingeRoot[1],hingeTip[1],t),chord)]),.041,hex,s*WING);
      };
      if(id==='mig25'){
        wingPanel([[.11,.34],[.61,.345],[.66,.405],[.14,.36]],'73878b');
        wingPanel([[.39,.31],[.40,.33],[.41,.94],[.397,.95]],'839599');
        const stencil=[[0,-.089],[.021,-.021],[.075,-.018],[.033,.017],[.047,.063],[0,.033],[-.046,.063],[-.031,.017],[-.073,-.018],[-.020,-.022]];
        wingPanel(stencil.map(([u,v])=>[.60+u,.59+v]),design.accent);
      }else{
        wingPanel([[.04,.45],[.30,.26],[.46,.39],[.57,.36],[.69,.55],[.51,.59],[.38,.51],[.22,.70],[.07,.65]],
          id==='escort'?'61879c':'728a9c');
        wingPanel([[.33,.79],[.52,.68],[.65,.71],[.75,.65],[.72,.80],[.51,.87]],id==='escort'?'a9bdc2':'a2b3bb');
      }
      const markZ=lerp(rz,leadingTip[1],.86)-.09;
      panel(s,[[.855,markZ+.043],[.925,markZ-.020],[.926,markZ-.079],[.854,markZ-.015]],.043,design.accent,s*WING);
      if(id==='escort'){
        plate(s,[[.10,.74],[.23,.69],[.43,.47],[.42,.40],[.13,.42]],.065,.024,design.light);
        plate(s,[[.12,.72],[.23,.46],[.34,.27],[.30,-.37],[.14,-.38]],.067,.045,design.skin);
      }
      if(id==='f15c'){
        panel(s,[[.14,.77],[.32,.56],[.35,.46],[.18,.56]],.154,'b4bfbe');
      }
      const [cx,width,frontZ,backZ]=design.motor;
      pod(s*cx,-.033,frontZ,backZ,width,width*.92,id!=='escort');
      const nozzle=(z,wx,hy)=>ring(s*cx,-.033,z,wx*width,hy*width);
      loft([nozzle(backZ-.012,.63,.61),nozzle(backZ-.216,.45,.44),nozzle(backZ-.57,.012,.015)],'f2a66f',BURNER);
      loft([nozzle(backZ-.016,.34,.33),nozzle(backZ-.24,.26,.24),nozzle(backZ-.44,.01,.01)],'ffdea0',BURNER);
      if(s>0){
        loft([ring(cx,.02,backZ-.016,.10,.10),ring(cx+.055,.105,backZ-.35,.15,.10),
          ring(cx+.09,.15,backZ-.72,.025,.034)],'d66a42',ENGINE_FIRE);
        loft([ring(cx+.06,.106,backZ-.33,.072,.065),ring(cx+.085,.14,backZ-.58,.026,.031)],'ffca74',ENGINE_FIRE);
      }
      const [x,cant,rootZ,topY,topFront,topBack,rearZ]=design.fin;
      fin(s*x,cant,[[.055,rootZ],[topY,topFront],[topY*.99,topBack],[.055,rearZ]]);
    }
    plate(s,design.tail,id==='bomber'?.075:.028,.033,design.skin);
  }
  if(id==='bomber'){
    fin(0,0,[[.073,-.42],[.46,-.81],[.45,-.985],[.065,-.96]]);
    lofthouse(.655,.882,.115,.064,.11);
  }else{
    const [rear,front,width,tall]=design.canopy;
    lofthouse(rear,front,width,tall,.115);
  }
  function lofthouse(rear,front,width,tall,floor){
    const stations=[[front,.31,.16],[lerp(rear,front,.78),.82,.83],[lerp(rear,front,.50),1,1],
      [lerp(rear,front,.46),1,.99],[lerp(rear,front,.18),.81,.80],[rear,.39,.20]];
    const arc=([z,rx,ry],i)=>{const a=i*Math.PI/5;return [width*rx*Math.cos(a),floor+tall*ry*Math.sin(a),z];};
    const glass=['435b70','708c9a','a4bec0','577a8e','334f65'];
    for(let j=1;j<stations.length;j++)for(let i=0;i<5;i++){
      face([arc(stations[j-1],i),arc(stations[j-1],i+1),arc(stations[j],i+1),arc(stations[j],i)],
        j===3?design.shadow:glass[i],BODY,[Math.cos((i+.5)*Math.PI/5),Math.sin((i+.5)*Math.PI/5),0]);
    }
  }
  return {design,verts,faces};
}

const meshCache=new Map(),buffers=new Map();
function mesh(id){
  if(!meshCache.has(id))meshCache.set(id,makeMesh(id));
  return meshCache.get(id);
}
function surface(ctx,unit){
  if(buffers.has(unit))return buffers.get(unit);
  const size=Math.ceil(unit*4.55)+4;
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(size,size):
    ctx.canvas.ownerDocument?ctx.canvas.ownerDocument.createElement('canvas'):new ctx.canvas.constructor(size,size);
  canvas.width=size;canvas.height=size;
  const context=canvas.getContext('2d'),image=context.createImageData(size,size);
  const buffer={size,unit,canvas,context,image,rgba:new Uint32Array(image.data.buffer),depth:new Float32Array(size*size)};
  buffers.set(unit,buffer);return buffer;
}
function triangle(buf,a,b,c,colour){
  const {size,depth,rgba}=buf;
  const abx=b[0]-a[0],aby=b[1]-a[1],acx=c[0]-a[0],acy=c[1]-a[1],area=abx*acy-aby*acx;
  if(Math.abs(area)<.03)return;
  const left=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),right=Math.min(size-1,Math.floor(Math.max(a[0],b[0],c[0])-.5));
  const top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),bottom=Math.min(size-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));
  const sign=Math.sign(area),bcx=c[0]-b[0],bcy=c[1]-b[1];
  const dzU=((b[2]-a[2])*acy-(c[2]-a[2])*aby)/area,dzV=(abx*(c[2]-a[2])-acx*(b[2]-a[2]))/area;
  for(let y=top;y<=bottom;y++){
    const x=left+.5,v=y+.5;
    let e0=((v-a[1])*abx-(x-a[0])*aby)*sign,e1=((v-b[1])*bcx-(x-b[0])*bcy)*sign,e2=((x-c[0])*acy-(v-c[1])*acx)*sign;
    let z=a[2]+(x-a[0])*dzU+(v-a[1])*dzV,index=y*size+left;
    for(let i=left;i<=right;i++,index++,e0-=aby*sign,e1-=bcy*sign,e2+=acy*sign,z+=dzU){
      if(e0>=-1e-5&&e1>=-1e-5&&e2>=-1e-5&&z>=depth[index]-.00002){depth[index]=z;rgba[index]=colour;}
    }
  }
}
const edgeInk=palette('344650')[3];
function paint(ctx,model,x,y,span,aspect,elevation,screenBank,opts={},fit=false){
  if(!(span>0))return;
  const unit=span<26?14:span<55?29:span<95?42:66,buf=surface(ctx,unit),center=buf.size/2;
  const ca=Math.cos(aspect),sa=Math.sin(aspect),ce=Math.cos(elevation),se=Math.sin(elevation);
  const cr=Math.cos(opts.bank||0),sr=Math.sin(opts.bank||0),cp=Math.cos(opts.attitude||0),sp=Math.sin(opts.attitude||0);
  const cs=Math.cos(screenBank),sn=Math.sin(screenBank),wing=model.design.wing;
  const lost=opts.wingLoss?.side,age=opts.wingLoss?.age||0;
  const bend=(opts.flapAngle||0)*Math.PI/180,cb=Math.cos(bend),sb=Math.sin(bend);
  const power=cap(((opts.throttle??400)-210)/546,0,1);
  const flicker=opts.reduced?0:Math.sin(Math.floor((opts.time||0)*12)*2.1);
  const flame=.80+power*.33+flicker*.087,tailZ=model.design.motor?.[3];
  const hide=part=>(part===BURNER&&!opts.boost)||(part===ENGINE_FIRE&&!opts.onFire)||
    (part===CORE&&opts.powered===false)||(lost&&age>1.3&&(part===lost*WING||part===lost*FLAP));
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  const points=model.verts.map(([u,h,z,part])=>{
    if(hide(part))return null;
    if(Math.abs(part)===FLAP&&bend){
      const root=wing.at(-1),tip=wing.at(-2);
      const hinge=lerp(root[1]+.135,tip[1]+.082,(Math.abs(u)-root[0])/(tip[0]-root[0]));
      const dz=z-hinge;z=hinge+dz*cb;h+=dz*sb;
    }
    if(lost&&(part===lost*WING||part===lost*FLAP)){
      const tm=opts.reduced?.23:age,twist=lost*tm*3.1,off=u-lost*.53;
      u=lost*(.57+tm*.67)+off*Math.cos(twist)+h*Math.sin(twist);
      h=h*Math.cos(twist)-off*Math.sin(twist)+.10*tm-.56*tm*tm;z-=tm*.63;
    }
    if(part===BURNER||part===ENGINE_FIRE)z=tailZ+(z-tailZ)*flame;
    const lateral=cr*u+sr*h,up=cr*h-sr*u;
    const height=up*cp+z*sp,forward=z*cp-up*sp,across=lateral*ca+forward*sa,along=forward*ca-lateral*sa;
    const vertical=-height*ce-along*se;
    const px=center+unit*(cs*across-sn*vertical),py=center+unit*(sn*across+cs*vertical);
    l=Math.min(l,px);r=Math.max(r,px);t=Math.min(t,py);b=Math.max(b,py);
    return [px,py,height*se-along*ce];
  });
  buf.depth.fill(-Infinity);buf.rgba.fill(0);
  for(const face of model.faces){
    if(hide(face.part))continue;
    const [nx,ny,nz]=face.normal,side=nx*cr+ny*sr,up=ny*cr-nx*sr;
    const vertical=up*cp+nz*sp,along=nz*cp-up*sp;
    const light=-(side*ca+along*sa)*.39+vertical*.82-(along*ca-side*sa)*.24;
    const shade=face.part===BURNER||face.part===ENGINE_FIRE||face.part===CORE?6:cap(Math.round(3.6+3.4*light),0,7);
    const ids=face.points;
    for(let i=2;i<ids.length;i++)triangle(buf,points[ids[0]],points[ids[i-1]],points[ids[i]],face.ramp[shade]);
  }
  l=cap(Math.floor(l)-2,1,buf.size-2);r=cap(Math.ceil(r)+2,1,buf.size-2);
  t=cap(Math.floor(t)-2,1,buf.size-2);b=cap(Math.ceil(b)+2,1,buf.size-2);
  for(let yy=t;yy<=b;yy++)for(let index=yy*buf.size+l,end=yy*buf.size+r;index<=end;index++){
    if(!buf.rgba[index]&&(Number.isFinite(buf.depth[index-1])||Number.isFinite(buf.depth[index+1])||
      Number.isFinite(buf.depth[index-buf.size])||Number.isFinite(buf.depth[index+buf.size])))buf.rgba[index]=edgeInk;
  }
  const w=r-l+1,h=b-t+1;
  buf.context.putImageData(buf.image,0,0,l,t,w,h);
  const factor=fit?Math.min(span/w,(ctx.canvas.height-4)/h):span/(unit*2);
  const ox=fit?-w/2:l-center,oy=fit?-h/2:t-center;
  ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.drawImage(buf.canvas,l,t,w,h,Math.round(x+ox*factor),Math.round(y+oy*factor),Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)));
  ctx.restore();
}

export function drawInterceptorJet(ctx,opts,aircraftId){
  const aspect=(opts.rear?Math.PI:0)+(opts.slip||0);
  paint(ctx,mesh(aircraftId==='f15c'?'f15c':'mig25'),opts.x,opts.y,opts.span,aspect,.50,0,opts);
}

// Aspect zero shows the tail. Elevation is positive when looking down on the wings.
export function drawInterceptContact(ctx,x,y,size,aspect,bank,role,elevation=0){
  paint(ctx,mesh(role==='bomber'?'bomber':'escort'),x,y,size,aspect,elevation,bank);
}

export function drawAircraftCard(ctx,aircraftId){
  const {width,height}=ctx.canvas;ctx.clearRect(0,0,width,height);
  paint(ctx,mesh(aircraftId==='f15c'?'f15c':'mig25'),width*.5,height*.5,width-5,1.08,.75,-.12,{},true);
}
