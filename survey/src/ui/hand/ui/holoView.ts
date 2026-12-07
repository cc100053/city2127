/// <reference types="vite/client" />
// The tour page's hologram of one building (shared/hologram.ts): one translucent form in one accent colour over a turning base ring, seen
// from the same side, height and distance as the big screen's close-up, so both show the same angle. Plain WebGL2 (this package has no
// three.js): the form's normals and depth first, then its fill, rim and edges from that picture, so a rough mesh still draws clean lines.
// Forms are baked by the root package's scripts/bakeHologram.mjs. Looks await rex's pick: `&holoStyle=line|glass|ember`, the first is the default.
import type { Turn } from '../../../shared/hologram.ts';

const FORMS = import.meta.glob<string>('../assets/*.holo', { query: '?url', import: 'default', eager: true });
const formUrl = (id: string) => FORMS[`../assets/${id}.holo`];

type Look = { accent: [number, number, number]; fill: number; rim: number; edge: number; ring: number };
export const HOLO_STYLES: Record<string, Look> = {
  line: { accent: [.5, .84, .77], fill: .16, rim: .3, edge: .95, ring: 0 },
  glass: { accent: [.8, .93, 1], fill: .3, rim: .85, edge: .22, ring: 1 },
  ember: { accent: [.95, .72, .42], fill: .2, rim: .5, edge: .6, ring: 2 },
};

type Form = { vertices: ArrayBuffer; indices: ArrayBuffer; count: number; offset: [number, number, number]; unit: number; top: number; radius: number };
const forms = new Map<string, Promise<Form>>();
export function loadForm(id: string): Promise<Form> {
  let form = forms.get(id);
  if (!form) {
    form = fetch(formUrl(id)).then(r => { if (!r.ok) throw new Error(`hologram ${id}: ${r.status}`); return r.arrayBuffer(); }).then(readForm);
    form.catch(() => forms.delete(id));
    forms.set(id, form);
  }
  return form;
}
function readForm(data: ArrayBuffer): Form {
  const view = new DataView(data), f = (i: number) => view.getFloat32(12 + i * 4, true), n = view.getUint32(4, true), count = view.getUint32(8, true);
  if (view.getUint32(0) !== 0x484f4c4f || data.byteLength !== 28 + n * 8 + count * 2) throw new Error('hologram: not a baked form');
  const unit = f(3), vertices = data.slice(28, 28 + n * 8), p = new Int16Array(vertices);
  let top = 0, radius = 0;
  for (let i = 0; i < n; i++) { top = Math.max(top, p[i * 4 + 1]); radius = Math.max(radius, Math.hypot(p[i * 4], p[i * 4 + 2])); }
  return { vertices, indices: data.slice(28 + n * 8), count, offset: [f(0), f(1), f(2)], unit, top: top / 32767 * unit, radius: radius / 32767 * unit };
}

