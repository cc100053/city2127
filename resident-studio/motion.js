import { Vector3 as V, Matrix4 as M } from "three";
export const duration = 16,
  seat = 0.425;
const { sin, cos, PI, sqrt } = Math;
const up = new V(0, 1, 0);
export function pose(t) {
  const ramp = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const S = (a, b) => {
    const f = ramp(a, b);
    return f * f * (3 - 2 * f);
  };
  const pulse = (a, b, c, d) => S(a, b) - S(c, d);
  const sit = pulse(4.22, 5.48, 10.88, 12.02);
  const loaded = pulse(5.36, 6.15, 10.28, 11.22);
  const lean =
    0.055 +
    0.51 * pulse(3.91, 4.97, 5.04, 6.07) +
    0.63 * pulse(10.21, 11.03, 11.13, 12.16) -
    0.135 * loaded +
    0.014 * sin(t * 3);
  const turn = pulse(2.94, 3.94, 12.18, 13.18);
  const yaw = (PI / 2) * (1 - turn);
  const right = new V(cos(yaw), 0, -sin(yaw)),
    front = new V(sin(yaw), 0, cos(yaw));
  const walk = 1 - pulse(2.75, 3.75, 12.25, 13.25);
  const phase = 2 * PI * (t - 3);
  const travel = (u) =>
    u < 2.5 ? 1.04 * (u - 3) - 0.26 : -(1.04 / 3) * (4 - u) ** 2;
  const x = t < 4 ? travel(t) : t > 12 ? -travel(16 - t) : 0;
  const hip = new V(
    x,
    0.943 -
      0.051 * walk +
      0.046 * walk * cos(phase) ** 2 -
      0.433 * sit -
      0.012 * pulse(5.32, 5.53, 5.54, 5.89),
    0.454 - 0.454 * sit,
  ).addScaledVector(right, 0.027 * cos(phase) * walk + 0.018 * loaded);
  const bones = [],
    lines = [];
  function bone(a, b, r = right) {
    const y = b.clone().sub(a).normalize(),
      z = r.clone().cross(y).normalize();
    bones.push(new M().makeBasis(y.clone().cross(z), y, z).setPosition(a));
    lines.push(a, b);
  }
  const spine = up
    .clone()
    .multiplyScalar(cos(lean))
    .addScaledVector(front, sin(lean));
  const neck = hip.clone().addScaledVector(spine, 0.555 + 0.005 * sin(t * 3));
  bone(hip, neck);
  const glance =
    -0.74 * pulse(2.58, 3.27, 3.38, 4.05) +
    0.51 * pulse(6.36, 7.6, 8.1, 9.22) -
    0.33 * pulse(8.8, 9.92, 10.1, 10.86) +
    0.64 * pulse(11.96, 12.52, 12.6, 13.28);
  const pitch =
    0.54 * lean +
    0.18 * pulse(3.28, 4.08, 4.63, 5.4) -
    0.12 * pulse(6.15, 7.2, 9.4, 10.4);
  const headRight = right.clone().applyAxisAngle(up, glance);
  bone(
    neck,
    neck
      .clone()
      .addScaledVector(up, 0.25 * cos(pitch))
      .addScaledVector(headRight.clone().cross(up), 0.25 * sin(pitch)),
    headRight,
  );
  for (const s of [-1, 1]) {
    // Each foot stays in world space during support. Swing between the two successive planted positions.
    const u = t < 8 ? t : 16 - t,
      mirror = t < 8 ? 1 : -1;
    const side = s * mirror;
    const contact = side === 1 ? 3 : 2.5;
    const cycle = Math.floor(u - contact - 0.25);
    const time = contact + cycle;
    const f = Math.min(1, 2 * (u - time - 0.25));
    const blend = f * f * (3 - 2 * f);
    const step = (k) =>
      k > contact
        ? new V(0.112 * side, 0.079, 0.454 + s * 0.026)
        : new V(travel(k), 0.079, 0.454 - s * 0.108);
    const foot = step(time).lerp(step(time + 1), blend);
    if (time <= contact) foot.y += 0.091 * sin(PI * f) ** 2;
    foot.x *= mirror;
    const fa =
      (PI / 2) *
        (1 - (u - contact - 0.25 <= 0 ? 0 : u >= contact + 0.75 ? 1 : blend)) +
      0.06 * s;
    const fr = new V(cos(fa), 0, -sin(fa));
    const h = hip.clone().addScaledVector(right, 0.099 * s);
    const axis = foot.clone().sub(h),
      len = axis.length();
    axis.normalize();
    const knee = h
      .clone()
      .lerp(foot, 0.5)
      .addScaledVector(
        axis.clone().cross(right).normalize(),
        sqrt(Math.max(0, 0.435 ** 2 - len ** 2 / 4)),
      );
    bone(knee, h);
    bone(foot, knee);
    bone(foot, foot.clone().addScaledVector(up, 0.08), fr);
    const shoulder = neck
      .clone()
      .addScaledVector(spine, -0.076)
      .addScaledVector(right, s * 0.204);
    const swing = s * 0.106 * sin(phase) * walk;
    const elbow = shoulder
      .clone()
      .addScaledVector(right, s * (0.044 + 0.032 * sit))
      .addScaledVector(front, swing - 0.055 - 0.122 * lean + 0.042 * sit)
      .addScaledVector(up, -0.292 + 0.025 * walk * cos(phase) ** 2);
    const rest = pulse(4.38, 5.7, 11.12, 12.04);
    const wrist = elbow
      .clone()
      .addScaledVector(front, 0.088 + swing + 0.154 * rest)
      .addScaledVector(up, -0.25 + rest * 0.171 + Math.max(0, swing) * 0.65)
      .addScaledVector(right, -s * (0.024 + 0.086 * rest));
    bone(elbow, shoulder);
    bone(wrist, elbow);
  }
  return { bones, lines, hip };
}
