// Surface details are generated only once per aircraft. Panels on articulated
// surfaces are emitted with their parent's part number, not as screen decals.
const mix=(a,b,t)=>a+(b-a)*t;
const circle=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
const squared=circle.map(([x,y])=>[Math.sign(x)*Math.abs(x)**.40,Math.sign(y)*Math.abs(y)**.40]);
const flat=[[1,0],[1,.71],[.83,1],[0,1],[-.83,1],[-1,.71],[-1,0],[-1,-.71],[-.83,-1],[0,-1],[.83,-1],[1,-.71]];
const outlines={
  hornet:[[1,.09],[.83,.54],[.63,.98],[-.1,1],[-.8,.96],[-1,.5],[-1,-.16],[-.94,-.73],[-.74,-1],[-.06,-.98],[.42,-.88],[.72,-.53]],
  stealth:[[1,.54],[.99,.71],[.78,.98],[0,1],[-.76,1],[-.88,.74],[-.73,.13],[-.5,-.64],[-.39,-1],[-.05,-1],[.14,-.96],[.53,-.24]],
  felon:[[1,.66],[.957,.945],[.759,1],[0,1],[-.88,.93],[-1,.8],[-.82,.1],[-.624,-.86],[-.418,-1],[.075,-.98],[.477,-.91],[.749,-.15]],
  ramp:flat,foxbat:flat,flanker:squared,oval:circle,fan:circle
};
// These two silhouettes have one nozzle, but different inlet geometry.
// The chin scoop stays below the nose. The two side cheeks of the Adir
// disappear into its angular fuselage before the common tail collar.
const chin=[[1,0],[.974,.58],[.752,.941],[0,1],[-.752,.941],[-.974,.58],[-1,0],[-.889,-.49],
  [-.527,-.875],[0,-1],[.527,-.875],[.889,-.49]];
const cheek=[[1,.02],[.887,.577],[.46,.946],[.011,1],[-.34,.89],[-.671,.56],[-.787,.08],
  [-.805,-.459],[-.665,-.882],[-.461,-1],[.077,-.889],[.548,-.477]];
function singleDuct(d,{face,loft},distant){
  const [,radius,front,back]=d.motor,[x,w,h,y,slope,kind]=d.inlet;
  const falcon=kind==='chin',cy=d.motorY;
  const section=(x,y,z,a,b,path=circle)=>path.map(([u,v])=>[x+a*u,y+b*v,z]);
  const out=(z,r)=>section(0,cy,z,radius*r,radius*r);
  const collar=out(back+.214,1.074);
  for(const hand of (falcon?[1]:[-1,1])){
    const mouth=(z,k)=>(falcon?chin:cheek).map(([u,v])=>[hand*(x+u*w*k),y+v*h*k,
      z+slope*(falcon?v:.42*v-.77*u)]);
    const rim=mouth(front,1),liner=mouth(front-.014,.85),inside=mouth(front-.1,.784);
    if(distant)face(rim,d.trim,0,[0,0,1]);
    else{
      loft([rim,liner],d.light);loft([liner,inside],d.shadow);face(inside,'122231',0,[0,0,1]);
    }
    if(falcon){
      const mid=section(0,-.062,-.05,.161,.129,squared);
      const skin=distant?[rim,mid,collar]:[rim,mouth(front-.083,1.032),section(0,-.104,.27,.151,.097,chin),
        mid,section(0,-.044,-.409,.158,.131),collar];
      loft(skin,[d.skin,d.skin,d.paint[0],d.paint[0],d.paint[0],d.skin,d.skin,d.paint[1],d.paint[1],d.light,d.paint[1],d.paint[1]]);
      if(!distant){
        loft([mouth(front-.042,1.034),mouth(front-.053,1.035)],d.shadow);
        // Splitter and saddle fair the edge of the scoop into the chin.
        loft([section(0,-.033,front+.051,.056,.009),section(0,-.032,.491,.088,.043),
          section(0,-.019,.294,.122,.078)],d.paint[0]);
      }
    }else{
      const side=(x,y,z,a,b)=>section(hand*x,y,z,hand*a,b,squared);
      const shoulder=side(.237,-.012,.248,.126,.129),last=side(.115,-.014,-.931,.084,.082);
      loft(distant?[rim,shoulder,last]:[rim,mouth(front-.147,1.064),shoulder,side(.23,-.012,-.336,.13,.124),
        side(.202,-.014,-.681,.14,.103),last],d.skin);
      if(!distant){
        // The swept upper lip meets a curved bump at its inboard edge.
        loft([side(.156,.019,.883,.023,.025),side(.168,.012,.762,.051,.076),
          side(.167,-.002,.605,.067,.105)],d.paint[1]);
        loft([mouth(front-.034,1.021),mouth(front-.044,1.023)],d.paint[0]);
      }
    }
  }
  if(!falcon)loft([out(back+.371,1.11),collar],d.paint[0]);
  const exit=out(back,.898);
  if(distant){loft([collar,exit],d.shadow);face(exit,'202933',0,[0,0,-1]);return;}
  const joint=out(back+.161,1.041),edge=out(back+.139,1.052);
  loft([collar,joint],d.paint[0]);loft([joint,edge],'374652');
  const petals=out(back+.118,1.028);
  loft([edge,petals],falcon?'b7b8aa':'929faa');
  loft([petals,exit],['485563','707985','58626c','828886']);
  for(let i=0;i<12;i++){
    const j=(i+1)%12;
    const middle=(a,b,z)=>[(a[0]+b[0])*.524,cy+(a[1]+b[1]-2*cy)*.524,z];
    const tip=middle(exit[i],exit[j],back-.002),heel=middle(petals[i],petals[j],back+(falcon?.131:.194));
    const outwards=[tip[0],tip[1]-cy,0];
    face([heel,petals[i],exit[i],tip],i%2?'858987':'778697',0,outwards);
    face([tip,exit[j],petals[j],heel],i%2?'556273':'4b5565',0,outwards);
  }
  const lip=out(back-.004,.793),bore=out(back+.052,.666);
  loft([exit,lip],'bdc2be');loft([lip,bore],['2b3644','45515d']);
  face(bore,'121f2b',0,[0,0,-1]);
}

