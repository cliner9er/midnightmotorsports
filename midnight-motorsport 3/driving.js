// Shared vehicle dynamics for the player and computer drivers. Units: m, s, kg.
export const surfaces={
 road:{grip:1,rolling:.18},gravel:{grip:.72,rolling:.48},dirt:{grip:.65,rolling:.65},
 sand:{grip:.49,rolling:1.15},mud:{grip:.38,rolling:1.05},grass:{grip:.60,rolling:.72}
};
export function tireGrip(spec,surface,wet=false){
 let s=surfaces[surface]||surfaces.road,off=spec.shape===1;
 return Math.max(.18,spec.grip*s.grip*(off&&surface!=='road'?1.42:1)*(wet?.79:1));
}
export function braking(spec,surface,wet=false){
 let hardware=spec.shape===1?8.5:spec.shape===2?10.0:11.0;
 return Math.min(hardware,tireGrip(spec,surface,wet)*9.81*.94);
}
export function acceleration(spec,speed,surface,wet=false,boost=false,upgraded=false){
 let v=Math.abs(speed),top=spec.top/3.6,power=spec.hp*.7457*1000*.84*(upgraded?1.15:1);
 let grip=tireGrip(spec,surface,wet),roll=(surfaces[surface]||surfaces.road).rolling;
 let tractive=Math.min(grip*9.81*.88,power/(spec.mass*Math.max(8,v)));
 // Match aerodynamic resistance to the rated maximum on a dry paved surface.
 let aero=Math.max(.0001,(power/spec.mass/top-surfaces.road.rolling)/(top*top));
 return Math.max(0,tractive*(boost?1.45:1))-roll-aero*v*v;
}
export function cornerSpeed(spec,curvature,surface,wet=false,confidence=1){
 return Math.min(spec.top/3.6,Math.sqrt(tireGrip(spec,surface,wet)*9.81*Math.max(.35,confidence)/Math.max(.0001,Math.abs(curvature))));
}
export function speedStep(spec,v,throttle,brake,dt,surface,wet,boost=false,upgraded=false){
 let a=throttle*acceleration(spec,v,surface,wet,boost,upgraded)-brake*braking(spec,surface,wet);
 return Math.max(0,Math.min(spec.top/3.6,v+a*dt));
}
// Pure driver controller. It uses lookahead and stopping distance, without race-position speed adjustments.
export function driverTarget(spec,curves,surface,wet,skill,boostAvailable,decision){
 let confidence={Easy:.64,Normal:.78,Hard:.91,Expert:1.0}[skill]||.78;
 let target=spec.top/3.6;
 for(let {curvature,distance,surface:local} of curves){
  let limit=cornerSpeed(spec,curvature,local||surface,wet,confidence);
  target=Math.min(target,Math.sqrt(limit*limit+2*braking(spec,local||surface,wet)*Math.max(0,distance-4)));
 }
 let boost=boostAvailable&&decision.speed>12&&target>decision.speed+5&&Math.abs(curves[0]?.curvature||0)<.008;
 return {target:target*(decision.mistake?.78:1),boost};
}
