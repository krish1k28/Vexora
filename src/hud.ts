import {
  getCarById,
  PRIMARY_PAINT_SWATCHES,
  SECONDARY_PAINT_SWATCHES,
  SHOP_CARS,
  UNDERGLOW_SWATCHES,
} from './cars';
import { ACHIEVEMENTS } from './challenges';
import { getDifficultyTier } from './difficulty';
import { computePartStats, getPartsBySlot } from './garageParts';
import { PLAYER_SKINS } from './skins';
import { PRESET_TRACK_SHAPES } from './track';
import {
  AssistSettings,
  AudioVolumes,
  CameraMode,
  CustomTrackConfig,
  CustomTrackPieceType,
  CustomTrackShape,
  GameMode,
  GameSnapshot,
  GaragePartSlot,
  GraphicsQuality,
  ItemType,
  MorphState,
  PhotoFilter,
  RadioStation,
  SavedCustomTrack,
  TrackSegmentPreset,
  TrackSurfaceType,
  TrackWidthPreset,
  WeatherPhase,
} from './types';

const ITEM_LABELS: Record<ItemType, { name: string; icon: string; color: string; hint: string }> = {
  none: { name: 'EMPTY', icon: '◇', color: '#64748b', hint: '[E] GADGET' },
  homing_brick: { name: 'HOMING DRONE', icon: '🎯', color: '#ff385c', hint: '[E] LOCK-ON' },
  turbo_boost: { name: 'TURBO BOOST', icon: '⚡', color: '#ffe600', hint: '[E] SURGE' },
  triple_bricks: { name: 'ORBIT SHIELD', icon: '🛡', color: '#ff8c00', hint: '[E] FIRE / BLOCK' },
  slime_trap: { name: 'FOAM TRAP', icon: '🟢', color: '#84cc16', hint: '[E] DROP' },
  emp_zap: { name: 'EMP ZAP', icon: '⚡', color: '#38bdf8', hint: '[E] ZAP AHEAD' },
  hyper_star: { name: 'SOLAR OVERDRIVE', icon: '★', color: '#facc15', hint: '[E] INVINCIBLE' },
  grappling_hook: { name: 'GRAPPLE LINE', icon: '🪝', color: '#00f0ff', hint: '[E] SLING AHEAD' },
  emp_pulse: { name: 'EMP PULSE', icon: '◎', color: '#38bdf8', hint: '[E] SHOCKWAVE' },
  oil_slick: { name: 'OIL SLICK', icon: '🛢', color: '#c084fc', hint: '[E] DROP SLICK' },
};

const ROULETTE_CYCLE: ItemType[] = [
  'homing_brick',
  'grappling_hook',
  'emp_pulse',
  'oil_slick',
  'turbo_boost',
  'triple_bricks',
  'hyper_star',
];

const WEATHER_LABELS: Record<WeatherPhase, string> = {
  afternoon: '☀ COASTAL SUN',
  sunset: '🌇 CORAL DUSK',
  neon_night: '🌃 NEON NIGHT',
  thunderstorm: '⛈ TROPICAL STORM',
};

const MORPH_BADGES: Record<Exclude<MorphState, 'standard'>, { label: string; color: string }> = {
  glider: { label: '✈ AERO GLIDER', color: '#38bdf8' },
  hovercraft: { label: '🚤 HYDRO SKIM', color: '#06b6d4' },
  monster: { label: '🛞 OFFROAD BEAST', color: '#ff7b00' },
};

const RADIO_SHORT: Record<RadioStation, string> = {
  sunset_synthwave: '📻 SYNTH',
  neon_drift: '📻 DRIFT',
  coastal_bassline: '📻 BASS',
  midnight_rush: '📻 RUSH',
  off: '📻 OFF',
};

const CAM_SHORT: Record<CameraMode, string> = {
  chase: '📷 CHASE',
  bumper: '📷 HOOD',
  cinematic: '📷 CINE',
};

const PHOTO_FILTER_CSS: Record<PhotoFilter, string> = {
  none: 'none',
  neon: 'saturate(1.85) contrast(1.2) hue-rotate(-14deg)',
  sunset: 'sepia(0.32) saturate(1.65) hue-rotate(-18deg) contrast(1.12)',
  retro: 'sepia(0.45) contrast(1.15) brightness(0.96) saturate(1.2)',
  noir: 'grayscale(1) contrast(1.38) brightness(0.95)',
};

function ordinal(pos: number): string {
  if (pos === 1) return '1ST';
  if (pos === 2) return '2ND';
  if (pos === 3) return '3RD';
  return `${pos}TH`;
}

export function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${mins}:${whole.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
}

export interface BuilderUiMeta {
  snapToGrid: boolean;
  lateralLane: -1 | 0 | 1;
  canUndo: boolean;
  canRedo: boolean;
  trackLengthMeters: number;
}

export interface TrackBuilderCallbacks {
  onSelectShape: (shape: CustomTrackShape) => void;
  onSelectPiece: (piece: CustomTrackPieceType) => void;
  onAddSegment: (seg: TrackSegmentPreset) => void;
  onAddNodeXZ: (x: number, z: number) => void;
  onAdjustLastNodeY: (dy: number) => void;
  onFlattenLastNodeY: () => void;
  onRemoveLastNode: () => void;
  onResetBlank: () => void;
  onAutoCloseLoop: () => void;
  onSmoothCurve: () => void;
  onReverseTrack: () => void;
  onMirrorTrack: () => void;
  onScaleTrack: (factor: number) => void;
  onRandomizeTrack: () => void;
  onAutoDecorate: () => void;
  onSetLaps: (laps: number) => void;
  onPublishTrack: (name: string, desc: string, tag: 'Stunts' | 'Drift' | 'Speed' | 'Night' | 'Off-Road' | 'Technical') => void;
  onToggleSnap: () => void;
  onSetLateralLane: (lane: -1 | 0 | 1) => void;
  onSetWidth: (w: TrackWidthPreset) => void;
  onSetSurface: (s: TrackSurfaceType) => void;
  onSetBankBias: (b: number) => void;
  onSetTheme: (t: WeatherPhase) => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => boolean;
  onSaveTrack: (name: string) => void;
  onLoadTrack: (id: string) => void;
  onDeleteTrack: (id: string) => void;
  onQuickAdd: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onTestDrive: () => void;
  onClose: () => void;
}

export interface SettingsCallbacks {
  onSetQuality: (q: GraphicsQuality) => void;
  onCycleCamera: () => void;
  onCycleRadio: () => void;
  onTogglePause: () => void;
  onTogglePhotoMode: () => void;
  onSetPhotoFilter: (f: PhotoFilter) => void;
  onSetPhotoParams: (zoom: number, tilt: number) => void;
  onPhotoSnap: () => void;
  onSetAudioVolumes: (vols: Partial<AudioVolumes>) => void;
  onSetAssists: (assists: Partial<AssistSettings>) => void;
  onTriggerHorn: () => void;
  onReturnToBuilder: () => void;
  onRestart: () => void;
}

export class HudController {
  private gameCanvas: HTMLCanvasElement;
  private titleOverlay: HTMLElement;
  private garageOverlay: HTMLElement;
  private builderOverlay: HTMLElement;
  private raceHud: HTMLElement;
  private pauseOverlay: HTMLElement;
  private photoOverlay: HTMLElement;
  private photoShutterEl: HTMLElement;
  private resultsOverlay: HTMLElement;
  private empFlashEl: HTMLElement;
  private takedownVignetteEl: HTMLElement;
  private overdriveVignetteEl: HTMLElement;

  // Title difficulty, wallet & achievements
  private titleCoinsEl: HTMLElement;
  private titleBadgesEl: HTMLElement | null;
  private diffLabelEl: HTMLElement;
  private diffMultEl: HTMLElement;
  private diffBarFillEl: HTMLElement;

  // Garage elements
  private garageCoinsEl: HTMLElement;
  private garageCarsGridEl: HTMLElement;
  private garageGridEl: HTMLElement;
  private garagePaintWrapEl: HTMLElement;
  private garagePartsGridEl: HTMLElement;
  private garageStatsEl: HTMLElement;
  private garageTabCarsBtn: HTMLButtonElement;
  private garageTabSkinsBtn: HTMLButtonElement;
  private garageTabPartsBtn: HTMLButtonElement;
  private garageBackBtn: HTMLButtonElement;
  private garageTab: 'cars' | 'skins' | 'parts' = 'cars';

  // Builder elements
  private builderCountEl: HTMLElement;
  private builderNodeCountEl: HTMLElement;
  private builderLengthEl: HTMLElement | null;
  private builderSplineCanvas: HTMLCanvasElement;
  private builderSplineCtx: CanvasRenderingContext2D | null;
  private builderTrackNameInput: HTMLInputElement;
  private builderJsonInput: HTMLTextAreaElement | null;
  private builderJsonStatusEl: HTMLElement | null;
  private builderSavedListEl: HTMLElement;
  private builderBackBtn: HTMLButtonElement;
  private builderQuickAddBtn: HTMLButtonElement;
  private builderUndoBtn: HTMLButtonElement;
  private builderRedoBtn: HTMLButtonElement | null;
  private builderSnapBtn: HTMLButtonElement | null;
  private builderClearBtn: HTMLButtonElement;
  private builderTestBtn: HTMLButtonElement;
  private builderTab: 'layout' | 'props' | 'style' = 'layout';
  private clearConfirmArmed = false;

