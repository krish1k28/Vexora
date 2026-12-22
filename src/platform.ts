import { SHOP_CARS } from './cars';
import { DEFAULT_LOADOUT, GARAGE_PARTS } from './garageParts';
import { PLAYER_SKINS } from './skins';
import {
  AssistSettings,
  AudioVolumes,
  CameraMode,
  CustomTrackConfig,
  CustomTrackPiece,
  CustomTrackPieceType,
  CustomTrackShape,
  GhostFrame,
  GraphicsQuality,
  PlayerSaveData,
  RadioStation,
  SavedCustomTrack,
  TrackSurfaceType,
  TrackWidthPreset,
  WeatherPhase,
  WeatherSelection,
} from './types';

const SAVE_KEY = 'ssss_player_save_v4';
const LEGACY_SAVE_KEY_V3 = 'ssss_player_save_v3';
const LEGACY_SAVE_KEY = 'ssss_player_save_v2';
const LEGACY_SAVE_KEY_V1 = 'ssss_player_save_v1';
const LEGACY_BEST_TIME_KEY = 'ssss_best_time';
const memoryStore = new Map<string, string>();

const VALID_SHAPES = new Set<CustomTrackShape>([
  'speedway',
  'sky_oval',
  'figure_eight',
  'twister',
  'stunt_park',
  'canyon_drift',
  'hyper_loop',
  'coastal_bridge',
  'custom_spline',
]);
const VALID_WIDTHS = new Set<TrackWidthPreset>(['narrow', 'standard', 'highway']);
const VALID_SURFACES = new Set<TrackSurfaceType>([
  'asphalt',
  'wet',
  'sand',
  'ice',
  'dirt',
  'neon_glass',
  'boost_strip',
]);
const VALID_THEMES = new Set<WeatherPhase>(['afternoon', 'sunset', 'neon_night', 'thunderstorm']);

const VALID_PIECE_TYPES = new Set<CustomTrackPieceType>([
  'stunt_ramp',
  'mega_ramp',
  'boost_pad',
  'glider_pad',
  'hover_pad',
  'monster_pad',
  'loop_gate',
  'checkpoint_gate',
  'blade_hazard',
  'oil_trap',
  'slime_trap',
  'item_crate',
  'coin_line',
  'shortcut_barrier',
  'cone_cluster',
  'palm_tree',
  'billboard_prop',
  'building_prop',
  'streetlamp_prop',
  'tunnel_arch',
  'bridge_pylon',
  'traffic_lane',
  'speed_ring',
  'nitro_canister',
]);
const VALID_QUALITIES = new Set<GraphicsQuality>(['auto', 'high', 'performance', 'ultra_low']);
const VALID_CAMERAS = new Set<CameraMode>(['chase', 'bumper', 'cinematic']);
const VALID_STATIONS = new Set<RadioStation>([
  'sunset_synthwave',
  'neon_drift',
  'coastal_bassline',
  'midnight_rush',
  'off',
]);
const VALID_WEATHERS = new Set<WeatherSelection>([
  'dynamic',
  'afternoon',
  'sunset',
  'neon_night',
  'thunderstorm',
]);

export function isMobileDevice(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const narrow = window.innerWidth <= 900 && 'ontouchstart' in window;
    const ua = /Android|iPhone|iPad|iPod|Mobi|Mobile/i.test(navigator.userAgent || '');
    return Boolean(coarse || narrow || ua);
  } catch {
    return false;
  }
}

export function createDefaultCustomTrack(): CustomTrackConfig {
  return {
    name: 'Sunset Bay Custom',
    shape: 'figure_eight',
    roadWidthPreset: 'standard',
    surfaceType: 'asphalt',
    bankBias: 0,
    theme: 'afternoon',
    laps: 3,
    pieces: [
      { id: 'p_1', type: 'boost_pad', t: 0.1, lateral: 0 },
      { id: 'p_2', type: 'stunt_ramp', t: 0.22, lateral: 0 },
      { id: 'p_3', type: 'glider_pad', t: 0.36, lateral: 0 },
      { id: 'p_4', type: 'loop_gate', t: 0.5, lateral: 0 },
      { id: 'p_5', type: 'hover_pad', t: 0.62, lateral: 0 },
      { id: 'p_6', type: 'shortcut_barrier', t: 0.72, lateral: -3.5 },
      { id: 'p_7', type: 'monster_pad', t: 0.8, lateral: 0 },
      { id: 'p_8', type: 'mega_ramp', t: 0.9, lateral: 0 },
    ],
  };
}

