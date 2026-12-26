import * as T from './vendor/three.module.js';
export const vec=(x,y,z)=>new T.Vector3(x,y,z);
let seed=481516;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[Math.floor(rnd()*a.length)];
function mat(c,opts={}){return new T.MeshStandardMaterial({color:c,...opts})}
function add(scene,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);return o}
function noiseTex(base,variation,repeat=1,patches=0){
 let c=document.createElement('canvas');c.width=c.height=256;let ctx=c.getContext('2d'),im=ctx.createImageData(256,256);
 let grids=[4,8,16].map(n=>({n,a:Array.from({length:n*n},()=>rnd()-.5)}));
 function smooth(g,x,y){let X=x/256*g.n,Y=y/256*g.n,i=Math.floor(X),j=Math.floor(Y),u=X-i,v=Y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);let at=(a,b)=>g.a[(b%g.n)*g.n+a%g.n];return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v}
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){let i=(y*256+x)*4,n=(rnd()-.5)*variation+patches*(smooth(grids[0],x,y)+.5*smooth(grids[1],x,y)+.25*smooth(grids[2],x,y));for(let j=0;j<3;j++)im.data[i+j]=base[j]+n;im.data[i+3]=255}ctx.putImageData(im,0,0);
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=8;return t
}
function facade(glass=false){
 let c=document.createElement('canvas');c.width=256;c.height=512;let x=c.getContext('2d');x.fillStyle=glass?'#364952':'#747d80';x.fillRect(0,0,256,512);
 for(let y=0;y<512;y+=16)for(let z=0;z<256;z+=16){
  let a=rnd(),b=glass?65:46;x.fillStyle=a>.94?'#b09b72':`rgb(${b+Math.floor(a*25)},${b+16+Math.floor(a*26)},${b+24+Math.floor(a*26)})`;
  x.fillRect(z+2,y+2,glass?13:11,glass?12:10);x.fillStyle='#ffffff18';x.fillRect(z+2,y+2,11,1);
 }
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
export const course=new T.CatmullRomCurve3([[0,0,-360],[0,0,-40],[35,0,320],[300,10,460],[640,32,320],[740,23,20],[560,6,-340],[240,0,-490]].map(([x,y,z])=>vec(x,y,z)),true,'catmullrom',.4);
export const samples=Array.from({length:600},(_,i)=>course.getPointAt(i/600));
export const length=course.getLength();
export function nearest(x,z){let best=1e12,ix=0;for(let i=0;i<samples.length;i++){let p=samples[i],d=(p.x-x)**2+(p.z-z)**2;if(d<best){best=d;ix=i}}return {d:Math.sqrt(best),u:ix/600,p:samples[ix]}}
// Spatial index for the continuous road grade.
const roadGrid=new Map(),cell=50;
const gridKey=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
for(let i=0;i<samples.length;i++){
 let p=samples[i],key=gridKey(p.x,p.z);if(!roadGrid.has(key))roadGrid.set(key,[]);roadGrid.get(key).push(i);
}
function smooth(a,b,x){let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function roadGrade(x,z){
 let ix=Math.floor(x/cell),iz=Math.floor(z/cell),best=1e9,y=0;
 for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
  let list=roadGrid.get((ix+a)+','+(iz+b));if(!list)continue;
  for(let i of list){let p=samples[i],q=samples[(i+1)%600],dx=q.x-p.x,dz=q.z-p.z,t=Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz)));
   let d=(x-p.x-t*dx)**2+(z-p.z-t*dz)**2;if(d<best){best=d;y=p.y+(q.y-p.y)*t}
  }
 }
 return {d:Math.sqrt(best),y};
}
export function riverZ(x){return 112+25*Math.sin((x-260)/83)}
function valley(x,z){return smooth(365,400,x)*(1-smooth(485,520,x))*smooth(365,400,z)}
export function groundHeight(x,z){
 let r=roadGrade(x,z),mount=smooth(260,650,x)*smooth(-400,100,z);
 let natural=(1.1+2.2*Math.sin(x*.019+z*.008)*Math.cos(z*.026)+1.2*Math.sin(z*.045+x*.013))*smooth(70,350,Math.hypot(x-40,z+180));
 natural+=mount*(9+8*Math.sin(x*.015)*Math.cos(z*.017)+4*Math.sin(z*.035+x*.011));
 let y=r.y*(1-smooth(11,55,r.d))+natural*smooth(11,55,r.d);
 // Keep the drag strip level and carve a shallow river valley away from the highway.
 let strip=(1-smooth(8,16,Math.abs(x+24)))*smooth(-65,-48,z)*(1-smooth(282,300,z));
 y*=1-strip;
 let river=smooth(245,285,x)*(1-smooth(520,555,x))*(1-smooth(9,27,Math.abs(z-riverZ(x))))*smooth(12,30,r.d);
 y=y*(1-river)-3*river;
 y-=valley(x,z)*12*smooth(10,24,r.d);
 y=y*(1-smooth(200,245,-x))-4*smooth(200,245,-x);
 return y;
}
export const trailPoints=[[[35,320],[140,260],[240,180],[360,80],[520,-30],[740,20]],[[0,-40],[-90,70],[-110,240],[35,320]],[[300,460],[380,570],[580,560],[700,420],[640,320]]];
export const trails=trailPoints.map(pts=>new T.CatmullRomCurve3(pts.map(([x,z])=>vec(x,groundHeight(x,z),z))));
const trailSamples=trails.flatMap(c=>Array.from({length:150},(_,i)=>c.getPointAt(i/149)));
const links=[
  [[0,-178],[18,-178],[39,-178]],
  [[0,-360],[42,-370],[340,-370]],
  [[42,-430],[42,-390],[42,-320]],
  [[340,-430],[340,-390],[340,-320]]
 ];
 for(let z of [-426,-398,-370,-342])links.push([[42,z],[180,z],[340,z]]);
 const linkCurves=links.map(pts=>new T.CatmullRomCurve3(pts.map(([x,z])=>vec(x,groundHeight(x,z),z))));
