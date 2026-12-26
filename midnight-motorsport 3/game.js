import * as T from './vendor/three.module.js';
import {catalog,makeCar} from './cars.js';
import {Radio} from './radio.js';
import {tireGrip,braking,acceleration,speedStep,driverTarget} from './driving.js';
import {buildWorld,course,samples,length,nearest,vec,groundHeight,surfaceAt} from './world.js';
const $=id=>document.getElementById(id), canvas=$('world');
window.addEventListener('error',e=>{console.error(e.error);let el=$('notice');el.textContent='Game error · reload to restart';el.style.opacity=1});
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('loading').textContent='WebGL is required. Enable hardware acceleration and reload.';throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.outputColorSpace=T.SRGBColorSpace;
let scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.1,2400);
scene.background=new T.Color(0x9cbaca);scene.fog=new T.FogExp2(0x9cbaca,.00085);
let hemi=new T.HemisphereLight(0xdcefff,0x7a7966,2.0);scene.add(hemi);
let sun=new T.DirectionalLight(0xffe2bb,3.0);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65,near:1,far:350});sun.shadow.bias=-.0003;sun.shadow.camera.updateProjectionMatrix();scene.add(sun,sun.target);
function environment(){
 let c=document.createElement('canvas');c.width=512;c.height=256;let x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);for(let [p,col] of [[0,'#547eaa'],[.42,'#b6d2df'],[.51,'#e6d3af'],[.58,'#8e998e'],[1,'#48534e']])g.addColorStop(p,col);x.fillStyle=g;x.fillRect(0,0,512,256);x.fillStyle='#fff3d4';x.beginPath();x.arc(340,94,15,0,Math.PI*2);x.fill();let t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;let pm=new T.PMREMGenerator(renderer),env=pm.fromEquirectangular(t).texture;pm.dispose();t.dispose();return env
}
scene.environment=environment();scene.environmentIntensity=.65;
let sky=new T.Mesh(new T.SphereGeometry(1800,32,16),new T.ShaderMaterial({
 side:T.BackSide,uniforms:{top:{value:new T.Color(0x638fb5)},horizon:{value:new T.Color(0xb8cdd7)},cloud:{value:0.55}},
 vertexShader:`varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`varying vec3 v; uniform vec3 top; uniform vec3 horizon; uniform float cloud;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){vec3 d=normalize(v);float h=d.y;vec3 col=mix(horizon,top,smoothstep(0.0,0.8,h));
 vec2 p=d.xz/max(.08,h)*2.0;float n=noise(p)*.55+noise(p*2.03)*.27+noise(p*4.1)*.13+noise(p*8.2)*.05;
 float c=smoothstep(.47,.72,n)*smoothstep(.03,.20,h)*cloud;col=mix(col,vec3(.82,.87,.9),c);
 gl_FragColor=vec4(col,1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
}));
scene.add(sky);
let world=buildWorld(scene);
let defaults={owned:[0,1],selected:0,money:50000,xp:0,custom:{},discovered:[],wins:0,settings:{quality:'High',weather:'Clear',time:'Afternoon',volume:65,radio:0,musicVolume:35,pursuit:false,steering:100,damage:true,transmission:'Automatic',assists:true},best:{}};
let save;try{let old=JSON.parse(localStorage.getItem('midnight-motorsport-v1')||'null');save=old?{...defaults,...old,settings:{...defaults.settings,...old.settings}}:defaults}catch{save=defaults}
function persist(){try{localStorage.setItem('midnight-motorsport-v1',JSON.stringify(save))}catch{}}
const dailyGoals=[
 {kind:'distance',title:'Drive 2 km',target:2000,reward:2500},
 {kind:'finish',title:'Finish a race',target:1,reward:3000},
 {kind:'offroad',title:'Finish an off-road race',target:1,reward:3500},
 {kind:'discover',title:'Discover a destination',target:1,reward:2500}
];
function dailyKey(){let d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')}
function ensureDaily(){if(!save.daily||save.daily.day!==dailyKey())save.daily={day:dailyKey(),progress:{},claimed:[]};return save.daily}
function dailyEvent(kind,amount=1){
 let d=ensureDaily(),g=dailyGoals.find(x=>x.kind===kind);if(!g||d.claimed.includes(kind))return;
 d.progress[kind]=Math.min(g.target,(d.progress[kind]||0)+amount);
 if(d.progress[kind]>=g.target){d.claimed.push(kind);save.money+=g.reward;toast('Daily challenge complete · $'+g.reward.toLocaleString())}
 persist();
}
let distanceBuffer=0;
let car=null,position=vec(0,0,-31),velocity=vec(0,0,0),yaw=0,gear=1,rpm=900,nitro=1,damage=0,manualGear=1,camMode=0,paused=false,panelName='',race=null,gps=null,photo=false,photoAngle=0,photoDist=8,photoExposure=1,elapsed=0,noticeTimer=0;
let previewScene=new T.Scene(),previewCam=new T.PerspectiveCamera(43,1,.1,100);
previewScene.background=new T.Color(0x202b34);previewScene.environment=scene.environment;previewScene.environmentIntensity=1.1;
previewScene.add(new T.HemisphereLight(0xe4f3ff,0x777d87,2.3));
let pl=new T.DirectionalLight(0xe6f6ff,3);pl.position.set(4,7,5);pl.castShadow=true;pl.shadow.mapSize.set(1024,1024);
 pl.shadow.camera.left=-6;pl.shadow.camera.right=6;pl.shadow.camera.top=6;pl.shadow.camera.bottom=-6;
 pl.shadow.camera.updateProjectionMatrix();pl.shadow.bias=-.0003;previewScene.add(pl);
let floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x303c45,metalness:.45,roughness:.25}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;previewScene.add(floor);
let disc=new T.Mesh(new T.CylinderGeometry(4,4,.12,64),new T.MeshStandardMaterial({color:0x45535d,metalness:.6,roughness:.3}));disc.position.y=.02;disc.receiveShadow=true;previewScene.add(disc);
let studioWall=new T.Mesh(new T.PlaneGeometry(50,14),new T.MeshStandardMaterial({color:0x28343e,roughness:.5,side:T.DoubleSide}));
studioWall.position.set(-7,6,-7);studioWall.rotation.y=Math.PI/4;previewScene.add(studioWall);
let stripMat=new T.MeshBasicMaterial({color:0x9fc6d5});
for(let i=-4;i<=4;i++){let strip=new T.Mesh(new T.BoxGeometry(.08,5,.08),stripMat);strip.position.set(-7+i*1.5,3,-7-i*1.5);previewScene.add(strip)}
let rimLight=new T.DirectionalLight(0x78cbff,2.5);rimLight.position.set(-4,5,-4);previewScene.add(rimLight);
let shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
let sc=shadowCanvas.getContext('2d'),sg=sc.createRadialGradient(64,64,8,64,64,64);sg.addColorStop(0,'rgba(0,0,0,.65)');sg.addColorStop(.58,'rgba(0,0,0,.34)');sg.addColorStop(1,'rgba(0,0,0,0)');sc.fillStyle=sg;sc.fillRect(0,0,128,128);
let contactMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
function contact(parent){let o=new T.Mesh(new T.PlaneGeometry(2.8,5.5),contactMat);o.rotation.x=-Math.PI/2;o.position.y=.075;parent.add(o)}
 let previewCar=null;
function customFor(i){return save.custom[i]||{}}
function rebuild(){
 if(car)scene.remove(car);car=makeCar(catalog[save.selected],customFor(save.selected));scene.add(car);contact(car);
 if(previewCar)previewScene.remove(previewCar);previewCar=makeCar(catalog[save.selected],customFor(save.selected));previewCar.position.y=.09;previewScene.add(previewCar);contact(previewCar);
}
rebuild();
let head=new T.SpotLight(0xd9ebff,0,65,.42,.45,1.5);scene.add(head,head.target);
let tail=new T.PointLight(0xff1b20,0,4);scene.add(tail);
let ai=[],traffic=[];
function mergeCar(root){
 root.updateMatrixWorld(true);let groups=new Map();
 root.traverse(o=>{if(!o.isMesh)return;let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);
 let a=groups.get(o.material)||{p:[],n:[],uv:[]};groups.set(o.material,a);
 a.p.push(...g.attributes.position.array);a.n.push(...g.attributes.normal.array);
 if(g.attributes.uv)a.uv.push(...g.attributes.uv.array);else for(let i=0;i<g.attributes.position.count*2;i++)a.uv.push(0);
 });
 let result=new T.Group();for(let [m,a] of groups){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2));let o=new T.Mesh(g,m);o.castShadow=true;result.add(o)}
 result.traverse(o=>{if(o.isMesh)o.castShadow=false});result.userData.wheels=[];return result
}
function spawnAI(){
 for(let a of ai)scene.remove(a.mesh);ai=[];
 if(!race||race.mode==='Time trial'||race.mode==='Drift')return;
 let choices=race.mode==='Off-road'?[24,22,23,20,21]:[7,13,15,11,6,8,20];
 for(let i=0;i<race.opponents;i++){
  let spec=catalog[choices[i%choices.length]],mesh=mergeCar(makeCar(spec,{simple:true}));scene.add(mesh);
  let grid=race.path===dragcourse?0:-(i+1)*5;
  let lane=race.path===dragcourse?([3,-3,5.5,-5.5,0][i]):((i%2?1:-1)*(1.8+i*.3));
  let u=race.path===dragcourse?0:(race.startU+grid/race.path.getLength()+1)%1;
  let p=race.path.getPointAt(u),t=race.path.getTangentAt(u),side=vec(t.z,0,-t.x).normalize();
  mesh.position.copy(p).addScaledVector(side,lane);mesh.position.y=groundHeight(mesh.position.x,mesh.position.z)+.05;mesh.rotation.y=Math.atan2(t.x,t.z);
  ai.push({mesh,spec,distance:grid,progress:grid/race.path.getLength(),speed:0,
   lane,
   skill:race.difficulty,nitro:1,seed:1234+i*719,decisionClock:4+i,wiggle:0,finished:false});
 }
}
for(let i=0;i<8;i++){
 let mesh=mergeCar(makeCar(catalog[[0,1,11,15][i%4]],{simple:true}));scene.add(mesh);traffic.push({mesh,u:(i+.45)/8,side:i%2?1:-1})
}
// Pursuit vehicles and transient tire / surface particles.
let police=[],heat=0,escapeClock=0,pursuitClock=0,roll=0;
function policeCar(){
 let root=mergeCar(makeCar({...catalog[0],shape:2,color:0x253644},{simple:true}));
 let bar=new T.Group(),blue=new T.Mesh(new T.BoxGeometry(.48,.13,.22),new T.MeshStandardMaterial({color:0x226bff,emissive:0x155bff,emissiveIntensity:3})),red=new T.Mesh(new T.BoxGeometry(.48,.13,.22),new T.MeshStandardMaterial({color:0xff2633,emissive:0xff1827,emissiveIntensity:3}));
 blue.position.set(-.25,1.5,0);red.position.set(.25,1.5,0);bar.add(blue,red);root.add(bar);root.userData.bar=bar;scene.add(root);return root
}
function updatePursuit(dt){
 if(!save.settings.pursuit||race){for(let p of police)scene.remove(p.mesh);police=[];heat=0;escapeClock=0;return}
 let v=velocity.length();pursuitClock+=dt;
 if(v>34&&pursuitClock>2){pursuitClock=0;heat=Math.min(3,heat+1);
  if(police.length<heat){let f=vec(Math.sin(yaw),0,Math.cos(yaw)),p=position.clone().addScaledVector(f,-45-police.length*12);police.push({mesh:policeCar(),p,speed:0,angle:yaw})}
  escapeClock=0;
 }
 for(let p of police){
  let d=position.clone().sub(p.p),dist=d.length(),target=Math.atan2(d.x,d.z),diff=Math.atan2(Math.sin(target-p.angle),Math.cos(target-p.angle));
  p.angle+=Math.max(-1.5*dt,Math.min(1.5*dt,diff));p.speed+=Math.max(-12*dt,Math.min(10*dt,Math.min(48,v+8)-p.speed));
  p.p.add(vec(Math.sin(p.angle),0,Math.cos(p.angle)).multiplyScalar(p.speed*dt));p.mesh.position.copy(p.p);p.mesh.rotation.y=p.angle;
  p.mesh.userData.bar.visible=Math.floor(elapsed*8)%2===0;
  if(dist<2){velocity.multiplyScalar(.92);escapeClock=0}
 }
 if(police.length){if(police.every(p=>p.p.distanceTo(position)>80))escapeClock+=dt;else escapeClock=0;
  if(escapeClock>10){for(let p of police)scene.remove(p.mesh);police=[];save.money+=2000*heat;save.xp+=100*heat;persist();toast('Pursuit escaped · $'+2000*heat);heat=0;escapeClock=0}}
}
let dustCount=100,dustData=new Float32Array(dustCount*3),dustLife=new Float32Array(dustCount),dustVel=[];
for(let i=0;i<dustCount;i++){dustData[i*3+1]=-100;dustVel.push(vec(0,0,0))}
let dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(dustData,3));
let dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xbda486,size:.23,transparent:true,opacity:.48,depthWrite:false}));scene.add(dust);let dustCursor=0;
function updateDust(dt){
 let v=velocity.length(),off=surface()!=='road',sliding=down('hand')||Math.abs(car.userData.body.rotation.z)>.04,wet=['Rain','Storm'].includes(currentWeather());
 if(v>5&&(off||sliding||wet)){
  for(let j=0;j<Math.min(8,Math.ceil(v*.13));j++){let i=dustCursor++%dustCount;dustLife[i]=.35+Math.random()*.45;
   dustData[i*3]=position.x-Math.sin(yaw)*1.8+(Math.random()-.5)*1.5;dustData[i*3+1]=.18;dustData[i*3+2]=position.z-Math.cos(yaw)*1.8+(Math.random()-.5);
   dustVel[i].set((Math.random()-.5)*2,.7+Math.random()*1.1,(Math.random()-.5)*2).addScaledVector(velocity,-.13)
  }
 }
 for(let i=0;i<dustCount;i++){if(dustLife[i]>0){dustLife[i]-=dt;dustData[i*3]+=dustVel[i].x*dt;dustData[i*3+1]+=dustVel[i].y*dt;dustData[i*3+2]+=dustVel[i].z*dt;dustVel[i].y-=dt*2}else dustData[i*3+1]=-100}
 dust.material.color.setHex(wet?0xa9c1ce:off?0xbda486:0xb6b7b3);dustGeo.attributes.position.needsUpdate=true;
}
let marks=new T.Group(),markMat=new T.MeshStandardMaterial({color:0x6b6358,roughness:1});
for(let side of [-1,1])for(let i=0;i<4;i++){
 let m=new T.Mesh(new T.BoxGeometry(.014,.015,.18+i*.035),markMat);m.position.set(side*.88,.42+i*.085,-.55+i*.17);m.rotation.x=.12;marks.add(m)
}
scene.add(marks);marks.visible=false;
let rainGeo=new T.BufferGeometry(),rainPos=new Float32Array(1400*3);for(let i=0;i<1400;i++){rainPos[i*3]=(Math.random()-.5)*65;rainPos[i*3+1]=Math.random()*25;rainPos[i*3+2]=(Math.random()-.5)*65}
rainGeo.setAttribute('position',new T.BufferAttribute(rainPos,3));
let rain=new T.Points(rainGeo,new T.PointsMaterial({color:0xb4d4e3,size:.035,transparent:true,opacity:.65,depthWrite:false}));scene.add(rain);
let gates=new T.Group();scene.add(gates);
let gateMat=new T.MeshStandardMaterial({color:0x6ce5cd,emissive:0x238c7b,emissiveIntensity:1});
let gate=new T.Group();for(let s of [-1,1]){let o=new T.Mesh(new T.BoxGeometry(.28,3.8,.28),gateMat);o.position.set(s*7.5,1.9,0);gate.add(o)}let bar=new T.Mesh(new T.BoxGeometry(15.3,.22,.22),gateMat);bar.position.y=3.8;gate.add(bar);gates.add(gate);gates.visible=false;
let keys=new Set(),bindings={accel:['KeyW','ArrowUp'],brake:['KeyS','ArrowDown'],left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],hand:['Space'],boost:['ShiftLeft','ShiftRight']};
try{let stored=JSON.parse(localStorage.getItem('midnight-controls')||'null');if(stored)for(let k of Object.keys(bindings))if(Array.isArray(stored[k]))bindings[k]=stored[k]}catch{}
 let controlAction=null;
