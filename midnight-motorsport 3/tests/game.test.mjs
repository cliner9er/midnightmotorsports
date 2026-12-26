import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../catalog.js';
import {tireGrip,braking,acceleration,cornerSpeed,speedStep,driverTarget} from '../driving.js';
import {course,groundHeight,surfaceAt,riverZ} from '../world.js';
import {makeBronco} from '../bronco.js';
import * as T from '../vendor/three.module.js';

test('requested prices and stable vehicle IDs',()=>{
 let prices={7:25000,13:18000,15:22000,18:28000,11:30000,10:45000,4:55000,6:50000,17:35000,2:90000,9:100000,8:115000};
 for(let [i,p] of Object.entries(prices))assert.equal(catalog[i].price,p);
 assert.deepEqual(catalog.slice(20).map(c=>c.price),[20000,23000,27000,30000,40000]);
 assert.deepEqual(catalog.slice(20).map(c=>c.trimLevel),[0,1,2,3,4]);
});
test('surface grip, braking and acceleration vary by vehicle and conditions',()=>{
 let sport=catalog[7],bronco=catalog[24];
 assert.ok(tireGrip(sport,'road')>tireGrip(sport,'mud'));
 assert.ok(tireGrip(bronco,'gravel')>tireGrip(sport,'gravel'));
 assert.ok(braking(sport,'road')>braking(sport,'road',true));
 assert.ok(acceleration(catalog[8],25,'road')>acceleration(catalog[20],25,'road'));
 assert.ok(speedStep(sport,25,0,1,1,'road',false)<25);
 assert.ok(cornerSpeed(bronco,.03,'gravel')>cornerSpeed(sport,.03,'mud'));
});
test('drivers plan braking before bends and conserve finite boost',()=>{
 let c=catalog[7],curves=[{curvature:0,distance:0,surface:'road'},{curvature:.08,distance:25,surface:'road'}];
 let a=driverTarget(c,curves,'road',false,'Normal',true,{speed:35,mistake:false});
 let b=driverTarget(c,curves,'road',false,'Normal',false,{speed:35,mistake:false});
 assert.ok(a.target<35);assert.equal(b.boost,false);
 assert.ok(cornerSpeed(c,.08,'road',false,.64)<cornerSpeed(c,.08,'road',false,1));
});
test('road follows terrain grade and regions have distinct surfaces',()=>{
 for(let u of [0,.2,.4,.55,.62,.8]){
  let p=course.getPointAt(u);assert.ok(Math.abs(groundHeight(p.x,p.z)-p.y)<.5);
  assert.equal(surfaceAt(p.x,p.z),'road');
 }
 assert.ok(course.getPointAt(.5).y>15);
 assert.equal(surfaceAt(390,riverZ(390)),'mud');
 assert.equal(surfaceAt(950,0),'sand');
});
test('Bronco trims build finite geometry and removable panels',()=>{
 globalThis.document={createElement(){return {getContext(){return {clearRect(){},fillText(){}}}}}};
 for(let spec of catalog.slice(20)){
  let car=makeBronco(spec,{roofOff:true,doorsOff:true,simple:true});
  assert.equal(car.userData.wheels.length,4);assert.equal(car.userData.steerPivots.length,2);
  assert.equal(car.userData.roof.visible,false);assert.equal(car.userData.doors.visible,false);
  car.updateMatrixWorld(true);let bounds=new T.Box3().setFromObject(car);
  assert.ok(Number.isFinite(bounds.min.x)&&Number.isFinite(bounds.max.y));
  assert.ok(bounds.max.z-bounds.min.z>4.5);
 }
 assert.ok(makeBronco(catalog[24],{simple:true}).userData.width>makeBronco(catalog[20],{simple:true}).userData.width);
});