const FORM_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 o; uniform mat4 view, proj; uniform float unit; out vec3 n; out float d;
void main(){ vec3 v=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y); if(v.y<0.) v.xz=(1.-abs(v.zx))*vec2(v.x<0.?-1.:1.,v.z<0.?-1.:1.);
 vec4 e=view*vec4(p*unit,1.); n=mat3(view)*v; d=-e.z; gl_Position=proj*e; }`;
const FORM_FS = `#version 300 es
precision highp float; in vec3 n; in float d; uniform vec2 range; out vec4 c;
void main(){ vec3 v=normalize(n); if(v.z<0.) v=-v; float z=clamp((d-range.x)/(range.y-range.x),0.,.999)*255.; c=vec4(v.xy*.5+.5,floor(z)/255.,fract(z)); }`;
const FULL_VS = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FULL_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D form; uniform vec2 px; uniform vec3 accent, up; uniform vec4 look; out vec4 c;
float depth(vec4 s){ return s.b+s.a/255.; } vec3 normal(vec4 s){ vec2 v=s.rg*2.-1.; return vec3(v,sqrt(max(0.,1.-dot(v,v)))); }
void main(){ vec4 s=texture(form,uv); float z=depth(s),line=0.,cover=0.; vec3 n=normal(s);
 for(int i=0;i<4;i++){ vec2 o=(i==0?vec2(1,0):i==1?vec2(0,1):i==2?vec2(.7,.7):vec2(.7,-.7))*px; vec4 a=texture(form,uv+o),b=texture(form,uv-o); float za=depth(a),zb=depth(b);
  line=max(line,max(smoothstep(.012,.04,abs(za+zb-2.*z)),.75*smoothstep(.55,1.25,length(normal(a)-normal(b)))*step(max(za,zb),.998))); cover+=step(za,.998)+step(zb,.998); }
 cover/=8.; float body=step(z,.998), rim=pow(1.-n.z,2.2), lit=1.-.7*smoothstep(.9,.99,dot(n,up)), high=.6+.4*uv.y;
 float a=cover*(look.x*lit*high+look.y*rim)*max(body,.5)+look.z*line*(.35+.65*(1.-z)); a=min(a,.96)*look.w;
 c=vec4(mix(accent,vec3(1.),.35*line*look.z+.25*rim*look.y)*a,a); }`;
const RING_VS = `#version 300 es
uniform mat4 view, proj; uniform float size; out vec2 q; void main(){ q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.6; gl_Position=proj*view*vec4(q.x*size,0.,q.y*size,1.); }`;
const RING_FS = `#version 300 es
precision highp float; in vec2 q; uniform vec3 accent; uniform float spin, pulse, level, kind; out vec4 c;
float band(float r,float at,float w){ float e=fwidth(r); return smoothstep(w+e,w,abs(r-at)); }
void main(){ float r=length(q), a=(atan(q.x,q.y)+spin)/6.2831853, v;
 if(kind<.5) v=band(r,1.06,.006)*.5+band(r,1.12,.012)*smoothstep(.02,.0,abs(fract(a*3.)-.5)-.36);
 else if(kind<1.5) v=band(r,1.05,.02)*.55+band(r,1.14,.005)*.8;
 else v=band(r,1.05,.005)*.6+band(r,1.11,.03)*smoothstep(.16,.1,abs(fract(a*48.)-.5));
 v+=.07*smoothstep(1.06,.2,r); v*=level;
 if(pulse>0.&&pulse<1.){ float e=1.-pow(1.-pulse,3.); v+=(band(r,1.08+.2*e,.02)*1.1+band(r,1.08,.03)*.8)*(1.-pulse); }
 v=min(v,1.); c=vec4(accent*v,v); }`;

/** Column-major view matrix looking from `eye` to `at`, +Y up. */
function lookAt(eye: number[], at: number[]) {
  const z = norm(eye.map((v, i) => v - at[i])), x = norm([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const dot = (a: number[]) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1]);
}
const norm = (v: number[]) => { const l = Math.hypot(...v); return v.map(c => c / l); };

export class HoloView {
  readonly canvas = document.createElement('canvas');
  private gl: WebGL2RenderingContext;
  private programs: WebGLProgram[];
  private target?: WebGLFramebuffer;
  private form?: Form;
  private mesh?: { array: WebGLVertexArrayObject; buffers: WebGLBuffer[] };
  private look: Look;
  /** Shown form ('' while it loads). */
  id = '';
  /** The context was lost or a form failed: the page goes back to the card. */
  failed = false;

