import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AudioSystem } from './audio';
import { buildCarBodykit, buildUnderglowMesh, getCarById } from './cars';
import { ACHIEVEMENTS, ChallengeMetric, generateRaceChallenges, RaceChallenge } from './challenges';
import {
  createInterceptorUnit,
  createTrafficCar,
  createVehicleBlobShadow,
  InterceptorEntity,
  TrafficEntity,
} from './coastalEntities';
import { getDifficultyTier } from './difficulty';
import {
  buildModularPartsGroup,
  buildMorphVisuals,
  computePartStats,
  ComputedVehicleStats,
  DEFAULT_LOADOUT,
  MorphVisuals,
} from './garageParts';
import { HudController } from './hud';
import { ParticleSystem } from './particles';
import {
  createDefaultAssists,
  createDefaultCustomTrack,
  DEFAULT_AUDIO_VOLUMES,
  isMobileDevice,
  loadPlayerSave,
  registerAutoSave,
  sanitizeCustomTrack,
  savePlayerData,
  setTouchControls,
} from './platform';
import {
  applyCustomColorsToChassis,
  applyRainbowOverride,
  applySkinToChassis,
  getSkinById,
  setBrakeLightGlow,
} from './skins';
import {
  appendTrackSegment,
  autoCloseLoopWaypoints,
  createBlankStarterWaypoints,
  createScratchFrame,
  generateRandomWaypoints,
  mirrorWaypoints,
  PRESET_TRACK_SHAPES,
  reverseWaypoints,
  scaleWaypoints,
  smoothWaypoints,
  TrackFrame,
  TrackSystem,
} from './track';
import { SocialManager, TrackWorldEntry } from './social';
import {
  AssistSettings,
  AudioVolumes,
  CameraMode,
  CustomTrackConfig,
  CustomTrackPieceType,
  CustomTrackShape,
  GameMode,
  GameScreen,
  GameSnapshot,
  GaragePartSlot,
  GhostFrame,
  GraphicsQuality,
  InputState,
  ItemType,
  MorphState,
  PhotoFilter,
  PlayerSaveData,
  PodiumAward,
  RaceFeedItem,
  RacerPalette,
  RacerTelemetry,
  RadioStation,
  TrackSegmentPreset,
  TrackSurfaceType,
  TrackWidthPreset,
  WeatherPhase,
  WeatherSelection,
} from './types';
import { WeatherSystem } from './weather';

const RACER_PALETTES: RacerPalette[] = [
  { id: 'player', name: 'SOLARIS', primary: 0x00d9ff, secondary: 0x111827, neon: 0x00ffff, cssColor: '#00d9ff', isPlayer: true, aiSkill: 1.0 },
  { id: 'ai_1', name: 'VEXA', primary: 0xff2a6d, secondary: 0x1e1b4b, neon: 0xff5599, cssColor: '#ff2a6d', isPlayer: false, aiSkill: 0.99 },
  { id: 'ai_2', name: 'KAIRO', primary: 0x10b981, secondary: 0x0f172a, neon: 0x34f5c5, cssColor: '#10b981', isPlayer: false, aiSkill: 0.96 },
  { id: 'ai_3', name: 'SIENNA', primary: 0xff7b2b, secondary: 0xffffff, neon: 0xffb703, cssColor: '#ff7b2b', isPlayer: false, aiSkill: 0.94 },
  { id: 'ai_4', name: 'DRIFT-X', primary: 0xa855f7, secondary: 0x0f172a, neon: 0xd8b4fe, cssColor: '#a855f7', isPlayer: false, aiSkill: 0.92 },
  { id: 'ai_5', name: 'VALEN', primary: 0x3b82f6, secondary: 0xf8fafc, neon: 0x60a5fa, cssColor: '#3b82f6', isPlayer: false, aiSkill: 0.90 },
  { id: 'ai_6', name: 'MIRA', primary: 0xf43f5e, secondary: 0x1e293b, neon: 0xfda4af, cssColor: '#f43f5e', isPlayer: false, aiSkill: 0.88 },
  { id: 'ai_7', name: 'ORION', primary: 0xfacc15, secondary: 0x1e293b, neon: 0xfde047, cssColor: '#facc15', isPlayer: false, aiSkill: 0.85 },
];

const JUGGERNAUT_PALETTE: RacerPalette = {
  id: 'juggernaut',
  name: 'ENFORCER RIG',
  primary: 0xb91c1c,
  secondary: 0x111827,
  neon: 0xff2a3c,
  cssColor: '#ef4444',
  isPlayer: false,
  isJuggernaut: true,
  aiSkill: 1.08,
};

const PLACEMENT_REWARDS = [150, 110, 80, 60, 45, 35, 25, 15];

interface RacerEntity {
  palette: RacerPalette;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  chassisModel: THREE.Group;
  blobShadow: THREE.Mesh;
  underglowMesh: THREE.Mesh | null;
  bodykitGroup: THREE.Group | null;
  nemesisCrown: THREE.Mesh | null;
  isNemesis: boolean;
  eliminated: boolean;
  wheels: THREE.Object3D[];
  frontWheels: THREE.Object3D[];
  partsGroup: THREE.Group | null;
  morphVisuals: MorphVisuals;
  headlightBeams: THREE.Mesh[];
  orbitGroup: THREE.Group;
  orbitMeshes: THREE.Mesh[];
  dizzyGroup: THREE.Group;
  trackT: number;
  lateral: number;
  lateralVel: number;
  speed: number;
  maxSpeed: number;
  lap: number;
  totalProgress: number;
  position: number;
  drifting: boolean;
  driftDir: number;
  driftTime: number;
  driftTier: 0 | 1 | 2 | 3;
  boostTimer: number;
  boostBonus: number;
  spinOutTimer: number;
  wobbleTimer: number;
  invulnTimer: number;
  hyperStarTimer: number;
  wasHyperStar: boolean;
  empTimer: number;
  slipstreamTimer: number;
  coinsCollected: number;
  hopHeight: number;
  hopVel: number;
  airborne: boolean;
  stuntRoll: number;
  stuntPitch: number;
  stuntAccumAngle: number;
  stuntCount: number;
  morphState: MorphState;
  morphTimer: number;
  visualYaw: number;
  visualRoll: number;
  suspensionPitch: number;
  steerVisual: number;
  heldItem: ItemType;
  itemCharges: number;
  rouletteTimer: number;
  orbitingBricks: number;
  finished: boolean;
  finishTime: number;
  wrecked: boolean;
  aiTargetLane: number;
  aiLaneTimer: number;
  aiItemCooldown: number;
  worldPos: THREE.Vector3;
}

interface ItemCrateEntity {
  t: number;
  lateral: number;
  mesh: THREE.Group;
  active: boolean;
  respawnTimer: number;
  phase: number;
}

interface GoldTokenEntity {
  instanceIndex: number;
  t: number;
  lateral: number;
  active: boolean;
  respawnTimer: number;
  phase: number;
  worldPos: THREE.Vector3;
}

interface SpinningBladeEntity {
  t: number;
  amplitude: number;
  speed: number;
  phase: number;
  lateral: number;
  mesh: THREE.Group;
  slotMesh: THREE.Mesh;
  worldPos: THREE.Vector3;
}

interface HomingBrickEntity {
  ownerId: string;
  targetId: string | null;
  homing: boolean;
  trackT: number;
  lateral: number;
  speed: number;
  life: number;
  mesh: THREE.Group;
  worldPos: THREE.Vector3;
}

interface TrapEntity {
  kind: 'slime' | 'oil';
  ownerId: string;
  trackT: number;
  lateral: number;
  age: number;
  life: number;
  mesh: THREE.Group;
  worldPos: THREE.Vector3;
}

interface EmpRingFx {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface GrappleFx {
  line: THREE.Line;
  owner: RacerEntity;
  targetRacer: RacerEntity | null;
  anchorPos: THREE.Vector3;
  timer: number;
}

export class RaceSimulation {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly audio: AudioSystem;
  public readonly hud: HudController;
  public readonly particles: ParticleSystem;
  public readonly weather: WeatherSystem;
  public readonly social = new SocialManager();

  private track!: TrackSystem;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private skyMat: THREE.MeshBasicMaterial | null = null;
  private asphaltTex: THREE.Texture | null = null;
  private archGlb: THREE.Group | null = null;
  private archInstance: THREE.Group | null = null;
  private racerGlb: THREE.Group | null = null;
  private trafficGlb: THREE.Group | null = null;
  private crateGlb: THREE.Group | null = null;
  private bladeGlb: THREE.Group | null = null;
  private brickTemplate: THREE.Group | null = null;

  private racers: RacerEntity[] = [];
  private crates: ItemCrateEntity[] = [];
  private goldTokens: GoldTokenEntity[] = [];
  private goldTokenInst: THREE.InstancedMesh | null = null;
  private blades: SpinningBladeEntity[] = [];
  private bricks: HomingBrickEntity[] = [];
  private brickPool: THREE.Group[] = [];
  private traps: TrapEntity[] = [];
  private slimePool: THREE.Group[] = [];
  private oilPool: THREE.Group[] = [];
  private empRings: EmpRingFx[] = [];
  private grappleFxs: GrappleFx[] = [];
  private trafficCars: TrafficEntity[] = [];
  private interceptors: InterceptorEntity[] = [];

