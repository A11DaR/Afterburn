import {drawEngineExhaust,drawNightNavigation} from './night-art.js?v=tomcat-39';
import {axesFor,cameraAxes,cross,dot,unit} from './geometry.js?v=camera-4';
import {missileStations} from './missile-stores.js?v=tomcat-39';
import {missileFacets} from './missile-art.js?v=missiles-9';

// Original low-poly sprites. X runs outwards along the right wing, Y up, Z forward.
const BODY=0,WING=1,FLAP=2,ENGINE_FIRE=4,NOSE_GEAR=6,MAIN_GEAR=7,TAIL=8,CANOPY=9;
const PYLON=10,STORE=20,BAY_LEFT=30,BAY_RIGHT=31,BAY_DARK=32;
const AILERON=33,ELEVATOR=34,HOOK=35,WING_ROOT=36;
const wingPart=part=>part===WING||part===FLAP||part===AILERON;
const round=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const box=[[1,.48],[.78,1],[-.78,1],[-1,.48],[-1,-.63],[-.67,-1],[.67,-1],[1,-.63]];
const cap=(x,low,high)=>Math.max(low,Math.min(x,high));
const lerp=(a,b,t)=>a+(b-a)*t;
const wingSweepAngle=amount=>cap(amount??0,0,1)*Math.PI*48/180;

const designs={
  mig25:{skin:'a6b2b1',shadow:'65777a',light:'c3cbc5',accent:'be5b49',nose:'465753',
    body:[[1.86,.006,.009,.030],[1.76,.023,.025,.030],[1.51,.056,.055,.031],[1.26,.081,.083,.034],
      [1.10,.097,.096,.037],[.82,.121,.112,.037],[.53,.137,.104,.027],[.18,.172,.092,.015],
      [-.40,.177,.094,.006],[-.86,.140,.077,-.004],[-1.13,.071,.047,-.017]],
    radomeRings:5,wingLift:.076,wingThickness:.024,
    wing:[[.256,.54],[.37,.46],[.996,-.135],[1.003,-.407],[.225,-.59]],
    tail:[[.18,-.70],[.31,-.69],[.635,-.956],[.61,-1.16],[.173,-1.10]],
    fin:[.228,.19,-.39,.535,-.80,-1.045,-1.17],finBase:.076,motor:[.177,.157,.745,-1.22],
    shoulder:[[.755,.099,.101,.153,.120,.291,.124],[.565,.118,.117,.181,.139,.337,.116],
      [.20,.140,.107,.188,.138,.322,.106],[-.31,.133,.095,.186,.126,.320,.090],
      [-.71,.112,.079,.180,.112,.300,.071],[-.90,.099,.064,.177,.105,.279,.052]],
    canopy:[.692,1.133,.090,.106],canopySill:.118,gear:{nose:[-.069,.88],main:[-.078,-.21]}},
  f15c:{skin:'899ca9',shadow:'536575',light:'b9c7cd',accent:'d2a561',nose:'9ba8ad',
    body:[[1.67,.006,.009,.029],[1.51,.031,.037,.033],[1.32,.060,.062,.036],[1.10,.084,.083,.045],
      [.96,.097,.096,.052],[.66,.122,.107,.051],[.42,.130,.102,.049],
      [.04,.167,.107,.037],[-.44,.162,.084,.014],[-.83,.102,.062,-.001],[-1.05,.038,.038,-.011]],
    radomeRings:5,wingLift:.017,wingThickness:.027,
    wing:[[.208,.607],[.355,.531],[.996,-.115],[.987,-.396],[.188,-.530]],
    tail:[[.153,-.595],[.286,-.593],[.620,-.842],[.610,-.900],[.662,-.942],[.596,-1.197],[.15,-1.076]],
    fin:[.193,.054,-.435,.522,-.769,-1.007,-1.103],motor:[.156,.124,.678,-1.153],
    shoulder:[[.709,.108,.099,.159,.125,.263,.106],[.53,.116,.129,.173,.149,.293,.089],
      [.16,.126,.120,.176,.145,.293,.066],[-.36,.116,.099,.164,.130,.279,.063],
      [-.74,.100,.066,.158,.111,.255,.044],[-.90,.094,.055,.156,.100,.240,.039]],
    canopy:[.40,1.052,.105,.139],canopySill:.132,gear:{nose:[-.051,.77],main:[-.073,-.21]}},
  escort:{skin:'7e9faf',shadow:'3e5a72',light:'b3cacd',accent:'537e91',nose:'dbd8c6',
    body:[[1.52,.012,.014,0],[1.22,.053,.064,.016],[.91,.089,.096,.038],[.54,.125,.130,.061],
      [.12,.179,.124,.053],[-.40,.175,.094,.035],[-.83,.094,.068,.025],[-1.35,.032,.039,.037]],
    wing:[[.18,.53],[.44,.31],[1.018,-.23],[.99,-.37],[.18,-.54]],
    tail:[[.16,-.51],[.38,-.57],[.69,-.88],[.63,-1.08],[.17,-.97]],
    fin:[.25,.18,-.43,.49,-.80,-1.04,-.99],motor:[.236,.134,.34,-1.07],canopy:[.245,1.025,.126,.16]},
  bomber:{skin:'9e9d8d',shadow:'535e62',light:'cdc9ab',accent:'c1925e',nose:'a5aa9d',
    body:[[1.22,.017,.03,-.008],[1.06,.08,.102,.018],[.87,.125,.152,.036],[.62,.147,.165,.045],
      [.10,.15,.166,.043],[-.43,.128,.128,.050],[-.85,.075,.09,.068],[-1.11,.025,.040,.072]],
    wing:[[.10,.43],[.38,.35],[.75,.13],[1.19,-.20],[1.18,-.29],[.65,-.19],[.11,-.20]],
    tail:[[.055,-.66],[.18,-.68],[.47,-.91],[.44,-1.04],[.06,-.93]]}
};

const flanker=designs.escort;
designs.su30=flanker;
designs.su27={...flanker,skin:'899eac',shadow:'4d617b',nose:'a5ab9b',accent:'be6a57',
  fin:[.237,.088,-.44,.55,-.77,-1.03,-1.04],canopy:[.50,1.04,.119,.14]};
