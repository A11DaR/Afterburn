import assert from 'node:assert/strict';
import {crc32} from 'node:zlib';
import {AIRCRAFT_DOSSIERS} from '../dist/aircraft-dossiers.js';
import {drawInterceptContact,drawCockpitAft,engineOutlets,planform,wingtip,wheelContacts} from '../dist/intercept-art.js';

const ids=['f18','f22','f15c','su27','su30','su35','mig25','a10','su25'];
let raster,frames=0;
globalThis.OffscreenCanvas=class{
  constructor(width,height){this.width=width;this.height=height;}
  getContext(){return {
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:image=>{this.image=image;}
  };}
};
const ctx={canvas:{width:431,height:307},save(){},restore(){},beginPath(){},clip(){},rect(){},
  drawImage(source,sx,sy,w,h,dx,dy,dw,dh){
    assert.ok([sx,sy,w,h,dx,dy,dw,dh].every(Number.isFinite));
    assert.ok(sx>=0&&sy>=0&&w>1&&h>1&&sx+w<=source.width&&sy+h<=source.height);
    let hash=0,opaque=0;
    for(let row=sy;row<sy+h;row++){
      const start=4*(row*source.width+sx),slice=source.image.data.subarray(start,start+w*4);
      hash=crc32(slice,hash);
      for(let j=3;j<slice.length;j+=4)if(slice[j])opaque++;
    }
    assert.ok(opaque>4);frames++;raster={dx,dy,dw,dh,hash};
  }
};
function render(id,yaw,pitch,options={},size=264){
  raster=null;
  drawInterceptContact(ctx,215.5,153.5,size,yaw,0,id,pitch,options);
  assert.ok(raster,id);
  if(options.fitFrame){
    const {dx,dy,dw,dh}=raster;
    assert.ok(dx>1&&dy>1&&dx+dw<431&&dy+dh<307,id+' cropped in hangar');
  }
  return raster.hash;
}
const top=new Set(),aft=new Set();
const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
for(const id of ids){
  const xy=planform(id),spec=AIRCRAFT_DOSSIERS[id].specs;
  const xs=xy.map(([x])=>x),zs=xy.map(([,z])=>z);
  const ratio=(Math.max(...xs)-Math.min(...xs))/(Math.max(...zs)-Math.min(...zs));
  assert.ok(Math.abs(ratio-spec.wingspan/spec.length)<.013,id+' span/length');
  for(let i=0;i<xy.length;i++){
    const a=xy[i],b=xy[(i+1)%xy.length];
    assert.ok(xy.some(([x,z])=>x===-a[0]&&z===a[1]));
    for(let j=i+2;j<xy.length;j++){
      const c=xy[j],d=xy[(j+1)%xy.length];
      assert.ok(turn(a,b,c)*turn(a,b,d)>=-1e-9||turn(c,d,a)*turn(c,d,b)>=-1e-9,id+' crossed shadow');
    }
  }
  assert.equal(engineOutlets(id).length,2);
  assert.equal(wheelContacts(id).length,3);
  assert.equal(wingtip(id,{})[0],Math.max(...xs));
  const full={fitFrame:true,portrait:true,showMounts:true,rounds:6};
  top.add(render(id,0,Math.PI/2,full));
  const base=render(id,.56,.42,full);
  for(const pose of [{flapAngle:24},{elevatorAngle:17},{aileronAngle:21},{gear:1},{night:true}]){
    assert.notEqual(render(id,.56,.42,{...full,...pose}),base,id+JSON.stringify(pose));
  }
  for(let n=0;n<8;n++)render(id,n*Math.PI/4,n%2?-.6:.08,full);
  for(const size of [22,49,62,63,91,144,201])render(id,2.5,.24,{aileronAngle:-19},size);
  drawCockpitAft(ctx,{w:431,h:307,cx:215.5},id,false,10,0,{aileronAngle:15,flapAngle:22});
  aft.add(raster.hash);
}
assert.equal(top.size,ids.length);assert.equal(aft.size,ids.length);
for(const size of [18,147])assert.equal(render('escort',.46,.34,{},size),render('su30',.46,.34,{},size));
console.log('Nine fleet models. Verified proportions, shadows, rear views, control surfaces and',frames,'raster frames.');
