import type {
  Scene,
  PerspectiveCamera,
  DirectionalLight,
  HemisphereLight,
} from "three";
export function waterfront(
  scene: Scene,
  camera: PerspectiveCamera,
  sun: DirectionalLight,
  ambient: HemisphereLight,
  full?: boolean,
): { frame: (dt: number) => void; hour: () => number; active: () => boolean };