export function duct(d,s,{face,loft},distant=false){
  if(d.motor[0]===0)return singleDuct(d,{face,loft},distant);
  const [exit,r,front,back]=d.motor,[entrance,w,h,y,slope,kind]=d.inlet;
  const cy=d.motorY,fan=kind==='fan',raptor=kind==='stealth',cold=fan||kind==='oval';
  const ring=(x,axis,z,rx,ry,section=circle,rake=0)=>section.map(([u,v])=>[s*(x+u*rx),axis+ry*v,z+rake*(v-.21*u)]);
  const mouth=(z,f)=>ring(entrance,y,z,w*f,h*f,outlines[kind],slope);
  const out=(z,f,fy=f,shape=raptor?flat:circle)=>ring(exit,cy,z,r*f,r*fy,shape);
  const lip=mouth(front,1),throat=mouth(front-.008,.857),well=mouth(front-(fan?.073:.113),.79);
  const skin=d.skin,shade=d.paint[0];
  const collar=out(back+(fan?.126:cold?.133:.276),1,raptor?.53:1);
  if(distant){
    const end=out(back,.9,raptor?.41:.9);
    loft([lip,collar],skin);loft([collar,end],d.shadow);
    face(lip,d.trim,0,[0,0,1]);face(end,'283544',0,[0,0,-1]);return;
  }
  if(fan){
    const shoulder=out(front-.08,1.05),barrel=out(front-.173,1.076);
    loft([lip,shoulder],d.light);loft([shoulder,barrel],shade);
    loft([barrel,out(back+.225,1.042),collar],[shade,shade,skin,skin,skin,skin,shade,shade,shade,skin,skin,shade]);
    loft([out(front-.161,1.081),out(front-.175,1.081)],d.shadow);
  }else{
    const ramp=mouth(front-.163,1.012);
    const center=ring(mix(entrance,exit,.61),mix(y,cy,.6)+.014,mix(front,back,.47),
      mix(w,r,.5)*1.04,mix(h,r,.4)*(raptor?.98:1.07),cold?circle:squared);
    const shoulder=out(back+(cold?.268:.493),1.043,raptor?.82:1.073,cold?circle:squared);
    loft([lip,ramp],kind==='ramp'||kind==='foxbat'?d.paint[1]:skin);
    loft([ramp,center,shoulder,collar],[skin,skin,skin,skin,skin,skin,skin,shade,skin,skin,skin,skin]);
  }
  loft([lip,throat],d.light);loft([throat,well],d.shadow);
  face(well,'1a2a35',0,[0,0,1]);
  if(fan){
    const rotor=mouth(front-.055,.781),hub=mouth(front-.033,.22);
    for(let i=0;i<12;i++){
      const j=(i+1)%12,edge=rotor[i].map((v,k)=>mix(v,rotor[j][k],.61));
      face([hub[i],rotor[i],edge,hub[j]],i%2?'74848b':'566a79',0,[0,0,1]);
    }
    const center=mouth(front-.016,.136);
    loft([hub,center],'abbbba');face(center,d.light,0,[0,0,1]);
  }
  if(raptor){
    const shoulders=out(back+.172,1.012,.501),end=out(back,1,.38);
    loft([collar,shoulders],d.shadow);loft([shoulders,end],['485562','657280','89919a','6d7885']);
    for(const side of [-1,1]){
      const at=(u,z,yy)=>[s*(exit+r*u),cy+yy*side,z];
      for(let i=0;i<4;i++){
        const a=-1+.5*i;
        face([at(a,back+.18,.071),at(a+.494,back+.18,.071),at(a+.425,back-.039,.049),
          at(a+.24,back-.083,.043),at(a,back-.031,.049)],i%2?'748291':'4e6071',0,[0,side,0]);
      }
    }
    face(out(back-.004,.916,.324),'16222f',0,[0,0,-1]);
  }else{
    const r1=cold?.768:.911,r2=cold?.646:.771;
    const band=out(back+(cold?.099:.213),1.01),rim=out(back,r1);
    loft([collar,band],cold?shade:'747f8a');
    loft([band,out(back+(cold?.08:.181),1.016)],'3a4856');
    loft([out(back+(cold?.08:.181),1.016),rim],cold?['7d8d8c','68787c','768183']:['6c7985','9fa8a8','4d5a69','899295']);
    const inside=out(back-.001,r2),recess=out(back+.047,r2*.87);
    loft([rim,inside],'b8bdb7');loft([inside,recess],'344755');
    face(recess,'1d2734',0,[0,0,-1]);
    if(fan)face(out(back+.016,.281),'697572',0,[0,0,-1]);
  }
}

