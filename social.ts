import { CustomTrackConfig, GameMode } from './types';
import { sanitizeCustomTrack } from './platform';

const SOCIAL_KEY = 'ssss_social_state_v1';
const memorySocialStore = new Map<string, string>();

export interface PresetAvatar {
  id: string;
  icon: string;
  label: string;
  bg: string;
}

export const PRESET_AVATARS: PresetAvatar[] = [
  { id: 'helmet', icon: '🪖', label: 'Pro Helmet', bg: '#0ea5e9' },
  { id: 'trophy', icon: '🏆', label: 'Champion', bg: '#f59e0b' },
  { id: 'bolt', icon: '⚡', label: 'Volt Racer', bg: '#eab308' },
  { id: 'fire', icon: '🔥', label: 'Drift King', bg: '#ef4444' },
  { id: 'palm', icon: '🌴', label: 'Coast Cruiser', bg: '#10b981' },
  { id: 'star', icon: '⭐', label: 'Solar Star', bg: '#a855f7' },
  { id: 'rocket', icon: '🚀', label: 'Hyper Pilot', bg: '#ec4899' },
  { id: 'shark', icon: '🦈', label: 'Bay Shark', bg: '#06b6d4' },
  { id: 'crown', icon: '👑', label: 'Speed Royalty', bg: '#f97316' },
  { id: 'flag', icon: '🏁', label: 'Apex Legend', bg: '#3b82f6' },
  { id: 'sunglasses', icon: '😎', label: 'Cool Driver', bg: '#14b8a6' },
  { id: 'wheel', icon: '🏎', label: 'Track Ace', bg: '#f43f5e' },
];

export const AVATAR_RING_COLORS = [
  '#00f0ff',
  '#ffe600',
  '#ff2a85',
  '#39ff14',
  '#a855f7',
  '#f97316',
  '#38bdf8',
  '#f8fafc',
];

export interface ArcadeProfile {
  id: string;
  nickname: string;
  arcadeTag: string; // Optional 4-char friendly arcade tag (no PII/password)
  avatarId: string;
  avatarColor: string;
  customAvatarDataUrl: string | null;
  racesPlayed: number;
  racesWon: number;
  onlineRating: number;
  bestScore: number;
  friends: string[];
  createdAt: number;
}

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  avatarIcon: string;
  avatarColor: string;
  customAvatarDataUrl?: string | null;
  mode: GameMode;
  trackName: string;
  timeSec: number;
  bestLapSec: number;
  score: number;
  carName: string;
  isPlayer?: boolean;
  isOnline?: boolean;
  updatedAt: number;
}

export interface TrackWorldEntry {
  id: string;
  name: string;
  creatorName: string;
  creatorAvatar: string;
  creatorColor: string;
  description: string;
  tag: 'Stunts' | 'Drift' | 'Speed' | 'Night' | 'Off-Road' | 'Technical';
  plays: number;
  ratingSum: number;
  ratingCount: number;
  playerRating?: number;
  isPlayerCreated?: boolean;
  createdAt: number;
  config: CustomTrackConfig;
}

export interface OnlineRivalSlot {
  id: string;
  nickname: string;
  avatarIcon: string;
  avatarColor: string;
  region: string;
  pingMs: number;
  carName: string;
  rating: number;
  ready: boolean;
  aiSkill: number;
  primaryHex: number;
  secondaryHex: number;
  neonHex: number;
  cssColor: string;
}

export interface HotSeatState {
  active: boolean;
  currentTurn: 1 | 2;
  p1Name: string;
  p2Name: string;
  p1Time: number | null;
  p1Score: number | null;
  p2Time: number | null;
  p2Score: number | null;
}

export interface SocialSaveData {
  activeProfileId: string;
  profiles: ArcadeProfile[];
  leaderboard: LeaderboardEntry[];
  trackWorld: TrackWorldEntry[];
  lastRoomCode: string;
}