  constructor(style: string | null) {
    this.look = HOLO_STYLES[style ?? ''] ?? HOLO_STYLES.line;
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
    if (!gl) throw new Error('hologram: no WebGL2');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', () => { this.failed = true; });
    this.programs = [[FORM_VS, FORM_FS], [FULL_VS, FULL_FS], [RING_VS, RING_FS]].map(sources => {
      const program = gl.createProgram()!;
      sources.forEach((source, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!; gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s); });
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`hologram: ${gl.getProgramInfoLog(program)} ${gl.getAttachedShaders(program)!.map(s => gl.getShaderInfoLog(s)).join(' ')}`);
      return program;
    });
  }

  async show(id: string) {
    this.id = ''; this.form = undefined;
    try {
      const form = await loadForm(id), { gl } = this;
      if (this.mesh) { gl.deleteVertexArray(this.mesh.array); this.mesh.buffers.forEach(b => gl.deleteBuffer(b)); }
      const array = gl.createVertexArray()!, buffers = [gl.createBuffer()!, gl.createBuffer()!];
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, form.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, form.indices, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 8, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.BYTE, true, 8, 6);
      gl.bindVertexArray(null);
      this.mesh = { array, buffers }; this.form = form; this.id = id;
    } catch (error) { console.warn('[hologram]', error); this.failed = true; }
  }

  /** Two pixels a point on every screen: the lines are found per pixel, so the halving smooths them. */
  private resize(scale: number) {
    const { gl, canvas } = this, dpr = 2 * Math.min(1, scale), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return false;
    if (this.target && canvas.width === w && canvas.height === h) return true;
    canvas.width = w; canvas.height = h;
    const color = gl.createTexture()!, depth = gl.createRenderbuffer()!;
    this.target ??= gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, color); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    return true;
  }

  /** `spin`: the ring's own turn (radians); `pulse` 0–1: the one invitation as it unlocks; `level` 0–1: how bright the ring stands; `scale`: the stage's. */
  draw({ yaw, pitch }: Turn, { spin, pulse, level, scale }: { spin: number; pulse: number; level: number; scale: number }) {
    const { gl, form, mesh, canvas, look } = this;
    if (!form || !mesh || this.failed || !this.resize(scale)) return;
    // The big screen's own camera rule (opening/tourCamera.js glide): the close-up's offset, tipped by `pitch`, turned by `yaw` about +Y.
    const [ox, oy, oz] = form.offset, far = Math.hypot(ox, oy, oz), a = Math.atan2(ox, oz) + yaw * Math.PI / 180, b = Math.asin(oy / far) + pitch * Math.PI / 180;
    const middle = form.top * .47, eye = [Math.sin(a) * Math.cos(b) * far, middle + Math.sin(b) * far, Math.cos(a) * Math.cos(b) * far], view = lookAt(eye, [0, middle, 0]);
    const aspect = canvas.width / canvas.height, ring = form.radius, half = Math.max(form.top * .56 + ring * .3, ring * 1.34 / aspect) / far, near = far * .2, end = far * 3;
    const proj = new Float32Array([1 / (half * aspect), 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, (end + near) / (near - end), -1, 0, 0, 2 * end * near / (near - end), 0]);
    const at = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name), [formP, fullP, ringP] = this.programs, reach = Math.hypot(ring, form.top / 2);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target!);
    gl.clearColor(.5, .5, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(formP); gl.uniformMatrix4fv(at(formP, 'view'), false, view); gl.uniformMatrix4fv(at(formP, 'proj'), false, proj);
    gl.uniform1f(at(formP, 'unit'), form.unit); gl.uniform2f(at(formP, 'range'), far - reach, far + reach);
    gl.bindVertexArray(mesh.array); gl.drawElements(gl.TRIANGLES, form.count, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(ringP); gl.uniformMatrix4fv(at(ringP, 'view'), false, view); gl.uniformMatrix4fv(at(ringP, 'proj'), false, proj); gl.uniform1f(at(ringP, 'size'), ring);
    gl.uniform3fv(at(ringP, 'accent'), look.accent);
    for (const [name, v] of Object.entries({ spin, pulse, level, kind: look.ring })) gl.uniform1f(at(ringP, name), v);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(fullP); gl.uniform2f(at(fullP, 'px'), 1 / canvas.width, 1 / canvas.height); gl.uniform3fv(at(fullP, 'accent'), look.accent);
    // Level ground and roofs stay dim, so the building leads.
    gl.uniform3f(at(fullP, 'up'), view[4], view[5], view[6]);
    gl.uniform4f(at(fullP, 'look'), look.fill, look.rim, look.edge, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