export function paintFin(id,d,mark){
  const dark=d.trim,accent=d.accent;
  // Rudder seam, heel patch and type-specific fin cap.
  mark([[.06,.71],[.85,.679],[.852,.987],[.09,.996]],d.paint[0]);
  mark([[.06,.681],[.86,.65],[.86,.69],[.09,.719]],d.shadow);
  mark([[.04,.02],[.079,.05],[.091,.69],[.045,.66]],d.light);
  if(id==='f16'){
    mark([[.11,.059],[.993,.012],[.987,.978],[.16,.921]],dark);
    mark([[.86,.004],[.982,.004],[.988,.988],[.868,.986]],accent);
    mark([[.828,.005],[.858,.005],[.864,.99],[.837,.994]],d.light);
    mark([[.17,.814],[.569,.246],[.793,.13],[.575,.405]],d.light);
    mark([[.51,.342],[.642,.736],[.671,.483],[.738,.632],[.728,.256]],d.light);
    mark([[.536,.368],[.652,.272],[.598,.579]],accent);
    mark([[.06,.65],[.819,.646],[.819,.675],[.073,.71]],d.paint[0]);
  }else if(id==='f35'){
    // The blue and white cap echoes the original support aircraft.
    mark([[.061,.179],[.846,.117],[.851,.746],[.167,.632]],d.paint[0]);
    mark([[.74,0],[.978,0],[.979,.982],[.721,.988]],'c5d4db');
    for(const h of [.771,.91])mark([[h,.01],[h+.046,.007],[h+.027,.991],[h-.02,.99]],'446b99');
    mark([[.27,.136],[.564,.172],[.659,.327],[.531,.305],[.367,.57]],d.paint[1]);
    mark([[.123,.092],[.216,.165],[.23,.568],[.134,.489]],dark);
    mark([[.271,.572],[.431,.582],[.432,.696],[.277,.707]],accent);
  }else if(id==='f18'){
    mark([[.06,.09],[1,0],[1,1],[.12,1]],dark);
    mark([[.86,.001],[1,0],[1,1],[.86,1]],accent);
    mark([[.16,.11],[.71,.19],[.62,.31],[.83,.75],[.461,.374],[.51,.28]],d.light);
    mark([[.13,.24],[.47,.34],[.54,.45],[.299,.42]],accent);
    mark([[.13,.77],[.81,.675],[.82,.733],[.13,.834]],d.paint[0]);
  }else if(id==='f22'){
    mark([[.12,.095],[.92,.075],[.92,.85],[.72,.58],[.60,.71]],d.paint[0]);
    mark([[.34,.1],[.61,.31],[.44,.64],[.22,.35]],d.skin);
    mark([[.937,.001],[1,0],[1,1],[.94,1]],d.light);
    mark([[.76,.14],[.81,.18],[.81,.55],[.76,.51]],d.light);
  }else if(id==='f15c'){
    mark([[.765,0],[1,0],[1,1],[.78,1]],dark);
    mark([[.766,.01],[.841,0],[.847,.99],[.777,1]],accent);
    mark([[.31,.064],[.62,.13],[.72,.43],[.43,.56],[.47,.36]],d.paint[0]);
    mark([[.33,.12],[.62,.315],[.565,.632],[.52,.409],[.36,.48],[.45,.326]],d.light);
  }else if(id==='a10'){
    mark([[.654,0],[1,0],[1,1],[.69,1]],dark);
    mark([[.72,.02],[.83,.02],[.85,1],[.74,1]],accent);
    mark([[.38,.1],[.53,.08],[.66,.47],[.46,.61],[.29,.38]],d.paint[1]);
  }else{
    mark([[.31,.022],[.69,.01],[.807,.356],[.744,.62],[.555,.51],[.382,.689]],d.paint[0]);
    mark([[.872,.02],[1,0],[1,1],[.83,1]],id==='mig25'||id==='su25'?dark:d.light);
    if(id==='su30'||id==='escort')mark([[.791,.12],[.864,.03],[.811,.997],[.752,.992]],dark);
    const star=(scale,color)=>{
      const corners=Array.from({length:10},(_,i)=>{
        const a=i*Math.PI/5,r=(i%2?.445:1)*scale;
        return [.535+Math.cos(a)*.142*r,.397+Math.sin(a)*.228*r];
      });
      for(let i=0;i<10;i++)mark([[.535,.397],corners[i],corners[(i+1)%10]],color);
    };
    star(1.21,'e9e8d5');star(.965,d.accent);
    if(id==='su35')mark([[.094,.044],[.345,.253],[.272,.645],[.106,.541]],d.paint[1]);
  }
}

