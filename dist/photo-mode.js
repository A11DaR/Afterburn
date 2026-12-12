import {clamp} from './geometry.js?v=camera-4';
import {tr} from './interface.js?v=free-flight-35';

export function bindPhotoMode(ui,game,display,screen){
  const el=id=>document.getElementById(id);
  const panel=el('photo-panel'),open=el('open-photo'),zoom=el('photo-zoom'),hint=el('photo-hint');
  let pose=null,drag=null,fromFlight=false,url=null;
  const preview=el('photo-preview');
  function hidePreview(){
    preview.hidden=true;preview.removeAttribute('href');
    preview.querySelector('img').removeAttribute('src');
    if(url){const old=url;setTimeout(()=>URL.revokeObjectURL(old),30000);url=null;}
  }

  function refresh(){
    if(!pose)return;
    hidePreview();
    zoom.value=Math.round(pose.zoom*100);
    el('photo-mag').textContent=pose.zoom.toFixed(2)+'×';
    display().dirty=true;
  }
  function enter(){
    if(!display()||pose||game.escape||game.bombBay?.loss||!['live','paused'].includes(game.mode))return;
    fromFlight=game.mode==='live';
    if(fromFlight)game.pause(true);
    const d=display();
    d.photo=pose={azimuth:d.orbit||-.67,elevation:.24,zoom:1};
    ui.shell.classList.add('photography');panel.hidden=false;hint.hidden=false;
    hint.textContent=tr('Перетащи кадр, чтобы повернуть камеру','Drag to orbit the aircraft');
    ui.world.focus({preventScroll:true});refresh();
  }
  function leave(){
    if(!pose)return;
    if(drag&&ui.world.hasPointerCapture(drag.id))ui.world.releasePointerCapture(drag.id);
    hidePreview();display().photo=pose=drag=null;
    ui.shell.classList.remove('photography');panel.hidden=true;
    display().dirty=true;
    if(fromFlight){game.resume();ui.world.focus({preventScroll:true});}
    else{screen();open.focus({preventScroll:true});}
  }
  function adjust(x,y,amount=0){
    pose.azimuth+=x;pose.elevation=clamp(pose.elevation+y,-1.22,1.32);
    pose.zoom=clamp(pose.zoom+amount,.55,1.85);
    hint.hidden=true;refresh();
  }
  open.addEventListener('click',enter);
  el('leave-photo').addEventListener('click',leave);
  el('reset-photo').addEventListener('click',()=>{
    Object.assign(pose,{azimuth:0,elevation:.19,zoom:1});refresh();
  });
  zoom.addEventListener('input',()=>{pose.zoom=zoom.valueAsNumber/100;refresh();});
  el('save-photo').addEventListener('click',()=>{
    if(!pose)return;
    if(url){preview.click();return;}
    const image=display().photograph(game),saved=pose,view=JSON.stringify(pose);
    hint.textContent=tr('Сохраняю…','Saving…');hint.hidden=false;
    image.toBlob(blob=>{
      if(pose!==saved||JSON.stringify(pose)!==view)return;
      if(!blob){hint.textContent=tr('Не удалось сохранить PNG','Could not save PNG');return;}
      hidePreview();url=URL.createObjectURL(blob);
      preview.download='Afterburn-'+game.modelId+'-'+Math.round(game.time*1000)+'.png';
      preview.href=url;preview.querySelector('img').src=url;
      preview.hidden=false;preview.click();
      hint.textContent=tr('Кадр готов · нажми на миниатюру, чтобы скачать ещё раз','Photo ready · tap the thumbnail to download again');
    },'image/png');
  });
  ui.world.addEventListener('pointerdown',e=>{
    if(!pose||drag||e.button!==0)return;
    e.preventDefault();ui.world.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  ui.world.addEventListener('pointermove',e=>{
    if(!pose||e.pointerId!==drag?.id)return;
    adjust((drag.x-e.clientX)*5/ui.world.clientWidth,(e.clientY-drag.y)*2.7/ui.world.clientHeight);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  ui.world.addEventListener('lostpointercapture',()=>{drag=null;});
  ui.world.addEventListener('wheel',e=>{
    if(!pose)return;
    e.preventDefault();e.stopImmediatePropagation();adjust(0,0,-Math.sign(e.deltaY)*.09);
  },{passive:false,capture:true});
  const moves={ArrowRight:[.10,0],ArrowLeft:[-.10,0],ArrowUp:[0,.075],ArrowDown:[0,-.075],Equal:[0,0,.06],Minus:[0,0,-.06]};
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(!pose){
      if(e.code!=='KeyI'||e.repeat||!['live','paused'].includes(game.mode)||!el('rotate-screen').hidden)return;
      e.preventDefault();e.stopImmediatePropagation();enter();
    }else{
      if(e.key==='Tab'||(e.target.closest?.('#photo-panel')&&['Enter','Space'].includes(e.code)))return;
      e.stopImmediatePropagation();e.preventDefault();
      if(e.code==='Escape'||e.code==='KeyI'){if(!e.repeat)leave();}
      else if(moves[e.code])adjust(...moves[e.code]);
    }
  },true);
  return {get active(){return !!pose;}};
}
