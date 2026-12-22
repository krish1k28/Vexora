export type GameCategory = '3d' | 'pixel' | 'action' | 'board';

export type FilterCategory = 'all' | GameCategory | 'favorites';

export type DifficultyLevel = 'rookie' | 'pro' | 'apex' | 'legend';

export type QualityPreset = 'turbo' | 'balanced' | 'auto' | 'high' | 'ultra';

export type PlayerSkinId =
  | 'default'
  | 'gold'
  | 'chrome'
  | 'crimson'
  | 'emerald'
  | 'obsidian'
  | 'plasma'
  | 'solar'
  | 'celestial'
  | 'antimatter';

export type HomepageSkinId =
  | 'default'
  | 'aurora'
  | 'cyber_grid'
  | 'solar_flare'
  | 'abyssal_void'
  | 'sakura_drift'
  | 'matrix_pulse'
  | 'crystal_frost'
  | 'royal_gold';

export type CursorTrailId =
  | 'none'
  | 'neon_spark'
  | 'aurora_ribbon'
  | 'solar_ember'
  | 'sakura_petals'
  | 'plasma_bolt'
  | 'rainbow_prism'
  | 'void_singularity';

export type BuildBlockKind =
  | 'wall'
  | 'boost'
  | 'ramp'
  | 'turret'
  | 'mine'
  | 'coin_beacon'
  | 'shield_pylon'
  | 'target';

export interface BuildBlockItem {
  id: string;
  kind: BuildBlockKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export type WeatherPreset = 'clear' | 'rain' | 'storm' | 'embers' | 'snow' | 'fog';

export type TimeOfDayPreset =
  | 'day'
  | 'sunset'
  | 'midnight'
  | 'synthwave'
  | 'emerald_cyber'
  | 'golden_hour';

export type CameraAnglePreset = 'standard' | 'dynamic' | 'wide' | 'cinematic' | 'overhead';

export type VisualFilterPreset =
  | 'none'
  | 'vivid'
  | 'noir'
  | 'crt'
  | 'sunset_warm'
  | 'high_contrast';

export type TrailStylePreset = 'none' | 'cyan' | 'flame' | 'plasma' | 'rainbow';

export type BgmMoodPreset = 'off' | 'synth' | 'lofi' | 'boss' | 'ambient';

export type GameMutatorId =
  | 'turbo_pace'
  | 'zen_pace'
  | 'glass_cannon'
  | 'low_grav'
  | 'mirror_fx'
  | 'hardcore_ai';

export type PowerUpId =
  | 'turbo_core'
  | 'magnet_surge'
  | 'time_freeze'
  | 'nova_bomb'
  | 'gold_rush';

export interface GameSpecificFeatureDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
  kind: 'action' | 'toggle';
  color?: string;
}

export interface MatchTelemetry {
  score: number;
  combo: number;
  maxCombo: number;
  crits: number;
  overdrivePct: number;
  overdriveActive: boolean;
  feverActive: boolean;
  shieldActive: boolean;
  magnetActive: boolean;
  doubleScoreActive: boolean;
  secondWindReady: boolean;
  specialsUsed: number;
  coinsEarned: number;
  timeAlive: number;
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  dpr: number;
  drsActive: boolean;
}

export interface GameMission {
  id: string;
  label: string;
  target: number;
  progress: number;
  rewardCoins: number;
  completed: boolean;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  date: string;
  isAi?: boolean;
}

export interface VexoraShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  icon: string;
  kind: 'skin' | 'homepage_skin' | 'trail' | 'upgrade' | 'title' | 'badge';
  skinId?: PlayerSkinId;
  homepageSkinId?: HomepageSkinId;
  trailId?: CursorTrailId;
  titleText?: string;
  badgeIcon?: string;
  prestige?: boolean;
}

export interface GameMeta {
  id: string;
  number: number;
  title: string;
  category: GameCategory;
  badge: string;
  tagline: string;
  description: string;
  controls: string;
  tips: string[];
  trivia: string;
  accent: string;
  accent2: string;
  icon: string;
  featured?: boolean;
  isRacingFlagship?: boolean;
  isNewHyper3D?: boolean;
  requiresApiKey?: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  rewardCoins: number;
  rewardXp: number;
  check: (profile: VexoraProfile) => boolean;
}

export interface VexoraProfile {
  nickname: string;
  avatar: string;
  xp: number;
  coins: number;
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  bgmMood?: BgmMoodPreset;
  hapticsEnabled?: boolean;
  difficulty: DifficultyLevel;
  quality: QualityPreset;
  activeSkin: PlayerSkinId;
  activeHomepageSkin: HomepageSkinId;
  activeTrail: CursorTrailId;
  activeTitle?: string;
  activeBadge?: string;
  ownedUpgrades: string[];
  favorites: string[];
  highScores: Record<string, number>;
  gamesPlayed: Record<string, number>;
  unlockedAchievements: string[];
  lastDailySpinDate: string | null;
  totalSpins: number;
  aiMessagesSent: number;
  completedDares: number;
  buildsCreated: number;
  customLayouts: Record<string, BuildBlockItem[]>;
  leaderboards: Record<string, LeaderboardEntry[]>;
}

export interface GameOverSummary {
  finalScore: number;
  won?: boolean;
  coinsEarned: number;
  xpEarned: number;
  aiNote?: string;
}

export interface MiniGameCallbacks {
  gameId: string;
  difficulty: DifficultyLevel;
  quality: QualityPreset;
  activeSkin: PlayerSkinId;
  ownedUpgrades: string[];
  savedLayout?: BuildBlockItem[];
  onScore: (score: number) => void;
  onCoinsEarned?: (coins: number, reason?: string) => void;
  onSaveLayout?: (blocks: BuildBlockItem[]) => void;
  onGameOver: (finalScore: number, won?: boolean, aiNote?: string) => GameOverSummary;
  onStatus?: (statusText: string) => void;
  onOpenShop?: () => void;
  onBackToHub?: () => void;
  onOpenAiKeySettings?: () => void;
}

export interface ActiveMiniGame {
  restart: () => void;
  destroy: () => void;
  getScore: () => number;
  simStep?: (dt: number) => void;
  setDifficulty?: (diff: DifficultyLevel) => void;
  setQuality?: (quality: QualityPreset) => void;
  setPaused?: (paused: boolean) => void;
  setSkin?: (skin: PlayerSkinId) => void;
  toggleBuildMode?: () => boolean;
  setWeather?: (weather: WeatherPreset) => void;
  setTimeOfDay?: (tod: TimeOfDayPreset) => void;
  setCameraAngle?: (angle: CameraAnglePreset) => void;
  triggerSlowMo?: () => void;
  triggerSpecial?: () => void;
}

export type MiniGameFactory = (
  container: HTMLElement,
  callbacks: MiniGameCallbacks
) => ActiveMiniGame;
