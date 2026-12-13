import { Vector3 as V, Matrix4 as M } from "three";
export const duration = 16,
  seat = 0.425;
const { sin, cos, PI, sqrt } = Math;
// Preserve the bench and sole heights. Shorten the thigh more than the shin
// so the knee clears the seat edge while both feet stay planted.
export const body = {
  thigh: 0.32,
  shin: 0.388,
  torso: 0.735,
  arms: 0.735,
  head: 1.12,
};
const { thigh, shin, torso, arms } = body;
const standing = 0.079 + thigh + shin - 0.007;
const up = new V(0, 1, 0);
export function pose(t, seatHeight = seat, v4 = false) {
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
    u < 2.5 ? 0.84 * (u - 3) - 0.21 : -(0.84 / 3) * (4 - u) ** 2;
  const x = t < 4 ? travel(t) : t > 12 ? -travel(16 - t) : 0;
  const hip = new V(
    x,
    standing -
      0.043 * walk +
      0.037 * walk * cos(phase) ** 2 -
      (standing - seatHeight - 0.092) * sit -
      0.006 * pulse(5.32, 5.53, 5.54, 5.89),
    0.454 - 0.343 * sit,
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
  const neck = hip
    .clone()
    .addScaledVector(spine, 0.555 * torso + 0.005 * sin(t * 3));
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
    if (time <= contact) foot.y += 0.074 * sin(PI * f) ** 2;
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
    const along = (thigh ** 2 - shin ** 2 + len ** 2) / (2 * len);
    const knee = h
      .clone()
      .addScaledVector(axis, along)
      .addScaledVector(
        axis.clone().cross(right).normalize(),
        sqrt(Math.max(0, thigh ** 2 - along ** 2)),
      );
    bone(knee, h);
    bone(foot, knee);
    bone(foot, foot.clone().addScaledVector(up, 0.08), fr);
    const shoulder = neck
      .clone()
      .addScaledVector(spine, -0.076 * torso)
      .addScaledVector(right, s * 0.204);
    // Rotate constant length segments. Forearm trails the upper arm in the stride.
    const rest = pulse(
      4.21 + s * 0.075,
      5.49 + s * 0.035,
      10.97 + s * 0.06,
      12.12 + s * 0.07,
    );
    // A small weight shift follows the glance. Keep the wrists on separate knees.
    const settle = v4 ? pulse(5.5, 6.22, 10.48, 11.1) : 0;
    const shift = v4 ? pulse(6.7, 7.9, 8.5, 9.8) : 0;
    const upper =
      -0.13 + s * 0.34 * sin(phase) * walk - 0.41 * lean + 0.16 * rest + settle * (0.06 + s * 0.055);
    const lower =
      0.205 +
      s * 0.34 * sin(phase - 0.24) * walk +
      1.29 * rest +
      0.025 * rest * s - settle * (0.09 + s * 0.04) + shift * s * 0.055;
    function reach(start, length, angle, spread) {
      const span = length * cos(spread);
      return start
        .clone()
        .addScaledVector(right, s * length * sin(spread))
        .addScaledVector(front, span * sin(angle))
        .addScaledVector(up, -span * cos(angle));
    }
    const elbow = reach(shoulder, 0.302 * arms, upper, 0.115 + 0.052 * rest);
    const wrist = reach(elbow, 0.268 * arms, lower, -0.06 - 0.39 * rest + shift * s * 0.085);
    bone(elbow, shoulder);
    bone(wrist, elbow);
  }
  return { bones, lines, hip };
}
