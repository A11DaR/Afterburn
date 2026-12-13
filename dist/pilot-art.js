// Software-rendered rescue scene. All attached details, the fabric and
// suspension lines share a depth buffer. +Y points up, +Z faces forward.
import {triangle,palette,previewAxes} from './intercept-art.js?v=damage-68';
import {clamp,TAU} from './geometry.js?v=camera-4';
import {bailout} from './ejection.js?v=pilot-54';

const mix=(a,b,t)=>a+(b-a)*t, sat=x=>clamp(x,0,1);
const phase=(t,a,b)=>{const u=sat((t-a)/(b-a));return u*u*(3-2*u);};
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,f)=>[a[0]*f,a[1]*f,a[2]*f];
const lerp=(a,b,t)=>plus(a,mul(diff(b,a),t));
const length=a=>Math.hypot(...a);
const norm=a=>mul(a,1/(length(a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function transform(origin,yaw=0,pitch=0,roll=0){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
  return ([x,y,z])=>{
    const l=x*cr+y*sr,h=y*cr-x*sr,f=z*cp-h*sp;
    return [origin[0]+l*cy+f*sy,origin[1]+h*cp+z*sp,origin[2]+f*cy-l*sy];
  };
}
export function orbitAt(e,reduced){
  const t=e.age;
  return reduced?2.39:1.06+.97*phase(t,.12,1.45)+.59*phase(t,.81,2.6)+1.58*phase(t,2.19,6.12);
}
const frameBuffers=new Map();
function buffer(size,c){
  if(!frameBuffers.has(size)){
    const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(size,size):document.createElement('canvas');
    canvas.width=canvas.height=size;
    const context=canvas.getContext('2d'),image=context.createImageData(size,size);
    frameBuffers.set(size,{canvas,context,image,rgba:new Uint32Array(image.data.buffer),depth:new Float32Array(size*size),size});
  }
  const buf=frameBuffers.get(size);buf.rgba.fill(0);buf.depth.fill(-Infinity);return buf;
}
function raster(ctx,height,px,py,span,orbit,tilt,night,compact){
  const size=compact?204:306,buf=buffer(size,ctx),scale=size*span/height,mode=night?'night':'day';
  const axes=previewAxes(orbit,tilt,0,{}),[right,up,fwd]=axes;
  function point(p){
    const [x,y,z]=p,depth=right[2]*x+up[2]*y+fwd[2]*z;
    const f=scale/(1-clamp(depth/13,-.36,.36));
    return [size/2+(right[0]*x+up[0]*y+fwd[0]*z)*f,py*size/height+(right[1]*x+up[1]*y+fwd[1]*z)*f,depth];
  }
  function face(points,colour,extra=0){
    const a=points[0],n=norm(cross(diff(points[1],a),diff(points[2],a)));
    const facing=n[0]*right[2]+n[1]*up[2]+n[2]*fwd[2];
    const light=(-.48*n[0]+.78*n[1]+.37*n[2])*(facing<0?-1:1);
    const rim=1-Math.min(1,Math.abs(facing)*3);
    const index=clamp(Math.round(5+4.4*light+rim*1.4+extra),0,11);
    const color=palette(colour)[mode][index];
    const pts=points.map(point);
    for(let i=2;i<pts.length;i++)triangle(buf,pts[0],pts[i-1],pts[i],color);
  }
  function thread(a,b,color,shade=5,lift=.001){
    const p=point(a),q=point(b),ink=palette(color)[mode][shade];
    const delta=diff(q,p),steps=Math.ceil(Math.max(Math.abs(delta[0]),Math.abs(delta[1])))||1;
    for(let i=0;i<=steps;i++){
      const f=i/steps,x=Math.floor(p[0]+f*delta[0]),y=Math.floor(p[1]+f*delta[1]);
      if(x<0||y<0||x>=size||y>=size)continue;
      const j=y*size+x,depth=p[2]+f*delta[2]+lift;
      if(buf.depth[j]<=depth){buf.depth[j]=depth;buf.rgba[j]=ink;}
    }
  }
  function flush(){
    const {depth,rgba,context,image}=buf,edge=palette('223341')[mode][2];
    for(let j=size;j<rgba.length-size;j++){
      if(rgba[j]||j%size<1||j%size>=size-1)continue;
      const across=Number(depth[j+1]>-Infinity)+Number(depth[j-1]>-Infinity);
      const below=Number(depth[j+size]>-Infinity)+Number(depth[j-size]>-Infinity);
      if(across+below>=1)rgba[j]=edge;
    }
    context.putImageData(image,0,0);ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(buf.canvas,Math.round(px-height/2),0,Math.round(height),Math.round(height));ctx.restore();
  }
  return {face,thread,flush,point};
}
const polygons=new Map();
function circle(n){
  if(!polygons.has(n))polygons.set(n,Array.from({length:n},(_,i)=>[Math.sin(i*TAU/n),Math.cos(i*TAU/n)]));
  return polygons.get(n);
}
function rig(draw,T){
  const {face,thread}=draw;
  function shell(rings,color,cap=true){
    const n=rings[0].length;
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1],b=rings[i];
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        face([a[j],a[k],b[k],b[j]],typeof color==='function'?color(i-1,j):color);
      }
    }
    if(cap){
      face(rings[0],typeof color==='function'?color(0,0):color);
      face(rings.at(-1),typeof color==='function'?color(rings.length-2,0):color);
    }
  }
  function loft(x,y,z,rows,color,n=10){
    shell(rows.map(([h,w,d,offset=0])=>circle(n).map(([u,v])=>T([x+u*w,y+h,z+offset+v*d]))),color);
  }
  function box(x,y,z,w,h,d,color){
    const ring=dy=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>T([x+a*w/2,y+dy*h/2,z+b*d/2]));
    shell([ring(-1),ring(1)],color);
  }
  function tube(a,b,r,color,end=r,n=7){
    const axis=norm(diff(b,a)),u=norm(cross(axis,Math.abs(axis[2])>.92?[1,0,0]:[0,0,1])),v=cross(axis,u);
    const ring=(p,w)=>circle(n).map(([s,c])=>T(plus(p,plus(mul(u,w*s),mul(v,w*c)))));
    shell([ring(a,r),ring(b,end)],color);
  }
  function ball(p,w,h,d,color){
    loft(...p,[[-h,w*.36,d*.36],[-h*.55,w*.86,d*.86],[0,w,d],[h*.66,w*.81,d*.81],[h,w*.32,d*.32]],color,8);
  }
  const line=(a,b,c,k)=>thread(T(a),T(b),c,k);
  const decal=(pts,c,k)=>face(pts.map(T),c,k);
  return {tube,ball,box,loft,line,decal};
}

