// 2027 wardrobe study. Same 海風 face, 32 cm thigh, 38.8 cm shin and 12 rigid joints as Studio.
import * as T from 'three';
import { dressResident } from '../src/guestResident.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ink=0x233145, milk=0xfff5df, skin=0xffbc92, rust=0xc45134, leather=0x704339;
export const outfits=[
  ['上班族',0x2e4461,0x23344d,'short','#272031'],
  ['年輕人',0x377e75,0x425674,'messy','#64392c'],
  ['遊客',0xf3af38,0xb9a27d,'short','#3f2732'],
  ['購物人士',0xffe5c0,0xa84750,'long','#522938'],
  ['親子家庭',0x517fb0,0xe0c69c,'tied','#3f2937'],
  ['運動人士',0xf46641,0x242f49,'tied','#2c2235'],
  ['小朋友',0xffcd47,0x355979,'covered','#502637'],
];
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
function group(parent,x=0,y=0,z=0){
  const g=new T.Group(); parent.add(g); g.position.set(x,y,z); return g;
}
// Batch rigid pieces by joint, including flat-colour panels, straps and handles.
function tailor(){
  const pieces=new Map();
  function add(parent,c,g){
    if(g.index) g=g.toNonIndexed();
    g.deleteAttribute('uv'); g.computeVertexNormals();
    const color=new T.Color(c), values=new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    for(let i=0;i<values.count;i++)values.setXYZ(i,color.r,color.g,color.b);
    g.setAttribute('color',values);
    if(!pieces.has(parent))pieces.set(parent,[]);
    pieces.get(parent).push(g);
  }
  function loft(parent,c,...rows){
    const rings=rows.map(([y,w,d,z=0,x=0])=>Array.from({length:8},(_,i)=>{
      const a=(i+.5)*Math.PI/4;
      return [x+w*Math.sin(a),y,z+d*Math.cos(a)];
    }));
    const p=[];
    for(let j=1;j<rings.length;j++){
      const a=rings[j-1],b=rings[j];
      for(let i=0;i<8;i++){
        const k=(i+1)%8;
        p.push(...a[i],...a[k],...b[i],...b[i],...a[k],...b[k]);
        if(i&&k&&j===1)p.push(...a[0],...a[k],...a[i]);
        if(i&&k&&j===rings.length-1)p.push(...b[0],...b[i],...b[k]);
      }
    }
    add(parent,c,new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3)));
  }
  function box(p,c,x,y,z,w,h,d,angle=0){
    add(p,c,new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z));
  }
  function finish(){
    for(const [p,parts] of pieces){
      const m=new T.Mesh(mergeGeometries(parts),fabric);
      m.castShadow=true; m.receiveShadow=true; p.add(m);
    }
  }
  return {loft,box,add,finish};
}
export function resident(id){
  const [,coat,pant,hair,tone]=outfits[id];
  const [office,youth,tour,shop,parent,run,kid]=outfits.map((_,i)=>i===id);
  const {loft,box,add,finish}=tailor();
  const root=new T.Group(), hip=group(root,0,.787), head=group(hip,0,.403);
  // Reuse only the Studio head. Preview outfits never inherit the guest's gold flight badge.
  const spare=new T.Group();
  dressResident(spare,name=>name==='Head'?head:spare).setLook({
    top:'#ffffff',tone:'dark',cap:'#e44f32',glasses:office,mask:false,hair
  },tone);
  head.children[0].name='portrait';
  if(run)head.rotation.x=-.07;
  if(kid){root.scale.setScalar(.64);head.scale.setScalar(1.17);}
  if(tour){
    loft(head,0xf5d79d,[.245,.344,.346],[.276,.313,.312],[.296,.268,.266],[.419,.218,.211],[.438,.158,.153]);
    loft(head,leather,[.295,.272,.271],[.338,.255,.253]);
  }
  if(run){
    loft(head,ink,[.22,.24,.234],[.26,.239,.232]);
    loft(head,ink,[.219,.19,.118,.186],[.239,.191,.119,.186]);
    loft(head,0x2c2235,[.082,.052,.056,-.275,.134],[.29,.084,.089,-.25,.13],[.34,.051,.064,-.224,.13]);
  }
  const w=youth?.267:.244;
  loft(hip,coat,[shop?.04:run?-.015:-.085,shop?.186:run?.202:w,.149],[.105,w-.042,.144],[.292,w-.002,.158],[.367,.193,.121],[.4,.105,.088]);
  if(office){
    loft(hip,milk,[.122,.008,.012,.145],[.341,.09,.019,.14],[.38,.084,.032,.112]);
    loft(hip,0xb34340,[.156,.008,.011,.157],[.19,.027,.011,.157],[.31,.015,.012,.159],[.344,.03,.012,.158]);
    for(const s of [-1,1])box(hip,0x405a79,.073*s,.236,.151,.047,.225,.017,-s*.39);
    for(const y of [.015,.086])box(hip,0x92a5b9,0,y,.149,.016,.016,.01);
    box(hip,milk,.139,.243,.126,.062,.017,.02);
  }
  if(youth||kid){
    const bag=kid?rust:ink;
    box(hip,bag,0,.137,-.194,.369,.436,.182);
    box(hip,bag,0,.062,-.296,.305,.185,.072);
    box(hip,0xd59858,0,.246,-.289,.083,.077,.02,Math.PI/4);
    for(const s of [-1,1]){
      box(hip,bag,s*.158,.225,.114,.052,.313,.057,s*.05);
      box(hip,bag,s*.149,.367,-.012,.056,.041,.269);
      box(hip,0xe0ab63,s*.166,.17,.15,.044,.024,.01);
    }
    box(hip,milk,0,.21,.149,.141,.035,.012);
    if(youth)loft(hip,milk,[-.119,.276,.167],[-.08,.275,.166]);
  }
  const camera=tour?group(hip):null;
  const straps=[];
  if(camera){
    for(const s of [-1,1]){
      const strap=group(hip,s*.06,.368,.139);
      box(strap,leather,s*.027,-.108,.012,.024,.238,.021,s*.23);
      straps.push(strap);
    }
    box(camera,ink,0,.115,.193,.244,.153,.084);
    box(camera,0xd5d8ce,0,.172,.194,.249,.04,.088);
    box(camera,ink,-.066,.205,.19,.056,.024,.048);
    for(const [r,z,c] of [[.075,.241,ink],[.06,.27,0x83949a],[.048,.278,0x183047],[.025,.282,0x416886]])
      add(camera,c,new T.CylinderGeometry(r,r,.025,12).rotateX(Math.PI/2).translate(.02,.109,z));
  }
  if(shop){
    loft(hip,pant,[-.53,.315,.269],[-.443,.312,.255],[-.057,.226,.17],[.072,.212,.157]);
    loft(hip,leather,[.028,.222,.166],[.066,.217,.164]);
    box(hip,0xe2ab52,0,.046,.158,.059,.038,.012);
    for(const y of [.126,.195,.264])box(hip,leather,0,y,.15,.018,.018,.01);
  }
  if(parent){
    box(hip,0xf6ebd7,0,.203,.147,.125,.311,.019);
    for(const s of [-1,1])box(hip,0x385882,.084*s,.185,.152,.03,.342,.017,-s*.13);
    box(hip,leather,0,.176,.169,.036,.54,.02,-.78);
    box(hip,0xc5763f,-.196,-.025,.139,.22,.173,.115);
    box(hip,leather,-.196,.016,.197,.22,.068,.018);
    box(hip,0xf4c876,-.196,-.01,.21,.031,.033,.014);
  }
  if(run){
    box(hip,milk,0,.21,.147,.17,.046,.012,.18);
    loft(hip,ink,[-.096,.247,.167],[.008,.225,.16]);
  }
  let phone;
  const legs=[],arms=[];
  for(const s of [-1,1]){
    const thigh=group(hip,s*.106),shin=group(thigh,0,-.32),shoe=group(shin,0,-.388);
    legs.push({s,thigh,shin,shoe});
    const wide=youth?1.18:1;
    loft(thigh,pant,[-.35,.09*wide,.092],[-.09,.106*wide,.105],[0,.091,.097]);
    loft(shin,run||shop||kid?skin:pant,[-.38,.067*wide,.069],[-.15,.09*wide,.092],[.032,.084*wide,.084]);
    if(run||kid){
      loft(shin,milk,[-.366,.079,.078],[-.225,.084,.085]);
      loft(shin,coat,[-.268,.084,.085],[-.243,.085,.086]);
    }
    loft(shoe,office?leather:run?0x129a99:milk,[-.061,.089,.163,.061],[-.02,.087,.157,.064],[.052,.073,.087]);
    loft(shoe,office?ink:run?milk:pant,[-.079,.091,.168,.061],[-.052,.091,.168,.061]);
    const arm=group(hip,s*(youth?.253:.226),.315);
    const elbow=group(arm,0,-.222),hand=group(elbow,0,-.242);
    arms.push({s,arm,elbow,hand});
    if(office&&s===1){
      phone=group(hand,0,.056,.024);
      box(phone,ink,0,0,0,.103,.181,.025);
      box(phone,0x87deed,0,.004,-.014,.086,.148,.003);
    }
    loft(arm,coat,[-.24,youth?.107:.074,.08],[-.04,.092,.096],[.032,.083,.08],[.06,.038,.043]);
    loft(elbow,run||kid||youth?skin:coat,[-.199,.056,.057],[.029,.072,.072]);
    loft(elbow,skin,[-.296,.024,.027],[-.253,.043,.058],[-.174,.039,.042]);
    if(office||parent||tour)loft(elbow,milk,[-.21,.058,.059],[-.178,.062,.063]);
    if(run&&s===-1)box(elbow,ink,-.05,-.158,0,.039,.077,.091);
    if((office&&s===-1)||shop){
      const c=office?0x443331:s===1?0xd57955:0x418d8a;
      const h=office?.266:s===1?.315:.23;
      for(const a of [-1,1])box(hand,c,0,-.057,a*.072,.023,.139,.019);
      box(hand,c,0,0,0,.023,.021,.153);
      box(hand,c,0,-.119-h/2,0,office?.143:.167,h,office?.448:.3);
      if(office){
        box(hand,leather,-.076,-.19,0,.016,.136,.447);
        box(hand,0xdcb775,-.089,-.25,0,.02,.05,.068);
      }else box(hand,milk,s*.086,-.125-h/2,0,.012,.079,.079);
    }
  }
  finish();
  function pose(stride,swing=0,action=0){
    hip.position.z=0;
    head.rotation.y=[-.12,.18,-.15,.15,.24,-.12,-.26][id];
    for(const {s,thigh,shin,shoe} of legs){
      // In the city, bend the advancing knee and lift the foot on the return stroke.
      const lift=Math.max(0,s*swing);
      const angle=s*stride*(run?.52:shop?.12:.235)-lift*(run?.54:.29);
      thigh.rotation.x=angle;
      shin.rotation.x=Math.max(0,angle)*(run?1.28:.26)+lift*(run?1.15:.52);
      shoe.rotation.x=-angle-shin.rotation.x;
    }
    hip.position.y=.787-.708*(1-Math.cos(stride*(run?.52:shop?.12:.235)));
    for(const {s,arm,elbow,hand} of arms){
      const holds=shop||(office&&s===-1);
      arm.rotation.z=s*(holds?.29:.145);
      arm.rotation.x=s*stride*(holds?.074:run?.69:.24);
      elbow.rotation.z=0;
      elbow.rotation.x=run?-1.24:holds?-.065:-.26;
      if((parent&&s===1)||(kid&&s===-1)){
        arm.rotation.x=elbow.rotation.x=0;
        arm.rotation.z=parent?.24:-1.33;
      }
      hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert();
    }
    if(phone){
      const {arm,elbow,hand}=arms[1];
      phone.scale.setScalar(Math.max(.001,action));
      head.rotation.x=.39*action;
      head.rotation.y+=.43*action;
      if(action){
        arm.rotation.set(-.83*action,0,.145-.21*action);
        elbow.rotation.set(-.26-1.53*action,0,-.32*action);
        hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert();
        hand.rotateX(.36);
      }
    }
    if(camera){
      // First reach the grips. From there both hands travel with the lens.
      const lift=Math.max(0,(action-.25)/.75);
      camera.position.set(0,.409*lift,.074*lift+.083*Math.sin(Math.PI*lift));
      head.rotation.y=-.15*(1-lift);
      for(const strap of straps){
        const dy=.368-.15-camera.position.y,dz=.193+camera.position.z-.139;
        strap.rotation.x=-Math.atan2(dz,dy);
        strap.scale.y=Math.hypot(dy,dz)/.22;
      }
      if(action)for(const {s,arm,elbow} of arms){
        const grip=new T.Vector3(s*.135,.115,.203).add(camera.position).sub(arm.position);
        const d=grip.length(),along=(.222**2-.242**2+d*d)/(2*d);
        const bend=new T.Vector3(0,-grip.z,grip.y).normalize();
        const joint=grip.clone().multiplyScalar(along/d).addScaledVector(bend,Math.sqrt(Math.max(0,.222**2-along**2)));
        const down=new T.Vector3(0,-1,0);
        arm.quaternion.setFromUnitVectors(down,joint.clone().normalize());
        elbow.quaternion.setFromUnitVectors(down,grip.sub(joint).normalize()).premultiply(arm.quaternion.clone().invert());
      }
    }
    if(youth&&action){
      // Keep the soles planted in front of the slats while the hips move back.
      const fold=1.46*action;
      hip.position.set(0,.467+.32*Math.cos(fold),-.32*Math.sin(fold));
      for(const {thigh,shin,shoe} of legs){
        thigh.rotation.x=-fold;shin.rotation.x=fold;shoe.rotation.x=0;
      }
      for(const {s,arm,elbow} of arms){
        arm.rotation.set(-.38*action,0,s*.13);
        elbow.rotation.set(-.26-.83*action,0,-s*.36*action);
      }
      head.rotation.y=.18-.45*action;
    }
  }
  pose(.7);
  return {root,pose};
}
