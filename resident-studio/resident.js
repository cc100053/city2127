import * as T from "three";
import { pose, duration, body } from "./motion.js";
const fps = 48,
  frames = duration * fps;
export function bake(seatHeight, v4 = false) {
  const data = new Float32Array((frames + 1) * 48 * 4);
  for (let f = 0; f <= frames; f++)
    pose(f / fps, seatHeight, v4).bones.forEach((m, i) =>
      m.toArray(data, f * 192 + i * 16),
    );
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
export function model(lod, v4 = false) {
  const p = [],
    color = [],
    joints = [];
  const blue = v4 ? 0x147e88 : 0x214b62,
    pant = 0x243143,
    ivory = 0xf2efe1,
    skin = 0xffbc92,
    hair = v4 ? 0x432a40 : 0x29263c,
    orange = v4 ? 0xff754b : 0xff692d;
  // Change fabric at an existing ring without drawing another shell.
  function loft(id, tint, n, ...rows) {
    n = lod === 2 ? 3 : lod === 1 ? Math.max(4, n - 2) : n;
    const bands = Array.isArray(tint) ? tint : [tint];
    const c = new T.Color();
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
        c.set(bands[r - 1] ?? bands[0]);
        tri(a[i], a[k], b[i]);
        tri(b[i], a[k], b[k]);
      }
      if (i > 0 && k) {
        const a = rings[0],
          b = rings.at(-1);
        c.set(bands[0]);
        tri(a[0], a[k], a[i]);
        c.set(bands.at(-1));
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
      v4 ? [0x115466, blue, ivory, ivory] : blue,
      8,
      [-0.073, 0.194, 0.138],
      [0.1, 0.168, 0.122],
      [v4 ? 0.36 : 0.414, 0.229, 0.148],
      [0.509, 0.188, 0.109],
      [0.535, 0.093, 0.083],
    );
    // Broad cheek plane with bevelled corners. The face and bangs share the head transform.
    function block(tint, ...rows) {
      const rings = rows.map(([y, w, d, z = 0, x = 0]) =>
        [
          [0.74, 1],
          [1, 0.68],
          [1, -0.68],
          [0.74, -1],
          [-0.74, -1],
          [-1, -0.68],
          [-1, 0.68],
          [-0.74, 1],
        ].map(([i, j]) => [x + i * w, y, z + j * d]),
      );
      const c = new T.Color(tint);
      function triangle(a, b, d) {
        for (const v of [a, b, d]) {
          p.push(...v);
          color.push(c.r, c.g, c.b);
          joints.push(1);
        }
      }
      for (let i = 0; i < 8; i++) {
        const k = (i + 1) % 8;
        for (let j = 1; j < rings.length; j++) {
          const a = rings[j - 1],
            b = rings[j];
          triangle(a[i], a[k], b[i]);
          triangle(b[i], a[k], b[k]);
        }
        if (i && k) {
          const a = rings[0],
            b = rings.at(-1);
          triangle(a[0], a[k], a[i]);
          triangle(b[0], b[i], b[k]);
        }
      }
    }
    if (lod === 2) {
      loft(
        1,
        skin,
        6,
        [0.005, 0.11, 0.11],
        [0.12, 0.185, 0.17],
        [0.28, 0.172, 0.16],
      );
      loft(1, hair, 6, [0.207, 0.192, 0.18], [0.341, 0.161, 0.16]);
    } else {
      loft(1, skin, 6, [-0.042, 0.065, 0.064], [0.088, 0.07, 0.07]);
      block(
        skin,
        [0.027, 0.099, 0.099, 0.026],
        [0.066, 0.148, 0.143, 0.009],
        [0.234, 0.152, 0.143, 0.009],
        [0.302, 0.115, 0.11],
      );
      block(
        hair,
        [0.058, 0.138, 0.087, -0.084],
        [0.122, 0.163, 0.121, -0.057],
        [0.238, 0.171, 0.161, -0.022],
        [0.318, 0.152, 0.155, -0.013],
        [0.36, 0.108, 0.109, -0.006, -0.012],
      );
      // Swept side knot and coral tie, clear of the face plane.
      if (v4) {
        loft(1, 0x583449, 6,
          [0.23, 0.061, 0.06, -0.148, 0.122],
          [0.303, 0.099, 0.092, -0.174, 0.145],
          [0.369, 0.062, 0.057, -0.162, 0.137]);
        if (!lod)
          loft(1, orange, 5, [0.23, 0.071, 0.066, -0.133, 0.113],
            [0.26, 0.079, 0.078, -0.135, 0.12]);
      }
      // Stepped side-swept fringe
      block(
        hair,
        [0.219, 0.148, 0.042, 0.12],
        [0.304, 0.157, 0.079, 0.082],
        [0.349, 0.11, 0.061, 0.048, -0.014],
      );
      loft(
        1,
        hair,
        4,
        [v4 ? 0.184 : 0.189, 0.035, 0.026, 0.15, -0.075],
        [0.244, 0.052, 0.029, 0.152, -0.057],
      );
      loft(
        1,
        hair,
        4,
        [v4 ? 0.194 : 0.203, 0.029, 0.02, 0.153, -0.019],
        [0.249, 0.044, 0.028, 0.149, 0.003],
      );
      function pixel(x, y, w, h, tint, z = 0.153, eye = false) {
        const c = new T.Color(tint);
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ]) {
          p.push(x + (i * w) / 2, y + (j * h) / 2, z);
          color.push(c.r, c.g, c.b);
          joints.push(eye ? 1.5 : 1);
        }
      }
      for (const s of [-1, 1]) {
        loft(
          1,
          skin,
          5,
          [0.082, 0.018, 0.024, 0.01, s * 0.149],
          [0.147, 0.026, 0.035, 0.01, s * 0.149],
        );
        pixel(0.064 * s, 0.137, 0.034, 0.052, 0x201e35, 0.154, true);
        pixel(0.064 * s - 0.005, 0.15, 0.012, 0.012, 0xfff9e5, 0.155, true);
        pixel(0.089 * s, 0.103, 0.035, 0.014, 0xf27b70);
        pixel(0.018 * s, 0.093, 0.009, 0.009, 0x853d44);
        if (!lod) {
          pixel(0.066 * s, 0.177, 0.034, 0.008, hair);
          loft(
            1,
            v4 ? ivory : blue,
            4,
            [0.086, 0.021, 0.031, 0.016, s * 0.166],
            [0.139, 0.021, 0.031, 0.016, s * 0.166],
          );
          loft(
            v4 ? 1.25 : 1,
            v4 ? 0x88eaff : 0x68ece2,
            4,
            [0.103, 0.008, 0.019, 0.016, s * (v4 ? 0.185 : 0.181)],
            [0.122, 0.008, 0.019, 0.016, s * (v4 ? 0.185 : 0.181)],
          );
          loft(
            1,
            hair,
            4,
            [0.139, 0.014, 0.032, 0.066, s * 0.147],
            [0.24, 0.026, 0.082, 0.075, s * 0.147],
          );
        }
      }
      pixel(0, 0.086, 0.03, 0.008, 0x853d44);
      if (!lod) {
        pixel(0.088, 0.257, 0.043, 0.013, 0x68ece2, 0.163);
        pixel(0.103, 0.276, 0.014, 0.013, 0xff893f, 0.163);
      }
      loft(0, orange, 8, [0.459, 0.127, 0.122], [0.556, 0.132, 0.119]);
      loft(0, pant, 8, [-0.081, 0.187, 0.126], [-0.044, 0.2, 0.145]);
      if (!lod) {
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
        v4 ? [blue, ivory, ivory] : blue,
        7,
        [-0.046, 0.064, 0.063],
        [0.232, 0.08, 0.091],
        [0.314, 0.069, 0.074],
        [0.348, 0.039, 0.041],
      );
      loft(
        id + 4,
        v4 ? [0x17536a, blue] : blue,
        6,
        [0.006, 0.055, 0.052],
        [0.261, 0.069, 0.066],
        [0.301, 0.055, 0.056],
      );
      loft(
        id + 4,
        skin,
        5,
        [-0.136, v4 ? 0.018 : 0.029, v4 ? 0.025 : 0.037],
        [-0.082, 0.037, 0.054],
        [0.033, 0.031, 0.037],
      );
      if (v4 && !lod && id === 7) {
        // Transit reader on the outer wrist, with a recessed status strip.
        loft(id + 4, ivory, 4, [-0.003, 0.022, 0.052, 0, 0.044],
          [0.083, 0.022, 0.052, 0, 0.044]);
        loft(id + 4.25, 0x88eaff, 4, [0.018, 0.005, 0.034, 0, 0.059],
          [0.057, 0.005, 0.034, 0, 0.059]);
      }
      if (v4 && lod < 2) {
        const inward = id === 2 ? 1 : -1;
        loft(id + 4, skin, 4,
          [-0.084, 0.016, 0.019, 0.04, inward * 0.023],
          [-0.022, 0.022, 0.023, 0.026, inward * 0.017]);
      }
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
          loft(id + 3, v4 ? 0x80dfd6 : ivory, 7, [0.169, 0.081, 0.087], [0.201, 0.083, 0.09]);
      }
    }
  }
  // Resize local meshes once per LOD. Keep foot thickness and joint widths intact.
  const leg = [body.thigh / 0.435, body.shin / 0.435, 1, body.arms, body.arms];
  const heights = [body.torso, body.head, ...leg, ...leg];
  for (let i = 0; i < joints.length; i++) {
    const joint = Math.floor(joints[i]);
    if (joint === 1) {
      p[3 * i] *= body.head;
      p[3 * i + 2] *= body.head;
    }
    if (joint !== 0 || p[3 * i + 1] > 0) p[3 * i + 1] *= heights[joint];
  }
  const g = new T.BufferGeometry();
  for (const [k, a, n] of [
    ["position", p, 3],
    ["color", color, 3],
    ["joint", joints, 1],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(a, n));
  g.userData.wearables = v4 && lod === 0;
  g.userData.strips = lod === 4;
  g.computeVertexNormals();
  return g;
}
export function batch(g, offsets, tex, clock, lighting = null) {
  const mat = new T.ShaderMaterial({
    defines: {
      ...(g.userData.strips ? { STRIPS: 1 } : {}),
      ...(g.userData.wearables ? { WEARABLES: 1 } : {}),
      ...(lighting ? { CITY_LIGHT: 1 } : {}),
    },
    uniforms: { atlas: { value: tex }, clock, ...lighting },
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `
 #ifdef CITY_LIGHT
 uniform vec3 keyDir,keyTint,skyTint,floorTint;
 #include <fog_pars_vertex>
 #endif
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
 #ifdef CITY_LIGHT
 vec3 worldN=normalize(mat3(modelMatrix)*N);
 rgb=color*(mix(floorTint,skyTint,worldN.y*.5+.5)+keyTint*max(0.,dot(worldN,keyDir)));
 #endif
 #ifdef WEARABLES
 // Only the ice-blue communication and transit indicators emit light.
 if(fract(joint)==.25) rgb+=color*.48;
 #endif
 vec3 local=position;
 // A fractional joint tag marks the eyes and glints, still bound to bone 1.
 if(joint==1.5){
   float seconds=f/48.;
   float dt=min(min(abs(seconds-2.21),abs(seconds-5.63)),min(abs(seconds-9.22),abs(seconds-13.72)));
   local.y=mix(${0.125 * body.head},local.y,mix(.13,1.,smoothstep(.018,.088,dt)));
 }
 vec4 mvPosition=modelViewMatrix*instanceMatrix*b*vec4(local,1.);
 gl_Position=projectionMatrix*mvPosition;
 #ifdef CITY_LIGHT
 #include <fog_vertex>
 #endif
 #endif
 }`,
    fog: !!lighting,
    fragmentShader: `varying vec3 rgb;
 #ifdef CITY_LIGHT
 #include <fog_pars_fragment>
 #endif
 void main(){gl_FragColor=vec4(rgb,1.);
 #ifdef CITY_LIGHT
 #include <tonemapping_fragment>
 #endif
 #include <colorspace_fragment>
 #ifdef CITY_LIGHT
 #include <fog_fragment>
 #endif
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