designs.su35={...flanker,skin:'77858d',shadow:'485868',light:'adc2c0',nose:'667783',accent:'cc9e75',
  wing:[[.16,.65],[.40,.43],[1.019,-.26],[.955,-.43],[.19,-.56]],
  fin:[.246,.118,-.42,.51,-.82,-1.10,-1.02],canopy:[.51,1.075,.122,.136]};
designs.f18={skin:'919d9e',light:'c4ceca',shadow:'576b74',accent:'d2a357',nose:'899a9c',
  body:[[1.58,.012,.014,.032],[1.33,.063,.078,.037],[.94,.104,.119,.052],[.55,.133,.139,.066],
    [.15,.191,.121,.046],[-.40,.194,.099,.011],[-.83,.117,.077,-.005],[-1.01,.047,.044,-.016]],
  wing:[[.13,.77],[.36,.48],[1.025,-.091],[1,-.19],[.96,-.41],[.18,-.51]],
  tail:[[.20,-.59],[.65,-.87],[.67,-1.16],[.27,-1.14]],fin:[.245,.34,-.51,.49,-.80,-1.08,-1.03],
  motor:[.171,.116,.49,-1.17],canopy:[.43,1.075,.120,.15]};
designs.f14={skin:'a9b0ae',light:'d9dad0',shadow:'637480',accent:'c75146',nose:'767c7a',
  body:[[1.82,.006,.011,.023],[1.66,.031,.032,.030],[1.44,.061,.066,.043],[1.23,.091,.095,.052],
    [.96,.115,.113,.061],[.66,.142,.125,.052],[.35,.190,.111,.035],[.02,.242,.092,.016],
    [-.40,.234,.080,.021],[-.74,.166,.060,.05],[-1.08,.115,.038,.067]],
  radomeRings:5,wingLift:.010,wingThickness:.030,sweepPivot:[.31,.432],
  wing:[[.276,.462],[.449,.355],[1.013,.037],[1.004,-.064],[.984,-.365],[.446,-.293]],
  tail:[[.16,-.65],[.369,-.68],[.61,-.94],[.56,-1.24],[.164,-1.13]],
  fin:[.295,.10,-.48,.535,-.797,-1.09,-1.20],finBase:.088,
  motor:[.255,.133,.585,-1.28],motorY:-.028,canopy:[.34,1.24,.112,.141],canopySill:.145,
  gear:{nose:[-.067,.91],main:[-.091,-.18]}};
designs.f16={skin:'8e9ba1',shadow:'4d6270',light:'c2cccb',accent:'d5a176',nose:'57636c',
  body:[[1.67,.008,.012,.014],[1.46,.052,.059,.02],[1.18,.096,.116,.059],[.81,.121,.136,.082],
    [.33,.158,.144,.048],[-.32,.161,.115,.014],[-.81,.133,.090,0],[-1.09,.104,.082,-.01]],
  wing:[[.126,.70],[.392,.38],[.935,-.17],[.907,-.47],[.16,-.51]],
  tail:[[.105,-.57],[.31,-.64],[.565,-.96],[.51,-1.12],[.13,-1.07]],
  fin:[0,0,-.37,.57,-.81,-1.08,-1.03],motor:[0,.149,.56,-1.23],canopy:[.35,1.15,.122,.18]};
designs.f22={skin:'858f96',light:'c5cdcb',shadow:'485b69',accent:'b9ac89',nose:'9bacae',
  body:[[1.66,.018,.012,.025],[1.37,.081,.069,.032],[1.06,.146,.107,.041],[.73,.178,.134,.042],
    [.46,.244,.124,.028],[.08,.295,.118,.008],[-.52,.245,.097,.012],[-1.08,.135,.060,.031]],
  wing:[[.19,.67],[.50,.38],[1.04,-.10],[.975,-.26],[.62,-.52],[.19,-.57]],
  tail:[[.20,-.62],[.43,-.65],[.77,-.98],[.57,-1.21],[.21,-1.15]],fin:[.243,.57,-.46,.48,-.80,-1.01,-1.04],
  motor:[.174,.134,.68,-1.18],canopy:[.39,1.16,.122,.15]};
designs.a10={skin:'8f9990',shadow:'596762',light:'b5beb2',accent:'b9a47a',nose:'8d9891',
  body:[[1.12,.024,.026,-.016],[1.01,.079,.075,-.011],[.83,.113,.111,.001],[.57,.143,.137,.012],
    [.17,.171,.136,.012],[-.28,.161,.123,.025],[-.70,.131,.085,.041],[-1.02,.074,.061,.062],[-1.20,.033,.036,.061]],
  wing:[[.13,.325],[.45,.308],[.994,.207],[1.014,.10],[.988,-.221],[.17,-.343]],
  tail:[[.075,-.82],[.44,-.837],[.61,-.96],[.60,-1.236],[.084,-1.197]],
  fin:[.532,.055,-.860,.380,-1.01,-1.207,-1.242],finBase:.037,
  motor:[.313,.143,-.37,-1.18],motorY:.231,canopy:[.393,.773,.124,.132],canopySill:.128};
designs.su25={skin:'879075',shadow:'555e4c',light:'b3b298',accent:'af8c64',nose:'788374',
  body:[[1.28,.012,.020,-.021],[1.13,.066,.073,-.026],[.90,.105,.099,-.018],[.66,.129,.133,-.005],
    [.225,.163,.137,.002],[-.28,.161,.121,.014],[-.65,.128,.086,.019],[-1.07,.062,.058,.028],[-1.24,.037,.037,.039]],
  wing:[[.155,.435],[.34,.345],[.968,.094],[1.012,.005],[.951,-.242],[.186,-.384]],
  tail:[[.093,-.653],[.31,-.76],[.565,-.892],[.535,-1.13],[.098,-1.079]],
  fin:[0,0,-.43,.464,-.82,-1.132,-1.185],singleTail:true,
  motor:[.234,.136,.39,-1.114],motorY:-.05,canopy:[.335,.855,.108,.139],canopySill:.119};
