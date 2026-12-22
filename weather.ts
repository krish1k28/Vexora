import * as THREE from 'three';
import { WeatherPhase } from './types';

interface WeatherPreset {
  bgColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunOffset: THREE.Vector3;
  skyTint: THREE.Color;
  roadRoughness: number;
  roadMetalness: number;
  headlightOpacity: number;
  rainOpacity: number;
}

// Sun-drenched coastal golden hour -> Coral sunset -> Crisp Neon Night -> Tropical Night Storm
const PRESETS: Record<WeatherPhase, WeatherPreset> = {
  afternoon: {
    bgColor: new THREE.Color(0x2d6aa3),
    fogColor: new THREE.Color(0xdf9b7a),
    fogDensity: 0.00092,
    hemiSky: new THREE.Color(0xffe9c8),
    hemiGround: new THREE.Color(0x274c6b),
    hemiIntensity: 1.95,
    sunColor: new THREE.Color(0xffdfa8),
    sunIntensity: 3.1,
    sunOffset: new THREE.Vector3(65, 78, -55),
    skyTint: new THREE.Color(0xffffff),
    roadRoughness: 0.62,
    roadMetalness: 0.14,
    headlightOpacity: 0.0,
    rainOpacity: 0.0,
  },
  sunset: {
    bgColor: new THREE.Color(0x522154),
    fogColor: new THREE.Color(0xb34b6d),
    fogDensity: 0.00125,
    hemiSky: new THREE.Color(0xffa77b),
    hemiGround: new THREE.Color(0x2b1d4e),
    hemiIntensity: 1.75,
    sunColor: new THREE.Color(0xff6b3d),
    sunIntensity: 2.8,
    sunOffset: new THREE.Vector3(-90, 32, -55),
    skyTint: new THREE.Color(0xff9b78),
    roadRoughness: 0.44,
    roadMetalness: 0.28,
    headlightOpacity: 0.18,
    rainOpacity: 0.0,
  },
  neon_night: {
    bgColor: new THREE.Color(0x0b102b),
    fogColor: new THREE.Color(0x1b1546),
    fogDensity: 0.00122,
    hemiSky: new THREE.Color(0x88b4ff),
    hemiGround: new THREE.Color(0x2e1a5e),
    hemiIntensity: 1.48,
    sunColor: new THREE.Color(0xb8d4ff),
    sunIntensity: 1.9,
    sunOffset: new THREE.Vector3(-45, 75, -75),
    skyTint: new THREE.Color(0x3a4080),
    roadRoughness: 0.34,
    roadMetalness: 0.44,
    headlightOpacity: 0.38,
    rainOpacity: 0.0,
  },
  thunderstorm: {
    bgColor: new THREE.Color(0x0c142c),
    fogColor: new THREE.Color(0x182348),
    fogDensity: 0.00155,
    hemiSky: new THREE.Color(0x7ca7e8),
    hemiGround: new THREE.Color(0x1f2852),
    hemiIntensity: 1.32,
    sunColor: new THREE.Color(0x9ec5ff),
    sunIntensity: 1.75,
    sunOffset: new THREE.Vector3(35, 85, -60),
    skyTint: new THREE.Color(0x3a4d82),
    roadRoughness: 0.18,
    roadMetalness: 0.62,
    headlightOpacity: 0.42,
    rainOpacity: 0.62,
  },
};

const FLASH_BG = new THREE.Color(0xcbdcff);
const FLASH_WHITE = new THREE.Color(0xffffff);

export class WeatherSystem {
  public currentPhase: WeatherPhase = 'afternoon';
  private targetPhase: WeatherPhase = 'afternoon';

  private scene: THREE.Scene;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private skyMat: THREE.MeshBasicMaterial | null = null;
  private roadMat: THREE.MeshStandardMaterial | null = null;

  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private readonly maxRainCount = 300;
  private activeRainCount = 300;

  private lightningCooldown = 3.5;
  public lightningFlash = 0;

  public currentSunOffset = new THREE.Vector3(65, 78, -55);
  public currentHeadlightOpacity = 0;

