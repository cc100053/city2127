import { chrome, paint, trim, warm } from './cityRig.ts';

// One set per B3 instance. The city bake preserves material references, so
// a clock change needs neither new batches nor extra lights in the city.
export function fujiLighting() {
  const shell = chrome.clone();
  shell.roughness = 0.22;
  shell.metalness = 0.78;
  shell.clearcoat = 0;
  const strip = warm.clone();
  const cove = paint('#52616b');
  cove.emissive.set('#ffcf91');
  const oak = paint('#b37b52', 0.65);
  oak.emissive.set('#ffc088');
  const studio = paint('#52616b');
  studio.emissive.set('#76baff');
  const guide = trim.clone();
  guide.emissive.set('#b6e1ff');
  const shop = paint('#b17c52');
  shop.emissive.set('#ffb36a');
  const balcony = paint('#aebac2', 0.42, 0.28);
  balcony.emissive.set('#ffc287');

  function update(night: number) {
    shell.envMapIntensity = 0.82 - 0.63 * night;
    strip.emissiveIntensity = 0.35 + 1.35 * night;
    cove.emissiveIntensity = 0.82 * night;
    oak.emissiveIntensity = 0.09 + 0.42 * night;
    studio.emissiveIntensity = 0.46 * night;
    guide.emissiveIntensity = 0.42 * night;
    shop.emissiveIntensity = 0.54 * night;
    balcony.emissiveIntensity = 0.52 * night;
  }
  return { shell, strip, cove, oak, studio, guide, shop, balcony, update };
}

export type FujiLighting = ReturnType<typeof fujiLighting>;