// Patches use span/chord fractions and stay within each wing's own contour.
const patterns={
  su57:[[[.008,.03],[.581,.046],[.58,.28],[.417,.278],[.416,.503],[.223,.501],[.22,.82],[.011,.799]],
    [[.624,.627],[.746,.619],[.747,.372],[.883,.366],[.884,.23],[.973,.236],[.975,.91],[.628,.916]]],
  f16:[[[.004,.243],[.292,.052],[.477,.201],[.414,.492],[.103,.833],[.009,.776]],
    [[.486,.131],[.702,.114],[.764,.384],[.617,.569],[.543,.433]]],
  f35:[[[.067,.141],[.335,.116],[.472,.348],[.571,.351],[.699,.612],[.55,.739],[.282,.52],[.145,.572]],
    [[.72,.614],[.87,.431],[.969,.575],[.966,.91],[.791,.908]]],
  f18:[[[.036,.12],[.40,.10],[.55,.44],[.36,.67],[.11,.57]],
    [[.56,.41],[.88,.222],[.915,.64],[.78,.85],[.591,.70]]],
  f15c:[[[.077,.18],[.32,.062],[.58,.15],[.671,.324],[.542,.524],[.31,.38],[.18,.554]],
    [[.374,.639],[.531,.514],[.77,.573],[.93,.817],[.652,.945],[.486,.915]]],
  f22:[[[.036,.096],[.279,.181],[.381,.325],[.58,.317],[.686,.696],[.442,.73],[.342,.585],[.168,.764]],
    [[.655,.25],[.774,.178],[.965,.256],[.918,.717],[.753,.648]]],
  mig25:[[[.091,.11],[.54,.12],[.54,.88],[.192,.84]],
    [[.55,.178],[.767,.167],[.76,.92],[.55,.858]]],
  su27:[[[.043,.444],[.159,.088],[.362,.113],[.48,.276],[.403,.522],[.223,.59],[.125,.789]],
    [[.49,.76],[.614,.528],[.81,.58],[.943,.362],[.88,.814],[.692,.956]]],
  su30:[[[.068,.17],[.287,.104],[.328,.301],[.604,.262],[.635,.572],[.389,.791],[.286,.572],[.134,.595]],
    [[.623,.181],[.921,.1],[.887,.459],[.806,.486],[.789,.801],[.624,.718]]],
  su35:[[[.011,.08],[.403,.064],[.403,.238],[.583,.238],[.581,.414],[.352,.411],[.352,.62],[.109,.617]],
    [[.41,.584],[.692,.584],[.692,.392],[.95,.389],[.95,.641],[.832,.642],[.832,.899],[.557,.9]]],
  a10:[[[.011,.076],[.17,.09],[.219,.38],[.379,.4],[.552,.861],[.344,.94],[.154,.618],[.013,.652]],
    [[.416,.065],[.692,.075],[.816,.38],[.688,.528],[.745,.932],[.558,.867],[.535,.417]]],
  su25:[[[.058,.552],[.113,.094],[.325,.108],[.38,.277],[.563,.304],[.536,.726],[.359,.819],[.219,.627],[.141,.81]],
    [[.64,.676],[.638,.227],[.781,.113],[.938,.297],[.96,.72],[.812,.883],[.759,.714]]]
};
export function paintWing(id,d,s,paint){
  const key=id==='escort'?'su30':id;
  const [dark,light]=d.paint;
  const [p1,p2]=patterns[key];
  paint(p1,id==='mig25'?light:dark,.003);
  paint(p2,id==='su30'||id==='su25'||id==='a10'?light:dark,.004);
  const strip=(a,b,start,end,color,h=.006)=>paint([[a,start],[b,start],[b,end],[a,end]],color,h);
  const edge=id==='f22'?.115:id==='f35'?.14:.075;
  strip(.012,.981,.002,edge,d.light);
  strip(.066,.968,edge,edge+.024,id==='f22'?dark:d.shadow);
  strip(.029,.955,.948,.988,d.shadow);
  for(const value of (id==='mig25'?[.31,.53,.72]:[.34,.616])){
    strip(value,value+.012,.126,.912,id==='mig25'?d.shadow:light,.007);
    strip(value+.012,value+.019,.118,.941,d.shadow,.008);
  }
  if(d.fold){
    strip(d.fold,d.fold+.018,.012,.975,d.trim,.008);
    strip(d.fold+.018,d.fold+.035,.016,.97,d.light,.008);
    for(const f of [.26,.69])strip(d.fold-.024,d.fold+.035,f,f+.062,d.shadow,.009);
  }
  if(id==='su57'){
    // Stagger the digital camouflage so adjacent rows do not line up.
    for(const [x,y,w,h,c] of [[.02,.07,.24,.2,light],[.25,.24,.12,.12,light],[.055,.54,.075,.26,d.trim],
      [.181,.663,.157,.225,dark],[.227,.63,.055,.1,d.skin],[.36,.39,.19,.15,dark],[.43,.519,.113,.073,dark],
      [.499,.16,.095,.146,light],[.579,.19,.133,.082,dark],[.56,.728,.19,.16,light],[.725,.652,.074,.09,d.skin],
      [.8,.384,.164,.292,light],[.848,.234,.061,.148,dark],[.904,.04,.074,.13,d.trim],[.941,.887,.041,.08,d.trim]]){
      strip(x,x+w,y,y+h,c,.011);
    }
    for(const [r,c] of [[1.23,light],[.92,d.accent]]){
      const at=i=>{const a=i*Math.PI/5-Math.PI/2,k=r*(i%2?.444:1);return [.672+.053*k*Math.cos(a),.435+.094*k*Math.sin(a)];};
      for(let i=0;i<10;i++)paint([[.672,.435],at(i),at(i+1)],c,.014+.001*(r<1));
    }
  }else if(id==='f35'){
    strip(.944,.982,.054,.975,d.light,.008);
    paint([[.024,.768],[.206,.81],[.452,.581],[.612,.721],[.705,.607],[.708,.675],
      [.611,.786],[.451,.637],[.199,.857],[.022,.827]],light,.009);
    paint([[.475,.211],[.583,.264],[.615,.372],[.528,.368]],d.trim,.009);
    paint([[.499,.238],[.57,.279],[.591,.339],[.535,.346]],d.skin,.01);
  }else if(id==='f22'){
    strip(.919,.98,.045,.94,d.light);
    paint([[.414,.861],[.58,.651],[.754,.687],[.761,.784],[.614,.769],[.504,.914]],light,.009);
  }else if(id==='f18'||id==='a10'||id==='f15c'||id==='f16'){
    strip(.899,.972,.07,.977,d.trim,.009);
    strip(.866,.893,.07,.976,d.accent,.009);
    if(s===1){
      strip(.41,.563,.474,.552,d.trim,.009);
      paint([[.425,.519],[.478,.386],[.547,.522],[.474,.639]],d.light,.01);
      paint([[.451,.515],[.483,.435],[.513,.52],[.48,.586]],d.trim,.011);
    }
  }else{
    const cx=id==='mig25'?.67:.735,cy=.519,r=id==='su25'?.058:.074;
    const star=(scale,color,h)=>{
      const pts=Array.from({length:10},(_,i)=>{
        const a=i*Math.PI/5,ratio=(i%2?.43:1)*scale;
        return [cx+Math.sin(a)*r*ratio,cy-Math.cos(a)*.185*ratio];
      });
      for(let i=0;i<10;i++)paint([[cx,cy],pts[i],pts[(i+1)%10]],color,h);
    };
    star(1.2,d.light,.009);star(1,d.accent,.011);
    strip(.95,.989,.072,.93,d.trim,.008);
  }
}

