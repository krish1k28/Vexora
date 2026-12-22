import { VEXORA_ACHIEVEMENTS } from './catalog';
import {
  AchievementDef,
  BuildBlockItem,
  CursorTrailId,
  DifficultyLevel,
  HomepageSkinId,
  LeaderboardEntry,
  PlayerSkinId,
  QualityPreset,
  VexoraProfile,
} from './types';

const VEXORA_STORAGE_KEY = 'vexora_arcade_profile_v1';
const memoryFallback = new Map<string, string>();

const VALID_DIFFS: DifficultyLevel[] = ['rookie', 'pro', 'apex', 'legend'];
const VALID_QUALS: QualityPreset[] = ['turbo', 'balanced', 'auto', 'high', 'ultra'];
const VALID_SKINS: PlayerSkinId[] = ['default', 'gold', 'chrome', 'crimson', 'emerald', 'obsidian', 'plasma', 'solar', 'celestial', 'antimatter'];
const VALID_HOME_SKINS: HomepageSkinId[] = [
  'default',
  'aurora',
  'cyber_grid',
  'solar_flare',
  'abyssal_void',
  'sakura_drift',
  'matrix_pulse',
  'crystal_frost',
  'royal_gold',
];
const VALID_TRAILS: CursorTrailId[] = [
  'none',
  'neon_spark',
  'aurora_ribbon',
  'solar_ember',
  'sakura_petals',
  'plasma_bolt',
  'rainbow_prism',
  'void_singularity',
];

export function createDefaultProfile(): VexoraProfile {
  return {
    nickname: 'NeonPlayer',
    avatar: '🚀',
    xp: 100,
    coins: 50,
    sfxEnabled: true,
    bgmEnabled: false,
    bgmMood: 'off',
    hapticsEnabled: true,
    difficulty: 'pro',
    quality: 'auto',
    activeSkin: 'default',
    activeHomepageSkin: 'default',
    activeTrail: 'neon_spark',
    activeTitle: '',
    activeBadge: '',
    ownedUpgrades: [],
    favorites: ['blocky-drift-speedway', 'cyber-mech-arena', 'vexora-chess'],
    highScores: {},
    gamesPlayed: {},
    unlockedAchievements: [],
    lastDailySpinDate: null,
    totalSpins: 0,
    aiMessagesSent: 0,
    completedDares: 0,
    buildsCreated: 0,
    customLayouts: {},
    leaderboards: {},
  };
}

function readLocalRaw(): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(VEXORA_STORAGE_KEY);
    }
  } catch {
    // Sandboxed iframe fallback
  }
  return memoryFallback.get(VEXORA_STORAGE_KEY) ?? null;
}

function writeLocalRaw(raw: string): void {
  memoryFallback.set(VEXORA_STORAGE_KEY, raw);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(VEXORA_STORAGE_KEY, raw);
    }
  } catch {
    // Ignore SecurityError in sandboxed frames
  }
}

function sanitizeLayouts(raw: unknown): Record<string, BuildBlockItem[]> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, BuildBlockItem[]> = {};
  for (const [gameId, arr] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(arr)) continue;
    out[gameId] = arr
      .filter((b): b is BuildBlockItem => {
        if (!b || typeof b !== 'object') return false;
        const item = b as Partial<BuildBlockItem>;
        return (
          typeof item.kind === 'string' &&
          typeof item.x === 'number' &&
          Number.isFinite(item.x) &&
          typeof item.y === 'number' &&
          Number.isFinite(item.y) &&
          typeof item.z === 'number' &&
          Number.isFinite(item.z)
        );
      })
      .slice(0, 48);
  }
  return out;
}