  // Live HUD elements
  private posEl: HTMLElement;
  private totalEl: HTMLElement;
  private lapEl: HTMLElement;
  private timerEl: HTMLElement;
  private weatherEl: HTMLElement;
  private hudCoinsEl: HTMLElement;
  private fpsPillEl: HTMLElement | null;
  private heatPlateEl: HTMLElement;
  private elimPlateEl: HTMLElement;
  private ghostPlateEl: HTMLElement;
  private catMousePlateEl: HTMLElement;
  private interceptorPlateEl: HTMLElement;
  private rearWarningEl: HTMLElement | null;
  private raceFeedEl: HTMLElement | null;
  private challengesHudEl: HTMLElement;
  private speedEl: HTMLElement;
  private gearEl: HTMLElement | null;
  private tachArcEl: SVGPathElement | null;
  private driftBarFill: HTMLElement;
  private driftLabel: HTMLElement;
  private nitroBarFill: HTMLElement;
  private nitroLabel: HTMLElement;
  private comboBadgeEl: HTMLElement;
  private itemIconEl: HTMLElement;
  private itemNameEl: HTMLElement;
  private itemHintEl: HTMLElement;
  private itemSlotEl: HTMLElement;
  private statusBadgeEl: HTMLElement;
  private morphBadgeEl: HTMLElement;
  private bannerEl: HTMLElement;
  private countdownEl: HTMLElement;
  private countdownTipEl: HTMLElement;
  private muteBtn: HTMLButtonElement;
  private hornBtn: HTMLButtonElement | null;
  private camBtn: HTMLButtonElement;
  private radioBtn: HTMLButtonElement;
  private photoBtn: HTMLButtonElement;
  private pauseBtn: HTMLButtonElement;
  private pauseResumeBtn: HTMLButtonElement;
  private pauseRestartBtn: HTMLButtonElement;
  private pauseBuilderBtn: HTMLButtonElement | null;
  private pauseCamBtn: HTMLButtonElement;
  private pauseRadioBtn: HTMLButtonElement;
  private pausePhotoBtn: HTMLButtonElement;
  private qualityStatusEl: HTMLElement;

  // Settings sliders & assist toggles
  private volMasterInput: HTMLInputElement | null;
  private volMusicInput: HTMLInputElement | null;
  private volSfxInput: HTMLInputElement | null;
  private sensInput: HTMLInputElement | null;
  private sensValEl: HTMLElement | null;
  private assistAutoGasBtn: HTMLButtonElement | null;
  private assistDriftBtn: HTMLButtonElement | null;
  private assistFpsBtn: HTMLButtonElement | null;

  // Photo Mode elements
  private photoZoomInput: HTMLInputElement;
  private photoTiltInput: HTMLInputElement;
  private photoSnapBtn: HTMLButtonElement;
  private photoExitBtn: HTMLButtonElement;

  // Results elements
  private resultsList: HTMLElement;
  private resultsHeadline: HTMLElement;
  private resultsSub: HTMLElement;
  private resultsRewards: HTMLElement;
  private resultsTelemetry: HTMLElement;
  private resultsAwardsEl: HTMLElement | null;
  private resultsSplitsEl: HTMLElement | null;
  private resultsBuilderBtn: HTMLButtonElement | null;

  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D | null;

  private bannerTimer = 0;
  private empFlashTimer = 0;
  private rouletteAnimTime = 0;
  private lastScreen = '';
  private hudThrottleAccum = 0;
  private minimapThrottleAccum = 0;

  private cache = new Map<string, string>();
  private mapBounds = { minX: -100, maxX: 300, minZ: -250, maxZ: 250 };
  private mapPoints: Array<{ x: number; z: number }> = [];

  private onPreviewSkin: (skinId: string) => void = () => {};
  private onActionSkin: (skinId: string) => void = () => {};
  private onPreviewCar: (carId: string) => void = () => {};
  private onActionCar: (carId: string) => void = () => {};
  private onSetCustomPaint: (kind: 'primary' | 'secondary' | 'underglow', hex: number) => void = () => {};
  private onEquipPart: (slot: GaragePartSlot, partId: string) => void = () => {};
  private onCloseGarage: () => void = () => {};
  private onRevGarageCar: () => void = () => {};
  private onTestDriveGarageCar: () => void = () => {};
  private builderCbs: TrackBuilderCallbacks | null = null;
  private settingsCbs: SettingsCallbacks | null = null;

