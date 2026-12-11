// Studio stage shared by the live showcase and the still renderer: soft environment light, one shadow-casting key
// light and an invisible floor that only catches the shadow (the page background shows through).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type Stage = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  turntable: THREE.Group;
  setModel: (model: THREE.Object3D) => void;
  resize: (width: number, height: number) => void;
  render: () => void;
  dispose: () => void;
};

export function createStage(canvas: HTMLCanvasElement, opts: { pixelRatio?: number; preserve?: boolean } = {}): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: opts.preserve ?? false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(opts.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.62;

  const key = new THREE.DirectionalLight('#fff1dd', 2.1);
  key.position.set(1.4, 6.2, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.8, bottom: -2.4, near: 0.5, far: 14 });
  scene.add(key);
  const rim = new THREE.DirectionalLight('#dbe6ff', 0.7);
  rim.position.set(-3.5, 2.4, -2.5);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.13 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  const turntable = new THREE.Group();
  scene.add(turntable);

  let radius = 1;
  let centreY = 0.5;
  let halfHeight = 0.5;

  /** Distance that keeps the whole model in view at any angle of the turntable. */
  const frame = () => {
    const vfov = (camera.fov * Math.PI) / 180;
    const needH = halfHeight + radius * 0.3;
    const needW = radius;
    const dist = Math.max(needH / Math.tan(vfov / 2), needW / (Math.tan(vfov / 2) * camera.aspect)) * 1.06 + radius * 0.55;
    const elevation = 0.27;
    camera.position.set(0, centreY + Math.sin(elevation) * dist, Math.cos(elevation) * dist);
    camera.lookAt(0, centreY * 0.94, 0);
  };

  return {
    renderer,
    scene,
    camera,
    turntable,
    setModel(model) {
      turntable.clear();
      turntable.add(model);
      const b = new THREE.Box3().setFromObject(model);
      const size = b.getSize(new THREE.Vector3());
      radius = Math.hypot(size.x, size.z) / 2;
      halfHeight = size.y / 2;
      centreY = size.y / 2;
      frame();
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      frame();
    },
    render() {
      renderer.render(scene, camera);
    },
    dispose() {
      env.dispose();
      pmrem.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      renderer.dispose();
    },
  };
}