function sanitizeLeaderboards(raw: unknown): Record<string, LeaderboardEntry[]> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, LeaderboardEntry[]> = {};
  for (const [gameId, arr] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(arr)) continue;
    out[gameId] = arr
      .filter((e): e is LeaderboardEntry => {
        if (!e || typeof e !== 'object') return false;
        const item = e as Partial<LeaderboardEntry>;
        return typeof item.name === 'string' && typeof item.score === 'number' && Number.isFinite(item.score);
      })
      .slice(0, 8);
  }
  return out;
}

export function sanitizeProfile(parsed: Partial<VexoraProfile> | null | undefined): VexoraProfile {
  const def = createDefaultProfile();
  if (!parsed || typeof parsed !== 'object') return def;
  return {
    nickname:
      typeof parsed.nickname === 'string' && parsed.nickname.trim().length > 0
        ? parsed.nickname.trim().slice(0, 18)
        : def.nickname,
    avatar: typeof parsed.avatar === 'string' && parsed.avatar.length > 0 ? parsed.avatar : def.avatar,
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : def.xp,
    coins:
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
        ? Math.max(0, Math.floor(parsed.coins))
        : def.coins,
    sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
    bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : false,
    bgmMood:
      parsed.bgmMood === 'synth' ||
      parsed.bgmMood === 'lofi' ||
      parsed.bgmMood === 'boss' ||
      parsed.bgmMood === 'ambient' ||
      parsed.bgmMood === 'off'
        ? parsed.bgmMood
        : parsed.bgmEnabled
        ? 'synth'
        : 'off',
    hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
    difficulty: VALID_DIFFS.includes(parsed.difficulty as DifficultyLevel)
      ? (parsed.difficulty as DifficultyLevel)
      : def.difficulty,
    quality: VALID_QUALS.includes(parsed.quality as QualityPreset)
      ? (parsed.quality as QualityPreset)
      : def.quality,
    activeSkin: VALID_SKINS.includes(parsed.activeSkin as PlayerSkinId)
      ? (parsed.activeSkin as PlayerSkinId)
      : def.activeSkin,
    activeHomepageSkin: VALID_HOME_SKINS.includes(parsed.activeHomepageSkin as HomepageSkinId)
      ? (parsed.activeHomepageSkin as HomepageSkinId)
      : def.activeHomepageSkin,
    activeTrail: VALID_TRAILS.includes(parsed.activeTrail as CursorTrailId)
      ? (parsed.activeTrail as CursorTrailId)
      : def.activeTrail,
    activeTitle: typeof parsed.activeTitle === 'string' ? parsed.activeTitle.slice(0, 32) : '',
    activeBadge: typeof parsed.activeBadge === 'string' ? parsed.activeBadge.slice(0, 12) : '',
    ownedUpgrades: Array.isArray(parsed.ownedUpgrades)
      ? parsed.ownedUpgrades.filter((x): x is string => typeof x === 'string')
      : [],
    favorites: Array.isArray(parsed.favorites)
      ? parsed.favorites.filter((x): x is string => typeof x === 'string')
      : def.favorites,
    highScores:
      parsed.highScores && typeof parsed.highScores === 'object'
        ? { ...parsed.highScores }
        : {},
    gamesPlayed:
      parsed.gamesPlayed && typeof parsed.gamesPlayed === 'object'
        ? { ...parsed.gamesPlayed }
        : {},
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements.filter((x): x is string => typeof x === 'string')
      : [],
    lastDailySpinDate: typeof parsed.lastDailySpinDate === 'string' ? parsed.lastDailySpinDate : null,
    totalSpins: typeof parsed.totalSpins === 'number' ? Math.max(0, Math.floor(parsed.totalSpins)) : 0,
    aiMessagesSent: typeof parsed.aiMessagesSent === 'number' ? Math.max(0, Math.floor(parsed.aiMessagesSent)) : 0,
    completedDares: typeof parsed.completedDares === 'number' ? Math.max(0, Math.floor(parsed.completedDares)) : 0,
    buildsCreated: typeof parsed.buildsCreated === 'number' ? Math.max(0, Math.floor(parsed.buildsCreated)) : 0,
    customLayouts: sanitizeLayouts(parsed.customLayouts),
    leaderboards: sanitizeLeaderboards(parsed.leaderboards),
  };
}

