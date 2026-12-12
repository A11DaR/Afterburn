// Cap catch-up to 83 ms so a hidden tab cannot skip a whole approach.
export const PHYSICS_TICK=1/120;
export function simulationTicks(seconds){
  return Math.max(0,Math.min(10,Math.floor(seconds/PHYSICS_TICK+1e-8)));
}