const COMMUNITY_RACERS = [
  { name: 'CoastalAce', icon: '🪖', color: '#00f0ff', region: 'US-W', car: 'HYPERION X', hex: 0x00d9ff, sec: 0x0f172a, neon: 0x00ffff },
  { name: 'DriftKing_Leo', icon: '🔥', color: '#ff2a85', region: 'EU-W', car: 'TURBO MANTIS', hex: 0xff2a85, sec: 0x1e1b4b, neon: 0xff66aa },
  { name: 'SunnyViper', icon: '😎', color: '#ffe600', region: 'US-E', car: 'VIPERA RS', hex: 0xef233c, sec: 0x1e293b, neon: 0xffe600 },
  { name: 'NeonMina', icon: '⚡', color: '#a855f7', region: 'JP', car: 'NEON PHANTOM', hex: 0x7c3aed, sec: 0x0f172a, neon: 0xc084fc },
  { name: 'BaywatchTurbo', icon: '🌴', color: '#10b981', region: 'AU', car: 'COASTAL CRUISER', hex: 0x10b981, sec: 0xf8fafc, neon: 0x34f5c5 },
  { name: 'ApexGrandpa', icon: '👑', color: '#f97316', region: 'UK', car: 'TIDEBREAKER', hex: 0xf97316, sec: 0x18181b, neon: 0xffb703 },
  { name: 'WaveRunner99', icon: '🦈', color: '#06b6d4', region: 'CA', car: 'APEX VOLT', hex: 0x06b6d4, sec: 0xf8fafc, neon: 0x7df9ff },
  { name: 'SunsetKira', icon: '🚀', color: '#ec4899', region: 'KR', car: 'MIRAGE S1', hex: 0xfbbf24, sec: 0x1e1b4b, neon: 0xfff066 },
  { name: 'TurboTide', icon: '🏆', color: '#3b82f6', region: 'BR', car: 'MIDNIGHT FANG', hex: 0x3b82f6, sec: 0x0f172a, neon: 0x60a5fa },
  { name: 'PalmBreeze', icon: '⭐', color: '#39ff14', region: 'DE', car: 'SOLARIS GT', hex: 0x22c55e, sec: 0x111827, neon: 0x39ff14 },
  { name: 'NitroNora', icon: '🏎', color: '#f43f5e', region: 'FR', car: 'VIPERA RS', hex: 0xf43f5e, sec: 0x1e293b, neon: 0xfda4af },
  { name: 'SkylineSam', icon: '🏁', color: '#eab308', region: 'US-C', car: 'HYPERION X', hex: 0xeab308, sec: 0x0f172a, neon: 0xfef08a },
];

export function getPresetAvatar(id: string): PresetAvatar {
  return PRESET_AVATARS.find((a) => a.id === id) || PRESET_AVATARS[0];
}

function createDefaultProfile(): ArcadeProfile {
  return {
    id: 'prof_default',
    nickname: 'SOLARIS DRIVER',
    arcadeTag: '0001',
    avatarId: 'helmet',
    avatarColor: '#00f0ff',
    customAvatarDataUrl: null,
    racesPlayed: 0,
    racesWon: 0,
    onlineRating: 1200,
    bestScore: 0,
    friends: ['CoastalAce', 'ApexGrandpa', 'NeonMina'],
    createdAt: Date.now(),
  };
}

function createSeededLeaderboard(): LeaderboardEntry[] {
  const now = Date.now();
  const entries: LeaderboardEntry[] = [];
  const modes: Array<{ mode: GameMode; track: string; baseTime: number; baseScore: number }> = [
    { mode: 'quick_race', track: 'Solaris Bay Loop', baseTime: 76.4, baseScore: 4200 },
    { mode: 'grand_prix', track: 'Coastal Championship', baseTime: 74.8, baseScore: 5100 },
    { mode: 'time_trial', track: 'Sunset Time Attack', baseTime: 71.2, baseScore: 3900 },
    { mode: 'online_race', track: 'Online Speedway', baseTime: 73.5, baseScore: 5400 },
    { mode: 'drift_challenge', track: 'Canyon Drift Cup', baseTime: 90.0, baseScore: 6800 },
    { mode: 'stunt_arena', track: 'Sky Stunt Park', baseTime: 90.0, baseScore: 7200 },
    { mode: 'elimination', track: 'Knockout Highway', baseTime: 82.0, baseScore: 4700 },
    { mode: 'custom_track', track: 'Community Circuit', baseTime: 79.1, baseScore: 4500 },
  ];

  let seq = 1;
  for (const m of modes) {
    for (let i = 0; i < 6; i++) {
      const r = COMMUNITY_RACERS[(seq + i * 2) % COMMUNITY_RACERS.length];
      const timeSec = +(m.baseTime + i * 2.15 + ((seq * 13) % 9) * 0.11).toFixed(2);
      const bestLapSec = +(timeSec / 3 - 0.85).toFixed(2);
      const score = Math.round(m.baseScore - i * 380 + ((seq * 47) % 190));
      entries.push({
        id: `lb_seed_${seq++}`,
        nickname: r.name,
        avatarIcon: r.icon,
        avatarColor: r.color,
        mode: m.mode,
        trackName: m.track,
        timeSec,
        bestLapSec,
        score,
        carName: r.car,
        isOnline: m.mode === 'online_race',
        updatedAt: now - seq * 3600_000,
      });
    }
  }
  return entries;
}

