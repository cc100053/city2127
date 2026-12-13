import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Tide, 22F. All projections use the GLB's window-local metres.
function paint(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function project(mesh, fn) {
  const g = mesh.geometry, p = g.attributes.position, uv = [];
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    uv.push(...fn(v.x, v.y + 2.4, v.z));
  }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
}

// The same skyline appears at two scales, as woven light and as a miniature on the displays.
function skyline(c, w, h, sunset) {
  let seed = 223;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const grad = c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'#07132d');
  grad.addColorStop(.46,sunset ? '#964f76' : '#14698b');
  grad.addColorStop(.61,sunset ? '#ffc17b' : '#94fff1');
  grad.addColorStop(1,'#07152c');
  c.fillStyle = grad; c.fillRect(0,0,w,h);
  c.fillStyle = '#fff3cd';
  for (let i=0;i<440;i++) c.fillRect(rand()*w,rand()*h*.5,rand()*2,1.4);
  const x = w*.71;
  for (const r of [.29,.26,.18]) {
    c.beginPath(); c.arc(x,h*.44,r*h,0,Math.PI*2);
    c.strokeStyle='#ffe2a5'; c.stroke();
    if (r===.18) c.fill();
  }
  for (let j=0;j<3;j++) {
    for (let a=0;a<w;) {
      const b=5+rand()*w*.024, y=h*(.58-rand()**3*.33+j*.063);
      c.fillStyle=['#405581','#163758','#071934'][j];
      c.fillRect(a,y,b,h-y);
      c.fillStyle=rand()>.5?'#ffcd8e':'#7ee5ff';
      for(let k=y+3;k<h*.72;k+=6) if(rand()<.45) c.fillRect(a+1,k,b*.6,1);
      a+=b+rand()*3;
    }
  }
  for (let j=0;j<48;j++) {
    c.beginPath();
    for(let i=0;i<=w;i+=3) {
      const a=i/w*Math.PI*2;
      c.lineTo(i,h*(.74+j*.005+.095*Math.sin(2*a+j*.048)+.025*Math.cos(5*a-j*.06)));
    }
    c.strokeStyle=j%9===0?'#ffcf8a':'#55dae799'; c.stroke();
  }
}

function paving(xs, rows) {
  return paint(2048,720,(c,w,h)=>{
    c.scale(w/49.15,h/17.298); c.translate(33.6,0);
    c.fillStyle='#29425b'; c.fillRect(-34,0,50,18);
    for(let x=-34;x<16;x++) for(let z=0;z<18;z++) {
      c.fillStyle='rgba(150,189,216,'+(.03+.03*Math.cos(72*x+97*z))+')';
      c.fillRect(x,z,.986,.986);
    }
    function pool(x,z,rx,rz,color) {
      c.save(); c.translate(x,z); c.scale(rx,rz);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color); g.addColorStop(.45,color); g.addColorStop(1,'transparent');
      c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
    }
    for(const [z,f,ids] of [[.62,1,xs],...rows]) ids.forEach((id,i)=>{
      if(!id) return;
      const x=xs[i];
      pool(x,z+.32*f,1.6,1,'#249aba80');
      pool(x,z-.3*f,1.7,.7,'#020919e8');
      pool(x,z,1.26,.54,'#00071cf8');
      c.strokeStyle='#86dfeb88'; c.lineWidth=.022;
      c.beginPath(); c.roundRect(x-1.18,z-.57,2.36,1.14,.31); c.stroke();
    });
    for(const x of [-33,-23.35,-20.15,-10.6,-7.4,2.2,5.4,14.95])
      pool(x,4.28,1.35,1.38,'#00091a');
    for(const z of [7.1,9.97,12.74,15.68]) {
      c.fillStyle='#bb975e'; c.fillRect(-34,z,50,.025);
      for(let x=-34;x<16;x+=.25) c.fillRect(x,z,.026,.09);
    }
  });
}