// Place seam lines on the actual sloping shoulders rather than floating a
// flat polygon above them. Split the long runs at every section station.
function shoulder(d,s,face){
  const sections=d.fairing;
  function at(z,f,offset){
    let j=1;while(j<sections.length-1&&sections[j][0]>z)j++;
    const a=sections[j-1],b=sections[j],t=(a[0]-z)/(a[0]-b[0]);
    const k=f<0?1:3,u=f<0?f+1:f;
    const v=index=>mix(a[index],b[index],t);
    return [s*mix(v(k),v(k+2),u),mix(v(k+1),v(k+3),u)+offset,z];
  }
  return function stripe(z0,z1,a,b,color,endA=a,endB=b,offset=.005){
    const first=Math.min(z0,sections[0][0]),last=Math.max(z1,sections.at(-1)[0]);
    if(last>=first)return;
    const strip=[first,...sections.map(r=>r[0]).filter(z=>z<first&&z>last),last];
    for(let j=1;j<strip.length;j++){
      const front=strip[j-1],back=strip[j];
      const cut=(z,x,x1)=>at(z,mix(x,x1,(z-z0)/(z1-z0)),offset);
      face([cut(front,a,endA),cut(front,b,endB),cut(back,b,endB),cut(back,a,endA)],color);
    }
  };
}

