// Local coordinates follow daiba_site.py, city_links.py and the Tokyo Teleport
// forecourt grid in site_frame.py. Blender north is negative Z in Three.
import * as T from 'three';
import type { PersonPose } from './movers2027.ts';
import { fleet, material, part } from './mobility.ts';

function grid(x: number, north: number, degrees: number) {
  const a = T.MathUtils.degToRad(degrees), c = Math.cos(a), s = Math.sin(a);
  return (u: number, v: number, y: number) => new T.Vector3(x+c*u-s*v, y, -north-s*u-c*v);
}
const daiba = grid(-254.669,-95.398,34), teleport = grid(472.3,54.9,33.5);
const smooth = (n: number) => T.MathUtils.smoothstep(n,0,1);
const clock = T.MathUtils.euclideanModulo;
const station = (u: number,v: number) => daiba(u,v,7);
const point = (x: number, y: number, z: number) => new T.Vector3(x,y,z);

// Two directions share one centre line. Each lane keeps its own pace so the
// person in front cannot be caught at a corner or in the station doorway.
function corridor(points: T.Vector3[], district: 'station'|'bridge'|'mall', styles: number[], pace: number, lane: number) {
  const path = new T.CatmullRomCurve3(points), length = path.getLength();
  const p = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  return (time: number, out: PersonPose[]) => {
    for (const sign of [-1,1]) {
      const speed = pace * (sign > 0 ? 1.09 : .91);
      styles.forEach((_,i) => {
        const walked = time*speed + (i+(sign>0?.25:.64))*length/styles.length;
        const d = clock(walked,length), u = sign>0 ? d/length : 1-d/length;
        path.getPointAt(u,p);
        path.getPointAt(Math.max(0,u-.012),a);
        path.getPointAt(Math.min(1,u+.012),b);
        const yaw = Math.atan2((b.x-a.x)*sign,(b.z-a.z)*sign);
        out.push({ district, style:styles[(i+(sign>0?0:1))%styles.length], walked, yaw,
          x:p.x+lane*Math.cos(yaw), y:p.y, z:p.z-lane*Math.sin(yaw),
          scale:district === 'mall' ? smooth((length*u)/1.4)*smooth((length*(1-u))/.38) : smooth(d/1.1)*smooth((length-d)/1.1) });
      });
    }
  };
}
// East concourse through the covered link, turning north towards Aqua City.
const commute = corridor([station(33,.3),station(36,.3),station(39,.3),station(41.55,1.6),
  station(41.8,6),station(41.8,16),station(41.8,20.2)], 'station',[0,1,0,0,2,0,1,0],1.58,.82);
// A2 over the street, then across the open West Promenade plaza.
const bridge = corridor([point(-233.8,7,23.7),point(-213.6,7.4,10.4),point(-193.8,7.95,-2.9),
  point(-181,8.32,-11.45)], 'bridge',[0,2,1,3,0,1,0,2,1],1.37,.91);
// A4 from the promenade to the glazed 3F threshold (city_report.json).
const shopping = corridor([point(-178.8,8.37,-12.85),point(-175.9,8.45,-14.8),point(-159.3,8.84,-26),
  point(-151.7,9,-30.4),point(-148.55,9,-32.48)], 'mall',[3,1,3,2,3,0,1],1.13,.86);

export const crossingTime = (time: number) => clock(time,28);
export const walkLight = (time: number) => crossingTime(time)>=6 && crossingTime(time)<22;
const stripes = [-35.5,-48,-60.1];
const axis = 123.5*Math.PI/180;

// The loop has no through traffic in the baked street graph. Use the same
// Toei bus as the city, clearing the last stripe before the pedestrian phase.
export function loopBus(time: number) {
  const d = (clock(time+4,28)-4)*7.2+28;
  const p = teleport(-90+d,11,.1);
  return { ...p, yaw:axis, scale:smooth(d/8)*smooth((65-d)/5) };
}

