import {fleetModels,fleetOutline} from './fleet-models.js?v=felon-65';
import {duct,paintFin,paintWing,airframeFinish} from './fleet-detail.js?v=felon-65';
import {drawEngineExhaust,drawNightNavigation} from './night-art.js?v=fleet-51';
import {axesFor,cameraAxes,cross,dot,unit} from './geometry.js?v=camera-4';
import {missileStations} from './missile-stores.js?v=felon-65';
import {missileFacets} from './missile-art.js?v=missiles-9';

// Original low-poly sprites. X runs outwards along the right wing, Y up, Z forward.
const BODY=0,WING=1,FLAP=2,SPEED_BRAKE=3,ENGINE_FIRE=4,NOSE_GEAR=6,MAIN_GEAR=7,TAIL=8,CANOPY=9;
const PYLON=10,STORE=20,BAY_LEFT=30,BAY_RIGHT=31,BAY_DARK=32;
const AILERON=33,ELEVATOR=34,HOOK=35,SLAT=36,SPOILER=37,STABILATOR=38,FOREPLANE=39,SCUFF=40,TEAR=41,PART_LIMIT=TEAR;
const wingPart=part=>part===WING||part===FLAP||part===AILERON||part===SLAT||part===SPOILER||part===SCUFF||part===TEAR;
const round=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const box=[[1,.48],[.78,1],[-.78,1],[-1,.48],[-1,-.63],[-.67,-1],[.67,-1],[1,-.63]];
const cap=(x,low,high)=>Math.max(low,Math.min(x,high));
const lerp=(a,b,t)=>a+(b-a)*t;

const designs={
  ...fleetModels,
  bomber:{skin:'9e9d8d',shadow:'535e62',light:'cdc9ab',accent:'c1925e',nose:'a5aa9d',
    body:[[1.22,.017,.03,-.008],[1.06,.08,.102,.018],[.87,.125,.152,.036],[.62,.147,.165,.045],
      [.10,.15,.166,.043],[-.43,.128,.128,.050],[-.85,.075,.09,.068],[-1.11,.025,.040,.072]],
    wing:[[.10,.43],[.44,.37],[.87,.10],[1.32,-.18],[1.31,-.29],[.73,-.26],[.11,-.22]],
    tail:[[.055,-.66],[.18,-.68],[.47,-.91],[.44,-1.04],[.06,-.93]]}
};

// Local plan view digitised from the player-supplied top view. Each wing is
// one rigid assembly rotating about the circular bearing inside its glove.
designs.f14={skin:'a8b3b9',light:'e2e4da',shadow:'5c7181',accent:'ed9c42',nose:'a5aaa4',
  body:[[1.795,.004,.006,.02],[1.738,.029,.028,.023],[1.607,.066,.059,.030],[1.47,.091,.085,.044],
    [1.32,.109,.105,.054],[1.035,.119,.122,.057],[.75,.132,.122,.056],[.53,.152,.117,.052],
    [.28,.211,.108,.042],[.045,.279,.097,.032],[-.25,.285,.092,.03],[-.539,.224,.077,.044],
    [-.81,.165,.074,.04],[-1.052,.128,.045,.045],[-1.235,.081,.027,.039],[-1.272,.062,.015,.037]],
  radomeRings:4,wingLift:.026,wingThickness:.032,sweepPivot:[.452,.066],
  wing:[[.376,.168],[.531,.116],[1.557,-.258],[1.602,-.304],[1.547,-.452],[.524,-.455]],
  tail:[[.225,-.539],[.377,-.648],[.776,-1.025],[.741,-1.215],[.381,-1.166],[.205,-1.050]],
  fin:[.267,.104,-.46,.537,-.84,-1.035,-1.214],finBase:.078,
  motor:[.239,.123,.779,-1.263],motorY:-.051,canopy:[.565,1.34,.108,.132],canopySill:.149,
  gear:{nose:[-.067,.962],main:[-.091,-.192]}};
const bodyLength={f35:1.04,bomber:1.34,f14:1,f16:1.24};
const burnerTone={mig25:'blue',f15c:'orange',f18:'orange',f14:'orange',f16:'orange',f22:'blue',
  su57:'blue',f35:'blue',su27:'orange',su30:'blue',su35:'blue',escort:'blue'};
// Broad paint shapes remain distinct on distant contacts.
const wingPaint={
  f14:['849498','b3beb8'],bomber:['788987','b1b3a3']
};
const glassTints={
  amber:['1e2939','4e4140','885f32','be8039','f2b656','f8d784','d18f43','875637','493742','192b3a'],
  smoke:['202c3c','2c4560','425b68','967e61','d4ba84','bfa27e','867058','465461','223847','1e2734'],
  arctic:['102434','253d51','325972','4a7b8d','82b6ba','accbc7','719498','3b6275','213a50','152b3e'],
  pacific:['0f2134','203852','315674','3f728d','65acbd','92cdd4','6898aa','366581','22405e','142638'],
  blue:['263c4f','385b6e','688e9c','8aa8b1','4d7688','314e63'],
  gold:['303b4a','546062','96876e','c0ac82','786f63','3b4d56'],
  steel:['2b3f48','41636d','7e9ca0','afc1b4','597e87','334d56']
};
const glassTintFor={f15c:'gold',f22:'gold',mig25:'steel',a10:'steel',su25:'steel',f14:'steel'};
// Attachment points in the rendered meshes, in model units.
const flankerGun={x:.16,y:.106,z:.68};
const gunPorts={
  f18:{x:0,y:.144,z:1.13},f14:{x:-.080,y:.043,z:1.17},f16:{x:-.128,y:.106,z:.87},
  f22:{x:.221,y:.125,z:.56},f35:{x:-.216,y:.111,z:.64},
  f15c:{x:.155,y:.105,z:.69},mig25:{x:0,y:-.034,z:1.42},
  su27:flankerGun,su30:flankerGun,su35:flankerGun,su57:flankerGun,
  a10:{x:.037,y:-.062,z:1.247},su25:{x:-.041,y:-.062,z:1.321},
  bomber:{x:0,y:-.078,z:1.105}
};
const smoothRound=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
const chine=[[1,.04],[.84,.57],[.50,.92],[0,1],[-.50,.92],[-.84,.57],[-1,.04],
  [-.82,-.52],[-.48,-.86],[0,-.91],[.48,-.86],[.82,-.52]];

const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const pixel=(r,g,b)=>littleEndian?(r|g<<8|b<<16|255<<24)>>>0:(r<<24|g<<16|b<<8|255)>>>0;
const colourCache=new Map();
function palette(hex){
  if(colourCache.has(hex))return colourCache.get(hex);
  const raw=parseInt(hex,16),day=[],night=[];
  for(let i=0;i<12;i++){
    const level=.59+.060*i;
    const [r,g,b]=[raw>>16,(raw>>8)&255,raw&255].map((v,ch)=>cap(Math.round(v*level+(i-5)*[1.5,.53,-.82][ch]),0,255));
    day.push(pixel(r,g,b));
    const l=r*.21+g*.71+b*.08;
    night.push(pixel(Math.round(r*.345+l*.17),Math.round(g*.36+l*.18+1),Math.round(b*.42+l*.16+4)));
  }
  const ramp={day,night};
  colourCache.set(hex,ramp);return ramp;
}

function meshWriter(){
  const verts=[],faces=[],seen=new Map(),parts=new Set();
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
    parts.add(part);
    faces.push({points:points.map(p=>vertex(p,part)),ramp:palette(hex),normal:[nx,ny,nz],part});
  }
  return {verts,faces,face,parts};
}

