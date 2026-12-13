import * as T from "three";
import { pose, duration } from "./motion.js";
const fps = 48,
  frames = duration * fps;
export function bake() {
  const data = new Float32Array((frames + 1) * 48 * 4);
  for (let f = 0; f <= frames; f++)
    pose(f / fps).bones.forEach((m, i) => m.toArray(data, f * 192 + i * 16));
  const tex = new T.DataTexture(
    data,
    48,
    frames + 1,
    T.RGBAFormat,
    T.FloatType,
  );
  tex.needsUpdate = true;
  return tex;
}
// Tailored cross sections, local Y along the bone. Optional Z and X offsets.
export function model(lod) {
  const p = [],
    color = [],
    joints = [];
  const blue = 0x214b62,
    pant = 0x243143,
    ivory = 0xf2efe1,
    skin = 0xcf845e,
    hair = 0x231e29,
    orange = 0xff692d;
  function loft(id, tint, n, ...rows) {
    n = lod === 2 ? 3 : lod === 1 ? Math.max(4, n - 2) : n;
    const c = new T.Color(tint);
    const rings = rows.map(([y, w, d, z = 0, x = 0]) =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) * Math.PI * 2) / n;
        return [x + w * Math.sin(a), y, z + d * Math.cos(a)];
      }),
    );
    const tri = (...vs) =>
      vs.forEach((v) => {
        p.push(...v);
        color.push(c.r, c.g, c.b);
        joints.push(id);
      });
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      for (let r = 1; r < rings.length; r++) {
        const a = rings[r - 1],
          b = rings[r];
        tri(a[i], a[k], b[i]);
        tri(b[i], a[k], b[k]);
      }
      if (i > 0 && k) {
        const a = rings[0],
          b = rings.at(-1);
        tri(a[0], a[k], a[i]);
        tri(b[0], b[i], b[k]);
      }
    }
  }
  if (lod === 4) {
    // Camera-facing strips along animated bone axes, for sub-15px figures.
    function strip(id, tint, y0, y1, w) {
      const c = new T.Color(tint);
      for (const [x, y] of [
        [-w, y0],
        [w, y0],
        [w, y1],
        [w, y1],
        [-w, y1],
        [-w, y0],
      ]) {
        p.push(x, y, 0);
        color.push(c.r, c.g, c.b);
        joints.push(id);
      }
    }
    strip(0, blue, -0.08, 0.55, 0.211);
    strip(1, skin, 0, 0.27, 0.12);
    for (const i of [2, 7]) {
      strip(i, pant, -0.04, 0.46, 0.089);
      strip(i + 1, pant, -0.074, 0.46, 0.069);
      strip(i + 3, blue, -0.04, 0.33, 0.08);
      strip(i + 4, skin, -0.12, 0.27, 0.06);
    }
  } else if (lod === 3) {
    // Eight triangles per tapered limb. At this scale the entire figure is below 30 pixels.
    const limb = (id, c, y0, y1, w, z = 0) =>
      loft(id, c, 3, [y0, w, w, z], [y1, w * 0.9, w, z]);
    limb(0, blue, -0.08, 0.54, 0.245);
    limb(1, skin, 0.02, 0.23, 0.124);
    limb(1, hair, 0.16, 0.302, 0.142);
    for (const i of [2, 7]) {
      limb(i, pant, -0.045, 0.47, 0.119);
      limb(i + 1, pant, -0.04, 0.46, 0.098);
      limb(i + 2, ivory, -0.079, 0.028, 0.124, 0.055);
      limb(i + 3, blue, -0.035, 0.34, 0.096);
      limb(i + 4, skin, -0.09, 0.28, 0.056);
    }
  } else {
    loft(
      0,
      blue,
      8,
      [-0.073, 0.194, 0.138],
      [0.1, 0.168, 0.122],
      [0.414, 0.229, 0.148],
      [0.509, 0.188, 0.109],
      [0.535, 0.093, 0.083],
    );
    loft(1, skin, 8, [-0.035, 0.061, 0.071], [0.083, 0.066, 0.068]);
    loft(
      1,
      skin,
      10,
      [0.047, 0.053, 0.068, 0.047],
      [0.113, 0.098, 0.11, 0.01],
      [0.205, 0.096, 0.105],
      [0.248, 0.069, 0.084],
    );
    loft(
      1,
      hair,
      9,
      [0.08, 0.088, 0.073, -0.055],
      [0.195, 0.118, 0.123, -0.015],
      [0.26, 0.103, 0.115, -0.008],
      [0.291, 0.055, 0.064, 0, -0.022],
    );
    if (lod < 2) {
      loft(0, orange, 8, [0.459, 0.127, 0.122], [0.556, 0.132, 0.119]);
      loft(0, pant, 8, [-0.081, 0.187, 0.126], [-0.044, 0.2, 0.145]);
      loft(
        1,
        hair,
        7,
        [0.172, 0.077, 0.038, 0.09, -0.032],
        [0.214, 0.098, 0.058, 0.081, -0.009],
        [0.264, 0.085, 0.048, 0.061, 0.014],
      );
      loft(
        1,
        skin,
        4,
        [0.101, 0.02, 0.016, 0.119],
        [0.118, 0.018, 0.029, 0.121],
        [0.148, 0.012, 0.009, 0.11],
      );
      for (const s of [-1, 1]) {
        loft(
          1,
          hair,
          4,
          [0.133, 0.014, 0.006, 0.106, s * 0.037],
          [0.145, 0.013, 0.006, 0.106, s * 0.037],
        );
        loft(
          1,
          skin,
          5,
          [0.094, 0.019, 0.025, -0.007, s * 0.094],
          [0.149, 0.021, 0.024, 0, s * 0.094],
        );
      }
      if (!lod) {
        loft(
          1,
          0x803f36,
          4,
          [0.079, 0.019, 0.005, 0.111],
          [0.084, 0.021, 0.005, 0.112],
        );
        loft(
          0,
          ivory,
          4,
          [0.01, 0.006, 0.006, 0.13],
          [0.37, 0.006, 0.006, 0.144],
          [0.464, 0.006, 0.006, 0.12],
        );
        loft(
          0,
          ivory,
          4,
          [0.32, 0.036, 0.008, 0.13, 0.088],
          [0.342, 0.036, 0.008, 0.13, 0.088],
        );
      }
    }
    for (const id of [2, 7]) {
      loft(
        id,
        pant,
        7,
        [-0.054, 0.069, 0.072],
        [0.067, 0.084, 0.083],
        [0.357, 0.103, 0.104],
        [0.467, 0.091, 0.094],
      );
      loft(
        id + 1,
        pant,
        6,
        [0.01, 0.057, 0.064],
        [0.25, 0.078, 0.082, -0.013],
        [0.465, 0.073, 0.068],
      );
      loft(
        id + 2,
        ivory,
        6,
        [-0.079, 0.078, 0.159, 0.062],
        [-0.034, 0.077, 0.158, 0.062],
        [0.054, 0.065, 0.078, -0.005],
      );
      loft(
        id + 3,
        blue,
        7,
        [-0.046, 0.064, 0.063],
        [0.232, 0.08, 0.091],
        [0.314, 0.069, 0.074],
        [0.348, 0.039, 0.041],
      );
      loft(
        id + 4,
        blue,
        6,
        [0.006, 0.055, 0.052],
        [0.261, 0.069, 0.066],
        [0.301, 0.055, 0.056],
      );
      loft(
        id + 4,
        skin,
        5,
        [-0.136, 0.029, 0.037],
        [-0.082, 0.037, 0.054],
        [0.033, 0.031, 0.037],
      );
      if (lod < 2) {
        loft(id + 4, orange, 6, [0.002, 0.056, 0.054], [0.045, 0.059, 0.058]);
        loft(
          id + 2,
          0x172737,
          6,
          [-0.079, 0.08, 0.162, 0.062],
          [-0.056, 0.08, 0.162, 0.062],
        );
        if (!lod)
          loft(id + 3, ivory, 7, [0.169, 0.081, 0.087], [0.201, 0.083, 0.09]);
      }
    }
  }
  const g = new T.BufferGeometry();
  for (const [k, a, n] of [
    ["position", p, 3],
    ["color", color, 3],
    ["joint", joints, 1],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(a, n));
  g.userData.strips = lod === 4;
  g.computeVertexNormals();
  return g;
}
export function batch(g, offsets, tex, clock) {
  const mat = new T.ShaderMaterial({
    defines: g.userData.strips ? { STRIPS: 1 } : {},
    uniforms: { atlas: { value: tex }, clock },
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `
 uniform sampler2D atlas;
 uniform float clock;
 attribute float joint;
 attribute float offset;
 varying vec3 rgb;
 mat4 bone(int y){
 int x=int(joint)*4;
 return mat4(texelFetch(atlas,ivec2(x,y),0),texelFetch(atlas,ivec2(x+1,y),0),texelFetch(atlas,ivec2(x+2,y),0),texelFetch(atlas,ivec2(x+3,y),0));
 }
 void main(){
 float f=mod(clock+offset,16.)*48.;
 #ifdef STRIPS
 mat4 b=bone(int(f));
 vec4 pos=modelViewMatrix*instanceMatrix*b*vec4(0.,position.y,0.,1.);
 vec2 axis=(modelViewMatrix*instanceMatrix*b*vec4(0.,1.,0.,0.)).xy;
 pos.xy+=position.x*normalize(vec2(axis.y,-axis.x)+vec2(.0001));
 rgb=color;
 gl_Position=projectionMatrix*pos;
 #else
 mat4 b=bone(int(f))*(1.-fract(f))+bone(int(f)+1)*fract(f);
 vec3 N=normalize(mat3(instanceMatrix)*mat3(b)*normal);
 rgb=color*(vec3(.53,.62,.75)+vec3(.85,.71,.54)*max(0.,dot(N,normalize(vec3(.65,1.,.5))))+.14*N.y);
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*b*vec4(position,1.);
 #endif
 }`,
    fragmentShader: `varying vec3 rgb;
 void main(){gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
 }`,
  });
  g.setAttribute(
    "offset",
    new T.InstancedBufferAttribute(
      new Float32Array(offsets.map((a) => a[2])),
      1,
    ),
  );
  const m = new T.InstancedMesh(g, mat, offsets.length);
  offsets.forEach(([x, z], i) =>
    m.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0, z)),
  );
  m.frustumCulled = false;
  return m;
}