const rampStart=linkCurves.length;
linkCurves.push(
 new T.CatmullRomCurve3([[0,-270],[3,-245],[15,-218],[30,-201],[39,-190]].map(([x,z])=>vec(x,groundHeight(x,z),z))),
 new T.CatmullRomCurve3([[39,-166],[32,-140],[16,-111],[3,-88],[0,-70]].map(([x,z])=>vec(x,groundHeight(x,z),z)))
);
const linkSamples=linkCurves.flatMap(c=>Array.from({length:100},(_,i)=>c.getPointAt(i/99)));
export function surfaceAt(x,z){
 let r=roadGrade(x,z);if(r.d<8.8||(Math.abs(x+24)<7&&z>=-45&&z<=280))return 'road';
 for(let p of linkSamples)if((p.x-x)**2+(p.z-z)**2<22)return 'road';
 if(x>35&&x<290&&z> -330&&z<145){
  let dx=Math.abs((x-39)/32-Math.round((x-39)/32))*32;
  let dz=Math.abs((z+326)/33-Math.round((z+326)/33))*33;
  if(dx<3||dz<3)return 'road';
 }
 if(x>260&&x<540&&Math.abs(z-riverZ(x))<11)return 'mud';
 let d=Infinity;for(let p of trailSamples){let q=(p.x-x)**2+(p.z-z)**2;if(q<d)d=q}
 if(d<20)return x>490?'sand':z>240?'gravel':'dirt';
 return x>510&&z<120?'sand':z>150?'dirt':'grass';
}
function ribbon(scene,curve,width,y,material,n=600,terrain=false){
 let p=[],uv=[],ind=[];for(let i=0;i<=n;i++){let u=i/n,c=curve.getPointAt(u),d=curve.getTangentAt(u),s=vec(d.z,0,-d.x);for(let sign of [-1,1]){let q=c.clone().addScaledVector(s,sign*width/2);p.push(q.x,(terrain?groundHeight(q.x,q.z):c.y)+y,q.z);uv.push(sign<0?0:1,u*length/width)}if(i<n){let a=i*2;ind.push(a,a+2,a+1,a+1,a+2,a+3)}}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return add(scene,g,material)
}
export function buildWorld(scene){
 let groundTex=noiseTex([228,228,228],18,115,30);
 let terrain=new T.PlaneGeometry(1800,1800,180,180);terrain.rotateX(-Math.PI/2);terrain.translate(350,0,0);
 let terrainPos=terrain.attributes.position,colors=[];
 for(let i=0;i<terrainPos.count;i++){
  let x=terrainPos.getX(i),z=terrainPos.getZ(i),h=groundHeight(x,z);let viaduct=valley(x,z)*(1-smooth(10,24,roadGrade(x,z).d));
  terrainPos.setY(i,h-.12-viaduct*12);
  let sand=smooth(460,650,x)*(1-smooth(80,230,z)),forest=smooth(80,280,z)*(1-sand);
  let col=new T.Color(0x77845b).lerp(new T.Color(0xb69a6d),sand).lerp(new T.Color(0x526c48),forest*.7);
  col.multiplyScalar(.94+.10*Math.sin(x*.035)*Math.cos(z*.041));colors.push(col.r,col.g,col.b);
 }
 terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
 add(scene,terrain,mat(0xffffff,{map:groundTex,vertexColors:true}));
 let sea=add(scene,new T.PlaneGeometry(1700,3600),mat(0x267381,{metalness:.42,roughness:.22}),-1050,.015,0);sea.rotation.x=-Math.PI/2;
 let asphalt=mat(0xffffff,{map:noiseTex([48,53,57],15,4,8),roughness:.83,side:T.DoubleSide});
 ribbon(scene,course,18,.025,mat(0x666861,{roughness:1,side:T.DoubleSide}));
 ribbon(scene,course,15,.055,asphalt);
 let batches=new Map(),dummy=new T.Object3D();
 function inst(key,geo,material,x,y,z,sx,sy,sz,rot=0){
  if(!batches.has(key))batches.set(key,{geo,material,ms:[]});dummy.position.set(x,y+(key==='mount'?0:groundHeight(x,z)),z);dummy.rotation.set(0,rot,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();batches.get(key).ms.push(dummy.matrix.clone())
 }
 let cube=new T.BoxGeometry(1,1,1),white=mat(0xc6c9bd),yellow=mat(0xd1af56),steel=mat(0x77858a,{metalness:.65,roughness:.36}),dark=mat(0x333b40);
 function box(key,m,x,y,z,a,b,c,r=0){inst(key,cube,m,x,y,z,a,b,c,r)}
 // Road markings and barriers follow the road tangent.
 for(let i=0;i<Math.floor(length/7);i++){
  let u=i*7/length,p=course.getPointAt(u),d=course.getTangentAt(u),s=vec(d.z,0,-d.x),r=Math.atan2(d.x,d.z);
  for(let off of [-.15,.15]){let q=p.clone().addScaledVector(s,off);box('centerline',yellow,q.x,.069,q.z,.10,.012,7.05,r)}
  for(let off of [-3.55,3.55]){let q=p.clone().addScaledVector(s,off);box('lanedash',white,q.x,.07,q.z,.11,.012,3.1,r)}
  for(let side of [-1,1]){
   let q=p.clone().addScaledVector(s,side*7.1);box('edge',white,q.x,.07,q.z,.12,.012,7.15,r);
   if(p.x<60||p.z< -330||(p.x>365&&p.x<520&&p.z>370)){q=p.clone().addScaledVector(s,side*9);box('rail',steel,q.x,.67,q.z,.15,.23,7.2,r);box('post',dark,q.x,.35,q.z,.16,.7,.16,r)}
  }
 }
 // Parallel acceleration strip.
 let stripMat=asphalt.clone();stripMat.map=asphalt.map.clone();stripMat.map.repeat.set(3,75);
 let strip=add(scene,new T.PlaneGeometry(13,325),stripMat,-24,.062,117.5);strip.rotation.x=-Math.PI/2;
 for(let z=-40;z<280;z+=6)for(let x of [-30,-18])box('stripedge',white,x,.076,z,.12,.012,5.9);
 // Start line
 let startU=nearest(0,-40).u,sp=course.getPointAt(startU),sd=course.getTangentAt(startU),sr=Math.atan2(sd.x,sd.z);
 for(let a=-7;a<7;a++)for(let b=0;b<2;b++){if((a+b)%2===0)continue;box('checkers',white,sp.x+sd.z*a+sd.x*b,.075,sp.z-sd.x*a+sd.z*b,.94,.012,.94,sr)}
 let collision=[];
 // Urban blocks and facade windows, with gaps reserved for the road.
 let wallM=[mat(0xc0c8ca,{map:facade(true),metalness:.28,roughness:.37}),mat(0xabbcc6,{map:facade(true),metalness:.35,roughness:.3}),mat(0xd1cbc0,{map:facade(false)}),mat(0xaab4b8,{map:facade(false)})];
 let windows=mat(0x86a5ad,{metalness:.48,roughness:.24,emissive:0x122128,emissiveIntensity:.45});
 for(let x=55;x<285;x+=32)for(let z=-310;z<135;z+=33){
  if(nearest(x,z).d<32||Math.hypot(x-39,z+178)<26||
    [[87,-244],[151,-79],[215,-178]].some(([a,b])=>Math.hypot(x-a,z-b)<24))continue;
  let w=14+rnd()*8,d=15+rnd()*8,h=16+rnd()**1.6*81,mi=Math.floor(rnd()*4);
  box('building'+mi,wallM[mi],x,h/2,z,w,h,d);box('roof',dark,x,h+.28,z,w+.8,.56,d+.8);
  if(h>45){box('towerTop'+mi,wallM[mi],x,h+3,z,w*.72,6,d*.72);box('roof',dark,x,h+6.2,z,w*.74,.4,d*.74)}
  else box('roofPlant',steel,x,h+1,z,w*.26,1.6,d*.24);
  if(mi===2)for(let y=4;y<h;y+=6)box('belt',white,x,y,z,w+.26,.18,d+.26);
  collision.push({x,z,r:Math.max(w,d)*.65});

  box('pavement',white,x,.035,z,w+3,.07,d+3);
 }
 // Side streets between the downtown blocks.
 let sideRoad=mat(0x42494b,{roughness:.85});
 for(let x=39;x<290;x+=32)for(let z=-326;z<145;z+=33){
  if(nearest(x,z).d<18)continue;
  box('sideStreetX',sideRoad,x,.006,z,32,.06,6);
  box('sideStreetZ',sideRoad,x,.007,z,6,.06,33);
  if(nearest(x,z).d>27)for(let j=-2;j<=2;j++)box('crosswalk',white,x+j*.85,.05,z+4,.45,.012,1.8);
 }
 // Connected streets through the residential blocks and the downtown approach.
 let roadMat=mat(0x444a4c,{map:noiseTex([190,190,190],17,3,10),roughness:.87,side:T.DoubleSide});
 for(let [index,c] of linkCurves.entries()){
  let ramp=index>=rampStart;
  ribbon(scene,c,ramp?5.5:8,.075,roadMat,70,true);
  if(ramp)for(let j=0;j<=12;j++){
   let p=c.getPointAt(j/12),d=c.getTangentAt(j/12),r=Math.atan2(d.x,d.z);
   for(let side of [-1,1]){let x=p.x+d.z*side*3.25,z=p.z-d.x*side*3.25;
    box('rampRail',steel,x,.68,z,.13,.20,2.7,r);box('rampPost',dark,x,.34,z,.12,.68,.12);
   }
  }
  for(let i=1;i<Math.floor(c.getLength()/7);i++){
   let u=i*7/c.getLength(),p=c.getPointAt(u),d=c.getTangentAt(u);
   box('localDash',yellow,p.x,.09,p.z,.10,.014,2.7,Math.atan2(d.x,d.z));
  }
 }
 // Downtown roundabout with a planted center.
 let circle=add(scene,new T.RingGeometry(4.5,10.5,48),roadMat,39,.11,-178);circle.rotation.x=-Math.PI/2;
 let island=add(scene,new T.CylinderGeometry(4.5,4.7,.28,36),white,39,.14,-178);collision.push({x:39,z:-178,r:4.5});
 add(scene,new T.CylinderGeometry(3.9,3.9,.07,32),mat(0x62774b),39,.30,-178);
 // Service station, parking structure and a small shopping plaza.
 let concrete=mat(0x858988),clad=mat(0xb7b0a0),accent=mat(0x276c70),pump=mat(0xd1d0c4);
 function lot(x,z,w,d){box('lot',sideRoad,x,.045,z,w,.08,d);
  for(let a=-w/2+2;a<w/2;a+=2.6){box('parking',white,x+a,.095,z-d/2+2,.09,.012,3.5);box('parking',white,x+a,.095,z+d/2-2,.09,.012,3.5)}
 }
 lot(87,-244,27,25);
 for(let x of [79,95])for(let z of [-250,-239]){
  box('canopyPost',steel,x,2.1,z,.23,4.2,.23);box('pump',pump,x+1.4,.9,z,.62,1.8,.48);box('pumpFace',dark,x+1.4,1.39,z+.25,.4,.32,.03);
  collision.push({x:x+1.4,z,r:.55});
 }
 box('canopy',accent,87,4.3,-244.5,22,.45,15);box('canopyRoof',white,87,4.57,-244.5,22,.12,15);
 lot(151,-79,29,28);
 for(let y of [1.2,4.1,7,9.9])box('deck',concrete,151,y,-79,24,.35,20);
 for(let x of [140,151,162])for(let z of [-88,-70])box('column',concrete,x,5,z,.48,9,.48);
 collision.push({x:151,z:-79,r:11});
 lot(215,-178,30,25);
 box('retail',clad,215,2.6,-178,22,5.2,12);box('retailRoof',dark,215,5.3,-178,23,.25,13);
 box('shopGlass',windows,215,2.1,-171.96,20,2.8,.08);box('awning',accent,215,3.8,-171.5,22,.22,1.4);
 collision.push({x:215,z:-178,r:11});
 // Traffic signals and crosswalks at the roundabout approaches.
 let signalRed=mat(0xc43829,{emissive:0x6c1309}),signalGreen=mat(0x55b97d,{emissive:0x176e3d});
 for(let [x,z] of [[27,-168],[51,-188],[27,-188],[51,-168]]){
  box('signalPole',steel,x,2.7,z,.13,5.4,.13);box('signalBox',dark,x,4.8,z,.32,.91,.25);
  box('signalRed',signalRed,x,5.08,z+.14,.15,.16,.04);box('signalGreen',signalGreen,x,4.52,z+.14,.15,.16,.04);
 }
 for(let z of [-191,-165])for(let x=35;x<44;x+=1.2)box('crosswalk',white,x,.12,z,.5,.012,2.1);
 // Streetlights
 for(let i=0;i<90;i++){let u=i/90,p=course.getPointAt(u),d=course.getTangentAt(u);if(p.x>300||p.z>160)continue;let x=p.x+d.z*10,z=p.z-d.x*10;box('lamp',steel,x,3.1,z,.13,6.2,.13);box('lamphead',white,x,6.15,z,1.4,.18,.38)}
 let shadowDisc=new T.CircleGeometry(1,12);shadowDisc.rotateX(-Math.PI/2);
 let shadeMat=mat(0x4f6141,{roughness:1});
 let pine=new T.ConeGeometry(1,1,9,2),pineP=pine.attributes.position;
 for(let i=0;i<pineP.count;i++){let x=pineP.getX(i),z=pineP.getZ(i),y=pineP.getY(i),k=1+.10*Math.sin(x*19+z*17+y*14);pineP.setXYZ(i,x*k,y,z*k)}pine.computeVertexNormals();
 let trunk=mat(0x534432),leaf=[mat(0x365b3a),mat(0x456745),mat(0x566c43)];
 let crown=new T.IcosahedronGeometry(1,1);
 let foliage=new T.IcosahedronGeometry(1,1);
 let fp=foliage.attributes.position;
 for(let i=0;i<fp.count;i++){let x=fp.getX(i),y=fp.getY(i),z=fp.getZ(i),k=1+.13*Math.sin(x*19+y*27+z*13);fp.setXYZ(i,x*k,y*k,z*k)}let fn=foliage.attributes.normal;for(let i=0;i<fp.count;i++){let n=vec(fp.getX(i),fp.getY(i),fp.getZ(i)).normalize();fn.setXYZ(i,n.x,n.y,n.z)}
 for(let i=0;i<1750;i++){
  let x=-190+rnd()*1200,z=-750+rnd()*1450,n=nearest(x,z);
  if((Math.abs(x+24)<14&&z> -55&&z<290)||n.d<16|| (x>35&&x<310&&z> -340&&z<160)||x>780&&z< -180)continue;
  let forest=x>170&&z>50||z>480||x< -65;
  if(!forest&&rnd()<.84)continue;
  let h=3+rnd()*6,mi=Math.floor(rnd()*3);
  inst('trunk',cube,trunk,x,h*.24,z,.35,h*.48,.35);
  inst('treeShade',shadowDisc,shadeMat,x,.025,z,h*.34,1,h*.30);
  if(forest&&mi===0){
   for(let j=0;j<3;j++)inst('pine',pine,leaf[0],x,h*(.51+j*.19),z,h*(.26-j*.055),h*.47,h*(.26-j*.055),rnd()*6);
   continue;
  }
  inst('tree'+mi,foliage,leaf[mi],x,h*.77,z,h*.28,h*.31,h*.28,rnd()*6);
  for(let j=0;j<3;j++){let a=j*2.094+rnd()*.5;inst('tree'+mi,foliage,leaf[mi],x+Math.cos(a)*h*.19,h*(.62+rnd()*.16),z+Math.sin(a)*h*.19,h*.22,h*.24,h*.22,rnd()*6)}
  if(n.d<26)collision.push({x,z,r:.65});
 }
 // Coastal palms with curved fronds and narrow ringed trunks.
 let palmLeaf=mat(0x537545,{side:T.DoubleSide}),frond=new T.BufferGeometry(),fpalm=[];
 for(let j=0;j<9;j++){
  let a=j*Math.PI*2/9,dx=Math.cos(a),dz=Math.sin(a);
  for(let k=0;k<5;k++){
   let t=k/5,u=(k+1)/5;
   function point(v,side){let w=Math.sin(v*Math.PI)*.19*side;return [dx*v-dz*w,Math.sin(v*Math.PI)*.35-v*v*.27,dz*v+dx*w]}
   let a0=point(t,-1),a1=point(t,1),b0=point(u,-1),b1=point(u,1);fpalm.push(...a0,...b0,...a1,...a1,...b0,...b1);
  }
 }
 frond.setAttribute('position',new T.Float32BufferAttribute(fpalm,3));frond.computeVertexNormals();
 for(let z=-300;z<310;z+=18)for(let x of [-58,-78]){
  if(nearest(x,z).d<15)continue;
  let h=5.2+rnd()*2.3;
  inst('palmTrunk',cube,trunk,x,h/2,z,.25,h,.25);
  inst('palmFronds',frond,palmLeaf,x,h,z,2.2,2.2,2.2,rnd()*6);
 }
 // Roadside signs, crosswalks and low planting.
 let sign=mat(0x275b57,{roughness:.7}),grass=mat(0x697d48,{side:T.DoubleSide});
 for(let i=0;i<160;i++){let u=i/160,p=course.getPointAt(u),d=course.getTangentAt(u),side=i%2?1:-1;
  let x=p.x+d.z*side*(10+rnd()*4),z=p.z-d.x*side*(10+rnd()*4);
  if(i%12===0){box('signpost',steel,x,1.2,z,.12,2.4,.12);box('signface',sign,x,2.2,z,1.5,.7,.12,Math.atan2(d.x,d.z))}
  else if(p.x>80||p.z>100)inst('bush'+(i%3),foliage,leaf[i%3],x,.35,z,.65+rnd(),.45+rnd()*.5,.65+rnd(),rnd()*6)
 }
 let tuftGeo=new T.BufferGeometry(),tp=[];
 for(let j=0;j<7;j++){let a=j*2.4,x=Math.cos(a)*.09,z=Math.sin(a)*.09;tp.push(x-.025,0,z,x+.025,0,z,x*2,.22+rnd()*.2,z*2)}
 tuftGeo.setAttribute('position',new T.Float32BufferAttribute(tp,3));tuftGeo.computeVertexNormals();
 for(let i=0;i<6500;i++){let u=rnd(),p=course.getPointAt(u),d=course.getTangentAt(u),side=rnd()<.5?-1:1,off=11+rnd()*32;
  let x=p.x+d.z*side*off,z=p.z-d.x*side*off;
  if((Math.abs(x+24)<9&&z> -50&&z<285)||(x>35&&x<310&&z<150&&z> -340))continue;
  inst('tufts',tuftGeo,grass,x,0,z,1, .6+rnd()*.8,1,rnd()*6)
 }
 // Suburban homes with pitched roofs
 let trimGarage=mat(0x737775);
 let siding=[mat(0xb1a58c),mat(0x8b9997),mat(0x9c836f)],roof=mat(0x66544a);
 let roofGeo=new T.ConeGeometry(1,1,4);roofGeo.rotateY(Math.PI/4);
 for(let x=65;x<345;x+=27)for(let z=-440;z< -310;z+=28){
  if(nearest(x,z).d<21)continue;let mi=Math.floor(rnd()*3);
  box('home'+mi,siding[mi],x,2,z,10,4,9);inst('houseRoof',roofGeo,roof,x,5,z,8,3,7);
  box('homewin',windows,x,2.4,z+4.52,5,1.3,.05);
  box('driveway',concrete,x+2,.04,z+7,3.2,.07,5);
  box('garageDoor',trimGarage,x+2,1.4,z+4.56,3,2.6,.07);
  box('mailPost',dark,x-4,.52,z+10,.12,1.04,.12);box('mailBox',steel,x-4,1.02,z+10,.29,.25,.48);
  collision.push({x,z,r:7});
 }
 for(let z of [-426,-398,-370,-342])for(let x=44;x<338;x+=6){
  box('sidewalk',concrete,x,.07,z+5.1,6,.12,1.3);
 }
 // Concrete viaduct carries the highway over the valley.
 for(let i=0;i<Math.floor(length/7);i++){
  let p=course.getPointAt(i*7/length),d=course.getTangentAt(i*7/length),r=Math.atan2(d.x,d.z);
  if(p.x>365&&p.x<520&&p.z>370){
   box('bridgeDeck',concrete,p.x,-.65,p.z,17.8,1.15,7.3,r);
   if(i%4===0){box('bridgePier',concrete,p.x,-7.5,p.z,3.0,15,2.4,r);box('bridgeCap',concrete,p.x,-1.5,p.z,11,1.1,3.1,r)}
  }
 }
 // Rock tunnel on the mountain road. The open arch leaves the full road width clear.
 {
  let p=course.getPointAt(.62),d=course.getTangentAt(.62),tunnel=new T.Group();
  tunnel.position.copy(p);tunnel.rotation.y=Math.atan2(d.x,d.z);scene.add(tunnel);
  let shape=new T.Shape();shape.moveTo(-14,-2);
  for(let i=0;i<=24;i++){let a=Math.PI-i*Math.PI/24;shape.lineTo(Math.cos(a)*14,Math.sin(a)*12-2)}
  shape.lineTo(10,-2);
  for(let i=0;i<=24;i++){let a=i*Math.PI/24;shape.lineTo(Math.cos(a)*10,Math.sin(a)*9-2)}
  shape.closePath();
  let shell=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:38,bevelEnabled:false}),mat(0x777064,{side:T.DoubleSide,roughness:1}));
  shell.position.z=-19;shell.castShadow=true;shell.receiveShadow=true;tunnel.add(shell);
  let lum=mat(0xffe0a2,{emissive:0xffb953,emissiveIntensity:1.3});
  for(let z=-16;z<=16;z+=4)for(let side of [-1,1]){
   let lamp=new T.Mesh(new T.BoxGeometry(.45,.10,1.25),lum);lamp.position.set(side*6.9,4.1,z);tunnel.add(lamp);
  }
 }
 // Direction and speed signs along the main route.
 for(let i=0;i<12;i++){
  let u=(i+.3)/12,p=course.getPointAt(u),d=course.getTangentAt(u),side=i%2?1:-1;
  let x=p.x+d.z*side*11,z=p.z-d.x*side*11,y=groundHeight(x,z);
  box('signPost',steel,x,1.4,z,.10,2.8,.10);
  let c=document.createElement('canvas');c.width=256;c.height=160;let ctx=c.getContext('2d');
  ctx.fillStyle='#24574f';ctx.fillRect(0,0,256,160);ctx.strokeStyle='#d5e0d7';ctx.lineWidth=5;ctx.strokeRect(5,5,246,150);
  ctx.fillStyle='#f5f5e6';ctx.font='bold 30px Arial';ctx.textAlign='center';ctx.fillText(i%3===0?'COAST ROUTE':i%3===1?'EXIT '+(i+1):'MOUNTAIN RD',128,65);
  ctx.font='24px Arial';ctx.fillText(i%3===0?'55 MPH':i%3===1?'NEXT RIGHT':'CURVES AHEAD',128,112);
  let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  let signMesh=add(scene,new T.PlaneGeometry(1.8,1.12),mat(0xffffff,{map:tex,side:T.DoubleSide}),x,y+2.5,z);
  signMesh.rotation.y=Math.atan2(d.x,d.z)+Math.PI;
 }
 // Distant ridges and rocky outcrops
 let rock=mat(0x756b5b,{flatShading:true}),mount=mat(0x65766e,{flatShading:false});
 // Height field ridges with irregular crests and exposed rock on the upper slopes.
 let hill=new T.PlaneGeometry(2,2,48,48);hill.rotateX(-Math.PI/2);
 let hp=hill.attributes.position,hcolors=[];
 function noise2(x,z){
  let ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz;u=u*u*(3-2*u);v=v*v*(3-2*v);
  let hash=(a,b)=>{let n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n)};
  return (hash(ix,iz)*(1-u)+hash(ix+1,iz)*u)*(1-v)+(hash(ix,iz+1)*(1-u)+hash(ix+1,iz+1)*u)*v;
 }
 for(let i=0;i<hp.count;i++){
  let x=hp.getX(i),z=hp.getZ(i),edge=Math.max(0,1-Math.hypot(x,z));
  let n=noise2(x*4+7,z*4+9)*.6+noise2(x*11+5,z*11+3)*.27+noise2(x*24,z*24)*.13;
  let y=Math.pow(edge,1.05)*(.62+n*.85);hp.setY(i,y);
  let col=new T.Color(0x50654d).lerp(new T.Color(0x8a8370),smooth(.38,.77,y)).lerp(new T.Color(0xc4c4b8),smooth(.88,1.12,y));
  col.multiplyScalar(.86+n*.25);hcolors.push(col.r,col.g,col.b);
 }
 hill.setAttribute('color',new T.Float32BufferAttribute(hcolors,3));hill.computeVertexNormals();
 mount.color.setHex(0xffffff);mount.vertexColors=true;
 for(let i=0;i<45;i++){
  let a=i/45*Math.PI*2,x=280+Math.cos(a)*(1050+rnd()*220),z=Math.sin(a)*(930+rnd()*200);
  if(x< -400)continue;inst('mount',hill,mount,x,-18,z,100+rnd()*140,70+rnd()*190,100+rnd()*140,rnd()*6)
 }
 for(let i=0;i<100;i++){let x=580+rnd()*400,z=-500+rnd()*900;if(nearest(x,z).d<24)continue;let s=1+rnd()*5;inst('rocks',crown,rock,x,s*.22,z,s,s*.65,s*.85,rnd()*6)}
 // Dry trails and coastal overlooks
 let dirt=mat(0xa38861,{map:noiseTex([222,208,181],35),roughness:1,side:T.DoubleSide});
 for(let c of trails)ribbon(scene,c,6,.035,dirt,120,true);
 // River surface, with a rippled material and natural banks.
 let riverCurve=new T.CatmullRomCurve3(Array.from({length:21},(_,i)=>{let x=260+i*14;return vec(x,-1,riverZ(x))}));
 let water=mat(0x397a82,{metalness:.35,roughness:.19,side:T.DoubleSide});
 ribbon(scene,riverCurve,20,0,water,100);
 for(let [key,{geo,material,ms}] of batches.entries()){let o=new T.InstancedMesh(geo,material,ms.length);ms.forEach((m,i)=>o.setMatrixAt(i,m));o.receiveShadow=true;o.castShadow=key.startsWith('building')||key.startsWith('home');scene.add(o)}
 return {collision,asphalt,sea,startU,updateSignals(time){
  let green=Math.floor(time/9)%2===0;
  signalRed.emissiveIntensity=green?.08:1.5;signalGreen.emissiveIntensity=green?1.5:.08;
  signalRed.color.setHex(green?0x482622:0xd94832);signalGreen.color.setHex(green?0x59c888:0x244331);
 }};
}
