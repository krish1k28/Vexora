import * as THREE from 'three';

let cachedBlobTex: THREE.CanvasTexture | null = null;

export function getBlobShadowTexture(): THREE.CanvasTexture {
  if (cachedBlobTex) return cachedBlobTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(6, 10, 22, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 10, 22, 0.42)');
  grad.addColorStop(1, 'rgba(6, 10, 22, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedBlobTex = new THREE.CanvasTexture(canvas);
  return cachedBlobTex;
}

const blobGeo = new THREE.PlaneGeometry(3.1, 5.4);
blobGeo.rotateX(-Math.PI / 2);

export function createVehicleBlobShadow(scaleX = 1, scaleZ = 1): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getBlobShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  const mesh = new THREE.Mesh(blobGeo, mat);
  mesh.scale.set(scaleX, 1, scaleZ);
  mesh.position.y = 0.06;
  return mesh;
}

export interface TrafficEntity {
  root: THREE.Group;
  blobShadow: THREE.Mesh;
  trackT: number;
  lateral: number;
  baseLane: number;
  speed: number;
  nearMissCooldown: number;
  hitCooldown: number;
  spinTimer: number;
  worldPos: THREE.Vector3;
}

export interface InterceptorEntity {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  blobShadow: THREE.Mesh;
  redLight: THREE.MeshStandardMaterial;
  blueLight: THREE.MeshStandardMaterial;
  trackT: number;
  lateral: number;
  lateralVel: number;
  speed: number;
  active: boolean;
  spinOutTimer: number;
  visualYaw: number;
  hitCooldown: number;
  worldPos: THREE.Vector3;
}

const TRAFFIC_COLORS = [0xf8fafc, 0xf59e0b, 0x38bdf8, 0xf472b6, 0x94a3b8, 0x34d399, 0xfb7185, 0xfde047];

export function createTrafficCar(template: THREE.Group | null, index: number): THREE.Group {
  let model: THREE.Group;
  const col = TRAFFIC_COLORS[index % TRAFFIC_COLORS.length];
  if (template) {
    model = template.clone(true);
    model.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const orig = m.material as THREE.MeshStandardMaterial;
      if (orig && orig.name && orig.name.startsWith('TrafficPaint')) {
        const cloned = orig.clone();
        cloned.color.setHex(col);
        m.material = cloned;
      }
    });
  } else {
    model = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.1, 4.2),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.4 })
    );
    body.position.y = 0.72;
    model.add(body);
  }
  model.scale.setScalar(1.04);
  return model;
}

export function createInterceptorUnit(coupeTemplate: THREE.Group | null): {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  blobShadow: THREE.Mesh;
  redLight: THREE.MeshStandardMaterial;
  blueLight: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();

  let chassis: THREE.Group;
  if (coupeTemplate) {
    chassis = coupeTemplate.clone(true);
    chassis.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const orig = m.material as THREE.MeshStandardMaterial;
      if (!orig) return;
      const mat = orig.clone();
      if (mat.name.startsWith('PrimaryPaint')) {
        mat.color.setHex(0x0f172a);
        mat.metalness = 0.75;
        mat.roughness = 0.16;
      } else if (mat.name.startsWith('SecondaryPaint')) {
        mat.color.setHex(0xf8fafc);
      } else if (mat.name.startsWith('NeonTrim')) {
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x0284c7);
        mat.emissiveIntensity = 2.0;
      }
      m.material = mat;
    });
    chassis.scale.setScalar(1.1);
  } else {
    chassis = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.9, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.7 })
    );
    box.position.y = 0.65;
    chassis.add(box);
  }
  bodyPivot.add(chassis);

  // Sleek Roof Siren Lightbar (flashing Red & Blue LEDs!)
  const barMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.2 });
  const redLight = new THREE.MeshStandardMaterial({
    color: 0xff1e3c,
    emissive: 0xff1e3c,
    emissiveIntensity: 3.5,
    roughness: 0.1,
  });
  const blueLight = new THREE.MeshStandardMaterial({
    color: 0x00a2ff,
    emissive: 0x00a2ff,
    emissiveIntensity: 3.5,
    roughness: 0.1,
  });

  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.11, 0.26), barMat);
  barBase.position.set(0, 1.46, 0.35);
  bodyPivot.add(barBase);

  const leftRed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.15, 0.28), redLight);
  leftRed.position.set(-0.32, 1.52, 0.35);
  bodyPivot.add(leftRed);

  const rightBlue = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.15, 0.28), blueLight);
  rightBlue.position.set(0.32, 1.52, 0.35);
  bodyPivot.add(rightBlue);

  // Front interceptor push-bar
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.22), barMat);
  pushBar.position.set(0, 0.5, -2.35);
  bodyPivot.add(pushBar);

  const blobShadow = createVehicleBlobShadow(1.06, 1.08);
  root.add(blobShadow);
  root.add(bodyPivot);

  return { root, bodyPivot, blobShadow, redLight, blueLight };
}