function down(a){return bindings[a].some(k=>keys.has(k))}
function toast(s){$('notice').textContent=s;$('notice').style.opacity=1;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').style.opacity=0,2600)}
function reset(){let n=nearest(position.x,position.z),u=n.d>35?world.startU:n.u,p=course.getPointAt(u),d=course.getTangentAt(u);position.copy(p);position.y=groundHeight(p.x,p.z)+.07;yaw=Math.atan2(d.x,d.z);velocity.set(0,0,0);damage=0;toast('Vehicle reset')}
reset();
function surface(){return surfaceAt(position.x,position.z)}
function currentWeather(){return save.settings.weather==='Dynamic'?['Clear','Cloudy','Rain','Fog','Storm'][Math.floor(elapsed/75)%5]:save.settings.weather}
function applyWeather(){
 let w=currentWeather(),night=save.settings.time==='Night',sunset=['Sunset','Sunrise'].includes(save.settings.time),wet=['Rain','Storm'].includes(w);
 let skycol=night?0x17263a:sunset?0xd1a18a:w==='Fog'?0xaab9bf:wet?0x8497a6:0xb8cdd7;
 scene.background.setHex(skycol);scene.fog.color.setHex(skycol);scene.fog.density=w==='Fog'?.0045:wet?.0017:.00085;
 sky.material.uniforms.cloud.value=w==='Clear'?.38:1;sky.material.uniforms.horizon.value.setHex(skycol);sky.material.uniforms.top.value.setHex(night?0x101a30:wet?0x566574:0x638fb5);
 hemi.intensity=night?.55:wet?1.2:2;sun.intensity=night?.15:wet?1.1:3;sun.color.setHex(sunset?0xffa168:0xffe2bb);
 world.asphalt.roughness=wet?.19:.83;world.asphalt.metalness=wet?.25:0;rain.visible=wet;head.intensity=night?650:0;
}
applyWeather();
let offcourse=new T.CatmullRomCurve3([[35,320],[140,260],[240,180],[360,80],[520,-30],[640,100],[540,260],[300,460]].map(([x,z])=>vec(x,groundHeight(x,z),z)),true,'catmullrom',.4);
let dragcourse=new T.CatmullRomCurve3([vec(-24,0,-40),vec(-24,0,70),vec(-24,0,175),vec(-24,0,275)],false);
function startRace(mode,options={}){
 closePanel();let path=mode==='Off-road'?offcourse:mode==='Drag'?dragcourse:course;
 let u=path===course?(options.location!==undefined?places[options.location].u:world.startU):0;
 race={mode,path,location:options.location,startU:u,u,lastU:u,progress:0,lap:0,next:1,count:8,laps:mode==='Circuit'?(options.laps||2):1,opponents:options.opponents??3,clock:0,countdown:3,reaction:null,done:false,difficulty:options.difficulty||'Normal',score:0};
 let p=path.getPointAt(u),d=path.getTangentAt(u);position.copy(p);position.y=groundHeight(p.x,p.z)+.07;yaw=Math.atan2(d.x,d.z);velocity.set(0,0,0);damage=0;nitro=1;spawnAI();gates.visible=true;updateGate();toast(mode+' · Get ready');
}
function updateGate(){
 if(!race||race.done){gates.visible=false;return}
 let u=race.path===dragcourse?Math.min(1,race.next/race.count):(race.startU+race.next/race.count)%1;
 let p=race.path.getPointAt(u),d=race.path.getTangentAt(u);gate.position.copy(p);gate.rotation.y=Math.atan2(d.x,d.z)
}
function endRace(abort=false){
 if(!race)return;
 if(!abort){let rank=1+ai.filter(a=>a.progress>race.laps).length;
 let reward=({1:14000,2:9500,3:7000}[rank]||4500)+(race.mode==='Off-road'?2500:0)+(race.mode==='Drift'?Math.min(5000,Math.round(race.score*2)):0);save.money+=reward;save.xp+=Math.round(reward/20);save.wins=(save.wins||0)+1;dailyEvent('finish');if(race.mode==='Off-road')dailyEvent('offroad');
 let key=race.mode;if(!save.best[key]||race.clock<save.best[key])save.best[key]=race.clock;persist();race.done=true;gates.visible=false;
 showPanel('Results',`<p class="hint">${race.mode} complete</p><div class="row"><b>Place</b><strong>#${rank}</strong></div><div class="row"><b>Time</b><strong>${race.clock.toFixed(2)} s</strong></div><div class="row"><b>Reward</b><strong>$${reward.toLocaleString()}</strong></div><div class="row"><b>Reaction</b><strong>${race.reaction===null?'—':race.reaction.toFixed(3)+' s'}</strong></div><div class="row"><b>Drift score</b><strong>${Math.round(race.score)}</strong></div><div class="actions"><button id="again">Race again</button><button id="free">Free roam</button></div>`);
 $('again').onclick=()=>startRace(race.mode,{laps:race.laps,opponents:race.opponents,difficulty:race.difficulty,location:race.location});$('free').onclick=()=>{race=null;spawnAI();closePanel()};
 }else{race=null;spawnAI();gates.visible=false}
}
function pathNearest(path,p){
 let u=0,b=Infinity;for(let i=0;i<=240;i++){let q=path.getPointAt(i/240),d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<b){b=d;u=i/240}}return {u,d:Math.sqrt(b)}
}
function updateRace(dt){
 if(!race||race.done)return;
 if(race.countdown>0){race.countdown-=dt;if(race.countdown<=0)toast('GO');return}
 race.clock+=dt;
 if(race.mode==='Drag'&&race.reaction===null&&down('accel'))race.reaction=race.clock;
 
 let n=pathNearest(race.path,position);
 if(n.d<20){
  let delta=n.u-race.lastU;if(race.path!==dragcourse){if(delta<-.5)delta+=1;if(delta>.5)delta-=1}
  if(Math.abs(delta)<.08)race.progress+=delta;
  race.lastU=n.u;
  let fraction=race.next/race.count,goal=race.lap+fraction;
  let target=race.path===dragcourse?fraction:(race.startU+fraction)%1;
  let cp=race.path.getPointAt(target),tolerance=race.next===race.count?.003:.065;
  if(Math.hypot(cp.x-position.x,cp.z-position.z)<13 && race.progress>=goal-tolerance){
   race.next++;if(race.next>race.count){
    if(race.progress>=race.laps-.003){endRace();return}
    race.next=1;race.lap++;
   }
   updateGate();
  }
 }
}
function randomDriver(a){a.seed=(a.seed*1664525+1013904223)>>>0;return a.seed/4294967296}
function updateAI(dt){
 if(race&&!race.done&&race.countdown<=0){
  let path=race.path,len=path.getLength(),wet=['Rain','Storm'].includes(currentWeather());
  // Each driver plans from the next bends and the available stopping distance.
  for(let a of ai){
   if(a.finished)continue;
   let u=path===dragcourse?Math.max(0,Math.min(.999,a.distance/len)):((race.startU+a.distance/len)%1+1)%1;
   let p=path.getPointAt(u),t=path.getTangentAt(u),side=vec(t.z,0,-t.x).normalize();
   let local=surfaceAt(p.x,p.z),curves=[];
   for(let dist of [0,12,28,55,95]){
    let uu=u+dist/len;uu=path===dragcourse?Math.min(.999,uu):uu%1;
    let v1=path.getTangentAt(uu),v2=path.getTangentAt(path===dragcourse?Math.min(.999,uu+8/len):(uu+8/len)%1);
    let q=path.getPointAt(uu);curves.push({curvature:v1.angleTo(v2)/8,distance:dist,surface:surfaceAt(q.x,q.z)});
   }
   a.decisionClock-=dt;if(a.decisionClock<=0){
    a.wiggle=randomDriver(a)<({Easy:.16,Normal:.09,Hard:.055,Expert:.025}[a.skill]||.09)?1.2:0;
    a.decisionClock=3+randomDriver(a)*8;
   }
   let target=driverTarget(a.spec,curves,local,wet,a.skill,a.nitro>.05,{speed:a.speed,mistake:a.wiggle>0});
   a.wiggle=Math.max(0,a.wiggle-dt);
   let desiredLane=(Math.sin(u*30+a.seed%17)*.7)+(ai.indexOf(a)%2?1.5:-1.5);
   if(a.wiggle>0)desiredLane+=Math.sin(a.wiggle*5)*1.1;
   let occupants=[{p:position,v:velocity.length()},...ai.filter(b=>b!==a).map(b=>({p:b.mesh.position,v:b.speed}))];
   for(let o of occupants){
    let rel=o.p.clone().sub(p),along=rel.dot(t),lat=rel.dot(side);
    if(along>0&&along<20&&Math.abs(lat-a.lane)<2.4){
     let pass=lat>0?-3.4:3.4;
     if(Math.abs(pass)<=4){desiredLane=pass}else target.target=Math.min(target.target,o.v);
     if(along<6)target.target=Math.min(target.target,Math.max(0,o.v-2));
    }
   }
   // Limit lateral movement and stay on the road or trail.
   a.lane+=Math.max(-1.8*dt,Math.min(1.8*dt,desiredLane-a.lane));
   let brakingNeed=a.speed>target.target+.3,boosting=target.boost&&!brakingNeed;
   a.speed=speedStep(a.spec,a.speed,brakingNeed?0:1,brakingNeed?1:0,dt,local,wet,boosting);
   if(boosting)a.nitro=Math.max(0,a.nitro-dt*.22);else a.nitro=Math.min(1,a.nitro+dt*.035);
   a.distance+=a.speed*dt;a.progress=a.distance/len;
   let next=path===dragcourse?Math.max(0,Math.min(1,a.progress)):((race.startU+a.progress)%1+1)%1;
   p=path.getPointAt(next);t=path.getTangentAt(Math.min(.99999,next));side.set(t.z,0,-t.x).normalize();
   a.mesh.position.copy(p).addScaledVector(side,a.lane);
   a.mesh.position.y=groundHeight(a.mesh.position.x,a.mesh.position.z)+.05;
   a.mesh.rotation.order='YXZ';a.mesh.rotation.y=Math.atan2(t.x,t.z);a.mesh.rotation.x=-Math.asin(t.y);
   if(a.progress>=race.laps){a.finished=true;a.progress=race.laps+.00001}
   if(a.mesh.position.distanceTo(position)<1.8){velocity.multiplyScalar(.9);damage=save.settings.damage?Math.min(1,damage+.003):0;a.speed*=.96}
  }
 }
 for(let a of traffic){
  a.u=(a.u+dt*(a.side>0?17:-14)/length+1)%1;
  let p=course.getPointAt(a.u),d=course.getTangentAt(a.u),s=vec(d.z,0,-d.x).normalize();
  a.mesh.position.copy(p).addScaledVector(s,a.side*3.5);a.mesh.rotation.y=Math.atan2(d.x,d.z)+(a.side<0?Math.PI:0);
  a.mesh.visible=!(race&&!race.done);
  if(a.mesh.visible&&a.mesh.position.distanceTo(position)<1.8)velocity.multiplyScalar(.88);
 }
}
function drive(dt){
 let spec=catalog[save.selected],v=velocity.length(),forward=vec(Math.sin(yaw),0,Math.cos(yaw)),right=vec(Math.cos(yaw),0,-Math.sin(yaw));
 let longitudinal=velocity.dot(forward),lateral=velocity.dot(right),gas=down('accel')?1:0,brake=down('brake')?1:0;
 let hand=down('hand'),boost=down('boost')&&nitro>0&&gas;
 let surf=surface(),wet=['Rain','Storm'].includes(currentWeather()),off=surf!=='road';
 let grip=tireGrip(spec,surf,wet)*(save.settings.assists?1:.88)*(hand?.35:1);
 if(race&&race.countdown>0){gas=0;velocity.multiplyScalar(.8)}
 let accelerationValue=gas*acceleration(spec,longitudinal,surf,wet,boost,customFor(save.selected).upgraded);
 if(save.settings.transmission==='Manual'&&Math.abs(longitudinal)*3.6>manualGear*45)accelerationValue*=.35;
 if(brake){if(longitudinal>1)accelerationValue-=braking(spec,surf,wet);else accelerationValue-=4}
 if(!gas&&!brake&&Math.abs(longitudinal)>.05)accelerationValue-=Math.sign(longitudinal)*(.18+v*v*.002);
 longitudinal+=accelerationValue*dt;
 if(!gas&&!brake&&Math.abs(longitudinal)<.18)longitudinal=0;
 longitudinal=Math.max(-9,Math.min(spec.top/3.6*(boost?1.04:1),longitudinal));
 let steer=(down('left')?1:0)-(down('right')?1:0);
 if(padState)steer=-padState.steer||steer;
 let steerAngle=steer*(save.settings.steering/100)*.57/(1+Math.abs(longitudinal)*.018);
 let desiredYaw=longitudinal*Math.tan(steerAngle)/ (spec.shape===1?3.1:2.65);
 let maxYaw=grip*10/Math.max(3,Math.abs(longitudinal));yaw+=Math.max(-maxYaw,Math.min(maxYaw,desiredYaw))*dt;
 lateral*=Math.exp(-grip*dt*8);lateral-=steer*longitudinal*.12*dt*(hand?5:1);
 forward.set(Math.sin(yaw),0,Math.cos(yaw));right.set(Math.cos(yaw),0,-Math.sin(yaw));
 velocity.copy(forward).multiplyScalar(longitudinal).addScaledVector(right,lateral);
 position.addScaledVector(velocity,dt);
 distanceBuffer+=velocity.length()*dt;if(distanceBuffer>=50){dailyEvent('distance',distanceBuffer);distanceBuffer=0}
 position.y=groundHeight(position.x,position.z)+(surf==='road'?.07:-.04);

 // Solid urban structures and coastline.
 for(let c of world.collision){let dx=position.x-c.x,dz=position.z-c.z,dist=Math.hypot(dx,dz);if(dist<c.r+1&&dist>.001){position.x=c.x+dx/dist*(c.r+1);position.z=c.z+dz/dist*(c.r+1);velocity.multiplyScalar(-.22);damage=save.settings.damage?Math.min(1,damage+.03):0}}
 if(position.x< -210||position.x>1050||Math.abs(position.z)>800){position.x=Math.max(-210,Math.min(1050,position.x));position.z=Math.max(-800,Math.min(800,position.z));velocity.multiplyScalar(-.2)}
 nitro=Math.max(0,Math.min(1,nitro+(boost?-.25:.075)*dt));
 if(race?.mode==='Drift'&&hand&&v>8)race.score+=Math.abs(lateral)*dt*25;
 gear=longitudinal< -1?'R':Math.max(1,Math.min(7,Math.floor(Math.abs(longitudinal)*3.6/45)+1));
 rpm=900+(Math.abs(longitudinal)*3.6%45)/45*6200;
 car.position.copy(position);car.rotation.order='YXZ';car.rotation.y=yaw;
 let ahead=groundHeight(position.x+forward.x*1.4,position.z+forward.z*1.4),behind=groundHeight(position.x-forward.x*1.4,position.z-forward.z*1.4);
 car.rotation.x=-Math.atan2(ahead-behind,2.8);
 let rough=surf==='road'?0:Math.min(.05,v*.002)*Math.sin(position.x*2.3+position.z*1.8);
 car.userData.body.position.y+=((rough-(brake&&v>2?.018:0))-car.userData.body.position.y)*Math.min(1,dt*9);
 for(let pivot of car.userData.steerPivots||[])pivot.rotation.y=steerAngle;

 marks.position.copy(position);marks.rotation.y=yaw;marks.visible=save.settings.damage&&damage>.18;
 car.userData.body.rotation.z=-steer*Math.min(.055,v*.0015);car.userData.body.rotation.x=brake&&v>2?.035:gas?-.015:0;
 for(let w of car.userData.wheels)w.rotation.x+=longitudinal*dt/.39;
 head.position.copy(position).addScaledVector(forward,2);head.position.y=.8;head.target.position.copy(position).addScaledVector(forward,28);
 tail.position.copy(position).addScaledVector(forward,-2.3);tail.position.y=.6;tail.intensity=brake?3:0;
 for(let m of car.userData.brakeMats||[])m.emissiveIntensity=brake?2:.45;
}
let padState=null,previewIndex=save.selected,photoPitch=.35,photoZoom=8,camPos=vec(0,3,-8),look=vec(0,1,0);
const navItems=['Play','Garage','Dealerships','Map','Progress','Settings'];
$('nav').innerHTML=navItems.map(n=>`<button data-nav="${n}">${n.toUpperCase()}</button>`).join('');
$('nav').onclick=e=>{let n=e.target.dataset.nav;if(n)openMenu(n)};
function showPanel(name,html,eyebrow='MIDNIGHT MOTORSPORT'){
 panelName=name;document.body.classList.toggle('showcase',['Garage','Dealerships'].includes(name));paused=true;keys.clear();$('panel').hidden=false;$('title').textContent=name;$('eyebrow').textContent=eyebrow;$('content').innerHTML=html;
}
function closePanel(){panelName='';document.body.classList.remove('showcase');paused=false;$('panel').hidden=true;keys.clear()}
$('close').onclick=closePanel;
function openMenu(n){
 if(n==='Play'){
 showPanel('Race events',`<p class="hint">Free roam is always available. Choose an event to start at its entry point.</p><div class="cards">${['Street','Circuit','Drag','Off-road','Time trial','Drift','Highway'].map((m,i)=>`<div class="card"><small>EVENT 0${i+1}</small><h3>${m}</h3><p>${['City loop against rivals','Two laps on the coastal loop','Straight-line sprint','Rough terrain and dirt routes','Set a personal best','Score with handbrake slides','High-speed coastal rivals'][i]}</p><button data-race="${m}">Start event</button></div>`).join('')}</div><div class="actions"><button id="customRace">Custom race</button><button id="freeRoam">Free roam</button></div>`,'EVENT DIRECTORY');
 $('customRace').onclick=customRace;$('freeRoam').onclick=()=>{endRace(true);closePanel()};
 }else if(n==='Garage'){previewIndex=save.selected;garage()}
 else if(n==='Dealerships'){dealer()}
 else if(n==='Map'){mapPanel()}
 else if(n==='Progress'){progressPanel()}
 else if(n==='Settings'){settings()}
}
$('content').onclick=e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.dataset.race)startRace(b.dataset.race);
 if(b.dataset.select!==undefined){let i=Number(b.dataset.select);if(save.owned.includes(i)){save.selected=i;previewIndex=i;rebuild();persist();garage()}else{previewIndex=i;dealer(i)}}
 if(b.dataset.buy!==undefined){let i=Number(b.dataset.buy);if(save.money>=catalog[i].price){save.money-=catalog[i].price;save.owned.push(i);save.selected=i;previewIndex=i;rebuild();persist();toast('Vehicle purchased');garage()}}
 if(b.dataset.paint){let c=customFor(save.selected);c.color=parseInt(b.dataset.paint,16);save.custom[save.selected]=c;rebuild();persist();garage()}
 if(b.dataset.option){let c=customFor(save.selected),k=b.dataset.option; c[k]=k==='wheel'?(Number(c[k]||0)+1)%3:k==='rack'?!(c.rack??(catalog[save.selected].trimLevel===3)):!c[k];save.custom[save.selected]=c;rebuild();persist();garage()}
 if(b.dataset.finish){let c=customFor(save.selected);c.finish=b.dataset.finish;save.custom[save.selected]=c;rebuild();persist();garage()}
 if(b.dataset.upgrade){let c=customFor(save.selected);if(!c.upgraded&&save.money>=2500){save.money-=2500;c.upgraded=true;save.custom[save.selected]=c;persist();garage()}}
 if(b.dataset.gps!==undefined){gps=Number(b.dataset.gps);closePanel();toast('GPS destination set')}
 if(b.dataset.preview!==undefined){previewIndex=Number(b.dataset.preview);dealer(previewIndex)}
};
function garage(){
 if(previewCar)previewScene.remove(previewCar);previewCar=makeCar(catalog[save.selected],customFor(save.selected));previewCar.position.y=.09;previewScene.add(previewCar);contact(previewCar);
 let s=catalog[save.selected],c=customFor(save.selected);
 showPanel('Garage',`<p class="hint">Bronco models are original designs based on published dimensions. Other vehicles use licensed visual approximations.</p><p class="hint">Vehicle bay · $ ${save.money.toLocaleString()} · Level ${1+Math.floor(save.xp/500)}</p>
 <div class="row"><b>Vehicle</b><select id="ownedSelect">${save.owned.map(i=>`<option value="${i}" ${i===save.selected?'selected':''}>${catalog[i].name}</option>`).join('')}</select></div>
 <div class="row"><b>${s.name}</b><span>${s.hp} HP · ${s.top} KM/H · ${s.mass} KG</span></div>
 <div class="row"><b>Paint</b><div>${['2ba9a0','b22f32','e2b62e','557b9c','e1e5df','252a30'].map(h=>`<button aria-label="Paint ${h}" class="swatch" data-paint="${h}" style="background:#${h}"></button>`).join('')}</div></div>
 <div class="row"><b>Finish</b><div><button data-finish="gloss">Gloss</button> <button data-finish="matte">Matte</button></div></div>
 <div class="row"><b>Appearance</b><div><button data-option="wheel">Wheels</button> <button data-option="tint">${c.tint?'Tint on':'Tint off'}</button> <button data-option="stripe">${c.stripe?'Stripe on':'Stripe off'}</button> <button data-option="${s.shape===1?'rack':'spoiler'}">${s.shape===1?'Roof rack':'Spoiler'}</button></div></div>
 ${s.shape===1?`<div class="row"><b>Open air</b><div><button data-option="roofOff">${c.roofOff?'Roof removed':'Roof installed'}</button> <button data-option="doorsOff">${c.doorsOff?'Doors removed':'Doors installed'}</button></div></div>`:''}
 <div class="row"><b>Engine upgrade</b><button data-upgrade="1" ${c.upgraded?'disabled':''}>${c.upgraded?'Installed':'$2,500'}</button></div>
 <div class="actions"><button id="driveNow">Enter open world</button><button id="browse">Browse dealership</button></div>`,'VEHICLE BAY');
 $('ownedSelect').onchange=e=>{save.selected=Number(e.target.value);previewIndex=save.selected;rebuild();persist();garage()};
 $('driveNow').onclick=closePanel;$('browse').onclick=()=>dealer();
}
function dealer(i=previewIndex){
 previewIndex=i;let s=catalog[i],owned=save.owned.includes(i);
 showPanel('Dealerships',`<div class="row"><b>Collection</b><select id="filter"><option>All vehicles</option><option>Sport</option><option>Supercar</option><option>Muscle</option><option>Off-road</option></select></div>
 <div class="row"><b>Preview</b><select id="catalogSelect">${catalog.map((v,j)=>`<option value="${j}" ${j===i?'selected':''}>${v.name}</option>`).join('')}</select></div>
 <div class="card"><small>${s.type.toUpperCase()} COLLECTION</small><h3>${s.name}</h3><p>${s.hp} HP · ${s.mass} KG · ${s.top} KM/H</p><p>Vehicle design study</p><button ${!owned&&save.money<s.price?'disabled':''} data-${owned?'select':'buy'}="${i}">${owned?'Select vehicle':'Purchase · $'+s.price.toLocaleString()}</button></div>
 <p class="hint">Balance $ ${save.money.toLocaleString()}</p>`,'VEHICLE COLLECTION');
 if(previewCar)previewScene.remove(previewCar);previewCar=makeCar(s,customFor(i));previewCar.position.y=.09;previewScene.add(previewCar);contact(previewCar);
 $('catalogSelect').onchange=e=>dealer(Number(e.target.value));
 $('filter').onchange=e=>{let f=e.target.value;let idx=catalog.findIndex(v=>f==='All vehicles'||v.type===f);if(idx>=0){dealer(idx);$('filter').value=f}};
}
function progressPanel(){
 let wins=save.wins||0,discovered=(save.discovered||[]).length,daily=ensureDaily();
 let goals=[['First finish',wins>=1],['Race regular',wins>=5],['Collector',save.owned.length>=5],['Explorer',discovered>=5]];
 showPanel('Driver progress',`<div class="row"><b>Level</b><strong>${1+Math.floor(save.xp/500)}</strong></div><div class="row"><b>Balance</b><strong>$${save.money.toLocaleString()}</strong></div><div class="row"><b>Events completed</b><strong>${wins}</strong></div><div class="row"><b>Destinations discovered</b><strong>${discovered}/5</strong></div><h3>Achievements</h3>${goals.map(([n,ok])=>`<div class="row"><b>${n}</b><span>${ok?'Unlocked':'Locked'}</span></div>`).join('')}`,'DRIVER PROFILE');
 $('content').insertAdjacentHTML('beforeend','<h3>Daily challenges</h3>'+dailyGoals.map(g=>
  '<div class="row"><b>'+g.title+'</b><span>'+(daily.claimed.includes(g.kind)?'Complete':Math.floor(daily.progress[g.kind]||0)+' / '+g.target)+' · $'+g.reward.toLocaleString()+'</span></div>').join(''));

}
function customRace(){
 showPanel('Custom race',`<div class="row"><b>Mode</b><select id="mode">${['Street','Circuit','Drag','Off-road','Time trial','Drift','Highway'].map(v=>`<option>${v}</option>`).join('')}</select></div>
 <div class="row"><b>Laps (circuit)</b><select id="laps"><option>1</option><option selected>2</option><option>3</option><option>4</option></select></div>
 <div class="row"><b>Location</b><select id="raceLocation"><option value="0">Neon District</option><option value="1">Forest Pass</option><option value="2">Desert Basin</option><option value="3">Coastal Bend</option><option value="4">West Suburbs</option></select></div>
 <div class="row"><b>Vehicle class</b><select id="raceClass"><option>Any</option><option>Sport</option><option>Off-road</option><option>Muscle</option><option>Supercar</option></select></div>
 <div class="row"><b>Weather</b><select id="raceWeather"><option>Clear</option><option>Cloudy</option><option>Rain</option><option>Storm</option><option>Fog</option></select></div>
 <div class="row"><b>Time</b><select id="raceTime"><option>Afternoon</option><option>Sunset</option><option>Night</option><option>Sunrise</option></select></div>
 <div class="row"><b>Opponents</b><select id="opponents"><option>0</option><option>1</option><option selected>3</option><option>5</option></select></div>
 <div class="row"><b>Difficulty</b><select id="difficulty"><option>Easy</option><option selected>Normal</option><option>Hard</option><option>Expert</option></select></div>
 <div class="actions"><button id="startCustom">Start race</button></div>`,'EVENT BUILDER');
 let syncLocation=()=>{$('raceLocation').disabled=['Drag','Off-road'].includes($('mode').value)};
 $('mode').onchange=syncLocation;syncLocation();
 $('startCustom').onclick=()=>{
  let cls=$('raceClass').value;if(cls!=='Any'&&catalog[save.selected].type!==cls){toast('Select a '+cls+' vehicle in the garage first');return}
  save.settings.weather=$('raceWeather').value;save.settings.time=$('raceTime').value;applyWeather();persist();
  startRace($('mode').value,{laps:Number($('laps').value),opponents:Number($('opponents').value),difficulty:$('difficulty').value,location:Number($('raceLocation').value)});
 };
}
function settings(){
 let s=save.settings;
 let choices={quality:['Low','Medium','High','Ultra'],weather:['Clear','Cloudy','Rain','Storm','Fog','Dynamic'],time:['Afternoon','Sunset','Night','Sunrise','Cycle'],transmission:['Automatic','Manual'],radio:['Off','Electronic','Hip-hop','Rock']};
 showPanel('Settings',Object.entries(choices).map(([k,arr])=>`<div class="row"><b>${k[0].toUpperCase()+k.slice(1)}</b><select data-setting="${k}">${arr.map(v=>`<option ${(k==='radio'?['Off','Electronic','Hip-hop','Rock'][s[k]]:s[k])===v?'selected':''}>${v}</option>`).join('')}</select></div>`).join('')+
 `<div class="row"><b>Engine volume</b><input id="volume" type="range" min="0" max="100" value="${s.volume}"></div><div class="row"><b>Steering sensitivity</b><input id="steering" type="range" min="50" max="150" value="${s.steering}"></div>
 <div class="row"><b>Radio volume</b><input id="musicVolume" type="range" min="0" max="100" value="${s.musicVolume}"></div><div class="row"><b>Police pursuits</b><input id="pursuit" type="checkbox"  ${s.pursuit?'checked':''}></div><div class="row"><b>Vehicle damage</b><input id="damage" type="checkbox" ${s.damage?'checked':''}></div><div class="row"><b>Driving assists</b><input id="assists" type="checkbox" ${s.assists?'checked':''}></div>
 <div class="actions"><button id="bindings">Configure controls</button><button id="photoMode">Photo mode</button></div><p class="hint">Manual shifting uses Q and E. Gamepads are supported.</p>`,'SYSTEM SETTINGS');
 $('content').querySelectorAll('[data-setting]').forEach(el=>el.onchange=()=>{let k=el.dataset.setting;
 if(k==='radio'){s.radio=['Off','Electronic','Hip-hop','Rock'].indexOf(el.value);radio.stop();initAudio()}
 else s[k]=el.value;applyWeather();quality();persist()});
 for(let k of ['volume','musicVolume','steering','damage','assists','pursuit'])$(k).oninput=e=>{s[k]=e.target.type==='checkbox'?e.target.checked:Number(e.target.value);radio.volume=s.musicVolume/100;if(radio.bus)radio.bus.gain.value=radio.volume;persist()};
 $('bindings').onclick=configureControls;$('photoMode').onclick=()=>{closePanel();photo=true;photoDist=8;photoZoom=8;toast('Photo mode · drag to orbit, wheel to zoom, P to capture')};
}
function configureControls(){
 showPanel('Controls',Object.keys(bindings).map(k=>`<div class="row"><b>${k}</b><button data-bind="${k}">${bindings[k].join(' / ')}</button></div>`).join('')+'<p class="hint">Select a control, then press a key.</p>','INPUT SETTINGS');
 $('content').querySelectorAll('[data-bind]').forEach(b=>b.onclick=()=>{controlAction=b.dataset.bind;b.textContent='Press a key…'});
}
function mapPanel(){
 showPanel('Regional map',`<canvas id="largeMap" width="570" height="360" style="width:100%;border:1px solid #42545f"></canvas><p class="hint">Select a destination to mark it on the route.</p><div class="cards">${['Neon District','Forest Pass','Desert Basin','Coastal Bend','West Suburbs'].map((n,i)=>`<button data-gps="${i}">${n}</button>`).join('')}</div>`,'COASTAL REGION');
 drawMap($('largeMap'),true);
}
let places=[{name:'Neon District',u:world.startU},{name:'Forest Pass',u:.27},{name:'Desert Basin',u:.52},{name:'Coastal Bend',u:.87},{name:'West Suburbs',u:.96}];
function mapXY(c,x,z){return [(x+240)/1250*c.width,(820-z)/1640*c.height]}
function drawMap(c,large=false){
 let ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#1c3035';ctx.fillRect(0,0,c.width,c.height);
 function point(x,z){return mapXY(c,x,z)}
 ctx.strokeStyle='#83969a';ctx.lineWidth=large?4:3;ctx.beginPath();samples.forEach((p,i)=>{let [x,y]=point(p.x,p.z);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.stroke();
 if(gps!==null){
 let from=nearest(position.x,position.z).u,to=places[gps].u,delta=to-from;if(delta>.5)delta-=1;if(delta<-.5)delta+=1;
 ctx.strokeStyle='#f6c56d';ctx.lineWidth=large?4:3;ctx.beginPath();
 for(let i=0;i<=60;i++){let u=(from+delta*i/60+1)%1,q=course.getPointAt(u),[x,y]=point(q.x,q.z);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
 let p=course.getPointAt(places[gps].u),[x,y]=point(p.x,p.z);ctx.fillStyle='#ffcf73';ctx.beginPath();ctx.arc(x,y,large?6:4,0,7);ctx.fill()}
 if(large)for(let p of places){let q=course.getPointAt(p.u),[x,y]=point(q.x,q.z);ctx.fillStyle='#7ce9d5';ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fill()}
 let [x,y]=point(position.x,position.z);ctx.save();ctx.translate(x,y);ctx.rotate(yaw);ctx.fillStyle='#8df9df';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.restore();
}
function quality(){
 let q=save.settings.quality;
 renderer.setPixelRatio(Math.min(devicePixelRatio,({Low:.75,Medium:1,High:1.5,Ultra:2})[q]));
 renderer.shadowMap.enabled=q!=='Low';sun.castShadow=q==='High'||q==='Ultra';
}
quality();
let radio=new Radio();
let audioCtx=null,engine=[],gain=null,noiseGain=null,siren=null,sirenGain=null;
function initAudio(){
 if(!audioCtx){try{
 audioCtx=new AudioContext();siren=audioCtx.createOscillator();siren.type='sine';sirenGain=audioCtx.createGain();sirenGain.gain.value=0;siren.connect(sirenGain);sirenGain.connect(audioCtx.destination);siren.start();gain=audioCtx.createGain();gain.gain.value=0;gain.connect(audioCtx.destination);
 for(let i=1;i<=4;i++){let o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=i%2?'sawtooth':'triangle';g.gain.value=.13/i;o.connect(g);g.connect(gain);o.start();engine.push(o)}
 let b=audioCtx.createBuffer(1,audioCtx.sampleRate*2,audioCtx.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
 let src=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter();src.buffer=b;src.loop=true;filter.type='lowpass';filter.frequency.value=700;noiseGain=audioCtx.createGain();noiseGain.gain.value=0;src.connect(filter);filter.connect(noiseGain);noiseGain.connect(audioCtx.destination);src.start();
 }catch{}}
 if(audioCtx?.state==='suspended')audioCtx.resume();
 if(audioCtx&&save.settings.radio&&!radio.timer){radio.volume=save.settings.musicVolume/100;radio.start(audioCtx,save.settings.radio)}
}
function updateAudio(){
 if(!audioCtx||!gain)return;let t=audioCtx.currentTime,vol=save.settings.volume/100;
 if(siren&&sirenGain){siren.frequency.setTargetAtTime(650+180*Math.sin(elapsed*7),t,.025);sirenGain.gain.setTargetAtTime(heat&&!paused?vol*.035:0,t,.1)}
 let base=(catalog[save.selected].shape===1?20:25)+velocity.length()*(catalog[save.selected].shape===2?1.5:1.8)+(down('accel')?8:0);
 engine.forEach((o,i)=>o.frequency.setTargetAtTime(base*(i+1),t,.08));
 gain.gain.setTargetAtTime(paused?0:vol*.32,t,.12);
 noiseGain.gain.setTargetAtTime(paused?0:vol*Math.min(.12,velocity.length()*.0018)+(down('hand')?.05:0),t,.15);
}
window.addEventListener('keydown',e=>{
 initAudio();
 if(controlAction){bindings[controlAction]=[e.code];try{localStorage.setItem('midnight-controls',JSON.stringify(bindings))}catch{}controlAction=null;configureControls();e.preventDefault();return}
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&!paused)e.preventDefault();
 if(e.repeat){keys.add(e.code);return}
 if(e.code==='Escape'){if(photo){photo=false;toast('Photo mode closed')}else if(paused)closePanel();else openMenu('Play');return}
 if(paused)return;
 keys.add(e.code);
 if(e.code==='KeyM'){save.settings.radio=(save.settings.radio+1)%4;radio.stop();initAudio();persist();toast(['Radio off','Electronic radio','Hip-hop radio','Rock radio'][save.settings.radio])}
 if(e.code==='KeyC')camMode=(camMode+1)%6;
 if(e.code==='KeyR'){if(race&&!race.done){endRace(true)}reset()}
 if(photo&&['Equal','Minus'].includes(e.code)){renderer.toneMappingExposure=Math.max(.4,Math.min(2.5,renderer.toneMappingExposure+(e.code==='Equal'?.1:-.1)));toast('Exposure '+renderer.toneMappingExposure.toFixed(1))}
 if(e.code==='KeyP'){
  if(photo){renderer.render(scene,camera);let a=document.createElement('a');a.download='midnight-motorsport.png';a.href=canvas.toDataURL('image/png');a.click()}
  else{photo=true;photoDist=8;photoZoom=8;toast('Photo mode · drag to orbit, wheel to zoom, P to capture')}
 }
 if(save.settings.transmission==='Manual'){if(e.code==='KeyE')manualGear=Math.min(7,manualGear+1);if(e.code==='KeyQ')manualGear=Math.max(1,manualGear-1)}
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
window.addEventListener('pointerdown',initAudio);
let dragging=false,lastX=0,lastY=0;
canvas.addEventListener('pointerdown',e=>{if(photo){dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)}});
canvas.addEventListener('pointermove',e=>{if(dragging){photoAngle+=(e.clientX-lastX)*.008;photoPitch=Math.max(.05,Math.min(1.3,photoPitch+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY}});
canvas.addEventListener('pointerup',()=>dragging=false);
canvas.addEventListener('wheel',e=>{if(photo){photoZoom=Math.max(3,Math.min(25,photoZoom+e.deltaY*.015));e.preventDefault()}},{passive:false});
function updatePad(){
 let p=navigator.getGamepads?.()[0];padState=p?{steer:Math.abs(p.axes[0])>.12?p.axes[0]:0}:null;
 if(!p||paused)return;
 let active=[['accel',p.buttons[7]?.value>.15],['brake',p.buttons[6]?.value>.15],['hand',p.buttons[0]?.pressed],['boost',p.buttons[1]?.pressed]];
 for(let [k,on] of active){let code='Pad'+k;bindings[k]=[...bindings[k].filter(v=>!v.startsWith('Pad')),code];on?keys.add(code):keys.delete(code)}
}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();previewCam.aspect=camera.aspect;previewCam.updateProjectionMatrix()}
window.addEventListener('resize',resize);resize();
function updateCamera(dt){
 let f=vec(Math.sin(yaw),0,Math.cos(yaw)),r=vec(Math.cos(yaw),0,-Math.sin(yaw)),v=velocity.length(),target=position.clone(),goal;
 if(photo){goal=position.clone().add(vec(Math.sin(photoAngle)*photoZoom,photoZoom*photoPitch,Math.cos(photoAngle)*photoZoom));target.y=position.y+1}
 else if(camMode===0){goal=position.clone().addScaledVector(f,-(7.2+v*.038));goal.y=position.y+3.1+v*.012;target.addScaledVector(f,3.5+v*.055);target.y=position.y+1}
 else if(camMode===1){goal=position.clone().addScaledVector(f,-4.8);goal.y=position.y+1.8;target.addScaledVector(f,4);target.y=position.y+.85}
 else if(camMode===2){goal=position.clone().addScaledVector(f,1.6);goal.y=position.y+1.1;target.addScaledVector(f,15);target.y=position.y+1.05}
 else if(camMode===3){goal=position.clone().addScaledVector(f,-.35).addScaledVector(r,-.32);goal.y=position.y+1.12;target.addScaledVector(f,15);target.y=position.y+1.05}
 else if(camMode===4){goal=position.clone().addScaledVector(r,5).addScaledVector(f,-3);goal.y=position.y+1.55;target.y=position.y+.8}
 else{goal=position.clone().addScaledVector(f,4.5);goal.y=position.y+1.7;target.addScaledVector(f,-5);target.y=position.y+.8}
 goal.y=Math.max(goal.y,groundHeight(goal.x,goal.z)+.7);
 camPos.lerp(goal,1-Math.exp(-dt*(photo?12:7)));look.lerp(target,1-Math.exp(-dt*9));camera.position.copy(camPos);camera.lookAt(look);
 let fov=62+(!photo&&camMode<2?Math.min(9,v*.12):0);
 if(!photo&&camMode<2){
  let steer=(down('left')?1:0)-(down('right')?1:0);
  let rollTarget=steer*Math.min(.035,v*.0008);
  camera.up.lerp(vec(rollTarget,1,0),Math.min(1,dt*4));
  if(down('brake'))camPos.y-=Math.min(.015,v*.0003);
 }else camera.up.lerp(vec(0,1,0),Math.min(1,dt*4));camera.fov+=(fov-camera.fov)*Math.min(1,dt*4);camera.updateProjectionMatrix();
 sky.position.copy(camera.position);
 sun.position.copy(position).add(vec(55,90,35));sun.target.position.copy(position);
 rain.position.copy(position);if(rain.visible){let a=rainGeo.attributes.position;for(let i=0;i<a.count;i++){let y=a.getY(i)-dt*20;a.setY(i,y<0?25:y)}a.needsUpdate=true}
}
function updateHUD(){
 let v=velocity.length()*2.23694;$('speed').textContent=String(Math.round(v)).padStart(3,'0');$('gear').textContent=save.settings.transmission==='Manual'?manualGear:gear;
 $('rpmfill').style.width=Math.min(100,rpm/7100*100)+'%';$('nitrofill').style.width=nitro*100+'%';
 let n=nearest(position.x,position.z);
 let region=position.x>510?'Desert Basin':position.z>160?'Forest Pass':position.x< -55?'Coastal Bend':position.z< -300&&position.x>60?'West Suburbs':'Neon District';
 $('region').textContent=region;
 let lights=$('startLights');lights.hidden=!(race&&race.countdown>0);
 if(!lights.hidden)Array.from(lights.children).forEach((el,i)=>el.classList.toggle('lit',i<Math.ceil(3-race.countdown)));
 let info=heat?'PURSUIT · HEAT '+heat+' · ESCAPE '+Math.ceil(10-escapeClock)+'s  ':'';if(race&&!race.done){info=race.countdown>0?'START IN '+Math.ceil(race.countdown):race.mode.toUpperCase()+' · '+race.clock.toFixed(1)+'s · '+(race.mode==='Drift'?Math.round(race.score)+' PTS':'LAP '+Math.min(race.laps,Math.floor(Math.max(0,race.progress))+1)+'/'+race.laps+' · P'+(1+ai.filter(a=>a.progress>race.progress).length)+'/'+(ai.length+1)+' · CP '+race.next+'/'+race.count)}
 if(gps!==null){let p=course.getPointAt(places[gps].u);let d=p.clone().sub(position);if(d.length()<15){let gpsReached=gps;gps=null;toast('Destination reached');if(!(save.discovered||[]).includes(gpsReached)){save.discovered=[...(save.discovered||[]),gpsReached];dailyEvent('discover');save.money+=2500;save.xp+=50;persist()}}else info+='  GPS · '+places[gps].name+' '+Math.round(d.length())+'m'}
 $('raceinfo').textContent=info;drawMap($('map'));
}
let last=performance.now(),hudClock=0,previewAngle=.6,lastWeatherTick=-1;
function frame(now){
 let realDt=Math.min(1,Math.max(.001,(now-last)/1000)),dt=Math.min(.5,realDt);last=now;elapsed+=realDt;updatePad();world.updateSignals(elapsed);
 let weatherTick=Math.floor(elapsed/75);if(save.settings.weather==='Dynamic'&&weatherTick!==lastWeatherTick){lastWeatherTick=weatherTick;applyWeather()}
 if(save.settings.time==='Cycle'){
  let t=(elapsed/240+.25)%1,day=Math.max(0,Math.sin(t*Math.PI*2));
  sun.intensity=.12+day*3;hemi.intensity=.45+day*1.55;
  let col=new T.Color(0x17263a).lerp(new T.Color(0xb8cdd7),day);scene.background.copy(col);scene.fog.color.copy(col);sky.material.uniforms.horizon.value.copy(col);
 }
 if(!paused&&!photo){
  let steps=Math.ceil(dt/.04);for(let i=0;i<steps;i++)drive(dt/steps);
  updateAI(dt);updateRace(realDt);updatePursuit(dt);updateDust(dt)
 }
 updateCamera(dt);updateAudio();hudClock+=dt;if(hudClock>.12){updateHUD();hudClock=0}
 if(['Garage','Dealerships'].includes(panelName)){
  previewAngle+=dt*.22;previewCar.rotation.y=previewAngle;previewCam.position.set(5,2.6,5);previewCam.lookAt(0,.8,0);previewCam.projectionMatrix.elements[8]=innerWidth>750?.42:0;renderer.render(previewScene,previewCam);
 }else renderer.render(scene,camera);
 requestAnimationFrame(frame);
}
$('loading').style.display='none';requestAnimationFrame(frame);
toast('Drive freely · open Play for events');
