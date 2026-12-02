// The airframe renderer and the detached missile use these same facets.
const sides=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);

export function missileFacets(type,face){
  const {length,radius,noseLength,nose,skin}=type;
  const shoulder=1-noseLength;
  const z=t=>(t-.5)*length;
  const ring=(t,r)=>sides.map(([x,y])=>[x*radius*r,y*radius*r,z(t)]);
  const sections=[
    [0,.71,'828b85'],[.032,.87,'929a92'],[.082,1,skin],
    [shoulder-.070,1,'9d9173'],[shoulder-.055,1,skin],[shoulder,1,nose],
    [shoulder+noseLength*.42,.83,nose],[shoulder+noseLength*.77,.46,nose],[1,.05]
  ];
  for(let s=0;s<sections.length-1;s++){
    const [t,r,color]=sections[s],a=ring(t,r),b=ring(...sections[s+1]);
    for(let i=0;i<sides.length;i++){
      const j=(i+1)%sides.length,angle=(i+.5)*Math.PI/4;
      face([a[i],a[j],b[j],b[i]],color,[Math.cos(angle),Math.sin(angle),0]);
    }
  }
  const rim=ring(0,.71),outlet=ring(-.001,.49);
  for(let i=0;i<sides.length;i++){
    const j=(i+1)%sides.length;
    face([rim[i],rim[j],outlet[j],outlet[i]],'687576',[0,0,-1]);
  }
  face(outlet,'313d42',[0,0,-1]);
  for(const [i,[span,rootFront,tipFront,tipBack,rootBack]] of type.fins.entries()){
    for(const [x,y] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const fin=(r,t,h)=>[x*r-y*h,y*r+x*h,z(t)];
      const grid=i===0&&type.grid;
      const bevel=radius*.12;
      const outline=[[radius*.84,rootFront],[span,tipFront],[span,tipBack],[radius*.84,rootBack]];
      for(const side of [-1,1]){
        const h=bevel*side;
        face(outline.map(([r,t])=>fin(r,t,h)),grid?'a3aea6':'bac3b8',[-y*side,x*side,0]);
        if(grid){
          for(const t of [.145,.179]){
            face([[span*.57,t+.011],[span*.88,t+.003],[span*.88,t-.008],[span*.57,t]]
              .map(([r,s])=>fin(r,s,h*1.10)),'566663',[-y*side,x*side,0]);
          }
        }
      }
    }
  }
}
