// Isolated camera review of the same GLBs, clocks and populations used by the 2027 exhibition.
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {loadCity2027} from '../src/odaiba2027.ts';
import {createMovers2027, personPoses2027, walks2027} from '../src/movers2027.ts';
const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
document.body.append(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(40,1,.1,4500);
const controls = new OrbitControls(camera,renderer.domElement);
function resize(){
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
window.onresize=resize; resize();
scene.background=new T.Color(0xb9def4);
scene.fog=new T.FogExp2(0xcde3ed,.00124);
const sun=new T.DirectionalLight(0xffefd7,2.22);
sun.position.set(-6,9,4);
scene.add(sun,new T.HemisphereLight(0xe7f4ff,0xffe6d4,1.72));
const water=new T.Mesh(new T.PlaneGeometry(6000,6000),new T.MeshBasicMaterial({color:0x519db5}));
water.rotation.x=-Math.PI/2;water.position.y=-.15;scene.add(water);
const city=await loadCity2027();
if(!city) throw Error('2027 city failed to load');
const movers=createMovers2027(camera.position);
scene.add(...city.roots,...movers.roots);
city.night(0);movers.night(0);
const walks=walks2027();
let time=8, playing=!location.search.includes('still'), last=performance.now();
function render(t=time){
  time=t;movers.update(time);controls.update();renderer.render(scene,camera);
}
function view(eye,aim,t=8){
  camera.position.fromArray(eye);controls.target.fromArray(aim);render(t);
}
function follow(i,t=8,a=.65,d=6,h=2){
  const p=personPoses2027(t,walks)[i];
  view([p.x+d*Math.sin(p.yaw+a),p.y+h,p.z+d*Math.cos(p.yaw+a)],[p.x,p.y+.85,p.z],t);
}
const shots=[['全景',()=>view([-230,234,-430],[15,32,10])],['商場',()=>follow(149,8,.45,8,2.4)],['海濱',()=>follow(146,8,-.37,6,1.7)],['親子',()=>follow(139,8,.12,6,1.7)],['跑步',()=>follow(147,8,-.32,7,1.9)]];
const nav=document.querySelector('nav');
nav.querySelector('b').textContent='台場 2027';
for(const [label,fn] of shots){
  const button=document.createElement('button');button.textContent=label;
  button.onclick=()=>{fn();last=performance.now();};nav.append(button);
}
const play=document.createElement('button');
function caption(){play.textContent=playing?'暫停':'繼續';}
play.onclick=()=>{playing=!playing;caption();};caption();nav.append(play);
if(location.search.includes('still'))nav.style.display='none';
shots[0][1]();
function frame(now){
  if(playing)render(time+Math.min(.1,(now-last)/1000));
  last=now;requestAnimationFrame(frame);
}
controls.addEventListener('change',()=>{if(!playing)renderer.render(scene,camera);});
requestAnimationFrame(frame);
window.cityReview={view,follow,render,scene,camera,poses:t=>personPoses2027(t,walks)};
