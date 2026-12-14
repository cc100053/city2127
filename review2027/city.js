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
const friends = personPoses2027(0,walks).findIndex(p=>p.activity==='friends');
let trackFriends=false;
controls.addEventListener('start',()=>{trackFriends=false;});
const shots=[
  ['台場站',()=>view([-224.8,9,69],[-220,8.1,68],1)],
  ['商場',()=>view([-157,11.4,-27],[-146,10,-34],4)],
  ['櫥窗',()=>view([-161,12,-37],[-151,10,-41],5)],
  ['天橋',()=>view([-230,11,25],[-219,7.6,14],3)],
  ['過路處',()=>view([434,8,-29],[426,1,-38],2)],
  ['影相',()=>view([-212.2,9.54,-111.2],[-213.9,8.54,-108.42],4.1)],
  ['同行',()=>follow(friends,8,-.22,5,1.9)],
  ['休息',()=>view([-209,9.3,-108.2],[-211.42,8.28,-105.5],4.1)],
  ['全景',()=>view([-230,234,-430],[15,32,10])],['海濱',()=>follow(146,8,-.37,6,1.7)],['親子',()=>follow(139,8,.12,6,1.7)],['跑步',()=>follow(147,8,-.32,7,1.9)]];
const nav=document.querySelector('nav');
nav.querySelector('b').textContent='台場 2027';
for(const [label,fn] of shots){
  const button=document.createElement('button');button.textContent=label;
  button.onclick=()=>{
    trackFriends=label==='同行';
    nav.querySelector('.active')?.classList.remove('active');
    button.classList.add('active');
    fn();last=performance.now();
  };nav.append(button);
}
const play=document.createElement('button');
function caption(){play.textContent=playing?'暫停':'繼續';}
play.onclick=()=>{playing=!playing;caption();};caption();nav.append(play);
if(location.search.includes('still'))nav.style.display='none';
nav.querySelector('button').click();
function frame(now){
  if(playing){
    const t=time+Math.min(.1,(now-last)/1000);
    if(trackFriends)follow(friends,t,-.22,5,1.9);
    else render(t);
  }
  last=now;requestAnimationFrame(frame);
}
controls.addEventListener('change',()=>{if(!playing)renderer.render(scene,camera);});
requestAnimationFrame(frame);
window.cityReview={view,follow,render,scene,camera,poses:t=>personPoses2027(t,walks)};