  constructor() {
    this.gameCanvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.titleOverlay = document.getElementById('title-overlay')!;
    this.garageOverlay = document.getElementById('garage-overlay')!;
    this.builderOverlay = document.getElementById('builder-overlay')!;
    this.raceHud = document.getElementById('race-hud')!;
    this.pauseOverlay = document.getElementById('pause-overlay')!;
    this.photoOverlay = document.getElementById('photo-overlay')!;
    this.photoShutterEl = document.getElementById('photo-shutter')!;
    this.resultsOverlay = document.getElementById('results-overlay')!;
    this.empFlashEl = document.getElementById('emp-flash')!;
    this.takedownVignetteEl = document.getElementById('takedown-vignette')!;
    this.overdriveVignetteEl = document.getElementById('overdrive-vignette')!;

    this.titleCoinsEl = document.getElementById('title-coins')!;
    this.titleBadgesEl = document.getElementById('title-badges');
    this.diffLabelEl = document.getElementById('diff-label')!;
    this.diffMultEl = document.getElementById('diff-mult')!;
    this.diffBarFillEl = document.getElementById('diff-bar-fill')!;

    this.garageCoinsEl = document.getElementById('garage-coins')!;
    this.garageCarsGridEl = document.getElementById('garage-cars-grid')!;
    this.garageGridEl = document.getElementById('garage-grid')!;
    this.garagePaintWrapEl = document.getElementById('garage-paint-wrap')!;
    this.garagePartsGridEl = document.getElementById('garage-parts-grid')!;
    this.garageStatsEl = document.getElementById('garage-stats')!;
    this.garageTabCarsBtn = document.getElementById('garage-tab-cars') as HTMLButtonElement;
    this.garageTabSkinsBtn = document.getElementById('garage-tab-skins') as HTMLButtonElement;
    this.garageTabPartsBtn = document.getElementById('garage-tab-parts') as HTMLButtonElement;
    this.garageBackBtn = document.getElementById('garage-back-btn') as HTMLButtonElement;

    this.builderCountEl = document.getElementById('builder-piece-count')!;
    this.builderNodeCountEl = document.getElementById('builder-node-count')!;
    this.builderLengthEl = document.getElementById('builder-length-readout');
    this.builderSplineCanvas = document.getElementById('builder-spline-canvas') as HTMLCanvasElement;
    this.builderSplineCtx = this.builderSplineCanvas.getContext('2d');
    this.builderTrackNameInput = document.getElementById('builder-track-name') as HTMLInputElement;
    this.builderJsonInput = document.getElementById('builder-json-io') as HTMLTextAreaElement | null;
    this.builderJsonStatusEl = document.getElementById('builder-json-status');
    this.builderSavedListEl = document.getElementById('builder-saved-list')!;
    this.builderBackBtn = document.getElementById('builder-back-btn') as HTMLButtonElement;
    this.builderQuickAddBtn = document.getElementById('builder-quick-add') as HTMLButtonElement;
    this.builderUndoBtn = document.getElementById('builder-undo') as HTMLButtonElement;
    this.builderRedoBtn = document.getElementById('builder-redo') as HTMLButtonElement | null;
    this.builderSnapBtn = document.getElementById('builder-snap-btn') as HTMLButtonElement | null;
    this.builderClearBtn = document.getElementById('builder-clear') as HTMLButtonElement;
    this.builderTestBtn = document.getElementById('builder-test-btn') as HTMLButtonElement;

    this.posEl = document.getElementById('hud-pos')!;
    this.totalEl = document.getElementById('hud-total')!;
    this.lapEl = document.getElementById('hud-lap')!;
    this.timerEl = document.getElementById('hud-timer')!;
    this.weatherEl = document.getElementById('hud-weather')!;
    this.hudCoinsEl = document.getElementById('hud-coins')!;
    this.fpsPillEl = document.getElementById('fps-pill');
    this.heatPlateEl = document.getElementById('heat-plate')!;
    this.elimPlateEl = document.getElementById('elim-plate')!;
    this.ghostPlateEl = document.getElementById('ghost-plate')!;
    this.catMousePlateEl = document.getElementById('cat-mouse-plate')!;
    this.interceptorPlateEl = document.getElementById('interceptor-plate')!;
    this.rearWarningEl = document.getElementById('hud-rear-warning');
    this.raceFeedEl = document.getElementById('hud-race-feed');
    this.challengesHudEl = document.getElementById('hud-challenges')!;
    this.speedEl = document.getElementById('hud-speed')!;
    this.gearEl = document.getElementById('hud-gear');
    this.tachArcEl = document.getElementById('tach-arc') as SVGPathElement | null;
    this.driftBarFill = document.getElementById('drift-bar-fill')!;
    this.driftLabel = document.getElementById('drift-label')!;
    this.nitroBarFill = document.getElementById('nitro-bar-fill')!;
    this.nitroLabel = document.getElementById('nitro-label')!;
    this.comboBadgeEl = document.getElementById('combo-badge')!;
    this.itemIconEl = document.getElementById('item-icon')!;
    this.itemNameEl = document.getElementById('item-name')!;
    this.itemHintEl = document.getElementById('item-hint')!;
    this.itemSlotEl = document.getElementById('item-slot')!;
    this.statusBadgeEl = document.getElementById('status-badge')!;
    this.morphBadgeEl = document.getElementById('morph-badge')!;
    this.bannerEl = document.getElementById('callout-banner')!;
    this.countdownEl = document.getElementById('countdown-display')!;
    this.countdownTipEl = document.getElementById('countdown-tip')!;
    this.muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;
    this.hornBtn = document.getElementById('horn-btn') as HTMLButtonElement | null;
    this.camBtn = document.getElementById('cam-btn') as HTMLButtonElement;
    this.radioBtn = document.getElementById('radio-btn') as HTMLButtonElement;
    this.photoBtn = document.getElementById('photo-btn') as HTMLButtonElement;
    this.pauseBtn = document.getElementById('pause-btn') as HTMLButtonElement;
    this.pauseResumeBtn = document.getElementById('pause-resume-btn') as HTMLButtonElement;
    this.pauseRestartBtn = document.getElementById('pause-restart-btn') as HTMLButtonElement;
    this.pauseBuilderBtn = document.getElementById('pause-builder-btn') as HTMLButtonElement | null;
    this.pauseCamBtn = document.getElementById('pause-cam-btn') as HTMLButtonElement;
    this.pauseRadioBtn = document.getElementById('pause-radio-btn') as HTMLButtonElement;
    this.pausePhotoBtn = document.getElementById('pause-photo-btn') as HTMLButtonElement;
    this.qualityStatusEl = document.getElementById('quality-status')!;

    this.volMasterInput = document.getElementById('vol-master') as HTMLInputElement | null;
    this.volMusicInput = document.getElementById('vol-music') as HTMLInputElement | null;
    this.volSfxInput = document.getElementById('vol-sfx') as HTMLInputElement | null;
    this.sensInput = document.getElementById('steer-sens') as HTMLInputElement | null;
    this.sensValEl = document.getElementById('steer-sens-val');
    this.assistAutoGasBtn = document.getElementById('assist-autogas-btn') as HTMLButtonElement | null;
    this.assistDriftBtn = document.getElementById('assist-drift-btn') as HTMLButtonElement | null;
    this.assistFpsBtn = document.getElementById('assist-fps-btn') as HTMLButtonElement | null;

    this.photoZoomInput = document.getElementById('photo-zoom') as HTMLInputElement;
    this.photoTiltInput = document.getElementById('photo-tilt') as HTMLInputElement;
    this.photoSnapBtn = document.getElementById('photo-snap-btn') as HTMLButtonElement;
    this.photoExitBtn = document.getElementById('photo-exit-btn') as HTMLButtonElement;

    this.resultsList = document.getElementById('results-list')!;
    this.resultsHeadline = document.getElementById('results-headline')!;
    this.resultsSub = document.getElementById('results-sub')!;
    this.resultsRewards = document.getElementById('results-rewards')!;
    this.resultsTelemetry = document.getElementById('results-telemetry')!;
    this.resultsAwardsEl = document.getElementById('results-awards');
    this.resultsSplitsEl = document.getElementById('results-splits');
    this.resultsBuilderBtn = document.getElementById('results-builder-btn') as HTMLButtonElement | null;

    this.minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    // Garage tabs
    this.garageBackBtn.addEventListener('click', () => this.onCloseGarage());
    this.garageTabCarsBtn.addEventListener('click', () => {
      this.garageTab = 'cars';
      this.syncGarageTabVisibility();
    });
    this.garageTabSkinsBtn.addEventListener('click', () => {
      this.garageTab = 'skins';
      this.syncGarageTabVisibility();
    });
    this.garageTabPartsBtn.addEventListener('click', () => {
      this.garageTab = 'parts';
      this.syncGarageTabVisibility();
    });

    // Builder tabs
    document.querySelectorAll<HTMLButtonElement>('[data-builder-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.builderTab = btn.dataset.builderTab as 'layout' | 'props' | 'style';
        this.syncBuilderTabVisibility();
      });
    });

    this.builderBackBtn.addEventListener('click', () => this.builderCbs?.onClose());
    this.builderQuickAddBtn.addEventListener('click', () => this.builderCbs?.onQuickAdd());
    this.builderUndoBtn.addEventListener('click', () => this.builderCbs?.onUndo());
    this.builderRedoBtn?.addEventListener('click', () => this.builderCbs?.onRedo());
    this.builderSnapBtn?.addEventListener('click', () => this.builderCbs?.onToggleSnap());
    this.builderClearBtn.addEventListener('click', () => {
      if (!this.clearConfirmArmed) {
        this.clearConfirmArmed = true;
        this.builderClearBtn.textContent = '⚠ CONFIRM?';
        setTimeout(() => {
          this.clearConfirmArmed = false;
          this.builderClearBtn.textContent = '✕ CLEAR';
        }, 2500);
        return;
      }
      this.clearConfirmArmed = false;
      this.builderClearBtn.textContent = '✕ CLEAR';
      this.builderCbs?.onClear();
    });
    this.builderTestBtn.addEventListener('click', () => this.builderCbs?.onTestDrive());

    document.querySelectorAll<HTMLButtonElement>('[data-builder-seg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const seg = btn.dataset.builderSeg as TrackSegmentPreset;
        this.builderCbs?.onAddSegment(seg);
      });
    });

    document.getElementById('builder-elev-up')?.addEventListener('click', () => this.builderCbs?.onAdjustLastNodeY(8));
    document.getElementById('builder-elev-flat')?.addEventListener('click', () => this.builderCbs?.onFlattenLastNodeY());
    document.getElementById('builder-elev-down')?.addEventListener('click', () => this.builderCbs?.onAdjustLastNodeY(-8));
    document.getElementById('builder-node-del')?.addEventListener('click', () => this.builderCbs?.onRemoveLastNode());
    document.getElementById('builder-blank-btn')?.addEventListener('click', () => this.builderCbs?.onResetBlank());
    document.getElementById('builder-autoclose-btn')?.addEventListener('click', () => this.builderCbs?.onAutoCloseLoop());
    document.getElementById('builder-smooth-btn')?.addEventListener('click', () => this.builderCbs?.onSmoothCurve());
    document.getElementById('builder-reverse-btn')?.addEventListener('click', () => this.builderCbs?.onReverseTrack());

    document.querySelectorAll<HTMLButtonElement>('[data-builder-lane]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lane = parseInt(btn.dataset.builderLane || '0', 10) as -1 | 0 | 1;
        this.builderCbs?.onSetLateralLane(lane);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-builder-width]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.builderCbs?.onSetWidth(btn.dataset.builderWidth as TrackWidthPreset);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-builder-surface]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.builderCbs?.onSetSurface(btn.dataset.builderSurface as TrackSurfaceType);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-builder-bank]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.builderCbs?.onSetBankBias(parseFloat(btn.dataset.builderBank || '0'));
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-builder-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.builderCbs?.onSetTheme(btn.dataset.builderTheme as WeatherPhase);
      });
    });

    document.getElementById('builder-save-btn')?.addEventListener('click', () => {
      this.builderCbs?.onSaveTrack(this.builderTrackNameInput.value);
    });

    document.getElementById('builder-export-btn')?.addEventListener('click', () => {
      if (!this.builderJsonInput || !this.builderCbs) return;
      const code = this.builderCbs.onExportJson();
      this.builderJsonInput.value = code;
      this.builderJsonInput.select();
      try {
        void navigator.clipboard?.writeText(code);
      } catch {
        // ignore clipboard denial in sandbox
      }
      if (this.builderJsonStatusEl) this.builderJsonStatusEl.textContent = '✓ TRACK CODE EXPORTED!';
    });

    document.getElementById('builder-import-btn')?.addEventListener('click', () => {
      if (!this.builderJsonInput || !this.builderCbs) return;
      const ok = this.builderCbs.onImportJson(this.builderJsonInput.value.trim());
      if (this.builderJsonStatusEl) {
        this.builderJsonStatusEl.textContent = ok ? '✓ TRACK IMPORTED!' : '✕ INVALID JSON CODE';
      }
    });

    this.builderSplineCanvas.addEventListener('click', (e) => {
      const rect = this.builderSplineCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const worldX = -220 + nx * 520;
      const worldZ = -260 + ny * 520;
      this.builderCbs?.onAddNodeXZ(worldX, worldZ);
    });

    // HUD & Settings buttons
    this.hornBtn?.addEventListener('click', () => this.settingsCbs?.onTriggerHorn());
    this.camBtn.addEventListener('click', () => this.settingsCbs?.onCycleCamera());
    this.radioBtn.addEventListener('click', () => this.settingsCbs?.onCycleRadio());
    this.photoBtn.addEventListener('click', () => this.settingsCbs?.onTogglePhotoMode());
    this.pauseBtn.addEventListener('click', () => this.settingsCbs?.onTogglePause());
    this.pauseResumeBtn.addEventListener('click', () => this.settingsCbs?.onTogglePause());
    this.pauseRestartBtn.addEventListener('click', () => this.settingsCbs?.onRestart());
    this.pauseBuilderBtn?.addEventListener('click', () => this.settingsCbs?.onReturnToBuilder());
    this.resultsBuilderBtn?.addEventListener('click', () => this.settingsCbs?.onReturnToBuilder());
    this.pauseCamBtn.addEventListener('click', () => this.settingsCbs?.onCycleCamera());
    this.pauseRadioBtn.addEventListener('click', () => this.settingsCbs?.onCycleRadio());
    this.pausePhotoBtn.addEventListener('click', () => this.settingsCbs?.onTogglePhotoMode());

    this.volMasterInput?.addEventListener('input', () => {
      this.settingsCbs?.onSetAudioVolumes({ master: parseFloat(this.volMasterInput!.value) });
    });
    this.volMusicInput?.addEventListener('input', () => {
      this.settingsCbs?.onSetAudioVolumes({ music: parseFloat(this.volMusicInput!.value) });
    });
    this.volSfxInput?.addEventListener('input', () => {
      this.settingsCbs?.onSetAudioVolumes({ sfx: parseFloat(this.volSfxInput!.value) });
    });
    this.sensInput?.addEventListener('input', () => {
      const val = parseFloat(this.sensInput!.value);
      if (this.sensValEl) this.sensValEl.textContent = `${val.toFixed(1)}x`;
      this.settingsCbs?.onSetAssists({ steeringSensitivity: val });
    });
    this.assistAutoGasBtn?.addEventListener('click', () => {
      const next = !this.assistAutoGasBtn!.classList.contains('active');
      this.settingsCbs?.onSetAssists({ autoAccelerate: next });
    });
    this.assistDriftBtn?.addEventListener('click', () => {
      const next = !this.assistDriftBtn!.classList.contains('active');
      this.settingsCbs?.onSetAssists({ driftAssist: next });
    });
    this.assistFpsBtn?.addEventListener('click', () => {
      const next = !this.assistFpsBtn!.classList.contains('active');
      this.settingsCbs?.onSetAssists({ showFps: next });
    });
    document.getElementById('assist-mirror-btn')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const next = !btn.classList.contains('active');
      this.settingsCbs?.onSetAssists({ rearviewMirror: next });
    });
    document.getElementById('assist-simple-btn')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const next = !btn.classList.contains('active');
      this.settingsCbs?.onSetAssists({ simpleMode: next, autoAccelerate: next, driftAssist: next });
    });

    // Extended Track Builder Pro tools
    document.getElementById('builder-mirror-btn')?.addEventListener('click', () => this.builderCbs?.onMirrorTrack());
    document.getElementById('builder-scale-up-btn')?.addEventListener('click', () => this.builderCbs?.onScaleTrack(1.14));
    document.getElementById('builder-scale-dn-btn')?.addEventListener('click', () => this.builderCbs?.onScaleTrack(0.88));
    document.getElementById('builder-random-btn')?.addEventListener('click', () => this.builderCbs?.onRandomizeTrack());
    document.getElementById('builder-decorate-btn')?.addEventListener('click', () => this.builderCbs?.onAutoDecorate());
    document.querySelectorAll<HTMLButtonElement>('[data-builder-laps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const laps = parseInt(btn.dataset.builderLaps || '3', 10);
        this.builderCbs?.onSetLaps(laps);
      });
    });

    const handlePublish = () => {
      const name = this.builderTrackNameInput?.value || 'My Custom Track';
      const desc = (document.getElementById('builder-publish-desc') as HTMLInputElement | null)?.value || 'Built in Track Builder Pro!';
      const tag = ((document.getElementById('builder-publish-tag') as HTMLSelectElement | null)?.value || 'Stunts') as
        | 'Stunts'
        | 'Drift'
        | 'Speed'
        | 'Night'
        | 'Off-Road'
        | 'Technical';
      this.builderCbs?.onPublishTrack(name, desc, tag);
      const status = document.getElementById('builder-publish-status');
      if (status) {
        status.textContent = `✓ PUBLISHED "${name.toUpperCase()}" TO TRACK WORLD!`;
        setTimeout(() => {
          if (status) status.textContent = '';
        }, 3500);
      }
    };
    document.getElementById('builder-publish-btn')?.addEventListener('click', handlePublish);
    document.getElementById('builder-publish-top-btn')?.addEventListener('click', handlePublish);

    this.photoZoomInput.addEventListener('input', () => {
      this.settingsCbs?.onSetPhotoParams(parseFloat(this.photoZoomInput.value), parseFloat(this.photoTiltInput.value));
    });
    this.photoTiltInput.addEventListener('input', () => {
      this.settingsCbs?.onSetPhotoParams(parseFloat(this.photoZoomInput.value), parseFloat(this.photoTiltInput.value));
    });
    this.photoExitBtn.addEventListener('click', () => this.settingsCbs?.onTogglePhotoMode());
    this.photoSnapBtn.addEventListener('click', () => {
      this.settingsCbs?.onPhotoSnap();
      this.photoShutterEl.classList.add('active');
      setTimeout(() => this.photoShutterEl.classList.remove('active'), 180);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-photo-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.photoFilter as PhotoFilter;
        this.settingsCbs?.onSetPhotoFilter(f);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.quality as GraphicsQuality;
        this.settingsCbs?.onSetQuality(q);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-builder-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shape = btn.dataset.builderShape as CustomTrackShape;
        this.builderCbs?.onSelectShape(shape);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-builder-piece]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const piece = btn.dataset.builderPiece as CustomTrackPieceType;
        document.querySelectorAll('[data-builder-piece]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.builderCbs?.onSelectPiece(piece);
      });
    });

    this.syncGarageTabVisibility();
    this.syncBuilderTabVisibility();
  }

  private setText(key: string, el: HTMLElement, val: string): void {
    if (this.cache.get(key) === val) return;
    this.cache.set(key, val);
    el.textContent = val;
  }

  private setStyle(
    key: string,
    el: HTMLElement,
    prop: 'width' | 'background' | 'color' | 'borderColor' | 'transform',
    val: string
  ): void {
    if (this.cache.get(key) === val) return;
    this.cache.set(key, val);
    el.style[prop] = val;
  }

  private syncGarageTabVisibility(): void {
    this.garageTabCarsBtn.classList.toggle('active', this.garageTab === 'cars');
    this.garageTabSkinsBtn.classList.toggle('active', this.garageTab === 'skins');
    this.garageTabPartsBtn.classList.toggle('active', this.garageTab === 'parts');
    this.garageCarsGridEl.classList.toggle('hidden', this.garageTab !== 'cars');
    this.garagePaintWrapEl.classList.toggle('hidden', this.garageTab !== 'skins');
    this.garagePartsGridEl.classList.toggle('hidden', this.garageTab !== 'parts');
  }

  private syncBuilderTabVisibility(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-builder-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.builderTab === this.builderTab);
    });
    document.getElementById('builder-pane-layout')?.classList.toggle('hidden', this.builderTab !== 'layout');
    document.getElementById('builder-pane-props')?.classList.toggle('hidden', this.builderTab !== 'props');
    document.getElementById('builder-pane-style')?.classList.toggle('hidden', this.builderTab !== 'style');
  }

  public bindGarageActions(
    onPreviewSkin: (skinId: string) => void,
    onActionSkin: (skinId: string) => void,
    onPreviewCar: (carId: string) => void,
    onActionCar: (carId: string) => void,
    onSetCustomPaint: (kind: 'primary' | 'secondary' | 'underglow', hex: number) => void,
    onEquipPart: (slot: GaragePartSlot, partId: string) => void,
    onClose: () => void,
    onRevCar?: () => void,
    onTestDrive?: () => void
  ): void {
    this.onPreviewSkin = onPreviewSkin;
    this.onActionSkin = onActionSkin;
    this.onPreviewCar = onPreviewCar;
    this.onActionCar = onActionCar;
    this.onSetCustomPaint = onSetCustomPaint;
    this.onEquipPart = onEquipPart;
    this.onCloseGarage = onClose;
    if (onRevCar) this.onRevGarageCar = onRevCar;
    if (onTestDrive) this.onTestDriveGarageCar = onTestDrive;
  }

  public bindTrackBuilderActions(cbs: TrackBuilderCallbacks): void {
    this.builderCbs = cbs;
  }

  public bindSettingsActions(cbs: SettingsCallbacks): void {
    this.settingsCbs = cbs;
  }

  public setPauseVisible(visible: boolean, state: GameSnapshot): void {
    this.pauseOverlay.classList.toggle('hidden', !visible);
    if (visible) this.refreshSettings(state);
  }

  public setPhotoModeVisible(visible: boolean, filter: PhotoFilter, zoom: number, tilt: number): void {
    this.photoOverlay.classList.toggle('hidden', !visible);
    this.raceHud.classList.toggle('hidden', visible || this.lastScreen !== 'playing');
    if (visible) {
      this.photoZoomInput.value = String(zoom);
      this.photoTiltInput.value = String(tilt);
      this.applyPhotoFilter(filter);
    } else {
      this.gameCanvas.style.filter = 'none';
    }
  }

  public applyPhotoFilter(filter: PhotoFilter): void {
    this.gameCanvas.style.filter = PHOTO_FILTER_CSS[filter] || 'none';
    document.querySelectorAll<HTMLButtonElement>('[data-photo-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.photoFilter === filter);
    });
  }

  public refreshTitleMeta(state: GameSnapshot): void {
    const tier = getDifficultyTier(state.difficultyTier);
    this.diffLabelEl.textContent = tier.name;
    this.diffLabelEl.style.color = tier.color;
    this.diffMultEl.textContent = `${tier.payoutMult.toFixed(2).replace(/\.00$/, '')}x ◈`;
    this.diffBarFillEl.style.width = `${tier.level * 10}%`;
    this.diffBarFillEl.style.background = tier.color;

    if (this.titleBadgesEl) {
      this.titleBadgesEl.textContent = `🏆 ${state.achievements.length}/${ACHIEVEMENTS.length}`;
    }

    document.querySelectorAll<HTMLButtonElement>('[data-weather-sel]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.weatherSel === state.weatherSelection);
    });
  }

  public refreshSettings(state: GameSnapshot): void {
    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === state.graphicsQuality);
    });
    const qLabels: Record<'high' | 'performance' | 'ultra_low', string> = {
      high: 'ACTIVE: HIGH DETAIL (DESKTOP)',
      performance: 'ACTIVE: BALANCED (SMOOTH FPS)',
      ultra_low: 'ACTIVE: ULTRA-PERFORMANCE (ZERO LAG)',
    };
    this.qualityStatusEl.textContent = qLabels[state.effectiveQuality];
    this.camBtn.textContent = CAM_SHORT[state.cameraMode];
    this.radioBtn.textContent = RADIO_SHORT[state.radioStation];
    this.pauseCamBtn.textContent = CAM_SHORT[state.cameraMode];
    this.pauseRadioBtn.textContent = RADIO_SHORT[state.radioStation];

    if (this.volMasterInput) this.volMasterInput.value = String(state.audioVolumes.master);
    if (this.volMusicInput) this.volMusicInput.value = String(state.audioVolumes.music);
    if (this.volSfxInput) this.volSfxInput.value = String(state.audioVolumes.sfx);
    if (this.sensInput) this.sensInput.value = String(state.assists.steeringSensitivity);
    if (this.sensValEl) this.sensValEl.textContent = `${state.assists.steeringSensitivity.toFixed(1)}x`;

    this.assistAutoGasBtn?.classList.toggle('active', state.assists.autoAccelerate);
    this.assistDriftBtn?.classList.toggle('active', state.assists.driftAssist);
    this.assistFpsBtn?.classList.toggle('active', state.assists.showFps);
    document.getElementById('assist-mirror-btn')?.classList.toggle('active', state.assists.rearviewMirror);
    document.getElementById('assist-simple-btn')?.classList.toggle('active', state.assists.simpleMode);
    this.fpsPillEl?.classList.toggle('hidden', !state.assists.showFps);
    this.pauseBuilderBtn?.classList.toggle('hidden', !state.testedFromBuilder);
  }

  public refreshModeSelector(mode: GameMode): void {
    document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
  }

  public refreshTrackBuilder(
    config: CustomTrackConfig,
    activePiece: CustomTrackPieceType,
    savedTracks: SavedCustomTrack[],
    meta?: BuilderUiMeta
  ): void {
    const nodes =
      config.waypoints && config.waypoints.length >= 4
        ? config.waypoints
        : PRESET_TRACK_SHAPES[config.shape === 'custom_spline' ? 'figure_eight' : config.shape] ||
          PRESET_TRACK_SHAPES.figure_eight;

    this.builderCountEl.textContent = `${config.pieces.length} / 60 PROPS`;
    this.builderNodeCountEl.textContent = `${nodes.length} NODES`;
    if (this.builderLengthEl && meta) {
      this.builderLengthEl.textContent = `${meta.trackLengthMeters}m LOOP`;
    }
    if (config.name && document.activeElement !== this.builderTrackNameInput) {
      this.builderTrackNameInput.value = config.name;
    }

    if (this.builderSnapBtn && meta) {
      this.builderSnapBtn.classList.toggle('active', meta.snapToGrid);
      this.builderSnapBtn.textContent = meta.snapToGrid ? '⊞ SNAP: ON' : '⊞ SNAP: FREE';
    }
    if (this.builderUndoBtn && meta) this.builderUndoBtn.disabled = !meta.canUndo;
    if (this.builderRedoBtn && meta) this.builderRedoBtn.disabled = !meta.canRedo;

    document.querySelectorAll<HTMLButtonElement>('[data-builder-shape]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.builderShape === config.shape);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-builder-piece]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.builderPiece === activePiece);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-builder-width]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.builderWidth === (config.roadWidthPreset || 'standard'));
    });
    document.querySelectorAll<HTMLButtonElement>('[data-builder-surface]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.builderSurface === (config.surfaceType || 'asphalt'));
    });
    document.querySelectorAll<HTMLButtonElement>('[data-builder-bank]').forEach((btn) => {
      const bVal = parseFloat(btn.dataset.builderBank || '0');
      btn.classList.toggle('active', Math.abs(bVal - (config.bankBias ?? 0)) < 0.1);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-builder-theme]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.builderTheme === (config.theme || 'afternoon'));
    });
    document.querySelectorAll<HTMLButtonElement>('[data-builder-laps]').forEach((btn) => {
      btn.classList.toggle('active', parseInt(btn.dataset.builderLaps || '3', 10) === (config.laps ?? 3));
    });
    if (meta) {
      document.querySelectorAll<HTMLButtonElement>('[data-builder-lane]').forEach((btn) => {
        btn.classList.toggle('active', parseInt(btn.dataset.builderLane || '0', 10) === meta.lateralLane);
      });
    }

    this.renderBuilderSplineCanvas(nodes);

    this.builderSavedListEl.innerHTML = '';
    if (savedTracks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'builder-hint';
      empty.textContent = 'No saved tracks yet. Name & save your custom circuit above!';
      this.builderSavedListEl.appendChild(empty);
    } else {
      for (const trk of savedTracks) {
        const row = document.createElement('div');
        row.className = 'saved-track-row';
        row.innerHTML = `
          <span class="saved-track-name">${trk.name}</span>
          <div class="saved-track-btns">
            <button type="button" class="builder-chip load-btn">LOAD</button>
            <button type="button" class="builder-chip del-btn">✕</button>
          </div>
        `;
        row.querySelector('.load-btn')!.addEventListener('click', () => this.builderCbs?.onLoadTrack(trk.id));
        row.querySelector('.del-btn')!.addEventListener('click', () => this.builderCbs?.onDeleteTrack(trk.id));
        this.builderSavedListEl.appendChild(row);
      }
    }
  }

  private renderBuilderSplineCanvas(nodes: Array<[number, number, number]>): void {
    const ctx = this.builderSplineCtx;
    if (!ctx) return;
    const w = this.builderSplineCanvas.width;
    const h = this.builderSplineCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const toX = (wx: number) => ((wx + 220) / 520) * w;
    const toY = (wz: number) => ((wz + 260) / 520) * h;

    ctx.beginPath();
    nodes.forEach((pt, idx) => {
      const px = toX(pt[0]);
      const py = toY(pt[2]);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    nodes.forEach((pt, idx) => {
      const px = toX(pt[0]);
      const py = toY(pt[2]);
      ctx.beginPath();
      ctx.arc(px, py, idx === nodes.length - 1 ? 5.5 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = idx === 0 ? '#39ff14' : idx === nodes.length - 1 ? '#ffe600' : '#ff2a85';
      ctx.fill();
    });
  }

  public setMinimapTrack(points: Array<{ x: number; z: number }>): void {
    this.mapPoints = points;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    this.mapBounds = { minX: minX - 24, maxX: maxX + 24, minZ: minZ - 24, maxZ: maxZ + 24 };
  }

  private lastBannerText = '';
  private lastBannerTs = 0;

  public showBanner(text: string, color = '#00f0ff', duration = 1.0): void {
    const now = performance.now();
    if (text === this.lastBannerText && now - this.lastBannerTs < 1400) return;
    if (now - this.lastBannerTs < 600 && this.bannerTimer > 0.2) return;
    this.lastBannerText = text;
    this.lastBannerTs = now;
    this.bannerEl.textContent = text;
    this.bannerEl.style.color = color;
    this.bannerEl.style.borderColor = color;
    this.bannerEl.classList.add('visible');
    this.bannerTimer = Math.min(duration, 1.1);
  }

  public triggerEmpFlash(): void {
    this.empFlashTimer = 0.35;
    this.empFlashEl.classList.add('active');
  }

  public refreshGarage(state: GameSnapshot): void {
    this.setText('titleCoins', this.titleCoinsEl, String(state.coins));
    this.setText('garageCoins', this.garageCoinsEl, String(state.coins));

    const previewCar = getCarById(state.previewCar || state.equippedCar);
    const equippedCar = getCarById(state.equippedCar);
    const partStats = computePartStats(state.equippedParts);

    const calc = (c: typeof previewCar) => ({
      spd: Math.max(20, Math.min(100, Math.round(52 + (partStats.speedMod + c.topSpeedMod) * 2.5))),
      acc: Math.max(20, Math.min(100, Math.round(50 + (partStats.accelMod + c.accelMod) * 2.4))),
      grp: Math.max(20, Math.min(100, Math.round(52 + (partStats.gripMod + c.handlingMod) * 5.2))),
      nit: Math.max(25, Math.min(100, Math.round(c.nitrousMod * 68))),
      wgt: Math.max(25, Math.min(100, Math.round(35 + (partStats.ramPower * c.weightMod - 0.8) * 48))),
    });
    const cur = calc(previewCar);
    const eq = calc(equippedCar);
    const deltaTag = (a: number, b: number) => {
      if (previewCar.id === equippedCar.id || a === b) return '';
      const diff = a - b;
      return `<span class="stat-delta ${diff > 0 ? 'pos' : 'neg'}">${diff > 0 ? '+' : ''}${diff}</span>`;
    };

    this.garageStatsEl.innerHTML = `
      <div class="garage-car-header">
        <div><b>${previewCar.name}</b> <span class="car-cls-tag">${previewCar.classLabel}</span></div>
        <div class="garage-preview-btns">
          <button id="garage-rev-btn" type="button" class="builder-chip">🔊 REV</button>
          <button id="garage-test-btn" type="button" class="builder-chip active">▶ TEST</button>
        </div>
      </div>
      <div class="stat-row"><span>TOP SPEED</span><div class="stat-track"><div class="stat-fill" style="width:${cur.spd}%;background:#00f0ff"></div></div><b>${cur.spd}${deltaTag(cur.spd, eq.spd)}</b></div>
      <div class="stat-row"><span>ACCEL</span><div class="stat-track"><div class="stat-fill" style="width:${cur.acc}%;background:#ffe600"></div></div><b>${cur.acc}${deltaTag(cur.acc, eq.acc)}</b></div>
      <div class="stat-row"><span>HANDLING</span><div class="stat-track"><div class="stat-fill" style="width:${cur.grp}%;background:#39ff14"></div></div><b>${cur.grp}${deltaTag(cur.grp, eq.grp)}</b></div>
      <div class="stat-row"><span>NITROUS</span><div class="stat-track"><div class="stat-fill" style="width:${cur.nit}%;background:#c084fc"></div></div><b>${cur.nit}${deltaTag(cur.nit, eq.nit)}</b></div>
      <div class="stat-row"><span>WEIGHT</span><div class="stat-track"><div class="stat-fill" style="width:${cur.wgt}%;background:#ff2a85"></div></div><b>${cur.wgt}${deltaTag(cur.wgt, eq.wgt)}</b></div>
    `;
    document.getElementById('garage-rev-btn')?.addEventListener('click', () => this.onRevGarageCar());
    document.getElementById('garage-test-btn')?.addEventListener('click', () => this.onTestDriveGarageCar());

    // 1. CAR SHOP TAB
    this.garageCarsGridEl.innerHTML = '';
    for (const car of SHOP_CARS) {
      const unlocked = state.unlockedCars.includes(car.id);
      const equipped = state.equippedCar === car.id;
      const previewing = state.previewCar === car.id;
      const canAfford = state.coins >= car.price;

      const card = document.createElement('div');
      card.className = `skin-card${equipped ? ' is-equipped' : ''}${previewing ? ' is-preview' : ''}`;
      const btnLabel = equipped ? 'EQUIPPED' : unlocked ? 'DRIVE' : `BUY ◈ ${car.price}`;
      const btnClass = equipped ? 'skin-btn equipped' : unlocked ? 'skin-btn equip' : canAfford ? 'skin-btn buy' : 'skin-btn locked';

      card.innerHTML = `
        <div class="skin-swatches">
          <span class="swatch-bar" style="background:${car.cssColor}"></span>
          <span class="swatch-bar" style="background:${car.secondaryCss}"></span>
          <span class="swatch-bar glow" style="background:${car.neonCss}"></span>
        </div>
        <div class="skin-info">
          <div class="skin-name">${car.name}</div>
          <div class="skin-tagline">${car.classLabel} • ${car.tagline}</div>
        </div>
        <button type="button" class="${btnClass}" ${!unlocked && !canAfford ? 'disabled' : ''}>${btnLabel}</button>
      `;

      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).tagName === 'BUTTON') return;
        this.onPreviewCar(car.id);
      });
      card.querySelector('button')!.addEventListener('click', () => this.onActionCar(car.id));
      this.garageCarsGridEl.appendChild(card);
    }

    // 2. PAINT & UNDERGLOW TAB
    const swatchContainer = document.getElementById('custom-paint-swatches');
    if (swatchContainer) {
      swatchContainer.innerHTML = '';
      const addRow = (
        label: string,
        kind: 'primary' | 'secondary' | 'underglow',
        swatches: typeof PRIMARY_PAINT_SWATCHES,
        activeHex: number | null
      ) => {
        const head = document.createElement('div');
        head.className = 'part-slot-heading';
        head.textContent = label;
        swatchContainer.appendChild(head);
        const row = document.createElement('div');
        row.className = 'paint-swatch-row';
        for (const sw of swatches) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `paint-dot${activeHex === sw.hex ? ' active' : ''}`;
          btn.style.background = sw.css;
          btn.title = sw.name;
          btn.addEventListener('click', () => this.onSetCustomPaint(kind, sw.hex));
          row.appendChild(btn);
        }
        swatchContainer.appendChild(row);
      };

      addRow('PRIMARY BODY PAINT', 'primary', PRIMARY_PAINT_SWATCHES, state.customPrimaryColor);
      addRow('SECONDARY ACCENT', 'secondary', SECONDARY_PAINT_SWATCHES, state.customSecondaryColor);
      addRow('NEON UNDERGLOW', 'underglow', UNDERGLOW_SWATCHES, state.customUnderglowColor);
    }

    this.garageGridEl.innerHTML = '';
    for (const skin of PLAYER_SKINS) {
      const unlocked = state.unlockedSkins.includes(skin.id);
      const equipped = state.equippedSkin === skin.id && state.customPrimaryColor === null;
      const previewing = state.previewSkin === skin.id;
      const canAfford = state.coins >= skin.price;

      const card = document.createElement('div');
      card.className = `skin-card${equipped ? ' is-equipped' : ''}${previewing ? ' is-preview' : ''}`;

      const btnLabel = equipped ? 'EQUIPPED' : unlocked ? 'APPLY' : `UNLOCK ◈ ${skin.price}`;
      const btnClass = equipped ? 'skin-btn equipped' : unlocked ? 'skin-btn equip' : canAfford ? 'skin-btn buy' : 'skin-btn locked';

      card.innerHTML = `
        <div class="skin-swatches">
          <span class="swatch-bar" style="background:${skin.cssColor}"></span>
          <span class="swatch-bar" style="background:${skin.secondaryCss}"></span>
          <span class="swatch-bar glow" style="background:${skin.neonCss}"></span>
        </div>
        <div class="skin-info">
          <div class="skin-name">${skin.name}</div>
          <div class="skin-tagline">${skin.tagline}</div>
        </div>
        <button type="button" class="${btnClass}" ${!unlocked && !canAfford ? 'disabled' : ''}>${btnLabel}</button>
      `;

      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).tagName === 'BUTTON') return;
        this.onPreviewSkin(skin.id);
      });
      card.querySelector('button')!.addEventListener('click', () => this.onActionSkin(skin.id));
      this.garageGridEl.appendChild(card);
    }

    // 3. AERO & PARTS TAB
    this.garagePartsGridEl.innerHTML = '';
    const slots: Array<{ slot: GaragePartSlot; title: string }> = [
      { slot: 'booster', title: 'EXHAUST & NITROUS' },
      { slot: 'bumper', title: 'FRONT AERO / RAM' },
      { slot: 'spoiler', title: 'REAR WING' },
    ];

    for (const s of slots) {
      const heading = document.createElement('div');
      heading.className = 'part-slot-heading';
      heading.textContent = s.title;
      this.garagePartsGridEl.appendChild(heading);

      const row = document.createElement('div');
      row.className = 'part-slot-row';
      for (const part of getPartsBySlot(s.slot)) {
        const equipped = state.equippedParts[s.slot] === part.id;
        const card = document.createElement('div');
        card.className = `part-card${equipped ? ' is-equipped' : ''}`;
        card.innerHTML = `
          <div class="part-name">${part.name}</div>
          <div class="part-stat-tag">${part.statSummary}</div>
          <button type="button" class="skin-btn ${equipped ? 'equipped' : 'equip'}">${equipped ? 'EQUIPPED' : 'EQUIP'}</button>
        `;
        card.querySelector('button')!.addEventListener('click', () => {
          this.onEquipPart(s.slot, part.id);
        });
        row.appendChild(card);
      }
      this.garagePartsGridEl.appendChild(row);
    }
  }

  public update(
    state: GameSnapshot,
    dt: number,
    racerWorldXZ: Array<{ x: number; z: number; color: string; isPlayer: boolean }>
  ): void {
    if (state.screen !== this.lastScreen) {
      this.lastScreen = state.screen;
      this.titleOverlay.classList.toggle('hidden', state.screen !== 'title');
      this.garageOverlay.classList.toggle('hidden', state.screen !== 'garage');
      this.builderOverlay.classList.toggle('hidden', state.screen !== 'track_builder');
      this.raceHud.classList.toggle(
        'hidden',
        state.photoMode ||
          state.screen === 'title' ||
          state.screen === 'garage' ||
          state.screen === 'track_builder' ||
          state.screen === 'gameover'
      );
      this.resultsOverlay.classList.toggle('hidden', state.screen !== 'gameover');

      if (state.screen === 'title' || state.screen === 'garage') {
        this.refreshGarage(state);
        this.refreshModeSelector(state.mode);
        this.refreshTitleMeta(state);
        this.refreshSettings(state);
      } else if (state.screen === 'gameover') {
        this.renderResults(state);
      } else {
        this.refreshSettings(state);
      }
    }

    if (this.empFlashTimer > 0) {
      this.empFlashTimer -= dt;
      if (this.empFlashTimer <= 0) this.empFlashEl.classList.remove('active');
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerEl.classList.remove('visible');
    }

    // simulation.ts already throttles steady-state HUD updates to ~14Hz & flushes immediately on discrete changes
    const stepDt = Math.max(0.016, dt);

    this.setText('titleCoins', this.titleCoinsEl, String(state.coins));
    this.setText('muteBtn', this.muteBtn, state.muted ? '🔇' : '🔊');
    if (this.fpsPillEl && state.assists.showFps) {
      this.setText('fps', this.fpsPillEl, `${state.fps} FPS`);
    }
    this.takedownVignetteEl.classList.toggle('active', state.takedownCamActive);
    this.overdriveVignetteEl.classList.toggle('active', state.overdriveActive);

    if (state.screen === 'countdown') {
      const n = Math.ceil(state.countdown);
      this.setText('countdown', this.countdownEl, n > 0 ? String(n) : 'GO!');
      this.countdownEl.classList.add('visible');
      this.setStyle('countdownCol', this.countdownEl, 'color', n > 0 ? '#ffe600' : '#00ffaa');
      this.countdownTipEl.classList.add('visible');
    } else {
      this.countdownEl.classList.remove('visible');
      this.countdownTipEl.classList.remove('visible');
    }

    if (state.screen === 'playing' || state.screen === 'countdown') {
      this.setText('pos', this.posEl, ordinal(state.position));
      this.setText('total', this.totalEl, `/ ${state.totalRacers}`);
      const lapStr =
        state.mode === 'drift_challenge'
          ? `DRIFT PTS: ${state.driftScore.toLocaleString()}`
          : state.mode === 'stunt_arena'
            ? `STUNT PTS: ${state.stuntScore.toLocaleString()}`
            : state.mode === 'grand_prix'
              ? `GP ${state.grandPrixRaceIndex + 1}/3 • LAP ${Math.min(state.lap, state.totalLaps)}/${state.totalLaps}`
              : state.mode === 'elimination'
                ? `LAP ${state.lap} • T${state.difficultyTier}`
                : `LAP ${Math.min(state.lap, state.totalLaps)} / ${state.totalLaps} • T${state.difficultyTier}`;
      this.setText('lap', this.lapEl, lapStr);
      const timeVal = state.modeTimeRemaining !== null ? state.modeTimeRemaining : state.raceTime;
      this.setText('timer', this.timerEl, state.modeTimeRemaining !== null ? `⏱ ${formatTime(timeVal)}` : formatTime(timeVal));
      this.setText('weather', this.weatherEl, WEATHER_LABELS[state.weather]);
      this.setText('coins', this.hudCoinsEl, String(state.raceCoins));
      this.setText('speed', this.speedEl, `${Math.round(state.speedKmh)}`);
      if (this.gearEl) this.setText('gear', this.gearEl, `G${state.gear}`);

      // Special Mode / Online / Hot-Seat Pill
      const modeBadgeEl = document.getElementById('hud-mode-badge');
      if (modeBadgeEl) {
        const badgeText = state.hotSeatLabel
          ? `🎮 ${state.hotSeatLabel}`
          : state.onlineRoomCode
            ? `🌐 ONLINE • ROOM ${state.onlineRoomCode}`
            : state.mode === 'mirror_mode'
              ? '🪞 MIRROR MODE'
              : state.mode === 'reverse_mode'
                ? '⇄ REVERSE MODE'
                : state.mode === 'grand_prix'
                  ? `🏆 GP CUP • ${state.grandPrixPoints} PTS`
                  : '';
        if (badgeText) {
          modeBadgeEl.classList.remove('hidden');
          this.setText('modeBadge', modeBadgeEl, badgeText);
        } else {
          modeBadgeEl.classList.add('hidden');
        }
      }

      // Rearview Mirror Radar Widget
      const mirrorEl = document.getElementById('hud-rear-mirror');
      if (mirrorEl) {
        const showMirror = Boolean(state.assists.rearviewMirror) && state.totalRacers > 1;
        mirrorEl.classList.toggle('hidden', !showMirror);
        if (showMirror) {
          const dotsWrap = document.getElementById('rear-mirror-dots');
          if (dotsWrap) {
            const sig = state.rearMirrorCars
              .map((c) => `${Math.round(c.lateralNorm * 20)}:${c.distMeters}:${c.color}`)
              .join('|');
            if (this.cache.get('mirrorSig') !== sig) {
              this.cache.set('mirrorSig', sig);
              if (state.rearMirrorCars.length === 0) {
                dotsWrap.innerHTML = '<span class="mirror-clear">REAR CLEAR</span>';
              } else {
                dotsWrap.innerHTML = state.rearMirrorCars
                  .slice(0, 4)
                  .map((c) => {
                    const leftPct = Math.max(8, Math.min(92, 50 + c.lateralNorm * 40));
                    const size = Math.max(8, Math.min(16, 18 - c.distMeters * 0.2));
                    return `<span class="mirror-dot" style="left:${leftPct}%;width:${size}px;height:${size}px;background:${c.color}" title="${c.name} (${c.distMeters}m)"></span>`;
                  })
                  .join('');
              }
            }
          }
        }
      }
      if (this.tachArcEl) {
        const dashLen = 112;
        const offset = Math.round(dashLen * (1 - state.rpmRatio));
        const key = `${offset}_${state.nitrousActive}_${state.overdriveActive}`;
        if (this.cache.get('tach') !== key) {
          this.cache.set('tach', key);
          this.tachArcEl.style.strokeDashoffset = String(offset);
          this.tachArcEl.style.stroke = state.overdriveActive
            ? '#ffe600'
            : state.nitrousActive
              ? '#c084fc'
              : state.rpmRatio > 0.85
                ? '#ff2a85'
                : '#00f0ff';
        }
      }

      // Rearview / Incoming Hazard Warning
      if (this.rearWarningEl) {
        if (state.rearWarning) {
          this.rearWarningEl.classList.remove('hidden');
          this.rearWarningEl.classList.toggle('danger', state.rearWarning.danger);
          this.setText('rearWarn', this.rearWarningEl, state.rearWarning.text);
        } else {
          this.rearWarningEl.classList.add('hidden');
        }
      }

      // Live Race Feed (kill-feed style callouts)
      if (this.raceFeedEl) {
        const feedSig = state.raceFeed.map((f) => f.id).join(',');
        if (this.cache.get('feedSig') !== feedSig) {
          this.cache.set('feedSig', feedSig);
          this.raceFeedEl.innerHTML = state.raceFeed
            .map((f) => `<div class="feed-item" style="border-left-color:${f.color};color:${f.color}">${f.text}</div>`)
            .join('');
        }
      }

      // Heat / Wanted Level Plate
      if (state.heatLevel > 0) {
        this.heatPlateEl.classList.remove('hidden');
        this.setText('heat', this.heatPlateEl, `🔥 ${'★'.repeat(state.heatLevel)}${'☆'.repeat(5 - state.heatLevel)}`);
      } else {
        this.heatPlateEl.classList.add('hidden');
      }

      // Elimination Mode Timer Plate
      if (state.mode === 'elimination' && state.eliminationTimer !== null) {
        this.elimPlateEl.classList.remove('hidden');
        const secs = Math.ceil(state.eliminationTimer);
        this.setText('elim', this.elimPlateEl, `☠ KO IN ${secs}s`);
        this.setStyle('elimBorder', this.elimPlateEl, 'borderColor', secs <= 5 ? '#ff2a3c' : '#ff8c00');
      } else {
        this.elimPlateEl.classList.add('hidden');
      }

      // Time Trial Ghost Delta Plate
      if (state.mode === 'time_trial') {
        this.ghostPlateEl.classList.remove('hidden');
        if (state.ghostDelta !== null) {
          const sign = state.ghostDelta <= 0 ? '-' : '+';
          const abs = Math.abs(state.ghostDelta).toFixed(2);
          this.setText('ghost', this.ghostPlateEl, `👻 ${sign}${abs}s`);
          this.setStyle('ghostCol', this.ghostPlateEl, 'color', state.ghostDelta <= 0 ? '#4ade80' : '#ff5e7e');
        } else {
          this.setText('ghost', this.ghostPlateEl, '👻 SETTING PACE');
          this.setStyle('ghostCol', this.ghostPlateEl, 'color', '#7df9ff');
        }
      } else {
        this.ghostPlateEl.classList.add('hidden');
      }

      // Cat & Mouse Plate
      if (state.mode === 'cat_and_mouse') {
        this.catMousePlateEl.classList.remove('hidden');
        const shields = '🛡'.repeat(Math.max(0, state.playerHp)) + '·'.repeat(Math.max(0, state.maxPlayerHp - state.playerHp));
        const distStr = state.juggernautDist !== null ? `${state.juggernautDist}m` : '--';
        this.setText('catMouse', this.catMousePlateEl, `${shields} | ENFORCER: ${distStr}`);
        this.setStyle(
          'catMouseBorder',
          this.catMousePlateEl,
          'borderColor',
          state.juggernautDist !== null && state.juggernautDist < 22 ? '#ff2a3c' : '#ff8c00'
        );
      } else {
        this.catMousePlateEl.classList.add('hidden');
      }

      // Coastal Interceptor Alert Plate
      if (state.interceptorActive && state.interceptorDist !== null && state.interceptorDist < 85) {
        this.interceptorPlateEl.classList.remove('hidden');
        this.setText('interceptor', this.interceptorPlateEl, `🚨 INTERCEPTOR: ${state.interceptorDist}m`);
      } else {
        this.interceptorPlateEl.classList.add('hidden');
      }

      // Active Race Challenges mini-tracker
      const chSig = state.challenges.map((c) => `${c.id}:${Math.floor(c.progress)}:${c.completed}:${c.failed}`).join('|');
      if (this.cache.get('chSig') !== chSig) {
        this.cache.set('chSig', chSig);
        this.challengesHudEl.innerHTML = state.challenges
          .map((c) => {
            const cls = c.completed ? 'ch-done' : c.failed ? 'ch-fail' : '';
            const icon = c.completed ? '✓' : c.failed ? '✕' : '◈';
            const prog = c.metric === 'clean_blades' ? '' : ` (${Math.floor(c.progress)}/${c.target})`;
            return `<div class="ch-row ${cls}">${icon} ${c.title}${prog}</div>`;
          })
          .join('');
      }

      // Nitrous & Overdrive Meter (scaleX avoids layout reflow on mobile!)
      this.setStyle('nitroX', this.nitroBarFill, 'transform', `scaleX(${Math.max(0, Math.min(1, state.nitrous / 100))})`);
      this.setStyle(
        'nitroBg',
        this.nitroBarFill,
        'background',
        state.overdriveActive
          ? 'linear-gradient(90deg, #ffe600, #ff2a85)'
          : state.nitrousActive
            ? 'linear-gradient(90deg, #38bdf8, #c084fc)'
            : state.nitrous >= 15
              ? '#38bdf8'
              : '#475569'
      );
      this.setText(
        'nitroLbl',
        this.nitroLabel,
        state.overdriveActive
          ? '⚡ OVERDRIVE MAX!'
          : state.nitrousActive
            ? 'NITROUS ACTIVE!'
            : state.nitrous >= 30
              ? '2x[F] OVERDRIVE'
              : state.nitrous >= 15
                ? 'NITRO [F] READY'
                : `NITRO ${state.nitrous}%`
      );

      if (state.comboMultiplier > 1) {
        this.comboBadgeEl.classList.remove('hidden');
        this.setText('combo', this.comboBadgeEl, `CHAIN x${state.comboMultiplier}`);
      } else {
        this.comboBadgeEl.classList.add('hidden');
      }

      // Dynamic Drift / Stunt / Slipstream Gauge (scaleX avoids reflow!)
      if (state.airborne) {
        this.setStyle('driftX', this.driftBarFill, 'transform', `scaleX(${Math.min(1, state.stuntCount * 0.35 + 0.2)})`);
        this.setStyle('driftBg', this.driftBarFill, 'background', '#ffe600');
        this.setText(
          'driftLbl',
          this.driftLabel,
          state.stuntCount > 0 ? `AIR STUNT x${state.stuntCount}! LAND FLAT!` : 'AIRBORNE! SPIN A/D • Q/E'
        );
        this.setStyle('driftCol', this.driftLabel, 'color', '#ffe600');
      } else if (state.slipstreamCharge > 0.08 && !state.drifting) {
        this.setStyle('driftX', this.driftBarFill, 'transform', `scaleX(${Math.min(1, state.slipstreamCharge)})`);
        this.setStyle('driftBg', this.driftBarFill, 'background', '#7df9ff');
        this.setText('driftLbl', this.driftLabel, 'SLIPSTREAM DRAFTING...');
        this.setStyle('driftCol', this.driftLabel, 'color', '#7df9ff');
      } else {
        this.setStyle('driftX', this.driftBarFill, 'transform', `scaleX(${Math.min(1, state.driftCharge)})`);
        const tierColors = ['#475569', '#00f0ff', '#ff8c00', '#ff2a85'];
        const tierNames = ['DRIFT CHARGING...', 'MINI BOOST!', 'SUPER BOOST!', 'ULTRA BOOST!'];
        this.setStyle('driftBg', this.driftBarFill, 'background', tierColors[state.driftTier]);
        this.setText('driftLbl', this.driftLabel, state.drifting ? tierNames[state.driftTier] : 'HOLD SPACE TO DRIFT');
        this.setStyle('driftCol', this.driftLabel, 'color', state.drifting ? tierColors[state.driftTier] : '#94a3b8');
      }

      // Held item slot
      if (state.rouletteActive) {
        this.rouletteAnimTime += stepDt * 16;
        const idx = Math.floor(this.rouletteAnimTime) % ROULETTE_CYCLE.length;
        const info = ITEM_LABELS[ROULETTE_CYCLE[idx]];
        this.setText('itemIcon', this.itemIconEl, info.icon);
        this.setText('itemName', this.itemNameEl, 'ROLLING...');
        this.setText('itemHint', this.itemHintEl, info.name);
        this.setStyle('itemBorder', this.itemSlotEl, 'borderColor', '#ffe600');
      } else {
        const info = ITEM_LABELS[state.heldItem];
        const chargeSuffix = state.itemCharges > 1 ? ` x${state.itemCharges}` : '';
        this.setText('itemIcon', this.itemIconEl, info.icon);
        this.setText('itemName', this.itemNameEl, `${info.name}${chargeSuffix}`);
        this.setText('itemHint', this.itemHintEl, info.hint);
        this.setStyle('itemBorder', this.itemSlotEl, 'borderColor', info.color);
      }

      // Active Morph Badge
      if (state.morphState !== 'standard') {
        const mb = MORPH_BADGES[state.morphState];
        this.setText('morph', this.morphBadgeEl, mb.label);
        this.setStyle('morphB', this.morphBadgeEl, 'borderColor', mb.color);
        this.setStyle('morphC', this.morphBadgeEl, 'color', mb.color);
        this.morphBadgeEl.classList.remove('hidden');
      } else {
        this.morphBadgeEl.classList.add('hidden');
      }

      // Active status badge
      if (state.overdriveActive) {
        this.setText('status', this.statusBadgeEl, '⚡ NITROUS OVERDRIVE');
        this.setStyle('statusB', this.statusBadgeEl, 'borderColor', '#ffe600');
        this.setStyle('statusC', this.statusBadgeEl, 'color', '#ffe600');
        this.statusBadgeEl.classList.remove('hidden');
      } else if (state.takedownCamActive) {
        this.setText('status', this.statusBadgeEl, '🎬 SLOW-MO TAKEDOWN');
        this.setStyle('statusB', this.statusBadgeEl, 'borderColor', '#ff2a85');
        this.setStyle('statusC', this.statusBadgeEl, 'color', '#ff2a85');
        this.statusBadgeEl.classList.remove('hidden');
      } else if (state.hyperStarActive) {
        this.setText('status', this.statusBadgeEl, '★ SOLAR OVERDRIVE');
        this.setStyle('statusB', this.statusBadgeEl, 'borderColor', '#ffe600');
        this.setStyle('statusC', this.statusBadgeEl, 'color', '#ffe600');
        this.statusBadgeEl.classList.remove('hidden');
      } else if (state.empZapped) {
        this.setText('status', this.statusBadgeEl, '⚡ EMP DISRUPTED');
        this.setStyle('statusB', this.statusBadgeEl, 'borderColor', '#38bdf8');
        this.setStyle('statusC', this.statusBadgeEl, 'color', '#38bdf8');
        this.statusBadgeEl.classList.remove('hidden');
      } else {
        this.statusBadgeEl.classList.add('hidden');
      }

      // Minimap throttled to ~10Hz and skipped on narrow mobile where hidden
      this.minimapThrottleAccum += stepDt;
      if (this.minimapThrottleAccum >= 0.1 && window.innerWidth > 720) {
        this.minimapThrottleAccum = 0;
        this.renderMinimap(racerWorldXZ);
      }
    }
  }

  private renderMinimap(racers: Array<{ x: number; z: number; color: string; isPlayer: boolean }>): void {
    const ctx = this.minimapCtx;
    if (!ctx || this.mapPoints.length === 0) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const spanX = this.mapBounds.maxX - this.mapBounds.minX;
    const spanZ = this.mapBounds.maxZ - this.mapBounds.minZ;
    const scale = Math.min((w - 16) / spanX, (h - 16) / spanZ);
    const ox = (w - spanX * scale) * 0.5;
    const oz = (h - spanZ * scale) * 0.5;

    const toX = (x: number) => ox + (x - this.mapBounds.minX) * scale;
    const toY = (z: number) => oz + (z - this.mapBounds.minZ) * scale;

    ctx.beginPath();
    this.mapPoints.forEach((p, idx) => {
      const px = toX(p.x);
      const py = toY(p.z);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();

    const sp = this.mapPoints[0];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(toX(sp.x) - 3, toY(sp.z) - 3, 6, 6);

    for (const r of racers) {
      if (r.isPlayer) continue;
      ctx.beginPath();
      ctx.arc(toX(r.x), toY(r.z), 3.3, 0, Math.PI * 2);
      ctx.fillStyle = r.color;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
    }

    const player = racers.find((r) => r.isPlayer);
    if (player) {
      ctx.beginPath();
      ctx.arc(toX(player.x), toY(player.z), 5.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe600';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00f0ff';
      ctx.stroke();
    }
  }

  private renderResults(state: GameSnapshot): void {
    const pos = state.position;
    if (state.wrecked && state.mode === 'elimination') {
      this.resultsHeadline.textContent = '☠ KNOCKED OUT IN ELIMINATION!';
      this.resultsHeadline.style.color = '#ff2a3c';
    } else if (state.wrecked) {
      this.resultsHeadline.textContent = '💥 WRECKED BY ENFORCER RIG!';
      this.resultsHeadline.style.color = '#ff2a3c';
    } else if (state.mode === 'elimination') {
      this.resultsHeadline.textContent = '🏆 LAST RACER STANDING!';
      this.resultsHeadline.style.color = '#ffe600';
    } else if (state.mode === 'time_trial') {
      this.resultsHeadline.textContent = '⏱ TIME TRIAL COMPLETE!';
      this.resultsHeadline.style.color = '#00f0ff';
    } else if (state.mode === 'cat_and_mouse') {
      this.resultsHeadline.textContent = '🏆 ESCAPED THE ENFORCER!';
      this.resultsHeadline.style.color = '#ffe600';
    } else {
      const podiumMedal = pos === 1 ? '🥇 ' : pos === 2 ? '🥈 ' : pos === 3 ? '🥉 ' : '';
      this.resultsHeadline.textContent =
        pos === 1 ? '🥇 VICTORY! 1ST PLACE!' : `${podiumMedal}FINISHED ${ordinal(pos)}!`;
      this.resultsHeadline.style.color = pos === 1 ? '#ffe600' : pos <= 3 ? '#00ffaa' : '#00f0ff';
    }

    this.resultsSub.textContent = `${state.difficultyName} (${state.payoutMult}x)  •  TIME: ${formatTime(state.raceTime)}  •  SCORE: ${state.score}`;

    const totalEarned = state.raceCoins + state.placementReward;
    this.resultsRewards.innerHTML = `
      <div class="reward-pill"><span>TRACK + AWARDS</span><b>+${state.raceCoins}</b></div>
      <div class="reward-pill"><span>PODIUM (${state.payoutMult}x)</span><b>+${state.placementReward}</b></div>
      <div class="reward-pill highlight"><span>TOTAL WALLET</span><b>◈ ${state.coins} (+${totalEarned})</b></div>
    `;

    // Podium Awards Breakdown
    if (this.resultsAwardsEl) {
      if (state.podiumAwards.length > 0) {
        this.resultsAwardsEl.classList.remove('hidden');
        this.resultsAwardsEl.innerHTML = state.podiumAwards
          .map(
            (a) =>
              `<div class="award-chip"><span>${a.icon} ${a.title}</span><b>${a.detail} (+${a.bonus}◈)</b></div>`
          )
          .join('');
      } else {
        this.resultsAwardsEl.classList.add('hidden');
      }
    }

    // Lap-by-Lap Split Times
    if (this.resultsSplitsEl) {
      if (state.lapSplits.length > 0) {
        this.resultsSplitsEl.classList.remove('hidden');
        const minSplit = Math.min(...state.lapSplits);
        this.resultsSplitsEl.innerHTML = state.lapSplits
          .map(
            (s, i) =>
              `<span class="split-pill${s === minSplit ? ' best' : ''}">L${i + 1}: ${formatTime(s)}${s === minSplit ? ' ★' : ''}</span>`
          )
          .join('');
      } else {
        this.resultsSplitsEl.classList.add('hidden');
      }
    }

    this.resultsBuilderBtn?.classList.toggle('hidden', !state.testedFromBuilder);

    const bestLapStr = state.bestLapTime ? formatTime(state.bestLapTime) : '--:--.--';
    const doneChallenges = state.challenges.filter((c) => c.completed).length;
    this.resultsTelemetry.innerHTML = `
      <div class="tele-chip"><span>TOP SPEED</span><b>${state.topSpeedKmh} KM/H</b></div>
      <div class="tele-chip"><span>BEST LAP</span><b>${bestLapStr}</b></div>
      <div class="tele-chip"><span>DRIFT DIST</span><b>${state.driftMeters}m</b></div>
      <div class="tele-chip"><span>NEAR MISSES</span><b>${state.nearMissCount}</b></div>
      <div class="tele-chip"><span>TAKEDOWNS</span><b>${state.takedownCount}</b></div>
      <div class="tele-chip"><span>BADGES</span><b>🏆 ${state.achievements.length}/${ACHIEVEMENTS.length} (${doneChallenges}/${state.challenges.length})</b></div>
    `;

    this.resultsList.innerHTML = '';
    for (const r of state.standings) {
      const row = document.createElement('div');
      const rankClass = r.position === 1 ? ' rank-1' : r.position === 2 ? ' rank-2' : r.position === 3 ? ' rank-3' : '';
      row.className = `result-row${r.isPlayer ? ' is-player' : ''}${rankClass}`;
      const timeStr = r.eliminated ? 'KO' : r.wrecked ? 'WRECKED' : r.finished ? formatTime(r.finishTime) : 'RACING';
      const nemTag = r.isNemesis ? ' 👑 NEMESIS' : '';
      row.innerHTML = `
        <span class="res-pos">${ordinal(r.position)}</span>
        <span class="res-swatch" style="background:${r.cssColor}"></span>
        <span class="res-name">${r.name}${r.isPlayer ? ' (YOU)' : ''}${nemTag}</span>
        <span class="res-time">${timeStr}</span>
      `;
      this.resultsList.appendChild(row);
    }
  }
}