function makeMesh(id,distant=false){
  const design=designs[id],{verts,faces,face:writeFace,parts}=meshWriter();
  const custom=!!fleetModels[id];
  const isFlanker=id==='escort'||id==='su27'||id==='su30'||id==='su35',tandem=id==='escort'||id==='su30',bomber=id==='bomber';
  const tomcat=id==='f14',twinSeat=tandem||tomcat;
  const single=id==='f16'||id==='f35',tailFinPart=TAIL;
  const tipRise=design.tipRise??{f14:-.027,bomber:.105}[id]??.025;
  const wingLift=design.wingLift??0,wingThickness=design.wingThickness??.035;
  const wing=design.wing,root=wing.at(-1),tip=bomber?wing[4]:wing.at(-2);
  const halfSpan=Math.max(...wing.map(([x])=>x));
  const kink=design.kink??.22;
  const wingOffset=x=>wingLift+tipRise*(design.kink?Math.max(0,Math.abs(x)-kink):Math.abs(x)-kink)/(halfSpan-kink);
  const hingeRoot=[root[0],root[1]+(design.flapWidths?.[0]??(bomber?.098:.147))],hingeTip=[tip[0],tip[1]+(design.flapWidths?.[1]??(tomcat?.077:bomber?.089:.117))];
  const wingHinge=x=>lerp(hingeRoot[1],hingeTip[1],(x-root[0])/(tip[0]-root[0]));
  const split=bomber?wing.at(-2):[lerp(root[0],tip[0],.57),lerp(root[1],tip[1],.57)];
  const hingeSplit=[split[0],wingHinge(split[0])],wingY=bomber?.074:.035;
  const tail=design.tail,tailHeight=design.tailHeight??(tomcat?-.007:bomber?.102:.034);
  const [tailRootX,tailRootFront]=tail[0];
  const tailTip=tail.reduce((best,p)=>p[0]>best[0]?p:best);
  const tailRootHinge=lerp(tailRootFront,tail.at(-1)[1],.62);
  const tailHinge=x=>lerp(tailRootHinge,tailTip[1]+.063,(x-tailRootX)/(tailTip[0]-tailRootX));
  function tailSection(aft){
    const section=[];
    for(let i=0;i<tail.length;i++){
      const a=tail[i],b=tail[(i+1)%tail.length],u=a[1]-tailHinge(a[0]),v=b[1]-tailHinge(b[0]);
      if(aft?u<=0:u>=0)section.push(a);
      if(u*v<0){const t=u/(u-v);section.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)]);}
    }
    return section;
  }
  const fixedTail=tailSection(false),elevator=tailSection(true);
  function face(points,hex,part=BODY,out=[0,1,0]){
    if(!wingPart(Math.abs(part)))return writeFace(points,hex,part,out);
    const emit=pts=>writeFace(pts.map(([x,y,z])=>[x,y+wingOffset(x),z]),hex,part,out);
    // The A-10 has a dihedral break. Split its skin and paint along the same
    // seam, otherwise the outer panel covers the artwork on the centre panel.
    if(!design.kink)return emit(points);
    const inside=[],outside=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const da=Math.abs(a[0])-kink,db=Math.abs(b[0])-kink;
      if(da<=0)inside.push(a);
      if(da>=0)outside.push(a);
      if(da*db<0){
        const seam=a.map((x,j)=>lerp(x,b[j],da/(da-db)));
        inside.push(seam);outside.push(seam);
      }
    }
    if(inside.length>=3)emit(inside);
    if(outside.length>=3)emit(outside);
  }
  const ring=(x,y,z,rx,ry,section=round)=>section.map(([u,v])=>[x+rx*u,y+ry*v,z]);
  function loft(rings,hex,part=BODY){
    for(let n=1;n<rings.length;n++){
      const a=rings[n-1],b=rings[n];
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length,angle=(i+.5)*Math.PI*2/a.length;
        face([a[i],a[j],b[j],b[i]],Array.isArray(hex)?hex[i%hex.length]:hex,part,[Math.cos(angle),Math.sin(angle),0]);
      }
    }
  }
  const panel=(side,outline,y,hex,part=BODY)=>face(outline.map(([x,z])=>[side*x,y,z]),hex,part);
  function plate(side,outline,y,thickness,hex,part=BODY){
    const top=outline.map(([x,z])=>[side*x,y,z]),base=top.map(([x,y,z])=>[x,y-thickness,z]);
    const underside=design.belly&&(Math.abs(part)===WING||Math.abs(part)===STABILATOR);
    face(top,hex,part);face(base,underside?design.belly:design.shadow,part,[0,-1,0]);
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length;
      face([top[i],top[j],base[j],base[i]],i<2?design.light:design.shadow,part,[side*(outline[i][1]-outline[j][1]),0,0]);
    }
  }
  function fin(x,cant,shape){
    for(const hand of [-1,1]){
      const skin=hand=>shape.map(([y,z])=>[x+(Math.sign(x)||1)*cant*y+hand*.009,y,z]);
      const surface=skin(hand);face(surface,hand>0?design.skin:design.shadow,tailFinPart,[hand,0,0]);
      const finMark=(height,chord,offset=.003)=>{
        const [y0,z0]=shape[0],[y1,z1]=shape[1],front=lerp(z0,z1,height),back=lerp(shape[3][1],shape[2][1],height);
        const h=lerp(y0,y1,height);return [x+(Math.sign(x)||1)*cant*h+hand*(.009+offset),h,lerp(front,back,chord)];
      };
      let height=.003;
      const mark=(shape,color)=>{
        if(custom)height+=.00025;
        face(shape.map(([h,ch])=>finMark(h,ch,height)),color,tailFinPart,[hand,0,0]);
      };
      if(distant)mark([[.81,0],[1,0],[1,1],[.81,1]],design.accent);
      else if(custom)paintFin(id,design,mark);
      else{
        const band=id==='bomber'?.75:.86;
        mark([[band,0],[1,0],[1,1],[band,1]],design.accent);
        // A recessed rudder catches light independently of the fixed fin.
        mark([[.095,.69],[.78,.65],[.84,.96],[.12,.98]],design.shadow);
        mark([[.065,.66],[.74,.61],[.785,.627],[.080,.686]],design.light);
        mark([[.16,.11],[.44,.15],[.44,.27],[.155,.24]],design.shadow);
        mark([[.19,.13],[.225,.133],[.225,.207],[.19,.204]],design.light);
        if(tomcat){
          mark([[.018,0],[.99,0],[.99,.99],[.05,.99]],'243b50');
          mark([[.85,0],[1,0],[1,1],[.85,1]],design.accent);
          mark([[.81,0],[.85,0],[.85,1],[.81,1]],'efe2bb');
          mark([[.08,.72],[.80,.68],[.80,.72],[.08,.77]],'62727a');
          mark([[.13,.09],[.65,.23],[.62,.39],[.76,.66],[.42,.37],[.44,.27]],'f2d394');
          mark([[.26,.16],[.52,.27],[.51,.34],[.32,.25]],design.accent);
          mark([[.10,.15],[.14,.15],[.14,.51],[.10,.51]],'d6ddd9');
        }else{
          mark([[.45,.08],[.65,.04],[.58,.63],[.44,.68]],design.light);
        }
      }
      if(hand===1){
        const other=skin(-1);
        for(let i=0;i<surface.length;i++){
          const j=(i+1)%surface.length;face([surface[i],surface[j],other[j],other[i]],design.light,TAIL);
        }
      }
    }
    if(id==='f15c'){
      const [y,z]=shape[1],aft=shape[2][1],cx=x+Math.sign(x)*cant*y;
      const radius=x<0?.023:.013,front=z+(x<0?.048:.022);
      loft([ring(cx,y,front,radius*.38,radius*.38),ring(cx,y,z-.008,radius,radius),
        ring(cx,y,aft+.036,radius,radius),ring(cx,y,aft-.018,radius*.44,radius*.44)],'586873',TAIL);
    }
  }
  function pod(cx,cy,front,back,width,tall,rectangular){
    const hand=Math.sign(cx),section=rectangular?box:round;
    const lipTravel=tomcat?.077:0;
    const mouth=(inset,factor)=>section.map(([x,y])=>[
      cx+x*width*factor,cy+y*tall*factor,front-inset+lipTravel*(y+.35*hand*x)
    ]);
    const shell=(z,wx,hy,centre=cy,shape=round)=>ring(cx,centre,z,width*wx,tall*hy,shape);
    const lip=mouth(0,1.02),throat=mouth(.006,.84);
    if(id==='bomber'){
      const collar=shell(front-.068,1.082,1.07),widest=shell(front-.14,1.10,1.08);
      const exhaust=shell(back+.10,.78,.76);
      loft([lip,collar],'858e91');
      loft([collar,widest,exhaust],['999d94','a9aa99','9da295','89928c','7e8987','737f7d','7e8885','90978e']);
      loft([exhaust,shell(back,.60,.59)],'637177');
    }else{
      const wellBelowCockpit=.005;
      loft([lip,shell(front-.26,1.04,1.05,cy+wellBelowCockpit,section),
        shell(back+.51,1.07,1.22,cy+.027),shell(back+.28,1.02,1.03)],design.skin);
    }
    loft([lip,throat],design.light);
    const dark=mouth(id==='bomber'?.035:.078,.76);
    loft([throat,dark],rectangular?'53646b':'445660');
    face(dark,'233039',BODY,[0,0,1]);
    if(id==='bomber'){
      const fan=shell(front-.028,.69,.69),hub=shell(front-.022,.22,.22);
      for(let i=0;i<fan.length;i++){
        const j=(i+1)%fan.length;
        const edge=fan[i].map((value,axis)=>lerp(value,fan[j][axis],.55));
        face([hub[i],fan[i],edge,hub[j]],i%2?'627479':'4f666b',BODY,[0,0,1]);
      }
      face(hub,'a9b2ab',BODY,[0,0,1]);
    }
    if(id==='bomber'){
      face(shell(back-.002,.60,.59),'47525a',BODY,[0,0,-1]);
      face(shell(back-.004,.40,.39),'26343b',BODY,[0,0,-1]);
      return;
    }
    // A cold metal collar and the individual nozzle petals remain visible with the engine off.
    const petals=['687782','879099','576775','89949a'];
    const collar=shell(back+.28,1.025,1.04),join=shell(back+.19,1.03,1.025);
    const exitSection=round;
    const exhaust=(z,wx,hy)=>shell(z,wx,hy,cy,exitSection);
    const rim=exhaust(back,.87,.85);
    loft([collar,join],'788793');
    loft([join,exhaust(back+.125,1.005,.98),rim],petals);
    const inside=exhaust(back-.0015,.70,.68),recess=exhaust(back+.042,.55,.53);
    loft([rim,inside],'b0aea0');loft([inside,recess],'48535b');
    face(recess,'343b42',BODY,[0,0,-1]);
  }

  // Raised fairings describe the different paths from the wing root into each nacelle.
  // Stations run along Z; each has the inboard seam, a high ridge, and the outer shoulder.
  function fairing(side,stations,outerMaterial){
    const strips=stations.map(([z,inner,iy,ridge,ry,outer,oy])=>[
      [side*inner,iy,z],[side*ridge,ry,z],[side*outer,oy,z]
    ]);
    for(let i=1;i<strips.length;i++){
      const a=strips[i-1],b=strips[i];
      face([a[0],a[1],b[1],b[0]],design.skin);
      face([a[1],a[2],b[2],b[1]],outerMaterial,BODY,[side,1,0]);
    }
  }

  function gearWheel(x,y,z,radius,halfWidth,part){
    const wheel=(offset,r)=>round.map(([v,w])=>[x+offset,y+v*r,z+w*r]);
    const inner=wheel(-halfWidth,radius),outer=wheel(halfWidth,radius);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      face([inner[i],inner[j],outer[j],outer[i]],'293036',part,[0,round[i][0]+round[j][0],round[i][1]+round[j][1]]);
    }
    for(const hand of [-1,1]){
      const normal=[hand,0,0];
      face(hand<0?inner:outer,'273037',part,normal);
      face(wheel(hand*(halfWidth+.001),radius*.55),'94a3a0',part,normal);
    }
  }
  function strut(a,b,halfWidth,part){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const ends=[a,b].map(([x,y,z])=>corners.map(([u,w])=>[x+halfWidth*u,y,z+halfWidth*w]));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([ends[0][i],ends[0][j],ends[1][j],ends[1][i]],i%2?'9daaa8':'75848a',part,
        [corners[i][0]+corners[j][0],0,corners[i][1]+corners[j][1]]);
    }
  }
  function undercarriage(){
    const {nose,main,track=.325}=design.gear,noseAxle=nose[1]+.045,mainAxle=main[1]+.070;
    strut([0,nose[0],nose[1]],[0,-.353,noseAxle],.022,NOSE_GEAR);
    strut([0,nose[0],nose[1]-.12],[0,-.272,noseAxle-.005],.011,NOSE_GEAR);
    if(design.gear.twin||tomcat){
      for(const side of [-1,1])gearWheel(side*.034,-.362,noseAxle,.070,.020,NOSE_GEAR);
    }else gearWheel(0,-.362,noseAxle,.070,.027,NOSE_GEAR);
    for(const side of [-1,1]){
      strut([side*track*.63,main[0],main[1]],[side*(track-.022),-.348,mainAxle],.025,MAIN_GEAR);
      strut([side*track*.46,main[0],main[1]+.085],[side*(track-.04),-.294,mainAxle],.014,MAIN_GEAR);
      gearWheel(side*track,-.350,mainAxle,.082,.027,MAIN_GEAR);
    }
  }

  const hullSection=id==='f22'||id==='f35'||id==='su57'?chine:smoothRound;
  const hull=design.body.map(([z,rx,ry,y])=>ring(0,y,z,rx,ry,hullSection));
  const radomeRings=design.radomeRings??3;
  loft(hull.slice(0,radomeRings),design.nose);loft(hull.slice(radomeRings-1),design.skin);
  face(hull.at(-1),design.shadow,BODY,[0,0,-1]);
  if(id==='mig25'){
    const [tip,rx,ry,y]=design.body[0];
    loft([ring(0,y,tip+.115,.002,.002),ring(0,y,tip+.051,.005,.005),ring(0,y,tip,rx,ry)],'a1aead');
  }
  // Follow the faceted top of the hull so the access panels and spine stay in place in a roll.
  function hullTop(fraction,z){
    const stations=design.body;let front=stations[0],back=stations.at(-1);
    for(let i=1;i<stations.length;i++)if(z>=stations[i][0]){front=stations[i-1];back=stations[i];break;}
    const t=cap((front[0]-z)/(front[0]-back[0]),0,1),rx=lerp(front[1],back[1],t),ry=lerp(front[2],back[2],t);
    const side=Math.abs(fraction);
    let contour=0;
    for(let i=1;i<=hullSection.length/4+1;i++){
      const [x0,y0]=hullSection[i-1],[x1,y1]=hullSection[i];
      if(side>=x1){contour=lerp(y1,y0,(side-x1)/(x0-x1));break;}
    }
    return [fraction*rx,lerp(front[3],back[3],t)+ry*contour+.006,z];
  }
  // Slice long dorsal markings at the body rings. One flat polygon would
  // disappear into the curved spine when viewed along the centre line.
  function dorsal(points,hex,lift=0){
    if(!custom)return face(points.map(([fraction,z])=>hullTop(fraction,z)),hex);
    const cuts=points.map(p=>p[1]),front=Math.max(...cuts),back=Math.min(...cuts);
    for(const [z] of design.body)if(z<front&&z>back)cuts.push(z);
    cuts.sort((a,b)=>b-a);
    for(let k=1;k<cuts.length;k++){
      const z0=cuts[k-1],z1=cuts[k],mid=(z0+z1)*.5;
      if(z0-z1<1e-5)continue;
      const sides=[];
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length];
        if((a[1]>mid)===(b[1]>mid))continue;
        sides.push(z=>lerp(a[0],b[0],(z-a[1])/(b[1]-a[1])));
      }
      sides.sort((a,b)=>a(mid)-b(mid));
      for(let j=1;j<sides.length;j+=2){
        const a=sides[j-1],b=sides[j];
        const top=(u,z)=>{const pt=hullTop(u,z);pt[1]+=.004+lift;return pt;};
        const A=top(a(z0),z0),B=top(b(z0),z0),C=top(b(z1),z1),D=top(a(z1),z1);
        if(Math.abs(B[0]-A[0])<1e-6)face([A,C,D],hex);else face([A,B,C,D],hex);
      }
    }
  }
  if(!custom)for(const s of [-1,1]){
    dorsal([[s*.09,.36],[s*.38,.22],[s*.31,-.42],[s*.09,-.66]],design.shadow);
    dorsal([[s*.10,.29],[s*.27,.20],[s*.22,-.41],[s*.10,-.53]],design.skin);
    for(const z of [.44,.08,-.40]){
      dorsal([[s*.32,z],[s*.79,z-.03],[s*.76,z-.064],[s*.30,z-.043]],(design.paint??wingPaint[id])[0]);
    }
  }
  const slatted=id==='f18'||isFlanker||id==='f22'||id==='su57'||single;
  const leadingFraction=x=>(x-wing[1][0])/(wing[2][0]-wing[1][0]);
  const slatFront=x=>slatted?lerp(wing[1][1],wing[2][1],leadingFraction(x)):.116-.3645*(x-.531);
  const slatHinge=x=>slatted?slatFront(x)-lerp(.061,.035,leadingFraction(x)):slatFront(x)-.055+.022*(x-.531);
  const spoilerHinge=x=>wingHinge(x)+.090-.038*(x-.58);
  const fixed=tomcat?[wing[0],[.531,slatHinge(.531)],[1.557,slatHinge(1.557)],wing[3],hingeTip,hingeRoot]:
    [...wing.slice(0,bomber?4:-2),hingeTip,hingeRoot];
  if(slatted){
    for(const i of [1,2])fixed[i]=[wing[i][0],slatHinge(wing[i][0])];
  }
  const [paintDark,paintLight]=design.paint??wingPaint[id];
  const wingInner=Math.max(wing[0][0],root[0]),wingOuter=tip[0];
  // A paint vertex lies between the actual leading edge and the flap hinge at its span station.
  function wingPlan([span,chord]){
    const x=lerp(wingInner,wingOuter,span);
    let front=-Infinity,back=Infinity;
    for(let i=0;i<fixed.length;i++){
      const a=fixed[i],b=fixed[(i+1)%fixed.length];
      if(a[0]===b[0]||x<Math.min(a[0],b[0])||x>Math.max(a[0],b[0]))continue;
      const z=lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]));
      front=Math.max(front,z);back=Math.min(back,z);
    }
    return [x,lerp(front,back,chord)];
  }
  for(const s of [-1,1]){
    const surfaceThickness=bomber?.036:wingThickness-.010;
    plate(s,fixed,wingY,bomber?.050:wingThickness,design.skin,s*WING);
    plate(s,[hingeRoot,hingeSplit,split,root],wingY-.001,surfaceThickness,design.shadow,s*FLAP);
    plate(s,[hingeSplit,hingeTip,tip,split],wingY-.001,surfaceThickness,design.skin,s*AILERON);
    for(const [a,b,part] of [[hingeRoot,hingeSplit,FLAP],[hingeSplit,hingeTip,AILERON]]){
      panel(s,[[a[0],a[1]-.013],[b[0],b[1]-.013],[b[0],b[1]-.034],[a[0],a[1]-.034]],wingY+.001,design.light,s*part);
    }
    if(!distant){
      // Damage decals are fixed to the skin, including moving and swept wings.
      const scar=(a,b,r,part)=>{
        const patch=(du,dz,size,ramp,lift)=>{
          const shape=[[1,-.12],[.25,.78],[-.62,1],[-.96,-.4],[-.32,-.86]];
          for(const sign of [-1,1]){
            const y=wingY-(sign<0?wingThickness:0)+sign*lift;
            face(shape.map(([u,v])=>{
              const [x,z]=wingPlan([a+du+r*u*size,b+dz+r*v*size*1.65]);
              return [s*x,y,z];
            }),ramp,s*part,[0,sign,0]);
          }
        };
        patch(.012,.065,1.35,'745948',.014);
        patch(0,0,1,'2d3033',.016);
        patch(-.006,-.035,.44,'14181b',.018);
        patch(.085,-.08,.31,'342d29',.015);
      };
      scar(.59,.55,.076,SCUFF);scar(.31,.42,.107,TEAR);
    }
    const wingPanel=(points,colour,lift=.003)=>panel(s,points.map(wingPlan),wingY+lift,colour,s*WING);
    if(single&&!distant){
      // Lower skins stay on the same wing and flex with its upper paint.
      const below=(patch,colour,offset=.003)=>face(
        patch.map(wingPlan).map(([x,z])=>[s*x,wingY-wingThickness-offset,z]),colour,s*WING,[0,-1,0]);
      below([[.031,.021],[.967,.022],[.963,.102],[.045,.11]],design.light);
      below([[.022,.858],[.951,.85],[.948,.898],[.022,.886]],paintDark);
      below([[.085,.28],[.232,.145],[.388,.157],[.544,.662],[.231,.747]],paintLight);
      below([[.372,.159],[.392,.165],[.531,.82],[.508,.821]],design.shadow,.006);
      below([[.789,.116],[.806,.12],[.811,.814],[.798,.825]],paintDark);
      below([[.863,.126],[.942,.143],[.928,.815],[.878,.846]],id==='f16'?design.trim:paintLight);
    }
    if(slatted){
      const start=wing[1][0],end=wing[2][0];
      const edge=distant?[0,1]:[0,.51,.74,1];
      for(let i=1;i<edge.length;i++){
        const a=lerp(start,end,edge[i-1]),b=lerp(start,end,edge[i]);
        plate(s,[[a,slatFront(a)],[b,slatFront(b)],[b,slatHinge(b)],[a,slatHinge(a)]],
          wingY,.026,i===2?paintLight:design.light,s*SLAT);
        if(!distant)panel(s,[[a,slatHinge(a)+.01],[b,slatHinge(b)+.01],[b,slatHinge(b)],[a,slatHinge(a)]],
          wingY+.003,design.shadow,s*SLAT);
      }
    }
    if(id==='a10'||id==='su25'){
      const a=id==='a10'?hingeSplit[0]:1.22,b=hingeTip[0]-.007;
      const back=x=>lerp(root[1],tip[1],(x-root[0])/(tip[0]-root[0]));
      plate(s,[[a,wingHinge(a)],[b,wingHinge(b)],[b,back(b)],[a,back(a)]],wingY+.006,.014,paintLight,s*SPOILER);
      for(let i=0;i<3;i++){
        const x=lerp(a,b,(i+.3)/3);
        panel(s,[[x,wingHinge(x)],[x+.014,wingHinge(x)],[x+.014,back(x)],[x,back(x)]],wingY+.009,design.shadow,s*SPOILER);
      }
    }
    if(tomcat){
      // Three movable leading-edge panels, paired spoilers and full-span flaps.
      for(const [x0,x1] of [[.531,.875],[.878,1.215],[1.218,1.557]]){
        const z0=slatHinge(x0),z1=slatHinge(x1);
        plate(s,[[x0,slatFront(x0)],[x1,slatFront(x1)],[x1,z1],[x0,z0]],wingY,.024,design.light,s*SLAT);
        panel(s,[[x0,z0+.011],[x1,z1+.011],[x1,z1],[x0,z0]],wingY+.002,design.shadow,s*SLAT);
      }
      for(const [x0,x1] of [[.58,.81],[.822,1.055],[1.067,1.292],[1.304,1.485]]){
        const z0=wingHinge(x0),z1=wingHinge(x1);
        const h0=spoilerHinge(x0),h1=spoilerHinge(x1);
        const lid=[[x0,h0],[x1,h1],[x1,z1+.004],[x0,z0+.004]];
        plate(s,lid,wingY+.009,.008,paintDark,s*SPOILER);
        panel(s,[[x0,h0-.003],[x1,h1-.003],[x1,h1-.018],[x0,h0-.018]],wingY+.011,paintLight,s*SPOILER);
      }
      wingPanel([[.066,.13],[.93,.12],[.92,.17],[.065,.16]],design.light);
      wingPanel([[.031,.54],[.46,.51],[.48,.54],[.034,.57]],paintDark);
      wingPanel([[.424,.04],[.435,.04],[.435,.78],[.424,.78]],paintDark);
      wingPanel([[.891,.02],[.968,.01],[.954,.98],[.876,.97]],'344b60',.006);
      wingPanel([[.857,.03],[.887,.03],[.874,.94],[.843,.94]],design.accent,.007);
      wingPanel([[.588,.30],[.766,.30],[.756,.51],[.574,.47]],'6a808c',.006);
      wingPanel([[.618,.35],[.732,.35],[.722,.42],[.61,.42]],design.light,.007);
    }else if(distant){
      wingPanel([[.08,.31],[.62,.133],[.95,.52],[.41,.69]],paintDark);
    }else if(custom)paintWing(id,design,s,wingPanel);
    else{
      wingPanel([[.12,.28],[.82,.24],[.93,.47],[.70,.63],[.20,.68]],paintDark);
      wingPanel([[.29,.75],[.89,.69],[.77,.89],[.32,.91]],paintLight,.004);
      wingPanel([[.06,.065],[.94,.065],[.95,.125],[.07,.125]],design.light,.005);
      wingPanel([[.12,.91],[.88,.91],[.88,.97],[.12,.97]],design.shadow,.005);
      wingPanel([[.72,.49],[.84,.47],[.84,.59],[.72,.61]],design.accent,.008);
    }
    if(bomber){
      for(const [x,z,r] of [[.375,.53,.077],[.763,.285,.068]]){
        const high=.060+.105*Math.max(0,(x-.22)/.97);
        const pylon=[[high,z-.22],[high,z-.36],[-.103,z-.32],[-.099,z-.09],[-.06,z-.12]];
        for(const outer of [-1,1]){
          face(pylon.map(([y,depth])=>[s*x+outer*.019,y,depth]),outer===s?'798486':design.shadow,BODY,[outer,0,0]);
        }
        pod(s*x,-.142,z,z-.50,r,r*1.04,false);
      }
    }else{
      const nav=wing.at(-3),back=wing.at(-2);
      const tipShape=[[nav[0]-.028,nav[1]+.010],[nav[0]+.008,nav[1]],
        [lerp(nav[0],back[0],.25)+.006,lerp(nav[1],back[1],.25)],[nav[0]-.031,nav[1]-.055]];
      plate(s,tipShape,.041,wingThickness+.002,s<0?'bd594d':'92b5a3',s*WING);
      if(tomcat){
        // The soft seals fill the notch in front of the fins when the wing moves.
        plate(s,[[.202,.09],[.51,.06],[.536,-.223],[.382,-.632],[.157,-.731]],.065,.083,'657782');
        for(let i=0;i<5;i++){
          const z=-.174-i*.064,x=.497-i*.021;
          panel(s,[[.312,z],[x,z+.011],[x-.006,z-.006],[.312,z-.017]],.069,'89979a');
        }
        plate(s,[[.118,.827],[.284,.502],[.539,.106],[.547,-.058],[.346,-.367],[.15,-.43]],.100,.046,design.skin);
        fairing(s,[[.818,.096,.073,.133,.127,.146,.094],[.615,.096,.124,.181,.147,.233,.094],
          [.303,.102,.136,.224,.165,.385,.098],[.042,.149,.112,.214,.150,.357,.101],
          [-.308,.119,.099,.235,.133,.352,.083],[-.654,.108,.086,.222,.125,.339,.066],
          [-.953,.108,.047,.236,.093,.32,.052]],'83939e');
        panel(s,[[.206,.687],[.288,.521],[.535,.111],[.522,.078],[.368,.302]],.107,design.light);
        panel(s,[[.36,.097],[.528,.093],[.529,-.057],[.358,-.324]],.107,'8697a1');
        const bearing=(r,h,colour)=>panel(s,Array.from({length:12},(_,i)=>
          [design.sweepPivot[0]+r*Math.cos(i*Math.PI/6),design.sweepPivot[1]+r*Math.sin(i*Math.PI/6)]),h,colour);
        bearing(.071,.109,'596e78');bearing(.059,.113,'bdc9c8');bearing(.039,.116,design.skin);
        for(let i=0;i<4;i++){
          const z=.507-.042*i;
          panel(s,[[.16,z],[.252,z-.025],[.253,z-.043],[.16,z-.018]],.158,'425a69');
        }
        dorsal([[0,1.604],[s*.46,1.475],[s*.84,1.34],[s*.89,1.171],[0,1.13]],'314855');
        dorsal([[0,.637],[s*.668,.636],[s*.32,.252],[s*.16,-.186],[0,-.366]],'445865');
        dorsal([[0,.513],[s*.389,.49],[s*.102,-.198],[0,-.242]],design.skin);
      }else if(custom){
        if(design.chine)plate(s,design.chine,.068,.044,design.skin);
        if(design.fairing)fairing(s,design.fairing,paintDark);
        if(distant&&id==='a10')plate(s,[[.064,-.252],[.235,-.41],[.207,-.737],[.066,-.745]],.134,.056,design.shadow);
        if(design.foreplane)plate(s,design.foreplane,.105,.026,design.skin,s*FOREPLANE);
      }
      const [cx,width,frontZ,backZ]=design.motor;
      if(custom){
        if(!single||s===1)duct(design,s,{face,loft},distant);
        const tipX=halfSpan,tipZ=wing.at(-3)[1];
        if(!distant)airframeFinish(id,design,s,{face,panel,plate,dorsal,loft,ring,tipX,tipZ,tailHeight,
          part:{fore:FOREPLANE,tail:TAIL,wing:WING,canopy:CANOPY}});
      }else pod(s*cx,design.motorY??-.033,frontZ,backZ,width,width*.92,true);
      if(s>0){
        const y=design.motorY??-.033;
        loft([ring(cx,y,backZ-.011,.078,.10),ring(cx+.07,.11,backZ-.32,.145,.12),
          ring(cx+.13,.215,backZ-.78,.042,.034)],'d66a42',ENGINE_FIRE);
        loft([ring(cx+.065,.12,backZ-.31,.082,.070),ring(cx+.096,.20,backZ-.63,.022,.03)],'ffc172',ENGINE_FIRE);
      }
      const [x,cant,rootZ,topY,topFront,topBack,rearZ]=design.fin;
      const finBase=design.finBase??.055;
      if(((!single||design.twinTail)&&!design.singleTail)||s===1)fin(s*x,cant,[[finBase,rootZ],[topY,topFront],[topY*.99,topBack],[finBase,rearZ]]);
      if(id==='mig25'||tomcat){
        const strake=tomcat?[[.258,-.144,-.465],[.313,-.262,-.799],[.315,-.246,-.94],[.251,-.128,-.94]]:[[.194,-.127,-.67],[.224,-.224,-.98],[.230,-.216,-1.094],[.202,-.123,-1.084]];
        for(const side of [-1,1]){
          const skin=strake.map(([x,y,z])=>[s*x+side*.005,y,z]);
          face(skin,side===s?design.skin:design.shadow,TAIL,[side,0,0]);
        }
      }
    }
    if(tomcat){
      plate(s,tail,tailHeight,.032,design.skin,s*STABILATOR);
      panel(s,[[.354,-.64],[.775,-1.028],[.763,-1.069],[.337,-.683]],tailHeight+.003,design.light,s*STABILATOR);
      panel(s,[[.397,-1.09],[.748,-1.132],[.74,-1.208],[.39,-1.16]],tailHeight+.005,'8598a3',s*STABILATOR);
      panel(s,[[.693,-.966],[.758,-1.018],[.727,-1.185],[.678,-1.164]],tailHeight+.007,'384f60',s*STABILATOR);
      continue;
    }
    if(design.stabilator){
      plate(s,tail,tailHeight,.031,design.skin,s*STABILATOR);
      const inside=tail.map(([x,z])=>[lerp(x,.42,.125),lerp(z,design.stabilator,.131)]);
      panel(s,inside,tailHeight+.005,paintDark,s*STABILATOR);
      if(single&&!distant){
        face(inside.map(([x,z])=>[s*x,tailHeight-.033,z]),paintDark,s*STABILATOR,[0,-1,0]);
        face(tail.map(([x,z])=>[s*lerp(x,.412,.23),tailHeight-.036,lerp(z,design.stabilator,.237)]),
          design.belly,s*STABILATOR,[0,-1,0]);
      }
      const upper=tailHeight+.008;
      const seam=tail.map(([x,z])=>[lerp(x,.397,.26),lerp(z,design.stabilator,.24)]);
      const fill=id==='f22'?design.skin:id==='mig25'?design.paint[1]:design.skin;
      panel(s,seam,upper,fill,s*STABILATOR);
      if(isFlanker||id==='f15c'||id==='f18'){
        const [edge,corner,inner]=inside.slice(-4,-1);
        const loc=(u,v)=>[lerp(.402,lerp(edge[0],corner[0],u),v),lerp(design.stabilator,lerp(edge[1],corner[1],u),v)];
        panel(s,[loc(.17,.59),loc(.49,.88),loc(.91,.87),inner],upper+.003,paintDark,s*STABILATOR);
      }
      const rim=tail.slice(0,3);
      panel(s,[...rim,...inside.slice(0,3).reverse()],tailHeight+.008,design.light,s*STABILATOR);
      continue;
    }
    if(fixedTail.length>=3)plate(s,fixedTail,tailHeight,.033,design.skin,TAIL);
    if(elevator.length>=3)plate(s,elevator,tailHeight,.026,design.shadow,ELEVATOR);
  }
  if(id==='bomber'){
    fin(0,0,[[.076,-.355],[.55,-.804],[.52,-1.014],[.069,-1.025]]);
    // A broad deck with four flat windscreen lights and two side windows.
    const windows=[[0,.141,1.024],[.054,.133,1.018],[.101,.102,.951],[.126,.089,.820]];
    const roof=[[0,.194,.889],[.054,.190,.879],[.110,.161,.840],[.139,.140,.715]];
    const base=[[0,.114,1.065],[.05,.098,1.050],[.093,.055,.970],[.138,.045,.810]];
    const back=[[0,.213,.685],[.055,.186,.655],[.108,.145,.635],[.140,.083,.614]];
    for(const side of [-1,1]){
      const corner=p=>[side*p[0],p[1],p[2]];
      const frame=windows.map(corner),top=roof.map(corner);
      for(let i=0;i<3;i++){
        const a=frame[i],b=frame[i+1],c=top[i+1],d=top[i];
        face([a,b,c,d],'535e61');
        face([corner(base[i]),corner(base[i+1]),b,a],design.nose);
        face([d,c,corner(back[i+1]),corner(back[i])],design.light);
        const inset=(u,v)=>[0,1,2].map(k=>lerp(lerp(a[k],b[k],u),lerp(d[k],c[k],u),v)+[side*.001,.002,.001][k]);
        face([inset(.07,.08),inset(.93,.08),inset(.93,.88),inset(.07,.88)],
          ['314b58','476773','344957'][i],BODY,[side*.6,1,1]);
      }
    }
  }else{
    const [rear,front,width,tall]=design.canopy;
    const floor=design.canopySill??(twinSeat?.135:.139);
    const shape=design.canopyProfile??(id==='f22'?[[1,.24,.14],[.831,.881,.741],[.69,.982,1.07],[.401,1,1.139],
      [.167,.848,.96],[.05,.608,.581],[0,.285,.117]]:
      id==='a10'||id==='su25'?[[1,.23,.04],[.846,.76,.834],[.803,.864,.959],[.646,.951,1.075],
      [.347,1,1.053],[.263,.937,.933],[.053,.672,.498],[0,.382,.125]]:
      tandem?[[1,.23,.14],[.87,.759,.765],[.826,.828,.876],[.72,.94,1],[.545,.989,1.035],[.507,.994,1.034],
        [.388,1,1.108],[.208,.92,.985],[.095,.774,.737],[0,.335,.078]]:
      tomcat?[[1,.29,.12],[.878,.715,.76],[.842,.803,.86],[.76,.944,1.01],
      [.529,1,1.05],[.489,1,1.05],[.331,.987,1.12],[.118,.845,.94],[0,.44,.27]]:
      [[1,.25,.17],[.78,.78,.81],[.71,.89,.92],[.66,.94,.98],[.48,1,1],[.21,.79,.69],[0,.34,.10]]);
    const glass=glassTints[design.glass??glassTintFor[id]??'blue'];
    const arc=([t,rx,ry],i)=>{
      const a=i*Math.PI/glass.length;
      return [width*rx*Math.cos(a),floor+tall*ry*Math.sin(a),lerp(rear,front,t)];
    };
    for(let j=1;j<shape.length;j++)for(let i=0;i<glass.length;i++){
      const frame=single?j===design.canopyFrame:tomcat||tandem?j===2||j===5:id==='a10'||id==='su25'?j===2||j===5:id==='f22'?false:j===3;
      face([arc(shape[j-1],i),arc(shape[j-1],i+1),arc(shape[j],i+1),arc(shape[j],i)],
        frame?(custom?design.trim:design.shadow):glass[i],CANOPY,
        [Math.cos((i+.5)*Math.PI/glass.length),Math.sin((i+.5)*Math.PI/glass.length),0]);
    }
    if(id==='f15c'){
      dorsal([[-.72,.25],[.72,.25],[.66,-.16],[.27,-.32],[-.27,-.32],[-.66,-.16]],design.shadow);
      dorsal([[-.63,.222],[.63,.222],[.56,-.133],[.22,-.273],[-.22,-.273],[-.56,-.133]],'879caa');
    }
    if(design.gear)undercarriage();
    if(id==='f18'||tomcat){
      strut([0,-.08,-.82],[0,-.36,-1.25],.018,HOOK);
      strut([0,-.36,-1.25],[0,-.37,-1.36],.029,HOOK);
    }
    // A continuous sill joins the glass to the body; separate latches read up close.
    for(const s of [-1,1]){
      const rail=floor+.010,length=front-rear;
      const ends=[rear+length*.09,front-length*.14];
      face([[s*width*.55,rail,ends[0]],[s*width*.94,rail+.022,rear+length*.34],
        [s*width*.70,rail+.014,ends[1]],[s*width*.55,rail-.027,rear+length*.36]],
        design.shadow,CANOPY,[s,0,0]);
      for(const t of [.35,.49]){
        const x=s*width*.94,z=rear+length*t;
        face([[x,rail+.003,z],[x,rail+.021,z],[x,rail+.021,z+.019],[x,rail+.003,z+.019]],
          design.light,CANOPY,[s,0,0]);
      }
    }
  }
  if(id==='a10'||id==='su25'){
    const {x,y,z}=gunPorts[id];
    loft([ring(x,y,z-.001,.022,.022),ring(x,y,z-.033,.030,.029),ring(x,y,z-.181,.034,.029)],'52615d');
    face(ring(x,y,z,.021,.021),'303a3b',BODY,[0,0,1]);
  }
  if(id==='f22'||id==='f35'||id==='su57'){
    face([[-.183,-.166,-.38],[.183,-.166,-.38],[.183,-.166,.56],[-.183,-.166,.56]],'19232b',BAY_DARK,[0,-1,0]);
    for(const side of [-1,1]){
      const part=side<0?BAY_LEFT:BAY_RIGHT;
      const panel=(u,h,z)=>[side*u,h,z];
      loft([-.38,.56].map(z=>[panel(.188,-.147,z),panel(.016,-.147,z),panel(.016,-.163,z),panel(.188,-.163,z)]),design.shadow,part);
      if(id==='f35'&&!distant){
        // The exterior panel and seams stay on the door as it rotates.
        const skin=(shape,depth,colour)=>face(shape.map(([u,z])=>panel(u,depth,z)),colour,part,[0,-1,0]);
        skin([[.023,.54],[.116,.54],[.18,.471],[.18,-.298],[.111,-.36],[.023,-.36]],-.166,design.belly);
        for(const z of [.41,-.226]){
          skin([[.024,z],[.095,z-.059],[.177,z+.006],[.177,z-.016],[.095,z-.081],[.024,z-.022]],-.168,design.paint[1]);
        }
        skin([[.12,.133],[.151,.158],[.151,.021],[.12,-.003]],-.17,design.paint[0]);
      }
      for(const z of [-.30,-.12,.06,.24,.42]){
        face([panel(.032,-.145,z),panel(.17,-.145,z),panel(.17,-.145,z+.014),panel(.032,-.145,z+.014)],design.light,part);
      }
    }
  }else if(!distant){
    const stations=missileStations[id]??[];
    for(const [slot,m] of stations.entries()){
      const {x,y,z,type}=m,{radius}=type;
      const pylon=PYLON+slot,store=STORE+slot;
      const hand=Math.sign(x),base=hand*Math.min(Math.abs(x),halfSpan-.016);
      const railY=y+radius+.004,railTop=Math.max(railY+.003,wingY+wingOffset(base)-wingThickness+.006);
      for(const side of [-1,1]){
        const offset=side*.008;
        face([[base+offset,railTop,z+.11],[base+offset,railTop,z-.12],
          [x+offset,railY,z-.105],[x+offset,railY,z+.082]],side>0?'82908c':design.shadow,pylon,[side,0,0]);
      }
      loft([ring(x,railY,z+.119,.007,.006),ring(x,railY,z+.082,.014,.008),
        ring(x,railY,z-.124,.013,.008)],'87928e',pylon);
      missileFacets(type,(points,color,normal)=>{
        face(points.map(([dx,dy,dz])=>[dx+x,dy+y,dz+z]),color,store,normal);
      });
    }
  }
  // A hinged dorsal brake on the Eagle and Flanker family. Both the skin and
  // the stiffeners share a pivot, so opening it also changes the silhouette.
  const brakeY=tomcat?.123:isFlanker?.177:.158;
  if(tomcat){
    for(const s of [-1,1]){
      plate(s,[[0,-.752],[.093,-.752],[.118,-.97],[.081,-1.114],[0,-1.134]],brakeY,.032,'758992',SPEED_BRAKE);
      panel(s,[[.011,-.758],[.084,-.758],[.104,-.984],[.074,-1.098],[.011,-1.117]],brakeY+.004,design.skin,SPEED_BRAKE);
    }
  }else if(id==='f15c'||isFlanker&&id!=='su35'){
    const plan=[[-.087,.19],[.087,.19],[.125,-.15],[.092,-.29],[-.092,-.29],[-.125,-.15]];
    const panel=(x,z,h=0)=>[x,brakeY+h+(z-.19)*.088,z];
    face(plan.map(([x,z])=>panel(x,z)),design.shadow,SPEED_BRAKE);
    face(plan.map(([x,z])=>panel(x*.88,z*.96,.004)),design.skin,SPEED_BRAKE);
    for(const s of [-1,1]){
      face([[.069,.164],[.077,.164],[.092,-.12],[.083,-.12]].map(([x,z])=>panel(s*x,z,.009)),design.light,SPEED_BRAKE);
    }
  }
  const [engineX=0,radius=0,,nozzleZ=0]=design.motor??[];
  const engineY=design.motorY??(engineX===0?-.115:-.033);
  const nozzles=id==='bomber'?[-1,1].flatMap(side=>[[side*.375,-.142,.03,.077],[side*.763,-.142,-.215,.068]]):
    (engineX===0?[0]:[-engineX,engineX]).map(x=>[x,engineY,id==='f22'?nozzleZ-.052:nozzleZ,radius,id==='f22'?.44:1]);
  const [tipX,tipZ]=design.wing.reduce((outer,p)=>p[0]>outer[0]?p:outer);
  const hinges=verts.map(([x,,,part])=>part===SPEED_BRAKE?[brakeY,tomcat?-.752:.19]:
    Math.abs(part)===SLAT?[wingY+wingOffset(x),slatHinge(Math.abs(x))]:
    Math.abs(part)===SPOILER?[wingY+wingOffset(x),tomcat?spoilerHinge(Math.abs(x)):wingHinge(Math.abs(x))]:
    Math.abs(part)===FOREPLANE?[.105,.493]:
    Math.abs(part)===STABILATOR?[tailHeight,design.stabilator??-.954]:part===ELEVATOR?[tailHeight,tailHinge(Math.abs(x))]:
    Math.abs(part)===FLAP||Math.abs(part)===AILERON?[wingY+wingOffset(x),wingHinge(Math.abs(x))]:null);
  return {design,verts,faces,hinges,parts,slatted,splitBrake:id==='a10'||id==='su25',length:bodyLength[id]??1,stations:missileStations[id],nozzles,
    tip:[tipX,wingY+wingOffset(tipX),custom?wing.at(-3)[1]:tipZ],burner:burnerTone[id]};
}