designs.f35={skin:'82939f',shadow:'526070',light:'bac7cf',accent:'8ba5ca',nose:'647581',
  body:[[1.54,.015,.015,.021],[1.29,.074,.062,.024],[.97,.146,.094,.049],[.65,.205,.135,.048],
    [.31,.278,.164,.014],[-.18,.304,.149,.007],[-.68,.253,.127,.004],[-1.07,.165,.115,.008],[-1.27,.122,.11,-.005]],
  wing:[[.24,.39],[.55,.17],[.987,-.063],[1,-.357],[.24,-.56]],
  tail:[[.171,-.656],[.293,-.661],[.703,-.974],[.661,-1.231],[.205,-1.157]],
  fin:[.188,.55,-.553,.544,-.837,-1.13,-1.225],twinTail:true,
  motor:[0,.134,.35,-1.31],motorY:-.01,canopy:[.31,1.051,.125,.17],
  shoulder:[[.62,.120,.052,.212,.10,.304,.014],[.41,.150,.105,.236,.15,.345,.03],
    [.11,.194,.133,.247,.158,.326,.054],[-.55,.175,.093,.216,.104,.275,.04]]};
for(const [id,nose,main] of [
  ['f18',[-.063,.84],[-.085,-.21]],['f16',[-.059,.77],[-.094,-.12]],
  ['f22',[-.060,.81],[-.10,-.26]],['a10',[-.065,.59],[-.083,-.18]],['su25',[-.064,.63],[-.091,-.17]]
])designs[id].gear={nose,main};
const bodyLength={f35:1.04,mig25:1.09,f15c:1.08,su27:1.22,su30:1.25,su35:1.22,escort:1.25,bomber:1.34,f18:1.19,f14:.64,f16:1.24,f22:1.23,a10:.87,su25:1.02};
const tomcatShadowScale=5.2,tomcatShadowLength=tomcatShadowScale*bodyLength.f14;
const tomcatShadowSide=[[0,1.82],[.095,1.23],[.142,.92],[.247,.691],[.425,.437],[.455,.315],
  [.434,-.276],[.331,-.577],[.369,-.68],[.61,-.94],[.56,-1.24],[.378,-1.20],[.365,-1.28],
  [.145,-1.28],[.134,-1.08],[0,-1.08]].map(([x,z])=>[x*tomcatShadowScale,z*tomcatShadowLength]);
const tomcatShadowBody=tomcatShadowSide.concat(tomcatShadowSide.slice(1,-1).reverse().map(([x,z])=>[-x,z]));

export function tomcatShadowOutlines(amount){
  const angle=wingSweepAngle(amount),sin=Math.sin(angle),cos=Math.cos(angle);
  const [px,pz]=designs.f14.sweepPivot;
  const right=designs.f14.wing.map(([x,z])=>{
    const dx=(x-px)*tomcatShadowScale,dz=(z-pz)*tomcatShadowLength;
    return [px*tomcatShadowScale+dx*cos+dz*sin,pz*tomcatShadowLength+dz*cos-dx*sin];
  });
  const left=right.map(([x,z])=>[-x,z]).reverse();
  return [tomcatShadowBody,right,left];
}
const burnerTone={mig25:'blue',f15c:'orange',f18:'orange',f14:'orange',f16:'orange',f22:'blue',
  f35:'blue',su27:'orange',su30:'blue',su35:'blue',escort:'blue'};
// Attachment points in the rendered meshes, in model units.
const flankerGun={x:.16,y:.106,z:.68};
const gunPorts={
  f18:{x:0,y:.144,z:1.13},f14:{x:-.080,y:.043,z:1.17},f16:{x:-.128,y:.106,z:.87},
  f22:{x:.221,y:.125,z:.56},f35:{x:-.216,y:.111,z:.64},
  f15c:{x:.155,y:.105,z:.69},mig25:{x:0,y:-.034,z:1.42},
  su27:flankerGun,su30:flankerGun,su35:flankerGun,
  a10:{x:.037,y:-.062,z:1.247},su25:{x:-.041,y:-.062,z:1.321},
  bomber:{x:0,y:-.078,z:1.105}
};
const smoothRound=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);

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
  const verts=[],faces=[],seen=new Map();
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
  return {verts,faces,face};
}

