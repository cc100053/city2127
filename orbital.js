import {orbitalMotion} from './src/orbitalRing.ts'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
document.body.append(renderer.domElement)
renderer.setSize(innerWidth,innerHeight)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(), camera=new T.PerspectiveCamera(32.9,innerWidth/innerHeight,.5,1700)
const controls=new OrbitControls(camera,renderer.domElement)
const sky=new T.HemisphereLight(0xe5f4ff,0xffeddc,1.9),sun=new T.DirectionalLight(0xfff1d9,2.4)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.075
scene.add(sun,sky,sun.target)
const loader=new GLTFLoader()
const params=new URLSearchParams(location.search)
const clean=params.has('clean')
document.body.classList.toggle('clean',clean)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const statusText=document.querySelector('#status')
async function load(name){
 const embedded=window.assets?.[name]
 if(embedded) return loader.parseAsync(Uint8Array.from(atob(embedded),c=>c.charCodeAt(0)).buffer,'')
 return loader.loadAsync('/asset/models/ring-gate-2127/'+name+'.glb')
}
const assets=['orbital-r8','ring-gate-2127']
for(const {scene:model} of await Promise.all(assets.map(load)).catch(error=>{
 statusText.textContent='モデルを読み込めませんでした'
 throw error
})){

 model.getObjectByName('Ring_LandingRail')?.removeFromParent()
 model.traverse(m=>{if(m.isMesh){m.castShadow=!m.material.transparent;m.receiveShadow=true;if(m.material.transparent)m.material.depthWrite=false}})
 scene.add(model)
}
statusText.remove()
const animate=orbitalMotion(scene)
const poses={
 front:[-221,155,416,-6,98,0],rear:[-233,164,-410,-6,98,0],
 homes:[-104,144,75,-72,140,19],garden:[-117,97,90,-94,88,15],
 side:[-226,110,26,-94,91,0],below:[-144,40,116,-79,100,0],
 cafe:[-98,89.2,39,-92,88.6,18],balcony:[-79,155,46,-66,153,19],
 entry:[-12,28,92,2,17,17],crown:[-32,190,107,0,172,0],
}
const names={front:'正面',rear:'背面',garden:'空中庭園',cafe:'カフェ',homes:'住居',balcony:'テラス',crown:'回廊',entry:'入口',below:'接続部',side:'側面'}
let current='front',dark=false,playing=false,time=20
const button=id=>document.getElementById(id)
function render(){
 animate(+dark,time,reduced.matches)
 renderer.render(scene,camera)
}
function lighting(night){
 dark=night
 document.body.classList.toggle('night',dark)
 button('day').setAttribute('aria-pressed',String(!dark))
 button('night').setAttribute('aria-pressed',String(dark))
 sky.intensity=dark?.58:1.63
 sky.color.setHex(dark?0x86baff:0xe5f4ff)
 sky.groundColor.setHex(dark?0x759ac8:0xffeddc)
 sun.color.setHex(dark?0xb3daff:0xfff1d9)
 sun.intensity=dark?.85:2.22
 render()
}
function pose(v,night=dark){
 current=v
 const [x,y,z,a,b,c]=poses[v]
 camera.position.set(x,y,z)
 controls.target.set(a,b,c)
 controls.update()
 const d=['front','rear'].includes(v)?148:45
 sun.target.position.copy(controls.target)
 sun.position.set(a-135,b+210,c+155*Math.sign(z))
 Object.assign(sun.shadow.camera,{left:-d,right:d,bottom:-d,top:d,far:600})
 sun.shadow.camera.updateProjectionMatrix()
 for(const item of document.querySelectorAll('nav button')) item.setAttribute('aria-pressed',String(item.id===current))
 lighting(night)
 return {...renderer.info.render}
}
for(const [id,title] of Object.entries(names)){
 const item=document.createElement('button')
 item.id=id
 item.textContent=title
 item.onclick=()=>pose(id)
 document.querySelector('nav').append(item)
}
button('day').onclick=()=>lighting(false)
button('night').onclick=()=>lighting(true)
function play(active){
 playing=active&&!reduced.matches
 button('motion').disabled=reduced.matches
 button('motion').textContent=playing?'一時停止':'再生'
 let previous=performance.now()
 renderer.setAnimationLoop(playing?now=>{
  time+=(now-previous)/1000
  previous=now
  render()
 }:null)
 render()
}
button('motion').onclick=()=>play(!playing)
reduced.addEventListener('change',()=>play(false))
window.addEventListener('resize',()=>{
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix()
 render()
})
controls.addEventListener('change',render)
window.pose=pose
pose(Object.hasOwn(poses,params.get('view'))?params.get('view'):'front',params.has('night'))
play(false)
