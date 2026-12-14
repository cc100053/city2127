import * as T from 'three';
import {resident,outfits} from './cast.js';
import {bay} from './bay.js';
const main=document.querySelector('main'), labels=document.querySelector('section');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
main.prepend(renderer.domElement);
function light(scene,size){
  const key=new T.DirectionalLight(0xffefd9,2.08);
  key.position.set(-3,6,4);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.1,far:26});
  key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.008;key.shadow.bias=-.0002;
  scene.add(key,new T.HemisphereLight(0xf3f8ff,0xffe2cb,1.82));
}
const studio=new T.Scene(), street=new T.Scene();
light(studio,2);light(street,9);
bay(street);street.background=new T.Color(0xcde6f1);street.fog=new T.FogExp2(0xf1ebdf,.017);
const ground=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShadowMaterial({opacity:.18}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true; studio.add(ground);
street.add(ground.clone());street.children.at(-1).position.y=.004;
const cam=new T.OrthographicCamera(), wide=new T.PerspectiveCamera(29,1,.05,160);
export const cast=outfits.slice(0,6).map(([name],i)=>{
  labels.insertAdjacentHTML('beforeend','<article><small>0'+(i+1)+'</small>'+name+'</article>');
  const group=new T.Group(), person=resident(i);
  group.add(person.root);
  if(i===4){
    const child=resident(6);group.add(child.root);
    person.root.position.x=-.321;child.root.position.x=.435;
    person.pose(0);child.pose(0);
  }else person.pose([-.68,.77,-.54,-.74,0,-.91][i]);
  return group;
});
let mode=0,angle=0;
const turns=[.46,-.62,.39,-.46,.12,.69];
function render(){
  const w=main.clientWidth,h=main.clientHeight;
  renderer.setSize(w,h);renderer.setScissorTest(false);
  renderer.setClearColor(0xf8f6ef);renderer.clear();
  labels.style.display=mode===3?'none':'grid';
  if(mode===3){
    cast.forEach((g,i)=>{
      street.add(g);
      g.position.set([5.25,3.5,1.23,-.67,-3.22,-5.25][i],.005,[-1.75,-1.6,.88,-.39,.13,-2.85][i]);
      g.rotation.y=Math.PI+[1.21,-1.05,-.34,-.75,.58,1.27][i]+angle;
    });
    wide.aspect=w/h;wide.updateProjectionMatrix();wide.position.set(1.1,2.65,-Math.max(12,29/wide.aspect));wide.lookAt(0,.78,0);
    renderer.render(street,wide);return;
  }
  const cw=w/3,ch=h/2,half=Math.max(1.09,.98*ch/cw);
  Object.assign(cam,{top:half,bottom:-half,left:-half*cw/ch,right:half*cw/ch});
  cam.position.set(0,1.77,6);cam.lookAt(0,.73,0);cam.updateProjectionMatrix();
  renderer.setScissorTest(true);
  cast.forEach((g,i)=>{
    studio.add(g);g.position.set(0,0,0);
    g.rotation.y=(mode===0?turns[i]:mode===1?1.34:Math.PI+turns[i]*.76)+angle;
    const rect=[i%3*cw+4,(1-Math.floor(i/3))*ch+4,cw-8,ch-8];
    renderer.setViewport(...rect);renderer.setScissor(...rect);
    renderer.setClearColor([0xe1e9ed,0xe1ece6,0xf4e7ce,0xf3e1dc,0xe2e9f0,0xe2eeeb][i]);
    renderer.render(studio,cam);studio.remove(g);
  });
  renderer.setViewport(0,0,w,h);
}
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
  document.querySelector('.active').classList.remove('active');b.classList.add('active');mode=i;angle=0;render();
});
main.onpointerdown=e=>main.setPointerCapture(e.pointerId);
main.onpointermove=e=>{if(main.hasPointerCapture(e.pointerId)){angle+=e.movementX*.012;render();}};
window.onresize=render;render();
