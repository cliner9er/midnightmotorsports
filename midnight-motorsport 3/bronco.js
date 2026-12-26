import * as T from './vendor/three.module.js';

// Original geometry. Dimensions are in metres, with the front facing +Z.
export function makeBronco(spec, options = {}) {
 const root=new T.Group(), body=new T.Group();root.add(body);
 const raptor=spec.trimLevel===4, level=spec.trimLevel??0, low=!!options.simple;
 const width=raptor?2.17:1.94, wheelR=raptor?.46:level>=2?.425:.395;
 const axleFront=1.49,axleRear=-1.47,half=width/2,roofH=raptor?2.00:1.86;
 const paint=new T.MeshPhysicalMaterial({color:options.color??spec.color,metalness:.52,roughness:options.finish==='matte'?.68:.27,clearcoat:1,clearcoatRoughness:.2,side:T.DoubleSide});
 const plastic=new T.MeshStandardMaterial({color:0x202326,roughness:.8,side:T.DoubleSide});
 const trim=new T.MeshStandardMaterial({color:level===1?0x777d81:0x34393c,metalness:.55,roughness:.4,side:T.DoubleSide});
 const rubber=new T.MeshStandardMaterial({color:0x161819,roughness:.96});
 const alloy=new T.MeshStandardMaterial({color:options.wheel===1?0xb3a181:options.wheel===2?0x42484c:level===1?0xb4b9bd:0x60676c,metalness:.78,roughness:.32});
 const glass=new T.MeshPhysicalMaterial({color:options.tint?0x101820:0x344b57,transparent:true,opacity:options.tint?.86:.58,metalness:.25,roughness:.13,clearcoat:1,side:T.DoubleSide,depthWrite:false});
 const leather=new T.MeshStandardMaterial({color:level===1?0x514b43:0x292b2c,roughness:.83});
 const seatInset=new T.MeshStandardMaterial({color:level===2?0x66645a:0x42484b,roughness:.95});
 const led=new T.MeshStandardMaterial({color:0xe8f5ff,emissive:0xc4e8ff,emissiveIntensity:1.5});
 const red=new T.MeshStandardMaterial({color:0x9c1018,emissive:0x71070b,emissiveIntensity:.65});
 let grille=plastic;
 if(!low){
  let c=document.createElement('canvas');c.width=256;c.height=128;let x=c.getContext('2d');
  x.fillStyle='#1d2224';x.fillRect(0,0,256,128);x.strokeStyle='#394044';x.lineWidth=2;
  for(let row=0;row<11;row++)for(let col=0;col<23;col++){
   let cx=col*12+(row%2)*6,cy=row*12;x.beginPath();
   for(let j=0;j<6;j++){let a=j*Math.PI/3,xx=cx+6*Math.cos(a),yy=cy+6*Math.sin(a);j?x.lineTo(xx,yy):x.moveTo(xx,yy)}x.closePath();x.stroke();
  }
  let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;grille=new T.MeshStandardMaterial({map:tex,roughness:.65});
 }
 const amber=new T.MeshStandardMaterial({color:0xffa338,emissive:0x7d3900,emissiveIntensity:.7});
 function add(geo,mat,parent=body){let o=new T.Mesh(geo,mat);o.castShadow=!low;o.receiveShadow=true;parent.add(o);return o}
 function box(p,m,x,y,z,a,b,c){let o=add(new T.BoxGeometry(a,b,c),m,p);o.position.set(x,y,z);return o}
 function rounded(p,m,x,y,z,a,b,c,r=.04){
  let s=new T.Shape(),l=-a/2,h=-b/2,R=Math.min(r,a/3,b/3);
  s.moveTo(l+R,h);s.lineTo(l+a-R,h);s.quadraticCurveTo(l+a,h,l+a,h+R);s.lineTo(l+a,h+b-R);s.quadraticCurveTo(l+a,h+b,l+a-R,h+b);
  s.lineTo(l+R,h+b);s.quadraticCurveTo(l,h+b,l,h+b-R);s.lineTo(l,h+R);s.quadraticCurveTo(l,h,l+R,h);
  let o=add(new T.ExtrudeGeometry(s,{depth:c,bevelEnabled:!low,bevelThickness:.009,bevelSize:.009,bevelSegments:2,curveSegments:5}),m,p);o.position.set(x,y,z-c/2);return o
 }
 function rod(p,m,a,b,r){let A=new T.Vector3(...a),B=new T.Vector3(...b),o=add(new T.CylinderGeometry(r,r,A.distanceTo(B),8),m,p);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return o}
 function panel(p,m,pts){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return add(g,m,p)}
 function sideShape(points,x,depth,m,p=body){
  let s=new T.Shape();points.forEach(([z,y],i)=>i?s.lineTo(z,y):s.moveTo(z,y));s.closePath();
  let o=add(new T.ExtrudeGeometry(s,{depth,bevelEnabled:!low,bevelThickness:.012,bevelSize:.012,bevelSegments:2,curveSegments:8}),m,p);
  o.rotation.y=-Math.PI/2;o.position.x=x;return o
 }
 // Chassis and lower body with open wheel wells.
 box(body,plastic,0,.48,0,width*.78,.19,4.48);
 box(body,trim,0,.64,0,width*.74,.15,3.9);
 let bottom=.56,arch=wheelR+.15;
 for(let s of [-1,1]){
  let pts=[[-2.32,bottom]];
  for(let z of [axleRear,axleFront]){
   let a=Math.asin(Math.min(.95,(bottom-wheelR)/arch));
   pts.push([z-arch*Math.cos(a),bottom]);
   for(let j=0;j<=16;j++){let t=Math.PI-a-(Math.PI-2*a)*j/16;pts.push([z+arch*Math.cos(t),wheelR+arch*Math.sin(t)])}
  }
  pts.push([2.32,bottom],[2.36,1.17],[2.19,1.26],[.94,1.32],[.94,.97],[-1.64,.97],[-1.64,1.31],[-1.95,1.31],[-2.32,1.23]);
  sideShape(pts,s>0?half:-half+.065,.065,paint);
  for(let z of [axleRear,axleFront]){
   let pts2=[];for(let j=0;j<=20;j++){let a=.10+(Math.PI-.20)*j/20;pts2.push([z+(arch+.11)*Math.cos(a),wheelR+(arch+.11)*Math.sin(a)])}
   for(let j=20;j>=0;j--){let a=.10+(Math.PI-.20)*j/20;pts2.push([z+arch*Math.cos(a),wheelR+arch*Math.sin(a)])}
   sideShape(pts2,s>0?half+(raptor?.15:.075):-half+(raptor?.04:.025),raptor?.19:.10,plastic);
  }
  box(body,plastic,s*(half+.015),.60,0,.10,.12,1.55);
  if(level>=2||raptor)box(body,trim,s*(half+.12),.49,0,.24,.075,1.55);
 }
 // Sculpted hood with a raised central power dome and shoulders.
 let hoodY=(x,z)=>1.22+(2.35-z)*.055+(.045+.032*(level>=2))*Math.max(0,1-Math.pow(Math.abs(x)/(half*.76),4));
 let pos=[],ind=[];
 for(let j=0;j<=12;j++)for(let i=0;i<=16;i++){
  let z=.91+(2.34-.91)*j/12,x=(i/16*2-1)*half*(.94-.035*j/12);
  pos.push(x,hoodY(x,z)-.035*Math.pow(Math.abs(x)/half,8),z);
  if(j<12&&i<16){let a=j*17+i;ind.push(a,a+17,a+1,a+1,a+17,a+18)}
 }
 let hood=new T.BufferGeometry();hood.setAttribute('position',new T.Float32BufferAttribute(pos,3));hood.setIndex(ind);hood.computeVertexNormals();add(hood,paint);
 if(level===3||raptor){
  let decal=box(body,plastic,0,1.327,1.52,width*.52,.012,1.02);decal.rotation.x=.055;
 }
 if(level>=2)for(let s of [-1,1]){let v=box(body,plastic,s*.48,1.323,1.52,.23,.014,.38);v.rotation.x=.055}
 // Front fascia, round LED signatures and a textured grille.
 rounded(body,plastic,0,1.02,2.335,width*.97,.41,.14,.07);
 rounded(body,trim,0,1.07,2.415,width*.68,.31,.035,.03);
 rounded(body,grille,0,1.07,2.441,width*.66,.27,.025,.025);
 if(!low)for(let y of [.97,1.025,1.08,1.135,1.19])box(body,trim,0,y,2.458,width*.60,.009,.008);
 function textPlate(text,w,h,x,y,z,back=false){
  let c=document.createElement('canvas');c.width=512;c.height=96;let ctx=c.getContext('2d');ctx.clearRect(0,0,512,96);
  ctx.font='bold 68px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#dfe4e3';ctx.fillText(text,256,51);
  let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  let o=add(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,transparent:true,roughness:.6,side:T.DoubleSide}),body);o.position.set(x,y,z);if(back)o.rotation.y=Math.PI;
 }
 textPlate('B R O N C O',width*.60,.16,0,1.075,2.471);
 for(let s of [-1,1]){
  let x=s*width*.405;
  let lamp=add(new T.CylinderGeometry(.148,.148,.065,32),plastic);lamp.rotation.x=Math.PI/2;lamp.position.set(x,1.085,2.415);
  let ring=add(new T.TorusGeometry(.120,.016,8,32),led);ring.position.set(x,1.085,2.455);
  let lens=add(new T.SphereGeometry(.075,16,10),trim);lens.scale.z=.32;lens.position.set(x,1.085,2.451);
  box(body,led,x-s*.13,1.085,2.475,.10,.018,.018);
  box(body,led,x,1.085,2.483,.23,.018,.016);
  rounded(body,paint,s*half*.94,1.17,2.25,.20,.16,.20,.055);
 }
 box(body,paint,0,1.235,2.31,width*.90,.055,.14);
 rounded(body,plastic,0,.76,2.43,width+ (raptor?.28:.09),.22,.20,.07);
 // Underbody skid plate, tow points and bumper inset.
 rounded(body,trim,0,.57,2.39,width*.54,.13,.10,.035);
 box(body,plastic,0,.77,2.54,width*.48,.08,.018);
 box(body,trim,0,.64,2.42,width*.70,.095,.19);
 for(let s of [-1,1]){
  rounded(body,trim,s*width*.32,.72,2.56,.16,.075,.10,.02);
  if(raptor)box(body,amber,s*.20,1.27,2.43,.055,.032,.025);
 }
 // Tailgate and side mounted vertical lamps.
 rounded(body,paint,0,1.01,-2.31,width*.95,.58,.13,.06);
 rounded(body,plastic,0,.67,-2.40,width+.09,.20,.18,.055);
 for(let s of [-1,1]){
  rounded(body,plastic,s*width*.438,1.04,-2.393,.16,.43,.065,.035);
  rounded(body,red,s*width*.438,1.04,-2.434,.105,.34,.025,.025);
  box(body,led,s*width*.438,.96,-2.451,.06,.035,.012);
 }
 let spareMount=new T.Group();body.add(spareMount);spareMount.position.set(0,1.14,-2.48);
 let spare=add(new T.CylinderGeometry(wheelR,wheelR,.26,32),rubber,spareMount);spare.rotation.x=Math.PI/2;spare.position.z=-.09;
 let spareRim=add(new T.CylinderGeometry(wheelR*.60,wheelR*.60,.275,24),alloy,spareMount);spareRim.rotation.x=Math.PI/2;spareRim.position.z=-.10;
 if(!low)for(let j=0;j<6;j++){let a=j*Math.PI/3;let o=box(spareMount,plastic,Math.sin(a)*wheelR*.34,Math.cos(a)*wheelR*.34,-.243,.045,wheelR*.34,.012);o.rotation.z=-a}
 // Windshield, fixed pillars, rear quarter windows and removable doors.
 const wb=.90,wt=.70,windTop=roofH-.10,baseY=1.31,topY=roofH-.075;
 panel(body,glass,[[-half*.91,baseY,wb],[half*.91,baseY,wb],[half*.86,windTop,wt],[-half*.86,windTop,wt]]);
 for(let s of [-1,1]){
  rod(body,paint,[s*half*.93,baseY,wb],[s*half*.88,windTop,wt],.046);
  rod(body,plastic,[s*half*.88,windTop,wt],[s*half*.88,windTop,-1.93],.055);
  rod(body,plastic,[s*half*.91,baseY,-2.13],[s*half*.88,windTop,-1.93],.068);
  panel(body,glass,[[s*half*.92,baseY,-1.66],[s*half*.92,baseY,-2.11],[s*half*.88,windTop,-1.92],[s*half*.88,windTop,-1.66]]);
 }
 panel(body,glass,[[half*.91,baseY,-2.14],[-half*.91,baseY,-2.14],[-half*.87,windTop,-1.94],[half*.87,windTop,-1.94]]);
 rod(body,plastic,[-half*.88,windTop,wt],[half*.88,windTop,wt],.048);
 let roof=new T.Group();body.add(roof);roof.visible=!options.roofOff;
 rounded(roof,plastic,0,topY+.035,-.62,width*.92,.11,2.76,.06);
 if(!low)for(let z of [.15,-.83,-1.60])box(roof,trim,0,topY+.094,z,width*.88,.013,.018);
 if((options.rack??(level===3))&&!options.roofOff){for(let s of [-1,1])rod(roof,trim,[s*half*.80,topY+.17,.4],[s*half*.80,topY+.17,-1.8],.035);for(let z of [.24,-1.55])box(roof,trim,0,topY+.17,z,width*.82,.055,.08)}
 let doors=new T.Group();body.add(doors);doors.visible=!options.doorsOff;
 for(let s of [-1,1])for(let [z0,z1] of [[-.30,.88],[-1.64,-.32]]){
  sideShape([[z0,.97],[z1,.97],[z1,1.31],[z0,1.31]],s>0?half+.008:-half+.06,.06,paint,doors);
  panel(doors,glass,[[s*half*.94,1.33,z0+.035],[s*half*.94,1.33,z1-.025],[s*half*.87,windTop,z1-(z1>0?.18:.025)],[s*half*.87,windTop,z0+.035]]);
  rod(doors,plastic,[s*half*.94,1.31,z0],[s*half*.87,windTop,z0],.031);
  box(doors,plastic,s*(half+.025),1.25,z0+.18,.035,.044,.18);
  if(!low)for(let y of [1.02,1.20])box(doors,trim,s*(half+.025),y,z1-.05,.035,.045,.12);
 }
 for(let s of [-1,1]){
  rod(body,plastic,[s*half*.92,1.37,.87],[s*(half+.18),1.39,.87],.035);
  rounded(body,level===1?paint:plastic,s*(half+.21),1.43,.86,.21,.17,.18,.035);
  box(body,alloy,s*(half+.21),1.43,.76,.17,.12,.018);
 }
 // Cabin: floor, console, seats, dashboard and steering wheel.
 box(body,plastic,0,.85,-.56,width*.83,.12,2.9);
 rounded(body,plastic,0,1.22,.67,width*.82,.20,.43,.055);
 box(body,trim,0,.99,-.03,.23,.22,1.02);
 if(!low){
  rounded(body,trim,0,1.34,.49,.32,.19,.04,.025);
  box(body,led,0,1.34,.465,.24,.12,.012);
  let sw=add(new T.TorusGeometry(.16,.022,8,24),plastic);sw.position.set(.46,1.30,.39);sw.rotation.x=-.32;
  rod(body,trim,[.46,1.27,.42],[.46,1.15,.61],.035);
  for(let a of [0,2.1,4.2])rod(body,trim,[.46,1.30,.39],[.46+Math.sin(a)*.14,1.30+Math.cos(a)*.14,.39],.018)
 }
 for(let z of [-.95,.08])for(let x of [-.45,.45]){
  rounded(body,leather,x,.99,z,.46,.16,.49,.07);
  let back=rounded(body,leather,x,1.26,z-.21,.46,.48,.15,.065);back.rotation.x=-.08;
  if(!low){rounded(body,seatInset,x,1.26,z-.12,.30,.31,.025,.04);rounded(body,leather,x,1.55,z-.22,.27,.17,.12,.045)}
 }
 let wheels=[],steerPivots=[];
 for(let s of [-1,1])for(let z of [axleRear,axleFront]){
  let pivot=new T.Group();pivot.position.set(s*(half+(raptor?.10:-.015)),wheelR,z);root.add(pivot);
  let spin=new T.Group();pivot.add(spin);wheels.push(spin);if(z===axleFront)steerPivots.push(pivot);
  let tire=add(new T.CylinderGeometry(wheelR,wheelR,raptor?.32:.27,low?16:32),rubber,spin);tire.rotation.z=Math.PI/2;
  let rim=add(new T.CylinderGeometry(wheelR*.64,wheelR*.64,raptor?.33:.28,24),alloy,spin);rim.rotation.z=Math.PI/2;
  let hub=add(new T.CylinderGeometry(wheelR*.49,wheelR*.49,raptor?.34:.29,24),plastic,spin);hub.rotation.z=Math.PI/2;
  for(let j=0;j<(level===1?6:8);j++){
   let a=j*Math.PI*2/(level===1?6:8),o=box(spin,alloy,0,Math.cos(a)*wheelR*.32,Math.sin(a)*wheelR*.32,raptor?.35:.30,.047,wheelR*.53);o.rotation.x=a-Math.PI/2;
  }
  if(!low){
   for(let j=0;j<32;j++){let a=j*Math.PI/16,o=box(spin,rubber,0,Math.cos(a)*wheelR,Math.sin(a)*wheelR,raptor?.30:.25,.035,.055);o.rotation.x=a}
   let cap=add(new T.CylinderGeometry(.075,.075,raptor?.36:.31,12),alloy,spin);cap.rotation.z=Math.PI/2;
   if(raptor||level===2){
    let bead=add(new T.TorusGeometry(wheelR*.66,.023,6,24),trim,spin);bead.rotation.y=Math.PI/2;bead.position.x=s*(raptor?.17:.15);
   }
  }
 }
 root.userData={body,wheels,steerPivots,paint,length:4.82,width,brakeMats:[red],roof,doors};
 return root;
}