export function crossingLights(parent: T.Group) {
  const steel=material('#334454'), red=material('#ed473a',true), green=material('#20ea99',true);
  const signals=fleet(parent,[
    part([.085,2.3,.085],[0,1.15,0],steel),
    part([.42,.84,.22],[0,2.36,0],steel,.04),
    part([.29,.29,.24],[0,2.55,0],red,.055),
    part([.29,.29,.24],[0,2.17,0],green,.055),
  ],stripes.length*2,'z27-walk-signal');
  const pose = new T.Object3D();
  let index=0;
  for(const u of stripes) for(const v of [1.55,18.3]) {
    pose.position.copy(teleport(u-1.78,v,.25));
    pose.rotation.y=axis+Math.PI/2;
    signals.set(index++,pose);
  }
  signals.flush();
  const off=new T.Color('#272c32');
  return (time:number) => {
    const go=walkLight(time);
    for(const [lamp,on] of [[green,go],[red,!go]] as const) {
      lamp.emissiveIntensity=on?1.7:0;
      lamp.color.copy(on?lamp.emissive:off);
    }
  };
}

function crossing(time:number,out:PersonPose[]) {
  const t=crossingTime(time);
  for(const [i,u] of stripes.entries()) for(const sign of [-1,1]) for(const row of [0,1]) {
    const start=6+row*.48+i*.19+(sign>0?.4:0);
    // Walk to the kerb, hold, accelerate onto the stripes, clear both kerbs.
    const approach=Math.min(1,t/2.5);
    const elapsed=Math.max(0,t-start);
    const travel=1.55*(elapsed<.5?elapsed*elapsed:elapsed-.25);
    const v=(sign>0?2.12:18.73)+sign*(travel-row*1.29-2.95*(1-approach));
    const height=.1+.15*(1-smooth((v-2.6)/.65)+smooth((v-17.35)/.55));
    const p=teleport(u+sign*.68,v,height);
    const stop=smooth((t-2)/.5)*(1-smooth(elapsed/.5));
    out.push({district:'crossing',style:(i+row+(sign>0?0:1))%3,
      x:p.x,y:p.y,z:p.z,yaw:axis+sign*Math.PI/2,walked:approach*2.95+travel,
      scale:smooth(t/.85)*smooth((20-travel+row*1.29)/1.4),stop});
  }
}

export function districtLife(time:number,out:PersonPose[]) {
  commute(time,out); bridge(time,out); shopping(time,out);
  // Wait beside the station sign, away from both lines of commuters.
  const waiting=station(43.85,3.65);
  const t=clock(time,13);
  out.push({district:'phone',style:0,x:waiting.x,y:waiting.y,z:waiting.z,yaw:-1.11+.19*Math.sin(time),
    walked:0,scale:1,stop:1,action:smooth((t-1)/1.1)*(1-smooth((t-6)/.9))});
  // Two friends browse the window on the plaza, clear of the through lanes.
  for (const side of [-1,1]) {
    const s = clock(time,18);
    const advance = T.MathUtils.clamp((s-1)/5,0,1);
    const along = side*.59 + 5.5 + advance*5;
    const turn = smooth((s-6)/1.1)-smooth((s-11)/1.1);
    const back = T.MathUtils.clamp((s-12)/5,0,1);
    const u=along-back*5;
    const z=-34.26-.833*u+.554*2.98;
    const x=-145.88-.554*u-.833*2.98;
    out.push({ district:'window',style:side<0?1:3,x,y:9,z,
      yaw:-2.555 - Math.PI/2*(smooth((s-6)/1.1)+smooth((s-11)/1.1)) + .13*side*turn,
      walked:5*(advance+back),scale:smooth(advance*4)*smooth((1-back)*4),
      stop:smooth((s-5.6)/.4)*(1-smooth((s-12)/.4)) });
  }
  crossing(time,out);
}