export function dressForum(room,xs,rows) {
  room.updateMatrixWorld(true);
  const floor=paving(xs,rows);
  const mural=paint(2048,512,skyline);
  mural.wrapS=T.RepeatWrapping;
  const screen=paint(1024,512,(c,w,h)=>{
    for(let j=0;j<2;j++){
      c.save(); c.translate(0,j*h/2); c.beginPath(); c.rect(0,0,w,h/2); c.clip();
      skyline(c,w,h/2,j); c.restore();
    }
  });
  const palette={
    venue_panel:['#9cb7c2',.34,.48],venue_frost:['#183753',.32,.34],
    venue_metal:['#c7a678',.32,.74],venue_white:['#7295aa',.48,.25],
    venue_wallpanel:['#214364',.46,.23],venue_ceiling:['#365675',.48,.4],
    hal_hazard:['#715439',.42,.45],hal_panel:['#31536b',.37,.57],
    hal_body:['#142436',.38,.5],hal_top:['#223949',.26,.48],
  };
  room.traverse(o=>{
    if(!o.isMesh) return;
    const m=o.material, n=o.name;
    if(palette[n]){
      const [color,roughness,metalness]=palette[n];
      m.color.set(color); Object.assign(m,{roughness,metalness});
    }
    if(n==='venue_stripe') o.visible=false;
    if(n==='venue_carpet'){
      project(o,(x,y,z)=>[(x+33.6)/49.15,1-z/17.298]);
      m.map=floor; m.roughness=.54; m.metalness=.16;
    }
    if(n==='venue_marble'||n==='venue_perf'){
      project(o,(x,y)=>[(10-x)/24,y/11.9]);
      m.map=m.emissiveMap=mural; m.emissive.setScalar(.32); m.color.setScalar(.24);
    }
    if(n==='venue_dark'){
      project(o,(x,y,z)=>{
        const dx=x-xs.reduce((a,b)=>Math.abs(x-a)<Math.abs(x-b)?a:b);
        const row=rows.find(([a,f])=>Math.abs(a-f*.28-z)<.08);
        if (!row || Math.abs(dx)>.73 || y<.97 || y>1.71) return [.01,.485];
        const f=row[1];
        return [.5+f*dx/1.44,.5*((y-.98)/.72+(x-dx>0?1:0))];
      });
      m.emissiveMap=screen; m.emissive.setScalar(.92);
    }
    if(n==='venue_under'||n==='hal_orange') m.emissive.set('#ffae52');
    if(n==='hal_blue') m.emissive.set('#49cadf');
  });
  crown(room);
}

// Two offset sweeps around HAL223. Thin brass ribs carry the light round the aisle.
function crown(room) {
  // Backlit fan masks the neighbouring arch behind the caption without moving its booth.
  const fan = paint(1024,1024,(c,w,h)=>{
    c.fillStyle='#092438'; c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);
    for(let i=0;i<144;i++){
      c.rotate(Math.PI/72);
      c.fillStyle=i%6?'#3c6372':'#d09d69';
      c.fillRect(-1,340,2,i%6?135:160);
    }
    for(const r of [313,331,475,487]){
      c.beginPath(); c.arc(0,0,r,0,Math.PI*2);
      c.strokeStyle='#ffc889'; c.lineWidth=2; c.stroke();
    }
    c.fillStyle='#ffdea7'; c.font='600 58px sans-serif'; c.textAlign='center';
    c.fillText('2 1 2 7',0,-350);
  });
  const face=new T.Mesh(new T.CircleGeometry(1.078,48,0,Math.PI),
    new T.MeshBasicMaterial({map:fan}));
  face.rotation.y=Math.PI; face.position.set(.6,-.81,11.24); room.add(face);
  const ribs=[],lights=[];
  function sweep(list,points,radius) {
    // Flat strip instead of a tubular mesh for the distant suspended sculpture.
    const pos=[], indices=[];
    for(const [i,p] of points.entries()){
      const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const normal=new T.Vector3(-tangent.y,tangent.x,0);
      for(const side of [-1,1]) pos.push(...p.clone().addScaledVector(normal,side*radius).toArray());
      const k=i*2;
      if(i) indices.push(k-2,k,k+1,k-2,k+1,k-1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(indices); g.computeVertexNormals(); list.push(g);
  }
  for(let i=0;i<9;i++){
    const pts=[];
    for(let j=0;j<=48;j++){
      const a=Math.PI*j/48, r=1.07+i*.033;
      pts.push(new T.Vector3(.6+r*Math.cos(a),-.81+r*Math.sin(a),11.16-i*.062));
    }
    for(const [j,sign] of [[0,1],[48,-1]]){
      const p=pts[j];
      const foot=new T.Vector3(.6+sign*(1.06+i*.037),-2.39,p.z);
      if(j) pts.push(foot); else pts.unshift(foot);
    }
    sweep(i%4===0?lights:ribs,pts,i%4===0?.011:.021);
  }
  for(let i=0;i<18;i++){
    const pts=[];
    for(let j=0;j<=64;j++){
      const x=-33+j*.75;
      pts.push(new T.Vector3(x,2.1+i*.14+1.05*Math.cos(.52*x-.08*i)+.33*Math.sin(x+.2*i),13.8+.12*i));
    }
    sweep(i%5===0?lights:ribs,pts,i%5===0?.016:.034);
  }
  for(const [parts,mat] of [
    [ribs,new T.MeshStandardMaterial({side:T.DoubleSide,color:'#cf9863',metalness:.68,roughness:.29})],
    [lights,new T.MeshBasicMaterial({side:T.DoubleSide,color:new T.Color(3.6,1.86,.68)})]
  ]){
    const mesh=new T.Mesh(mergeGeometries(parts),mat);
    mesh.name='22F Tide / '+mat.type;
    room.add(mesh);
  }
}