export function airframeFinish(id,d,s,{face,dorsal,panel,plate,loft,ring,part,tipX,tipZ,tailHeight}){
  const us=id==='f18'||id==='f15c'||id==='f22',fan=id==='a10',frog=id==='su25';
  const flank=d.inlet[5]==='flanker',stealth=id==='f22';
  const dark=d.trim,light=d.light,[p0,p1]=d.paint;
  const [rear,front]=d.canopy;
  const deck=(path,color,lift)=>dorsal(path.map(([x,z])=>[x*s,z]),color,lift);
  const frame=stealth?'363d48':fan?'293e43':'20364a';
  // Anti-glare deck below the glass, tapering to the spine behind it.
  const noseZ=d.body[d.radomeRings-1][0];
  const glare=id==='mig25'?.118:fan?.156:stealth?.104:.14;
  deck([[0,front+glare],[.49,front+glare*.74],[.86,front-.027],[.88,front-.137],[0,front-.111]],frame);
  const seam=id==='f18'?.83:stealth?.94:.75;
  deck([[.12,noseZ+.018],[seam,noseZ+.018],[seam,noseZ],[.12,noseZ]],p0);
  deck([[0,rear+.134],[.82,rear+.134],[.67,rear-.04],[.26,rear-(fan?.241:.258)],[0,rear-.267]],frame);
  deck([[0,rear-.078],[.404,rear-.015],[.19,rear-.293],[0,rear-.313]],p1);
  // Tip fairings and navigation lens. The wing part carries flex and roll.
  if(flank||id==='f18'||frog){
    const x=tipX-.009,z=tipZ,front=frog?.137:.099,back=frog?.381:.337,r=frog?.027:.018;
    const shell=(z,w)=>ring(s*x,.022,z,w,w*1.19);
    loft([shell(z+front,.003),shell(z+.052,r),shell(z-back+.049,r),shell(z-back,.008)],
      [d.shadow,light,d.skin,p1],s*part.wing);
    loft([shell(z-.065,r*1.09),shell(z-.095,r*1.09)],dark,s*part.wing);
  }
  if(!fan){
    const paint=shoulder(d,s,face);
    const a=d.fairing[0][0],b=d.fairing.at(-1)[0];
    paint(a-.04,b+.065,.018,.116,p1,.02,.131);
    paint(a-.11,b+.165,-.227,-.173,d.shadow,-.188,-.147);
    paint(a-.19,a-.24,.152,.94,d.light,.16,.93);
    const port=(z,n,w,dy)=>{
      for(let j=0;j<n;j++)paint(z-j*dy,z-j*dy-.017,.245,w,d.trim,.205,w-.08,.009);
    };
    if(id==='f16'){
      // Grey dorsal saddle, intakes at the wing roots and two small ventral fins.
      paint(.787,.268,.02,.96,p1,.26,.921);
      paint(.371,-.216,.216,.98,d.skin,.128,.469,.011);
      paint(.24,-.514,-.9,-.027,p0,-.787,-.013,.008);
      paint(-.39,-.744,.025,.937,p1,.1,.688,.011);
      port(.261,3,.742,.038);
      deck([[.013,.42],[.476,.435],[.886,.256],[.947,-.243],[.602,-.507],[.025,-.649]],p0);
      deck([[0,.33],[.485,.21],[.462,-.186],[0,-.287]],d.skin,.003);
      deck([[0,.146],[.287,.097],[.286,-.056],[0,-.111]],d.shadow,.006);
      deck([[0,.113],[.218,.074],[.197,-.036],[0,-.074]],p1,.009);
      for(const z of [-.167,-.213,-.264])deck([[.27,z],[.796,z-.026],[.77,z-.039],[.25,z-.013]],d.shadow);
      const skeg=[[.102,-.118,-.364],[.153,-.241,-.49],[.164,-.229,-.599],[.132,-.097,-.572]];
      for(const h of [-1,1])face(skeg.map(([x,y,z])=>[s*x+h*.005,y,z]),h===s?p1:p0,part.tail,[h,0,0]);
      // The shallow extension of the fin blends into the rounded spine.
      const ridge=[[.013,.129,-.205],[.006,.212,-.487],[.009,.16,-.789],[.008,.113,-.899],
        [.043,.083,-.715],[.049,.107,-.361]];
      face(ridge.map(([x,y,z])=>[s*x,y,z]),p1,part.tail,[s,1,0]);
      const x=tipX-.014,z=tipZ;
      const tip=(z,r)=>ring(s*x,.019,z,r,r);
      loft([tip(z+.072,.005),tip(z+.047,.015),tip(z-.232,.015),tip(z-.261,.007)],
        [p1,d.light,d.skin,p0],s*part.wing);
      loft([tip(z+.005,.017),tip(z-.025,.017)],s>0?'8bcabe':'ee6e53',s*part.wing);
    }else if(id==='f35'){
      // Angular panel boundaries continue across the shoulder breaks.
      paint(.744,.457,.049,.958,p1,.18,.883);
      paint(.564,.037,-.965,-.281,p0,-.944,-.478,.01);
      paint(.448,-.527,.131,.96,d.skin,.261,.99,.009);
      paint(.394,-.358,.182,.267,p1,.277,.352,.012);
      paint(-.569,-.968,.01,.898,p0,.028,.831,.009);
      paint(-.633,-.792,.598,.982,p1,.453,.979,.014);
      paint(-.671,-.959,-.932,-.107,p0,-.906,-.211,.01);
      deck([[0,.505],[.537,.43],[.541,.314],[.274,.198],[0,.19]],p0,.005);
      deck([[0,.461],[.387,.386],[.353,.31],[0,.248]],d.skin,.008);
      for(const z of [.119,-.582]){
        deck([[.013,z],[.22,z+.063],[.433,z+.006],[.551,z+.056],[.558,z+.024],
          [.424,z-.039],[.221,z+.025],[.019,z-.037]],p1);
      }
      for(const z of [-.078,-.203,-.328]){
        deck([[.207,z],[.562,z-.005],[.551,z-.104],[.206,z-.107]],dark);
        deck([[.234,z-.008],[.509,z-.017],[.51,z-.079],[.236,z-.081]],'425264',.003);
        paint(z,z-.102,-.782,-.095,dark,-.76,-.084,.019);
        paint(z-.012,z-.077,-.725,-.135,'445468',-.72,-.148,.023);
      }
      deck([[0,-.602],[.349,-.714],[.52,-.803],[.211,-.901],[0,-.828]],d.shadow);
      // Fin roots and tail booms taper on either side of the round exhaust.
      const root=(z,x,w,h,y)=>ring(s*x,y,z,w,h);
      loft([root(-.64,.257,.081,.062,.033),root(-.857,.246,.094,.061,.023),
        root(-1.109,.228,.066,.053,.014),root(-1.273,.208,.017,.019,.003)],p0,part.tail);
      panel(s,[[.261,-.819],[.31,-.8],[.29,-.942],[.219,-1.12]],.076,p1,part.tail);
    }else if(id==='su57'){
      // The spine, narrow waist and twin metallic fairings form three distinct ridges.
      paint(.639,.343,.098,.936,p0,.275,.911,.009);
      paint(.34,-.09,-.92,-.25,p1,-.67,-.21,.009);
      paint(.272,-.461,.156,.987,p0,.346,.899,.011);
      paint(-.082,-.331,.41,.943,p1,.403,.971,.014);
      paint(-.34,-.62,-.71,.841,d.skin,-.42,.82,.013);
      for(const [a,b] of [[-.91,.0],[0,.959]]){
        paint(-.624,-1.017,a,b,'778598',a,b,.01);
        for(const [z,col] of [[-.661,p0],[-.732,'bac4ca'],[-.787,dark],[-.902,'a2acba'],[-.964,'425061']])
          paint(z,z-.026,a,b,col,a,b,.016);
      }
      port(.486,4,.738,.031);
      for(const [z,w,h,col] of [[.511,.52,.224,p1],[.327,.27,.154,p0],[.119,.773,.187,p0],[-.046,.42,.158,p1],
        [-.192,.61,.218,p0],[-.4,.392,.142,p0],[-.616,.723,.144,p1],[-.801,.693,.214,p0],[-1.112,.738,.193,p0]]){
        deck([[0,z],[w,z],[w,z-h],[0,z-h]],col,.012);
      }
      const footing=(x,z,w,h)=>ring(s*x,.035,z,w,h);
      loft([footing(.334,-.483,.066,.042),footing(.38,-.666,.076,.055),footing(.354,-1.066,.04,.044),footing(.347,-1.21,.007,.011)],p0,part.tail);
      panel(s,[[.2,.849],[.286,.672],[.398,.481],[.357,.463],[.239,.588]],.109,p1,s*part.fore);
      panel(s,[[.191,.777],[.279,.602],[.327,.502],[.21,.55]],.112,p0,s*part.fore);
    }else if(flank){
      paint(.912,.216,.087,.63,p1,.14,.94);
      paint(.439,-.076,.111,.922,p0,.38,.497,.009);
      paint(.208,-.147,-.96,-.585,p0,-.937,-.26);
      paint(-.022,-.41,.28,.992,d.skin,.42,.759);
      port(.345,4,.712,.035);
      // The exposed metal panels over the twin engines follow the ridges.
      for(const [f,g] of [[-.812,0],[0,.956]]){
        paint(-.505,-1.026,f,g,'71808d',f,g,.01);
        for(const [z,material] of [[-.556,'475d72'],[-.679,'c2cccb'],[-.745,'586577'],[-.913,'4c5461']]){
          paint(z,z-.029,f,g,material,f,g,.016);
        }
      }
      paint(-.482,-1.015,-.249,-.084,'98a6ac',-.182,-.062,.019);
      paint(-.488,-.936,.205,.289,'bcc5c4',.23,.36,.019);
      deck([[.13,-.479],[.39,-.468],[.75,-.921],[.6,-1.3],[.32,-1.408]],d.shadow);
      deck([[0,-.647],[.339,-.78],[.444,-1.3],[0,-1.478]],p1);
      const keel=[[.244,-.117,-.766],[.304,-.247,-1.018],[.294,-.226,-1.113],[.239,-.128,-1.056]];
      for(const k of [-1,1])face(keel.map(([x,y,z])=>[s*x+.005*k,y,z]),k===s?p0:d.skin,part.tail,[k,0,0]);
      if(d.foreplane){
        const wing=d.foreplane;
        panel(s,[wing[0],wing[1],wing[2],[wing[2][0]-.01,wing[2][1]-.028],[.225,wing[1][1]-.053]],.11,light,s*part.fore);
        panel(s,[wing[2],wing[3],wing[4],[wing[1][0],wing[4][1]+.047]],.113,p0,s*part.fore);
      }
    }else if(stealth){
      paint(.704,.202,.075,.985,d.skin,.07,.637);
      paint(.699,.331,-.974,-.122,p0,-.55,-.144);
      paint(.38,-.611,.115,.903,p0,.06,.721);
      paint(-.268,-.708,.15,.877,p1,.173,.314,.01);
      paint(-.51,-.899,-.805,-.121,p0,-.872,-.352);
      port(.461,5,.684,.043);
      deck([[0,.461],[.208,.379],[.306,.112],[.229,-.328],[0,-.416]],d.paint[0]);
      deck([[.035,.321],[.174,.288],[.231,.079],[.129,-.221],[.035,-.237]],d.skin);
      for(const z of [.038,-.412]){
        deck([[.035,z],[.209,z+.035],[.401,z-.012],[.57,z+.026],[.569,z-.003],[.399,z-.049],[.209,z+.004],[.036,z-.025]],d.shadow);
      }
      deck([[0,-.531],[.372,-.681],[.279,-1.06],[0,-1.248]],d.shadow);
      panel(s,[[.127,-.905],[.294,-.886],[.272,-1.041],[.19,-1.13]],.073,'384555');
    }else if(id==='f18'){
      paint(.954,.251,.168,.903,p1,.117,.952);
      paint(.767,.189,.173,.301,p0,.275,.779,.009);
      paint(.136,-.71,-.992,-.573,p0,-.952,-.67);
      paint(-.103,-.585,.173,.887,d.skin,.262,.452);
      port(.34,4,.867,.042);
      deck([[0,.312],[.63,.284],[.54,-.372],[.16,-.837],[0,-.91]],'395775');
      deck([[.09,.269],[.363,.237],[.341,-.363],[.09,-.687]],p1);
      deck([[.038,.023],[.449,.015],[.432,-.014],[.052,-.023]],d.accent);
    }else if(id==='f15c'||id==='mig25'){
      const fox=id==='mig25';
      paint(a,a-.19,.028,.996,fox?p1:'b8c6c9',.085,.953);
      paint(a-.179,a-.208,.003,.922,d.trim);
      paint(a-.206,a-.408,.026,.964,d.skin,.084,.791);
      paint(a-.439,-.38,.11,.96,fox?p1:p0,.327,.897);
      paint(a-.448,-.049,-.936,-.47,p0,-.69,-.037);
      port(a-.246,fox?5:3,.865,.034);
      for(const z of (fox?[.138,-.089,-.289,-.503,-.719]:[.31,-.471,-.684,-.873])){
        paint(z,z-.012,-.92,-.021,d.shadow,-.87,-.02,.016);
        paint(z,z-.012,.021,.937,d.shadow,.02,.905,.016);
        paint(z-.014,z-.033,.1,.916,d.light,.174,.849,.014);
      }
      paint(-.741,-.924,.021,.784,'586c7c',.043,.662,.017);
      paint(-.748,-.979,-.87,-.046,'798898',-.693,-.06,.014);
      if(fox){
        deck([[.112,.481],[.335,.416],[.348,-.514],[.152,-.97]],d.shadow);
        deck([[0,.46],[.264,.396],[.229,-.412],[0,-.687]],d.light);
        for(let j=0;j<4;j++)deck([[.37,.406-j*.043],[.742,.397-j*.043],[.729,.37-j*.043],[.352,.38-j*.043]],dark);
      }else{
        deck([[0,-.331],[.782,-.393],[.579,-.873],[0,-.917]],d.paint[0]);
      }
    }else if(frog){
      paint(.477,.069,.02,.983,p0,.134,.51);
      paint(.051,-.441,.087,.86,p1,.201,.953);
      paint(-.314,-.623,-.98,-.021,p0,-.759,-.036);
      port(.248,3,.68,.042);
      deck([[.082,.389],[.57,.292],[.892,-.114],[.266,-.289],[.041,-.195]],p0);
      deck([[.004,-.444],[.898,-.318],[.55,-.843],[.014,-.892]],p1);
    }
  }else{
    // Wheel sponsons straddle the break between the flat inner and
    // upswept outer wing panels. Engine pylons bridge the rear fuselage.
    const fair=(z,w,h,c)=>ring(s*.436,c,z,w,h);
    loft([fair(.375,.023,.029,-.084),fair(.322,.058,.075,-.093),fair(.188,.064,.088,-.108),
      fair(-.134,.057,.076,-.113),fair(-.278,.021,.034,-.083)],d.skin,s*part.wing);
    loft([fair(.302,.062,.078,-.095),fair(.279,.064,.08,-.096)],dark,s*part.wing);
    panel(s,[[.387,.182],[.482,.182],[.48,-.217],[.395,-.238]],-.038,p0,s*part.wing);
    panel(s,[[.43,.159],[.445,.159],[.441,-.197],[.427,-.211]],-.034,light,s*part.wing);
    plate(s,[[.057,-.245],[.226,-.425],[.207,-.725],[.063,-.769]],.136,.06,p0);
    deck([[.02,.649],[.868,.612],[.813,.292],[.151,.223]],p0);
    deck([[.014,.132],[.82,.225],[.912,-.093],[.059,-.182]],p1);
    deck([[.03,-.424],[.637,-.439],[.452,-1.08],[.13,-1.241]],dark);
    panel(s,[[.111,-.96],[.209,-.976],[.209,-1.15],[.11,-1.15]],tailHeight+.006,p1,part.tail);
  }
  // Two inset service panels along the canopy sill and an aft spine aerial.
  const x=d.canopy[2],h=d.canopySill,mid=(front+rear)*.5;
  const side=(pts,color)=>face(pts.map(([z,y,f])=>[s*x*f,y,z]),color,part.canopy,[s,0,0]);
  side([[front-.063,h,.85],[mid,h+.017,1.056],[rear+.018,h,.719],[mid,h-.034,1.112]],frame);
  side([[mid+.124,h-.016,1.126],[mid+.077,h-.014,1.184],[mid+.066,h-.051,1.168],[mid+.116,h-.053,1.126]],d.accent);
  if(flank||frog||id==='mig25'){
    // Colour breaks at the root remain visible from aft camera angles.
    const x0=flank?.238:frog?.221:.294;
    const z0=frog?-.493:flank?-.873:-.913;
    const height=frog?.067:flank?.048:.09;
    panel(s,[[x0-.058,z0+.081],[x0+.044,z0+.032],[x0+.05,z0-.058],[x0-.069,z0-.007]],height,p0);
  }
  if(!stealth&&id!=='f35'&&id!=='f16'&&id!=='su57'){
    const z=fan?.327:flank?.232:id==='mig25'?.528:.192;
    const base=fan?.14:flank?.156:.142;
    face([[s*.009,base,z],[s*.009,base+.091,z-.045],[s*.009,base+.083,z-.074],[s*.009,base,z-.112]],
      us?p1:p0,part.tail,[s,0,0]);
  }
}