export function loadProfileSync(): VexoraProfile {
  try {
    const raw = readLocalRaw();
    if (!raw) return createDefaultProfile();
    return sanitizeProfile(JSON.parse(raw) as Partial<VexoraProfile>);
  } catch {
    return createDefaultProfile();
  }
}

export async function hydrateProfileAsync(): Promise<VexoraProfile> {
  const local = loadProfileSync();
  try {
    const store = window.pillowfort?.storage;
    if (store && typeof store.get === 'function') {
      const remote = await Promise.race([
        store.get(VEXORA_STORAGE_KEY),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 700)),
      ]);
      if (remote && typeof remote === 'string') {
        const merged = sanitizeProfile(JSON.parse(remote) as Partial<VexoraProfile>);
        writeLocalRaw(JSON.stringify(merged));
        return merged;
      }
      if (remote && typeof remote === 'object') {
        const merged = sanitizeProfile(remote as Partial<VexoraProfile>);
        writeLocalRaw(JSON.stringify(merged));
        return merged;
      }
    }
  } catch {
    // Fallback cleanly to local profile
  }
  return local;
}

let pendingProfileToSave: VexoraProfile | null = null;
let saveFlushTimer: number | null = null;

function flushProfileSave(): void {
  if (!pendingProfileToSave) return;
  const raw = JSON.stringify(pendingProfileToSave);
  pendingProfileToSave = null;
  if (saveFlushTimer !== null) {
    window.clearTimeout(saveFlushTimer);
    saveFlushTimer = null;
  }
  writeLocalRaw(raw);
  try {
    const store = window.pillowfort?.storage;
    if (store && typeof store.set === 'function') {
      void store.set(VEXORA_STORAGE_KEY, raw);
    }
  } catch {
    // Non-fatal
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushProfileSave);
}

export function saveProfile(profile: VexoraProfile, immediate = false): void {
  pendingProfileToSave = profile;
  if (immediate || typeof window === 'undefined') {
    flushProfileSave();
    return;
  }
  if (saveFlushTimer === null) {
    saveFlushTimer = window.setTimeout(flushProfileSave, 260);
  }
}

export function recordLeaderboardScore(
  profile: VexoraProfile,
  gameId: string,
  score: number
): LeaderboardEntry[] {
  const existing = profile.leaderboards[gameId] ?? [
    { name: 'Vexora Apex AI', score: 650, date: 'AI', isAi: true },
    { name: 'CyberRival AI', score: 380, date: 'AI', isAi: true },
    { name: 'Rookie Bot', score: 150, date: 'AI', isAi: true },
  ];
  const updated: LeaderboardEntry[] = [
    ...existing,
    { name: profile.nickname, score: Math.floor(score), date: getTodayKey(), isAi: false },
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  profile.leaderboards[gameId] = updated;
  return updated;
}

export function getPlayerLevel(xp: number): { level: number; currentXp: number; nextLevelXp: number; pct: number } {
  const level = Math.floor(xp / 250) + 1;
  const currentXp = xp % 250;
  const nextLevelXp = 250;
  return { level, currentXp, nextLevelXp, pct: Math.min(100, Math.round((currentXp / nextLevelXp) * 100)) };
}

export function evaluateAchievements(profile: VexoraProfile): AchievementDef[] {
  const newlyUnlocked: AchievementDef[] = [];
  for (const ach of VEXORA_ACHIEVEMENTS) {
    if (profile.unlockedAchievements.includes(ach.id)) continue;
    if (ach.check(profile)) {
      profile.unlockedAchievements.push(ach.id);
      profile.coins += ach.rewardCoins;
      profile.xp += ach.rewardXp;
      newlyUnlocked.push(ach);
    }
  }
  return newlyUnlocked;
}

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