const meshCache=new Map(),farCache=new Map(),buffers=new Map();
function mesh(id,distant=false){
  if(id==='escort')id='su30';
  const compact=distant&&!!fleetModels[id],cache=compact?farCache:meshCache;
  if(!cache.has(id))cache.set(id,makeMesh(id,compact));
  return cache.get(id);
}
function surface(ctx,unit){
  if(buffers.has(unit))return buffers.get(unit);
  const size=Math.ceil(unit*5.45)+4;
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
export {triangle,palette,previewAxes};
const edgeInk=palette('344650');
function bendDegrees(degrees){
  if(Math.abs(degrees)<.06)return null;
  const angle=degrees*Math.PI/180;
  return [Math.cos(angle),Math.sin(angle)];
}
// Each column maps one local model axis to screen X, screen Y, depth and directional light.
function previewAxes(aspect,elevation,screenBank,opts){
  const ca=Math.cos(aspect),sa=Math.sin(aspect),ce=Math.cos(elevation),se=Math.sin(elevation);
  const cr=Math.cos(opts.bank||0),sr=Math.sin(opts.bank||0),cp=Math.cos(opts.attitude||0),sp=Math.sin(opts.attitude||0);
  const cs=Math.cos(screenBank),sn=Math.sin(screenBank);
  return [[1,0,0],[0,1,0],[0,0,1]].map(([u,h,z])=>{
    const lateral=cr*u+sr*h,up=cr*h-sr*u;
    const height=up*cp+z*sp,forward=z*cp-up*sp,across=lateral*ca+forward*sa,along=forward*ca-lateral*sa;
    const vertical=-height*ce-along*se;
    return [cs*across-sn*vertical,sn*across+cs*vertical,height*se-along*ce,-across*.39+height*.82-along*.24];
  });
}
const wingRadians=value=>cap(value??0,0,1)*48*Math.PI/180;
const projectedMeshes=new WeakMap();
const hiddenParts=new Uint8Array(PART_LIMIT*2+1);
function paint(ctx,model,x,y,span,aspect,elevation,screenBank,opts={},fit=false){
  if(!(span>0))return;
  const unit=opts.portrait?228:span<25?16:span<52?34:span<87?60:
    span<126?(opts.compact?77:94):span<168?(opts.compact?105:132):(opts.compact?128:168);
  const buf=surface(ctx,unit),center=buf.size/2;
  const [ax,ay,az]=opts.viewAxes||previewAxes(aspect,elevation,screenBank,opts);
  const lost=opts.wingLoss?.side,age=opts.wingLoss?.age||0;
  const flap=opts.flapAngle??0,aileron=opts.aileronAngle??0,flapBend=bendDegrees(flap);
  const sweepPivot=model.design.sweepPivot;
  const sweep=sweepPivot?wingRadians(opts.wingSweep):0;
  const sw=Math.sin(sweep),cw=Math.cos(sweep);
  const sweepX=sw*model.length,sweepZ=sw/model.length;
  const bends={[SPEED_BRAKE]:bendDegrees(-54*(opts.brakePose??0)),[-FLAP]:flapBend,[FLAP]:flapBend,[-AILERON]:bendDegrees(flap*.20+aileron),
    [AILERON]:bendDegrees(flap*.20-aileron),[ELEVATOR]:bendDegrees(opts.elevatorAngle??0)};
  if(model.slatted){
    const deflection=cap(flap*.51-(opts.elevatorAngle??0)*.17,0,18);
    bends[SLAT]=bends[-SLAT]=bendDegrees(-deflection);
  }
  if(model.splitBrake){
    const spread=47*(opts.brakePose??0);
    for(const side of [-1,1]){
      const deflection=flap*.19-side*aileron*.78;
      bends[side*SPOILER]=bendDegrees(deflection-spread);
      bends[side*AILERON]=bendDegrees(deflection+spread);
    }
  }
  if(model.design.stabilator){
    for(const side of [-1,1]){
      bends[side*STABILATOR]=bendDegrees((opts.elevatorAngle??0)-side*aileron*.315);
      if(model.design.foreplane)bends[side*FOREPLANE]=bendDegrees(-(opts.elevatorAngle??0)*.73+side*aileron*.22);
    }
  }
  if(sweepPivot){
    for(const side of [-1,1]){
      bends[side*AILERON]=flapBend;
      bends[side*SLAT]=bendDegrees(-(opts.slatAngle??0));
      bends[side*SPOILER]=bendDegrees(-cap(side*aileron*1.65,0,45)*cap(1.4-1.6*(opts.wingSweep??0),0,1));
      bends[side*STABILATOR]=bendDegrees((opts.elevatorAngle??0)-side*aileron*.43);
    }
  }
  const gear=cap(opts.gear||0,0,1),fold=opts.gearFold??0;
  const compression=.43*(opts.gearCompression??0)+.16*fold;
  const retraction=cap((1-gear)*Math.PI*.50+fold*1.16,0,Math.PI*.50);
  const cg=Math.cos(retraction),sg=Math.sin(retraction);
  const flicker=!opts.onFire||opts.reduced?0:Math.sin(Math.floor((opts.time||0)*12)*2.1);
  const fireLength=.91+flicker*.087,tailZ=model.design.motor?.[3];
  // Rotate only the exposed petals about the common collar. Keep the
  // plume direction and the mesh on precisely the same hinge transform.
  const vec=model.design.vector&&opts.vector;
  const hingeZ=tailZ+.211;
  const steer=(u,h,z)=>{
    if(!vec||z>hingeZ||Math.abs(u)<.082||Math.abs(u)>.373||h>.108||h<-.193)return [u,h,z];
    const side=u<0?-1:1,center=side*model.design.motor[0],y=model.design.motorY;
    const x0=u-center,y0=h-y,z0=z-hingeZ;
    const pitch=vec.pitch+side*vec.roll,yaw=vec.yaw;
    const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
    const back=z0*cp+y0*sp;
    return [center+x0*cy+back*sy,y+y0*cp-z0*sp,hingeZ+back*cy-x0*sy];
  };
  const door=(opts.bay??0)*1.37,cd=Math.cos(door),sd=Math.sin(door);
  const obscuredMount=slot=>lost&&Math.sign(model.stations[slot].x)===lost&&Math.abs(model.stations[slot].x)>.3;
  const detaches=part=>lost&&wingPart(part*lost);
  const split=opts.breakup??0,splitTime=Math.min(1.16,split)*(opts.reduced?.56:1);
  const twist=Math.sin(splitTime*4.7),flat=Math.cos(splitTime*4.7);
  const wear=part=>opts.scars?.[part>0?1:0]??0;
  const hide=part=>(opts.glassOnly&&part!==CANOPY)||(Math.abs(part)===SCUFF&&wear(part)<1)||(Math.abs(part)===TEAR&&wear(part)<28)||
    (Math.abs(part)===AILERON&&wear(part)>=49)||(opts.ejected&&part===CANOPY)||
    (split>0&&part>=PYLON&&part<BAY_LEFT)||
    (split>1.16&&(wingPart(Math.abs(part))||Math.abs(part)===STABILATOR||part===TAIL||part===ELEVATOR))||
    (part===ENGINE_FIRE&&!opts.onFire)||(part===HOOK&&!opts.hook)||((part===NOSE_GEAR||part===MAIN_GEAR)&&gear<.01)||
    (part>=STORE&&part<BAY_LEFT&&(opts.emptySlot===part-STORE||(opts.rackMask==null?part-STORE>=(opts.rounds??0):!(opts.rackMask&(1<<(part-STORE))))||obscuredMount(part-STORE)))||
    (part>=PYLON&&part<STORE&&(!opts.showMounts||obscuredMount(part-PYLON)))||(part===BAY_DARK&&door<.015)||
    (age>1.3&&detaches(part));
  for(const part of model.parts)hiddenParts[part+PART_LIMIT]=hide(part);
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  let points=projectedMeshes.get(model);
  if(!points){
    points=Array.from({length:model.verts.length},()=>[0,0,0]);
    projectedMeshes.set(model,points);
  }
  for(let i=0;i<model.verts.length;i++){
    let [u,h,z,part]=model.verts[i];
    if(opts.systems?.fin&&part===TAIL&&h>.21)h=.21+(h-.21)*.32+.024*Math.sin(51*z);
    if(hiddenParts[part+PART_LIMIT])continue;
    if(part===BAY_LEFT||part===BAY_RIGHT){
      const side=part===BAY_LEFT?-1:1,d=.188-u*side;
      u=side*(.188-d*cd);h-=d*sd;
    }
    if((part===NOSE_GEAR||part===MAIN_GEAR)&&(gear<1||compression>0||fold>0)){
      const nose=part===NOSE_GEAR,[py,pz]=nose?model.design.gear.nose:model.design.gear.main;
      const dh=(h-py)*(1-compression),dz=z-pz,sine=nose?sg:-sg;
      h=py+dh*cg-dz*sine;z=pz+dh*sine+dz*cg;
    }
    const bend=bends[part];
    if(bend){
      const [py,pz]=model.hinges[i],[cb,sb]=bend,dy=h-py,dz=z-pz;
      h=py+dy*cb+dz*sb;z=pz+dz*cb-dy*sb;
    }
    if(opts.wingFlex&&(wingPart(Math.abs(part))||part>=PYLON&&part<BAY_LEFT)){
      // Deflect the outer panel most. Loads beneath it travel with the wing.
      const local=wingPart(Math.abs(part))?u:model.stations[part-(part>=STORE?STORE:PYLON)].x;
      h+=flexAt(model,local,opts.wingFlex);
    }
    if(sweep&&wingPart(Math.abs(part))){
      const side=Math.sign(part),[px,pz]=sweepPivot,dx=u*side-px,dz=z-pz;
      u=side*(px+dx*cw+dz*sweepX);z=pz+dz*cw-dx*sweepZ;
    }
    if(splitTime>0){
      const wing=wingPart(Math.abs(part)),tail=part===TAIL||Math.abs(part)===STABILATOR||part===ELEVATOR;
      if(wing||tail){
        const hand=Math.sign(wing?part:u)||1;
        const off=u-hand*(wing?.63:.25),tilt=hand*twist;
        u=hand*((wing?.63:.25)+splitTime*(wing?1.17:.65))+off*flat+h*tilt;
        h=h*flat-off*tilt+splitTime*((tail?.76:hand*.5)-.99*splitTime);
        z-=splitTime*(tail?.89:.48);
      }
    }
    if(detaches(part)){
      const tm=opts.reduced?.23:age,twist=lost*tm*3.1,off=u-lost*.53;
      u=lost*(.57+tm*.67)+off*Math.cos(twist)+h*Math.sin(twist);
      h=h*Math.cos(twist)-off*Math.sin(twist)+.10*tm-.56*tm*tm;z-=tm*.63;
    }
    if(part===ENGINE_FIRE){
      const offset=z-tailZ;
      z=tailZ+offset*fireLength;
      if(!opts.reduced)h+=Math.sin(offset*13+(opts.time||0)*21)*offset*.027;
    }
    if(vec&&part===BODY&&z<hingeZ)[u,h,z]=steer(u,h,z);
    z*=model.length;
    const px=center+unit*(u*ax[0]+h*ay[0]+z*az[0]),py=center+unit*(u*ax[1]+h*ay[1]+z*az[1]);
    l=Math.min(l,px);r=Math.max(r,px);t=Math.min(t,py);b=Math.max(b,py);
    const point=points[i];point[0]=px;point[1]=py;point[2]=u*ax[2]+h*ay[2]+z*az[2];
  }
  if(buf.bounds){
    const [left,top,right,bottom]=buf.bounds;
    for(let row=top;row<=bottom;row++){
      const lo=row*buf.size+left,hi=row*buf.size+right+1;
      buf.rgba.fill(0,lo,hi);buf.depth.fill(-Infinity,lo,hi);
    }
  }else buf.depth.fill(-Infinity);
  for(const face of model.faces){
    if(hiddenParts[face.part+PART_LIMIT])continue;
    let [nx,ny,nz]=face.normal;
    const bend=bends[face.part];
    if(bend)[ny,nz]=[ny*bend[0]+nz*bend[1],nz*bend[0]-ny*bend[1]];
    if(sweep&&wingPart(Math.abs(face.part))){
      const hand=Math.sign(face.part);[nx,nz]=[nx*cw+nz*sw*hand,nz*cw-nx*sw*hand];
    }
    const light=ax[3]*nx+ay[3]*ny+az[3]*nz;
    const view=ax[2]*nx+ay[2]*ny+az[2]*nz;
    const reflection=cap(light*.60+view*.40,0,1);
    const rim=Math.max(0,1-Math.abs(view)*3)*Math.max(0,light+.18);
    const shine=face.part===CANOPY?reflection**5*6.5+2*rim:reflection**9*1.8+1.35*rim;
    const shade=face.part===ENGINE_FIRE?9:cap(Math.round(4.8+5.3*light+shine),0,11);
    const ids=face.points,colour=(opts.night?face.ramp.night:face.ramp.day)[shade];
    for(let i=2;i<ids.length;i++)triangle(buf,points[ids[0]],points[ids[i-1]],points[ids[i]],colour);
  }
  l=cap(Math.floor(l)-2,1,buf.size-2);r=cap(Math.ceil(r)+2,1,buf.size-2);
  t=cap(Math.floor(t)-2,1,buf.size-2);b=cap(Math.ceil(b)+2,1,buf.size-2);
  const outline=(opts.night?edgeInk.night:edgeInk.day)[3];
  for(let yy=t;yy<=b;yy++)for(let index=yy*buf.size+l,end=yy*buf.size+r;index<=end;index++){
    if(!buf.rgba[index]&&(Number.isFinite(buf.depth[index-1])||Number.isFinite(buf.depth[index+1])||
      Number.isFinite(buf.depth[index-buf.size])||Number.isFinite(buf.depth[index+buf.size])))buf.rgba[index]=outline;
  }
  buf.bounds=[l-1,t-1,r+1,b+1];
  const w=r-l+1,h=b-t+1;
  buf.context.putImageData(buf.image,0,0,l,t,w,h);
  const centred=fit||opts.fitFrame;
  const factor=fit?Math.min(span/w,(ctx.canvas.height-4)/h):
    opts.fitFrame?Math.min(span/(unit*2),ctx.canvas.width*.928/w,ctx.canvas.height*.904/h):span/(unit*2);
  const ox=centred?-w/2:l-center,oy=centred?-h/2:t-center;
  const at=(u,h,z)=>({x:x+span*.5*(u*ax[0]+h*ay[0]+z*model.length*az[0]),
    y:y+span*.5*(u*ax[1]+h*ay[1]+z*model.length*az[1])});
  // Let the airframe cover the plume from the nose. From behind, the lit exit sits over the nozzle.
  const nozzlePoint=vec?(u,h,z)=>at(...steer(u,h,z)):at;
  const running=opts.systems?model.nozzles.filter(([u])=>opts.systems.engines[u>0?1:0]>0):model.nozzles;
  const effects=opts.powered&&!fit,towardTail=-az[2];
  const exhaustInFront=towardTail>.12;
  if(effects&&!exhaustInFront)drawEngineExhaust(ctx,nozzlePoint,running,{...opts,span},model.burner);
  ctx.save();ctx.imageSmoothingEnabled=span>=25&&!opts.pixel;
  ctx.drawImage(buf.canvas,l,t,w,h,Math.round(x+ox*factor),Math.round(y+oy*factor),Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)));
  if(opts.systems&&span>60&&ay[2]>0){
    const px=Math.max(1,Math.round(span/175));
    for(const side of [-1,1]){
      const n=Math.min(7,Math.ceil((opts.scars?.[side>0?1:0]||0)/8));
      for(let j=0;j<n;j++){
        const pt=at(side*(.072+.04*(j%3)),.098,-.41+j*.115);
        const X=Math.round(pt.x),Y=Math.round(pt.y);
        ctx.fillStyle='#a69d89';ctx.fillRect(X-px,Y-px,px*4,px*3);
        ctx.fillStyle='#201f26';ctx.fillRect(X,Y,px*3,px*2);ctx.fillRect(X+px,Y-px,px,px*4);
      }
    }
  }
  ctx.restore();
  if(effects){
    if(exhaustInFront)drawEngineExhaust(ctx,nozzlePoint,running,{...opts,span},model.burner,towardTail);
    if(opts.night||opts.dayLights){
      drawNightNavigation(ctx,at,flexedTip(model,opts),{...opts,span});
    }
  }
}