function createSeededTrackWorld(): TrackWorldEntry[] {
  const now = Date.now();
  return [
    {
      id: 'tw_skyline_corkscrew',
      name: 'Skyline Corkscrew',
      creatorName: 'CoastalAce',
      creatorAvatar: '🪖',
      creatorColor: '#00f0ff',
      description: 'High-altitude neon glass highway with mega ramps and boost rings!',
      tag: 'Stunts',
      plays: 1428,
      ratingSum: 4.8 * 112,
      ratingCount: 112,
      createdAt: now - 86400_000 * 12,
      config: {
        name: 'Skyline Corkscrew',
        shape: 'hyper_loop',
        roadWidthPreset: 'highway',
        surfaceType: 'neon_glass',
        bankBias: 0.4,
        theme: 'neon_night',
        laps: 3,
        pieces: [
          { id: 'tw1_1', type: 'boost_pad', t: 0.08, lateral: 0 },
          { id: 'tw1_2', type: 'mega_ramp', t: 0.18, lateral: 0 },
          { id: 'tw1_3', type: 'speed_ring', t: 0.24, lateral: 0 },
          { id: 'tw1_4', type: 'loop_gate', t: 0.38, lateral: 0 },
          { id: 'tw1_5', type: 'glider_pad', t: 0.52, lateral: 0 },
          { id: 'tw1_6', type: 'tunnel_arch', t: 0.68, lateral: 0 },
          { id: 'tw1_7', type: 'nitro_canister', t: 0.78, lateral: -3 },
          { id: 'tw1_8', type: 'item_crate', t: 0.88, lateral: 0 },
        ],
      },
    },
    {
      id: 'tw_glacier_drift',
      name: 'Frozen Bay Drift',
      creatorName: 'DriftKing_Leo',
      creatorAvatar: '🔥',
      creatorColor: '#ff2a85',
      description: 'Slippery icy-blue hairpin circuit built for huge triple-tier drifts!',
      tag: 'Drift',
      plays: 986,
      ratingSum: 4.7 * 84,
      ratingCount: 84,
      createdAt: now - 86400_000 * 9,
      config: {
        name: 'Frozen Bay Drift',
        shape: 'canyon_drift',
        roadWidthPreset: 'standard',
        surfaceType: 'ice',
        bankBias: 0.2,
        theme: 'sunset',
        laps: 3,
        pieces: [
          { id: 'tw2_1', type: 'boost_pad', t: 0.12, lateral: 0 },
          { id: 'tw2_2', type: 'coin_line', t: 0.26, lateral: -3 },
          { id: 'tw2_3', type: 'item_crate', t: 0.42, lateral: 0 },
          { id: 'tw2_4', type: 'blade_hazard', t: 0.58, lateral: 0 },
          { id: 'tw2_5', type: 'stunt_ramp', t: 0.74, lateral: 2 },
          { id: 'tw2_6', type: 'checkpoint_gate', t: 0.88, lateral: 0 },
        ],
      },
    },
    {
      id: 'tw_turbo_bridge',
      name: 'Golden Bay Bridge Run',
      creatorName: 'ApexGrandpa',
      creatorAvatar: '👑',
      creatorColor: '#f97316',
      description: 'Wide, easy-to-drive sunny coastal bridge with boost strips and palm trees.',
      tag: 'Speed',
      plays: 2150,
      ratingSum: 4.9 * 195,
      ratingCount: 195,
      createdAt: now - 86400_000 * 7,
      config: {
        name: 'Golden Bay Bridge Run',
        shape: 'coastal_bridge',
        roadWidthPreset: 'highway',
        surfaceType: 'boost_strip',
        bankBias: 0,
        theme: 'afternoon',
        laps: 3,
        pieces: [
          { id: 'tw3_1', type: 'bridge_pylon', t: 0.15, lateral: 0 },
          { id: 'tw3_2', type: 'boost_pad', t: 0.28, lateral: 0 },
          { id: 'tw3_3', type: 'bridge_pylon', t: 0.45, lateral: 0 },
          { id: 'tw3_4', type: 'nitro_canister', t: 0.6, lateral: 0 },
          { id: 'tw3_5', type: 'palm_tree', t: 0.75, lateral: 10 },
          { id: 'tw3_6', type: 'speed_ring', t: 0.86, lateral: 0 },
        ],
      },
    },
    {
      id: 'tw_desert_rally',
      name: 'Terracotta Dirt Rally',
      creatorName: 'BaywatchTurbo',
      creatorAvatar: '🌴',
      creatorColor: '#10b981',
      description: 'Dusty off-road rally track with monster pads, jumps, and shortcut gates.',
      tag: 'Off-Road',
      plays: 764,
      ratingSum: 4.6 * 61,
      ratingCount: 61,
      createdAt: now - 86400_000 * 5,
      config: {
        name: 'Terracotta Dirt Rally',
        shape: 'twister',
        roadWidthPreset: 'standard',
        surfaceType: 'dirt',
        bankBias: 0.3,
        theme: 'sunset',
        laps: 3,
        pieces: [
          { id: 'tw4_1', type: 'monster_pad', t: 0.14, lateral: 0 },
          { id: 'tw4_2', type: 'stunt_ramp', t: 0.3, lateral: 0 },
          { id: 'tw4_3', type: 'shortcut_barrier', t: 0.48, lateral: -3 },
          { id: 'tw4_4', type: 'cone_cluster', t: 0.62, lateral: 3 },
          { id: 'tw4_5', type: 'mega_ramp', t: 0.78, lateral: 0 },
          { id: 'tw4_6', type: 'item_crate', t: 0.9, lateral: 0 },
        ],
      },
    },
    {
      id: 'tw_midnight_tunnel',
      name: 'Midnight Neon Tunnels',
      creatorName: 'NeonMina',
      creatorAvatar: '⚡',
      creatorColor: '#a855f7',
      description: 'Glowing cyberpunk street circuit packed with neon arches and speed pads.',
      tag: 'Night',
      plays: 1310,
      ratingSum: 4.8 * 104,
      ratingCount: 104,
      createdAt: now - 86400_000 * 4,
      config: {
        name: 'Midnight Neon Tunnels',
        shape: 'figure_eight',
        roadWidthPreset: 'standard',
        surfaceType: 'asphalt',
        bankBias: 0.2,
        theme: 'neon_night',
        laps: 3,
        pieces: [
          { id: 'tw5_1', type: 'tunnel_arch', t: 0.1, lateral: 0 },
          { id: 'tw5_2', type: 'boost_pad', t: 0.22, lateral: 0 },
          { id: 'tw5_3', type: 'tunnel_arch', t: 0.36, lateral: 0 },
          { id: 'tw5_4', type: 'loop_gate', t: 0.52, lateral: 0 },
          { id: 'tw5_5', type: 'oil_trap', t: 0.66, lateral: 2.5 },
          { id: 'tw5_6', type: 'speed_ring', t: 0.82, lateral: 0 },
        ],
      },
    },
    {
      id: 'tw_stunt_carnival',
      name: 'Mega Stunt Carnival',
      creatorName: 'SunsetKira',
      creatorAvatar: '🚀',
      creatorColor: '#ec4899',
      description: 'Non-stop mega ramps, glider pads, and hydro skim zones!',
      tag: 'Stunts',
      plays: 1620,
      ratingSum: 4.9 * 143,
      ratingCount: 143,
      createdAt: now - 86400_000 * 2,
      config: {
        name: 'Mega Stunt Carnival',
        shape: 'stunt_park',
        roadWidthPreset: 'highway',
        surfaceType: 'asphalt',
        bankBias: 0,
        theme: 'afternoon',
        laps: 3,
        pieces: [
          { id: 'tw6_1', type: 'mega_ramp', t: 0.12, lateral: 0 },
          { id: 'tw6_2', type: 'glider_pad', t: 0.26, lateral: 0 },
          { id: 'tw6_3', type: 'speed_ring', t: 0.4, lateral: 0 },
          { id: 'tw6_4', type: 'hover_pad', t: 0.56, lateral: 0 },
          { id: 'tw6_5', type: 'mega_ramp', t: 0.72, lateral: 0 },
          { id: 'tw6_6', type: 'nitro_canister', t: 0.86, lateral: 0 },
        ],
      },
    },
    {
      id: 'tw_storm_blades',
      name: 'Thunderstorm Gauntlet',
      creatorName: 'WaveRunner99',
      creatorAvatar: '🦈',
      creatorColor: '#06b6d4',
      description: 'Technical wet-road challenge with spinning blades and tight lanes.',
      tag: 'Technical',
      plays: 640,
      ratingSum: 4.5 * 52,
      ratingCount: 52,
      createdAt: now - 86400_000 * 1,
      config: {
        name: 'Thunderstorm Gauntlet',
        shape: 'speedway',
        roadWidthPreset: 'narrow',
        surfaceType: 'wet',
        bankBias: -0.2,
        theme: 'thunderstorm',
        laps: 3,
        pieces: [
          { id: 'tw7_1', type: 'blade_hazard', t: 0.18, lateral: 0 },
          { id: 'tw7_2', type: 'item_crate', t: 0.32, lateral: 0 },
          { id: 'tw7_3', type: 'blade_hazard', t: 0.48, lateral: 0 },
          { id: 'tw7_4', type: 'slime_trap', t: 0.64, lateral: -2 },
          { id: 'tw7_5', type: 'boost_pad', t: 0.8, lateral: 0 },
        ],
      },
    },
    {
      id: 'tw_sunny_oval',
      name: 'Easy Sunday Oval',
      creatorName: 'PalmBreeze',
      creatorAvatar: '⭐',
      creatorColor: '#39ff14',
      description: 'Super friendly wide oval with lots of coins and boost pads — great for beginners!',
      tag: 'Speed',
      plays: 1890,
      ratingSum: 4.8 * 160,
      ratingCount: 160,
      createdAt: now - 86400_000 * 15,
      config: {
        name: 'Easy Sunday Oval',
        shape: 'sky_oval',
        roadWidthPreset: 'highway',
        surfaceType: 'asphalt',
        bankBias: 0.3,
        theme: 'afternoon',
        laps: 3,
        pieces: [
          { id: 'tw8_1', type: 'boost_pad', t: 0.15, lateral: 0 },
          { id: 'tw8_2', type: 'coin_line', t: 0.3, lateral: 0 },
          { id: 'tw8_3', type: 'boost_pad', t: 0.5, lateral: 0 },
          { id: 'tw8_4', type: 'coin_line', t: 0.7, lateral: 0 },
          { id: 'tw8_5', type: 'nitro_canister', t: 0.85, lateral: 0 },
        ],
      },
    },
  ];
}

