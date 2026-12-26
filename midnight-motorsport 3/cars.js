import * as T from './vendor/three.module.js';
import {makeBronco} from './bronco.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
export {catalog} from './catalog.js';
function mesh(g,m,p,parent){let o=new T.Mesh(g,m); if(p)o.position.set(...p);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function box(parent,mat,x,y,z,a,b,c){return mesh(new T.BoxGeometry(a,b,c),mat,[x,y,z],parent)}
function panel(parent,mat,points){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return mesh(g,mat,null,parent)}
function proceduralCar(spec,opts={}){
 let group=new T.Group(), body=new T.Group();group.add(body);
 let suv=spec.shape===1, muscle=spec.shape===2, L=suv?4.85:muscle?4.75:4.45, W=suv?2.02:1.94, wheelR=suv?.43:.36, base=suv?.40:.23, roof=suv?1.87:muscle?1.39:1.22;
 let paint=new T.MeshPhysicalMaterial({color:opts.color??spec.color,metalness:.68,roughness:opts.finish==='matte'?.72:.24,clearcoat:opts.finish==='matte'?.15:1,clearcoatRoughness:.18,side:T.DoubleSide});
 let black=new T.MeshStandardMaterial({color:0x171b20,roughness:.73,side:T.DoubleSide}), trim=new T.MeshStandardMaterial({color:0x343c43,metalness:.65,roughness:.35,side:T.DoubleSide});
 let glass=new T.MeshPhysicalMaterial({color:opts.tint?0x101b24:0x233c49,metalness:.4,roughness:.15,clearcoat:1,side:T.DoubleSide});
 let alloy=new T.MeshStandardMaterial({color:opts.wheel===1?0xb39b65:opts.wheel===2?0x424a52:0xb8c0c7,metalness:.83,roughness:.28});
 let light=new T.MeshStandardMaterial({color:0xd8f4ff,emissive:0x97c9e4,emissiveIntensity:1.4}), red=new T.MeshStandardMaterial({color:0x8c1017,emissive:0x9b0c11,emissiveIntensity:1.4});
 // Lofted body shell. The lower edge rises around each wheel opening.
 let pos=[],idx=[],N=64, k=9;
 for(let i=0;i<=N;i++){
  let z=-L/2+L*i/N, u=i/N, edge=Math.pow(Math.sin(Math.PI*u),.32);
  let width=W/2*(.80+.20*edge), hood=suv?1.03:muscle?.83:.72;
  let top=hood + (suv?.05:.07)*Math.sin(Math.PI*u) - (suv?.06:.16)*Math.pow(Math.abs(2*u-1),7);
  let arch=base;
  for(let wz of [-L*.31,L*.31]){let d=z-wz, r=wheelR*1.19;if(Math.abs(d)<r)arch=Math.max(arch,wheelR+Math.sqrt(r*r-d*d)*.91);}
  let shoulder=Math.max(top-.08,arch+.035);
  let ring=[[-width*.96,arch],[-width,shoulder],[-width*.87,Math.max(top,shoulder+.025)],[-width*.48,Math.max(top+.035,shoulder+.04)],[0,Math.max(top+.05,shoulder+.045)],[width*.48,Math.max(top+.035,shoulder+.04)],[width*.87,Math.max(top,shoulder+.025)],[width,shoulder],[width*.96,arch]];
  for(let [x,y] of ring)pos.push(x,y,z);
  if(i<N)for(let j=0;j<k-1;j++){let a=i*k+j;idx.push(a,a+k,a+1,a+1,a+k,a+k+1)}
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();mesh(g,paint,null,body);
 box(body,black,0,base+.03,0,W*.73,.12,L*.88);
 for(let s of [-1,1]){
  let z=s*L/2;box(body,paint,0,base+.16,z*.98,W*.82,.24,.12);
  box(body,black,0,base+.13,z*1.012,W*.58,.11,.045);
 }
 let back=suv?-L*.42:-L*.32, front=suv?L*.22:L*.19, rb=suv?-L*.39:-L*.20, rf=suv?L*.08:-L*.005, rw=W*(suv?.39:.32), bw=W*.43, low=suv?1.06:.77;
 panel(body,glass,[[-bw,low,front],[bw,low,front],[rw,roof,rf],[-rw,roof,rf]]);
 panel(body,glass,[[bw,low,back],[-bw,low,back],[-rw,roof,rb],[rw,roof,rb]]);
 panel(body,paint,[[-rw,roof,rb],[-rw,roof,rf],[rw,roof,rf],[rw,roof,rb]]);
 for(let s of [-1,1]){
  panel(body,glass,[[s*bw,low,back],[s*bw,low,front],[s*rw,roof,rf],[s*rw,roof,rb]]);
  function rod(a,b,r,mat){let A=V(...a),B=V(...b),o=mesh(new T.CylinderGeometry(r,r,A.distanceTo(B),8),mat,null,body);o.position.copy(A.clone().add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(V(0,1,0),B.sub(A).normalize())}
  rod([s*bw,low,front],[s*rw,roof,rf],.035,paint);rod([s*bw,low,back],[s*rw,roof,rb],suv?.075:.05,paint);
  rod([s*bw,low,(back+front)*.5],[s*rw,roof,(rb+rf)*.5],.035,black);
  box(body,paint,s*(W/2+.07),low+.12,front-.15,.23,.12,.26);
  box(body,trim,s*(W/2+.008),low-.04,(back+front)*.5,.03,.035,.22);
  box(body,black,s*W*.46,base+.04,0,.13,.12,L*.42);
  box(body,light,s*W*.32,base+.36,L/2+.025,W*.25,.105,.075);
  box(body,red,s*W*.32,base+.38,-L/2-.025,W*.27,.10,.07);
 }
 let wheels=[];
 for(let x of [-W*.47,W*.47])for(let z of [-L*.31,L*.31]){
  let w=new T.Group();w.position.set(x,wheelR,z);group.add(w);wheels.push(w);
  let tire=mesh(new T.CylinderGeometry(wheelR,wheelR,suv?.29:.25,28,1),black,[0,0,0],w);tire.rotation.z=Math.PI/2;
  let rim=mesh(new T.CylinderGeometry(wheelR*.68,wheelR*.68,.265,24),alloy,[0,0,0],w);rim.rotation.z=Math.PI/2;
  let disc=mesh(new T.CylinderGeometry(wheelR*.53,wheelR*.53,.272,24),trim,[0,0,0],w);disc.rotation.z=Math.PI/2;
  for(let j=0;j<6;j++){let a=j*Math.PI/3;let spoke=box(w,alloy,0,Math.cos(a)*wheelR*.31,Math.sin(a)*wheelR*.31,.28,.035,wheelR*.54);spoke.rotation.x=a-Math.PI/2}
 }
 if((opts.spoiler||spec.shape===0)&&!suv){box(body,trim,-W*.31,base+.64,-L*.43,.06,.22,.08);box(body,trim,W*.31,base+.64,-L*.43,.06,.22,.08);box(body,paint,0,base+.76,-L*.43,W*.92,.075,.25)}
 if(suv){let rack=opts.rack??true;if(rack){for(let s of [-1,1])box(body,trim,s*rw,roof+.08,(rb+rf)/2,.06,.08,rf-rb+.15);for(let z of [rb,rf])box(body,trim,0,roof+.1,z,rw*2,.06,.06)}
 let spare=mesh(new T.CylinderGeometry(wheelR*.85,wheelR*.85,.25,24),black,[0,.98,-L/2-.16],body);spare.rotation.x=Math.PI/2;
 }
 if(opts.stripe){let stripe=new T.MeshStandardMaterial({color:0xe2e7df,roughness:.4});box(body,stripe,0,roof+.012,(rb+rf)/2,.15,.015,rf-rb);box(body,stripe,0,suv?1.09:.79,(front+L/2)/2,.15,.015,L/2-front-.1)}
 group.userData={wheels,body,paint,length:L,width:W};return group;
}

// Licensed detailed vehicle models. Shared geometry keeps customization inexpensive.
const models={};
const loader=new GLTFLoader();
await Promise.all(['mid-engine-sports-coupe','track-day-coupe','classic-v8-fastback','hypercar','luxury-suv'].map(async name=>{
 try{let g=await loader.loadAsync('./assets/'+name+'.glb');g.scene.updateMatrixWorld(true);
 let bounds=new T.Box3().setFromObject(g.scene);models[name]={scene:g.scene,bounds};}
 catch(e){console.warn('Vehicle asset unavailable:',name,e)}
}));
export function makeCar(spec,opts={}){
 if(spec.shape===1)return makeBronco(spec,opts);
 if(opts.simple)return proceduralCar(spec,opts);
 let key=spec.shape===1?'luxury-suv':spec.shape===2?'classic-v8-fastback':spec.type==='Supercar'?'hypercar':spec.type==='Sport'&&spec.hp>500?'track-day-coupe':'mid-engine-sports-coupe';
 let asset=models[key];if(!asset)return proceduralCar(spec,opts);
 let root=new T.Group(),body=new T.Group(),model=asset.scene.clone(true),size=asset.bounds.getSize(new T.Vector3()),center=asset.bounds.getCenter(new T.Vector3());
 root.add(body);body.add(model);
 let targetL=spec.shape===1?4.85:spec.shape===2?4.75:4.45,scale=targetL/size.z;
 model.scale.setScalar(scale);model.position.set(-center.x*scale,-asset.bounds.min.y*scale,-center.z*scale);
 let wheels=[],paint=null,materialCopies=new Map();
 model.traverse(o=>{
  if(/^Wheel_(FL|FR|RL|RR)$/.test(o.name))wheels.push(o);
  if(!o.isMesh)return;
  o.castShadow=true;o.receiveShadow=true;
  function customize(m){
   if(!m)return m;
   if(/paint/i.test(m.name)){if(!materialCopies.has(m)){let c=m.clone();c.color.setHex(opts.color??spec.color);c.roughness=opts.finish==='matte'?.65:.25;c.metalness=.55;materialCopies.set(m,c);paint=c}return materialCopies.get(m)}
   if(opts.tint&&/glass/i.test(m.name)){if(!materialCopies.has(m)){let c=m.clone();c.color.setHex(0x101923);c.opacity=.85;materialCopies.set(m,c)}return materialCopies.get(m)}
   if(opts.wheel&&/alloy|chrome|alu/i.test(m.name)){if(!materialCopies.has(m)){let c=m.clone();c.color.setHex(opts.wheel===1?0xb59b68:0x424a52);materialCopies.set(m,c)}return materialCopies.get(m)}
   if(/LED_Red/i.test(m.name)){if(!materialCopies.has(m)){let c=m.clone();c.emissive.setHex(0x8c0906);materialCopies.set(m,c)}return materialCopies.get(m)}
   return m;
  }
  o.material=Array.isArray(o.material)?o.material.map(customize):customize(o.material);
 });
 let trim=new T.MeshStandardMaterial({color:0x30373b,metalness:.55,roughness:.36});
 function accessory(x,y,z,a,b,c){let o=new T.Mesh(new T.BoxGeometry(a,b,c),trim);o.position.set(x,y,z);o.castShadow=true;body.add(o)}
 if(spec.shape===1&&opts.rack){let h=size.y*scale;for(let z of [-.95,.95])accessory(0,h+.035,z,1.55,.075,.10)}
 if(opts.spoiler&&spec.shape!==1){
  accessory(-.55,.86,-targetL*.43,.06,.25,.09);accessory(.55,.86,-targetL*.43,.06,.25,.09);
  accessory(0,1.0,-targetL*.43,1.65,.06,.26);
 }
 if(opts.stripe){let stripe=new T.Mesh(new T.BoxGeometry(.13,.012,.65),new T.MeshStandardMaterial({color:0xe1e4de,roughness:.35}));stripe.position.set(0,spec.shape===1?1.16:.77,targetL*.36);body.add(stripe)}
 root.userData={wheels,body,paint,brakeMats:[...materialCopies.entries()].filter(([m])=>/LED_Red/i.test(m.name)).map(([,c])=>c),length:targetL,width:size.x*scale};return root;
}
