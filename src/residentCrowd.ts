import * as T from 'three';
import { cast, model } from '../resident-studio/resident.js';
import { actions, pose } from '../resident-studio/motion.js';

// One city-clock uniform, including for fixed seats whose matrices never change.
export const residentClock = { value: 0 };
const styles = Object.keys(cast);
const roles = ['coat', 'pant', 'skin', 'hair', 'trim'] as const;
const palette = styles.flatMap(style => roles.map(role => new T.Color(cast[style][role])));
const standing = pose(4, .425, true);
const bind = standing.bones.map(b => b.clone().premultiply(new T.Matrix4().makeTranslation(0, 0, -standing.hip.z)));
const frames = 120;
let seats: T.DataTexture | undefined;

// The city owns the journey to the bench. Sample only the seated interval
// of each Studio take, relative to the existing .58 m hip anchor.
function seatAtlas() {
  if (seats) return seats;
  const width = bind.length * 4;
  const data = new Float32Array(width * 4 * frames * actions.length);
  const inverses = bind.map(b => b.clone().invert());
  actions.forEach((action, clip) => {
    for (let i = 0; i < frames; i++) {
      const take = pose(5.9 + i * 4.6 / (frames - 1), .425, true, action);
      const align = new T.Matrix4().makeTranslation(0, .58 - take.hip.y, -take.hip.z);
      take.bones.forEach((bone, j) => bone.premultiply(align).multiply(inverses[j])
        .toArray(data, ((clip * frames + i) * width + j * 4) * 4));
    }
  });
  seats = new T.DataTexture(data, width, frames * actions.length, T.RGBAFormat, T.FloatType);
  seats.needsUpdate = true;
  return seats;
}

const declarations = `
attribute vec4 gait;
attribute vec2 social;
attribute float joint, fabric;
uniform vec3 wardrobe[${palette.length}];
uniform float cityTime;
uniform highp sampler2D seats;
mat4 seatBone(int row) {
  int x = int(joint) * 4;
  return mat4(texelFetch(seats,ivec2(x,row),0), texelFetch(seats,ivec2(x+1,row),0),
              texelFetch(seats,ivec2(x+2,row),0), texelFetch(seats,ivec2(x+3,row),0));
}
mat3 swivel(float a, bool head) {
  float c=cos(a), s=sin(a);
  return head ? mat3(c,0.,-s,0.,1.,0.,s,0.,c) : mat3(1.,0.,0.,0.,c,s,0.,-s,c);
}`;

const animate = `
  int boneId = int(joint);
  bool head = boneId == 1;
  bool rightSide = boneId >= 7;
  bool arm = boneId >= 5 && boneId <= 6 || boneId >= 10;
  float stride = sin(gait.x)*gait.y*(rightSide ? 1. : -1.);
  float swing = arm ? -stride*.8-(rightSide ? social.y : 0.) : stride;
  vec3 pivot = vec3(0.,arm ? 1.13 : .78,0.);
  mat3 turn = swivel(head ? social.x : boneId == 0 ? 0. : swing, head);
  vec3 point = position;
  if (joint == 1.5) {
    float blink = abs(mod(cityTime+float(gl_InstanceID)*1.73,4.1)-2.05);
    point.y = mix(${bind[1].elements[13]+.14},point.y,mix(.13,1.,smoothstep(.018,.088,blink)));
  }
  vec3 resident = turn*(point-pivot)+pivot;
  if (gait.w > 0.) {
    // A smooth reversal keeps both endpoints seated. Stagger neighbouring pairs.
    float frame = (.5-.5*cos(cityTime*.68+float(gl_InstanceID)*2.39))*${frames-1}.;
    int row = (gl_InstanceID % ${actions.length})*${frames} + int(frame);
    mat4 seated = seatBone(row)*(1.-fract(frame))+seatBone(min(row+1,${frames*actions.length-1}))*fract(frame);
    resident = mix(resident,(seated*vec4(point,1.)).xyz,gait.w);
    turn = turn*(1.-gait.w)+mat3(seated)*gait.w;
  }
  objectNormal = turn*objectNormal;
`;

// Every group mixes the four Studio bodies (rex 2026-12-15: a crowd of one body read as one girl repeated): person i wears
// body (i + start) % 4, so each body holds a quarter of any group, and the start turns with the group's name so groups of one to
// three people differ too. One instanced draw per body; all five fabric/face colours still vary within each draw.
export const STUDIO_BODIES = styles;
const nameSeed = (name: string) => Array.from(name).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
/** The Studio body (a `cast` key) of each of `count` people in group `name`; `mixed` false gives the whole group one body. */
export function residentBodies(name: string, count: number, mixed = true) {
  const start = nameSeed(name) % styles.length;
  return Array.from({ length: count }, (_, i) => styles[(mixed ? i + start : start) % styles.length]);
}

export function residentPart(name: string, count: number, style: string) {
  // Keep pixel faces along the tour and promenade even on the large walking route.
  const lod = name === 'sky-ring-residents' || name === 'building-occupants' ? 2
    : count > 90 && name !== 'resting-people' ? 1 : 0;
  const geometry = model(lod, true, style);
  const { position, joint, color } = geometry.attributes;
  const fabrics = new Float32Array(position.count);
  const colors = roles.map(role => new T.Color(cast[style][role]));
  const point = new T.Vector3(), tint = new T.Color();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position,i).applyMatrix4(bind[Math.floor(joint.getX(i))]);
    position.setXYZ(i,point.x,point.y,point.z);
    tint.fromBufferAttribute(color,i);
    fabrics[i] = colors.findIndex(c => Math.abs(c.r-tint.r)+Math.abs(c.g-tint.g)+Math.abs(c.b-tint.b) < 1e-5);
  }
  geometry.setAttribute('fabric', new T.BufferAttribute(fabrics,1));
  // Sky Ring paths and contact discs use a root 5 cm below the deck.
  // Studio shoes sit at local zero on every other walking surface.
  if (name === 'sky-ring-residents') geometry.translate(0, .05, 0);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .76 });
  material.name = 'studio-' + style;
  material.customProgramCacheKey = () => 'studio-2127';
  material.onBeforeCompile = shader => {
    shader.uniforms.cityTime = residentClock;
    shader.uniforms.seats = { value: seatAtlas() };
    shader.uniforms.wardrobe = { value: palette };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + declarations)
      .replace('#include <color_vertex>', `#include <color_vertex>
        if (fabric >= 0.) vColor.rgb = wardrobe[(gl_InstanceID % ${styles.length})*${roles.length}+int(fabric)];`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + animate)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = resident;');
  };
  return { geometry, material };
}