export const DEFAULT_AUDIO_VOLUMES: AudioVolumes = {
  master: 0.75,
  music: 0.7,
  sfx: 0.85,
};

export function createDefaultAssists(): AssistSettings {
  return {
    autoAccelerate: false,
    steeringSensitivity: 1.0,
    driftAssist: false,
    showFps: false,
    rearviewMirror: true,
    simpleMode: false,
  };
}

const DEFAULT_SAVE: PlayerSaveData = {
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

export function sanitizeCustomTrack(raw: unknown): CustomTrackConfig {
  if (!raw || typeof raw !== 'object') return createDefaultCustomTrack();
  const obj = raw as Record<string, unknown>;
  const shape: CustomTrackShape =
    typeof obj.shape === 'string' && VALID_SHAPES.has(obj.shape as CustomTrackShape)
      ? (obj.shape as CustomTrackShape)
      : 'figure_eight';
  const rawPieces = Array.isArray(obj.pieces) ? obj.pieces : [];
  const pieces: CustomTrackPiece[] = [];
  for (let i = 0; i < Math.min(rawPieces.length, 64); i++) {
    const p = rawPieces[i] as Record<string, unknown>;
    if (!p || typeof p !== 'object') continue;
    if (typeof p.type !== 'string' || !VALID_PIECE_TYPES.has(p.type as CustomTrackPieceType)) continue;
    const t = typeof p.t === 'number' && Number.isFinite(p.t) ? ((p.t % 1) + 1) % 1 : 0.1;
    const lateral =
      typeof p.lateral === 'number' && Number.isFinite(p.lateral)
        ? Math.max(-13, Math.min(13, p.lateral))
        : 0;
    pieces.push({
      id: typeof p.id === 'string' ? p.id : `piece_${i}`,
      type: p.type as CustomTrackPieceType,
      t,
      lateral,
    });
  }

  let waypoints: Array<[number, number, number]> | undefined;
  if (Array.isArray(obj.waypoints) && obj.waypoints.length >= 4) {
    const cleaned: Array<[number, number, number]> = [];
    for (const wp of obj.waypoints.slice(0, 36)) {
      if (
        Array.isArray(wp) &&
        wp.length >= 3 &&
        Number.isFinite(wp[0]) &&
        Number.isFinite(wp[1]) &&
        Number.isFinite(wp[2])
      ) {
        cleaned.push([
          Math.max(-420, Math.min(420, wp[0])),
          Math.max(4, Math.min(95, wp[1])),
          Math.max(-420, Math.min(420, wp[2])),
        ]);
      }
    }
    if (cleaned.length >= 4) waypoints = cleaned;
  }

  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 28) : 'Custom Circuit';
  const roadWidthPreset: TrackWidthPreset =
    typeof obj.roadWidthPreset === 'string' && VALID_WIDTHS.has(obj.roadWidthPreset as TrackWidthPreset)
      ? (obj.roadWidthPreset as TrackWidthPreset)
      : 'standard';
  const surfaceType: TrackSurfaceType =
    typeof obj.surfaceType === 'string' && VALID_SURFACES.has(obj.surfaceType as TrackSurfaceType)
      ? (obj.surfaceType as TrackSurfaceType)
      : 'asphalt';
  const bankBias =
    typeof obj.bankBias === 'number' && Number.isFinite(obj.bankBias)
      ? Math.max(-1, Math.min(1, obj.bankBias))
      : 0;
  const theme: WeatherPhase =
    typeof obj.theme === 'string' && VALID_THEMES.has(obj.theme as WeatherPhase)
      ? (obj.theme as WeatherPhase)
      : 'afternoon';
  const laps =
    typeof obj.laps === 'number' && Number.isFinite(obj.laps)
      ? Math.max(1, Math.min(5, Math.round(obj.laps)))
      : 3;

  return {
    name,
    shape: waypoints ? shape : shape === 'custom_spline' ? 'figure_eight' : shape,
    waypoints,
    pieces,
    roadWidthPreset,
    surfaceType,
    bankBias,
    theme,
    laps,
  };
}

function mapLegacyRadioStation(raw: unknown): RadioStation {
  if (raw === 'synthwave') return 'sunset_synthwave';
  if (raw === 'coastal') return 'coastal_bassline';
  if (typeof raw === 'string' && VALID_STATIONS.has(raw as RadioStation)) {
    return raw as RadioStation;
  }
  return 'sunset_synthwave';
}