function flexAt(model,u,flex){
  const d=cap((Math.abs(u)-.21)/(model.tip[0]-.21),0,1);
  return flex*d*d;
}
function flexedTip(model,opts){
  let [x,y,z]=model.tip;
  y+=opts.wingFlex??0;
  if(model.design.sweepPivot){
    const [px,pz]=model.design.sweepPivot;
    const a=wingRadians(opts.wingSweep),cs=Math.cos(a),sn=Math.sin(a);
    const u=x-px,w=(z-pz)*model.length;
    x=px+cs*u+sn*w;z=pz+(cs*w-sn*u)/model.length;
  }
  return [x,y,z];
}
// Return the projected planform as a single winding. The body, movable
// wings and tail share the same scale and pivots as the rendered mesh.
export function planform(id,sweep=0){
  const jet=mesh(id),{design,length}=jet,half=[];
  if(design.inlet){
    if(!jet.outline){
      // The outline shares some vertices with the mesh definition.
      const outline=fleetOutline(design);
      jet.outline=length===1?outline:outline.map(([x,z])=>[x,z*length]);
    }
    return jet.outline;
  }
  const pivot=design.sweepPivot,angle=wingRadians(sweep);
  if(pivot){
    for(const [z,x] of design.body)if(z>.86)half.push([x,z*length]);
    half.push([.134,.863],[.36,.855],[.36,.421],[.545,.108]);
  }else for(const [z,x] of design.body)if(z>design.wing[0][1])half.push([x,z*length]);
  for(let [x,z] of design.wing){
    if(pivot){
      const dx=x-pivot[0],dz=(z-pivot[1])*length;
      x=pivot[0]+dx*Math.cos(angle)+dz*Math.sin(angle);
      z=pivot[1]+(dz*Math.cos(angle)-dx*Math.sin(angle))/length;
    }
    if(!pivot||x>.545)half.push([x,z*length]);
  }
  if(pivot){
    // Intersect the moving trailing edge with the fixed seal instead of
    // tracing the buried wing root through the tail shadow at high sweep.
    const [x,z]=half.at(-1),tan=Math.tan(angle);
    const sealZ=(z+(x-.533)*tan-.178*tan*.32)/(1+.32*tan);
    if(sealZ>-.637)half.push([.533+.32*(sealZ+.178),sealZ]);
    half.push([.38,-.637],...design.tail.slice(2,5),[.343,-1.26],[.142,-1.26],[.125,-1.10]);
  }else for(const [x,z] of design.tail??[])half.push([x,z*length]);
  const [z,x]=design.body.at(-1);
  half.push([Math.max(x,.13),z*length]);
  return half.concat(half.slice().reverse().map(([x,z])=>[-x,z]));
}
export function engineOutlets(id){
  const model=mesh(id);
  return model.outlets??=model.nozzles.map(([x,y,z])=>[x,y,z*model.length]);
}
export function wheelContacts(id){
  const {design,length}=mesh(id);
  if(!design.gear)return [];
  const {nose,main,track=.325}=design.gear;
  return [[0,(nose[1]+.045)*length],[-track,(main[1]+.070)*length],[track,(main[1]+.070)*length]];
}
export function wingtip(modelId,plane){
  const model=mesh(modelId);
  const [u,h,z]=flexedTip(model,plane);
  return [u,h,z*model.length];
}

