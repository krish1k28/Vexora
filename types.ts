import type { RaceChallenge } from './challenges';

export type GameScreen =
  | 'title'
  | 'garage'
  | 'track_builder'
  | 'countdown'
  | 'playing'
  | 'gameover';

export type GameMode =
  | 'quick_race'
  | 'grand_prix'
  | 'cat_and_mouse'
  | 'custom_track'
  | 'time_trial'
  | 'elimination'
  | 'drift_challenge'
  | 'stunt_arena'
  | 'mirror_mode'
  | 'reverse_mode'
  | 'online_race';

export type WeatherPhase = 'afternoon' | 'sunset' | 'neon_night' | 'thunderstorm';
export type WeatherSelection = 'dynamic' | WeatherPhase;

export type MorphState = 'standard' | 'glider' | 'hovercraft' | 'monster';

export type GraphicsQuality = 'auto' | 'high' | 'performance' | 'ultra_low';

export type CameraMode = 'chase' | 'bumper' | 'cinematic';

export type RadioStation =
  | 'sunset_synthwave'
  | 'neon_drift'
  | 'coastal_bassline'
  | 'midnight_rush'
  | 'off';

export type PhotoFilter = 'none' | 'neon' | 'sunset' | 'retro' | 'noir';

export type ItemType =
  | 'none'
  | 'homing_brick'
  | 'turbo_boost'
  | 'triple_bricks'
  | 'slime_trap'
  | 'emp_zap'
  | 'hyper_star'
  | 'grappling_hook'
  | 'emp_pulse'
  | 'oil_slick';

export type GaragePartSlot = 'booster' | 'bumper' | 'spoiler';

export interface ModularLoadout {
  booster: string;
  bumper: string;
  spoiler: string;
}

export type CustomTrackShape =
  | 'speedway'
  | 'sky_oval'
  | 'figure_eight'
  | 'twister'
  | 'stunt_park'
  | 'canyon_drift'
  | 'hyper_loop'
  | 'coastal_bridge'
  | 'custom_spline';

export type TrackWidthPreset = 'narrow' | 'standard' | 'highway';

export type TrackSurfaceType =
  | 'asphalt'
  | 'wet'
  | 'sand'
  | 'ice'
  | 'dirt'
  | 'neon_glass'
  | 'boost_strip';

export type CustomTrackPieceType =
  | 'stunt_ramp'
  | 'mega_ramp'
  | 'boost_pad'
  | 'glider_pad'
  | 'hover_pad'
  | 'monster_pad'
  | 'loop_gate'
  | 'checkpoint_gate'
  | 'blade_hazard'
  | 'oil_trap'
  | 'slime_trap'
  | 'item_crate'
  | 'coin_line'
  | 'shortcut_barrier'
  | 'cone_cluster'
  | 'palm_tree'
  | 'billboard_prop'
  | 'building_prop'
  | 'streetlamp_prop'
  | 'tunnel_arch'
  | 'bridge_pylon'
  | 'traffic_lane'
  | 'speed_ring'
  | 'nitro_canister';

export type TrackSegmentPreset =
  | 'straight'
  | 'left_curve'
  | 'right_curve'
  | 'hairpin'
  | 'ramp_elev'
  | 'split_sbend'
  | 'sky_loop'
  | 'corkscrew'
  | 'split_fork'
  | 'tunnel_sec'
  | 'sky_bridge'
  | 'chicane'
  | 'mega_jump';

export interface CustomTrackPiece {
  id: string;
  type: CustomTrackPieceType;
  t: number;
  lateral: number;
}

export interface CustomTrackConfig {
  name?: string;
  shape: CustomTrackShape;
  waypoints?: Array<[number, number, number]>;
  pieces: CustomTrackPiece[];
  roadWidthPreset?: TrackWidthPreset;
  surfaceType?: TrackSurfaceType;
  bankBias?: number; // -1..1 extra banking tilt
  theme?: WeatherPhase;
  laps?: number; // 1..5
  description?: string;
  tag?: string;
}

export interface SavedCustomTrack {
  id: string;
  name: string;
  config: CustomTrackConfig;
}