function sanitizeSave(raw: unknown): PlayerSaveData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SAVE,
      unlockedSkins: [...DEFAULT_SAVE.unlockedSkins],
      unlockedCars: [...DEFAULT_SAVE.unlockedCars],
      equippedParts: { ...DEFAULT_LOADOUT },
      customTrack: createDefaultCustomTrack(),
      savedTracks: [],
      bestGhostFrames: [],
      audioVolumes: { ...DEFAULT_AUDIO_VOLUMES },
      assists: createDefaultAssists(),
      achievements: [],
    };
  }
  const obj = raw as Record<string, unknown>;
  const validSkinIds = new Set(PLAYER_SKINS.map((s) => s.id));
  const rawUnlocked = Array.isArray(obj.unlockedSkins) ? obj.unlockedSkins : [];
  const unlockedSet = new Set<string>(['neon_striker']);
  for (const id of rawUnlocked) {
    if (typeof id === 'string' && validSkinIds.has(id)) unlockedSet.add(id);
  }
  const equippedSkin =
    typeof obj.equippedSkin === 'string' && unlockedSet.has(obj.equippedSkin)
      ? obj.equippedSkin
      : 'neon_striker';

  const validCarIds = new Set(SHOP_CARS.map((c) => c.id));
  const rawUnlockedCars = Array.isArray(obj.unlockedCars) ? obj.unlockedCars : [];
  const unlockedCarSet = new Set<string>(['solaris_gt']);
  for (const id of rawUnlockedCars) {
    if (typeof id === 'string' && validCarIds.has(id)) unlockedCarSet.add(id);
  }
  const equippedCar =
    typeof obj.equippedCar === 'string' && unlockedCarSet.has(obj.equippedCar)
      ? obj.equippedCar
      : 'solaris_gt';

  const validPartIds = new Set(GARAGE_PARTS.map((p) => p.id));
  const rawParts = (obj.equippedParts || {}) as Record<string, unknown>;
  const equippedParts = {
    booster:
      typeof rawParts.booster === 'string' && validPartIds.has(rawParts.booster)
        ? rawParts.booster
        : DEFAULT_LOADOUT.booster,
    bumper:
      typeof rawParts.bumper === 'string' && validPartIds.has(rawParts.bumper)
        ? rawParts.bumper
        : DEFAULT_LOADOUT.bumper,
    spoiler:
      typeof rawParts.spoiler === 'string' && validPartIds.has(rawParts.spoiler)
        ? rawParts.spoiler
        : DEFAULT_LOADOUT.spoiler,
  };

  const coins =
    typeof obj.coins === 'number' && Number.isFinite(obj.coins) && obj.coins >= 0
      ? Math.floor(obj.coins)
      : 0;

  const bestTime =
    typeof obj.bestTime === 'number' && Number.isFinite(obj.bestTime) && obj.bestTime > 0
      ? obj.bestTime
      : null;

  const bestLapTime =
    typeof obj.bestLapTime === 'number' && Number.isFinite(obj.bestLapTime) && obj.bestLapTime > 0
      ? obj.bestLapTime
      : null;

  const racesCompleted =
    typeof obj.racesCompleted === 'number' && Number.isFinite(obj.racesCompleted) && obj.racesCompleted >= 0
      ? Math.floor(obj.racesCompleted)
      : 0;

  const difficultyTier =
    typeof obj.difficultyTier === 'number' && Number.isFinite(obj.difficultyTier)
      ? Math.max(1, Math.min(10, Math.round(obj.difficultyTier)))
      : 3;

  const weatherSelection: WeatherSelection =
    typeof obj.weatherSelection === 'string' && VALID_WEATHERS.has(obj.weatherSelection as WeatherSelection)
      ? (obj.weatherSelection as WeatherSelection)
      : 'dynamic';

  const graphicsQuality: GraphicsQuality =
    typeof obj.graphicsQuality === 'string' && VALID_QUALITIES.has(obj.graphicsQuality as GraphicsQuality)
      ? (obj.graphicsQuality as GraphicsQuality)
      : 'auto';

  const cameraMode: CameraMode =
    typeof obj.cameraMode === 'string' && VALID_CAMERAS.has(obj.cameraMode as CameraMode)
      ? (obj.cameraMode as CameraMode)
      : 'chase';

  const radioStation = mapLegacyRadioStation(obj.radioStation);

  const rawVol = (obj.audioVolumes || {}) as Record<string, unknown>;
  const audioVolumes: AudioVolumes = {
    master:
      typeof rawVol.master === 'number' && Number.isFinite(rawVol.master)
        ? Math.max(0, Math.min(1, rawVol.master))
        : DEFAULT_AUDIO_VOLUMES.master,
    music:
      typeof rawVol.music === 'number' && Number.isFinite(rawVol.music)
        ? Math.max(0, Math.min(1, rawVol.music))
        : DEFAULT_AUDIO_VOLUMES.music,
    sfx:
      typeof rawVol.sfx === 'number' && Number.isFinite(rawVol.sfx)
        ? Math.max(0, Math.min(1, rawVol.sfx))
        : DEFAULT_AUDIO_VOLUMES.sfx,
  };

  const defAssists = createDefaultAssists();
  const rawAssists = (obj.assists || {}) as Record<string, unknown>;
  const assists: AssistSettings = {
    autoAccelerate:
      typeof rawAssists.autoAccelerate === 'boolean' ? rawAssists.autoAccelerate : defAssists.autoAccelerate,
    steeringSensitivity:
      typeof rawAssists.steeringSensitivity === 'number' && Number.isFinite(rawAssists.steeringSensitivity)
        ? Math.max(0.6, Math.min(1.6, rawAssists.steeringSensitivity))
        : defAssists.steeringSensitivity,
    driftAssist:
      typeof rawAssists.driftAssist === 'boolean' ? rawAssists.driftAssist : defAssists.driftAssist,
    showFps: typeof rawAssists.showFps === 'boolean' ? rawAssists.showFps : defAssists.showFps,
    rearviewMirror:
      typeof rawAssists.rearviewMirror === 'boolean' ? rawAssists.rearviewMirror : defAssists.rearviewMirror,
    simpleMode:
      typeof rawAssists.simpleMode === 'boolean' ? rawAssists.simpleMode : defAssists.simpleMode,
  };

  const achievements = Array.isArray(obj.achievements)
    ? Array.from(new Set(obj.achievements.filter((a): a is string => typeof a === 'string')))
    : [];

  const totalDriftMeters =
    typeof obj.totalDriftMeters === 'number' && Number.isFinite(obj.totalDriftMeters)
      ? Math.max(0, obj.totalDriftMeters)
      : 0;
  const totalTakedowns =
    typeof obj.totalTakedowns === 'number' && Number.isFinite(obj.totalTakedowns)
      ? Math.max(0, Math.floor(obj.totalTakedowns))
      : 0;

  const customPrimaryColor =
    typeof obj.customPrimaryColor === 'number' && Number.isFinite(obj.customPrimaryColor)
      ? obj.customPrimaryColor
      : null;
  const customSecondaryColor =
    typeof obj.customSecondaryColor === 'number' && Number.isFinite(obj.customSecondaryColor)
      ? obj.customSecondaryColor
      : null;
  const customUnderglowColor =
    typeof obj.customUnderglowColor === 'number' && Number.isFinite(obj.customUnderglowColor)
      ? obj.customUnderglowColor
      : 0x00ffff;

  const savedTracks: SavedCustomTrack[] = [];
  if (Array.isArray(obj.savedTracks)) {
    for (const item of obj.savedTracks.slice(0, 10)) {
      const rec = item as Record<string, unknown>;
      if (!rec || typeof rec !== 'object') continue;
      const id = typeof rec.id === 'string' ? rec.id : `trk_${savedTracks.length}`;
      const name =
        typeof rec.name === 'string' && rec.name.trim()
          ? rec.name.trim().slice(0, 26)
          : `Track ${savedTracks.length + 1}`;
      savedTracks.push({ id, name, config: sanitizeCustomTrack(rec.config) });
    }
  }

  const bestGhostFrames: GhostFrame[] = [];
  if (Array.isArray(obj.bestGhostFrames)) {
    for (const f of obj.bestGhostFrames.slice(0, 600)) {
      const gf = f as Record<string, unknown>;
      if (
        gf &&
        typeof gf.time === 'number' &&
        typeof gf.t === 'number' &&
        typeof gf.lateral === 'number' &&
        typeof gf.hopHeight === 'number' &&
        typeof gf.visualYaw === 'number'
      ) {
        bestGhostFrames.push({
          time: gf.time,
          t: gf.t,
          lateral: gf.lateral,
          hopHeight: gf.hopHeight,
          visualYaw: gf.visualYaw,
        });
      }
    }
  }

  return {
    coins,
    unlockedSkins: Array.from(unlockedSet),
    equippedSkin,
    unlockedCars: Array.from(unlockedCarSet),
    equippedCar,
    customPrimaryColor,
    customSecondaryColor,
    customUnderglowColor,
    equippedParts,
    customTrack: sanitizeCustomTrack(obj.customTrack),
    savedTracks,
    bestTime,
    bestLapTime,
    bestGhostFrames,
    racesCompleted,
    difficultyTier,
    weatherSelection,
    graphicsQuality,
    cameraMode,
    radioStation,
    audioVolumes,
    assists,
    achievements,
    totalDriftMeters,
    totalTakedowns,
  };
}