  constructor(
    scene: THREE.Scene,
    hemiLight: THREE.HemisphereLight,
    sunLight: THREE.DirectionalLight
  ) {
    this.scene = scene;
    this.hemiLight = hemiLight;
    this.sunLight = sunLight;

    this.rainPositions = new Float32Array(this.maxRainCount * 6);
    for (let i = 0; i < this.maxRainCount; i++) {
      this.resetRainDrop(i, 0, 0, 0);
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xa5d8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  public setPerformanceMode(perf: boolean): void {
    this.setQuality(perf ? 'performance' : 'high');
  }

  public setQuality(quality: 'high' | 'performance' | 'ultra_low'): void {
    this.activeRainCount = quality === 'ultra_low' ? 50 : quality === 'performance' ? 110 : this.maxRainCount;
    this.rainLines.geometry.setDrawRange(0, this.activeRainCount * 2);
  }

  public bindMaterials(skyMat: THREE.MeshBasicMaterial | null, roadMat: THREE.MeshStandardMaterial | null): void {
    this.skyMat = skyMat;
    this.roadMat = roadMat;
  }

  public setPhase(phase: WeatherPhase, instant = false): void {
    this.targetPhase = phase;
    this.currentPhase = phase;
    if (instant) {
      this.applyInstant(PRESETS[phase]);
    }
  }

  public getPhaseForLap(lap: number): WeatherPhase {
    if (lap <= 1) return 'afternoon';
    if (lap === 2) return 'sunset';
    return 'thunderstorm';
  }

  private applyInstant(p: WeatherPreset): void {
    (this.scene.background as THREE.Color).copy(p.bgColor);
    const fog = this.scene.fog as THREE.FogExp2;
    if (fog) {
      fog.color.copy(p.fogColor);
      fog.density = p.fogDensity;
    }
    this.hemiLight.color.copy(p.hemiSky);
    this.hemiLight.groundColor.copy(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.sunLight.color.copy(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.currentSunOffset.copy(p.sunOffset);
    if (this.skyMat) this.skyMat.color.copy(p.skyTint);
    if (this.roadMat) {
      this.roadMat.roughness = p.roadRoughness;
      this.roadMat.metalness = p.roadMetalness;
    }
    this.currentHeadlightOpacity = p.headlightOpacity;
    this.rainMat.opacity = p.rainOpacity;
    this.rainLines.visible = p.rainOpacity > 0.02;
  }

  private resetRainDrop(i: number, cx: number, cy: number, cz: number): void {
    const idx = i * 6;
    const x = cx + (Math.random() - 0.5) * 62;
    const y = cy + Math.random() * 34 - 4;
    const z = cz + (Math.random() - 0.5) * 62;
    this.rainPositions[idx] = x;
    this.rainPositions[idx + 1] = y;
    this.rainPositions[idx + 2] = z;
    this.rainPositions[idx + 3] = x - 0.35;
    this.rainPositions[idx + 4] = y - 2.4;
    this.rainPositions[idx + 5] = z - 0.25;
  }

  public update(dt: number, focusPos: THREE.Vector3, onThunder?: () => void): void {
    const target = PRESETS[this.targetPhase];
    const k = Math.min(1, dt * 1.4);

    if (this.targetPhase === 'thunderstorm') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 3.2 + Math.random() * 4.5;
        this.lightningFlash = 1.0;
        if (onThunder) onThunder();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }

    const bg = this.scene.background as THREE.Color;
    bg.lerp(target.bgColor, k);
    if (this.lightningFlash > 0.05) {
      bg.lerp(FLASH_BG, this.lightningFlash * 0.65);
    }

    const fog = this.scene.fog as THREE.FogExp2;
    if (fog) {
      fog.color.lerp(target.fogColor, k);
      fog.density = THREE.MathUtils.lerp(fog.density, target.fogDensity, k);
    }

    this.hemiLight.color.lerp(target.hemiSky, k);
    this.hemiLight.groundColor.lerp(target.hemiGround, k);
    this.hemiLight.intensity =
      THREE.MathUtils.lerp(this.hemiLight.intensity, target.hemiIntensity, k) +
      this.lightningFlash * 2.2;

    this.sunLight.color.lerp(target.sunColor, k);
    this.sunLight.intensity =
      THREE.MathUtils.lerp(this.sunLight.intensity, target.sunIntensity, k) +
      this.lightningFlash * 3.5;

    this.currentSunOffset.lerp(target.sunOffset, k);

    if (this.skyMat) {
      this.skyMat.color.lerp(target.skyTint, k);
      if (this.lightningFlash > 0.05) {
        this.skyMat.color.lerp(FLASH_WHITE, this.lightningFlash * 0.6);
      }
    }

    if (this.roadMat) {
      this.roadMat.roughness = THREE.MathUtils.lerp(this.roadMat.roughness, target.roadRoughness, k);
      this.roadMat.metalness = THREE.MathUtils.lerp(this.roadMat.metalness, target.roadMetalness, k);
    }

    this.currentHeadlightOpacity = THREE.MathUtils.lerp(
      this.currentHeadlightOpacity,
      target.headlightOpacity,
      k
    );

    this.rainMat.opacity = THREE.MathUtils.lerp(this.rainMat.opacity, target.rainOpacity, k);
    this.rainLines.visible = this.rainMat.opacity > 0.02;

    if (this.rainLines.visible) {
      const fallSpeed = 58 * dt;
      for (let i = 0; i < this.activeRainCount; i++) {
        const idx = i * 6;
        this.rainPositions[idx] -= 6 * dt;
        this.rainPositions[idx + 1] -= fallSpeed;
        this.rainPositions[idx + 3] -= 6 * dt;
        this.rainPositions[idx + 4] -= fallSpeed;

        const dx = this.rainPositions[idx] - focusPos.x;
        const dy = this.rainPositions[idx + 1] - focusPos.y;
        const dz = this.rainPositions[idx + 2] - focusPos.z;
        if (dy < -10 || Math.abs(dx) > 36 || Math.abs(dz) > 36) {
          this.resetRainDrop(i, focusPos.x, focusPos.y + 18, focusPos.z);
        }
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