export interface GhostFrame {
  time: number;
  t: number;
  lateral: number;
  hopHeight: number;
  visualYaw: number;
}

export interface RacerPalette {
  id: string;
  name: string;
  primary: number;
  secondary: number;
  neon: number;
  cssColor: string;
  isPlayer: boolean;
  isJuggernaut?: boolean;
  aiSkill: number;
  avatarIcon?: string;
}

export interface AudioVolumes {
  master: number; // 0..1
  music: number; // 0..1
  sfx: number; // 0..1
}

export interface AssistSettings {
  autoAccelerate: boolean;
  steeringSensitivity: number; // 0.6..1.6
  driftAssist: boolean;
  showFps: boolean;
  rearviewMirror: boolean;
  simpleMode: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  icon: string;
  desc: string;
}

export interface RaceFeedItem {
  id: number;
  text: string;
  color: string;
  age: number;
}

export interface PodiumAward {
  icon: string;
  title: string;
  detail: string;
  bonus: number;
}

export interface PlayerSaveData {
  coins: number;
  unlockedSkins: string[];
  equippedSkin: string;
  unlockedCars: string[];
  equippedCar: string;
  customPrimaryColor: number | null;
  customSecondaryColor: number | null;
  customUnderglowColor: number | null;
  equippedParts: ModularLoadout;
  customTrack: CustomTrackConfig;
  savedTracks: SavedCustomTrack[];
  bestTime: number | null;
  bestLapTime: number | null;
  bestGhostFrames: GhostFrame[];
  racesCompleted: number;
  difficultyTier: number;
  weatherSelection: WeatherSelection;
  graphicsQuality?: GraphicsQuality;
  cameraMode?: CameraMode;
  radioStation?: RadioStation;
  audioVolumes?: AudioVolumes;
  assists?: AssistSettings;
  achievements?: string[];
  totalDriftMeters?: number;
  totalTakedowns?: number;
}

export interface InputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  nitrous: boolean;
  useItem: boolean;
  horn: boolean;
  stuntRollLeft: boolean;
  stuntRollRight: boolean;
  steerAxis: number; // -1..1 from gamepad or keyboard
}

export interface RacerTelemetry {
  id: string;
  name: string;
  isPlayer: boolean;
  isJuggernaut?: boolean;
  isNemesis?: boolean;
  eliminated?: boolean;
  position: number;
  lap: number;
  trackT: number;
  lateral: number;
  totalProgress: number;
  speed: number;
  maxSpeed: number;
  drifting: boolean;
  driftTier: 0 | 1 | 2 | 3;
  driftCharge: number; // 0..1 normalized to tier 3
  boostTimer: number;
  spinOutTimer: number;
  heldItem: ItemType;
  itemCharges: number;
  rouletteTimer: number;
  orbitingBricks: number;
  hyperStarTimer: number;
  empTimer: number;
  morphState: MorphState;
  airborne: boolean;
  finished: boolean;
  finishTime: number;
  wrecked?: boolean;
  cssColor: string;
}

