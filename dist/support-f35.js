import {drawInterceptContact} from './intercept-art.js?v=rescue-53';

// The ally has the same Adir as the player. Keep its original projection:
// bank in aircraft space, followed by pitch, slip and the elevated view.
export function drawSupportF35(ctx,{x,y,span,slip=0,rear=false,powered=true,...pose}){
  drawInterceptContact(ctx,x,y,span,slip+(rear?Math.PI:0),0,'f35',.49,{...pose,powered});
}