export function setTouchControls(active: boolean): void {
  // Racing uses dedicated on-screen Steer/Gas/Brake/Drift/Nitro/Item touch buttons inside #race-hud,
  // so keep the generic platform D-pad hidden to avoid duplicate overlays.
  try {
    window.pillowfort?.gamepad?.setControls(null);
  } catch {
    // Ignore when outside Pillowfort iframe
  }
  const el = typeof document !== 'undefined' ? document.getElementById('racing-touch-controls') : null;
  if (el) {
    el.classList.toggle('active', active);
  }
}

export async function loadPlayerSave(): Promise<PlayerSaveData> {
  try {
    const storage = window.pillowfort?.storage;
    if (storage && typeof storage.get === 'function') {
      const raw = await Promise.race([
        storage.get<PlayerSaveData>(SAVE_KEY, undefined),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 400)),
      ]);
      if (raw) return sanitizeSave(raw);
      const legacyV3 = await Promise.race([
        storage.get<PlayerSaveData>(LEGACY_SAVE_KEY_V3, undefined),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 250)),
      ]);
      if (legacyV3) {
        const migrated = sanitizeSave(legacyV3);
        migrated.assists = createDefaultAssists();
        return migrated;
      }
      const legacy = await Promise.race([
        storage.get<PlayerSaveData>(LEGACY_SAVE_KEY, undefined),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 250)),
      ]);
      if (legacy) {
        const migrated = sanitizeSave(legacy);
        migrated.assists = createDefaultAssists();
        return migrated;
      }
      return sanitizeSave(null);
    }
  } catch {
    // Fall through to localStorage
  }

  try {
    const currentStr = window.localStorage.getItem(SAVE_KEY);
    if (currentStr) {
      return sanitizeSave(JSON.parse(currentStr));
    }
    const legacyStr =
      window.localStorage.getItem(LEGACY_SAVE_KEY_V3) ||
      window.localStorage.getItem(LEGACY_SAVE_KEY) ||
      window.localStorage.getItem(LEGACY_SAVE_KEY_V1);
    if (legacyStr) {
      const migrated = sanitizeSave(JSON.parse(legacyStr));
      migrated.assists = createDefaultAssists();
      return migrated;
    }
    const legacyTime = window.localStorage.getItem(LEGACY_BEST_TIME_KEY);
    if (legacyTime) {
      const val = parseFloat(legacyTime);
      if (Number.isFinite(val) && val > 0) {
        const migrated = sanitizeSave(null);
        migrated.bestTime = val;
        return migrated;
      }
    }
  } catch {
    const mem = memoryStore.get(SAVE_KEY);
    if (mem) {
      try {
        return sanitizeSave(JSON.parse(mem));
      } catch {
        // ignore
      }
    }
  }
  return sanitizeSave(null);
}

export function savePlayerData(data: PlayerSaveData): void {
  try {
    const storage = window.pillowfort?.storage;
    if (storage && typeof storage.set === 'function') {
      void storage.set(SAVE_KEY, data);
      return;
    }
  } catch {
    // Fallback below
  }

  const serialized = JSON.stringify(data);
  try {
    window.localStorage.setItem(SAVE_KEY, serialized);
  } catch {
    memoryStore.set(SAVE_KEY, serialized);
  }
}

export function registerAutoSave(getState: () => PlayerSaveData): void {
  try {
    window.pillowfort?.storage?.onAutoSave?.(() => getState(), {
      intervalMs: 15000,
      key: SAVE_KEY,
    });
  } catch {
    // Ignore outside platform
  }
}