function createDefaultSocialState(): SocialSaveData {
  const def = createDefaultProfile();
  return {
    activeProfileId: def.id,
    profiles: [def],
    leaderboard: createSeededLeaderboard(),
    trackWorld: createSeededTrackWorld(),
    lastRoomCode: 'SOL-420',
  };
}

function sanitizeSocialState(raw: unknown): SocialSaveData {
  const def = createDefaultSocialState();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const profiles: ArcadeProfile[] = [];
  if (Array.isArray(obj.profiles)) {
    for (const p of obj.profiles.slice(0, 12)) {
      if (!p || typeof p !== 'object') continue;
      const pr = p as Record<string, unknown>;
      const id = typeof pr.id === 'string' && pr.id ? pr.id : `prof_${profiles.length + 1}`;
      const nickname =
        typeof pr.nickname === 'string' && pr.nickname.trim()
          ? pr.nickname.trim().slice(0, 20)
          : 'SOLARIS DRIVER';
      profiles.push({
        id,
        nickname,
        arcadeTag:
          typeof pr.arcadeTag === 'string' && pr.arcadeTag.trim()
            ? pr.arcadeTag.trim().slice(0, 8)
            : '0001',
        avatarId: typeof pr.avatarId === 'string' ? pr.avatarId : 'helmet',
        avatarColor: typeof pr.avatarColor === 'string' ? pr.avatarColor : '#00f0ff',
        customAvatarDataUrl:
          typeof pr.customAvatarDataUrl === 'string' && pr.customAvatarDataUrl.startsWith('data:image/')
            ? pr.customAvatarDataUrl.slice(0, 14000)
            : null,
        racesPlayed: Number.isFinite(pr.racesPlayed) ? Math.max(0, Math.floor(pr.racesPlayed as number)) : 0,
        racesWon: Number.isFinite(pr.racesWon) ? Math.max(0, Math.floor(pr.racesWon as number)) : 0,
        onlineRating: Number.isFinite(pr.onlineRating) ? Math.max(500, Math.floor(pr.onlineRating as number)) : 1200,
        bestScore: Number.isFinite(pr.bestScore) ? Math.max(0, Math.floor(pr.bestScore as number)) : 0,
        friends: Array.isArray(pr.friends)
          ? pr.friends.filter((f): f is string => typeof f === 'string').slice(0, 30)
          : ['CoastalAce', 'ApexGrandpa', 'NeonMina'],
        createdAt: Number.isFinite(pr.createdAt) ? (pr.createdAt as number) : Date.now(),
      });
    }
  }
  if (profiles.length === 0) profiles.push(createDefaultProfile());
  const activeProfileId =
    typeof obj.activeProfileId === 'string' && profiles.some((p) => p.id === obj.activeProfileId)
      ? obj.activeProfileId
      : profiles[0].id;

  const leaderboard: LeaderboardEntry[] = [];
  if (Array.isArray(obj.leaderboard) && obj.leaderboard.length > 0) {
    for (const item of obj.leaderboard.slice(0, 120)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      if (typeof e.nickname !== 'string' || typeof e.mode !== 'string') continue;
      leaderboard.push({
        id: typeof e.id === 'string' ? e.id : `lb_${leaderboard.length}`,
        nickname: e.nickname.slice(0, 22),
        avatarIcon: typeof e.avatarIcon === 'string' ? e.avatarIcon : '🪖',
        avatarColor: typeof e.avatarColor === 'string' ? e.avatarColor : '#00f0ff',
        customAvatarDataUrl:
          typeof e.customAvatarDataUrl === 'string' && e.customAvatarDataUrl.startsWith('data:image/')
            ? e.customAvatarDataUrl.slice(0, 14000)
            : null,
        mode: e.mode as GameMode,
        trackName: typeof e.trackName === 'string' ? e.trackName.slice(0, 28) : 'Solaris Bay',
        timeSec: Number.isFinite(e.timeSec) ? (e.timeSec as number) : 90,
        bestLapSec: Number.isFinite(e.bestLapSec) ? (e.bestLapSec as number) : 30,
        score: Number.isFinite(e.score) ? (e.score as number) : 1000,
        carName: typeof e.carName === 'string' ? e.carName.slice(0, 24) : 'SOLARIS GT',
        isPlayer: Boolean(e.isPlayer),
        isOnline: Boolean(e.isOnline),
        updatedAt: Number.isFinite(e.updatedAt) ? (e.updatedAt as number) : Date.now(),
      });
    }
  } else {
    leaderboard.push(...def.leaderboard);
  }

  const trackWorld: TrackWorldEntry[] = [];
  if (Array.isArray(obj.trackWorld) && obj.trackWorld.length > 0) {
    for (const item of obj.trackWorld.slice(0, 32)) {
      if (!item || typeof item !== 'object') continue;
      const t = item as Record<string, unknown>;
      if (typeof t.name !== 'string') continue;
      trackWorld.push({
        id: typeof t.id === 'string' ? t.id : `tw_${trackWorld.length}`,
        name: t.name.slice(0, 28),
        creatorName: typeof t.creatorName === 'string' ? t.creatorName.slice(0, 20) : 'Community',
        creatorAvatar: typeof t.creatorAvatar === 'string' ? t.creatorAvatar : '🏁',
        creatorColor: typeof t.creatorColor === 'string' ? t.creatorColor : '#00f0ff',
        description: typeof t.description === 'string' ? t.description.slice(0, 110) : 'Custom coastal circuit.',
        tag:
          t.tag === 'Stunts' ||
          t.tag === 'Drift' ||
          t.tag === 'Speed' ||
          t.tag === 'Night' ||
          t.tag === 'Off-Road' ||
          t.tag === 'Technical'
            ? t.tag
            : 'Speed',
        plays: Number.isFinite(t.plays) ? Math.max(0, Math.floor(t.plays as number)) : 1,
        ratingSum: Number.isFinite(t.ratingSum) ? Math.max(0, t.ratingSum as number) : 4.5,
        ratingCount: Number.isFinite(t.ratingCount) ? Math.max(1, Math.floor(t.ratingCount as number)) : 1,
        playerRating:
          typeof t.playerRating === 'number' && t.playerRating >= 1 && t.playerRating <= 5
            ? Math.round(t.playerRating)
            : undefined,
        isPlayerCreated: Boolean(t.isPlayerCreated),
        createdAt: Number.isFinite(t.createdAt) ? (t.createdAt as number) : Date.now(),
        config: sanitizeCustomTrack(t.config),
      });
    }
  } else {
    trackWorld.push(...def.trackWorld);
  }

  return {
    activeProfileId,
    profiles,
    leaderboard,
    trackWorld,
    lastRoomCode: typeof obj.lastRoomCode === 'string' && obj.lastRoomCode ? obj.lastRoomCode.slice(0, 12) : 'SOL-420',
  };
}