function seat(r,t,reduced){
  const {box,tube,loft,line}=r;
  box(0,.294,-.317,.45,1.03,.144,'303b48');
  box(0,.815,-.276,.49,.295,.233,'283747');
  box(0,.794,-.142,.346,.243,.066,'59665c');
  box(0,.343,-.207,.438,.536,.11,'646b59');
  box(0,-.104,.07,.525,.124,.623,'303b46');
  box(0,-.035,.093,.447,.07,.503,'879074');
  box(0,-.176,.137,.4,.095,.42,'4b5e63');
  box(0,.805,-.399,.25,.144,.027,'bdb697');
  for(let i=0;i<3;i++)box(0,.846-i*.036,-.416,.187,.014,.01,'303941');
  for(const s of [-1,1]){
    box(s*.206,.307,-.402,.045,1.131,.062,'8995a0');
    box(s*.206,.326,-.436,.024,.553,.01,'334757');
    box(s*.247,.013,.027,.06,.272,.539,'394550');
    box(s*.247,.144,.031,.063,.026,.497,'aab6ba');
    box(s*.248,.816,-.27,.032,.144,.13,'9a4132');
    box(s*.221,.936,-.292,.028,.065,.18,'d79e49');
    for(let i=0;i<4;i++)box(s*.282,.073,.039+i*.043,.015,.052,.023,i%2?'e7b747':'242733');
    tube([s*.217,.63,-.291],[s*.243,.136,.003],.038,'667981');
    tube([s*.203,-.156,.289],[s*.203,-.503,.38],.031,'3f5564');
    box(s*.203,-.512,.364,.128,.045,.129,'778691');
    loft(s*.13,-.213,-.131,[[-.123,.068,.067],[-.06,.05,.05],[.06,.068,.068]],'627480',8);
    line([s*.268,.081,-.2],[s*.268,.089,.237],'bcc8bd',9);
    const fire=phase(t,.21,.32)*(1-phase(t,.63,.94));
    if(fire>0){
      const d=fire*(.84+(reduced?0:.103*Math.sin(t*51+s)));
      loft(s*.13,-.334,-.131,[[-d,.006,.008],[-.37*d,.063,.066],[-.18*d,.084,.079],[0,.059,.071]],
        i=>['e76530','ffad4a','fff4ab'][i],7);
    }
  }
}
function helmet(draw,T,t,wind){
  const head=transform([0,.727,-.021],.29*Math.sin(t*2.2)+wind*.32,-.16+.21*phase(t,1.37,2.5),.047*Math.cos(t*3.3));
  const {loft,tube,ball,box,decal,line}=rig(draw,p=>T(head(p)));
  loft(0,0,0,[[-.146,.102,.126],[-.103,.147,.163],[-.017,.163,.184],[.071,.153,.159],
    [.131,.108,.123],[.161,.043,.05]],(i,j)=>i===0?'465262':j===11||j===0||j===5||j===6?'d95e2e':'e8e7d9',12);
  // Curved visor with a two-colour reflected horizon and a dark rubber seal.
  const edge=(i,h,z)=>[.158*Math.sin(i),h+.018*Math.abs(i),z*Math.cos(i)+.018];
  for(let i=0;i<10;i++){
    const a=(i-5)*.252,b=a+.252;
    const rows=[[-.075,.181],[-.049,.195],[.006,.204],[.041,.198],[.06,.183],[.075,.171]];
    for(let j=0;j<rows.length-1;j++){
      const l=rows[j],u=rows[j+1];
      decal([edge(a,...l),edge(b,...l),edge(b,...u),edge(a,...u)],
        ['101b29','132a3a','30586c',i<5?'90b7bc':'466d80','192939'][j],j===3?2:0);
    }
  }
  line(edge(.17,.033,.209),edge(.59,.035,.21),'e2fcfa',11);
  for(const s of [-1,1]){
    ball([s*.146,-.032,-.005],.033,.071,.064,'415262');
    box(s*.168,-.035,.002,.024,.064,.063,'a6adb1');
    tube([s*.136,-.062,.053],[s*.051,-.109,.164],.013,'27333d');
  }
  loft(0,-.106,.16,[[-.082,.035,.034],[-.034,.075,.041],[.037,.073,.053],[.078,.024,.034]],'44544d',8);
  tube([0,-.141,.171],[.015,-.167,.221],.032,'202e36');
}
function aviator(draw,T,e,t,out,open,swing,compact){
  const {box,ball,loft,tube,line}=rig(draw,T);
  const loose=phase(t,bailout.detach,bailout.lines);
  const reach=phase(t,2.32,3.31);
  const anchors=[];
  // Seat pack and fluted flight vest, with independent lap and shoulder straps.
  box(0,.28,-.145,.355,.492,.155,'38473e');
  box(0,.295,-.216,.304,.395,.054,'7d835f');
  loft(0,0,0,[[-.099,.144,.111],[.04,.202,.128],[.176,.168,.124],[.39,.221,.134,-.012],
    [.495,.234,.128,-.025],[.558,.138,.095,-.022]],i=>['425144','354337','6c805b','768964','576449'][i]);
  loft(0,.072,0,[[-.04,.21,.141],[.032,.208,.142]],'262f34');
  box(0,.072,.142,.083,.079,.024,'aaada0');
  box(0,.078,.16,.049,.043,.016,'444b4b');
  tube([0,.478,-.021],[0,.661,-.032],.082,'424a42');
  for(const s of [-1,1]){
    const strap=[s*.148,.53,.068],latch=[s*.113,.236,.108];
    tube(strap,latch,.047,'d4ae54',.038,6);
    tube([s*.184,.441,.086],[s*.111,.089,.104],.029,'424b42',.025);
    tube([s*.159,.491,.116],[s*.131,.336,.147],.029,'384744');
    box(s*.078,.316,.135,.093,.154,.046,'747a52');
    box(s*.078,.358,.161,.092,.044,.019,'a7a57a');
    box(s*.152,.419,.139,.052,.045,.018,'c3c3ad');
    line([s*.157,.395,.159],[s*.131,.262,.156],'313e3b',4);
    tube([s*.156,.525,-.083],strap,.039,'ceae5b');
    box(s*.113,.165,.123,.086,.091,.059,'686d55');
    anchors.push(T([s*.177,.489,.026]));
    // Bent thighs extend as the seat falls, boots dangle out of phase.
    const kick=loose*(.086*Math.sin(4.5*t+s)+.05*swing);
    const hip=[s*.117,-.012,.012],a=mix(1.54,.58,loose)+kick;
    const knee=[s*(.148+loose*.045),hip[1]-.387*Math.cos(a),hip[2]+.387*Math.sin(a)];
    const b=mix(.14,.33,loose)+kick+.075*s*open;
    const ankle=[s*(.147+loose*.028),knee[1]-.397*Math.cos(b),knee[2]-.397*Math.sin(b)];
    tube(hip,knee,.108,'617653',.092);ball(knee,.102,.098,.101,'627459');
    tube(knee,ankle,.088,'52664d',.062);
    tube(lerp(hip,knee,.31),lerp(hip,knee,.453),.11,'303d39',.107);
    tube(lerp(knee,ankle,.63),lerp(knee,ankle,.76),.084,'343f38');
    ball([knee[0],knee[1]+.009,knee[2]+.066],.077,.09,.056,'394744');
    box(ankle[0],ankle[1]+.03,ankle[2],.137,.17,.149,'272f36');
    ball(plus(ankle,[0,-.043,.061]),.081,.072,.139,'343937');
    box(ankle[0],ankle[1]-.097,ankle[2]+.048,.15,.042,.261,'1d242b');
    // Elbows spread in free fall, then the hands follow the risers.
    const wave=loose*(1-reach),shoulder=[s*.201,.445,-.025];
    const elbow=[s*(.248+.224*wave+.074*reach),.193+.168*wave+.188*reach,.063+.054*wave];
    const grip=[s*.072,.16,.243],free=[s*.65,.46+.068*Math.sin(5*t+s),.095];
    const hand=lerp(lerp(grip,free,loose),[s*.245,.64,.074],reach);
    ball(shoulder,.099,.111,.107,'69805b');
    tube(shoulder,elbow,.092,'687b58',.078);
    tube(lerp(shoulder,elbow,.18),lerp(shoulder,elbow,.38),.096,'405049',.094);
    ball(elbow,.081,.081,.08,'4f6046');
    tube(elbow,hand,.074,'73845f',.058);
    tube(lerp(elbow,hand,.74),hand,.069,'303b39',.056);
    ball(hand,.061,.076,.065,'252f33');
    ball(plus(hand,[-s*.041,-.006,.041]),.032,.051,.027,'424b44');
    if(!compact){
      const patch=lerp(shoulder,elbow,.28);
      box(patch[0]+.082*s,patch[1],patch[2],.023,.051,.07,'d99442');
      line(lerp(hip,knee,.12),lerp(hip,knee,.94),'74815b',8);
    }
  }
  helmet(draw,T,t,e.wind);
  const hose=[[0,.573,.16],[.03,.526,.21],[.11,.441,.216],[.144,.33,.223],[.171,.253,.177],[.159,.199,.127]];
  for(let i=1;i<hose.length;i++){
    tube(hose[i-1],hose[i],.024,'283733',.025,6);
    if(!compact)tube(lerp(hose[i-1],hose[i],.54),lerp(hose[i-1],hose[i],.77),.027,'59665c',.027,6);
  }
  return anchors;
}
// A ring of bowed gores with a vent, radial seams, hem tape and individually
// projected line groups. The crown rises before pressure spreads the skirt.
function canopy(draw,T,t,fill,stretch,snap,compact,anchors,wind,reduced){
  const {face,thread}=draw;
  const drogue=phase(t,bailout.drogue,bailout.lines);
  if(!drogue)return;
  const k=reduced?.19:1;
  const crown=1.23+.63*drogue+1.57*stretch+.89*fill;
  const radius=(.1*drogue+.112*stretch+2.03*fill)*(1+.047*snap);
  const hem=crown-(.15+.33*stretch+1.31*fill+.09*snap);
  const gores=16,cols=compact?2:4,count=cols*gores;
  const rows=compact?5:7,cloth=[];
  const shades=['ec632b','f27e36','f6ebce','efe1c1','df5625','f37935','ecdcc2','fff1d6'];
  const centerX=.28*wind*fill+.113*(1-fill)*Math.sin(t*8)*k;
  const centerZ=-.39*(1-fill);
  const top=[centerX,crown,centerZ];
  for(let i=0;i<=rows;i++){
    const a=.101+(Math.PI*.5-.101)*i/rows,ring=[];
    for(let j=0;j<count;j++){
      const theta=j/count*TAU,phi=j%cols/cols;
      const puff=Math.sin(phi*Math.PI),edge=(i/rows)**5;
      const ripple=k*(.016+.022*(1-fill))*Math.sin(3*theta+t*3)+.008*Math.cos(theta*5+t);
      const r=radius*Math.sin(a)*(1+ripple+.038*puff);
      const high=hem+(crown-hem)*Math.cos(a)+fill*(.031*puff-.104*puff*edge+ripple*edge);
      ring.push(T([centerX+r*Math.cos(theta),high,centerZ+r*Math.sin(theta)]));
    }
    cloth.push(ring);
  }
  for(let j=0;j<count;j++){
    const g=Math.floor(j/cols),l=(j+1)%count;
    for(let i=1;i<=rows;i++){
      const a=cloth[i-1],b=cloth[i];
      const band=i===rows-1&&g%4<2?'b94023':i===1?'f8c16f':shades[g%8];
      face([a[j],a[l],b[l],b[j]],band,i===rows?-1.6:.76);
    }
    thread(cloth.at(-1)[j],cloth.at(-1)[l],'76382a',5);
    if(j%cols===0&&fill>.12){
      for(let i=1;i<=rows;i++)thread(cloth[i-1][j],cloth[i][j],g%4<2?'9b4026':'95856c',6,.017);
    }
  }
  const rise=phase(t,1.9,2.56);
  const links=anchors.map((a,i)=>lerp(a,T([(i?1:-1)*.312,1.02,.023]),rise));
  for(let i=0;i<2;i++){
    const a=anchors[i],b=links[i],d=[.022,0,0];
    face([diff(a,d),plus(a,d),plus(b,d),diff(b,d)],'39443e');
    thread(a,b,'e2b877',5);
  }
  for(let j=0;j<gores;j++){
    const rim=cloth.at(-1)[j*cols],attach=links[Math.cos(j/gores*TAU)>0?1:0];
    const mid=lerp(attach,rim,.53);
    mid[1]-=.19*(1-fill);mid[0]+=(1-fill)*.079*k*Math.sin(t*12+j*2);
    const col=j%2?'425353':'ded1a5';
    thread(attach,mid,col,7);thread(mid,rim,col,7);
  }
  // The pilot chute pulls the packed canopy out and collapses to one side.
  const deploy=drogue*(1-phase(t,2.65,3.14));
  if(deploy>.01){
    const r=.277*deploy,tip=plus(top,[.37*(1-deploy),.41*deploy,-.112]);
    const foot=T(plus(top,[0,-.044,0]));
    for(let i=0;i<12;i++){
      const point=j=>T(plus(tip,[r*Math.cos(j*TAU/12),0,r*Math.sin(j*TAU/12)]));
      const a=point(i),b=point(i+1);
      face([T(plus(tip,[0,r*.57,0])),a,b],i%4<2?'fff0d5':'ef7d3b');
      if(!(i%3))thread(foot,a,'4c5954');
    }
  }
}
export function drawPilot(c,v,px,py,scale,e,night,compact,reduced){
  const t=e.age,k=reduced?.15:1;
  const leave=phase(t,bailout.detach,2.02),stretch=phase(t,bailout.lines,2.68);
  const fill=phase(t,bailout.inflate,bailout.open),u=Math.max(0,t-2.73);
  const snap=Math.sin(10*u)*Math.exp(-2.68*u),wind=e.wind||0;
  const lift=phase(t,bailout.launch,1.3),twist=phase(t,1.4,2.28);
  const swing=k*(.28*Math.sin(t*3.6)*Math.exp(-.76*u)+.058*Math.cos(2.4*u+.73*e.seed))*fill;
  const yaw=k*(.13*Math.sin(3*t)*lift+.49*twist-.22*fill);
  const bank=clamp(Math.sin(e.roll),-1,1)*.31*(1-lift)+k*.22*Math.sin(t*4.6)*lift*(1-fill)+swing+.08*wind*fill;
  const pitch=.136+.124*lift-.26*leave+.124*fill+k*(.13*Math.sin(t*5.2)*leave*(1-fill)-snap*.19);
  const tilt=.16-.38*phase(t,.21,.96)+.34*phase(t,1.04,2.24)-.23*phase(t,2.37,3.8)+.29*phase(t,3.8,5.85);
  const draw=raster(c,v.h,px,py,scale,orbitAt(e,reduced),tilt,night,compact);
  const drop=Math.max(0,t-bailout.detach);
  if(drop<1.36){
    const gone=transform([-e.side*.65*drop,-drop*(1.12+3.27*drop),-drop*1.64],yaw+drop*2.7*k,pitch+3.62*drop*k,bank+e.side*1.36*drop*k);
    seat(rig(draw,gone),t,reduced);
  }
  const body=transform([0,0,0],yaw,pitch,bank);
  const anchors=aviator(draw,body,e,t,leave,fill,swing,compact);
  const fabric=transform([0,0,0],yaw+.22*k*fill*Math.sin(t*1.7),-.041*fill,bank*.52+.043*k*Math.sin(t*2.72)*fill);
  canopy(draw,fabric,t,fill,stretch,snap,compact,anchors,wind,reduced);
  draw.flush();
}