export interface GameSnapshot {
  screen: GameScreen;
  mode: GameMode;
  weather: WeatherPhase;
  weatherSelection: WeatherSelection;
  difficultyTier: number;
  difficultyName: string;
  payoutMult: number;
  score: number;
  lives: number;
  playerHp: number;
  maxPlayerHp: number;
  juggernautDist: number | null;
  coins: number;
  raceCoins: number;
  placementReward: number;
  challengeReward: number;
  nemesisReward: number;
  equippedSkin: string;
  previewSkin: string;
  unlockedSkins: string[];
  equippedCar: string;
  previewCar: string;
  unlockedCars: string[];
  customPrimaryColor: number | null;
  customSecondaryColor: number | null;
  customUnderglowColor: number | null;
  equippedParts: ModularLoadout;
  customTrackShape: CustomTrackShape;
  customTrackPieceCount: number;
  customTrackNodeCount: number;
  savedTracks: SavedCustomTrack[];
  countdown: number;
  raceTime: number;
  lap: number;
  totalLaps: number;
  lapSplits: number[];
  position: number;
  totalRacers: number;
  speedKmh: number;
  topSpeedKmh: number;
  rpmRatio: number; // 0..1
  gear: number; // 1..6
  bestLapTime: number | null;
  currentLapTime: number;
  heldItem: ItemType;
  itemCharges: number;
  rouletteActive: boolean;
  orbitingBricks: number;
  hyperStarActive: boolean;
  empZapped: boolean;
  drifting: boolean;
  driftTier: 0 | 1 | 2 | 3;
  driftCharge: number;
  driftMeters: number;
  slipstreamCharge: number;
  nitrous: number; // 0..100
  nitrousActive: boolean;
  overdriveActive: boolean;
  overdriveTimer: number;
  comboMultiplier: number; // 1..5
  maxCombo: number;
  comboTimer: number;
  nearMissCount: number;
  takedownCount: number;
  heatLevel: number; // 0..5
  heatProgress: number; // 0..1
  nemesisName: string | null;
  nemesisDefeated: boolean;
  eliminationTimer: number | null;
  eliminatedCount: number;
  ghostActive: boolean;
  ghostDelta: number | null; // negative = ahead of ghost
  challenges: RaceChallenge[];
  achievements: string[];
  raceFeed: RaceFeedItem[];
  rearWarning: { text: string; danger: boolean } | null;
  podiumAwards: PodiumAward[];
  testedFromBuilder: boolean;
  photoMode: boolean;
  photoFilter: PhotoFilter;
  interceptorActive: boolean;
  interceptorDist: number | null;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  effectiveQuality: 'high' | 'performance' | 'ultra_low';
  fps: number;
  audioVolumes: AudioVolumes;
  assists: AssistSettings;
  radioStation: RadioStation;
  paused: boolean;
  airborne: boolean;
  stuntCount: number;
  morphState: MorphState;
  takedownCamActive: boolean;
  spinOut: boolean;
  wrecked: boolean;
  muted: boolean;
  grandPrixRaceIndex: number;
  grandPrixPoints: number;
  driftScore: number;
  stuntScore: number;
  modeTimeRemaining: number | null;
  rearMirrorCars: Array<{ lateralNorm: number; distMeters: number; color: string; name: string }>;
  onlineRoomCode: string | null;
  activeTrackName: string;
  hotSeatLabel: string | null;
  player: {
    x: number;
    y: number;
    z: number;
    trackT: number;
    speed: number;
    lap: number;
    position: number;
  };
  standings: RacerTelemetry[];
}

export interface GameHandle {
  state: GameSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  togglePause(): void;
  startRace(mode?: GameMode): void;
  restartRace(): void;
  nextRace(): void;
  setMode(mode: GameMode): void;
  setDifficultyTier(tier: number): void;
  setWeatherSelection(sel: WeatherSelection): void;
  setGraphicsQuality(quality: GraphicsQuality): void;
  cycleCameraMode(): CameraMode;
  cycleRadioStation(): RadioStation;
  triggerNitrous(): void;
  triggerHorn(): void;
  togglePhotoMode(): void;
  setPhotoFilter(filter: PhotoFilter): void;
  openGarage(): void;
  closeGarage(): void;
  openTrackBuilder(): void;
  closeTrackBuilder(): void;
  addCoins(amount: number): void;
  selectSkin(skinId: string): void;
  selectCar(carId: string): void;
  equipPart(slot: GaragePartSlot, partId: string): void;
  giveItem(item: ItemType): void;
  triggerSpinOut(): void;
  triggerMorph(morph: MorphState): void;
  setWeather(weather: WeatherPhase): void;
  launchStunt(): void;
  triggerTakedownCam(): void;
  finishRaceNow(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get?<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set?<T>(key: string, value: T): Promise<T>;
        delete?(key: string): Promise<void>;
        onAutoSave?(
          callback: (reason: string) => Record<string, unknown> | unknown | void,
          options?: { intervalMs?: number; key?: string }
        ): () => void;
      };
      gamepad?: {
        setControls(controls: Record<string, unknown> | null): void;
      };
      multiplayer?: unknown;
    };
  }
}