const sunlight={x:-.39,y:.84,z:-.37};
export function contactAxes(aircraft,camera,sun=sunlight){
  const sight=unit({x:aircraft.x-camera.x,y:aircraft.alt-camera.alt,z:aircraft.z-camera.z});
  const right=unit(cross(cameraAxes(camera).up,sight)),up=cross(sight,right);
  const local=axesFor(aircraft.heading,aircraft.pitch+(aircraft.cobraLift??0),aircraft.bank);
  return [local.right,local.up,local.forward].map(axis=>[dot(axis,right),-dot(axis,up),-dot(axis,sight),dot(axis,sun)]);
}

export function drawCockpitAft(ctx,v,aircraftId,night=false,elevatorAngle=0,wingSweep=0,pose={}){
  const jet=mesh(Object.hasOwn(designs,aircraftId)?aircraftId:'f18');
  let aft=jet.aft;
  if(!aft){
    // Use the actual airframe mesh behind the canopy. Cropping at a fuselage
    // station keeps the forward nacelles and cockpit out of the pilot's view.
    const faces=jet.faces.filter(face=>face.part===TAIL||face.part===ELEVATOR||Math.abs(face.part)===STABILATOR||face.part===SPEED_BRAKE||
      ((jet.design.sweepPivot||jet.design.inlet)&&wingPart(Math.abs(face.part)))||(
      face.part===BODY&&face.points.every(i=>jet.verts[i][2]<-.36)
    ));
    const used=new Map(),vertices=[],hinges=[];
    const remap=faces.map(face=>({...face,points:face.points.map(index=>{
      if(!used.has(index)){used.set(index,vertices.length);vertices.push(jet.verts[index]);hinges.push(jet.hinges[index]);}
      return used.get(index);
    })}));
    aft=jet.aft={...jet,verts:vertices,hinges,faces:remap};
  }
  ctx.save();ctx.beginPath();
  ctx.rect(v.w*.08,v.h*.57,v.w*.84,v.h*.43);ctx.clip();
  const span=Math.min(v.w*.75,v.h*1.44);
  paint(ctx,aft,v.cx,v.h*.97,span,Math.PI,.17,0,{reduced:true,powered:false,night,elevatorAngle,wingSweep,
    scars:pose.scars,aileronAngle:pose.aileronAngle,brakePose:pose.brakePose,flapAngle:pose.flapAngle,slatAngle:pose.slatAngle,wingFlex:pose.wingFlex});
  ctx.restore();
}