export class SocialManager {
  public data: SocialSaveData = createDefaultSocialState();
  public lobbyRivals: OnlineRivalSlot[] = [];
  public currentRoomCode = 'SOL-420';
  public hotSeat: HotSeatState = {
    active: false,
    currentTurn: 1,
    p1Name: 'PLAYER 1',
    p2Name: 'PLAYER 2',
    p1Time: null,
    p1Score: null,
    p2Time: null,
    p2Score: null,
  };

  public async load(): Promise<void> {
    try {
      const storage = window.pillowfort?.storage;
      if (storage && typeof storage.get === 'function') {
        const raw = await Promise.race([
          storage.get<SocialSaveData>(SOCIAL_KEY, undefined),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 400)),
        ]);
        if (raw) {
          this.data = sanitizeSocialState(raw);
          this.currentRoomCode = this.data.lastRoomCode;
          return;
        }
      }
    } catch {
      // Fallback below
    }

    try {
      const rawStr = window.localStorage.getItem(SOCIAL_KEY);
      if (rawStr) {
        this.data = sanitizeSocialState(JSON.parse(rawStr));
        this.currentRoomCode = this.data.lastRoomCode;
        return;
      }
    } catch {
      const mem = memorySocialStore.get(SOCIAL_KEY);
      if (mem) {
        try {
          this.data = sanitizeSocialState(JSON.parse(mem));
          return;
        } catch {
          // ignore
        }
      }
    }
    this.data = createDefaultSocialState();
    this.generateOnlineLobby('SOL-420');
  }

  public save(): void {
    try {
      const storage = window.pillowfort?.storage;
      if (storage && typeof storage.set === 'function') {
        void storage.set(SOCIAL_KEY, this.data);
        return;
      }
    } catch {
      // Fallback below
    }

    const serialized = JSON.stringify(this.data);
    try {
      window.localStorage.setItem(SOCIAL_KEY, serialized);
    } catch {
      memorySocialStore.set(SOCIAL_KEY, serialized);
    }
  }

  public getActiveProfile(): ArcadeProfile {
    return (
      this.data.profiles.find((p) => p.id === this.data.activeProfileId) ||
      this.data.profiles[0]
    );
  }

  public switchProfile(id: string): ArcadeProfile {
    const found = this.data.profiles.find((p) => p.id === id);
    if (found) {
      this.data.activeProfileId = found.id;
      this.save();
      return found;
    }
    return this.getActiveProfile();
  }

  public createProfile(
    nickname: string,
    arcadeTag: string,
    avatarId: string,
    avatarColor: string,
    customAvatarDataUrl: string | null = null
  ): ArcadeProfile {
    const cleanName = nickname.trim().slice(0, 20) || `RACER ${this.data.profiles.length + 1}`;
    const cleanTag = arcadeTag.trim().slice(0, 8) || String(1000 + Math.floor(Math.random() * 8999));
    const prof: ArcadeProfile = {
      id: `prof_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      nickname: cleanName,
      arcadeTag: cleanTag,
      avatarId,
      avatarColor,
      customAvatarDataUrl,
      racesPlayed: 0,
      racesWon: 0,
      onlineRating: 1200,
      bestScore: 0,
      friends: ['CoastalAce', 'ApexGrandpa', 'NeonMina'],
      createdAt: Date.now(),
    };
    this.data.profiles.unshift(prof);
    if (this.data.profiles.length > 10) this.data.profiles.pop();
    this.data.activeProfileId = prof.id;
    this.save();
    return prof;
  }

  public updateActiveProfile(patch: Partial<Pick<ArcadeProfile, 'nickname' | 'arcadeTag' | 'avatarId' | 'avatarColor' | 'customAvatarDataUrl'>>): ArcadeProfile {
    const prof = this.getActiveProfile();
    if (typeof patch.nickname === 'string' && patch.nickname.trim()) {
      prof.nickname = patch.nickname.trim().slice(0, 20);
    }
    if (typeof patch.arcadeTag === 'string' && patch.arcadeTag.trim()) {
      prof.arcadeTag = patch.arcadeTag.trim().slice(0, 8);
    }
    if (typeof patch.avatarId === 'string') prof.avatarId = patch.avatarId;
    if (typeof patch.avatarColor === 'string') prof.avatarColor = patch.avatarColor;
    if (patch.customAvatarDataUrl !== undefined) prof.customAvatarDataUrl = patch.customAvatarDataUrl;
    this.save();
    return prof;
  }

  public deleteProfile(id: string): void {
    if (this.data.profiles.length <= 1) return;
    this.data.profiles = this.data.profiles.filter((p) => p.id !== id);
    if (this.data.activeProfileId === id) {
      this.data.activeProfileId = this.data.profiles[0].id;
    }
    this.save();
  }

  public toggleFriend(nickname: string): boolean {
    const prof = this.getActiveProfile();
    const idx = prof.friends.indexOf(nickname);
    if (idx >= 0) {
      prof.friends.splice(idx, 1);
      this.save();
      return false;
    }
    prof.friends.push(nickname);
    this.save();
    return true;
  }

  public recordRaceResult(
    mode: GameMode,
    trackName: string,
    timeSec: number,
    bestLapSec: number,
    score: number,
    carName: string,
    position: number
  ): { rank: number; ratingDelta: number } {
    const prof = this.getActiveProfile();
    prof.racesPlayed += 1;
    if (position === 1) prof.racesWon += 1;
    if (score > prof.bestScore) prof.bestScore = score;

    let ratingDelta = 0;
    if (mode === 'online_race') {
      ratingDelta = position === 1 ? 35 : position <= 3 ? 18 : position <= 5 ? 4 : -10;
      prof.onlineRating = Math.max(800, prof.onlineRating + ratingDelta);
    }

    const avatar = getPresetAvatar(prof.avatarId);
    const entry: LeaderboardEntry = {
      id: `lb_p_${Date.now()}`,
      nickname: prof.nickname,
      avatarIcon: avatar.icon,
      avatarColor: prof.avatarColor,
      customAvatarDataUrl: prof.customAvatarDataUrl,
      mode,
      trackName,
      timeSec: +timeSec.toFixed(2),
      bestLapSec: +bestLapSec.toFixed(2),
      score: Math.round(score),
      carName,
      isPlayer: true,
      isOnline: mode === 'online_race',
      updatedAt: Date.now(),
    };

    // Keep best entry per (nickname, mode) or add new
    const existingIdx = this.data.leaderboard.findIndex(
      (e) => e.isPlayer && e.nickname === prof.nickname && e.mode === mode
    );
    const isScoreMode = mode === 'drift_challenge' || mode === 'stunt_arena';
    if (existingIdx >= 0) {
      const prev = this.data.leaderboard[existingIdx];
      const better = isScoreMode ? entry.score >= prev.score : entry.timeSec <= prev.timeSec;
      if (better) {
        this.data.leaderboard[existingIdx] = entry;
      }
    } else {
      this.data.leaderboard.push(entry);
    }

    const sorted = this.getLeaderboard(mode, 'global');
    const rank = Math.max(1, sorted.findIndex((e) => e.nickname === prof.nickname && e.isPlayer) + 1);
    this.save();
    return { rank, ratingDelta };
  }

  public getLeaderboard(mode: GameMode | 'all', scope: 'global' | 'friends'): LeaderboardEntry[] {
    const prof = this.getActiveProfile();
    const friendsSet = new Set(prof.friends);
    let list = this.data.leaderboard.filter((e) => {
      if (mode !== 'all' && e.mode !== mode) return false;
      if (scope === 'friends') {
        return e.isPlayer || friendsSet.has(e.nickname);
      }
      return true;
    });
    const isScoreMode = mode === 'drift_challenge' || mode === 'stunt_arena';
    list = [...list].sort((a, b) => (isScoreMode ? b.score - a.score : a.timeSec - b.timeSec));
    return list.slice(0, 20);
  }

  public publishTrack(
    config: CustomTrackConfig,
    description: string,
    tag: TrackWorldEntry['tag']
  ): TrackWorldEntry {
    const prof = this.getActiveProfile();
    const avatar = getPresetAvatar(prof.avatarId);
    const entry: TrackWorldEntry = {
      id: `tw_user_${Date.now()}`,
      name: (config.name || 'My Custom Track').trim().slice(0, 28),
      creatorName: prof.nickname,
      creatorAvatar: avatar.icon,
      creatorColor: prof.avatarColor,
      description: description.trim().slice(0, 110) || 'Custom track created in Track Builder Pro!',
      tag,
      plays: 1,
      ratingSum: 5,
      ratingCount: 1,
      playerRating: 5,
      isPlayerCreated: true,
      createdAt: Date.now(),
      config: sanitizeCustomTrack(config),
    };
    this.data.trackWorld.unshift(entry);
    if (this.data.trackWorld.length > 30) this.data.trackWorld.pop();
    this.save();
    return entry;
  }

  public rateTrack(trackId: string, stars: number): void {
    const clamped = Math.max(1, Math.min(5, Math.round(stars)));
    const trk = this.data.trackWorld.find((t) => t.id === trackId);
    if (!trk) return;
    if (trk.playerRating) {
      trk.ratingSum = trk.ratingSum - trk.playerRating + clamped;
    } else {
      trk.ratingSum += clamped;
      trk.ratingCount += 1;
    }
    trk.playerRating = clamped;
    this.save();
  }

  public incrementTrackPlay(trackId: string): void {
    const trk = this.data.trackWorld.find((t) => t.id === trackId);
    if (!trk) return;
    trk.plays += 1;
    this.save();
  }

  public generateRoomCode(): string {
    const prefixes = ['SOL', 'BAY', 'SUN', 'DRF', 'NEO', 'MAX'];
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const num = 100 + Math.floor(Math.random() * 899);
    return `${p}-${num}`;
  }

  public generateOnlineLobby(roomCode: string): OnlineRivalSlot[] {
    const code = roomCode.trim().toUpperCase().slice(0, 10) || this.generateRoomCode();
    this.currentRoomCode = code;
    this.data.lastRoomCode = code;
    // Deterministic hash from room code so friends get the same grid
    let seed = 0;
    for (let i = 0; i < code.length; i++) {
      seed = (seed * 31 + code.charCodeAt(i)) >>> 0;
    }
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const pool = [...COMMUNITY_RACERS];
    const picked: OnlineRivalSlot[] = [];
    for (let i = 0; i < 7 && pool.length > 0; i++) {
      const idx = Math.floor(nextRand() * pool.length);
      const r = pool.splice(idx, 1)[0];
      const rating = 1050 + Math.floor(nextRand() * 480);
      picked.push({
        id: `online_${i + 1}`,
        nickname: r.name,
        avatarIcon: r.icon,
        avatarColor: r.color,
        region: r.region,
        pingMs: 18 + Math.floor(nextRand() * 68),
        carName: r.car,
        rating,
        ready: true,
        aiSkill: 0.87 + (rating - 1050) / 480 * 0.16,
        primaryHex: r.hex,
        secondaryHex: r.sec,
        neonHex: r.neon,
        cssColor: r.color,
      });
    }
    this.lobbyRivals = picked;
    return picked;
  }
}