  private slimeGeo = new THREE.CylinderGeometry(1.55, 1.85, 0.24, 8);
  private slimeMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: 0x65a30d,
    emissiveIntensity: 1.3,
    roughness: 0.22,
  });
  private oilGeo = new THREE.CylinderGeometry(2.1, 2.35, 0.08, 12);
  private oilMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x4c1d95,
    emissiveIntensity: 0.55,
    metalness: 0.88,
    roughness: 0.08,
  });

  // Zero-allocation scratch objects for 60fps mobile hot loops
  private readonly _frame: TrackFrame = createScratchFrame();
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _vecA = new THREE.Vector3();
  private readonly _vecB = new THREE.Vector3();
  private readonly _vecC = new THREE.Vector3();
  private readonly _tokenDummy = new THREE.Object3D();
  private readonly _scaleOne = new THREE.Vector3(1, 1, 1);
  private readonly _scaleEmp = new THREE.Vector3(0.68, 0.68, 0.68);
  private readonly _minimapDots: Array<{ x: number; z: number; color: string; isPlayer: boolean }> = [];
  private readonly _rearMirrorCache: Array<{ lateralNorm: number; distMeters: number; color: string; name: string }> = [];

  // HUD throttling (14Hz steady state, instant on discrete events) for huge lag reduction!
  private hudUpdateAccum = 0;
  private lastHudScreen: GameScreen = 'title';
  private lastHudCountdown = -1;
  private lastHudPaused = false;
  private simFrameCounter = 0;

  // Extended Game Mode state
  private grandPrixRaceIndex = 0; // 0, 1, 2 (3-race cup)
  private grandPrixPoints = 0;
  private driftScore = 0;
  private stuntScore = 0;
  private modeTimeRemaining: number | null = null;
  private activeTrackName = 'Solaris Bay Loop';

  public screen: GameScreen = 'title';
  public mode: GameMode = 'quick_race';
  private garageReturnScreen: 'title' | 'gameover' = 'title';
  public totalLaps = 3;
  private countdown = 3.2;
  private lastCountdownBeep = 4;
  private launchHoldTime = 0;
  private goGraceTimer = 0;
  private launchBoostAwarded = false;

  // Graphics Quality, Camera & Nitrous / Combo / Overdrive State
  public graphicsQuality: GraphicsQuality = 'auto';
  public effectiveQuality: 'high' | 'performance' | 'ultra_low' = isMobileDevice() ? 'ultra_low' : 'high';
  public cameraMode: CameraMode = 'chase';
  private fps = 60;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private lowFpsDuration = 0;
  private dynamicDprScale = 1.0;
  private frameCounter = 0;

  private nitrous = 35;
  private nitrousActive = false;
  private overdriveActive = false;
  private overdriveTimer = 0;
  private prevNitroInput = false;
  private lastNitroTapTime = -10;
  private prevHornInput = false;
  private hornCooldown = 0;
  private comboMultiplier = 1;
  private maxCombo = 1;
  private comboTimer = 0;
  private nearMissCount = 0;
  private takedownCount = 0;
  private topSpeedKmh = 0;
  private driftMeters = 0;
  private lapSplits: number[] = [];
  private raceFeed: RaceFeedItem[] = [];
  private feedSeq = 1;
  private podiumAwards: PodiumAward[] = [];
  private rearWarning: { text: string; danger: boolean } | null = null;
  private testedFromBuilder = false;
  private interceptorAlerted = false;

  // Heat / Wanted Level System (0..5 stars)
  private heatLevel = 0;
  private heatPoints = 0;
  private heatDecayTimer = 0;

  // Nemesis Rival System
  private nemesisId: string | null = null;
  private nemesisName: string | null = null;
  private nemesisDefeated = false;
  private nemesisReward = 0;

  // Elimination Mode
  private eliminationTimer = 22;
  private eliminatedCount = 0;

  // Time Trial & Ghost Racer
  private ghostRoot: THREE.Group | null = null;
  private activeGhostFrames: GhostFrame[] = [];
  private currentLapGhost: GhostFrame[] = [];
  private ghostRecordAccum = 0;
  private currentLapStartTime = 0;
  private bestLapTimeThisRace: number | null = null;
  private ghostDelta: number | null = null;

  // Daily / Race Challenges
  private challenges: RaceChallenge[] = [];
  private challengeReward = 0;
  private hitBladeThisRace = false;

  // Photo Mode
  public photoMode = false;
  public photoFilter: PhotoFilter = 'none';
  private photoOrbitYaw = 0.7;
  private photoOrbitPitch = 0.25;
  private photoZoom = 9.5;
  private photoTilt = 0;

  // Cat & Mouse state
  private playerHp = 3;
  private readonly maxPlayerHp = 3;

  // Slow-Motion Takedown Cam state
  private takedownCamTimer = 0;
  private takedownTargetPos = new THREE.Vector3();

  // Track Builder state (Undo/Redo, Snap-to-Grid, Lane Selector)
  public builderPieceType: CustomTrackPieceType = 'stunt_ramp';
  public builderSnapToGrid = true;
  public builderLateralLane: -1 | 0 | 1 = 0;
  private builderUndoStack: CustomTrackConfig[] = [];
  private builderRedoStack: CustomTrackConfig[] = [];
  private builderAngle = 0.6;
  private raycaster = new THREE.Raycaster();

  private raceTime = 0;
  private score = 0;
  private raceCoins = 0;
  private placementReward = 0;
  private playerStats: ComputedVehicleStats = computePartStats(DEFAULT_LOADOUT);
  private saveData: PlayerSaveData = {
    coins: 0,
    unlockedSkins: ['neon_striker'],
    equippedSkin: 'neon_striker',
    unlockedCars: ['solaris_gt'],
    equippedCar: 'solaris_gt',
    customPrimaryColor: null,
    customSecondaryColor: null,
    customUnderglowColor: 0x00ffff,
    equippedParts: { ...DEFAULT_LOADOUT },
    customTrack: createDefaultCustomTrack(),
    savedTracks: [],
    bestTime: null,
    bestLapTime: null,
    bestGhostFrames: [],
    racesCompleted: 0,
    difficultyTier: 3,
    weatherSelection: 'dynamic',
    graphicsQuality: 'auto',
    cameraMode: 'chase',
    radioStation: 'sunset_synthwave',
    audioVolumes: { ...DEFAULT_AUDIO_VOLUMES },
    assists: createDefaultAssists(),
    achievements: [],
    totalDriftMeters: 0,
    totalTakedowns: 0,
  };
  private previewSkinId = 'neon_striker';
  private previewCarId = 'solaris_gt';

  private titleAngle = 0;
  private garageAngle = 0.55;
  private cameraShake = 0;
  private currentFov = 64;
  private camPos = new THREE.Vector3(0, 22, 24);
  private camLook = new THREE.Vector3(0, 14, -10);
  private prevUseItem = false;
  private paused = false;
  private ready = false;
  private gridSeedOffset = 0;
  private manualWeatherOverride: WeatherPhase | null = null;

  constructor(canvas: HTMLCanvasElement, confettiCanvas: HTMLCanvasElement) {
    const mobile = isMobileDevice();
    this.effectiveQuality = mobile ? 'ultra_low' : 'high';
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !mobile,
      powerPreference: 'high-performance',
    });
    const maxDpr = mobile ? 0.85 : 1.75;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !mobile;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2d6aa3);
    this.scene.fog = new THREE.FogExp2(0xdf9b7a, 0.00092);

    const farClip = mobile ? 480 : 1300;
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / Math.max(1, window.innerHeight), 0.5, farClip);

    this.audio = new AudioSystem();
    this.hud = new HudController();
    this.particles = new ParticleSystem(this.scene, confettiCanvas);
    this.particles.setQuality(this.effectiveQuality);

    this.setupLights();
    this.weather = new WeatherSystem(this.scene, this.hemiLight, this.sunLight);
    this.weather.setQuality(this.effectiveQuality);

    void loadPlayerSave().then((loaded) => {
      this.saveData = loaded;
      this.previewSkinId = loaded.equippedSkin;
      this.previewCarId = loaded.equippedCar;
      this.playerStats = computePartStats(loaded.equippedParts);
      if (loaded.graphicsQuality) this.setGraphicsQuality(loaded.graphicsQuality, false);
      if (loaded.cameraMode) this.cameraMode = loaded.cameraMode;
      if (loaded.radioStation) this.audio.setRadioStation(loaded.radioStation);
      if (loaded.audioVolumes) this.audio.setVolumes(loaded.audioVolumes);
      this.applyEquippedSkinToPlayer();
      this.rebuildPlayerModularParts();
      const snap = this.getSnapshot();
      this.hud.refreshGarage(snap);
      this.hud.refreshTitleMeta(snap);
      this.hud.refreshSettings(snap);
    });

    registerAutoSave(() => this.saveData);
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0xffe9c8, 0x274c6b, 1.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfa8, 3.1);
    this.sunLight.position.set(65, 78, -55);
    this.sunLight.castShadow = this.effectiveQuality === 'high';
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Coastal magenta/turquoise rim fill
    const rim = new THREE.DirectionalLight(0xff6b9d, 1.1);
    rim.position.set(-90, 40, -120);
    this.scene.add(rim);
  }

  public async init(): Promise<void> {
    const texLoader = new THREE.TextureLoader();
    const gltfLoader = new GLTFLoader();

    const safeLoadTex = async (url: string): Promise<THREE.Texture | null> => {
      try {
        const tex = await texLoader.loadAsync(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      } catch {
        return null;
      }
    };

    const safeLoadGlb = async (url: string): Promise<THREE.Group | null> => {
      try {
        const gltf = await gltfLoader.loadAsync(url);
        return gltf.scene;
      } catch {
        return null;
      }
    };

    const [asphaltTex, skyTex, coupeGlb, trafficGlb, crateGlb, bladeGlb, brickGlb, archGlb] = await Promise.all([
      safeLoadTex('assets/textures/coastal_asphalt.png'),
      safeLoadTex('assets/textures/coastal_sky.png'),
      safeLoadGlb('assets/models/sports_coupe.glb'),
      safeLoadGlb('assets/models/traffic_cruiser.glb'),
      safeLoadGlb('assets/models/item_crate.glb'),
      safeLoadGlb('assets/models/spinning_blade.glb'),
      safeLoadGlb('assets/models/homing_brick.glb'),
      safeLoadGlb('assets/models/arch_gate.glb'),
      this.social.load(),
    ]);

    this.asphaltTex = asphaltTex;
    this.racerGlb = coupeGlb;
    this.trafficGlb = trafficGlb;
    this.crateGlb = crateGlb;
    this.bladeGlb = bladeGlb;
    this.archGlb = archGlb;
    this.brickTemplate = brickGlb || this.createFallbackBrick();

    this.initPools();
    this.buildSkyDome(skyTex);
    this.rebuildTrack(false);
    this.spawnRacersForMode('quick_race');
    this.spawnTrafficAndInterceptors();
    this.resetGrid();

    this.hud.bindGarageActions(
      (skinId) => this.previewSkin(skinId),
      (skinId) => this.selectOrBuySkin(skinId),
      (carId) => this.previewCar(carId),
      (carId) => this.selectOrBuyCar(carId),
      (kind, hex) => this.setCustomPaint(kind, hex),
      (slot, partId) => this.equipPart(slot, partId),
      () => this.closeGarage(),
      () => this.revGarageCar(),
      () => this.testDriveGarageCar()
    );

    this.hud.bindTrackBuilderActions({
      onSelectShape: (shape) => this.setCustomTrackShape(shape),
      onSelectPiece: (piece) => {
        this.builderPieceType = piece;
        this.audio.playUiClick();
      },
      onAddSegment: (seg) => this.addBuilderSegment(seg),
      onAddNodeXZ: (x, z) => this.addBuilderNodeXZ(x, z),
      onAdjustLastNodeY: (dy) => this.adjustLastBuilderNodeY(dy),
      onFlattenLastNodeY: () => this.flattenLastBuilderNodeY(),
      onRemoveLastNode: () => this.removeLastBuilderNode(),
      onResetBlank: () => this.resetBuilderToBlank(),
      onAutoCloseLoop: () => this.autoCloseBuilderLoop(),
      onSmoothCurve: () => this.smoothBuilderCurve(),
      onReverseTrack: () => this.reverseBuilderTrack(),
      onMirrorTrack: () => this.mirrorBuilderTrack(),
      onScaleTrack: (factor) => this.scaleBuilderTrack(factor),
      onRandomizeTrack: () => this.randomizeBuilderTrack(),
      onAutoDecorate: () => this.autoDecorateBuilderTrack(),
      onSetLaps: (laps) => this.setBuilderLaps(laps),
      onPublishTrack: (name, desc, tag) => this.publishBuilderTrackToWorld(name, desc, tag),
      onToggleSnap: () => this.toggleBuilderSnap(),
      onSetLateralLane: (lane) => this.setBuilderLateralLane(lane),
      onSetWidth: (w) => this.setBuilderWidth(w),
      onSetSurface: (s) => this.setBuilderSurface(s),
      onSetBankBias: (b) => this.setBuilderBankBias(b),
      onSetTheme: (t) => this.setBuilderTheme(t),
      onExportJson: () => this.exportCustomTrackJson(),
      onImportJson: (json) => this.importCustomTrackJson(json),
      onSaveTrack: (name) => this.saveCurrentCustomTrack(name),
      onLoadTrack: (id) => this.loadSavedCustomTrack(id),
      onDeleteTrack: (id) => this.deleteSavedCustomTrack(id),
      onQuickAdd: () => this.quickAddBuilderPiece(),
      onUndo: () => this.undoBuilderState(),
      onRedo: () => this.redoBuilderState(),
      onClear: () => this.clearBuilderPieces(),
      onTestDrive: () => this.testDriveCustomTrack(),
      onClose: () => this.closeTrackBuilder(),
    });

    this.hud.bindSettingsActions({
      onSetQuality: (q) => this.setGraphicsQuality(q, true),
      onCycleCamera: () => this.cycleCameraMode(),
      onCycleRadio: () => this.cycleRadioStation(),
      onTogglePause: () => this.togglePause(),
      onTogglePhotoMode: () => this.togglePhotoMode(),
      onSetPhotoFilter: (f) => this.setPhotoFilter(f),
      onSetPhotoParams: (zoom, tilt) => this.setPhotoCameraParams(zoom, tilt),
      onPhotoSnap: () => this.audio.playPhotoShutter(),
      onSetAudioVolumes: (vols) => this.setAudioVolumes(vols),
      onSetAssists: (assists) => this.setAssists(assists),
      onTriggerHorn: () => this.triggerHorn(),
      onReturnToBuilder: () => {
        this.paused = false;
        this.photoMode = false;
        this.hud.setPauseVisible(false, this.getSnapshot());
        this.openTrackBuilder();
      },
      onRestart: () => {
        this.paused = false;
        this.photoMode = false;
        this.restartRace();
      },
    });

    this.applyGraphicsQualityToScene();
    this.ready = true;
    this.hud.refreshTitleMeta(this.getSnapshot());
    this.hud.refreshSettings(this.getSnapshot());
    this.updateCamera(0.016, true);
  }

  private initPools(): void {
    // Pre-allocate pooled brick projectile meshes (zero runtime clone/GC!)
    for (let i = 0; i < 8; i++) {
      const m = this.brickTemplate ? this.brickTemplate.clone(true) : this.createFallbackBrick();
      m.visible = false;
      this.scene.add(m);
      this.brickPool.push(m);
    }

    // Pre-allocate pooled slime & oil trap meshes
    const lumpGeo = new THREE.BoxGeometry(0.65, 0.45, 0.65);
    for (let i = 0; i < 8; i++) {
      const slimeGrp = new THREE.Group();
      slimeGrp.add(new THREE.Mesh(this.slimeGeo, this.slimeMat));
      const lump1 = new THREE.Mesh(lumpGeo, this.slimeMat);
      lump1.position.set(0.3, 0.22, -0.2);
      slimeGrp.add(lump1);
      slimeGrp.visible = false;
      this.scene.add(slimeGrp);
      this.slimePool.push(slimeGrp);

      const oilGrp = new THREE.Group();
      oilGrp.add(new THREE.Mesh(this.oilGeo, this.oilMat));
      const puddle2 = new THREE.Mesh(this.oilGeo, this.oilMat);
      puddle2.scale.set(0.65, 1, 0.85);
      puddle2.position.set(1.1, 0.01, 0.6);
      oilGrp.add(puddle2);
      oilGrp.visible = false;
      this.scene.add(oilGrp);
      this.oilPool.push(oilGrp);
    }
  }

  public setGraphicsQuality(quality: GraphicsQuality, persist = true): void {
    const prevLow = this.effectiveQuality !== 'high';
    this.graphicsQuality = quality;
    this.effectiveQuality =
      quality === 'auto' ? (isMobileDevice() ? 'ultra_low' : 'high') : quality;
    this.dynamicDprScale = 1.0;

    const ultra = this.effectiveQuality === 'ultra_low';
    const perf = this.effectiveQuality !== 'high';
    const maxDpr = ultra ? (isMobileDevice() ? 0.85 : 0.95) : perf ? 1.0 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = !perf;
    this.sunLight.castShadow = !perf;
    this.camera.far = ultra ? 560 : perf ? 860 : 1200;
    this.camera.updateProjectionMatrix();

    this.particles.setQuality(this.effectiveQuality);
    this.weather.setQuality(this.effectiveQuality);
    this.applyGraphicsQualityToScene();
    this.resize(window.innerWidth, window.innerHeight);

    if (this.ready && prevLow !== perf && this.track) {
      this.rebuildTrack(this.mode === 'custom_track' || this.screen === 'track_builder');
    }

    if (persist) {
      this.saveData.graphicsQuality = quality;
      savePlayerData(this.saveData);
      this.audio.playUiClick();
    }
    this.hud.refreshSettings(this.getSnapshot());
  }

  public setAudioVolumes(next: Partial<AudioVolumes>): void {
    this.audio.unlock();
    this.audio.setVolumes(next);
    this.saveData.audioVolumes = { ...this.audio.volumes };
    savePlayerData(this.saveData);
  }

  public setAssists(next: Partial<AssistSettings>): void {
    const cur = this.saveData.assists || createDefaultAssists();
    this.saveData.assists = { ...cur, ...next };
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.hud.refreshSettings(this.getSnapshot());
  }

  public pushFeedEvent(text: string, color = '#00f0ff'): void {
    this.raceFeed.unshift({ id: this.feedSeq++, text, color, age: 0 });
    if (this.raceFeed.length > 4) this.raceFeed.pop();
  }

  public unlockAchievement(id: string): void {
    if (!this.saveData.achievements) this.saveData.achievements = [];
    if (this.saveData.achievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.saveData.achievements.push(id);
    this.saveData.coins += 50;
    savePlayerData(this.saveData);
    this.audio.playAchievement();
    this.pushFeedEvent(`${def.icon} BADGE: ${def.title} (+50 ◈)`, '#ffe600');
    this.hud.showBanner(`${def.icon} ACHIEVEMENT: ${def.title}!`, '#ffe600', 1.7);
  }

  public triggerHorn(): void {
    if (this.hornCooldown > 0) return;
    this.hornCooldown = 0.65;
    this.audio.unlock();
    this.audio.playHorn();
    const p = this.getPlayer();
    if (p) {
      this.particles.burst(p.worldPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffe600, 8, 8, 0.7);
      // Startle any nearby rival!
      for (const other of this.racers) {
        if (other.palette.isPlayer || other.finished || other.eliminated) continue;
        if (other.worldPos.distanceTo(p.worldPos) < 16) {
          other.wobbleTimer = Math.max(other.wobbleTimer, 0.5);
          this.pushFeedEvent(`📣 HONKED AT ${other.palette.name}!`, '#ffe600');
          break;
        }
      }
    }
  }

  public revGarageCar(): void {
    this.audio.unlock();
    this.audio.playRevPreview();
    const p = this.getPlayer();
    if (p) {
      p.suspensionPitch = 0.08;
      this.emitExhaustFlame(p, true);
      this.particles.burst(p.worldPos.clone().add(new THREE.Vector3(0, 0.5, 2.2)), 0x38bdf8, 10, 9, 0.8);
    }
  }

  public testDriveGarageCar(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.startRace('time_trial');
  }

  private applyGraphicsQualityToScene(): void {
    const cast = this.effectiveQuality === 'high';
    const ultra = this.effectiveQuality === 'ultra_low';
    for (const r of this.racers) {
      r.chassisModel.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = cast;
      });
      r.blobShadow.visible = true;
      (r.blobShadow.material as THREE.MeshBasicMaterial).opacity = cast ? 0.52 : 0.78;
    }
    this.trafficCars.forEach((tc, idx) => {
      tc.root.visible = !ultra || idx % 2 === 0;
      (tc.blobShadow.material as THREE.MeshBasicMaterial).opacity = cast ? 0.45 : 0.74;
    });
    for (const ic of this.interceptors) {
      (ic.blobShadow.material as THREE.MeshBasicMaterial).opacity = cast ? 0.5 : 0.78;
    }
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'bumper', 'cinematic'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.saveData.cameraMode = this.cameraMode;
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    const labels: Record<CameraMode, string> = {
      chase: 'CAMERA: DYNAMIC CHASE',
      bumper: 'CAMERA: LOW BUMPER CAM',
      cinematic: 'CAMERA: CINEMATIC ACTION',
    };
    this.hud.showBanner(labels[this.cameraMode], '#00f0ff', 1.0);
    this.hud.refreshSettings(this.getSnapshot());
    return this.cameraMode;
  }

  public cycleRadioStation(): RadioStation {
    this.audio.unlock();
    const next = this.audio.cycleRadioStation();
    this.saveData.radioStation = next;
    savePlayerData(this.saveData);
    const labels: Record<RadioStation, string> = {
      sunset_synthwave: '📻 RADIO: SUNSET SYNTHWAVE',
      neon_drift: '📻 RADIO: NEON DRIFT (138 BPM)',
      coastal_bassline: '📻 RADIO: COASTAL BASSLINE',
      midnight_rush: '📻 RADIO: MIDNIGHT RUSH',
      off: '📻 RADIO: ENGINE ONLY',
    };
    this.hud.showBanner(labels[next], '#ff5e7e', 1.25);
    this.hud.refreshSettings(this.getSnapshot());
    return next;
  }

  public togglePause(): void {
    if (this.screen !== 'playing' && this.screen !== 'countdown') return;
    if (this.photoMode) {
      this.togglePhotoMode();
      return;
    }
    this.paused = !this.paused;
    this.audio.playUiClick();
    if (this.paused) {
      this.audio.updateEngine(0, false, 0, false);
    }
    this.hud.setPauseVisible(this.paused, this.getSnapshot());
  }

  public togglePhotoMode(): void {
    if (this.screen !== 'playing' && this.screen !== 'countdown') return;
    this.photoMode = !this.photoMode;
    this.paused = this.photoMode;
    this.audio.playUiClick();
    if (this.photoMode) {
      this.audio.updateEngine(0, false, 0, false);
      this.photoOrbitYaw = 0.65;
      this.photoOrbitPitch = 0.24;
      this.photoZoom = 9.5;
      this.photoTilt = 0;
      this.hud.setPauseVisible(false, this.getSnapshot());
    }
    this.hud.setPhotoModeVisible(this.photoMode, this.photoFilter, this.photoZoom, this.photoTilt);
  }

  public setPhotoFilter(filter: PhotoFilter): void {
    this.photoFilter = filter;
    this.audio.playUiClick();
    this.hud.applyPhotoFilter(filter);
  }

  public setPhotoCameraParams(zoom: number, tilt: number): void {
    this.photoZoom = THREE.MathUtils.clamp(zoom, 4.5, 22);
    this.photoTilt = THREE.MathUtils.clamp(tilt, -0.5, 0.5);
  }

  public dragPhotoOrbit(dx: number, dy: number): void {
    if (!this.photoMode) return;
    this.photoOrbitYaw -= dx * 0.008;
    this.photoOrbitPitch = THREE.MathUtils.clamp(this.photoOrbitPitch + dy * 0.006, 0.04, 1.15);
  }

  public triggerNitrous(): void {
    if (this.screen !== 'playing' || this.paused) return;
    const p = this.getPlayer();
    const now = this.raceTime;
    const isDoubleTap = now - this.lastNitroTapTime < 0.45;
    this.lastNitroTapTime = now;

    if (this.nitrous >= 15 && !this.nitrousActive) {
      this.nitrousActive = true;
      const canOverdrive =
        (isDoubleTap || (p && p.driftTier >= 2) || this.comboMultiplier >= 3) &&
        this.nitrous >= 30 &&
        !this.overdriveActive;
      if (canOverdrive) {
        this.activateOverdrive();
      } else {
        this.audio.playNitrousStart();
        this.cameraShake = 0.24;
        this.hud.showBanner('PLASMA NITROUS!', '#c084fc', 0.9);
      }
    }
  }

  private activateOverdrive(): void {
    this.overdriveActive = true;
    this.overdriveTimer = 3.2;
    this.audio.playOverdriveIgnite();
    this.cameraShake = 0.42;
    this.recordChallengeProgress('overdrive', 1);
    const p = this.getPlayer();
    if (p) {
      this.particles.burst(p.worldPos, 0xff2a85, 22, 16, 1.25);
      this.particles.burst(p.worldPos, 0xffe600, 14, 14, 1.0);
    }
    this.hud.showBanner('⚡ NITROUS OVERDRIVE! MAX VELOCITY!', '#ffe600', 1.45);
  }

  private buildSkyDome(skyTex: THREE.Texture | null): void {
    const geo = new THREE.SphereGeometry(780, 28, 18);
    if (skyTex) {
      skyTex.wrapS = THREE.RepeatWrapping;
      skyTex.wrapT = THREE.ClampToEdgeWrapping;
      this.skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    } else {
      this.skyMat = new THREE.MeshBasicMaterial({ color: 0x3b5998, side: THREE.BackSide, fog: false });
    }
    const dome = new THREE.Mesh(geo, this.skyMat);
    dome.rotation.y = Math.PI * 0.2;
    this.scene.add(dome);
  }

  private rebuildTrack(useCustom: boolean): void {
    if (this.track) this.scene.remove(this.track.group);
    if (this.archInstance) {
      this.scene.remove(this.archInstance);
      this.archInstance = null;
    }
    for (const c of this.crates) this.scene.remove(c.mesh);
    this.crates = [];
    if (this.goldTokenInst) {
      this.scene.remove(this.goldTokenInst);
      this.goldTokenInst = null;
    }
    this.goldTokens = [];
    for (const b of this.blades) {
      this.scene.remove(b.mesh);
      this.scene.remove(b.slotMesh);
    }
    this.blades = [];

    const lowDetail = this.effectiveQuality !== 'high';
    let effectiveCustom: CustomTrackConfig | null = useCustom ? this.saveData.customTrack : null;
    if (!useCustom) {
      if (this.mode === 'grand_prix') {
        const gpShapes: Array<{ shape: CustomTrackShape; name: string }> = [
          { shape: 'speedway', name: 'GP 1: Solaris Bay' },
          { shape: 'figure_eight', name: 'GP 2: Sunset Figure-8' },
          { shape: 'twister', name: 'GP 3: Midnight Twister' },
        ];
        const gp = gpShapes[this.grandPrixRaceIndex % gpShapes.length];
        this.activeTrackName = gp.name;
        if (gp.shape !== 'speedway') {
          effectiveCustom = {
            name: gp.name,
            shape: gp.shape,
            roadWidthPreset: 'standard',
            surfaceType: 'asphalt',
            pieces: [],
          };
        }
      } else if (this.mode === 'drift_challenge') {
        this.activeTrackName = 'Canyon Drift Cup';
        effectiveCustom = {
          name: 'Canyon Drift Cup',
          shape: 'canyon_drift',
          roadWidthPreset: 'highway',
          surfaceType: 'asphalt',
          pieces: [],
        };
      } else if (this.mode === 'stunt_arena') {
        this.activeTrackName = 'Sky Stunt Arena';
        effectiveCustom = {
          name: 'Sky Stunt Arena',
          shape: 'stunt_park',
          roadWidthPreset: 'highway',
          surfaceType: 'asphalt',
          pieces: [
            { id: 'sa1', type: 'mega_ramp', t: 0.08, lateral: 0 },
            { id: 'sa2', type: 'speed_ring', t: 0.16, lateral: 0 },
            { id: 'sa3', type: 'mega_ramp', t: 0.28, lateral: 0 },
            { id: 'sa4', type: 'glider_pad', t: 0.4, lateral: 0 },
            { id: 'sa5', type: 'mega_ramp', t: 0.54, lateral: 0 },
            { id: 'sa6', type: 'nitro_canister', t: 0.66, lateral: 0 },
            { id: 'sa7', type: 'mega_ramp', t: 0.78, lateral: 0 },
            { id: 'sa8', type: 'boost_pad', t: 0.9, lateral: 0 },
          ],
        };
      } else {
        this.activeTrackName =
          this.mode === 'mirror_mode'
            ? 'Mirror Bay Speedway'
            : this.mode === 'reverse_mode'
              ? 'Reverse Coast Loop'
              : this.mode === 'online_race'
                ? `Online Room ${this.social.currentRoomCode}`
                : 'Solaris Bay Loop';
      }
    } else {
      this.activeTrackName = this.saveData.customTrack.name || 'Custom Circuit';
    }

    this.track = new TrackSystem(this.asphaltTex, effectiveCustom, lowDetail, {
      mirrorX: this.mode === 'mirror_mode',
      reverseDir: this.mode === 'reverse_mode',
      extraStuntRamps: this.mode === 'stunt_arena',
    });
    this.scene.add(this.track.group);
    this.hud.setMinimapTrack(this.track.minimapPoints);
    this.weather.bindMaterials(this.skyMat, this.track.roadMaterial);

    if (this.archGlb) {
      this.archInstance = this.archGlb.clone(true);
      const frame = this.track.sampleAt(0);
      this.archInstance.position.copy(frame.position);
      const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      this.archInstance.quaternion.setFromRotationMatrix(basis);
      this.scene.add(this.archInstance);
    }

    this.spawnItemCrates(this.crateGlb);
    this.spawnGoldTokens();
    this.spawnSpinningBlades(this.bladeGlb, useCustom ? this.track.customBladeTs : null);
    if (useCustom && this.track.customStaticTraps.length > 0) {
      for (const st of this.track.customStaticTraps) {
        this.spawnStaticCustomTrap(st.kind, st.t, st.lateral);
      }
    }
    if (useCustom && this.saveData.customTrack.theme) {
      this.weather.setPhase(this.saveData.customTrack.theme, true);
    }
  }

  private spawnStaticCustomTrap(kind: 'oil' | 'slime', t: number, lateral: number): void {
    const pool = kind === 'slime' ? this.slimePool : this.oilPool;
    const mesh = pool.find((m) => !m.visible);
    if (!mesh) return;
    const frame = this.track.sampleAt(t);
    const worldPos = frame.position
      .clone()
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.normal, 0.12);
    mesh.position.copy(worldPos);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    mesh.quaternion.setFromRotationMatrix(basis);
    mesh.visible = true;
    this.traps.push({
      kind,
      ownerId: '__track__',
      trackT: t,
      lateral,
      age: 0,
      life: 9999,
      mesh,
      worldPos,
    });
  }

  private createFallbackBrick(): THREE.Group {
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.62, 0),
      new THREE.MeshStandardMaterial({ color: 0xff2a3c, emissive: 0xff3b1f, emissiveIntensity: 1.5 })
    );
    m.position.y = 0.6;
    g.add(m);
    return g;
  }

  private buildJuggernautModel(): THREE.Group {
    const g = new THREE.Group();
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.3 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.35 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xff2a3c, emissive: 0xff1e00, emissiveIntensity: 2.2 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 7.6), armorMat);
    hull.position.set(0, 2.2, 0);
    g.add(hull);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.9, 3.2), redMat);
    cab.position.set(0, 4.0, -0.6);
    g.add(cab);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 0.25), glowMat);
    visor.position.set(0, 4.15, -2.25);
    g.add(visor);

    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 5.2, 10), armorMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 1.15, -4.25);
    g.add(roller);

    const wheelGeo = new THREE.CylinderGeometry(1.35, 1.35, 0.9, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const side of [-2.6, 2.6]) {
      for (const wz of [-2.4, 0.4, 2.8]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(side, 1.35, wz);
        g.add(w);
      }
    }

    return g;
  }

  private cloneRacerModel(
    template: THREE.Group | null,
    palette: RacerPalette
  ): { model: THREE.Group; wheels: THREE.Object3D[]; frontWheels: THREE.Object3D[] } {
    const wheels: THREE.Object3D[] = [];
    const frontWheels: THREE.Object3D[] = [];
    if (palette.isJuggernaut) {
      return { model: this.buildJuggernautModel(), wheels, frontWheels };
    }
    let model: THREE.Group;
    const cast = this.effectiveQuality === 'high';
    if (template) {
      model = template.clone(true);
      model.traverse((obj) => {
        if (obj.name.startsWith('Wheel_')) {
          wheels.push(obj);
          if (obj.name.startsWith('Wheel_F')) frontWheels.push(obj);
        }
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        const origMat = mesh.material as THREE.MeshStandardMaterial;
        if (!origMat) return;
        const mat = origMat.clone();
        if (mat.name.startsWith('PrimaryPaint')) {
          mat.color.setHex(palette.primary);
          mat.metalness = 0.65;
          mat.roughness = 0.18;
        } else if (mat.name.startsWith('SecondaryPaint')) {
          mat.color.setHex(palette.secondary);
        } else if (mat.name.startsWith('NeonTrim')) {
          mat.color.setHex(palette.neon);
          mat.emissive.setHex(palette.neon);
          mat.emissiveIntensity = 1.9;
        }
        mesh.material = mat;
      });
    } else {
      model = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.85, 3.8),
        new THREE.MeshStandardMaterial({ name: 'PrimaryPaint', color: palette.primary, roughness: 0.2, metalness: 0.6 })
      );
      body.position.y = 0.65;
      model.add(body);
    }
    model.scale.setScalar(1.1);
    return { model, wheels, frontWheels };
  }

  private createHeadlightBeams(isJuggernaut: boolean): THREE.Mesh[] {
    const beams: THREE.Mesh[] = [];
    const coneGeo = new THREE.ConeGeometry(isJuggernaut ? 2.4 : 1.5, isJuggernaut ? 18 : 13, 8, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: isJuggernaut ? 0xff4444 : 0xfff8cc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const xOff = isJuggernaut ? 1.5 : 0.72;
    const yOff = isJuggernaut ? 2.2 : 0.65;
    const zOff = isJuggernaut ? -12.5 : -8.4;
    for (const side of [-xOff, xOff]) {
      const m = new THREE.Mesh(coneGeo, coneMat);
      m.position.set(side, yOff, zOff);
      beams.push(m);
    }
    return beams;
  }

  private spawnRacersForMode(mode: GameMode): void {
    for (const r of this.racers) {
      this.scene.remove(r.root);
    }
    this.racers = [];
    if (this.ghostRoot) {
      this.scene.remove(this.ghostRoot);
      this.ghostRoot = null;
    }

    const tier = getDifficultyTier(this.saveData.difficultyTier);
    const activeProfile = this.social.getActiveProfile();
    const playerPalette: RacerPalette = {
      ...RACER_PALETTES[0],
      name: this.social.hotSeat.active
        ? this.social.hotSeat.currentTurn === 1
          ? this.social.hotSeat.p1Name
          : this.social.hotSeat.p2Name
        : activeProfile.nickname || 'SOLARIS',
    };

    let palettes: RacerPalette[];
    if (mode === 'time_trial' || mode === 'drift_challenge' || mode === 'stunt_arena' || this.social.hotSeat.active) {
      palettes = [playerPalette];
    } else if (mode === 'cat_and_mouse') {
      palettes = [playerPalette, RACER_PALETTES[1], RACER_PALETTES[2], RACER_PALETTES[3], JUGGERNAUT_PALETTE];
    } else if (mode === 'online_race') {
      if (this.social.lobbyRivals.length === 0) {
        this.social.generateOnlineLobby(this.social.currentRoomCode);
      }
      palettes = [
        playerPalette,
        ...this.social.lobbyRivals.map((r) => ({
          id: r.id,
          name: `${r.avatarIcon} ${r.nickname}`,
          primary: r.primaryHex,
          secondary: r.secondaryHex,
          neon: r.neonHex,
          cssColor: r.cssColor,
          isPlayer: false,
          aiSkill: r.aiSkill,
          avatarIcon: r.avatarIcon,
        })),
      ];
    } else {
      palettes = [playerPalette, ...RACER_PALETTES.slice(1)];
    }

    const orbitBrickGeo = new THREE.OctahedronGeometry(0.42, 0);
    const orbitBrickMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff5500,
      emissiveIntensity: 1.75,
      roughness: 0.2,
    });
    const starGeo = new THREE.OctahedronGeometry(0.28, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffe600,
      emissive: 0xffd000,
      emissiveIntensity: 2.0,
    });
    const crownGeo = new THREE.OctahedronGeometry(0.52, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xff2a55,
      emissive: 0xff0044,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    });

    for (const palette of palettes) {
      const root = new THREE.Group();
      const bodyPivot = new THREE.Group();
      const { model: chassis, wheels, frontWheels } = this.cloneRacerModel(this.racerGlb, palette);
      bodyPivot.add(chassis);

      const blobShadow = createVehicleBlobShadow(
        palette.isJuggernaut ? 2.0 : 1.05,
        palette.isJuggernaut ? 1.75 : 1.08
      );
      root.add(blobShadow);

      const underglowMesh = palette.isPlayer
        ? buildUnderglowMesh(this.saveData.customUnderglowColor ?? 0x00ffff)
        : null;
      if (underglowMesh) root.add(underglowMesh);

      const nemesisCrown = !palette.isPlayer && !palette.isJuggernaut
        ? new THREE.Mesh(crownGeo, crownMat)
        : null;
      if (nemesisCrown) {
        nemesisCrown.position.set(0, 3.05, 0);
        nemesisCrown.visible = false;
        root.add(nemesisCrown);
      }

      const morphVisuals = buildMorphVisuals(palette.neon);
      bodyPivot.add(morphVisuals.gliderGroup, morphVisuals.hoverGroup, morphVisuals.monsterGroup);

      const headlightBeams = this.createHeadlightBeams(Boolean(palette.isJuggernaut));
      for (const b of headlightBeams) bodyPivot.add(b);

      root.add(bodyPivot);

      const orbitGroup = new THREE.Group();
      orbitGroup.visible = false;
      const orbitMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const orb = new THREE.Mesh(orbitBrickGeo, orbitBrickMat);
        orb.position.set(Math.cos(ang) * 2.4, 0.95, Math.sin(ang) * 2.4);
        orb.rotation.y = -ang;
        orbitGroup.add(orb);
        orbitMeshes.push(orb);
      }
      root.add(orbitGroup);

      const dizzyGroup = new THREE.Group();
      dizzyGroup.visible = false;
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(Math.cos(ang) * 0.95, 2.35, Math.sin(ang) * 0.95);
        dizzyGroup.add(star);
      }
      root.add(dizzyGroup);

      this.scene.add(root);

      this.racers.push({
        palette: { ...palette },
        root,
        bodyPivot,
        chassisModel: chassis,
        blobShadow,
        underglowMesh,
        bodykitGroup: null,
        nemesisCrown,
        isNemesis: false,
        eliminated: false,
        wheels,
        frontWheels,
        partsGroup: null,
        morphVisuals,
        headlightBeams,
        orbitGroup,
        orbitMeshes,
        dizzyGroup,
        trackT: 0,
        lateral: 0,
        lateralVel: 0,
        speed: 0,
        maxSpeed: palette.isPlayer
          ? 68
          : palette.isJuggernaut
            ? 66 * (0.88 + tier.aiSpeedMult * 0.12)
            : (65.5 * palette.aiSkill + 3.0) * tier.aiSpeedMult,
        lap: 1,
        totalProgress: 0,
        position: 1,
        drifting: false,
        driftDir: 0,
        driftTime: 0,
        driftTier: 0,
        boostTimer: 0,
        boostBonus: 0,
        spinOutTimer: 0,
        wobbleTimer: 0,
        invulnTimer: 0,
        hyperStarTimer: 0,
        wasHyperStar: false,
        empTimer: 0,
        slipstreamTimer: 0,
        coinsCollected: 0,
        hopHeight: 0,
        hopVel: 0,
        airborne: false,
        stuntRoll: 0,
        stuntPitch: 0,
        stuntAccumAngle: 0,
        stuntCount: 0,
        morphState: 'standard',
        morphTimer: 0,
        visualYaw: 0,
        visualRoll: 0,
        suspensionPitch: 0,
        steerVisual: 0,
        heldItem: 'none',
        itemCharges: 0,
        rouletteTimer: 0,
        orbitingBricks: 0,
        finished: false,
        finishTime: 0,
        wrecked: false,
        aiTargetLane: 0,
        aiLaneTimer: 1.5,
        aiItemCooldown: 2.0 * tier.itemCooldownMult,
        worldPos: new THREE.Vector3(),
      });
    }

    // Create translucent cyan Ghost Racer for Time Trial mode!
    if (mode === 'time_trial') {
      const ghostMat = new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 1.5,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const gRoot = new THREE.Group();
      const { model: gModel } = this.cloneRacerModel(this.racerGlb, RACER_PALETTES[0]);
      gModel.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.material = ghostMat;
          m.castShadow = false;
        }
      });
      gRoot.add(gModel);
      gRoot.visible = false;
      this.scene.add(gRoot);
      this.ghostRoot = gRoot;
    }

    this.applyEquippedSkinToPlayer();
    this.rebuildPlayerModularParts();
  }

  private spawnTrafficAndInterceptors(): void {
    for (const tc of this.trafficCars) this.scene.remove(tc.root);
    this.trafficCars = [];
    for (const ic of this.interceptors) this.scene.remove(ic.root);
    this.interceptors = [];

    // 12 Pooled Coastal Traffic Cruisers (visible count scales with Difficulty Tier!)
    const trafficLanes = [-6.8, -2.5, 2.5, 6.8];
    for (let i = 0; i < 12; i++) {
      const root = new THREE.Group();
      const carModel = createTrafficCar(this.trafficGlb, i);
      const blobShadow = createVehicleBlobShadow(1.05, 1.05);
      root.add(blobShadow, carModel);
      this.scene.add(root);

      const lane = trafficLanes[i % trafficLanes.length];
      this.trafficCars.push({
        root,
        blobShadow,
        trackT: (0.07 + i * 0.082) % 1,
        lateral: lane,
        baseLane: lane,
        speed: 25 + (i % 4) * 4.5,
        nearMissCooldown: 0,
        hitCooldown: 0,
        spinTimer: 0,
        worldPos: new THREE.Vector3(),
      });
    }

    // 2 Coastal Interceptor Chase Units with flashing Red/Blue Sirens!
    for (let i = 0; i < 2; i++) {
      const unit = createInterceptorUnit(this.racerGlb);
      unit.root.visible = false;
      this.scene.add(unit.root);
      this.interceptors.push({
        root: unit.root,
        bodyPivot: unit.bodyPivot,
        blobShadow: unit.blobShadow,
        redLight: unit.redLight,
        blueLight: unit.blueLight,
        trackT: 0.5,
        lateral: i === 0 ? -4.5 : 4.5,
        lateralVel: 0,
        speed: 62,
        active: false,
        spinOutTimer: 0,
        visualYaw: 0,
        hitCooldown: 0,
        worldPos: new THREE.Vector3(),
      });
    }
  }

  private getEffectivePlayerColors(): { primary: number; secondary: number; neon: number; underglow: number; cssColor: string } {
    const car = getCarById(this.screen === 'garage' ? this.previewCarId : this.saveData.equippedCar);
    const skin = getSkinById(this.screen === 'garage' ? this.previewSkinId : this.saveData.equippedSkin);
    const primary = this.saveData.customPrimaryColor ?? (this.saveData.equippedSkin !== 'neon_striker' ? skin.primary : car.defaultPrimary);
    const secondary = this.saveData.customSecondaryColor ?? (this.saveData.equippedSkin !== 'neon_striker' ? skin.secondary : car.defaultSecondary);
    const underglow = this.saveData.customUnderglowColor ?? car.defaultNeon;
    const neon = underglow === 0x000000 ? skin.neon : underglow;
    const cssColor = '#' + primary.toString(16).padStart(6, '0');
    return { primary, secondary, neon, underglow, cssColor };
  }

  private rebuildPlayerModularParts(): void {
    const player = this.getPlayer();
    if (!player) return;
    if (player.partsGroup) {
      player.bodyPivot.remove(player.partsGroup);
      player.partsGroup = null;
    }
    if (player.bodykitGroup) {
      player.bodyPivot.remove(player.bodykitGroup);
      player.bodykitGroup = null;
    }

    const car = getCarById(this.screen === 'garage' ? this.previewCarId : this.saveData.equippedCar);
    const colors = this.getEffectivePlayerColors();

    // Apply unique 3D silhouette proportions & custom bodykit per shop car!
    player.chassisModel.scale.set(1.1 * car.scaleX, 1.1 * car.scaleY, 1.1 * car.scaleZ);
    const bodykit = buildCarBodykit(car, colors.neon);
    player.bodykitGroup = bodykit;
    player.bodyPivot.add(bodykit);

    const group = buildModularPartsGroup(this.saveData.equippedParts, colors.neon);
    player.partsGroup = group;
    player.bodyPivot.add(group);

    // Update neon underglow mesh color/visibility
    if (player.underglowMesh) {
      const mat = player.underglowMesh.material as THREE.MeshBasicMaterial;
      if (colors.underglow === 0x000000) {
        mat.opacity = 0;
        player.underglowMesh.visible = false;
      } else {
        mat.color.setHex(colors.underglow);
        mat.opacity = 0.72;
        player.underglowMesh.visible = true;
      }
    }

    const partStats = computePartStats(this.saveData.equippedParts);
    this.playerStats = {
      speedMod: partStats.speedMod + car.topSpeedMod,
      accelMod: partStats.accelMod + car.accelMod,
      gripMod: partStats.gripMod + car.handlingMod,
      ramPower: partStats.ramPower * car.weightMod,
      driftChargeMult: partStats.driftChargeMult * (0.9 + car.nitrousMod * 0.14),
      speedPct: Math.max(20, Math.min(100, Math.round(52 + (partStats.speedMod + car.topSpeedMod) * 2.5))),
      accelPct: Math.max(20, Math.min(100, Math.round(50 + (partStats.accelMod + car.accelMod) * 2.4))),
      gripPct: Math.max(20, Math.min(100, Math.round(52 + (partStats.gripMod + car.handlingMod) * 5.2))),
      ramPct: Math.max(20, Math.min(100, Math.round(35 + (partStats.ramPower * car.weightMod - 0.85) * 45))),
    };
    player.maxSpeed = 68 + this.playerStats.speedMod;
  }

  private restoreRacerMaterials(r: RacerEntity): void {
    if (r.palette.isJuggernaut) return;
    if (r.palette.isPlayer) {
      const colors = this.getEffectivePlayerColors();
      const skin = getSkinById(this.screen === 'garage' ? this.previewSkinId : this.saveData.equippedSkin);
      applyCustomColorsToChassis(
        r.chassisModel,
        colors.primary,
        colors.secondary,
        colors.neon,
        skin.metalness,
        skin.roughness
      );
      r.palette.cssColor = colors.cssColor;
    } else {
      applySkinToChassis(r.chassisModel, {
        id: r.palette.id,
        name: r.palette.name,
        tagline: '',
        price: 0,
        primary: r.palette.primary,
        secondary: r.palette.secondary,
        neon: r.palette.neon,
        cssColor: r.palette.cssColor,
        secondaryCss: '#ffffff',
        neonCss: r.palette.cssColor,
        metalness: 0.65,
        roughness: 0.18,
      });
    }
  }

  private applyEquippedSkinToPlayer(): void {
    const player = this.getPlayer();
    if (!player) return;
    this.restoreRacerMaterials(player);
  }

  private spawnItemCrates(crateGlb: THREE.Group | null): void {
    const coords: Array<{ t: number; lateral: number }> = [];
    const rowTs = [0.12, 0.34, 0.52, 0.74, 0.91];
    const lanes = [-5.5, 0, 5.5];
    for (const t of rowTs) {
      for (const lateral of lanes) coords.push({ t, lateral });
    }
    for (const cc of this.track.customCrateCoords) {
      coords.push(cc);
    }

    for (const { t, lateral } of coords) {
      let mesh: THREE.Group;
      if (crateGlb) {
        mesh = crateGlb.clone(true);
      } else {
        mesh = new THREE.Group();
        const box = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.95, 0),
          new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0xff2a85, emissiveIntensity: 1.2 })
        );
        box.position.y = 1.0;
        mesh.add(box);
      }
      const frame = this.track.sampleAt(t);
      mesh.position
        .copy(frame.position)
        .addScaledVector(frame.right, lateral)
        .addScaledVector(frame.normal, 0.85);
      this.scene.add(mesh);

      this.crates.push({
        t,
        lateral,
        mesh,
        active: true,
        respawnTimer: 0,
        phase: t * 18 + lateral,
      });
    }
  }

  private spawnGoldTokens(): void {
    // Instanced golden coastal coins (1 draw call instead of 32!)
    const clusters = [
      { startT: 0.04, lateral: -3.2, latStep: 0.2 },
      { startT: 0.19, lateral: 4.5, latStep: -0.4 },
      { startT: 0.28, lateral: -4.2, latStep: 0.5 },
      { startT: 0.40, lateral: 3.6, latStep: -0.3 },
      { startT: 0.50, lateral: -2.0, latStep: 0.6 },
      { startT: 0.62, lateral: 4.8, latStep: -0.4 },
      { startT: 0.79, lateral: -4.6, latStep: 0.3 },
      { startT: 0.95, lateral: 0.0, latStep: 0.0 },
    ];

    const coords: Array<{ t: number; lateral: number }> = [];
    if (this.track.customCoinCoords.length > 0) {
      coords.push(...this.track.customCoinCoords);
    } else {
      for (const cl of clusters) {
        for (let i = 0; i < 4; i++) {
          coords.push({
            t: (cl.startT + i * 0.011) % 1,
            lateral: THREE.MathUtils.clamp(cl.lateral + i * cl.latStep, -7.5, 7.5),
          });
        }
      }
    }

    const total = Math.max(1, coords.length);
    const tokenGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.18, 12);
    tokenGeo.rotateZ(Math.PI / 2);
    const tokenMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0xffa800,
      emissiveIntensity: 1.25,
      metalness: 0.85,
      roughness: 0.15,
    });

    this.goldTokenInst = new THREE.InstancedMesh(tokenGeo, tokenMat, total);
    this.goldTokenInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.goldTokenInst);

    coords.forEach((c, idx) => {
      const frame = this.track.sampleAt(c.t);
      const worldPos = frame.position
        .clone()
        .addScaledVector(frame.right, c.lateral)
        .addScaledVector(frame.normal, 1.05);

      this._tokenDummy.position.copy(worldPos);
      this._tokenDummy.rotation.set(0, idx * 0.6, 0);
      this._tokenDummy.scale.setScalar(1);
      this._tokenDummy.updateMatrix();
      this.goldTokenInst!.setMatrixAt(idx, this._tokenDummy.matrix);

      this.goldTokens.push({
        instanceIndex: idx,
        t: c.t,
        lateral: c.lateral,
        active: true,
        respawnTimer: 0,
        phase: c.t * 24 + idx * 0.8,
        worldPos,
      });
    });
    this.goldTokenInst.instanceMatrix.needsUpdate = true;
  }

  private spawnSpinningBlades(bladeGlb: THREE.Group | null, customBladeTs: number[] | null): void {
    const bladeDefs = customBladeTs
      ? customBladeTs.map((t, idx) => ({ t, amplitude: 7.2, speed: 1.85 + (idx % 3) * 0.2, phase: idx * 1.4 }))
      : [
          { t: 0.22, amplitude: 7.4, speed: 1.75, phase: 0.0 },
          { t: 0.44, amplitude: 7.6, speed: 2.05, phase: 1.6 },
          { t: 0.68, amplitude: 7.2, speed: 1.9, phase: 3.1 },
          { t: 0.87, amplitude: 7.5, speed: 2.2, phase: 4.5 },
        ];

    const slotGeo = new THREE.BoxGeometry(this.track.roadWidth - 2.4, 0.08, 0.9);
    const slotMat = new THREE.MeshStandardMaterial({
      color: 0xff2a3c,
      emissive: 0xff1e00,
      emissiveIntensity: 1.35,
      roughness: 0.3,
    });

    for (const def of bladeDefs) {
      const frame = this.track.sampleAt(def.t);
      const slot = new THREE.Mesh(slotGeo, slotMat);
      slot.position.copy(frame.position).addScaledVector(frame.normal, 0.07);
      const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      slot.quaternion.setFromRotationMatrix(basis);
      this.scene.add(slot);

      let mesh: THREE.Group;
      if (bladeGlb) {
        mesh = bladeGlb.clone(true);
        mesh.scale.setScalar(1.05);
      } else {
        mesh = new THREE.Group();
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(1.9, 1.9, 0.35, 12),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.2 })
        );
        disc.position.y = 0.45;
        mesh.add(disc);
      }
      mesh.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
      this.scene.add(mesh);

      this.blades.push({
        t: def.t,
        amplitude: def.amplitude,
        speed: def.speed,
        phase: def.phase,
        lateral: 0,
        mesh,
        slotMesh: slot,
        worldPos: new THREE.Vector3(),
      });
    }
  }

  private releaseBrickMesh(mesh: THREE.Group): void {
    mesh.visible = false;
    this.brickPool.push(mesh);
  }

  private releaseTrapMesh(kind: 'slime' | 'oil', mesh: THREE.Group): void {
    mesh.visible = false;
    if (kind === 'slime') this.slimePool.push(mesh);
    else this.oilPool.push(mesh);
  }

  public resetGrid(): void {
    for (const b of this.bricks) this.releaseBrickMesh(b.mesh);
    this.bricks = [];
    for (const t of this.traps) this.releaseTrapMesh(t.kind, t.mesh);
    this.traps = [];
    for (const e of this.empRings) this.scene.remove(e.mesh);
    this.empRings = [];
    for (const g of this.grappleFxs) this.scene.remove(g.line);
    this.grappleFxs = [];

    for (const c of this.crates) {
      c.active = true;
      c.respawnTimer = 0;
      c.mesh.visible = true;
    }
    for (const g of this.goldTokens) {
      g.active = true;
      g.respawnTimer = 0;
    }
    this.track.resetDestructibles();

    const tier = getDifficultyTier(this.saveData.difficultyTier);

    // Reset Traffic Cruisers (visible count scales with Difficulty Tier, hidden in Cat & Mouse and Time Trial)
    const trafficLanes = [-6.8, -2.5, 2.5, 6.8];
    const showTraffic = this.mode !== 'cat_and_mouse' && this.mode !== 'time_trial';
    this.trafficCars.forEach((tc, i) => {
      tc.trackT = (0.07 + i * 0.082) % 1;
      tc.baseLane = trafficLanes[i % trafficLanes.length];
      tc.lateral = tc.baseLane;
      tc.nearMissCooldown = 0;
      tc.hitCooldown = 0;
      tc.spinTimer = 0;
      tc.root.visible = showTraffic && i < tier.trafficCount;
    });

    // Reset Coastal Interceptors
    this.interceptors.forEach((ic, i) => {
      ic.active = false;
      ic.root.visible = false;
      ic.spinOutTimer = 0;
      ic.hitCooldown = 0;
      ic.lateral = i === 0 ? -4.5 : 4.5;
      ic.lateralVel = 0;
      ic.visualYaw = 0;
    });
    this.interceptorAlerted = false;

    this.totalLaps = this.mode === 'cat_and_mouse' ? 2 : this.mode === 'elimination' ? 99 : 3;
    this.playerHp = this.maxPlayerHp;
    this.takedownCamTimer = 0;
    this.manualWeatherOverride = null;
    const initWeather: WeatherPhase =
      this.saveData.weatherSelection === 'dynamic' ? 'afternoon' : this.saveData.weatherSelection;
    this.weather.setPhase(initWeather, true);
    this.paused = false;
    this.photoMode = false;
    this.hud.setPauseVisible(false, this.getSnapshot());
    this.hud.setPhotoModeVisible(false, this.photoFilter, this.photoZoom, this.photoTilt);

    this.nitrous = 35;
    this.nitrousActive = false;
    this.overdriveActive = false;
    this.overdriveTimer = 0;
    this.comboMultiplier = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.nearMissCount = 0;
    this.takedownCount = 0;
    this.topSpeedKmh = 0;
    this.driftMeters = 0;
    this.lapSplits = [];
    this.raceFeed = [];
    this.podiumAwards = [];
    this.rearWarning = null;
    this.particles.clearSkidMarks();
    this.heatLevel = 0;
    this.heatPoints = 0;
    this.heatDecayTimer = 0;
    this.eliminationTimer = 22;
    this.eliminatedCount = 0;

    // Ghost & Lap timing reset
    this.activeGhostFrames =
      this.mode === 'time_trial' && this.saveData.bestGhostFrames.length > 4
        ? [...this.saveData.bestGhostFrames]
        : [];
    this.currentLapGhost = [];
    this.ghostRecordAccum = 0;
    this.currentLapStartTime = 0;
    this.bestLapTimeThisRace = null;
    this.ghostDelta = null;
    if (this.ghostRoot) this.ghostRoot.visible = false;

    // Generate 3 fresh Daily/Race Challenges for this run!
    this.challenges = generateRaceChallenges(Date.now() + this.gridSeedOffset * 131 + this.saveData.racesCompleted * 17);
    this.challengeReward = 0;
    this.hitBladeThisRace = false;

    // Pick a Nemesis Rival!
    this.nemesisId = null;
    this.nemesisName = null;
    this.nemesisDefeated = false;
    this.nemesisReward = 0;
    const aiPool = this.racers.filter((r) => !r.palette.isPlayer && !r.palette.isJuggernaut);
    if (aiPool.length > 0) {
      const nem = aiPool[(this.gridSeedOffset + this.saveData.racesCompleted) % Math.min(3, aiPool.length)];
      this.nemesisId = nem.palette.id;
      this.nemesisName = nem.palette.name;
    }

    this.particles.setSpeedLines(0);

    const orderedRacers =
      this.mode === 'cat_and_mouse' || this.mode === 'time_trial'
        ? this.racers
        : (() => {
            const aiRacers = this.racers.slice(1);
            const shift = this.gridSeedOffset % Math.max(1, aiRacers.length);
            const rotatedAi = [...aiRacers.slice(shift), ...aiRacers.slice(0, shift)];
            return [
              ...rotatedAi.slice(0, 4),
              this.racers[0],
              ...rotatedAi.slice(4),
            ];
          })();

    orderedRacers.forEach((r, idx) => {
      const isJug = Boolean(r.palette.isJuggernaut);
      const row = isJug ? 3.5 : Math.floor(idx / 2);
      const col = isJug || this.mode === 'time_trial' ? 0 : idx % 2 === 0 ? -3.4 : 3.4;
      const startT = (1 - (row * 0.011 + 0.008)) % 1;
      r.trackT = startT;
      r.lateral = col;
      r.lateralVel = 0;
      r.speed = 0;
      r.lap = 1;
      r.totalProgress = -(row * 0.011 + 0.008);
      r.position = idx + 1;
      r.drifting = false;
      r.driftDir = 0;
      r.driftTime = 0;
      r.driftTier = 0;
      r.boostTimer = 0;
      r.boostBonus = 0;
      r.spinOutTimer = 0;
      r.wobbleTimer = 0;
      r.invulnTimer = 0;
      r.hyperStarTimer = 0;
      r.wasHyperStar = false;
      r.empTimer = 0;
      r.slipstreamTimer = 0;
      r.coinsCollected = 0;
      r.hopHeight = 0;
      r.hopVel = 0;
      r.airborne = false;
      r.stuntRoll = 0;
      r.stuntPitch = 0;
      r.stuntAccumAngle = 0;
      r.stuntCount = 0;
      r.morphState = 'standard';
      r.morphTimer = 0;
      this.applyMorphVisuals(r, 'standard');
      r.visualYaw = 0;
      r.visualRoll = 0;
      r.suspensionPitch = 0;
      r.steerVisual = 0;
      r.heldItem = 'none';
      r.itemCharges = 0;
      r.rouletteTimer = 0;
      r.orbitingBricks = 0;
      r.orbitGroup.visible = false;
      r.dizzyGroup.visible = false;
      r.bodyPivot.scale.setScalar(1);
      r.finished = false;
      r.finishTime = 0;
      r.wrecked = false;
      r.eliminated = false;
      r.root.visible = true;
      r.isNemesis = r.palette.id === this.nemesisId;
      if (r.nemesisCrown) r.nemesisCrown.visible = r.isNemesis;
      r.aiTargetLane = col;
      r.aiLaneTimer = 1 + Math.random() * 2;
      r.aiItemCooldown = (2.2 + Math.random() * 2) * tier.itemCooldownMult;
      this.restoreRacerMaterials(r);
      this.syncRacerTransform(r, 0);
    });

    this.raceTime = 0;
    this.score = 0;
    this.raceCoins = 0;
    this.placementReward = 0;
    this.countdown = 3.2;
    this.lastCountdownBeep = 4;
    this.launchHoldTime = 0;
    this.goGraceTimer = 0;
    this.launchBoostAwarded = false;
    this.particles.clearVictoryConfetti();
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.audio.playUiClick();
    this.hud.refreshModeSelector(mode);
  }

  public setDifficultyTier(tier: number): void {
    this.saveData.difficultyTier = Math.max(1, Math.min(10, Math.round(tier)));
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.hud.refreshTitleMeta(this.getSnapshot());
  }

  public setWeatherSelection(sel: WeatherSelection): void {
    this.saveData.weatherSelection = sel;
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    const previewPhase: WeatherPhase = sel === 'dynamic' ? 'afternoon' : sel;
    this.weather.setPhase(previewPhase, false);
    this.hud.refreshTitleMeta(this.getSnapshot());
  }

  private addHeat(points: number): void {
    if (this.mode === 'time_trial' || this.screen !== 'playing') return;
    this.heatPoints = Math.min(500, this.heatPoints + points);
    this.heatDecayTimer = 8.0;
    const newLevel = Math.min(5, Math.floor(this.heatPoints / 100));
    if (newLevel > this.heatLevel) {
      this.heatLevel = newLevel;
      this.audio.playSirenPulse();
      this.hud.showBanner(`🔥 HEAT LEVEL ${this.heatLevel}! (+${this.heatLevel * 15}% CASH)`, '#ff2a55', 1.45);
    }
  }

  private recordChallengeProgress(metric: ChallengeMetric, amount = 1): void {
    if (this.screen !== 'playing') return;
    for (const ch of this.challenges) {
      if (ch.completed || ch.failed || ch.metric !== metric) continue;
      ch.progress = Math.min(ch.target, ch.progress + amount);
      if (ch.progress >= ch.target) {
        ch.completed = true;
        const tier = getDifficultyTier(this.saveData.difficultyTier);
        const payout = Math.round(ch.reward * tier.payoutMult);
        this.challengeReward += payout;
        this.raceCoins += payout;
        this.saveData.coins += payout;
        this.audio.playChallengeComplete();
        this.hud.showBanner(`★ BOUNTY COMPLETE: ${ch.title} (+${payout} ◈)`, '#ffe600', 1.6);
      }
    }
  }

  public startRace(modeOverride?: GameMode): void {
    if (!this.ready) return;
    if (modeOverride) {
      if (modeOverride === 'grand_prix' && this.mode !== 'grand_prix') {
        this.grandPrixRaceIndex = 0;
        this.grandPrixPoints = 0;
      }
      this.mode = modeOverride;
    }
    this.audio.unlock();
    this.previewSkinId = this.saveData.equippedSkin;
    this.previewCarId = this.saveData.equippedCar;

    this.driftScore = 0;
    this.stuntScore = 0;
    this.modeTimeRemaining =
      this.mode === 'drift_challenge' || this.mode === 'stunt_arena' ? 90 : null;

    const useCustom = this.mode === 'custom_track';
    this.totalLaps = useCustom
      ? Math.max(1, Math.min(5, this.saveData.customTrack.laps ?? 3))
      : this.social.hotSeat.active
        ? 2
        : 3;

    this.rebuildTrack(useCustom);
    this.spawnRacersForMode(this.mode);
    this.resetGrid();

    this.screen = 'countdown';
    this.hudUpdateAccum = 1; // force instant HUD sync
    setTouchControls(true);
    this.updateCamera(0.016, true);
  }

  public restartRace(): void {
    this.startRace(this.mode);
  }

  public nextRace(): void {
    if (this.social.hotSeat.active && this.social.hotSeat.currentTurn === 1 && this.social.hotSeat.p1Time !== null) {
      this.social.hotSeat.currentTurn = 2;
      this.startRace('time_trial');
      return;
    }
    if (this.social.hotSeat.active) {
      this.social.hotSeat.active = false;
    }
    if (this.mode === 'grand_prix') {
      this.grandPrixRaceIndex = (this.grandPrixRaceIndex + 1) % 3;
      if (this.grandPrixRaceIndex === 0) this.grandPrixPoints = 0;
    }
    this.gridSeedOffset += 2;
    this.startRace(this.mode);
  }

  public startOnlineRace(roomCode?: string): void {
    this.social.hotSeat.active = false;
    this.social.generateOnlineLobby(roomCode || this.social.currentRoomCode);
    this.social.save();
    this.startRace('online_race');
  }

  public startHotSeatChallenge(p1Name: string, p2Name: string): void {
    this.social.hotSeat = {
      active: true,
      currentTurn: 1,
      p1Name: p1Name.trim().slice(0, 16) || 'PLAYER 1',
      p2Name: p2Name.trim().slice(0, 16) || 'PLAYER 2',
      p1Time: null,
      p1Score: null,
      p2Time: null,
      p2Score: null,
    };
    this.startRace('time_trial');
  }

  public playTrackWorldEntry(entry: TrackWorldEntry): void {
    this.social.hotSeat.active = false;
    this.social.incrementTrackPlay(entry.id);
    this.saveData.customTrack = JSON.parse(JSON.stringify(entry.config));
    savePlayerData(this.saveData);
    this.testedFromBuilder = false;
    this.startRace('custom_track');
  }

  public returnToTitle(): void {
    this.paused = false;
    this.photoMode = false;
    this.social.hotSeat.active = false;
    this.screen = 'title';
    this.hudUpdateAccum = 1;
    this.hud.setPauseVisible(false, this.getSnapshot());
    setTouchControls(false);
    this.updateCamera(0.016, false);
  }

  public openGarage(returnTo?: 'title' | 'gameover'): void {
    if (!this.ready) return;
    this.audio.unlock();
    this.audio.playUiClick();
    if (returnTo) {
      this.garageReturnScreen = returnTo;
    } else if (this.screen === 'title' || this.screen === 'gameover') {
      this.garageReturnScreen = this.screen;
    }
    this.screen = 'garage';
    this.previewSkinId = this.saveData.equippedSkin;
    this.previewCarId = this.saveData.equippedCar;
    this.weather.setPhase('afternoon', true);
    setTouchControls(false);

    const player = this.getPlayer();
    if (player) {
      player.trackT = 0.008;
      player.lateral = 0;
      player.speed = 0;
      player.visualYaw = 0;
      player.visualRoll = 0;
      player.stuntPitch = 0;
      player.stuntRoll = 0;
      player.hopHeight = 0;
      player.empTimer = 0;
      player.hyperStarTimer = 0;
      player.orbitingBricks = 0;
      player.orbitGroup.visible = false;
      player.dizzyGroup.visible = false;
      player.bodyPivot.scale.setScalar(1);
      this.applyMorphVisuals(player, 'standard');
      this.applyEquippedSkinToPlayer();
      this.rebuildPlayerModularParts();
      this.syncRacerTransform(player);
    }

    this.hud.refreshGarage(this.getSnapshot());
    this.updateCamera(0.016, true);
  }

  public closeGarage(): void {
    if (this.screen !== 'garage') return;
    this.audio.playUiClick();
    this.previewSkinId = this.saveData.equippedSkin;
    this.previewCarId = this.saveData.equippedCar;
    this.applyEquippedSkinToPlayer();
    this.rebuildPlayerModularParts();
    this.screen = this.garageReturnScreen;
    this.updateCamera(0.016, false);
  }

  public previewCar(carId: string): void {
    const car = getCarById(carId);
    this.previewCarId = car.id;
    this.applyEquippedSkinToPlayer();
    this.rebuildPlayerModularParts();
    const player = this.getPlayer();
    if (player) {
      this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0)), car.defaultNeon, 12, 10, 0.9);
    }
    this.audio.playUiClick();
    this.hud.refreshGarage(this.getSnapshot());
  }

  public selectOrBuyCar(carId: string): boolean {
    const car = getCarById(carId);
    this.previewCarId = car.id;

    if (this.saveData.unlockedCars.includes(car.id)) {
      this.saveData.equippedCar = car.id;
      this.applyEquippedSkinToPlayer();
      this.rebuildPlayerModularParts();
      savePlayerData(this.saveData);
      this.audio.playUiClick();
      const player = this.getPlayer();
      if (player) {
        this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 1.2, 0)), car.defaultNeon, 18, 12, 1.0);
      }
      this.hud.refreshGarage(this.getSnapshot());
      return true;
    }

    if (this.saveData.coins >= car.price) {
      this.saveData.coins -= car.price;
      this.saveData.unlockedCars.push(car.id);
      this.saveData.equippedCar = car.id;
      this.applyEquippedSkinToPlayer();
      this.rebuildPlayerModularParts();
      savePlayerData(this.saveData);
      this.audio.playUnlock();
      const player = this.getPlayer();
      if (player) {
        this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xffd700, 26, 14, 1.15);
      }
      this.hud.refreshGarage(this.getSnapshot());
      return true;
    }
    return false;
  }

  public setCustomPaint(kind: 'primary' | 'secondary' | 'underglow', hex: number): void {
    if (kind === 'primary') this.saveData.customPrimaryColor = hex;
    else if (kind === 'secondary') this.saveData.customSecondaryColor = hex;
    else this.saveData.customUnderglowColor = hex;
    savePlayerData(this.saveData);
    this.applyEquippedSkinToPlayer();
    this.rebuildPlayerModularParts();
    this.audio.playUiClick();
    const player = this.getPlayer();
    if (player) {
      this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 0.8, 0)), hex || 0x00f0ff, 12, 9, 0.8);
    }
    this.hud.refreshGarage(this.getSnapshot());
  }

  private pushBuilderUndo(): void {
    const snap = JSON.parse(JSON.stringify(this.saveData.customTrack)) as CustomTrackConfig;
    this.builderUndoStack.push(snap);
    if (this.builderUndoStack.length > 25) this.builderUndoStack.shift();
    this.builderRedoStack = [];
  }

  private refreshBuilderUI(): void {
    this.hud.refreshTrackBuilder(
      this.saveData.customTrack,
      this.builderPieceType,
      this.saveData.savedTracks,
      {
        snapToGrid: this.builderSnapToGrid,
        lateralLane: this.builderLateralLane,
        canUndo: this.builderUndoStack.length > 0,
        canRedo: this.builderRedoStack.length > 0,
        trackLengthMeters: Math.round(this.track?.totalLength ?? 0),
      }
    );
  }

  public openTrackBuilder(): void {
    if (!this.ready) return;
    this.audio.unlock();
    this.audio.playUiClick();
    this.screen = 'track_builder';
    this.testedFromBuilder = false;
    this.weather.setPhase(this.saveData.customTrack.theme || 'afternoon', true);
    setTouchControls(false);
    this.rebuildTrack(true);
    this.refreshBuilderUI();
    this.updateCamera(0.016, true);
  }

  public closeTrackBuilder(): void {
    if (this.screen !== 'track_builder') return;
    this.audio.playUiClick();
    savePlayerData(this.saveData);
    this.rebuildTrack(false);
    this.resetGrid();
    this.screen = 'title';
    this.updateCamera(0.016, false);
  }

  private ensureEditableWaypoints(): Array<[number, number, number]> {
    if (!this.saveData.customTrack.waypoints || this.saveData.customTrack.waypoints.length < 4) {
      const shape =
        this.saveData.customTrack.shape === 'custom_spline'
          ? 'figure_eight'
          : this.saveData.customTrack.shape;
      const base = PRESET_TRACK_SHAPES[shape] || PRESET_TRACK_SHAPES.figure_eight;
      this.saveData.customTrack.waypoints = base.map((p) => [p[0], p[1], p[2]]);
    }
    this.saveData.customTrack.shape = 'custom_spline';
    return this.saveData.customTrack.waypoints;
  }

  public setCustomTrackShape(shape: CustomTrackShape): void {
    this.pushBuilderUndo();
    this.saveData.customTrack.shape = shape;
    if (shape !== 'custom_spline') {
      this.saveData.customTrack.waypoints = undefined;
    } else {
      this.ensureEditableWaypoints();
    }
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public addBuilderSegment(seg: TrackSegmentPreset): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    this.saveData.customTrack.waypoints = appendTrackSegment(pts, seg);
    savePlayerData(this.saveData);
    this.audio.playCoinPickup();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public addBuilderNodeXZ(x: number, z: number): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    if (pts.length >= 34) return;
    const lastY = pts[pts.length - 1]?.[1] ?? 12;
    const gx = this.builderSnapToGrid ? Math.round(x / 20) * 20 : Math.round(x);
    const gz = this.builderSnapToGrid ? Math.round(z / 20) * 20 : Math.round(z);
    pts.push([gx, Math.round(lastY), gz]);
    savePlayerData(this.saveData);
    this.audio.playCoinPickup();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public adjustLastBuilderNodeY(dy: number): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    if (pts.length === 0) return;
    const last = pts[pts.length - 1];
    last[1] = Math.round(Math.max(6, Math.min(82, last[1] + dy)));
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public flattenLastBuilderNodeY(): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    if (pts.length === 0) return;
    pts[pts.length - 1][1] = 12;
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public removeLastBuilderNode(): void {
    const pts = this.ensureEditableWaypoints();
    if (pts.length <= 4) return;
    this.pushBuilderUndo();
    pts.pop();
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public autoCloseBuilderLoop(): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    this.saveData.customTrack.waypoints = autoCloseLoopWaypoints(pts);
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public smoothBuilderCurve(): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    this.saveData.customTrack.waypoints = smoothWaypoints(pts);
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public reverseBuilderTrack(): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    this.saveData.customTrack.waypoints = reverseWaypoints(pts);
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public mirrorBuilderTrack(): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    this.saveData.customTrack.waypoints = mirrorWaypoints(pts);
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public scaleBuilderTrack(factor: number): void {
    this.pushBuilderUndo();
    const pts = this.ensureEditableWaypoints();
    this.saveData.customTrack.waypoints = scaleWaypoints(pts, factor);
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public randomizeBuilderTrack(): void {
    this.pushBuilderUndo();
    this.saveData.customTrack.shape = 'custom_spline';
    this.saveData.customTrack.waypoints = generateRandomWaypoints();
    savePlayerData(this.saveData);
    this.audio.playUnlock();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public autoDecorateBuilderTrack(): void {
    this.pushBuilderUndo();
    const cur = this.saveData.customTrack.pieces;
    const autoPieces: Array<{ type: CustomTrackPieceType; t: number; lateral: number }> = [
      { type: 'boost_pad', t: 0.1, lateral: 0 },
      { type: 'palm_tree', t: 0.15, lateral: 8 },
      { type: 'stunt_ramp', t: 0.24, lateral: 0 },
      { type: 'streetlamp_prop', t: 0.3, lateral: -8 },
      { type: 'speed_ring', t: 0.38, lateral: 0 },
      { type: 'item_crate', t: 0.48, lateral: 0 },
      { type: 'tunnel_arch', t: 0.58, lateral: 0 },
      { type: 'palm_tree', t: 0.66, lateral: -8 },
      { type: 'nitro_canister', t: 0.74, lateral: 0 },
      { type: 'loop_gate', t: 0.84, lateral: 0 },
      { type: 'billboard_prop', t: 0.92, lateral: 8 },
    ];
    for (const ap of autoPieces) {
      if (cur.length >= 60) break;
      cur.push({ id: `auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ...ap });
    }
    savePlayerData(this.saveData);
    this.audio.playUnlock();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public setBuilderLaps(laps: number): void {
    this.saveData.customTrack.laps = Math.max(1, Math.min(5, Math.round(laps)));
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.refreshBuilderUI();
  }

  public publishBuilderTrackToWorld(
    name: string,
    description: string,
    tag: TrackWorldEntry['tag']
  ): TrackWorldEntry {
    const cleanName = name.trim().slice(0, 28) || this.saveData.customTrack.name || 'My Custom Track';
    this.saveData.customTrack.name = cleanName;
    this.saveData.customTrack.description = description.trim().slice(0, 110);
    this.saveData.customTrack.tag = tag;
    savePlayerData(this.saveData);
    const entry = this.social.publishTrack(this.saveData.customTrack, description, tag);
    this.audio.playUnlock();
    this.unlockAchievement('architect');
    return entry;
  }

  public toggleBuilderSnap(): void {
    this.builderSnapToGrid = !this.builderSnapToGrid;
    this.audio.playUiClick();
    this.refreshBuilderUI();
  }

  public setBuilderLateralLane(lane: -1 | 0 | 1): void {
    this.builderLateralLane = lane;
    this.audio.playUiClick();
    this.refreshBuilderUI();
  }

  public setBuilderWidth(width: TrackWidthPreset): void {
    this.pushBuilderUndo();
    this.saveData.customTrack.roadWidthPreset = width;
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public setBuilderSurface(surface: TrackSurfaceType): void {
    this.pushBuilderUndo();
    this.saveData.customTrack.surfaceType = surface;
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public setBuilderBankBias(bias: number): void {
    this.pushBuilderUndo();
    this.saveData.customTrack.bankBias = Math.max(-1, Math.min(1, bias));
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public setBuilderTheme(theme: WeatherPhase): void {
    this.pushBuilderUndo();
    this.saveData.customTrack.theme = theme;
    this.weather.setPhase(theme, true);
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.refreshBuilderUI();
  }

  public exportCustomTrackJson(): string {
    return JSON.stringify(this.saveData.customTrack);
  }

  public importCustomTrackJson(rawJson: string): boolean {
    try {
      const parsed = JSON.parse(rawJson);
      const clean = sanitizeCustomTrack(parsed);
      this.pushBuilderUndo();
      this.saveData.customTrack = clean;
      savePlayerData(this.saveData);
      this.audio.playUnlock();
      this.rebuildTrack(true);
      this.refreshBuilderUI();
      return true;
    } catch {
      return false;
    }
  }

  public resetBuilderToBlank(): void {
    this.pushBuilderUndo();
    this.saveData.customTrack.shape = 'custom_spline';
    this.saveData.customTrack.waypoints = createBlankStarterWaypoints();
    this.saveData.customTrack.pieces = [];
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public saveCurrentCustomTrack(rawName: string): void {
    const name = rawName.trim().slice(0, 24) || `Track ${this.saveData.savedTracks.length + 1}`;
    this.saveData.customTrack.name = name;
    const copy = JSON.parse(JSON.stringify(this.saveData.customTrack));
    const existingIdx = this.saveData.savedTracks.findIndex((t) => t.name.toLowerCase() === name.toLowerCase());
    if (existingIdx >= 0) {
      this.saveData.savedTracks[existingIdx].config = copy;
    } else {
      if (this.saveData.savedTracks.length >= 10) this.saveData.savedTracks.shift();
      this.saveData.savedTracks.push({
        id: `trk_${Date.now()}`,
        name,
        config: copy,
      });
    }
    savePlayerData(this.saveData);
    this.audio.playUnlock();
    this.unlockAchievement('architect');
    this.refreshBuilderUI();
  }

  public loadSavedCustomTrack(id: string): void {
    const found = this.saveData.savedTracks.find((t) => t.id === id);
    if (!found) return;
    this.pushBuilderUndo();
    this.saveData.customTrack = JSON.parse(JSON.stringify(found.config));
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public deleteSavedCustomTrack(id: string): void {
    this.saveData.savedTracks = this.saveData.savedTracks.filter((t) => t.id !== id);
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.refreshBuilderUI();
  }

  public handleBuilderCanvasClick(clientX: number, clientY: number): void {
    if (this.screen !== 'track_builder' || !this.track) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.track.roadMesh, false);
    if (hits.length > 0) {
      let { t, lateral } = this.track.projectPointToTrack(hits[0].point);
      if (this.builderSnapToGrid) {
        t = Math.round(t * 40) / 40;
        lateral = Math.round(lateral / 3) * 3;
      }
      this.addCustomPiece(this.builderPieceType, t, lateral);
    }
  }

  public quickAddBuilderPiece(): void {
    const count = this.saveData.customTrack.pieces.length;
    const t = ((0.06 + count * 0.075) % 0.92) + 0.04;
    const laneSpread = Math.min(5.5, this.track.halfWidth * 0.45);
    const lateral = this.builderLateralLane * laneSpread;
    this.addCustomPiece(this.builderPieceType, t, lateral);
  }

  private addCustomPiece(type: CustomTrackPieceType, t: number, lateral: number): void {
    if (this.saveData.customTrack.pieces.length >= 60) return;
    this.pushBuilderUndo();
    this.saveData.customTrack.pieces.push({
      id: `cp_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      type,
      t: Math.round(t * 1000) / 1000,
      lateral: Math.round(lateral * 10) / 10,
    });
    savePlayerData(this.saveData);
    this.audio.playCoinPickup();
    this.rebuildTrack(true);
    const pt = this.track.getWorldPoint(t, lateral, 1.5);
    this.particles.burst(pt, 0x00f0ff, 14, 12, 1.0);
    this.refreshBuilderUI();
  }

  public undoBuilderState(): void {
    const prev = this.builderUndoStack.pop();
    if (!prev) {
      if (this.saveData.customTrack.pieces.length > 0) {
        this.saveData.customTrack.pieces.pop();
      } else {
        return;
      }
    } else {
      this.builderRedoStack.push(JSON.parse(JSON.stringify(this.saveData.customTrack)));
      this.saveData.customTrack = prev;
    }
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public redoBuilderState(): void {
    const next = this.builderRedoStack.pop();
    if (!next) return;
    this.builderUndoStack.push(JSON.parse(JSON.stringify(this.saveData.customTrack)));
    this.saveData.customTrack = next;
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public clearBuilderPieces(): void {
    if (this.saveData.customTrack.pieces.length === 0) return;
    this.pushBuilderUndo();
    this.saveData.customTrack.pieces = [];
    savePlayerData(this.saveData);
    this.audio.playUiClick();
    this.rebuildTrack(true);
    this.refreshBuilderUI();
  }

  public testDriveCustomTrack(): void {
    savePlayerData(this.saveData);
    this.testedFromBuilder = true;
    this.startRace('custom_track');
  }

  public previewSkin(skinId: string): void {
    const skin = getSkinById(skinId);
    this.previewSkinId = skin.id;
    const player = this.getPlayer();
    if (player) {
      applySkinToChassis(player.chassisModel, skin);
      this.rebuildPlayerModularParts();
      this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0)), skin.neon, 10, 9, 0.85);
    }
    this.audio.playUiClick();
    this.hud.refreshGarage(this.getSnapshot());
  }

  public selectOrBuySkin(skinId: string): boolean {
    const skin = getSkinById(skinId);
    this.previewSkinId = skin.id;

    if (this.saveData.unlockedSkins.includes(skin.id)) {
      this.saveData.equippedSkin = skin.id;
      this.saveData.customPrimaryColor = null;
      this.saveData.customSecondaryColor = null;
      this.applyEquippedSkinToPlayer();
      this.rebuildPlayerModularParts();
      savePlayerData(this.saveData);
      this.audio.playUiClick();
      const player = this.getPlayer();
      if (player) {
        this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0)), skin.neon, 16, 11, 0.95);
      }
      this.hud.refreshGarage(this.getSnapshot());
      return true;
    }

    if (this.saveData.coins >= skin.price) {
      this.saveData.coins -= skin.price;
      this.saveData.unlockedSkins.push(skin.id);
      this.saveData.equippedSkin = skin.id;
      this.saveData.customPrimaryColor = null;
      this.saveData.customSecondaryColor = null;
      this.applyEquippedSkinToPlayer();
      this.rebuildPlayerModularParts();
      savePlayerData(this.saveData);
      this.audio.playUnlock();
      const player = this.getPlayer();
      if (player) {
        this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffd700, 22, 13, 1.1);
      }
      this.hud.refreshGarage(this.getSnapshot());
      return true;
    }

    return false;
  }

  public equipPart(slot: GaragePartSlot, partId: string): void {
    this.saveData.equippedParts[slot] = partId;
    savePlayerData(this.saveData);
    this.rebuildPlayerModularParts();
    this.audio.playUnlock();
    const player = this.getPlayer();
    if (player) {
      this.particles.burst(player.worldPos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0x00f0ff, 18, 12, 1.0);
    }
    this.hud.refreshGarage(this.getSnapshot());
  }

  public addCoins(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    this.saveData.coins += Math.floor(amount);
    savePlayerData(this.saveData);
    this.hud.refreshGarage(this.getSnapshot());
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.audio.setPaused(p);
  }

  public getPlayer(): RacerEntity {
    return this.racers[0];
  }

  public givePlayerItem(item: ItemType): void {
    const p = this.getPlayer();
    if (!p) return;
    this.grantItemToRacer(p, item);
  }

  public triggerPlayerMorph(morph: MorphState): void {
    const p = this.getPlayer();
    if (!p) return;
    this.setRacerMorph(p, morph, 7.0);
  }

  public setWeatherOverride(phase: WeatherPhase): void {
    this.manualWeatherOverride = phase;
    this.weather.setPhase(phase, false);
  }

  public launchPlayerStunt(): void {
    const p = this.getPlayer();
    if (!p) return;
    p.airborne = true;
    p.hopVel = 24;
    p.hopHeight = Math.max(p.hopHeight, 0.5);
    p.stuntRoll = 0;
    p.stuntPitch = 0;
    p.stuntAccumAngle = 0;
    p.stuntCount = 0;
  }

  public triggerDebugTakedownCam(): void {
    const rival = this.racers[1] || this.racers[0];
    if (!rival) return;
    this.applySpinOut(rival);
    this.startTakedownCam(rival, 'TAKEDOWN!');
  }

  private grantItemToRacer(r: RacerEntity, item: ItemType): void {
    r.heldItem = item;
    r.rouletteTimer = 0;
    if (item === 'triple_bricks') {
      r.itemCharges = 3;
      r.orbitingBricks = 3;
      this.syncOrbitMeshes(r);
    } else if (item === 'none') {
      r.itemCharges = 0;
      r.orbitingBricks = 0;
      this.syncOrbitMeshes(r);
    } else {
      r.itemCharges = 1;
    }
  }

  private syncOrbitMeshes(r: RacerEntity): void {
    r.orbitGroup.visible = r.orbitingBricks > 0;
    for (let i = 0; i < r.orbitMeshes.length; i++) {
      r.orbitMeshes[i].visible = i < r.orbitingBricks;
    }
  }

  public triggerPlayerSpinOut(): void {
    const p = this.getPlayer();
    if (!p) return;
    this.applySpinOut(p);
  }

  public finishRaceNow(): void {
    const p = this.getPlayer();
    if (!p) return;
    p.lap = this.totalLaps + 1;
    p.finished = true;
    p.finishTime = Math.max(45, this.raceTime);
    this.enterGameOver();
  }

  public step(rawDt: number, input: InputState): void {
    if (!this.ready) return;

    // Lightweight FPS monitor & dynamic mobile DPR scaler (auto mode)
    this.frameCounter++;
    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fps = Math.round(this.fpsFrames / Math.max(0.01, this.fpsAccum));
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      if (this.graphicsQuality === 'auto' && this.fps < 42) {
        this.lowFpsDuration += 0.5;
        if (this.lowFpsDuration >= 1.5 && this.dynamicDprScale > 0.72) {
          this.dynamicDprScale = Math.max(0.7, this.dynamicDprScale - 0.14);
          const baseMax = this.effectiveQuality === 'ultra_low' ? 0.9 : 1.15;
          this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, baseMax) * this.dynamicDprScale);
          this.renderer.shadowMap.enabled = false;
          this.sunLight.castShadow = false;
          this.lowFpsDuration = 0;
        }
      } else {
        this.lowFpsDuration = 0;
      }
    }

    if (this.hornCooldown > 0) this.hornCooldown = Math.max(0, this.hornCooldown - rawDt);
    for (let i = this.raceFeed.length - 1; i >= 0; i--) {
      this.raceFeed[i].age += rawDt;
      if (this.raceFeed[i].age > 4.2) this.raceFeed.splice(i, 1);
    }

    if (this.paused) {
      if (this.photoMode) {
        this.updateCamera(rawDt, false);
      }
      return;
    }

    if (input.horn && !this.prevHornInput && (this.screen === 'playing' || this.screen === 'countdown')) {
      this.triggerHorn();
    }
    this.prevHornInput = input.horn;

    // Handle Slow-Motion Takedown Cam time scaling
    let timeScale = 1.0;
    if (this.takedownCamTimer > 0 && this.screen === 'playing') {
      this.takedownCamTimer -= rawDt;
      timeScale = 0.28;
      if (this.takedownCamTimer <= 0) {
        this.takedownCamTimer = 0;
      }
    }
    const dt = rawDt * timeScale;

    this.track.update(dt);
    this.updateBlades(dt);
    this.updateCrates(dt);
    if (this.effectiveQuality !== 'ultra_low' || (this.frameCounter & 1) === 0) {
      this.updateGoldTokens(this.effectiveQuality === 'ultra_low' ? dt * 2 : dt);
    }
    this.updateEmpRings(dt);
    this.updateGrappleFxs(dt);

    const p0 = this.getPlayer();
    // Dynamic reactive music energy (opens filter + adds sparkle during Nitrous, Overdrive, Boosts, or high combos!)
    const audioEnergy =
      this.screen === 'playing' && p0
        ? this.overdriveActive
          ? 1.0
          : this.nitrousActive
            ? 0.85
            : p0.boostTimer > 0 || p0.hyperStarTimer > 0
              ? 0.65
              : Math.min(0.4, (this.comboMultiplier - 1) * 0.12)
        : 0.15;
    this.audio.updateRadio(rawDt, this.screen === 'playing' || this.screen === 'countdown', audioEnergy);

    // Update weather & headlight beams
    if (this.screen === 'playing') {
      const targetWeather: WeatherPhase =
        this.manualWeatherOverride ||
        (this.saveData.weatherSelection !== 'dynamic'
          ? this.saveData.weatherSelection
          : this.weather.getPhaseForLap(p0 ? p0.lap : 1));
      if (this.weather.currentPhase !== targetWeather) {
        this.weather.setPhase(targetWeather, false);
        const weatherLabels: Record<WeatherPhase, string> = {
          afternoon: 'GOLDEN COAST DAYLIGHT',
          sunset: 'CORAL SUNSET DUSK!',
          neon_night: 'NEON COASTAL NIGHT!',
          thunderstorm: 'TROPICAL NIGHT STORM!',
        };
        this.hud.showBanner(weatherLabels[targetWeather], targetWeather === 'sunset' ? '#ff8c00' : '#7df9ff', 1.7);
      }
    }
    this.weather.update(rawDt, p0 ? p0.worldPos : this._vecA.set(0, 0, 0), () => {
      if (this.screen === 'playing') this.audio.playThunder();
    });
    for (const r of this.racers) {
      if (r.nemesisCrown && r.nemesisCrown.visible) {
        r.nemesisCrown.rotation.y += rawDt * 3.2;
        r.nemesisCrown.position.y = 3.05 + Math.sin(this.raceTime * 4.5) * 0.22;
      }
      for (const beam of r.headlightBeams) {
        (beam.material as THREE.MeshBasicMaterial).opacity = this.weather.currentHeadlightOpacity;
        beam.visible = this.weather.currentHeadlightOpacity > 0.02;
      }
    }

    if (this.screen === 'title') {
      this.titleAngle += rawDt * 0.26;
      for (const r of this.racers) {
        this.stepRacerAI(r, dt, true);
      }
      this.updateTraffic(dt, true);
      this.updateStandings();
      this.particles.update(dt);
      this.audio.updateEngine(0, false, 0, false);
      this.updateCamera(rawDt, false);
      this.syncHudThrottled(rawDt);
      return;
    }

    if (this.screen === 'garage') {
      this.garageAngle += rawDt * 0.55;
      const p = this.getPlayer();
      if (p) {
        p.visualYaw = Math.sin(this.garageAngle * 0.5) * 0.08;
        this.syncRacerTransform(p, 0);
      }
      this.particles.update(dt);
      this.audio.updateEngine(0, false, 0, false);
      this.updateCamera(rawDt, false);
      this.syncHudThrottled(rawDt);
      return;
    }

    if (this.screen === 'track_builder') {
      this.builderAngle += rawDt * 0.14;
      this.particles.update(rawDt);
      this.audio.updateEngine(0, false, 0, false);
      this.updateCamera(rawDt, false);
      this.syncHudThrottled(rawDt);
      return;
    }

    if (this.screen === 'countdown') {
      this.countdown -= rawDt;
      const secCeil = Math.ceil(this.countdown);
      if (secCeil < this.lastCountdownBeep && secCeil >= 1 && secCeil <= 3) {
        this.lastCountdownBeep = secCeil;
        this.audio.playCountdown(false);
      }

      const player = this.getPlayer();
      if (input.accelerate && this.countdown <= 1.5) {
        this.launchHoldTime += rawDt;
        if (Math.random() < 0.55) this.emitExhaustFlame(player, false);
      } else if (!input.accelerate) {
        this.launchHoldTime = 0;
      }

      if (this.countdown <= 0) {
        this.screen = 'playing';
        this.currentLapStartTime = 0;
        this.goGraceTimer = 0.35;
        this.audio.playCountdown(true);
        if (input.accelerate && this.launchHoldTime >= 0.15 && this.launchHoldTime <= 1.25) {
          this.triggerLaunchBoost(player, true);
        } else if (input.accelerate && this.launchHoldTime > 1.25) {
          this.triggerLaunchBoost(player, false);
        } else {
          const goBanner =
            this.mode === 'cat_and_mouse'
              ? 'OUTRUN THE ENFORCER RIG!'
              : this.mode === 'elimination'
                ? 'SURVIVE KNOCKOUT! DON\'T BE LAST!'
                : this.mode === 'time_trial'
                  ? 'TIME TRIAL! BEAT THE GHOST!'
                  : this.mode === 'drift_challenge'
                    ? 'DRIFT CHALLENGE! SCORE BIG IN 90s!'
                    : this.mode === 'stunt_arena'
                      ? 'STUNT ARENA! HIT MEGA RAMPS & FLIP!'
                      : this.mode === 'online_race'
                        ? `ONLINE RACE • ROOM ${this.social.currentRoomCode}!`
                        : this.nemesisName
                          ? `GO! BEAT NEMESIS ${this.nemesisName}!`
                          : 'GO! GO! GO!';
          this.hud.showBanner(goBanner, this.mode === 'cat_and_mouse' || this.mode === 'elimination' ? '#ff2a3c' : '#00ffaa', 1.45);
        }
      }
      for (const r of this.racers) {
        this.syncRacerTransform(r, 0);
      }
      this.particles.update(rawDt);
      const revRatio = input.accelerate ? 0.55 + Math.min(0.6, this.launchHoldTime * 0.5) : 0.18;
      this.audio.updateEngine(revRatio, false, 0, true);
      this.updateCamera(rawDt, false);
      this.syncHudThrottled(rawDt);
      return;
    }

    if (this.screen === 'playing') {
      this.simFrameCounter++;
      this.raceTime += dt;
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.comboTimer = 0;
          this.comboMultiplier = 1;
        }
      }

      // Overdrive timer
      if (this.overdriveActive) {
        this.overdriveTimer -= dt;
        if (this.overdriveTimer <= 0) {
          this.overdriveActive = false;
          this.overdriveTimer = 0;
        }
      }

      // Heat gentle decay when out of combat
      if (this.heatDecayTimer > 0) {
        this.heatDecayTimer -= dt;
      } else if (this.heatPoints > 0) {
        this.heatPoints = Math.max(0, this.heatPoints - dt * 10);
        this.heatLevel = Math.min(5, Math.floor(this.heatPoints / 100));
      }

      if (this.goGraceTimer > 0) {
        this.goGraceTimer -= dt;
        const player = this.getPlayer();
        if (!this.launchBoostAwarded && input.accelerate) {
          this.triggerLaunchBoost(player, false);
        }
      }

      for (const r of this.racers) {
        if (r.eliminated) continue;
        if (r.palette.isPlayer && !r.finished && !r.wrecked) {
          const effInput = this.saveData.assists?.simpleMode
            ? { ...input, accelerate: !input.brake }
            : input;
          this.stepPlayerRacer(r, dt, effInput);
          // Simple Mode gentle lane centering when not steering
          if (this.saveData.assists?.simpleMode && Math.abs(effInput.steerAxis) < 0.05) {
            r.lateral *= Math.max(0, 1 - dt * 1.15);
          }
        } else {
          this.stepRacerAI(r, dt, false);
        }
      }
      this.resolveRacerCollisions();
      if (this.effectiveQuality !== 'ultra_low' || this.simFrameCounter % 2 === 0) {
        this.updateTraffic(dt, false);
        this.updateInterceptors(dt);
      }
      this.updateBricks(dt);
      this.updateTraps(dt);
      this.updateStandings();

      if (this.mode === 'elimination') {
        this.updateEliminationMode(dt);
      }
      if (this.mode === 'time_trial') {
        this.updateGhostRacer(dt);
      }

      const p = this.getPlayer();
      const kmh = Math.abs(p.speed) * 3.2;
      if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
      if (kmh >= 290) this.unlockAchievement('speed_demon');

      // Nitro Canister pickups from Track Builder / Stunt Arena
      for (const nc of this.track.nitroCanisters) {
        if (!nc.active) continue;
        const dT = Math.abs(this.wrappedDeltaT(p.trackT, nc.t)) * this.track.totalLength;
        if (dT < 4.5 && Math.abs(p.lateral - nc.lateral) < 3.4) {
          nc.active = false;
          nc.respawnTimer = 8.0;
          nc.mesh.visible = false;
          this.nitrous = Math.min(100, this.nitrous + 45);
          this.score += 120;
          this.audio.playCoinPickup();
          this.hud.showBanner('⚡ +45% NITRO CANISTER!', '#00f0ff', 1.1);
        }
      }

      // Drift Challenge & Stunt Arena scoring + 90s countdown
      if (p.drifting && kmh > 45) {
        const pts = Math.round(dt * (75 + p.driftTier * 55) * this.comboMultiplier);
        this.driftScore += pts;
        if (this.mode === 'drift_challenge') this.score += pts;
      }
      if (p.airborne) {
        const pts = Math.round(dt * 190 * this.comboMultiplier);
        this.stuntScore += pts;
        if (this.mode === 'stunt_arena') this.score += pts;
      }
      if (this.modeTimeRemaining !== null) {
        this.modeTimeRemaining -= dt;
        if (this.modeTimeRemaining <= 0) {
          this.modeTimeRemaining = 0;
          p.finished = true;
          p.finishTime = this.raceTime;
          this.enterGameOver();
        }
      }

      // Rearview / Incoming Hazard Warning
      this.rearWarning = this.computeRearWarning(p);

      const speedLineTarget = this.overdriveActive
        ? 1.0
        : this.nitrousActive
          ? 0.85
          : p.boostTimer > 0 || p.hyperStarTimer > 0
            ? 0.55
            : kmh > 205
              ? Math.min(0.42, (kmh - 205) / 140)
              : 0;
      this.particles.setSpeedLines(speedLineTarget, this.overdriveActive);
      this.audio.updateEngine(p.speed / p.maxSpeed, p.drifting, p.driftTier, true);
    } else if (this.screen === 'gameover') {
      this.titleAngle += rawDt * 0.55;
      for (const r of this.racers) {
        if (!r.eliminated) this.stepRacerAI(r, dt, true);
      }
      this.particles.setSpeedLines(0);
      this.audio.updateEngine(0, false, 0, false);
    }

    this.particles.update(dt);
    this.updateCamera(rawDt, false);
    this.syncHudThrottled(rawDt);
  }

  private syncHudThrottled(rawDt: number, force = false): void {
    this.hudUpdateAccum += rawDt;
    const countCeil = this.screen === 'countdown' ? Math.ceil(this.countdown) : -1;
    const discreteChange =
      force ||
      this.screen !== this.lastHudScreen ||
      countCeil !== this.lastHudCountdown ||
      this.paused !== this.lastHudPaused;
    // Update HUD DOM at ~14Hz steady state (every 70ms), or instantaneously on any discrete state transition
    const interval = this.effectiveQuality === 'ultra_low' ? 0.095 : 0.068;
    if (discreteChange || this.hudUpdateAccum >= interval) {
      const dtToPass = this.hudUpdateAccum;
      this.hudUpdateAccum = 0;
      this.lastHudScreen = this.screen;
      this.lastHudCountdown = countCeil;
      this.lastHudPaused = this.paused;
      this.hud.update(this.getSnapshot(), dtToPass, this.getMinimapDots());
    }
  }

  private updateEliminationMode(dt: number): void {
    const alive = this.racers.filter((r) => !r.eliminated && !r.wrecked);
    if (alive.length <= 1) {
      const p = this.getPlayer();
      if (p && !p.finished) {
        p.finished = true;
        p.finishTime = this.raceTime;
        this.enterGameOver();
      }
      return;
    }

    this.eliminationTimer -= dt;
    if (this.eliminationTimer <= 0) {
      this.eliminationTimer = 20;
      // Knock out the last-place active racer!
      alive.sort((a, b) => a.totalProgress - b.totalProgress);
      const victim = alive[0];
      if (!victim) return;
      victim.eliminated = true;
      victim.wrecked = true;
      victim.root.visible = false;
      this.eliminatedCount += 1;
      this.audio.playElimination();
      this.particles.burst(victim.worldPos, 0xff2a3c, 28, 18, 1.4);

      if (victim.palette.isPlayer) {
        this.hud.showBanner('💥 ELIMINATED! KNOCKED OUT!', '#ff2a3c', 1.8);
        this.enterGameOver();
      } else {
        this.hud.showBanner(`☠ ${victim.palette.name} ELIMINATED! (${alive.length - 1} LEFT)`, '#ff8c00', 1.6);
        if (alive.length - 1 <= 1) {
          const p = this.getPlayer();
          p.finished = true;
          p.finishTime = this.raceTime;
          this.enterGameOver();
        }
      }
    }
  }

  private updateGhostRacer(dt: number): void {
    const p = this.getPlayer();
    if (!p) return;
    const lapElapsed = this.raceTime - this.currentLapStartTime;

    // Record player's lap trace at ~8Hz
    this.ghostRecordAccum += dt;
    if (this.ghostRecordAccum >= 0.12 && this.currentLapGhost.length < 520) {
      this.ghostRecordAccum = 0;
      this.currentLapGhost.push({
        time: Math.round(lapElapsed * 100) / 100,
        t: p.trackT,
        lateral: Math.round(p.lateral * 100) / 100,
        hopHeight: Math.round(p.hopHeight * 100) / 100,
        visualYaw: Math.round(p.visualYaw * 100) / 100,
      });
    }

    if (!this.ghostRoot || this.activeGhostFrames.length < 2) {
      if (this.ghostRoot) this.ghostRoot.visible = false;
      this.ghostDelta = null;
      return;
    }

    this.ghostRoot.visible = true;
    const frames = this.activeGhostFrames;
    let idx = 0;
    while (idx < frames.length - 2 && frames[idx + 1].time < lapElapsed) {
      idx++;
    }
    const a = frames[idx];
    const b = frames[Math.min(frames.length - 1, idx + 1)];
    const span = Math.max(0.001, b.time - a.time);
    const alpha = THREE.MathUtils.clamp((lapElapsed - a.time) / span, 0, 1);

    let dtT = b.t - a.t;
    if (dtT < -0.5) dtT += 1;
    if (dtT > 0.5) dtT -= 1;
    const gt = ((a.t + dtT * alpha) % 1 + 1) % 1;
    const gLat = a.lateral + (b.lateral - a.lateral) * alpha;
    const gHop = a.hopHeight + (b.hopHeight - a.hopHeight) * alpha;
    const gYaw = a.visualYaw + (b.visualYaw - a.visualYaw) * alpha;

    const frame = this.track.sampleAtInto(gt, this._frame);
    this.ghostRoot.position
      .copy(frame.position)
      .addScaledVector(frame.right, gLat)
      .addScaledVector(frame.normal, 0.08 + gHop);
    this._vecA.copy(frame.tangent).negate();
    this._mat4.makeBasis(frame.right, frame.normal, this._vecA);
    this.ghostRoot.quaternion.setFromRotationMatrix(this._mat4);
    this.ghostRoot.rotateY(gYaw);

    // Live split-time delta vs Ghost (negative = player ahead of ghost!)
    const diffT = this.wrappedDeltaT(p.trackT, gt);
    const metersAhead = diffT * this.track.totalLength;
    const speedRef = Math.max(30, p.speed);
    this.ghostDelta = Math.round((-metersAhead / speedRef) * 100) / 100;
  }

  private triggerLaunchBoost(r: RacerEntity, perfect: boolean): void {
    this.launchBoostAwarded = true;
    r.boostTimer = perfect ? 1.5 : 0.95;
    r.boostBonus = perfect ? 30 : 20;
    r.speed = perfect ? 46 : 34;
    this.audio.playBoost(perfect ? 1.45 : 1.1);
    this.cameraShake = perfect ? 0.35 : 0.2;
    this.score += perfect ? 250 : 120;
    this.hud.showBanner(perfect ? 'PERFECT LAUNCH!' : 'LAUNCH BOOST!', perfect ? '#ffe600' : '#00ffaa', 1.2);
    this.particles.burst(r.worldPos, perfect ? 0xffe600 : 0x00ffaa, 22, 15, 1.15);
  }

  private applyMorphVisuals(r: RacerEntity, state: MorphState): void {
    r.morphVisuals.gliderGroup.visible = state === 'glider';
    r.morphVisuals.hoverGroup.visible = state === 'hovercraft';
    r.morphVisuals.monsterGroup.visible = state === 'monster';
    // Lift chassis slightly when in Monster Truck mode
    r.chassisModel.position.y = state === 'monster' ? 0.65 : state === 'hovercraft' ? 0.28 : 0;
  }

  private setRacerMorph(r: RacerEntity, morph: MorphState, duration = 6.5): void {
    if (r.palette.isJuggernaut) return;
    if (r.morphState === morph && morph !== 'standard') {
      r.morphTimer = Math.max(r.morphTimer, duration);
      return;
    }
    r.morphState = morph;
    r.morphTimer = morph === 'standard' ? 0 : duration;
    this.applyMorphVisuals(r, morph);

    const colorHex =
      morph === 'glider' ? 0x38bdf8 : morph === 'hovercraft' ? 0x06b6d4 : morph === 'monster' ? 0xff7b00 : 0xffffff;
    this.particles.burst(r.worldPos.clone().add(new THREE.Vector3(0, 1.2, 0)), colorHex, 20, 14, 1.1);

    if (morph === 'glider') {
      r.airborne = true;
      r.hopVel = Math.max(r.hopVel, 17);
      r.hopHeight = Math.max(r.hopHeight, 0.4);
      r.boostTimer = Math.max(r.boostTimer, 1.2);
      r.boostBonus = Math.max(r.boostBonus, 18);
    }

    if (r.palette.isPlayer) {
      this.audio.playMorph();
      if (morph !== 'standard') {
        const names = {
          glider: 'GLIDER MORPH! SOAR!',
          hovercraft: 'HOVERCRAFT MORPH!',
          monster: 'MONSTER TRUCK MORPH!',
        };
        this.hud.showBanner(names[morph], `#${colorHex.toString(16).padStart(6, '0')}`, 1.3);
      }
    }
  }

  private updateStatusTimers(r: RacerEntity, dt: number): void {
    if (r.invulnTimer > 0) r.invulnTimer -= dt;
    if (r.wobbleTimer > 0) r.wobbleTimer = Math.max(0, r.wobbleTimer - dt);

    // Morph timer expiry
    if (r.morphState !== 'standard') {
      r.morphTimer -= dt;
      if (r.morphState === 'hovercraft' && Math.random() < 0.65) {
        const frame = this.track.sampleAt(r.trackT);
        this.particles.emit(
          r.worldPos.clone().addScaledVector(frame.tangent, -1.6).addScaledVector(frame.normal, 0.25),
          frame.tangent.clone().multiplyScalar(-10).addScaledVector(frame.normal, 3 + Math.random() * 2),
          0x22d3ee,
          0.65,
          0.25,
          12
        );
      }
      if (r.morphTimer <= 0 && !r.airborne) {
        this.setRacerMorph(r, 'standard', 0);
      }
    }

    // Orbiting bricks visual spin
    if (r.orbitingBricks > 0) {
      r.orbitGroup.visible = true;
      r.orbitGroup.rotation.y += dt * 4.8;
    } else {
      r.orbitGroup.visible = false;
    }

    // Hyper Star rainbow invincibility
    if (r.hyperStarTimer > 0) {
      r.hyperStarTimer -= dt;
      r.wasHyperStar = true;
      applyRainbowOverride(r.chassisModel, this.raceTime * 1.8 + r.trackT * 5);
      if (Math.random() < 0.75) {
        const rainbowHex = new THREE.Color().setHSL((this.raceTime * 1.5 + Math.random() * 0.2) % 1, 1, 0.58).getHex();
        const frame = this.track.sampleAt(r.trackT);
        this.particles.emit(
          r.worldPos.clone().addScaledVector(frame.normal, 0.8),
          frame.tangent.clone().multiplyScalar(-12).add(new THREE.Vector3((Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6)),
          rainbowHex,
          0.95,
          0.35,
          6
        );
      }
      if (r.hyperStarTimer <= 0) {
        r.hyperStarTimer = 0;
        r.wasHyperStar = false;
        this.restoreRacerMaterials(r);
      }
    } else if (r.wasHyperStar) {
      r.wasHyperStar = false;
      this.restoreRacerMaterials(r);
    }

    // EMP Zap / Pulse shrink + sparks
    if (r.empTimer > 0) {
      r.empTimer -= dt;
      r.bodyPivot.scale.lerp(new THREE.Vector3(0.68, 0.68, 0.68), Math.min(1, dt * 12));
      if (Math.random() < 0.45) {
        this.particles.emit(
          r.worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.0, (Math.random() - 0.5) * 1.4)),
          new THREE.Vector3((Math.random() - 0.5) * 8, 5, (Math.random() - 0.5) * 8),
          0x38bdf8,
          0.6,
          0.2,
          4
        );
      }
      if (r.empTimer <= 0) r.empTimer = 0;
    } else {
      r.bodyPivot.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 10));
    }
  }

  private addComboAndNitrous(nitroGain: number, scoreGain: number, bumpCombo = true): void {
    const car = getCarById(this.saveData.equippedCar);
    this.nitrous = Math.min(100, this.nitrous + nitroGain * car.nitrousMod);
    if (bumpCombo) {
      this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
      if (this.comboMultiplier > this.maxCombo) this.maxCombo = this.comboMultiplier;
      this.comboTimer = 4.6;
    } else if (this.comboTimer > 0) {
      this.comboTimer = Math.max(this.comboTimer, 3.2);
    }
    this.score += Math.round(scoreGain * this.comboMultiplier);
  }

  private stepPlayerRacer(r: RacerEntity, dt: number, input: InputState): void {
    const steerInput =
      Math.abs(input.steerAxis) > 0.05 ? input.steerAxis : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    r.steerVisual = THREE.MathUtils.lerp(r.steerVisual, steerInput, Math.min(1, dt * 12));

    if (r.rouletteTimer > 0) {
      r.rouletteTimer -= dt;
      if (r.rouletteTimer <= 0) {
        this.assignRandomItem(r);
      }
    }

    const itemPressed = input.useItem && !this.prevUseItem;
    this.prevUseItem = input.useItem;
    if (itemPressed && r.heldItem !== 'none' && r.spinOutTimer <= 0 && !r.airborne) {
      this.activateItem(r);
    }

    // Plasma Nitrous & Overdrive activation (double-tap Nitrous or trigger at Drift Tier 2+ / Chain x3+!)
    const nitroJustPressed = input.nitrous && !this.prevNitroInput;
    this.prevNitroInput = input.nitrous;
    if (nitroJustPressed && r.spinOutTimer <= 0) {
      const isDoubleTap = this.raceTime - this.lastNitroTapTime < 0.45;
      this.lastNitroTapTime = this.raceTime;
      if (
        (isDoubleTap || r.driftTier >= 2 || this.comboMultiplier >= 3) &&
        this.nitrous >= 30 &&
        !this.overdriveActive
      ) {
        this.nitrousActive = true;
        this.activateOverdrive();
      }
    }

    if (input.nitrous && r.spinOutTimer <= 0) {
      if (!this.nitrousActive && this.nitrous >= 15) {
        this.nitrousActive = true;
        this.audio.playNitrousStart();
        this.cameraShake = 0.24;
      }
    } else if (!input.nitrous && this.nitrousActive && !this.overdriveActive) {
      this.nitrousActive = false;
    }
    if (this.nitrousActive || this.overdriveActive) {
      const car = getCarById(this.saveData.equippedCar);
      const drainRate = (this.overdriveActive ? 26 : 34) / Math.max(0.85, car.nitrousMod);
      this.nitrous = Math.max(0, this.nitrous - dt * drainRate);
      if (this.nitrous <= 0.1 || r.spinOutTimer > 0) {
        this.nitrousActive = false;
        this.overdriveActive = false;
        this.overdriveTimer = 0;
      }
    }

    this.updateStatusTimers(r, dt);

    if (r.spinOutTimer > 0) {
      r.spinOutTimer -= dt;
      r.drifting = false;
      r.driftTime = 0;
      r.driftTier = 0;
      r.speed = Math.max(0, r.speed - 52 * dt);
      r.visualYaw += dt * 11.5;
      r.dizzyGroup.visible = true;
      r.dizzyGroup.rotation.y += dt * 7.5;
      if (r.spinOutTimer <= 0) {
        r.dizzyGroup.visible = false;
        r.visualYaw = 0;
        r.invulnTimer = 1.4;
      }
    } else {
      r.dizzyGroup.visible = false;

      if (r.boostTimer > 0) {
        r.boostTimer -= dt;
        if (r.boostTimer <= 0) r.boostBonus = 0;
      }

      const assists = this.saveData.assists || createDefaultAssists();
      const accelActive = input.accelerate || (assists.autoAccelerate && !input.brake);
      const adjSteer = THREE.MathUtils.clamp(steerInput * assists.steeringSensitivity, -1.35, 1.35);

      const coinSpeedBonus = Math.min(10, r.coinsCollected) * 0.65;
      const starBonus = r.hyperStarTimer > 0 ? 24 : 0;
      const nitroBonus = this.overdriveActive ? 42 : this.nitrousActive ? 28 : 0;
      const morphBonus =
        r.morphState === 'glider' ? 12 : r.morphState === 'hovercraft' ? 10 : r.morphState === 'monster' ? 6 : 0;
      const empMult = r.empTimer > 0 ? 0.68 : 1.0;
      const wobbleMult = r.wobbleTimer > 0 ? 0.78 : 1.0;
      const targetMax =
        (r.maxSpeed + coinSpeedBonus + morphBonus) * empMult * wobbleMult * this.track.surfaceSpeedMult +
        r.boostBonus +
        starBonus +
        nitroBonus;

      let targetPitch = 0;
      if (accelActive || this.nitrousActive) {
        const baseAccel = 42 + this.playerStats.accelMod;
        const accel =
          this.nitrousActive || r.boostTimer > 0 || r.hyperStarTimer > 0 ? baseAccel + 44 : baseAccel;
        r.speed = Math.min(targetMax, r.speed + accel * dt);
        targetPitch = this.nitrousActive || r.boostTimer > 0 ? 0.065 : 0.025;
      } else if (input.brake) {
        r.speed = Math.max(-14, r.speed - 54 * dt);
        targetPitch = -0.055;
      } else {
        // Coast cleanly down to a complete stop when no throttle is held
        r.speed = THREE.MathUtils.lerp(r.speed, 0, Math.min(1, dt * 1.9));
        if (Math.abs(r.speed) < 0.25) r.speed = 0;
      }
      r.suspensionPitch = THREE.MathUtils.lerp(r.suspensionPitch, targetPitch, Math.min(1, dt * 8));

      // Dynamic LED Brake Light glow when braking or drifting
      setBrakeLightGlow(r.chassisModel, input.brake ? 3.5 : r.drifting ? 2.4 : 1.15);

      this.updateSlipstream(r, dt);

      // Mid-Air Stunt Controls!
      if (r.airborne) {
        r.drifting = false;
        const rollDir =
          (input.stuntRollLeft ? 1 : 0) - (input.stuntRollRight ? 1 : 0) - adjSteer;
        const pitchDir = (accelActive ? -1 : 0) + (input.brake ? 1 : 0);

        const spinRate = 7.4 * (1 + (this.playerStats.driftChargeMult - 1) * 0.4);
        let deltaAngle = 0;
        if (Math.abs(rollDir) > 0.1) {
          const dRoll = Math.sign(rollDir) * spinRate * dt;
          r.stuntRoll += dRoll;
          deltaAngle += Math.abs(dRoll);
        }
        if (Math.abs(pitchDir) > 0.1 && r.morphState !== 'glider') {
          const dPitch = Math.sign(pitchDir) * spinRate * 0.85 * dt;
          r.stuntPitch += dPitch;
          deltaAngle += Math.abs(dPitch);
        }

        if (deltaAngle > 0) {
          r.stuntAccumAngle += deltaAngle;
          if (Math.random() < 0.65) {
            this._vecA.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8);
            this.particles.emit(r.worldPos, this._vecA, 0xffe600, 0.7, 0.26, 4);
          }
          const completed = Math.floor(r.stuntAccumAngle / (Math.PI * 1.75));
          if (completed > r.stuntCount) {
            r.stuntCount = completed;
            this.audio.playStuntSpin(r.stuntCount);
            this.particles.burst(r.worldPos, 0xff2a85, 12, 12, 0.9);
            this.hud.showBanner(
              r.stuntCount === 1 ? 'BARREL ROLL! x1' : `AIR STUNT COMBO x${r.stuntCount}!`,
              '#ffe600',
              0.95
            );
          }
        }

        const airSteer = r.morphState === 'glider' ? 19.5 : 10.5;
        r.lateralVel = THREE.MathUtils.lerp(r.lateralVel, adjSteer * airSteer, dt * 5);
      } else {
        const wetGripFactor =
          (this.weather.currentPhase === 'thunderstorm' ? 0.9 : 1.0) * this.track.surfaceGrip;
        const effectiveGrip = (24.5 + this.playerStats.gripMod) * wetGripFactor;

        // Subtle cornering centrifugal feel: adds arcade weight in bends without ever overpowering player steering.
        const trackFrame = this.track.sampleAtInto(r.trackT, this._frame);
        const speedRatio = r.speed > 8 ? Math.min(1.35, r.speed / 62) : 0;
        const rawCentrifugal =
          speedRatio > 0
            ? THREE.MathUtils.clamp(-trackFrame.curvature * 42 * speedRatio * speedRatio, -5.2, 5.2)
            : 0;
        // When the player actively counter-steers, reduce centrifugal push so turning away from walls is instant.
        const centrifugalPush =
          Math.abs(adjSteer) > 0.12 && Math.sign(adjSteer) !== Math.sign(rawCentrifugal)
            ? rawCentrifugal * 0.35
            : rawCentrifugal;

        const canDrift = input.drift && r.speed > 24 && (accelActive || this.nitrousActive);
        if (canDrift) {
          if (!r.drifting) {
            r.drifting = true;
            r.driftDir = Math.abs(adjSteer) > 0.1 ? Math.sign(adjSteer) : 0;
            r.driftTime = 0;
            r.driftTier = 0;
            if (r.hopHeight <= 0.02) {
              r.hopVel = 5.4;
            }
          }
          if (r.driftDir === 0 && Math.abs(adjSteer) > 0.1) {
            r.driftDir = Math.sign(adjSteer);
          }

          if (r.driftDir !== 0) {
            const leanBonus = Math.sign(adjSteer) === r.driftDir ? 1.35 : 0.78;
            r.driftTime += dt * leanBonus * this.playerStats.driftChargeMult;
            // Continuously charge Nitrous while drifting!
            this.nitrous = Math.min(100, this.nitrous + dt * 11 * leanBonus);

            // Track drift distance for challenges & achievements
            const dMeters = Math.abs(r.speed) * dt;
            this.driftMeters += dMeters;
            this.saveData.totalDriftMeters = (this.saveData.totalDriftMeters ?? 0) + dMeters;
            this.recordChallengeProgress('drift_meters', dMeters);
            if ((this.saveData.totalDriftMeters ?? 0) >= 1000) {
              this.unlockAchievement('drift_king');
            }

            const prevTier = r.driftTier;
            if (r.driftTime >= 2.2) r.driftTier = 3;
            else if (r.driftTime >= 1.35) r.driftTier = 2;
            else if (r.driftTime >= 0.6) r.driftTier = 1;
            else r.driftTier = 0;

            if (r.driftTier > prevTier) {
              this.audio.playDriftTier(r.driftTier);
            }

            const driftCenterPull = assists.driftAssist ? -r.lateral * 0.35 : 0;
            const driftLatSpeed =
              r.driftDir * 4.8 + adjSteer * (effectiveGrip * 0.96) + centrifugalPush * 0.4 + driftCenterPull;
            r.lateralVel = THREE.MathUtils.lerp(r.lateralVel, driftLatSpeed, Math.min(1, dt * 11.5 * wetGripFactor));
            r.visualYaw = THREE.MathUtils.lerp(r.visualYaw, -r.driftDir * 0.36 - adjSteer * 0.18, Math.min(1, dt * 10));
            r.visualRoll = THREE.MathUtils.lerp(r.visualRoll, -r.driftDir * 0.12 - adjSteer * 0.05, Math.min(1, dt * 9));

            this.emitDriftSparks(r);
          } else {
            r.lateralVel = THREE.MathUtils.lerp(
              r.lateralVel,
              adjSteer * effectiveGrip * 0.95 + centrifugalPush * 0.5,
              Math.min(1, dt * 12)
            );
          }
        } else {
          if (r.drifting) {
            if (r.driftTier === 1 || r.driftTier === 2 || r.driftTier === 3) {
              this.triggerDriftBoost(r, r.driftTier);
            }
            r.drifting = false;
            r.driftDir = 0;
            r.driftTime = 0;
            r.driftTier = 0;
          }
          const steerSpeed = effectiveGrip * (0.72 + 0.28 * Math.min(1, Math.abs(r.speed) / 28));
          const targetLatVel = adjSteer * steerSpeed + centrifugalPush;
          const steerLerp = Math.abs(adjSteer) > 0.05 ? 15.0 : 11.5;
          r.lateralVel = THREE.MathUtils.lerp(r.lateralVel, targetLatVel, Math.min(1, dt * steerLerp * wetGripFactor));
          r.visualYaw = THREE.MathUtils.lerp(r.visualYaw, -adjSteer * 0.2, Math.min(1, dt * 12));
          r.visualRoll = THREE.MathUtils.lerp(r.visualRoll, -adjSteer * 0.1, Math.min(1, dt * 11));
        }

        r.stuntRoll = THREE.MathUtils.lerp(
          r.stuntRoll,
          r.wobbleTimer > 0 ? Math.sin(this.raceTime * 28) * 0.32 : 0,
          dt * 12
        );
        r.stuntPitch = THREE.MathUtils.lerp(r.stuntPitch, 0, dt * 12);
      }
    }

    if (this.nitrousActive && Math.random() < 0.92) {
      this.emitExhaustFlame(r, true);
    } else if ((r.boostTimer > 0 || r.hyperStarTimer > 0) && Math.random() < 0.8) {
      this.emitExhaustFlame(r, false);
    }

    this.integrateRacerMotion(r, dt);
    this.checkTrackInteractions(r);
  }

  private updateSlipstream(r: RacerEntity, dt: number): void {
    if (r.speed < 38 || r.boostTimer > 0.25 || r.airborne) {
      r.slipstreamTimer = Math.max(0, r.slipstreamTimer - dt * 1.8);
      return;
    }
    let draftingTarget: RacerEntity | null = null;
    for (const other of this.racers) {
      if (other.palette.id === r.palette.id || other.finished || other.wrecked) continue;
      const dtAhead = ((other.trackT - r.trackT) + 1) % 1;
      const distAhead = dtAhead * this.track.totalLength;
      if (distAhead > 4.0 && distAhead < 25 && Math.abs(other.lateral - r.lateral) < 3.2) {
        draftingTarget = other;
        break;
      }
    }
    if (draftingTarget) {
      r.slipstreamTimer += dt;
      // Visible slipstream wind trails streaming from rival back to player!
      if (Math.random() < 0.8) {
        const frame = this.track.sampleAt(r.trackT);
        for (const side of [-0.9, 0.9]) {
          const spawnPos = draftingTarget.worldPos
            .clone()
            .lerp(r.worldPos, Math.random() * 0.65)
            .addScaledVector(frame.right, side)
            .addScaledVector(frame.normal, 0.95);
          this.particles.emit(
            spawnPos,
            frame.tangent.clone().multiplyScalar(-22),
            0x7df9ff,
            0.55,
            0.24,
            0
          );
        }
      }
      if (r.slipstreamTimer >= 1.1) {
        r.slipstreamTimer = 0;
        r.boostTimer = Math.max(r.boostTimer, 1.25);
        r.boostBonus = Math.max(r.boostBonus, 24);
        r.speed = Math.min(r.maxSpeed + 26, r.speed + 18);
        this.audio.playBoost(1.25);
        this.cameraShake = 0.22;
        this.score += 140;
        this.particles.burst(r.worldPos, 0x7df9ff, 16, 14, 1.0);
        this.hud.showBanner('SLIPSTREAM TURBO!', '#7df9ff', 1.1);
      }
    } else {
      r.slipstreamTimer = Math.max(0, r.slipstreamTimer - dt * 1.4);
    }
  }

  private stepRacerAI(r: RacerEntity, dt: number, showcaseMode: boolean): void {
    this.updateStatusTimers(r, dt);

    if (r.wrecked) {
      r.speed = Math.max(0, r.speed - 40 * dt);
      this.integrateRacerMotion(r, dt);
      return;
    }

    if (r.rouletteTimer > 0) {
      r.rouletteTimer -= dt;
      if (r.rouletteTimer <= 0) this.assignRandomItem(r);
    }

    if (r.spinOutTimer > 0) {
      r.spinOutTimer -= dt;
      r.speed = Math.max(12, r.speed - 48 * dt);
      r.visualYaw += dt * 11;
      r.dizzyGroup.visible = true;
      r.dizzyGroup.rotation.y += dt * 7;
      if (r.spinOutTimer <= 0) {
        r.dizzyGroup.visible = false;
        r.visualYaw = 0;
        r.invulnTimer = 1.4;
      }
      this.integrateRacerMotion(r, dt);
      return;
    }
    r.dizzyGroup.visible = false;

    if (r.boostTimer > 0) {
      r.boostTimer -= dt;
      if (r.boostTimer <= 0) r.boostBonus = 0;
    }

    const tier = getDifficultyTier(this.saveData.difficultyTier);
    const player = this.getPlayer();
    let rubberBand = 1.0;

    // Special Juggernaut Pursuit AI in Cat & Mouse mode!
    if (r.palette.isJuggernaut && !showcaseMode && player) {
      const gap = player.totalProgress - r.totalProgress;
      rubberBand = THREE.MathUtils.clamp(1.0 + gap * 0.65, 0.92, 1.12);
      const dtAhead = Math.abs(this.wrappedDeltaT(player.trackT, r.trackT)) * this.track.totalLength;
      if (dtAhead < 48) {
        r.aiTargetLane = player.lateral;
      }
    } else if (!showcaseMode && !r.palette.isPlayer && player) {
      const gap = player.totalProgress - r.totalProgress;
      const rbSpan = 0.03 + tier.rubberBandStrength * 0.1;
      const maxBoost = tier.level <= 3 ? 1.04 : tier.level <= 6 ? 1.06 : 1.08;
      // Never slow AI down to wait for an idle/stopped player
      const minBand = player.speed < 18 ? 1.0 : Math.max(0.95, 1 - rbSpan);
      rubberBand = THREE.MathUtils.clamp(
        1 + gap * tier.rubberBandStrength,
        minBand,
        Math.min(1 + rbSpan, maxBoost)
      );
    }

    const frame = this.track.sampleAt(r.trackT);
    const sharpTurn = Math.abs(frame.curvature) > 0.08;

    r.aiLaneTimer -= dt;
    if (r.aiLaneTimer <= 0 && !r.palette.isJuggernaut) {
      r.aiLaneTimer = 1.2 + Math.random() * 2.1;
      r.aiTargetLane = (Math.random() - 0.5) * (this.track.halfWidth * 1.3);
    }

    if (!r.palette.isJuggernaut) {
      const hazardDodgeChance = 0.35 + tier.level * 0.055;
      for (const blade of this.blades) {
        const dtAhead = ((blade.t - r.trackT) + 1) % 1;
        if (dtAhead < 0.055 && Math.abs(r.lateral - blade.lateral) < 4.5 && Math.random() < hazardDodgeChance) {
          r.aiTargetLane = blade.lateral > 0 ? -6.5 : 6.5;
        }
      }
      for (const trap of this.traps) {
        const dtAhead = ((trap.trackT - r.trackT) + 1) % 1;
        if (dtAhead < 0.045 && Math.abs(r.lateral - trap.lateral) < 3.4 && Math.random() < hazardDodgeChance) {
          r.aiTargetLane = trap.lateral > 0 ? -6.0 : 6.0;
        }
      }
    }

    const laneDiff = r.aiTargetLane - r.lateral;
    const steer = THREE.MathUtils.clamp(laneDiff * 0.25 * tier.cornerPrecision, -1, 1);

    if (sharpTurn && r.speed > 36 && !r.palette.isJuggernaut) {
      r.drifting = true;
      r.driftDir = Math.sign(frame.curvature);
      r.driftTime += dt;
      r.driftTier = r.driftTime > 1.25 ? 2 : r.driftTime > 0.55 ? 1 : 0;
      r.visualYaw = THREE.MathUtils.lerp(r.visualYaw, -r.driftDir * 0.34, dt * 6);
      if (Math.random() < 0.45) this.emitDriftSparks(r);
    } else {
      if (r.drifting && r.driftTier >= 1) {
        r.boostTimer = 0.65;
        r.boostBonus = 10 * (0.75 + tier.aiSpeedMult * 0.25);
      }
      r.drifting = false;
      r.driftTime = 0;
      r.driftTier = 0;
      r.visualYaw = THREE.MathUtils.lerp(r.visualYaw, -steer * 0.16, dt * 8);
    }

    const starBonus = r.hyperStarTimer > 0 ? 22 : 0;
    const empMult = r.empTimer > 0 ? 0.68 : 1.0;
    const targetSpeed = (showcaseMode ? 52 : r.maxSpeed * rubberBand * empMult) + r.boostBonus + starBonus;
    r.speed = THREE.MathUtils.lerp(r.speed, targetSpeed, dt * (2.2 + tier.cornerPrecision * 0.45));
    r.lateralVel = THREE.MathUtils.lerp(
      r.lateralVel,
      steer * (r.palette.isJuggernaut ? 11.0 : 12.5 * tier.cornerPrecision),
      dt * 6
    );
    r.visualRoll = THREE.MathUtils.lerp(r.visualRoll, -steer * 0.07, dt * 8);

    if (!showcaseMode && r.heldItem !== 'none' && !r.palette.isJuggernaut) {
      r.aiItemCooldown -= dt;
      if (r.aiItemCooldown <= 0) {
        this.activateItem(r);
        r.aiItemCooldown = (2.8 + Math.random() * 2.6) * tier.itemCooldownMult;
      }
    }

    if ((r.boostTimer > 0 || r.hyperStarTimer > 0) && Math.random() < 0.55) {
      this.emitExhaustFlame(r);
    }

    this.integrateRacerMotion(r, dt);
    if (!showcaseMode) {
      this.checkTrackInteractions(r);
    }
  }

  private integrateRacerMotion(r: RacerEntity, dt: number): void {
    const prevT = r.trackT;
    const dT = (r.speed * dt) / this.track.totalLength;
    r.trackT = ((r.trackT + dT) % 1 + 1) % 1;

    if (dT > 0 && prevT > 0.85 && r.trackT < 0.15) {
      if (r.totalProgress > 0.25) {
        r.lap += 1;
        if (r.palette.isPlayer && this.screen === 'playing') {
          const lapDuration = this.raceTime - this.currentLapStartTime;
          this.currentLapStartTime = this.raceTime;
          if (lapDuration > 4) {
            this.lapSplits.push(lapDuration);
            const isNewBestLap =
              this.bestLapTimeThisRace === null || lapDuration < this.bestLapTimeThisRace;
            if (isNewBestLap) {
              this.bestLapTimeThisRace = lapDuration;
              this.pushFeedEvent(`⚡ BEST LAP: ${lapDuration.toFixed(2)}s!`, '#ffe600');
              if (this.mode === 'time_trial' && this.currentLapGhost.length > 6) {
                this.activeGhostFrames = [...this.currentLapGhost];
                if (this.saveData.bestLapTime === null || lapDuration < this.saveData.bestLapTime) {
                  this.saveData.bestLapTime = lapDuration;
                  this.saveData.bestGhostFrames = [...this.currentLapGhost];
                  savePlayerData(this.saveData);
                }
              }
            } else {
              this.pushFeedEvent(`⏱ LAP ${r.lap - 1}: ${lapDuration.toFixed(2)}s`, '#7df9ff');
            }
          }
          this.currentLapGhost = [];

          if (this.mode !== 'elimination' && r.lap > this.totalLaps) {
            r.finished = true;
            r.finishTime = this.raceTime;
            this.enterGameOver();
          } else if (this.mode !== 'elimination' && r.lap === this.totalLaps) {
            this.audio.playLap(true);
            this.hud.showBanner('FINAL LAP!', '#ffe600', 1.8);
          } else {
            this.audio.playLap(false);
            this.hud.showBanner(
              this.mode === 'elimination' ? `LAP ${r.lap} — KEEP SURVIVING!` : `LAP ${r.lap} / ${this.totalLaps}`,
              '#00f0ff',
              1.4
            );
          }
        } else if (!r.palette.isPlayer && this.mode !== 'elimination' && r.lap > this.totalLaps && !r.finished) {
          r.finished = true;
          r.finishTime = this.raceTime;
        }
      }
    }

    r.totalProgress += dT;

    r.lateral += r.lateralVel * dt;
    const maxLat = this.track.halfWidth - (r.palette.isJuggernaut ? 2.6 : 1.55);
    if (r.lateral > maxLat) {
      r.lateral = maxLat;
      const impact = Math.abs(r.lateralVel);
      r.lateralVel = -impact * 0.45;
      r.speed = Math.max(0, r.speed * (1 - Math.min(0.45, dt * 1.7)) - (impact > 4 ? 2.5 : 0));
      if (r.palette.isPlayer) this.particles.burst(r.worldPos, 0xff2a85, 4, 8, 0.7);
    } else if (r.lateral < -maxLat) {
      r.lateral = -maxLat;
      const impact = Math.abs(r.lateralVel);
      r.lateralVel = impact * 0.45;
      r.speed = Math.max(0, r.speed * (1 - Math.min(0.45, dt * 1.7)) - (impact > 4 ? 2.5 : 0));
      if (r.palette.isPlayer) this.particles.burst(r.worldPos, 0x00f0ff, 4, 8, 0.7);
    }

    // Vertical physics (gravity lowered when Glider wings deployed!)
    if (r.hopHeight > 0 || r.hopVel > 0) {
      const gravity = r.morphState === 'glider' && r.hopVel < 0 ? 7.5 : 28;
      r.hopHeight += r.hopVel * dt;
      r.hopVel -= gravity * dt;
      if (r.hopHeight <= 0) {
        r.hopHeight = 0;
        r.hopVel = 0;
        if (r.airborne) {
          this.handleStuntLanding(r);
        }
      }
    }

    this.syncRacerTransform(r, dt);
  }

  private handleStuntLanding(r: RacerEntity): void {
    r.airborne = false;
    if (!r.palette.isPlayer) {
      r.stuntRoll = 0;
      r.stuntPitch = 0;
      r.stuntCount = 0;
      r.stuntAccumAngle = 0;
      return;
    }

    const wrapAngle = (a: number) => {
      const x = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      return Math.abs(x);
    };
    const rollErr = wrapAngle(r.stuntRoll);
    const pitchErr = wrapAngle(r.stuntPitch);
    const clean = rollErr < 1.05 && pitchErr < 1.05;

    if (clean && r.stuntCount > 0) {
      const bonusCoins = r.stuntCount * 15;
      r.boostTimer = Math.max(r.boostTimer, 1.15 + r.stuntCount * 0.3);
      r.boostBonus = Math.max(r.boostBonus, 24 + r.stuntCount * 4);
      r.speed = Math.min(r.maxSpeed + 34, r.speed + 20);
      this.raceCoins += bonusCoins;
      this.saveData.coins += bonusCoins;
      this.addComboAndNitrous(22 * r.stuntCount, r.stuntCount * 220, true);
      this.recordChallengeProgress('stunts', r.stuntCount);
      this.cameraShake = 0.25;
      this.audio.playStuntLand(true);
      this.particles.burst(r.worldPos, 0xffd700, 22, 16, 1.15);
      this.hud.showBanner(`STUNT LANDING! +${bonusCoins} ◈ +NITRO`, '#ffe600', 1.3);
    } else if (!clean && r.stuntAccumAngle > 0.6) {
      r.wobbleTimer = 0.78;
      r.speed = Math.max(22, r.speed * 0.78);
      this.cameraShake = 0.35;
      this.audio.playStuntLand(false);
      this.particles.burst(r.worldPos, 0xff385c, 12, 10, 0.9);
      this.hud.showBanner('WOBBLE LANDING!', '#ff8c00', 1.0);
    }

    r.stuntRoll = 0;
    r.stuntPitch = 0;
    r.stuntAccumAngle = 0;
    r.stuntCount = 0;
  }

  private syncRacerTransform(r: RacerEntity, dt = 0.016): void {
    const frame = this.track.sampleAtInto(r.trackT, this._frame);
    const jitter = r.empTimer > 0 ? Math.sin(this.raceTime * 55 + r.position) * 0.16 : 0;
    r.worldPos
      .copy(frame.position)
      .addScaledVector(frame.right, r.lateral + jitter)
      .addScaledVector(frame.normal, 0.06 + r.hopHeight);

    r.root.position.copy(r.worldPos);
    this._vecA.copy(frame.tangent).negate();
    this._mat4.makeBasis(frame.right, frame.normal, this._vecA);
    r.root.quaternion.setFromRotationMatrix(this._mat4);

    r.bodyPivot.rotation.set(
      r.stuntPitch + (r.airborne ? 0 : r.suspensionPitch),
      r.visualYaw,
      r.visualRoll + r.stuntRoll
    );

    // Projected blob shadow stays grounded on asphalt and shrinks gently while airborne
    r.blobShadow.position.y = -r.hopHeight + 0.05;
    const shadowScale = Math.max(0.35, 1 - r.hopHeight * 0.08);
    r.blobShadow.scale.set(
      (r.palette.isJuggernaut ? 2.0 : 1.05) * shadowScale,
      1,
      (r.palette.isJuggernaut ? 1.75 : 1.08) * shadowScale
    );

    // Spin multi-spoke wheels & steer front wheels!
    if (dt > 0 && r.wheels.length > 0) {
      const spinDelta = r.speed * dt * 2.5;
      for (const w of r.wheels) {
        w.rotation.x -= spinDelta;
      }
      for (const fw of r.frontWheels) {
        fw.rotation.y = -r.steerVisual * 0.34;
      }
    }

    if (r.invulnTimer > 0 && r.hyperStarTimer <= 0) {
      r.bodyPivot.visible = Math.floor(r.invulnTimer * 16) % 2 === 0;
    } else {
      r.bodyPivot.visible = true;
    }
  }

  private consumeOrbitBlock(r: RacerEntity, label: string): boolean {
    if (r.orbitingBricks <= 0) return false;
    r.orbitingBricks -= 1;
    if (r.heldItem === 'triple_bricks') {
      r.itemCharges = r.orbitingBricks;
      if (r.itemCharges <= 0) r.heldItem = 'none';
    }
    this.syncOrbitMeshes(r);
    r.invulnTimer = 0.9;
    this.particles.burst(r.worldPos, 0xff8c00, 16, 13, 1.0);
    if (r.palette.isPlayer) {
      this.audio.playShieldBlock();
      this.hud.showBanner(label, '#00f0ff', 1.0);
    }
    return true;
  }

  private startTakedownCam(victim: RacerEntity, label: string): void {
    this.takedownCamTimer = 0.85;
    this.takedownTargetPos.copy(victim.worldPos);
    this.audio.playTakedown();
    this.cameraShake = 0.42;
    this.takedownCount += 1;
    this.addComboAndNitrous(28, 300, true);
    this.addHeat(65);
    this.recordChallengeProgress('takedowns', 1);

    let bonus = 25;
    let bannerText = `${label} +25 ◈`;
    if (victim.isNemesis && !this.nemesisDefeated) {
      this.nemesisDefeated = true;
      const tier = getDifficultyTier(this.saveData.difficultyTier);
      const bounty = Math.round(120 * tier.payoutMult);
      this.nemesisReward += bounty;
      bonus += bounty;
      bannerText = `👑 NEMESIS ${victim.palette.name} WRECKED! +${bonus} ◈`;
    }
    this.raceCoins += bonus;
    this.saveData.coins += bonus;
    this.hud.showBanner(bannerText, victim.isNemesis ? '#ffe600' : '#ff2a85', 1.45);
    this.particles.burst(victim.worldPos, 0xff2a85, 24, 18, 1.3);
  }

  private checkTrackInteractions(r: RacerEntity): void {
    // 1. Boost Pads (only when actively moving)
    if (r.speed > 5) {
      for (const pad of this.track.boostPads) {
        const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, pad.t)) * this.track.totalLength;
        if (dtDist < pad.length * 0.52 && Math.abs(r.lateral - pad.lateral) < pad.width * 0.68 && r.hopHeight < 1.5) {
          if (r.boostTimer < 0.7) {
            r.boostTimer = 1.05;
            r.boostBonus = 26;
            r.speed = Math.min(r.maxSpeed + 28, r.speed + 20);
            if (r.palette.isPlayer) {
              this.audio.playBoost(1.2);
              this.cameraShake = 0.25;
              this.addComboAndNitrous(10, 75, false);
              this.recordChallengeProgress('boost_pads', 1);
            }
          }
        }
      }
    }

    // 1b. Smashable Neon Shortcut Barriers!
    for (const sb of this.track.shortcutBarriers) {
      if (!sb.active || r.hopHeight > 2.6) continue;
      const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, sb.t)) * this.track.totalLength;
      if (dtDist < 2.6 && Math.abs(r.lateral - sb.lateral) < sb.width * 0.6) {
        sb.active = false;
        sb.respawnTimer = 8.0;
        sb.mesh.visible = false;
        this.particles.burst(sb.worldPos, 0x39ff14, 24, 18, 1.25);
        r.boostTimer = Math.max(r.boostTimer, 1.15);
        r.boostBonus = Math.max(r.boostBonus, 28);
        r.speed = Math.min(r.maxSpeed + 32, r.speed + 22);
        if (r.palette.isPlayer) {
          this.raceCoins += 25;
          this.saveData.coins += 25;
          this.addComboAndNitrous(20, 180, true);
          this.addHeat(35);
          this.recordChallengeProgress('shortcut_gates', 1);
          this.audio.playPropSmash();
          this.audio.playBoost(1.25);
          this.cameraShake = 0.26;
          this.hud.showBanner('⚡ SHORTCUT GATE +25 ◈', '#39ff14', 1.0);
        }
      }
    }

    // 2. Stunt Ramps
    if (!r.airborne && !r.palette.isJuggernaut) {
      for (const ramp of this.track.stuntRamps) {
        const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, ramp.t)) * this.track.totalLength;
        if (dtDist < ramp.length * 0.45 && Math.abs(r.lateral - ramp.lateral) < ramp.width * 0.58) {
          r.airborne = true;
          r.hopVel = ramp.launchVel;
          r.hopHeight = 0.6;
          r.stuntRoll = 0;
          r.stuntPitch = 0;
          r.stuntAccumAngle = 0;
          r.stuntCount = 0;
          r.speed = Math.max(r.speed, 54);
          if (r.palette.isPlayer) {
            this.audio.playBoost(1.1);
            this.particles.burst(r.worldPos, 0xff2a85, 16, 14, 1.0);
          }
          break;
        }
      }
    }

    // 3. Vehicle Morphing Pads
    if (!r.palette.isJuggernaut) {
      for (const mpad of this.track.morphPads) {
        const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, mpad.t)) * this.track.totalLength;
        if (dtDist < mpad.length * 0.52 && Math.abs(r.lateral - mpad.lateral) < mpad.width * 0.58) {
          this.setRacerMorph(r, mpad.targetMorph, 6.2);
        }
      }
    }

    // 4. Crushable Monster Section Blocks
    for (const block of this.track.crushables) {
      if (!block.active || r.hopHeight > 1.8) continue;
      const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, block.t)) * this.track.totalLength;
      if (dtDist < 2.1 && Math.abs(r.lateral - block.lateral) < 2.0) {
        block.active = false;
        block.respawnTimer = 6.0;
        block.mesh.visible = false;
        this.particles.burst(block.worldPos, 0xf97316, 18, 15, 1.15);
        if (r.morphState === 'monster' || r.hyperStarTimer > 0 || r.palette.isJuggernaut) {
          if (r.palette.isPlayer) {
            this.raceCoins += 10;
            this.saveData.coins += 10;
            this.addComboAndNitrous(10, 100, false);
            this.addHeat(18);
            this.recordChallengeProgress('props_smashed', 1);
            this.audio.playCoinPickup();
            this.cameraShake = 0.18;
          }
        } else {
          r.speed *= 0.72;
          if (r.palette.isPlayer) this.cameraShake = 0.28;
        }
      }
    }

    // 4b. Destructible Roadside Props (Cones & Neon Barriers!)
    if (r.hopHeight < 1.6 && Math.abs(r.lateral) > this.track.halfWidth - 3.9) {
      const frame = this.track.sampleAtInto(r.trackT, this._frame);
      for (const prop of this.track.destructibles) {
        if (prop.state !== 'intact') continue;
        const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, prop.t)) * this.track.totalLength;
        if (dtDist < 2.1 && Math.abs(r.lateral - prop.lateral) < 1.95) {
          this.track.smashProp(prop, frame.tangent, prop.lateral > 0 ? 1 : -1);
          this.particles.burst(prop.restPos, prop.kind === 'cone' ? 0xff6b00 : 0xff2a6d, 10, 13, 0.9);
          if (r.palette.isPlayer) {
            this.audio.playPropSmash();
            this.addComboAndNitrous(8, 55, false);
            this.addHeat(22);
            this.recordChallengeProgress('props_smashed', 1);
            this.cameraShake = Math.max(this.cameraShake, 0.12);
          }
        }
      }
    }

    // 5. Collectible Instanced Gold Tokens
    for (const token of this.goldTokens) {
      if (!token.active) continue;
      const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, token.t)) * this.track.totalLength;
      if (dtDist < 2.2 && Math.abs(r.lateral - token.lateral) < 2.15 && r.hopHeight < 3.0) {
        token.active = false;
        token.respawnTimer = 8.0;
        if (this.goldTokenInst) {
          this._tokenDummy.scale.set(0, 0, 0);
          this._tokenDummy.updateMatrix();
          this.goldTokenInst.setMatrixAt(token.instanceIndex, this._tokenDummy.matrix);
          this.goldTokenInst.instanceMatrix.needsUpdate = true;
        }
        r.coinsCollected += 1;
        this.particles.burst(token.worldPos, 0xffd700, 10, 10, 0.85);
        if (r.palette.isPlayer) {
          this.raceCoins += 10;
          this.saveData.coins += 10;
          this.addComboAndNitrous(5, 40, false);
          this.audio.playCoinPickup();
        }
      }
    }

    // 6. Item Crates
    for (const crate of this.crates) {
      if (!crate.active) continue;
      const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, crate.t)) * this.track.totalLength;
      if (dtDist < 2.3 && Math.abs(r.lateral - crate.lateral) < 2.2 && r.hopHeight < 3.0) {
        crate.active = false;
        crate.respawnTimer = 5.0;
        crate.mesh.visible = false;
        this.particles.burst(crate.mesh.position, 0x00f0ff, 14, 13, 1.0);
        this.particles.burst(crate.mesh.position, 0xff2a85, 8, 10, 0.9);

        if (r.heldItem === 'none' && r.rouletteTimer <= 0 && !r.palette.isJuggernaut) {
          r.rouletteTimer = 0.65;
          if (r.palette.isPlayer) {
            this.audio.playItemPickup();
            this.score += 50;
          }
        }
      }
    }

    // 7. Spinning Blades
    if (
      r.invulnTimer <= 0 &&
      r.spinOutTimer <= 0 &&
      r.hyperStarTimer <= 0 &&
      r.morphState !== 'monster' &&
      !r.palette.isJuggernaut &&
      r.hopHeight < 1.8
    ) {
      for (const blade of this.blades) {
        const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, blade.t)) * this.track.totalLength;
        if (dtDist < 2.4 && Math.abs(r.lateral - blade.lateral) < 2.45) {
          if (!this.consumeOrbitBlock(r, 'BRICK BLOCKED!')) {
            this.applySpinOut(r);
            if (r.palette.isPlayer) {
              this.hitBladeThisRace = true;
              for (const ch of this.challenges) {
                if (ch.metric === 'clean_blades') ch.failed = true;
              }
            }
          }
        }
      }
    }

    // 8. Slime Traps & Oil Slicks (pooled!)
    if (r.invulnTimer <= 0 && r.spinOutTimer <= 0 && r.hopHeight < 1.2 && !r.palette.isJuggernaut) {
      for (let i = this.traps.length - 1; i >= 0; i--) {
        const trap = this.traps[i];
        if (trap.ownerId === r.palette.id && trap.age < 0.5) continue;
        const dtDist = Math.abs(this.wrappedDeltaT(r.trackT, trap.trackT)) * this.track.totalLength;
        if (dtDist < 2.3 && Math.abs(r.lateral - trap.lateral) < 2.3) {
          this.particles.burst(trap.worldPos, trap.kind === 'oil' ? 0x6b21a8 : 0x84cc16, 18, 13, 1.1);
          this.releaseTrapMesh(trap.kind, trap.mesh);
          this.traps.splice(i, 1);

          if (r.hyperStarTimer > 0 || r.morphState === 'monster') continue;
          if (!this.consumeOrbitBlock(r, 'TRAP BLOCKED!')) {
            this.applySpinOut(r);
            if (trap.ownerId === 'player' && !r.palette.isPlayer) {
              this.startTakedownCam(r, trap.kind === 'oil' ? `OIL TAKEDOWN: ${r.palette.name}!` : `${r.palette.name} SLIMED!`);
            }
          }
          break;
        }
      }
    }
  }

  private resolveRacerCollisions(): void {
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i];
        const b = this.racers[j];
        if (a.wrecked || b.wrecked) continue;
        const hitDistSq = a.palette.isJuggernaut || b.palette.isJuggernaut ? 14.5 : 5.6;
        const distSq = a.worldPos.distanceToSquared(b.worldPos);
        if (distSq < hitDistSq) {
          const push = a.lateral <= b.lateral ? -1 : 1;

          // Cat & Mouse Juggernaut Smash!
          if (a.palette.isJuggernaut || b.palette.isJuggernaut) {
            const victim = a.palette.isJuggernaut ? b : a;
            if (victim.invulnTimer <= 0 && victim.hyperStarTimer <= 0) {
              victim.lateralVel += (a.palette.isJuggernaut ? -push : push) * 18;
              victim.invulnTimer = 2.2;
              this.applySpinOut(victim);
              if (victim.palette.isPlayer) {
                this.playerHp = Math.max(0, this.playerHp - 1);
                this.cameraShake = 0.7;
                if (this.playerHp <= 0) {
                  victim.wrecked = true;
                  this.hud.showBanner('WRECKED BY JUGGERNAUT!', '#ff2a3c', 2.0);
                  this.enterGameOver();
                } else {
                  this.hud.showBanner(`JUGGERNAUT HIT! ${this.playerHp} SHIELD LEFT!`, '#ff2a3c', 1.4);
                }
              }
            }
            continue;
          }

          // Ramming physics influenced by Modular Frankenstein Bumpers!
          const aRam = a.palette.isPlayer ? this.playerStats.ramPower : 1.0;
          const bRam = b.palette.isPlayer ? this.playerStats.ramPower : 1.0;
          a.lateralVel += push * (8.0 * bRam);
          b.lateralVel -= push * (8.0 * aRam);

          // High-ram / Wall-Slam Takedown check!
          const maxLat = this.track.halfWidth - 2.4;
          if (a.palette.isPlayer && b.invulnTimer <= 0 && b.spinOutTimer <= 0) {
            const strongRam = aRam >= 1.4 || a.morphState === 'monster' || a.boostTimer > 0;
            const nearWall = Math.abs(b.lateral) > maxLat - 2.2;
            if ((strongRam && nearWall) || a.morphState === 'monster') {
              b.lateralVel -= push * 18;
              this.applySpinOut(b);
              this.startTakedownCam(b, `WALL SLAM TAKEDOWN: ${b.palette.name}!`);
              continue;
            }
          }

          // Hyper Star knockback spin-out
          if (a.hyperStarTimer > 0 && b.hyperStarTimer <= 0 && b.invulnTimer <= 0 && b.spinOutTimer <= 0) {
            b.lateralVel -= push * 14;
            this.applySpinOut(b);
            if (a.palette.isPlayer) {
              this.startTakedownCam(b, `STAR SMASH: ${b.palette.name}!`);
            }
            continue;
          }
          if (b.hyperStarTimer > 0 && a.hyperStarTimer <= 0 && a.invulnTimer <= 0 && a.spinOutTimer <= 0) {
            a.lateralVel += push * 14;
            this.applySpinOut(a);
            continue;
          }

          // Orbiting Bricks bump rivals into spin-out
          if (a.orbitingBricks > 0 && b.orbitingBricks <= 0 && b.invulnTimer <= 0 && b.spinOutTimer <= 0) {
            this.consumeOrbitBlock(a, 'ORBIT HIT!');
            this.applySpinOut(b);
          } else if (b.orbitingBricks > 0 && a.orbitingBricks <= 0 && a.invulnTimer <= 0 && a.spinOutTimer <= 0) {
            this.consumeOrbitBlock(b, 'ORBIT HIT!');
            this.applySpinOut(a);
          }
        }
      }
    }
  }

  private triggerDriftBoost(r: RacerEntity, tier: 1 | 2 | 3): void {
    const durations = [0, 0.85, 1.35, 1.95];
    const bonuses = [0, 18, 27, 36];
    const labels = ['', 'MINI BOOST!', 'SUPER BOOST!', 'ULTRA BOOST!'];
    const colors = ['', '#00f0ff', '#ff8c00', '#ff2a85'];

    r.boostTimer = Math.max(r.boostTimer, durations[tier]);
    r.boostBonus = Math.max(r.boostBonus, bonuses[tier]);
    r.speed = Math.min(r.maxSpeed + bonuses[tier], r.speed + bonuses[tier] * 0.78);

    if (r.palette.isPlayer) {
      this.audio.playBoost(0.85 + tier * 0.25);
      this.cameraShake = 0.16 + tier * 0.08;
      this.addComboAndNitrous(14 * tier, tier * 100, true);
      if (tier >= 3) {
        const comboSuffix = this.comboMultiplier > 1 ? ` x${this.comboMultiplier}` : '';
        this.hud.showBanner(`${labels[tier]}${comboSuffix}`, colors[tier], 0.9);
      }
    }
    this.particles.burst(r.worldPos, tier === 3 ? 0xff2a85 : tier === 2 ? 0xff8c00 : 0x00f0ff, 16, 13, 1.05);
  }

  private assignRandomItem(r: RacerEntity): void {
    const roll = Math.random();
    let item: ItemType;

    if (r.position <= 2) {
      if (roll < 0.30) item = 'oil_slick';
      else if (roll < 0.55) item = 'slime_trap';
      else if (roll < 0.78) item = 'triple_bricks';
      else if (roll < 0.92) item = 'emp_pulse';
      else item = 'turbo_boost';
    } else if (r.position <= 5) {
      if (roll < 0.24) item = 'grappling_hook';
      else if (roll < 0.46) item = 'homing_brick';
      else if (roll < 0.64) item = 'emp_pulse';
      else if (roll < 0.80) item = 'oil_slick';
      else if (roll < 0.92) item = 'turbo_boost';
      else item = 'triple_bricks';
    } else {
      if (roll < 0.26) item = 'grappling_hook';
      else if (roll < 0.48) item = 'hyper_star';
      else if (roll < 0.68) item = 'emp_pulse';
      else if (roll < 0.84) item = 'homing_brick';
      else item = 'turbo_boost';
    }

    this.grantItemToRacer(r, item);

    if (r.palette.isPlayer) {
      const names: Record<ItemType, string> = {
        none: '',
        homing_brick: 'HOMING BRICK!',
        turbo_boost: 'TURBO BOOST!',
        triple_bricks: 'TRIPLE BRICKS!',
        slime_trap: 'SLIME TRAP!',
        emp_zap: 'EMP ZAP!',
        hyper_star: 'HYPER STAR!',
        grappling_hook: 'GRAPPLING HOOK!',
        emp_pulse: 'EMP PULSE!',
        oil_slick: 'OIL SLICK!',
      };
      this.hud.showBanner(names[item], '#ffe600', 1.15);
    }
  }

  private activateItem(r: RacerEntity): void {
    const item = r.heldItem;
    if (item === 'none') return;

    if (item === 'turbo_boost') {
      r.boostTimer = 1.7;
      r.boostBonus = 34;
      r.speed = Math.min(r.maxSpeed + 36, r.speed + 26);
      if (r.palette.isPlayer) {
        this.audio.playBoost(1.35);
        this.cameraShake = 0.3;
        this.score += 120;
        this.hud.showBanner('TURBO BOOST!', '#ffe600', 1.0);
      }
      this.particles.burst(r.worldPos, 0xffe600, 18, 14, 1.1);
    } else if (item === 'homing_brick') {
      this.launchBrick(r, true);
    } else if (item === 'triple_bricks') {
      if (r.orbitingBricks > 0) {
        r.orbitingBricks -= 1;
        this.syncOrbitMeshes(r);
      }
      this.launchBrick(r, false);
    } else if (item === 'slime_trap') {
      this.dropTrap(r, 'slime');
    } else if (item === 'oil_slick') {
      this.dropTrap(r, 'oil');
    } else if (item === 'emp_zap') {
      this.triggerEmpZap(r);
    } else if (item === 'emp_pulse') {
      this.triggerEmpPulse(r);
    } else if (item === 'grappling_hook') {
      this.fireGrapplingHook(r);
    } else if (item === 'hyper_star') {
      r.hyperStarTimer = 6.5;
      r.boostTimer = Math.max(r.boostTimer, 1.2);
      r.boostBonus = Math.max(r.boostBonus, 16);
      if (r.palette.isPlayer) {
        this.audio.playHyperStar();
        this.cameraShake = 0.32;
        this.score += 180;
        this.hud.showBanner('HYPER STAR! UNSTOPPABLE!', '#ffe600', 1.5);
      }
      this.particles.burst(r.worldPos, 0xffe600, 24, 16, 1.2);
    }

    r.itemCharges -= 1;
    if (r.itemCharges <= 0) {
      r.heldItem = 'none';
      r.itemCharges = 0;
    }
  }

  private fireGrapplingHook(owner: RacerEntity): void {
    // Find nearest rival ahead within 70m, or latch onto a track anchor ahead!
    let targetRacer: RacerEntity | null = null;
    let bestDist = 72;
    for (const other of this.racers) {
      if (other.palette.id === owner.palette.id || other.finished || other.wrecked) continue;
      const dtAhead = ((other.trackT - owner.trackT) + 1) % 1;
      const dist = dtAhead * this.track.totalLength;
      if (dist > 4 && dist < bestDist) {
        bestDist = dist;
        targetRacer = other;
      }
    }

    const anchorPos = targetRacer
      ? targetRacer.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0))
      : this.track.getWorldPoint((owner.trackT + 42 / this.track.totalLength) % 1, owner.lateral, 1.5);

    const geom = new THREE.BufferGeometry().setFromPoints([
      owner.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      anchorPos,
    ]);
    const mat = new THREE.LineBasicMaterial({ color: 0x00f0ff, linewidth: 3 });
    const line = new THREE.Line(geom, mat);
    this.scene.add(line);

    this.grappleFxs.push({
      line,
      owner,
      targetRacer,
      anchorPos,
      timer: 0.65,
    });

    // Sling owner forward!
    owner.boostTimer = Math.max(owner.boostTimer, 1.6);
    owner.boostBonus = Math.max(owner.boostBonus, 38);
    owner.speed = Math.min(owner.maxSpeed + 42, owner.speed + 32);

    if (targetRacer && !targetRacer.palette.isJuggernaut && targetRacer.hyperStarTimer <= 0) {
      targetRacer.speed = Math.max(18, targetRacer.speed - 22);
      if (owner.palette.isPlayer) {
        this.applySpinOut(targetRacer);
        this.startTakedownCam(targetRacer, `GRAPPLE SLING: ${targetRacer.palette.name}!`);
      }
    } else if (owner.palette.isPlayer) {
      this.audio.playGrappleFire();
      this.cameraShake = 0.25;
      this.score += 120;
      this.hud.showBanner('GRAPPLE SLINGSHOT!', '#00f0ff', 1.1);
    }
  }

  private triggerEmpPulse(owner: RacerEntity): void {
    // Expanding 3D AoE Shockwave Ring around owner!
    const ringGeo = new THREE.TorusGeometry(1, 0.25, 8, 28);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(owner.worldPos).add(new THREE.Vector3(0, 0.8, 0));
    this.scene.add(ring);
    this.empRings.push({ mesh: ring, age: 0, maxAge: 0.55, maxRadius: 28 });

    let hitCount = 0;
    for (const other of this.racers) {
      if (other.palette.id === owner.palette.id || other.finished || other.wrecked) continue;
      if (other.hyperStarTimer > 0) continue;
      const dist = other.worldPos.distanceTo(owner.worldPos);
      if (dist < 30) {
        other.empTimer = 3.2;
        other.speed = Math.min(other.speed, 32);
        other.boostTimer = 0;
        other.boostBonus = 0;
        this.particles.burst(other.worldPos, 0x38bdf8, 16, 14, 1.1);
        hitCount += 1;
        if (other.palette.isPlayer) {
          this.audio.playEmpZap();
          this.hud.triggerEmpFlash();
          this.hud.showBanner('HIT BY EMP PULSE!', '#38bdf8', 1.3);
        }
      }
    }

    if (owner.palette.isPlayer) {
      this.audio.playEmpZap();
      this.hud.triggerEmpFlash();
      this.cameraShake = 0.35;
      this.score += 120 + hitCount * 80;
      this.hud.showBanner(
        hitCount > 0 ? `EMP PULSE! DISRUPTED ${hitCount}!` : 'EMP PULSE SHOCKWAVE!',
        '#38bdf8',
        1.25
      );
    }
  }

  private updateEmpRings(dt: number): void {
    for (let i = this.empRings.length - 1; i >= 0; i--) {
      const fx = this.empRings[i];
      fx.age += dt;
      const p = Math.min(1, fx.age / fx.maxAge);
      const r = 1 + p * fx.maxRadius;
      fx.mesh.scale.set(r, 1, r);
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - p;
      if (fx.age >= fx.maxAge) {
        this.scene.remove(fx.mesh);
        this.empRings.splice(i, 1);
      }
    }
  }

  private updateGrappleFxs(dt: number): void {
    for (let i = this.grappleFxs.length - 1; i >= 0; i--) {
      const fx = this.grappleFxs[i];
      fx.timer -= dt;
      const start = fx.owner.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0));
      const end = fx.targetRacer
        ? fx.targetRacer.worldPos.clone().add(new THREE.Vector3(0, 1.1, 0))
        : fx.anchorPos;
      const posAttr = fx.line.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, start.x, start.y, start.z);
      posAttr.setXYZ(1, end.x, end.y, end.z);
      posAttr.needsUpdate = true;

      if (fx.timer <= 0) {
        this.scene.remove(fx.line);
        this.grappleFxs.splice(i, 1);
      }
    }
  }

  private launchBrick(owner: RacerEntity, homing: boolean): void {
    let bestTarget: RacerEntity | null = null;
    if (homing) {
      let bestDelta = 0.55;
      for (const other of this.racers) {
        if (other.palette.id === owner.palette.id || other.finished || other.wrecked) continue;
        const d = ((other.trackT - owner.trackT) + 1) % 1;
        if (d > 0.005 && d < bestDelta) {
          bestDelta = d;
          bestTarget = other;
        }
      }
    }

    // Acquire from pool (zero runtime clone!)
    const mesh =
      this.brickPool.pop() ||
      (this.brickTemplate ? this.brickTemplate.clone(true) : this.createFallbackBrick());
    if (!mesh.parent) this.scene.add(mesh);
    mesh.visible = true;

    const startT = (owner.trackT + 0.006) % 1;
    this.bricks.push({
      ownerId: owner.palette.id,
      targetId: bestTarget ? bestTarget.palette.id : null,
      homing,
      trackT: startT,
      lateral: owner.lateral,
      speed: Math.max(118, owner.speed + 50),
      life: 6.2,
      mesh,
      worldPos: new THREE.Vector3(),
    });

    if (owner.palette.isPlayer) {
      this.audio.playBrickLaunch();
      this.score += 80;
      const msg = homing
        ? bestTarget
          ? `LOCKED ON: ${bestTarget.palette.name}!`
          : 'HOMING BRICK FIRED!'
        : 'ORBIT BRICK FIRED!';
      this.hud.showBanner(msg, '#ff385c', 1.0);
    }
  }

  private dropTrap(owner: RacerEntity, kind: 'slime' | 'oil'): void {
    if (this.traps.length >= 14) {
      const oldest = this.traps.shift();
      if (oldest) this.releaseTrapMesh(oldest.kind, oldest.mesh);
    }

    const dropT = ((owner.trackT - 0.005) + 1) % 1;
    const frame = this.track.sampleAtInto(dropT, this._frame);
    const worldPos = frame.position
      .clone()
      .addScaledVector(frame.right, owner.lateral)
      .addScaledVector(frame.normal, 0.12);

    const pool = kind === 'oil' ? this.oilPool : this.slimePool;
    let group = pool.pop();
    if (!group) {
      group = new THREE.Group();
      if (kind === 'oil') {
        group.add(new THREE.Mesh(this.oilGeo, this.oilMat));
      } else {
        group.add(new THREE.Mesh(this.slimeGeo, this.slimeMat));
      }
      this.scene.add(group);
    }
    group.visible = true;
    group.position.copy(worldPos);
    this._vecA.copy(frame.tangent).negate();
    this._mat4.makeBasis(frame.right, frame.normal, this._vecA);
    group.quaternion.setFromRotationMatrix(this._mat4);

    this.traps.push({
      kind,
      ownerId: owner.palette.id,
      trackT: dropT,
      lateral: owner.lateral,
      age: 0,
      life: 28,
      mesh: group,
      worldPos,
    });

    if (owner.palette.isPlayer) {
      this.audio.playSlimeDrop();
      this.score += 60;
      this.hud.showBanner(
        kind === 'oil' ? 'OIL SLICK DROPPED!' : 'SLIME TRAP DROPPED!',
        kind === 'oil' ? '#c084fc' : '#84cc16',
        1.0
      );
    }
  }

  private triggerEmpZap(owner: RacerEntity): void {
    let hitCount = 0;
    for (const other of this.racers) {
      if (other.palette.id === owner.palette.id || other.finished || other.wrecked) continue;
      if (other.totalProgress <= owner.totalProgress) continue;
      if (other.hyperStarTimer > 0) continue;

      other.empTimer = 3.4;
      other.speed = Math.min(other.speed, 36);
      other.boostTimer = 0;
      other.boostBonus = 0;
      this.particles.burst(other.worldPos, 0x38bdf8, 18, 15, 1.15);
      hitCount += 1;

      if (other.palette.isPlayer) {
        this.audio.playEmpZap();
        this.cameraShake = 0.55;
        this.hud.triggerEmpFlash();
        this.hud.showBanner('EMP ZAPPED! SHRUNK!', '#38bdf8', 1.5);
      }
    }

    if (owner.palette.isPlayer) {
      this.audio.playEmpZap();
      this.hud.triggerEmpFlash();
      this.cameraShake = 0.35;
      this.score += 150 + hitCount * 50;
      this.hud.showBanner(
        hitCount > 0 ? `EMP ZAP! HIT ${hitCount} RIVALS!` : 'EMP SHOCKWAVE!',
        '#38bdf8',
        1.4
      );
    }
  }

  private updateTraps(dt: number): void {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const s = this.traps[i];
      s.age += dt;
      s.life -= dt;
      const pulse = 1 + Math.sin(s.age * 5.5) * 0.05;
      s.mesh.scale.set(pulse, 1, pulse);
      if (s.life <= 0) {
        this.releaseTrapMesh(s.kind, s.mesh);
        this.traps.splice(i, 1);
      }
    }
  }

  private updateBricks(dt: number): void {
    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const b = this.bricks[i];
      b.life -= dt;
      b.trackT = (b.trackT + (b.speed * dt) / this.track.totalLength) % 1;

      if (b.homing && b.targetId) {
        const target = this.racers.find((r) => r.palette.id === b.targetId);
        if (target) {
          const latDiff = target.lateral - b.lateral;
          b.lateral += THREE.MathUtils.clamp(latDiff * 8.5, -24, 24) * dt;
        }
      }

      const frame = this.track.sampleAtInto(b.trackT, this._frame);
      b.worldPos
        .copy(frame.position)
        .addScaledVector(frame.right, b.lateral)
        .addScaledVector(frame.normal, 0.75);
      b.mesh.position.copy(b.worldPos);
      this._vecA.copy(frame.tangent).negate();
      this._mat4.makeBasis(frame.right, frame.normal, this._vecA);
      b.mesh.quaternion.setFromRotationMatrix(this._mat4);

      if (Math.random() < 0.65) {
        this._vecB.copy(b.worldPos).addScaledVector(frame.tangent, -1.0);
        this._vecC.copy(frame.tangent).multiplyScalar(-12);
        this.particles.emit(this._vecB, this._vecC, 0xff5500, 0.7, 0.25, 2);
      }

      let hit = false;
      for (const r of this.racers) {
        if (r.palette.id === b.ownerId || r.invulnTimer > 0 || r.wrecked) continue;
        if (b.worldPos.distanceToSquared(r.worldPos) < 6.8) {
          hit = true;
          this.particles.burst(b.worldPos, 0xff2a3c, 22, 18, 1.35);
          this.particles.burst(b.worldPos, 0xffe600, 12, 14, 1.0);
          if (r.hyperStarTimer > 0 || r.palette.isJuggernaut) break;
          if (!this.consumeOrbitBlock(r, 'BRICK BLOCKED!')) {
            this.applySpinOut(r);
            if (b.ownerId === 'player') {
              this.startTakedownCam(r, `TAKEDOWN: ${r.palette.name}!`);
            }
          }
          break;
        }
      }

      // Check brick hits on Coastal Interceptors too!
      if (!hit && b.ownerId === 'player') {
        for (const ic of this.interceptors) {
          if (!ic.active || ic.spinOutTimer > 0) continue;
          if (b.worldPos.distanceToSquared(ic.worldPos) < 7.2) {
            hit = true;
            ic.spinOutTimer = 2.4;
            this.particles.burst(ic.worldPos, 0x00a2ff, 20, 16, 1.2);
            this.raceCoins += 75;
            this.saveData.coins += 75;
            this.addComboAndNitrous(30, 350, true);
            this.audio.playTakedown();
            this.hud.showBanner('INTERCEPTOR TAKEDOWN! +75 ◈', '#38bdf8', 1.4);
            break;
          }
        }
      }

      if (hit || b.life <= 0) {
        this.releaseBrickMesh(b.mesh);
        this.bricks.splice(i, 1);
      }
    }
  }

  private updateTraffic(dt: number, showcaseMode: boolean): void {
    if (this.mode === 'cat_and_mouse') return;
    const player = this.getPlayer();

    for (const tc of this.trafficCars) {
      if (!tc.root.visible) continue;
      if (tc.nearMissCooldown > 0) tc.nearMissCooldown -= dt;
      if (tc.hitCooldown > 0) tc.hitCooldown -= dt;

      if (tc.spinTimer > 0) {
        tc.spinTimer -= dt;
        tc.trackT = (tc.trackT + (tc.speed * 0.45 * dt) / this.track.totalLength) % 1;
      } else {
        tc.trackT = (tc.trackT + (tc.speed * dt) / this.track.totalLength) % 1;
        tc.lateral = THREE.MathUtils.lerp(tc.lateral, tc.baseLane, Math.min(1, dt * 3));
      }

      const frame = this.track.sampleAtInto(tc.trackT, this._frame);
      tc.worldPos
        .copy(frame.position)
        .addScaledVector(frame.right, tc.lateral)
        .addScaledVector(frame.normal, 0.06);
      tc.root.position.copy(tc.worldPos);
      this._vecA.copy(frame.tangent).negate();
      this._mat4.makeBasis(frame.right, frame.normal, this._vecA);
      tc.root.quaternion.setFromRotationMatrix(this._mat4);
      if (tc.spinTimer > 0) {
        tc.root.rotateY(tc.spinTimer * 9.0);
      }

      if (showcaseMode || !player || player.finished || player.wrecked) continue;

      const dtDist = Math.abs(this.wrappedDeltaT(player.trackT, tc.trackT)) * this.track.totalLength;
      const latDist = Math.abs(player.lateral - tc.lateral);

      // Direct collision with traffic cruiser
      if (dtDist < 3.4 && latDist < 2.0 && player.hopHeight < 1.8 && tc.hitCooldown <= 0) {
        tc.hitCooldown = 1.2;
        tc.nearMissCooldown = 1.5;
        const pushDir = player.lateral >= tc.lateral ? 1 : -1;
        if (this.nitrousActive || player.hyperStarTimer > 0 || player.morphState === 'monster') {
          // Smash traffic cruiser aside cleanly!
          tc.spinTimer = 1.4;
          tc.lateral = THREE.MathUtils.clamp(tc.lateral - pushDir * 3.5, -8.5, 8.5);
          this.particles.burst(tc.worldPos, 0xffd166, 16, 15, 1.1);
          this.audio.playPropSmash();
          this.cameraShake = 0.25;
          this.addComboAndNitrous(10, 120, false);
        } else {
          player.speed = Math.max(18, player.speed * 0.68);
          player.lateralVel += pushDir * 12;
          this.particles.burst(tc.worldPos, 0xff5e7e, 14, 12, 1.0);
          this.audio.playPropSmash();
          this.cameraShake = 0.35;
          this.comboMultiplier = 1;
          this.comboTimer = 0;
        }
      } else if (
        // High-speed Near-Miss bonus!
        dtDist < 5.4 &&
        latDist >= 2.0 &&
        latDist < 4.5 &&
        player.speed > 36 &&
        tc.nearMissCooldown <= 0 &&
        tc.hitCooldown <= 0
      ) {
        tc.nearMissCooldown = 2.6;
        this.nearMissCount += 1;
        this.raceCoins += 25;
        this.saveData.coins += 25;
        this.addComboAndNitrous(18, 160, true);
        this.addHeat(30);
        this.recordChallengeProgress('near_misses', 1);
        this.audio.playNearMiss();
        this.particles.burst(player.worldPos, 0x00f0ff, 10, 12, 0.85);
      }
    }
  }

  private updateInterceptors(dt: number): void {
    const player = this.getPlayer();
    if (!player || this.mode === 'cat_and_mouse' || this.mode === 'time_trial' || player.finished || player.wrecked) return;

    const tier = getDifficultyTier(this.saveData.difficultyTier);
    // Deploy Coastal Interceptor Pursuit based on Heat Level OR Difficulty Tier on Lap 2+ (Tier 1 never spawns unless Heat 5!)
    const shouldDeploy =
      !this.interceptorAlerted &&
      ((tier.level >= 2 && player.lap >= 2) ||
        (tier.level >= 7 && this.raceTime > 12) ||
        this.heatLevel >= Math.max(1, tier.interceptorThreshold));
    if (shouldDeploy) {
      this.interceptorAlerted = true;
      this.interceptors.forEach((ic, i) => {
        ic.active = true;
        ic.root.visible = true;
        ic.trackT = ((player.trackT - 0.045 - i * 0.025) + 1) % 1;
        ic.lateral = i === 0 ? -4.5 : 4.5;
        ic.speed = Math.max(58, (player.speed + 8) * tier.interceptorSpeedMult);
      });
      this.audio.playSirenPulse();
      this.hud.showBanner('🚨 COASTAL INTERCEPTOR PURSUIT!', '#ff2a3c', 1.8);
    }

    const flashPhase = Math.floor(this.raceTime * 10) % 2 === 0;

    for (let idx = 0; idx < this.interceptors.length; idx++) {
      const ic = this.interceptors[idx];
      if (!ic.active) continue;
      if (ic.hitCooldown > 0) ic.hitCooldown -= dt;

      // Alternate flashing Red/Blue LED siren lightbar
      ic.redLight.emissiveIntensity = flashPhase ? 4.5 : 0.4;
      ic.blueLight.emissiveIntensity = flashPhase ? 0.4 : 4.5;

      if (ic.spinOutTimer > 0) {
        ic.spinOutTimer -= dt;
        ic.speed = Math.max(16, ic.speed - 45 * dt);
        ic.visualYaw += dt * 10.5;
        if (ic.spinOutTimer <= 0) ic.visualYaw = 0;
      } else {
        // Pursuit AI: catch up to player and try to box them in from left/right!
        const relT = this.wrappedDeltaT(player.trackT, ic.trackT);
        const distMeters = relT * this.track.totalLength;
        const baseTarget =
          distMeters > 12 ? player.maxSpeed + 14 : distMeters < -20 ? player.maxSpeed - 12 : player.speed + 4;
        const targetSpeed = baseTarget * tier.interceptorSpeedMult;
        ic.speed = THREE.MathUtils.lerp(ic.speed, Math.max(38, Math.min(92, targetSpeed)), Math.min(1, dt * 3));

        const boxOffset = idx === 0 ? -2.4 : 2.4;
        const desiredLat =
          Math.abs(distMeters) < 42
            ? THREE.MathUtils.clamp(player.lateral + boxOffset * 0.55, -8.2, 8.2)
            : boxOffset * 1.6;
        const steer = THREE.MathUtils.clamp((desiredLat - ic.lateral) * 0.35, -1, 1);
        ic.lateralVel = THREE.MathUtils.lerp(ic.lateralVel, steer * 13.5, Math.min(1, dt * 6));
        ic.lateral = THREE.MathUtils.clamp(ic.lateral + ic.lateralVel * dt, -this.track.halfWidth + 1.8, this.track.halfWidth - 1.8);
        ic.visualYaw = THREE.MathUtils.lerp(ic.visualYaw, -steer * 0.22, Math.min(1, dt * 8));

        if (Math.abs(distMeters) < 35) {
          this.audio.playSirenPulse();
        }
      }

      ic.trackT = (ic.trackT + (ic.speed * dt) / this.track.totalLength) % 1;
      const frame = this.track.sampleAtInto(ic.trackT, this._frame);
      ic.worldPos
        .copy(frame.position)
        .addScaledVector(frame.right, ic.lateral)
        .addScaledVector(frame.normal, 0.06);
      ic.root.position.copy(ic.worldPos);
      this._vecA.copy(frame.tangent).negate();
      this._mat4.makeBasis(frame.right, frame.normal, this._vecA);
      ic.root.quaternion.setFromRotationMatrix(this._mat4);
      ic.bodyPivot.rotation.set(0, ic.visualYaw, 0);

      // Player vs Interceptor collision
      if (ic.spinOutTimer <= 0 && ic.hitCooldown <= 0 && player.hopHeight < 1.8) {
        const distSq = ic.worldPos.distanceToSquared(player.worldPos);
        if (distSq < 6.4) {
          ic.hitCooldown = 1.4;
          const push = player.lateral >= ic.lateral ? 1 : -1;
          if (this.nitrousActive || player.hyperStarTimer > 0 || player.morphState === 'monster' || player.boostTimer > 0.4) {
            // Player slams Interceptor into spin-out!
            ic.spinOutTimer = 2.6;
            ic.lateralVel -= push * 16;
            this.raceCoins += 75;
            this.saveData.coins += 75;
            this.addComboAndNitrous(32, 350, true);
            this.audio.playTakedown();
            this.cameraShake = 0.42;
            this.particles.burst(ic.worldPos, 0x00a2ff, 22, 16, 1.2);
            this.hud.showBanner('INTERCEPTOR TAKEDOWN! +75 ◈', '#38bdf8', 1.4);
          } else {
            // Interceptor bumps & slows player!
            player.lateralVel += push * 14;
            player.speed = Math.max(24, player.speed * 0.8);
            this.cameraShake = 0.36;
            this.audio.playPropSmash();
            this.particles.burst(player.worldPos, 0xff2a3c, 14, 13, 1.0);
            this.hud.showBanner('INTERCEPTOR RAM!', '#ff2a3c', 0.9);
          }
        }
      }
    }
  }

  private applySpinOut(r: RacerEntity): void {
    r.spinOutTimer = 1.25;
    r.boostTimer = 0;
    r.boostBonus = 0;
    r.drifting = false;
    r.driftTime = 0;
    r.driftTier = 0;
    r.hopVel = 8.8;
    r.speed = Math.min(r.speed, 18);
    this.particles.burst(r.worldPos, 0xffe600, 16, 13, 1.0);

    if (r.palette.isPlayer) {
      this.nitrousActive = false;
      this.comboMultiplier = 1;
      this.comboTimer = 0;
      this.audio.playSpinOut();
      this.cameraShake = 0.5;
      this.hud.showBanner('SPIN OUT!', '#ff385c', 1.2);
    }
  }

  private updateCrates(dt: number): void {
    for (const c of this.crates) {
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          c.mesh.visible = true;
        }
      } else {
        c.phase += dt * 2.6;
        c.mesh.rotation.y += dt * 2.1;
        c.mesh.rotation.x = Math.sin(c.phase) * 0.22;
      }
    }
  }

  private updateGoldTokens(dt: number): void {
    if (!this.goldTokenInst) return;
    for (const g of this.goldTokens) {
      if (!g.active) {
        g.respawnTimer -= dt;
        if (g.respawnTimer <= 0) {
          g.active = true;
        } else {
          continue;
        }
      }
      g.phase += dt * 3.2;
      this._tokenDummy.position.set(g.worldPos.x, g.worldPos.y + Math.sin(g.phase) * 0.22, g.worldPos.z);
      this._tokenDummy.rotation.set(0, g.phase * 0.9, 0);
      this._tokenDummy.scale.setScalar(1);
      this._tokenDummy.updateMatrix();
      this.goldTokenInst.setMatrixAt(g.instanceIndex, this._tokenDummy.matrix);
    }
    this.goldTokenInst.instanceMatrix.needsUpdate = true;
  }

  private updateBlades(dt: number): void {
    for (const blade of this.blades) {
      blade.phase += dt * blade.speed;
      blade.lateral = Math.sin(blade.phase) * blade.amplitude;
      const frame = this.track.sampleAtInto(blade.t, this._frame);
      blade.worldPos
        .copy(frame.position)
        .addScaledVector(frame.right, blade.lateral)
        .addScaledVector(frame.normal, 0.14);
      blade.mesh.position.copy(blade.worldPos);
      this._vecA.copy(frame.tangent).negate();
      this._mat4.makeBasis(frame.right, frame.normal, this._vecA);
      blade.mesh.quaternion.setFromRotationMatrix(this._mat4);
      blade.mesh.rotateY(blade.phase * 5.2);
    }
  }

  private emitDriftSparks(r: RacerEntity): void {
    const colors = [0x94a3b8, 0x00f0ff, 0xff8c00, 0xff2a85];
    const col = colors[r.driftTier];
    const frame = this.track.sampleAtInto(r.trackT, this._frame);

    this._vecC.copy(frame.tangent).negate();
    this._mat4.makeBasis(frame.right, frame.normal, this._vecC);
    const roadQuat = new THREE.Quaternion().setFromRotationMatrix(this._mat4);

    for (const wheelSide of [-0.95, 0.95]) {
      // Pooled road skid marks on hard drifts
      if (r.hopHeight < 0.25 && (this.frameCounter & 1) === 0) {
        this._vecA
          .copy(r.worldPos)
          .addScaledVector(frame.tangent, -1.45)
          .addScaledVector(frame.right, wheelSide)
          .addScaledVector(frame.normal, 0.07);
        this.particles.emitSkidMark(this._vecA, roadQuat, 1 + r.driftTier * 0.12);
      }

      // Tire smoke puffs
      if (Math.random() < 0.32) {
        this._vecA
          .copy(r.worldPos)
          .addScaledVector(frame.tangent, -1.65)
          .addScaledVector(frame.right, wheelSide)
          .addScaledVector(frame.normal, 0.28);
        this.particles.emitTireSmoke(this._vecA, this._vecC, r.driftTier >= 2 ? 0xcbd5e1 : 0xe2e8f0);
      }

      if (Math.random() > 0.68) continue;
      this._vecA
        .copy(r.worldPos)
        .addScaledVector(frame.tangent, -1.7)
        .addScaledVector(frame.right, wheelSide)
        .addScaledVector(frame.normal, 0.22);

      this._vecB
        .copy(frame.tangent)
        .multiplyScalar(-10)
        .addScaledVector(frame.right, -r.driftDir * (5 + Math.random() * 5))
        .addScaledVector(frame.normal, 3 + Math.random() * 5.5);

      this.particles.emit(this._vecA, this._vecB, col, 0.52 + r.driftTier * 0.18, 0.26, 16);
    }
  }

  private emitExhaustFlame(r: RacerEntity, isNitrous = false): void {
    const frame = this.track.sampleAtInto(r.trackT, this._frame);
    const sides = isNitrous ? [-0.46, 0.46] : [0];
    for (const side of sides) {
      this._vecA
        .copy(r.worldPos)
        .addScaledVector(frame.tangent, -2.25)
        .addScaledVector(frame.right, side)
        .addScaledVector(frame.normal, 0.42);
      this._vecB
        .copy(frame.tangent)
        .multiplyScalar(isNitrous ? -22 : -16)
        .addScaledVector(frame.normal, (Math.random() - 0.5) * 2.5);
      const hex = isNitrous
        ? Math.random() < 0.55 ? 0x38bdf8 : 0xc084fc
        : Math.random() < 0.5 ? 0xffe600 : 0x00f0ff;
      this.particles.emit(this._vecA, this._vecB, hex, isNitrous ? 0.95 : 0.8, 0.2, 0);
    }
  }

  private updateStandings(): void {
    const sorted = [...this.racers].sort((a, b) => {
      if (a.wrecked !== b.wrecked) return a.wrecked ? 1 : -1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    sorted.forEach((r, idx) => {
      r.position = idx + 1;
    });
  }

  private enterGameOver(): void {
    this.screen = 'gameover';
    this.takedownCamTimer = 0;
    this.nitrousActive = false;
    this.overdriveActive = false;
    this.overdriveTimer = 0;
    this.photoMode = false;
    this.hud.setPhotoModeVisible(false, this.photoFilter, this.photoZoom, this.photoTilt);
    this.particles.setSpeedLines(0);
    setTouchControls(false);

    const p = this.getPlayer();
    const tier = getDifficultyTier(this.saveData.difficultyTier);
    const heatMult = 1 + this.heatLevel * 0.15;

    // Award Clean Blades challenge if player finished without hitting a blade!
    if (!p.wrecked && !this.hitBladeThisRace) {
      for (const ch of this.challenges) {
        if (ch.metric === 'clean_blades' && !ch.completed && !ch.failed) {
          ch.progress = 1;
          ch.completed = true;
          const payout = Math.round(ch.reward * tier.payoutMult);
          this.challengeReward += payout;
          this.raceCoins += payout;
          this.saveData.coins += payout;
        }
      }
    }

    // Award Nemesis defeat bounty if player beat the Nemesis on the finish line!
    if (!p.wrecked && this.nemesisId && !this.nemesisDefeated) {
      const nem = this.racers.find((r) => r.palette.id === this.nemesisId);
      if (nem && p.position < nem.position) {
        this.nemesisDefeated = true;
        const bounty = Math.round(100 * tier.payoutMult);
        this.nemesisReward += bounty;
        this.raceCoins += bounty;
        this.saveData.coins += bounty;
      }
    }

    const posIdx = Math.max(0, Math.min(PLACEMENT_REWARDS.length - 1, p.position - 1));
    const baseReward = p.wrecked
      ? 20
      : this.mode === 'cat_and_mouse'
        ? 200
        : this.mode === 'time_trial'
          ? 120
          : this.mode === 'elimination'
            ? 240
            : PLACEMENT_REWARDS[posIdx];
    this.placementReward = Math.round(baseReward * tier.payoutMult * heatMult);
    this.saveData.coins += this.placementReward;
    this.saveData.racesCompleted += 1;

    const posBonus = p.wrecked ? 50 : Math.round(Math.max(100, (9 - p.position) * 450) * tier.payoutMult);
    this.score += posBonus;

    if (!p.wrecked && (this.saveData.bestTime === null || this.raceTime < this.saveData.bestTime)) {
      this.saveData.bestTime = this.raceTime;
    }

    // Build Podium Awards Breakdown + Bonus Payout!
    this.podiumAwards = [];
    let awardBonus = 0;
    if (this.bestLapTimeThisRace !== null) {
      this.podiumAwards.push({
        icon: '⏱',
        title: 'FASTEST LAP',
        detail: `${this.bestLapTimeThisRace.toFixed(2)}s`,
        bonus: 40,
      });
      awardBonus += 40;
    }
    if (this.driftMeters >= 180) {
      this.podiumAwards.push({
        icon: '🔥',
        title: 'DRIFT MASTER',
        detail: `${Math.round(this.driftMeters)}m`,
        bonus: 45,
      });
      awardBonus += 45;
    }
    if (this.takedownCount >= 1) {
      this.podiumAwards.push({
        icon: '💥',
        title: 'ENFORCER ACE',
        detail: `${this.takedownCount} KO`,
        bonus: this.takedownCount * 35,
      });
      awardBonus += this.takedownCount * 35;
    }
    if (!p.wrecked && !this.hitBladeThisRace) {
      this.podiumAwards.push({
        icon: '🛡',
        title: 'CLEAN DRIVER',
        detail: '0 HAZARD HITS',
        bonus: 50,
      });
      awardBonus += 50;
      this.unlockAchievement('clean_run');
    }
    if (awardBonus > 0) {
      this.raceCoins += awardBonus;
      this.saveData.coins += awardBonus;
    }

    // Check Milestone Achievements
    if (!p.wrecked && p.position === 1) this.unlockAchievement('first_win');
    if (p.stuntCount >= 3) this.unlockAchievement('stunt_ace');
    this.saveData.totalTakedowns = (this.saveData.totalTakedowns ?? 0) + this.takedownCount;
    if ((this.saveData.totalTakedowns ?? 0) >= 5) this.unlockAchievement('brawler');
    if (this.saveData.unlockedCars.length >= 3) this.unlockAchievement('collector');

    // Grand Prix 3-Race Cup points
    if (this.mode === 'grand_prix' && !p.wrecked) {
      const gpPts = [15, 12, 10, 8, 6, 4, 2, 1][Math.max(0, Math.min(7, p.position - 1))] ?? 1;
      this.grandPrixPoints += gpPts;
      this.podiumAwards.push({
        icon: '🏆',
        title: `GP CUP RACE ${this.grandPrixRaceIndex + 1}/3`,
        detail: `+${gpPts} PTS (TOTAL ${this.grandPrixPoints})`,
        bonus: gpPts * 10,
      });
    }

    // Hot-Seat 2P turn tracking
    if (this.social.hotSeat.active) {
      if (this.social.hotSeat.currentTurn === 1) {
        this.social.hotSeat.p1Time = this.raceTime;
        this.social.hotSeat.p1Score = this.score;
        this.podiumAwards.push({
          icon: '🎮',
          title: `${this.social.hotSeat.p1Name} DONE`,
          detail: `TAP NEXT FOR ${this.social.hotSeat.p2Name}`,
          bonus: 0,
        });
      } else {
        this.social.hotSeat.p2Time = this.raceTime;
        this.social.hotSeat.p2Score = this.score;
        const p1t = this.social.hotSeat.p1Time ?? 999;
        const winner = this.raceTime <= p1t ? this.social.hotSeat.p2Name : this.social.hotSeat.p1Name;
        this.podiumAwards.push({
          icon: '👑',
          title: `2P WINNER: ${winner}`,
          detail: `P1 ${p1t.toFixed(2)}s vs P2 ${this.raceTime.toFixed(2)}s`,
          bonus: 100,
        });
      }
    }

    // Record to Global & Friends Leaderboard + Profile stats!
    if (!p.wrecked) {
      const carName = getCarById(this.saveData.equippedCar).name;
      const bestLap = this.bestLapTimeThisRace ?? this.raceTime / Math.max(1, this.totalLaps);
      const { rank, ratingDelta } = this.social.recordRaceResult(
        this.mode,
        this.activeTrackName,
        this.raceTime,
        bestLap,
        this.score,
        carName,
        p.position
      );
      if (this.mode === 'online_race') {
        this.podiumAwards.push({
          icon: '🌐',
          title: `ONLINE RANK #${rank}`,
          detail: `RATING ${ratingDelta >= 0 ? '+' : ''}${ratingDelta}`,
          bonus: Math.max(0, ratingDelta * 2),
        });
      }
    }

    savePlayerData(this.saveData);
    this.hudUpdateAccum = 1; // force immediate results HUD sync

    if (!p.wrecked) {
      this.audio.playVictory();
      this.particles.launchVictoryConfetti();
    } else {
      this.audio.playSpinOut();
    }
  }

  private computeRearWarning(p: RacerEntity): { text: string; danger: boolean } | null {
    // 1. Incoming Homing Drone targeting player!
    for (const b of this.bricks) {
      if (b.targetId === p.palette.id) {
        const dist = Math.round(b.worldPos.distanceTo(p.worldPos));
        if (dist < 42) {
          return { text: `⚠ INCOMING DRONE ${dist}m`, danger: true };
        }
      }
    }
    // 2. Close Interceptor or Enforcer Rig behind
    for (const ic of this.interceptors) {
      if (!ic.active) continue;
      const dtBehind = ((p.trackT - ic.trackT) + 1) % 1;
      const dist = Math.round(dtBehind * this.track.totalLength);
      if (dist > 1 && dist < 34) {
        return { text: `🚨 INTERCEPTOR BEHIND ${dist}m`, danger: true };
      }
    }
    // 3. Close rival drafting right behind player
    let closestDist = 999;
    let closestName = '';
    for (const r of this.racers) {
      if (r.palette.isPlayer || r.eliminated || r.finished || r.wrecked) continue;
      const dtBehind = ((p.trackT - r.trackT) + 1) % 1;
      const dist = dtBehind * this.track.totalLength;
      if (dist > 2 && dist < 24 && dist < closestDist) {
        closestDist = dist;
        closestName = r.palette.name;
      }
    }
    if (closestDist < 24) {
      return { text: `◀ ${closestName} BEHIND ${Math.round(closestDist)}m ▶`, danger: closestDist < 12 };
    }
    return null;
  }

  private updateCamera(dt: number, snap: boolean): void {
    const player = this.getPlayer();
    if (!player) return;

    if (this.photoMode) {
      this._vecA.copy(player.worldPos).add(this._vecB.set(0, 1.3, 0));
      const r = this.photoZoom;
      const horiz = Math.cos(this.photoOrbitPitch) * r;
      const vy = Math.sin(this.photoOrbitPitch) * r + 0.8;
      this._vecC.set(
        this._vecA.x + Math.sin(this.photoOrbitYaw) * horiz,
        this._vecA.y + vy,
        this._vecA.z + Math.cos(this.photoOrbitYaw) * horiz
      );
      this.camera.position.lerp(this._vecC, Math.min(1, dt * 10));
      this.camera.up.set(Math.sin(this.photoTilt), Math.cos(this.photoTilt), 0).normalize();
      this.camera.lookAt(this._vecA);
      return;
    }

    if (this.screen === 'title') {
      const radius = 32;
      const frame = this.track.sampleAtInto(0.02, this._frame);
      this._vecA.copy(frame.position).add(this._vecB.set(0, 4.5, 0));
      this._vecC.set(
        this._vecA.x + Math.sin(this.titleAngle) * radius,
        this._vecA.y + 13 + Math.sin(this.titleAngle * 1.4) * 2.5,
        this._vecA.z + Math.cos(this.titleAngle) * radius
      );
      this.camera.position.lerp(this._vecC, snap ? 1 : Math.min(1, dt * 4));
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this._vecA);
      this.sunLight.target.position.copy(this._vecA);
      this.sunLight.position.copy(this._vecA).add(this.weather.currentSunOffset);
      return;
    }

    if (this.screen === 'garage') {
      this._vecA.copy(player.worldPos).add(this._vecB.set(0, 1.35, 0));
      const radius = 7.8;
      this._vecC.set(
        this._vecA.x + Math.sin(this.garageAngle) * radius,
        this._vecA.y + 2.35,
        this._vecA.z + Math.cos(this.garageAngle) * radius
      );
      this.camera.position.lerp(this._vecC, snap ? 1 : Math.min(1, dt * 6));
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this._vecA.x, this._vecA.y - 0.15, this._vecA.z);
      this.sunLight.target.position.copy(this._vecA);
      this.sunLight.position.copy(this._vecA).add(this._vecB.set(18, 32, 22));
      return;
    }

    if (this.screen === 'track_builder') {
      this._vecA.set(85, 18, 0);
      const radius = 215;
      this._vecC.set(
        this._vecA.x + Math.sin(this.builderAngle) * radius,
        220,
        this._vecA.z + Math.cos(this.builderAngle) * radius
      );
      this.camera.position.lerp(this._vecC, snap ? 1 : Math.min(1, dt * 5));
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this._vecA);
      this.sunLight.target.position.copy(this._vecA);
      this.sunLight.position.copy(this._vecA).add(this._vecB.set(60, 140, 60));
      return;
    }

    if (this.screen === 'gameover') {
      this._vecC
        .copy(player.worldPos)
        .add(this._vecB.set(Math.sin(this.titleAngle) * 11, 4.8, Math.cos(this.titleAngle) * 11));
      this.camera.position.lerp(this._vecC, Math.min(1, dt * 4));
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(player.worldPos.x, player.worldPos.y + 1.2, player.worldPos.z);
      return;
    }

    if (this.takedownCamTimer > 0) {
      this._vecA.copy(player.worldPos).lerp(this.takedownTargetPos, 0.55);
      this._vecC.copy(this.takedownTargetPos).add(this._vecB.set(8.5, 4.2, 6.5));
      this.camPos.lerp(this._vecC, Math.min(1, dt * 10));
      this.camLook.lerp(this._vecA, Math.min(1, dt * 12));
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, 48, Math.min(1, dt * 10));
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.camLook);
      return;
    }

    const frame = this.track.sampleAtInto(player.trackT, this._frame);
    const boostExtra = this.nitrousActive ? 2.6 : player.boostTimer > 0 || player.hyperStarTimer > 0 ? 1.8 : 0;
    const airExtra = player.airborne ? 2.4 : 0;

    // 3 Toggleable Camera Modes: Dynamic Chase, Low Bumper/Hood Cam, Cinematic Action!
    if (this.cameraMode === 'bumper') {
      this._vecA
        .copy(player.worldPos)
        .addScaledVector(frame.tangent, 1.35)
        .addScaledVector(frame.normal, 1.28);
      this._vecB
        .copy(player.worldPos)
        .addScaledVector(frame.tangent, 26.0)
        .addScaledVector(frame.normal, 1.1);
    } else if (this.cameraMode === 'cinematic') {
      this._vecA
        .copy(player.worldPos)
        .addScaledVector(frame.tangent, -(8.4 + boostExtra * 1.2 + airExtra))
        .addScaledVector(frame.normal, 2.75 + (player.airborne ? 1.0 : 0))
        .addScaledVector(frame.right, player.driftDir * 2.2 - player.steerVisual * 1.1);
      this._vecB
        .copy(player.worldPos)
        .addScaledVector(frame.tangent, 14.0)
        .addScaledVector(frame.normal, 1.35);
    } else {
      // Dynamic Chase (default)
      this._vecA
        .copy(player.worldPos)
        .addScaledVector(frame.tangent, -(9.6 + boostExtra + airExtra))
        .addScaledVector(frame.normal, 4.1 + (player.airborne ? 1.1 : 0))
        .addScaledVector(frame.right, player.driftDir * 1.25);
      this._vecB
        .copy(player.worldPos)
        .addScaledVector(frame.tangent, 13.0)
        .addScaledVector(frame.normal, 1.5);
    }

    if (snap || this.cameraMode === 'bumper') {
      this.camPos.copy(this._vecA);
      this.camLook.copy(this._vecB);
    } else {
      const k = 1 - Math.exp(-dt * 9.5);
      this.camPos.lerp(this._vecA, k);
      this.camLook.lerp(this._vecB, 1 - Math.exp(-dt * 12));
    }

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
      this.camPos.x += (Math.random() - 0.5) * this.cameraShake * 0.85;
      this.camPos.y += (Math.random() - 0.5) * this.cameraShake * 0.85;
    }

    const baseFov = this.cameraMode === 'bumper' ? 74 : this.cameraMode === 'cinematic' ? 68 : 63;
    const targetFov =
      baseFov +
      (this.nitrousActive ? 15 : player.boostTimer > 0 || player.hyperStarTimer > 0 ? 11 : 0) +
      (player.drifting ? 3.5 : 0) +
      (player.airborne ? 5 : 0);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, Math.min(1, dt * 6.5));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.camPos);
    this._vecC
      .copy(frame.normal)
      .addScaledVector(frame.right, player.driftDir * 0.07)
      .normalize();
    this.camera.up.lerp(this._vecC, snap ? 1 : Math.min(1, dt * 6));
    this.camera.lookAt(this.camLook);

    if (this.sunLight.castShadow) {
      this.sunLight.target.position.copy(player.worldPos);
      this.sunLight.position.copy(player.worldPos).add(this.weather.currentSunOffset);
    }
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.particles.resizeConfetti(w, h);
  }

  private wrappedDeltaT(a: number, b: number): number {
    let d = a - b;
    if (d > 0.5) d -= 1;
    if (d < -0.5) d += 1;
    return d;
  }

  private getMinimapDots(): Array<{ x: number; z: number; color: string; isPlayer: boolean }> {
    // Reuse array in-place to eliminate per-frame allocations!
    this._minimapDots.length = this.racers.length;
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      let slot = this._minimapDots[i];
      if (!slot) {
        slot = { x: 0, z: 0, color: r.palette.cssColor, isPlayer: r.palette.isPlayer };
        this._minimapDots[i] = slot;
      }
      slot.x = r.worldPos.x;
      slot.z = r.worldPos.z;
      slot.color = r.palette.cssColor;
      slot.isPlayer = r.palette.isPlayer;
    }
    return this._minimapDots;
  }

  public getSnapshot(): GameSnapshot {
    const p = this.getPlayer();
    const tier = getDifficultyTier(this.saveData.difficultyTier);
    const jug = this.racers.find((r) => r.palette.isJuggernaut);
    const juggernautDist =
      jug && p ? Math.round(jug.worldPos.distanceTo(p.worldPos)) : null;

    let interceptorDist: number | null = null;
    let interceptorActive = false;
    if (p) {
      for (const ic of this.interceptors) {
        if (!ic.active) continue;
        interceptorActive = true;
        const d = Math.round(ic.worldPos.distanceTo(p.worldPos));
        if (interceptorDist === null || d < interceptorDist) interceptorDist = d;
      }
    }

    const standings: RacerTelemetry[] = [...this.racers]
      .sort((a, b) => a.position - b.position)
      .map((r) => ({
        id: r.palette.id,
        name: r.palette.name,
        isPlayer: r.palette.isPlayer,
        isJuggernaut: r.palette.isJuggernaut,
        isNemesis: r.isNemesis,
        eliminated: r.eliminated,
        position: r.position,
        lap: Math.min(r.lap, this.totalLaps),
        trackT: r.trackT,
        lateral: r.lateral,
        totalProgress: r.totalProgress,
        speed: r.speed,
        maxSpeed: r.maxSpeed,
        drifting: r.drifting,
        driftTier: r.driftTier,
        driftCharge: Math.min(1, r.driftTime / 2.2),
        boostTimer: r.boostTimer,
        spinOutTimer: r.spinOutTimer,
        heldItem: r.heldItem,
        itemCharges: r.itemCharges,
        rouletteTimer: r.rouletteTimer,
        orbitingBricks: r.orbitingBricks,
        hyperStarTimer: r.hyperStarTimer,
        empTimer: r.empTimer,
        morphState: r.morphState,
        airborne: r.airborne,
        finished: r.finished,
        finishTime: r.finishTime,
        wrecked: r.wrecked,
        cssColor: r.palette.cssColor,
      }));

    const speedKmh = p ? Math.abs(p.speed) * 3.2 : 0;
    const gear = Math.max(1, Math.min(6, Math.floor(speedKmh / 48) + 1));
    const gearBase = (gear - 1) * 48;
    const rpmRatio = Math.max(0.12, Math.min(1, (speedKmh - gearBase) / 52 + (this.nitrousActive ? 0.18 : 0)));

      // Populate reusable rearview mirror radar cache
      this._rearMirrorCache.length = 0;
      if (p && this.track) {
        const halfW = Math.max(8, this.track.halfWidth);
        for (const r of this.racers) {
          if (r.palette.isPlayer || r.eliminated || r.wrecked) continue;
          const dtBehind = ((p.trackT - r.trackT) + 1) % 1;
          const dist = dtBehind * this.track.totalLength;
          if (dist > 1.5 && dist < 52) {
            this._rearMirrorCache.push({
              lateralNorm: Math.max(-1, Math.min(1, (r.lateral - p.lateral) / halfW)),
              distMeters: Math.round(dist),
              color: r.palette.cssColor,
              name: r.palette.name,
            });
          }
        }
      }

      return {
      screen: this.screen,
      mode: this.mode,
      weather: this.weather.currentPhase,
      weatherSelection: this.saveData.weatherSelection,
      difficultyTier: tier.level,
      difficultyName: tier.name,
      payoutMult: tier.payoutMult,
      score: this.score,
      lives: this.playerHp,
      playerHp: this.playerHp,
      maxPlayerHp: this.maxPlayerHp,
      juggernautDist,
      coins: this.saveData.coins,
      raceCoins: this.raceCoins,
      placementReward: this.placementReward,
      challengeReward: this.challengeReward,
      nemesisReward: this.nemesisReward,
      equippedSkin: this.saveData.equippedSkin,
      previewSkin: this.previewSkinId,
      unlockedSkins: [...this.saveData.unlockedSkins],
      equippedCar: this.saveData.equippedCar,
      previewCar: this.previewCarId,
      unlockedCars: [...this.saveData.unlockedCars],
      customPrimaryColor: this.saveData.customPrimaryColor,
      customSecondaryColor: this.saveData.customSecondaryColor,
      customUnderglowColor: this.saveData.customUnderglowColor,
      equippedParts: { ...this.saveData.equippedParts },
      customTrackShape: this.saveData.customTrack.shape,
      customTrackPieceCount: this.saveData.customTrack.pieces.length,
      customTrackNodeCount: this.saveData.customTrack.waypoints?.length ?? 0,
      savedTracks: this.saveData.savedTracks,
      countdown: this.countdown,
      raceTime: this.raceTime,
      lap: p ? Math.min(p.lap, this.totalLaps) : 1,
      totalLaps: this.totalLaps,
      lapSplits: [...this.lapSplits],
      position: p ? p.position : 1,
      totalRacers: this.racers.filter((r) => !r.eliminated).length || 1,
      speedKmh,
      topSpeedKmh: Math.round(this.topSpeedKmh),
      rpmRatio,
      gear,
      bestLapTime: this.bestLapTimeThisRace ?? this.saveData.bestLapTime,
      currentLapTime: Math.max(0, this.raceTime - this.currentLapStartTime),
      heldItem: p ? p.heldItem : 'none',
      itemCharges: p ? p.itemCharges : 0,
      rouletteActive: p ? p.rouletteTimer > 0 : false,
      orbitingBricks: p ? p.orbitingBricks : 0,
      hyperStarActive: p ? p.hyperStarTimer > 0 : false,
      empZapped: p ? p.empTimer > 0 : false,
      drifting: p ? p.drifting : false,
      driftTier: p ? p.driftTier : 0,
      driftCharge: p ? Math.min(1, p.driftTime / 2.2) : 0,
      driftMeters: Math.round(this.driftMeters),
      slipstreamCharge: p ? Math.min(1, p.slipstreamTimer / 1.1) : 0,
      nitrous: Math.round(this.nitrous),
      nitrousActive: this.nitrousActive,
      overdriveActive: this.overdriveActive,
      overdriveTimer: this.overdriveTimer,
      comboMultiplier: this.comboMultiplier,
      maxCombo: this.maxCombo,
      comboTimer: this.comboTimer,
      nearMissCount: this.nearMissCount,
      takedownCount: this.takedownCount,
      heatLevel: this.heatLevel,
      heatProgress: (this.heatPoints % 100) / 100,
      nemesisName: this.nemesisName,
      nemesisDefeated: this.nemesisDefeated,
      eliminationTimer: this.mode === 'elimination' ? Math.max(0, this.eliminationTimer) : null,
      eliminatedCount: this.eliminatedCount,
      ghostActive: this.mode === 'time_trial' && this.activeGhostFrames.length > 2,
      ghostDelta: this.ghostDelta,
      challenges: this.challenges,
      achievements: [...(this.saveData.achievements || [])],
      raceFeed: [...this.raceFeed],
      rearWarning: this.rearWarning,
      podiumAwards: [...this.podiumAwards],
      testedFromBuilder: this.testedFromBuilder,
      photoMode: this.photoMode,
      photoFilter: this.photoFilter,
      interceptorActive,
      interceptorDist,
      cameraMode: this.cameraMode,
      graphicsQuality: this.graphicsQuality,
      effectiveQuality: this.effectiveQuality,
      fps: this.fps,
      audioVolumes: { ...this.audio.volumes },
      assists: { ...(this.saveData.assists || createDefaultAssists()) },
      radioStation: this.audio.radioStation,
      paused: this.paused,
      airborne: p ? p.airborne : false,
      stuntCount: p ? p.stuntCount : 0,
      morphState: p ? p.morphState : 'standard',
      takedownCamActive: this.takedownCamTimer > 0,
      spinOut: p ? p.spinOutTimer > 0 : false,
      wrecked: p ? p.wrecked : false,
      muted: this.audio.muted,
      grandPrixRaceIndex: this.grandPrixRaceIndex,
      grandPrixPoints: this.grandPrixPoints,
      driftScore: this.driftScore,
      stuntScore: this.stuntScore,
      modeTimeRemaining: this.modeTimeRemaining,
      rearMirrorCars: this._rearMirrorCache,
      onlineRoomCode: this.mode === 'online_race' ? this.social.currentRoomCode : null,
      activeTrackName: this.activeTrackName,
      hotSeatLabel: this.social.hotSeat.active
        ? `2P HOT-SEAT: ${this.social.hotSeat.currentTurn === 1 ? this.social.hotSeat.p1Name : this.social.hotSeat.p2Name}`
        : null,
      player: p
        ? {
            x: Math.round(p.worldPos.x * 100) / 100,
            y: Math.round(p.worldPos.y * 100) / 100,
            z: Math.round(p.worldPos.z * 100) / 100,
            trackT: Math.round(p.trackT * 1000) / 1000,
            speed: Math.round(p.speed * 10) / 10,
            lap: Math.min(p.lap, this.totalLaps),
            position: p.position,
          }
        : { x: 0, y: 0, z: 0, trackT: 0, speed: 0, lap: 1, position: 1 },
      standings,
    };
  }
}