// Project the seat through the same axes as the aircraft. This also sets
// the pivot for the separately drawn glass when it tumbles away.
export function cockpitPoint(id,axes){
  const m=mesh(id),d=m.design,[,up,forward]=axes;
  const [rear,front,,height]=d.canopy??[.67,1.05,.1,.09];
  const h=(d.canopySill??.136)+height*.34;
  const z=lerp(rear,front,['f14','su30'].includes(id)?.66:.53)*m.length;
  return {x:(up[0]*h+forward[0]*z)*.5,y:(up[1]*h+forward[1]*z)*.5};
}
export function drawInterceptorJet(ctx,opts,aircraftId){
  const aspect=(opts.rear?Math.PI:0)+(opts.slip||0),elevation=.50-.21*(opts.gear||0);
  paint(ctx,mesh(Object.hasOwn(designs,aircraftId)?aircraftId:'f18'),opts.x,opts.y,opts.span,aspect,elevation,0,opts);
}

// Aspect zero shows the tail. Elevation is positive when looking down on the wings.
export function drawInterceptContact(ctx,x,y,size,aspect,bank,role,elevation=0,opts={}){
  const id=Object.hasOwn(designs,role)?role:'escort';
  paint(ctx,mesh(id,size<63&&!opts.portrait&&!opts.showMounts),x,y,size,aspect,elevation,bank,opts);
}