function makeMesh(id){
  const design=designs[id],{verts,faces,face:writeFace}=meshWriter();
  const isFlanker=id==='escort'||id.startsWith('su'),tandem=id==='escort'||id==='su30',bomber=id==='bomber';
  const tomcat=id==='f14',twinSeat=tandem||tomcat;
  const single=id==='f16'||id==='f35',tailFinPart=TAIL;
  const tipRise={mig25:-.072,f15c:.017,escort:-.038,bomber:.105}[id]??(isFlanker?-.038:.025);
  const wingLift=design.wingLift??0,wingThickness=design.wingThickness??.035;
  const wingOffset=x=>{
    const span=cap((Math.abs(x)-.22)/(id==='bomber'?.97:.78),0,1);
    return wingLift+tipRise*span+(isFlanker?.042*4*span*(1-span):0);
  };
  const wing=design.wing,root=wing.at(-1),tip=bomber?wing[4]:wing.at(-2);
  const hingeRoot=[root[0],root[1]+(bomber?.098:.147)],hingeTip=[tip[0],tip[1]+(bomber?.089:.117)];
  const wingHinge=x=>lerp(hingeRoot[1],hingeTip[1],(x-root[0])/(tip[0]-root[0]));
  const split=bomber?wing.at(-2):[lerp(root[0],tip[0],.57),lerp(root[1],tip[1],.57)];
  const hingeSplit=[split[0],wingHinge(split[0])],wingY=bomber?.074:.035;
  const tail=design.tail,tailHeight=bomber?.102:.034;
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
    if(wingPart(Math.abs(part)))points=points.map(([x,y,z])=>[x,y+wingOffset(x),z]);
    writeFace(points,hex,part,out);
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
    face(top,hex,part);face(base,design.shadow,part,[0,-1,0]);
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
      const mark=(shape,color)=>face(shape.map(([h,ch])=>finMark(h,ch)),color,tailFinPart,[hand,0,0]);
      const band=id==='bomber'?.75:.86;
      mark([[band,0],[1,0],[1,1],[band,1]],id==='f15c'?design.shadow:design.accent);
      // A recessed rudder catches light independently of the fixed fin.
      mark([[.095,.69],[.78,.65],[.84,.96],[.12,.98]],isFlanker?'68899d':design.shadow);
      mark([[.065,.66],[.74,.61],[.785,.627],[.080,.686]],design.light);
      mark([[.16,.11],[.44,.15],[.44,.27],[.155,.24]],design.shadow);
      mark([[.19,.13],[.225,.133],[.225,.207],[.19,.204]],design.light);
      if(id==='mig25'||isFlanker){
        const center=finMark(.54,.42,.0045);
        const corners=Array.from({length:10},(_,i)=>{
          const a=Math.PI/2+i*Math.PI/5,r=i%2?.46:1;
          return finMark(.54+Math.sin(a)*r*.17,.42+Math.cos(a)*r*.23,.0045);
        });
        for(let i=0;i<10;i++)face([center,corners[i],corners[(i+1)%10]],id==='mig25'?design.accent:'a56155',TAIL,[hand,0,0]);
      }else if(id==='f15c'){
        mark([[.37,.19],[.62,.26],[.59,.48],[.54,.40],[.42,.51],[.41,.63],[.34,.57]],design.light);
      }else{
        mark([[.45,.08],[.65,.04],[.58,.63],[.44,.68]],design.light);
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
    const lipTravel=id==='mig25'?.13:id==='f15c'?.085:0;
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
      const wellBelowCockpit=isFlanker?-.032:.005;
      loft([lip,shell(front-.26,1.04,1.05,cy+wellBelowCockpit,section),
        shell(back+.51,1.07,1.22,cy+.027),shell(back+.28,1.02,1.03)],design.skin);
    }
    loft([lip,throat],design.light);
    const dark=mouth(id==='bomber'?.035:.078,.76);
    loft([throat,dark],rectangular?'53646b':'445660');
    face(dark,'233039',BODY,[0,0,1]);
    if(id==='bomber'){
      face(shell(front-.024,.22,.22),'879399',BODY,[0,0,1]);
      face(shell(back-.002,.60,.59),'47525a',BODY,[0,0,-1]);
      face(shell(back-.004,.40,.39),'26343b',BODY,[0,0,-1]);
      return;
    }
    // A cold metal collar and the individual nozzle petals remain visible with the engine off.
    const petals=id==='mig25'?['87938f','657673','818983','687a7b']:
      ['687782','879099','576775','89949a'];
    const collar=shell(back+.28,1.025,1.04),join=shell(back+.19,1.03,1.025);
    const exitSection=id==='f22'?box:round;
    const exhaust=(z,wx,hy)=>shell(z,wx,hy,cy,exitSection);
    const rim=exhaust(back,.87,.85);
    loft([collar,join],id==='mig25'?'84928c':'788793');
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
    const {nose,main}=design.gear,noseAxle=nose[1]+.045,mainAxle=main[1]+.070;
    strut([0,nose[0],nose[1]],[0,-.353,noseAxle],.022,NOSE_GEAR);
    strut([0,nose[0],nose[1]-.12],[0,-.272,noseAxle-.005],.011,NOSE_GEAR);
    if(id==='mig25'||tomcat){
      for(const side of [-1,1])gearWheel(side*.034,-.362,noseAxle,.070,.020,NOSE_GEAR);
    }else gearWheel(0,-.362,noseAxle,.070,.027,NOSE_GEAR);
    for(const side of [-1,1]){
      strut([side*.205,main[0],main[1]],[side*.303,-.348,mainAxle],.025,MAIN_GEAR);
      strut([side*.15,main[0],main[1]+.085],[side*.285,-.294,mainAxle],.014,MAIN_GEAR);
      gearWheel(side*.325,-.350,mainAxle,.082,.027,MAIN_GEAR);
    }
  }

  const hull=design.body.map(([z,rx,ry,y])=>ring(0,y,z,rx,ry,id==='f22'?round:smoothRound));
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
    const section=id==='f22'?round:smoothRound;
    let contour=0;
    for(let i=1;i<=section.length/4+1;i++){
      const [x0,y0]=section[i-1],[x1,y1]=section[i];
      if(side>=x1){contour=lerp(y1,y0,(side-x1)/(x0-x1));break;}
    }
    return [fraction*rx,lerp(front[3],back[3],t)+ry*contour+.006,z];
  }
  const dorsal=(points,hex)=>face(points.map(([fraction,z])=>hullTop(fraction,z)),hex);
  for(const s of [-1,1]){
    dorsal([[s*.09,.36],[s*.38,.22],[s*.31,-.42],[s*.09,-.66]],design.shadow);
    dorsal([[s*.10,.29],[s*.27,.20],[s*.22,-.41],[s*.10,-.53]],design.skin);
    for(const z of [.06,-.08,-.22]){
      dorsal([[s*.45,z],[s*.70,z-.018],[s*.69,z-.048],[s*.44,z-.028]],design.shadow);
    }
    // Fasteners and narrow maintenance seams resolve when the airframe is near the camera.
    for(const z of [.54,.18,-.25,-.57]){
      dorsal([[s*.24,z],[s*.83,z-.019],[s*.82,z-.034],[s*.24,z-.015]],design.shadow);
      dorsal([[s*.33,z-.030],[s*.77,z-.046],[s*.76,z-.055],[s*.33,z-.038]],design.light);
    }
  }
  for(const s of [-1,1]){
    const fixed=[...wing.slice(0,bomber?4:-2),hingeTip,hingeRoot];
    const surfaceThickness=bomber?.036:wingThickness-.010;
    plate(s,fixed,wingY,bomber?.050:wingThickness,design.skin,s*WING);
    plate(s,[hingeRoot,hingeSplit,split,root],wingY-.001,surfaceThickness,design.shadow,s*FLAP);
    plate(s,[hingeSplit,hingeTip,tip,split],wingY-.001,surfaceThickness,design.skin,s*AILERON);
    for(const [a,b,part] of [[hingeRoot,hingeSplit,FLAP],[hingeSplit,hingeTip,AILERON]]){
      panel(s,[[a[0],a[1]-.013],[b[0],b[1]-.013],[b[0],b[1]-.034],[a[0],a[1]-.034]],wingY+.001,design.light,s*part);
    }
    if(bomber){
      panel(s,[[.13,.409],[.377,.328],[.748,.109],[1.14,-.193],[1.09,-.176],[.735,.087],[.365,.29],[.13,.366]],.078,design.light,s*WING);
      panel(s,[[.19,-.058],[.65,-.058],[1.08,-.158],[1.12,-.179],[.64,-.113],[.19,-.086]],.080,design.shadow,s*WING);
      for(const [x,z,r] of [[.375,.53,.077],[.763,.285,.068]]){
        const high=.060+.105*Math.max(0,(x-.22)/.97);
        const pylon=[[high,z-.22],[high,z-.36],[-.103,z-.32],[-.099,z-.09],[-.06,z-.12]];
        for(const outer of [-1,1]){
          face(pylon.map(([y,depth])=>[s*x+outer*.019,y,depth]),outer===s?'798486':design.shadow,BODY,[outer,0,0]);
        }
        pod(s*x,-.142,z,z-.50,r,r*1.04,false);
      }
    }else{
      const [rx,rz]=wing[0],leadingTip=wing.at(-3);
      const front=(t,offset)=>[lerp(rx,leadingTip[0],t),lerp(rz,leadingTip[1],t)-offset];
      if(!tomcat)panel(s,[front(.05,.022),front(.98,.010),front(.92,.032),front(.06,.060)],.039,design.light,s*WING);
      const wingPlan=([t,chord])=>[lerp(rx,leadingTip[0],t),lerp(lerp(rz,leadingTip[1],t),lerp(hingeRoot[1],hingeTip[1],t),chord)];
      const wingPanel=(coords,hex,layer=.041)=>panel(s,coords.map(wingPlan),layer,hex,s*WING);
      const underside=[[.12,.66],[.73,.65],[.78,.74],[.51,.76],[.41,.84],[.18,.83]].map(wingPlan);
      face(underside.map(([x,z])=>[s*x,.032-wingThickness,z]),isFlanker?'91acb3':'81929a',s*WING,[0,-1,0]);
      if(tomcat){
        const wingSkin=(points,color,y=wingY+.003)=>panel(s,points,y,color,s*WING);
        wingSkin([[.503,.310],[.997,.022],[.995,-.008],[.511,.282]],'c9cec4');
        wingSkin([[.546,.105],[.968,-.138],[.966,-.170],[.557,.077]],'808e92');
        wingSkin([[.725,.065],[.788,.026],[.785,-.037],[.723,-.004]],'9ca7a6');
        wingSkin([[.866,-.083],[.925,-.118],[.925,-.169],[.866,-.142]],'ad6b59',wingY+.005);
      }else if(id==='mig25'){
        wingPanel([[.11,.34],[.61,.345],[.66,.405],[.14,.36]],'73878b');
        wingPanel([[.39,.31],[.40,.33],[.41,.94],[.397,.95]],'839599');
        const stencil=[[0,-.089],[.021,-.021],[.075,-.018],[.033,.017],[.047,.063],[0,.033],[-.046,.063],[-.031,.017],[-.073,-.018],[-.020,-.022]];
        const star=stencil.map(([u,v])=>[.60+u,.59+v]);
        for(let i=0;i<star.length;i++)wingPanel([[.60,.59],star[i],star[(i+1)%star.length]],design.accent);
      }else{
        const offset=s<0?.08:0;
        wingPanel([[.03,.44],[.28,.19+offset],[.47,.36],[.60,.32+offset],[.77,.57],[.52,.60],[.37,.52],[.20,.74],[.05,.68]],
          isFlanker?'4c738c':'5d7186');
        wingPanel([[.30,.80],[.51,.65],[.65,.70],[.79,.61],[.71,.86],[.48,.91]],isFlanker?'aac5c8':'99acb7');
      }
      // Spar seams, access hatches and stencil dots follow the material as the wing rolls.
      if(!tomcat){
        for(const [t0,t1,chord] of [[.13,.77,.24],[.14,.90,.69],[.16,.66,.91]]){
          wingPanel([[t0,chord],[t1,chord+.013],[t1,chord+.028],[t0,chord+.012]],design.shadow,.043);
        }
        for(const t of [.22,.43,.70]){
          const hatch=[[t,.42],[t+.15,.48],[t+.14,.60],[t,.55]];
          wingPanel(hatch,design.shadow,.044);
          wingPanel([[t+.014,.445],[t+.129,.489],[t+.119,.575],[t+.016,.54]],design.skin,.045);
        }
        for(const t of [.24,.28,.32,.50,.54,.58]){
          wingPanel([[t,.82],[t+.018,.82],[t+.018,.85],[t,.85]],design.light,.046);
        }
        for(const chord of [.36,.58,.77]){
          wingPanel([[.36,chord],[.82,chord-.016],[.83,chord-.006],[.36,chord+.009]],design.light,.044);
          wingPanel([[.40,chord+.011],[.77,chord+.001],[.78,chord+.014],[.41,chord+.022]],design.shadow,.043);
        }
        const markZ=lerp(rz,leadingTip[1],.86)-.09;
        panel(s,[[.855,markZ+.043],[.925,markZ-.020],[.926,markZ-.079],[.854,markZ-.015]],.043,design.accent,s*WING);
      }
      const nav=wing.at(-3),back=wing.at(-2);
      const tipShape=[[nav[0]-.028,nav[1]+.010],[nav[0]+.008,nav[1]],
        [lerp(nav[0],back[0],.25)+.006,lerp(nav[1],back[1],.25)],[nav[0]-.031,nav[1]-.055]];
      plate(s,tipShape,.041,wingThickness+.002,s<0?'bd594d':'92b5a3',s*WING);
      if(tomcat){
        // The glove is fixed to the fuselage and covers the inboard edge of the moving panel.
        plate(s,[[.12,.892],[.247,.691],[.425,.437],[.455,.315],[.434,-.276],[.331,-.577],[.172,-.620]],
          .096,.047,design.skin,WING_ROOT);
        panel(s,[[.158,.765],[.267,.622],[.416,.421],[.426,.368],[.265,.532]],.100,design.light,WING_ROOT);
        panel(s,[[.284,.497],[.349,.463],[.372,.384],[.322,.326],[.273,.377]],.102,design.shadow,WING_ROOT);
        panel(s,[[.205,-.19],[.360,-.25],[.341,-.464],[.199,-.548]],.102,'909b9a',WING_ROOT);
        panel(s,[[.236,.607],[.292,.533],[.308,.485],[.256,.537]],.103,design.accent,WING_ROOT);
      }else if(isFlanker){
        // Canards sit clear of the main wing in profile. The serpentine shoulder blends into the fuselage behind them.
        if(tandem)plate(s,[[.125,.78],[.24,.72],[.49,.47],[.46,.394],[.185,.49],[.14,.55]],.111,.028,design.light);
        fairing(s,[[.76,.10,.079,.13,.120,.18,.076],[.47,.10,.128,.21,.156,.32,.067],
          [.16,.11,.149,.22,.175,.42,.049],[-.34,.12,.128,.22,.158,.36,.056],[-.68,.105,.094,.224,.140,.30,.080]],'7798ad');
        plate(s,[[.105,-.80],[.22,-.74],[.21,-.97],[.12,-1.11]],-.11,.034,design.shadow);
      }else if(design.shoulder){
        fairing(s,design.shoulder,id==='mig25'?'8d9c99':'6e8191');
      }else if(!single&&id!=='a10'&&id!=='su25'){
        fairing(s,[[.805,.13,.086,.16,.149,.25,.125],[.54,.124,.130,.19,.177,.34,.116],
          [.20,.118,.145,.195,.182,.345,.092],[-.35,.116,.112,.187,.178,.319,.082],
          [-.70,.117,.088,.186,.157,.306,.054],[-.89,.129,.072,.186,.133,.281,.052]],'586e84');
        if(id==='f18')plate(s,[[.10,.99],[.23,.69],[.43,.48],[.38,.40],[.15,.55]],.095,.035,design.skin);
        const ramp=[[.137,.804],[.25,.78],[.344,.553],[.266,.578],[.152,.655]];
        panel(s,ramp,.157,'a2afb1');
      }
      const [cx,width,frontZ,backZ]=design.motor;
      if(!single||s===1){
        const y=design.motorY??(single?-.115:-.033);
        const tall=width*(id==='f22'?.59:.92);
        if(id==='a10')plate(s,[[.12,-.43],[.323,-.55],[.297,-.91],[.11,-.87]],.205,.081,design.skin);
        pod(s*cx,y,frontZ,backZ,width,tall,!isFlanker&&!single&&id!=='a10'&&id!=='su25');
        if(s>0){
          loft([ring(cx,y,backZ-.011,.078,.10),ring(cx+.07,.11,backZ-.32,.145,.12),
            ring(cx+.13,.215,backZ-.78,.042,.034)],'d66a42',ENGINE_FIRE);
          loft([ring(cx+.065,.12,backZ-.31,.082,.070),ring(cx+.096,.20,backZ-.63,.022,.03)],'ffc172',ENGINE_FIRE);
        }
      }
      const [x,cant,rootZ,topY,topFront,topBack,rearZ]=design.fin;
      const finBase=design.finBase??.055;
      if(((!single||design.twinTail)&&!design.singleTail)||s===1)fin(s*x,cant,[[finBase,rootZ],[topY,topFront],[topY*.99,topBack],[finBase,rearZ]]);
      if(id==='mig25'){
        const strake=[[.194,-.127,-.67],[.224,-.224,-.98],[.230,-.216,-1.094],[.202,-.123,-1.084]];
        for(const side of [-1,1]){
          const skin=strake.map(([x,y,z])=>[s*x+side*.005,y,z]);
          face(skin,side===s?design.skin:design.shadow,TAIL,[side,0,0]);
        }
      }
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
    const shape=twinSeat?[[1,.24,.12],[.86,.75,.70],[.72,.92,.92],[.62,.95,.93],[.57,.96,.96],
      [.43,1,1.18],[.21,.85,.98],[0,.44,.28]]:
      [[1,.25,.17],[.78,.78,.81],[.71,.89,.92],[.66,.94,.98],[.48,1,1],[.21,.79,.69],[0,.34,.10]];
    const arc=([t,rx,ry],i)=>{const a=i*Math.PI/5;return [width*rx*Math.cos(a),floor+tall*ry*Math.sin(a),lerp(rear,front,t)];};
    const glass=(id==='f15c'||id==='f22')?['364858','756f68','bab498','7a8584','35485a']:
      id==='mig25'?['344a55','547482','a7b9b4','6d868c','324c5a']:['30495e','547b8d','acc1bf','668f9e','334f65'];
    for(let j=1;j<shape.length;j++)for(let i=0;i<5;i++){
      const frame=twinSeat?j===4:id==='f16'?false:j===3;
      face([arc(shape[j-1],i),arc(shape[j-1],i+1),arc(shape[j],i+1),arc(shape[j],i)],
        frame?design.shadow:glass[i],CANOPY,[Math.cos((i+.5)*Math.PI/5),Math.sin((i+.5)*Math.PI/5),0]);
    }
    if(id==='f15c'){
      dorsal([[-.72,.25],[.72,.25],[.66,-.16],[.27,-.32],[-.27,-.32],[-.66,-.16]],design.shadow);
      dorsal([[-.63,.222],[.63,.222],[.56,-.133],[.22,-.273],[-.22,-.273],[-.56,-.133]],'879caa');
    }else if(tandem){
      const boom=(z,wx,hy)=>ring(0,.042,z,wx,hy);
      loft([boom(-.77,.102,.069),boom(-.98,.081,.070),boom(-1.30,.041,.052),boom(-1.39,.015,.022)],'7192a1');
    }
    if(design.gear)undercarriage();
    if(id==='f18'){
      strut([0,-.08,-.82],[0,-.36,-1.25],.018,HOOK);
      strut([0,-.36,-1.25],[0,-.37,-1.36],.029,HOOK);
    }
    // Latches run along the base of the glazing and stay below the pilot's sightline.
    for(const s of [-1,1]){
      const x=s*width*.92,z=lerp(rear,front,.43),rail=floor+.019;
      face([[x,rail,z-.18],[x*.98,rail+.029,z-.13],[x*.98,rail+.029,z+.20],[x,rail,z+.245]],
        design.shadow,CANOPY,[s,0,0]);
      for(const k of [-.08,.04,.16]){
        face([[x+s*.003,rail+.008,z+k],[x+s*.003,rail+.025,z+k],[x+s*.003,rail+.025,z+k+.024],[x+s*.003,rail+.008,z+k+.024]],
          design.light,CANOPY,[s,0,0]);
      }
    }
  }
  if(id==='a10'||id==='su25'){
    const {x,y,z}=gunPorts[id];
    loft([ring(x,y,z-.001,.022,.022),ring(x,y,z-.033,.030,.029),ring(x,y,z-.181,.034,.029)],'52615d');
    face(ring(x,y,z,.021,.021),'303a3b',BODY,[0,0,1]);
  }
  if(id==='f22'||id==='f35'){
    face([[-.183,-.166,-.38],[.183,-.166,-.38],[.183,-.166,.56],[-.183,-.166,.56]],'19232b',BAY_DARK,[0,-1,0]);
    for(const side of [-1,1]){
      const part=side<0?BAY_LEFT:BAY_RIGHT;
      const panel=(u,h,z)=>[side*u,h,z];
      loft([-.38,.56].map(z=>[panel(.188,-.147,z),panel(.016,-.147,z),panel(.016,-.163,z),panel(.188,-.163,z)]),design.shadow,part);
      for(const z of [-.30,-.12,.06,.24,.42]){
        face([panel(.032,-.145,z),panel(.17,-.145,z),panel(.17,-.145,z+.014),panel(.032,-.145,z+.014)],design.light,part);
      }
    }
  }else{
    const stations=missileStations[id]??[];
    for(const [slot,m] of stations.entries()){
      const {x,y,z,type}=m,{radius}=type;
      const pylon=PYLON+slot,store=STORE+slot;
      const railY=y+radius+.005,railTop=Math.max(railY+.004,wingOffset(x)-wingThickness*.65);
      const hand=Math.sign(x),base=x-(Math.abs(x)>.91?hand*.028:0);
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
  const [engineX=0,radius=0,,nozzleZ=0]=design.motor??[];
  const engineY=design.motorY??(engineX===0?-.115:-.033);
  const nozzles=id==='bomber'?[-1,1].flatMap(side=>[[side*.375,-.142,.03,.077],[side*.763,-.142,-.215,.068]]):
    (engineX===0?[0]:[-engineX,engineX]).map(x=>[x,engineY,nozzleZ,radius]);
  const [tipX,tipZ]=design.wing.at(-3);
  const hinges=verts.map(([x,,,part])=>part===ELEVATOR?[tailHeight,tailHinge(Math.abs(x))]:
    Math.abs(part)===FLAP||Math.abs(part)===AILERON?[wingY+wingOffset(x),wingHinge(Math.abs(x))]:null);
  return {design,verts,faces,hinges,length:bodyLength[id],stations:missileStations[id],nozzles,
    tip:[tipX,tomcat?wingY+wingOffset(tipX):bomber?.078:.047,tipZ],burner:burnerTone[id]};
}

const meshCache=new Map(),buffers=new Map();
function mesh(id){
  if(!meshCache.has(id))meshCache.set(id,makeMesh(id));
  return meshCache.get(id);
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
const projectedMeshes=new WeakMap();
function paint(ctx,model,x,y,span,aspect,elevation,screenBank,opts={},fit=false){
  if(!(span>0))return;
  const unit=span<25?16:span<52?33:span<87?54:span<126?77:span<168?105:128;
  const buf=surface(ctx,unit),center=buf.size/2;
  const [ax,ay,az]=opts.viewAxes||previewAxes(aspect,elevation,screenBank,opts);
  const lost=opts.wingLoss?.side,age=opts.wingLoss?.age||0;
  const flap=opts.flapAngle??0,aileron=opts.aileronAngle??0,flapBend=bendDegrees(flap);
  const sweepPivot=model.design.sweepPivot;
  const sweep=sweepPivot?wingSweepAngle(opts.wingSweep):0;
  const sw=Math.sin(sweep),cw=Math.cos(sweep);
  // Rotate in the same proportions as the projected airframe. The static glove masks the hinge.
  const sweepX=sw*model.length,sweepZ=sw/model.length;
  const bends={[-FLAP]:flapBend,[FLAP]:flapBend,[-AILERON]:bendDegrees(flap*.20+aileron),
    [AILERON]:bendDegrees(flap*.20-aileron),[ELEVATOR]:bendDegrees(opts.elevatorAngle??0)};
  const gear=cap(opts.gear||0,0,1),fold=opts.gearFold??0;
  const compression=.43*(opts.gearCompression??0)+.16*fold;
  const retraction=cap((1-gear)*Math.PI*.50+fold*1.16,0,Math.PI*.50);
  const cg=Math.cos(retraction),sg=Math.sin(retraction);
  const flicker=!opts.onFire||opts.reduced?0:Math.sin(Math.floor((opts.time||0)*12)*2.1);
  const fireLength=.91+flicker*.087,tailZ=model.design.motor?.[3];
  const door=(opts.bay??0)*1.37,cd=Math.cos(door),sd=Math.sin(door);
  const obscuredMount=slot=>lost&&Math.sign(model.stations[slot].x)===lost&&Math.abs(model.stations[slot].x)>.3;
  const detaches=part=>lost&&wingPart(part*lost);
  const hide=part=>(part===ENGINE_FIRE&&!opts.onFire)||(part===HOOK&&!opts.hook)||((part===NOSE_GEAR||part===MAIN_GEAR)&&gear<.01)||
    (part>=STORE&&part<BAY_LEFT&&(part-STORE>=(opts.rounds??0)||obscuredMount(part-STORE)))||
    (part>=PYLON&&part<STORE&&(!opts.showMounts||obscuredMount(part-PYLON)))||(part===BAY_DARK&&door<.015)||
    (age>1.3&&detaches(part));
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  let points=projectedMeshes.get(model);
  if(!points){
    points=Array.from({length:model.verts.length},()=>[0,0,0]);
    projectedMeshes.set(model,points);
  }
  for(let i=0;i<model.verts.length;i++){
    let [u,h,z,part]=model.verts[i];
    if(hide(part))continue;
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
    if(sweep&&wingPart(Math.abs(part))){
      const side=Math.sign(part),[px,pz]=sweepPivot,dx=u*side-px,dz=z-pz;
      u=side*(px+dx*cw+dz*sweepX);z=pz+dz*cw-dx*sweepZ;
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
    if(hide(face.part))continue;
    let [nx,ny,nz]=face.normal;
    const bend=bends[face.part];
    if(bend)[ny,nz]=[ny*bend[0]+nz*bend[1],nz*bend[0]-ny*bend[1]];
    if(sweep&&wingPart(Math.abs(face.part))){
      const hand=Math.sign(face.part);[nx,nz]=[nx*cw+nz*sw*hand,nz*cw-nx*sw*hand];
    }
    const light=ax[3]*nx+ay[3]*ny+az[3]*nz;
    const view=ax[2]*nx+ay[2]*ny+az[2]*nz;
    const reflection=Math.max(0,light*.69+view*.30);
    const shine=face.part===CANOPY?reflection**4*3.8:reflection**7*1.5;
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
  const factor=fit?Math.min(span/w,(ctx.canvas.height-4)/h):span/(unit*2);
  const ox=fit?-w/2:l-center,oy=fit?-h/2:t-center;
  const at=(u,h,z)=>({x:x+span*.5*(u*ax[0]+h*ay[0]+z*model.length*az[0]),
    y:y+span*.5*(u*ax[1]+h*ay[1]+z*model.length*az[1])});
  // Let the airframe cover the plume from the nose. From behind, the lit exit sits over the nozzle.
  const effects=opts.powered&&!fit,towardTail=-az[2];
  const exhaustInFront=towardTail>.12;
  if(effects&&!exhaustInFront)drawEngineExhaust(ctx,at,model.nozzles,{...opts,span},model.burner);
  ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.drawImage(buf.canvas,l,t,w,h,Math.round(x+ox*factor),Math.round(y+oy*factor),Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)));
  ctx.restore();
  if(effects){
    if(exhaustInFront)drawEngineExhaust(ctx,at,model.nozzles,{...opts,span},model.burner,towardTail);
    if(opts.night){
      let tip=model.tip;
      if(sweep){
        const [px,pz]=sweepPivot,[tx,ty,tz]=tip,dx=tx-px,dz=tz-pz;
        tip=[px+dx*cw+dz*sweepX,ty,pz+dz*cw-dx*sweepZ];
      }
      drawNightNavigation(ctx,at,tip,{...opts,span});
    }
  }
}

const sunlight={x:-.39,y:.84,z:-.37};
export function contactAxes(aircraft,camera){
  const sight=unit({x:aircraft.x-camera.x,y:aircraft.alt-camera.alt,z:aircraft.z-camera.z});
  const right=unit(cross(cameraAxes(camera).up,sight)),up=cross(sight,right);
  const local=axesFor(aircraft.heading,aircraft.pitch,aircraft.bank);
  return [local.right,local.up,local.forward].map(axis=>[dot(axis,right),-dot(axis,up),-dot(axis,sight),dot(axis,sunlight)]);
}

export function drawCockpitAft(ctx,v,aircraftId,night=false,elevatorAngle=0,wingSweep=0){
  const jet=mesh(Object.hasOwn(designs,aircraftId)?aircraftId:'f18');
  let aft=jet.aft;
  if(!aft){
    // Use the actual airframe mesh behind the canopy. Cropping at a fuselage
    // station keeps the forward nacelles and cockpit out of the pilot's view.
    const faces=jet.faces.filter(face=>face.part===TAIL||face.part===ELEVATOR||face.part===WING_ROOT||
      (jet.design.sweepPivot&&wingPart(Math.abs(face.part)))||(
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
  paint(ctx,aft,v.cx,v.h*.97,span,Math.PI,.17,0,{reduced:true,powered:false,night,elevatorAngle,wingSweep});
  ctx.restore();
}

export function drawInterceptorJet(ctx,opts,aircraftId){
  const aspect=(opts.rear?Math.PI:0)+(opts.slip||0),elevation=.50-.21*(opts.gear||0);
  paint(ctx,mesh(Object.hasOwn(designs,aircraftId)?aircraftId:'f18'),opts.x,opts.y,opts.span,aspect,elevation,0,opts);
}

// Aspect zero shows the tail. Elevation is positive when looking down on the wings.
export function drawInterceptContact(ctx,x,y,size,aspect,bank,role,elevation=0,opts={}){
  paint(ctx,mesh(Object.hasOwn(designs,role)?role:'escort'),x,y,size,aspect,elevation,bank,opts);
}

export function drawAircraftCard(ctx,aircraftId){
  const {width,height}=ctx.canvas;ctx.clearRect(0,0,width,height);
  const aspect=aircraftId==='f14'?.43:1.12;
  paint(ctx,mesh(Object.hasOwn(designs,aircraftId)?aircraftId:'f18'),width*.5,height*.5,width-5,aspect,.60,-.11,
    {rounds:missileStations[aircraftId]?.length??0,showMounts:true},true);
}

export function mountedMissilePoint(jet,model,station,x=0,y=0,z=0){
  const [ax,ay,az]=jet.viewAxes,scale=jet.span/2;
  const X=station.x+x,Y=station.y+y,Z=(station.z+z)*(bodyLength[model]??1);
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
    const {verts,faces,face}=meshWriter();
    missileFacets(type,(points,color,normal)=>face(points,color,BODY,normal));
    model={design:{},length:1,verts,faces};
    missileMeshes.set(type,model);
  }
  const length=bodyLength[aircraftId]??1;
  const [right,up,forward]=axes;
  const viewAxes=length===1?axes:[right,up,[forward[0]*length,forward[1]*length,forward[2]*length,forward[3]]];
  paint(ctx,model,p.x,p.y,scale*2,0,0,0,{viewAxes});
  return viewAxes[2];
}