export function drawAircraftCard(ctx,aircraftId){
  const {width,height}=ctx.canvas;ctx.clearRect(0,0,width,height);
  paint(ctx,mesh(Object.hasOwn(designs,aircraftId)?aircraftId:'f18'),width*.5,height*.5,width-5,1.12,.60,-.11,
    {rounds:missileStations[aircraftId]?.length??0,showMounts:true},true);
}

export function mountedMissilePoint(jet,model,station,x=0,y=0,z=0){
  const [ax,ay,az]=jet.viewAxes,scale=jet.span/2;
  const bend=jet.wingFlex&&station.type&&!station.internal?flexAt(mesh(model),station.x,jet.wingFlex):0;
  const X=station.x+x,Y=station.y+y+bend,Z=(station.z+z)*(bodyLength[model]??1);
  return {x:jet.x+scale*(X*ax[0]+Y*ay[0]+Z*az[0]),y:jet.y+scale*(X*ax[1]+Y*ay[1]+Z*az[1])};
}

export function mountedGunPoint(jet,model,forward=0,spread=0){
  return mountedMissilePoint(jet,model,gunPorts[model]??gunPorts.f18,spread,-spread*.3,forward);
}

const missileMeshes=new WeakMap();
export function missileView(angle){
  return previewAxes(1.14,0,angle,{});
}

export function drawMissileModel(ctx,p,type,scale,axes,aircraftId){
  let model=missileMeshes.get(type);
  if(!model){
    const {verts,faces,face,parts}=meshWriter();
    missileFacets(type,(points,color,normal)=>face(points,color,BODY,normal));
    model={design:{},length:1,verts,faces,parts};
    missileMeshes.set(type,model);
  }
  const length=bodyLength[aircraftId]??1;
  const [right,up,forward]=axes;
  const viewAxes=length===1?axes:[right,up,[forward[0]*length,forward[1]*length,forward[2]*length,forward[3]]];
  paint(ctx,model,p.x,p.y,scale*2,0,0,0,{viewAxes});
  return viewAxes[2];
}
