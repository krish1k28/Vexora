export type TargetPriority = 'first' | 'last' | 'close' | 'strong';
export type TdDifficultyId = 'easy' | 'medium' | 'hard' | 'apex';
export type EnemyShape = 'drone' | 'walker' | 'speeder' | 'heavy';

export interface UpgradeTierDef {
  name: string;
  cost: number;
  desc: string;
  damageAdd?: number;
  damageMult?: number;
  fireRateMult?: number;
  rangeAdd?: number;
  pierceAdd?: number;
  splashAdd?: number;
  detectsCamo?: boolean;
  popsArmored?: boolean;
  slowAdd?: number;
  slowDurAdd?: number;
  dotAdd?: number;
  chainAdd?: number;
  incomeAdd?: number;
  buffRangeAdd?: number;
  buffRateAdd?: number;
  buffCamo?: boolean;
  bossBonusAdd?: number;
  stunDuration?: number;
  deCamo?: boolean;
  brittleBonus?: number;
}

export interface UpgradePathDef {
  label: string;
  tiers: [UpgradeTierDef, UpgradeTierDef, UpgradeTierDef];
}

export interface TowerArchetypeDef {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  role: string;
  cost: number;
  color: number;
  accent: number;
  range: number;
  damage: number;
  fireRate: number;
  pierce: number;
  splashRadius: number;
  detectsCamo: boolean;
  popsArmored: boolean;
  slowFactor: number;
  slowDuration: number;
  dotDamage: number;
  dotDuration: number;
  chainCount: number;
  incomePerWave: number;
  buffRange: number;
  buffRate: number;
  buffCamo: boolean;
  bossBonus: number;
  projSpeed: number;
  projColor: number;
  isRadial?: boolean;
  isBeam?: boolean;
  isSupport?: boolean;
  isEconomy?: boolean;
  paths: [UpgradePathDef, UpgradePathDef, UpgradePathDef];
}

export interface ComputedTowerStats {
  variantName: string;
  damage: number;
  fireRate: number;
  range: number;
  pierce: number;
  splashRadius: number;
  detectsCamo: boolean;
  popsArmored: boolean;
  slowFactor: number;
  slowDuration: number;
  dotDamage: number;
  dotDuration: number;
  chainCount: number;
  incomePerWave: number;
  buffRange: number;
  buffRate: number;
  buffCamo: boolean;
  bossBonus: number;
  stunDuration: number;
  deCamo: boolean;
  brittleBonus: number;
  totalTier: number;
}

export interface RoadTrapDef {
  id: 'emp_spikes' | 'stasis_gel';
  name: string;
  shortName: string;
  icon: string;
  cost: number;
  charges: number;
  damage: number;
  slowFactor: number;
  slowDuration: number;
  splashRadius: number;
  color: number;
  desc: string;
}

export const ROAD_TRAPS: RoadTrapDef[] = [
  {
    id: 'emp_spikes',
    name: 'EMP Spike Strip',
    shortName: 'EMP Spikes',
    icon: '⚡',
    cost: 40,
    charges: 14,
    damage: 18,
    slowFactor: 0,
    slowDuration: 0,
    splashRadius: 0.9,
    color: 0xfacc15,
    desc: 'Place on track: shreds 14 enemies (hits Camo & Armored).',
  },
  {
    id: 'stasis_gel',
    name: 'Stasis Gel Mine',
    shortName: 'Stasis Gel',
    icon: '🧪',
    cost: 55,
    charges: 10,
    damage: 10,
    slowFactor: 0.45,
    slowDuration: 3.4,
    splashRadius: 2.2,
    color: 0x22d3ee,
    desc: 'Place on track: coats nearby enemies in 45% slow gel.',
  },
];

// ============================================================================
// 12 BASE TOWER ARCHETYPES x (1 BASE + 3 PATHS x 3 TIERS) = 120 TOWER VARIANTS
// ============================================================================
export const TOWER_ARCHETYPES: TowerArchetypeDef[] = [
  {
    id: 'sentry',
    name: 'Vanguard Sentry',
    shortName: 'Sentry',
    icon: '🔫',
    role: 'Rapid-fire kinetic defense backbone',
    cost: 150,
    color: 0x38bdf8,
    accent: 0x0ea5e9,
    range: 4.8,
    damage: 12,
    fireRate: 2.1,
    pierce: 1,
    splashRadius: 0,
    detectsCamo: false,
    popsArmored: false,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1,
    projSpeed: 24,
    projColor: 0x7dd3fc,
    paths: [
      {
        label: 'Fire Rate',
        tiers: [
          { name: 'Twin-Linked Rifle', cost: 110, desc: '+45% fire rate', fireRateMult: 1.45 },
          { name: 'Rotary Minigun', cost: 260, desc: '+65% fire rate, +4 dmg', fireRateMult: 1.65, damageAdd: 4 },
          { name: 'Hyper-Gatling Shredder', cost: 680, desc: 'Blazing 2x fire rate & +10 dmg', fireRateMult: 1.9, damageAdd: 10, pierceAdd: 1 },
        ],
      },
      {
        label: 'Armor Pierce',
        tiers: [
          { name: 'Tungsten Rounds', cost: 130, desc: '+10 dmg & +1 pierce', damageAdd: 10, pierceAdd: 1 },
          { name: 'Depleted-Core Shells', cost: 310, desc: 'Pops Armored +18 dmg', damageAdd: 18, popsArmored: true, pierceAdd: 1 },
          { name: 'Juggernaut Rail-Slug', cost: 740, desc: '+48 dmg, +3 pierce, 1.5x vs Boss', damageAdd: 48, pierceAdd: 3, bossBonusAdd: 0.5 },
        ],
      },
      {
        label: 'Recon Optics',
        tiers: [
          { name: 'Extended Optics', cost: 95, desc: '+1.4 range', rangeAdd: 1.4 },
          { name: 'Smart-Tracers', cost: 210, desc: 'Camo Detection +1.0 range', detectsCamo: true, rangeAdd: 1.0, damageAdd: 5 },
          { name: 'Tactical Squad Leader', cost: 560, desc: '+22 dmg, +1.4 range, +35% speed', damageAdd: 22, rangeAdd: 1.4, fireRateMult: 1.35 },
        ],
      },
    ],
  },
  {
    id: 'sniper',
    name: 'Aegis Sniper',
    shortName: 'Sniper',
    icon: '🎯',
    role: 'Map-wide rail rifle for heavy & camo targets',
    cost: 300,
    color: 0x22c55e,
    accent: 0x4ade80,
    range: 28,
    damage: 34,
    fireRate: 0.65,
    pierce: 1,
    splashRadius: 0,
    detectsCamo: false,
    popsArmored: true,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1.2,
    projSpeed: 54,
    projColor: 0x4ade80,
    paths: [
      {
        label: 'Heavy Caliber',
        tiers: [
          { name: 'High-Velocity Barrel', cost: 220, desc: '+32 damage', damageAdd: 32 },
          { name: 'Anti-Materiel Rifle', cost: 520, desc: '+75 dmg & 1.6x vs Boss', damageAdd: 75, bossBonusAdd: 0.6 },
          { name: 'Dreadnought Crippler', cost: 1250, desc: '+170 dmg & stuns tough enemies', damageAdd: 170, stunDuration: 0.65, bossBonusAdd: 0.8 },
        ],
      },
      {
        label: 'Auto-Bolt',
        tiers: [
          { name: 'Semi-Auto Receiver', cost: 200, desc: '+55% fire rate', fireRateMult: 1.55 },
          { name: 'Full-Auto Marksman', cost: 480, desc: '+85% fire rate & +12 dmg', fireRateMult: 1.85, damageAdd: 12 },
          { name: 'Apex Bullet-Storm', cost: 1120, desc: '2.1x fire rate & +28 dmg', fireRateMult: 2.1, damageAdd: 28 },
        ],
      },
      {
        label: 'Thermal Recon',
        tiers: [
          { name: 'Thermal Scope', cost: 160, desc: 'Camo Detection & +14 dmg', detectsCamo: true, damageAdd: 14 },
          { name: 'Shrapnel Rounds', cost: 390, desc: '2.0 splash burst on hit', splashAdd: 2.0, damageAdd: 18 },
          { name: 'Supply Overwatch', cost: 880, desc: '+$140/wave supply drop & +45 dmg', incomeAdd: 140, damageAdd: 45 },
        ],
      },
    ],
  },
  {
    id: 'mortar',
    name: 'Shockwave Mortar',
    shortName: 'Mortar',
    icon: '💣',
    role: 'Heavy splash artillery that shatters armor',
    cost: 380,
    color: 0xf97316,
    accent: 0xfacc15,
    range: 7.4,
    damage: 28,
    fireRate: 0.62,
    pierce: 6,
    splashRadius: 2.3,
    detectsCamo: false,
    popsArmored: true,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1.15,
    projSpeed: 15,
    projColor: 0xf97316,
    paths: [
      {
        label: 'Heavy Shell',
        tiers: [
          { name: 'Bigger Payload', cost: 240, desc: '+20 dmg & +0.7 blast radius', damageAdd: 20, splashAdd: 0.7 },
          { name: 'Thermobaric Shell', cost: 560, desc: '+52 dmg & stuns blast zone', damageAdd: 52, splashAdd: 0.8, stunDuration: 0.45 },
          { name: 'Orbital Siege Cannon', cost: 1380, desc: '+145 dmg, huge 4.8m blast', damageAdd: 145, splashAdd: 1.1, bossBonusAdd: 0.6 },
        ],
      },
      {
        label: 'Barrage',
        tiers: [
          { name: 'Rapid Auto-Loader', cost: 210, desc: '+45% fire rate', fireRateMult: 1.45 },
          { name: 'Cluster Bomblets', cost: 490, desc: '+50% fire rate, +22 dmg, +4 pierce', fireRateMult: 1.5, damageAdd: 22, pierceAdd: 4 },
          { name: 'Shock-Barrage Battery', cost: 1080, desc: '1.75x fire rate & +45 dmg', fireRateMult: 1.75, damageAdd: 45, splashAdd: 0.6 },
        ],
      },
      {
        label: 'Incendiary',
        tiers: [
          { name: 'Napalm Charge', cost: 180, desc: 'Burns targets (14 DPS)', dotAdd: 14, damageAdd: 8 },
          { name: 'Signal Flare', cost: 360, desc: 'Reveals Camo permanently + Camo vision', detectsCamo: true, deCamo: true, dotAdd: 16 },
          { name: 'Fortress Shatterer', cost: 920, desc: '+55 burn DPS & +35% brittle dmg', dotAdd: 55, brittleBonus: 0.35, damageAdd: 35 },
        ],
      },
    ],
  },
  {
    id: 'cryo',
    name: 'Cryo Emitter',
    shortName: 'Cryo',
    icon: '❄️',
    role: 'Radial freeze nova that slows & weakens waves',
    cost: 250,
    color: 0x22d3ee,
    accent: 0xe0f2fe,
    range: 4.1,
    damage: 10,
    fireRate: 0.85,
    pierce: 10,
    splashRadius: 4.1,
    detectsCamo: false,
    popsArmored: false,
    slowFactor: 0.42,
    slowDuration: 2.2,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1,
    projSpeed: 20,
    projColor: 0x67e8f9,
    isRadial: true,
    paths: [
      {
        label: 'Deep Freeze',
        tiers: [
          { name: 'Permafrost Core', cost: 160, desc: '+14% stronger slow & +1s dur', slowAdd: 0.14, slowDurAdd: 1.0 },
          { name: 'Cryo Sub-Zero', cost: 380, desc: 'Hits Camo, +14% slow, +14 dmg', detectsCamo: true, slowAdd: 0.14, damageAdd: 14 },
          { name: 'Absolute Zero Nova', cost: 960, desc: '78% slow, +2.2 range & stuns', slowAdd: 0.1, rangeAdd: 2.2, stunDuration: 0.55, damageAdd: 32 },
        ],
      },
      {
        label: 'Brittle Shards',
        tiers: [
          { name: 'Cryo Shards', cost: 180, desc: '+16 dmg & +30% speed', damageAdd: 16, fireRateMult: 1.3 },
          { name: 'Brittle Armor', cost: 440, desc: 'Chilled foes take +35% dmg, pops Armored', brittleBonus: 0.35, popsArmored: true, damageAdd: 18 },
          { name: 'Shatter-Ice Cannon', cost: 1040, desc: '+65 dmg & +50% brittle vulnerability', damageAdd: 65, brittleBonus: 0.5, fireRateMult: 1.35 },
        ],
      },
      {
        label: 'Arctic Field',
        tiers: [
          { name: 'Wide Chill Field', cost: 150, desc: '+1.3 range', rangeAdd: 1.3 },
          { name: 'Arctic Aura', cost: 350, desc: '+1.4 range & +40% pulse rate', rangeAdd: 1.4, fireRateMult: 1.4, damageAdd: 10 },
          { name: 'Glacial Stasis Fortress', cost: 890, desc: 'Huge 8.4m aura, +38 dmg & 2x pulse', rangeAdd: 1.6, damageAdd: 38, fireRateMult: 1.6 },
        ],
      },
    ],
  },
  {
    id: 'tesla',
    name: 'Pulse Arc Spire',
    shortName: 'Arc Spire',
    icon: '⚡',
    role: 'Chain-lightning pylon tearing through swarms',
    cost: 360,
    color: 0xa855f7,
    accent: 0x38bdf8,
    range: 5.0,
    damage: 20,
    fireRate: 1.25,
    pierce: 1,
    splashRadius: 0,
    detectsCamo: false,
    popsArmored: true,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 3,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1,
    projSpeed: 38,
    projColor: 0xc084fc,
    paths: [
      {
        label: 'Chain Storm',
        tiers: [
          { name: 'High Voltage', cost: 220, desc: '+2 chain jumps & +10 dmg', chainAdd: 2, damageAdd: 10 },
          { name: 'Arc Storm Array', cost: 520, desc: '+3 chains, +22 dmg, +30% speed', chainAdd: 3, damageAdd: 22, fireRateMult: 1.3 },
          { name: 'Tempest Overlord', cost: 1220, desc: '12-target chain storm & +55 dmg', chainAdd: 4, damageAdd: 55, fireRateMult: 1.4 },
        ],
      },
      {
        label: 'EMP Disrupt',
        tiers: [
          { name: 'EMP Disruptor', cost: 190, desc: 'Slows & strips shields (+12 dmg)', slowAdd: 0.25, slowDurAdd: 1.2, damageAdd: 12 },
          { name: 'Ion Lockout', cost: 460, desc: 'Stuns shocked targets + Camo detect', stunDuration: 0.35, detectsCamo: true, damageAdd: 20 },
          { name: 'Ion Lockout Matrix', cost: 1060, desc: 'Heavy EMP stun + 1.6x Boss dmg', stunDuration: 0.55, bossBonusAdd: 0.6, damageAdd: 48 },
        ],
      },
      {
        label: 'Capacitor',
        tiers: [
          { name: 'Capacitor Bank', cost: 180, desc: '+1.2 range & +35% speed', rangeAdd: 1.2, fireRateMult: 1.35 },
          { name: 'Superconductor', cost: 430, desc: '+45% speed & +18 dmg', fireRateMult: 1.45, damageAdd: 18, rangeAdd: 0.8 },
          { name: 'Ball-Lightning Core', cost: 990, desc: '+2.4 splash detonation & +42 dmg', splashAdd: 2.4, damageAdd: 42 },
        ],
      },
    ],
  },
  {
    id: 'laser',
    name: 'Prism Laser Turret',
    shortName: 'Prism',
    icon: '🔴',
    role: 'High-energy precision beam melting heavy armor',
    cost: 480,
    color: 0xf43f5e,
    accent: 0xfb7185,
    range: 5.8,
    damage: 16,
    fireRate: 3.4,
    pierce: 2,
    splashRadius: 0,
    detectsCamo: true,
    popsArmored: true,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1.25,
    projSpeed: 60,
    projColor: 0xf43f5e,
    isBeam: true,
    paths: [
      {
        label: 'Thermal Focus',
        tiers: [
          { name: 'Focused Lens', cost: 260, desc: '+10 beam dmg & +1.0 range', damageAdd: 10, rangeAdd: 1.0 },
          { name: 'Thermal Melt Beam', cost: 640, desc: '+22 dmg & 30 burn DPS', damageAdd: 22, dotAdd: 30, bossBonusAdd: 0.35 },
          { name: 'Solar Incinerator', cost: 1480, desc: '+55 beam dmg & 1.8x Boss shred', damageAdd: 55, dotAdd: 60, bossBonusAdd: 0.6 },
        ],
      },
      {
        label: 'Refraction',
        tiers: [
          { name: 'Split Refraction', cost: 240, desc: 'Beams split to +2 targets', chainAdd: 2, damageAdd: 4 },
          { name: 'Tri-Beam Array', cost: 580, desc: '+3 split beams & +35% speed', chainAdd: 3, fireRateMult: 1.35, damageAdd: 10 },
          { name: 'Prismatic Web', cost: 1320, desc: '6-way laser web & +28 dmg', chainAdd: 3, damageAdd: 28, fireRateMult: 1.35 },
        ],
      },
      {
        label: 'UV Ray',
        tiers: [
          { name: 'Range Amplifier', cost: 200, desc: '+1.8 range & De-Camo', rangeAdd: 1.8, deCamo: true },
          { name: 'Shield-Piercing UV', cost: 490, desc: '+30% brittle dmg & +14 dmg', brittleBonus: 0.3, damageAdd: 14, rangeAdd: 1.2 },
          { name: 'Orbital Death Ray', cost: 1180, desc: '+42 dmg, +2.0 range & +50% speed', damageAdd: 42, rangeAdd: 2.0, fireRateMult: 1.5 },
        ],
      },
    ],
  },
  {
    id: 'flak',
    name: 'Flak Vulcan',
    shortName: 'Flak',
    icon: '⚙️',
    role: '360° radial shrapnel ring for tight bends',
    cost: 270,
    color: 0xeab308,
    accent: 0xfef08a,
    range: 3.8,
    damage: 14,
    fireRate: 1.35,
    pierce: 8,
    splashRadius: 3.8,
    detectsCamo: false,
    popsArmored: false,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1,
    projSpeed: 22,
    projColor: 0xfacc15,
    isRadial: true,
    paths: [
      {
        label: 'Sawblades',
        tiers: [
          { name: 'Dense Shrapnel', cost: 170, desc: '+10 dmg & +4 pierce', damageAdd: 10, pierceAdd: 4 },
          { name: '12-Way Blade Ring', cost: 410, desc: '+22 dmg & pops Armored', damageAdd: 22, popsArmored: true, rangeAdd: 0.6 },
          { name: 'Inferno Sawblade Storm', cost: 980, desc: '+55 dmg & +50% speed', damageAdd: 55, fireRateMult: 1.5, rangeAdd: 0.8 },
        ],
      },
      {
        label: 'Overdrive',
        tiers: [
          { name: 'High-Pressure Vent', cost: 150, desc: '+45% burst rate', fireRateMult: 1.45 },
          { name: 'Rapid Cyclonic Burst', cost: 370, desc: '+60% rate & +12 dmg', fireRateMult: 1.6, damageAdd: 12 },
          { name: 'Overdrive Flak Maelstrom', cost: 920, desc: '2x burst storm & +30 dmg', fireRateMult: 2.0, damageAdd: 30, detectsCamo: true },
        ],
      },
      {
        label: 'Ring of Fire',
        tiers: [
          { name: 'Incendiary Ring', cost: 190, desc: 'Pops Armored + 16 burn DPS', popsArmored: true, dotAdd: 16 },
          { name: 'Superheated Nails', cost: 440, desc: '+22 dmg & +24 burn DPS', damageAdd: 22, dotAdd: 24, rangeAdd: 0.7 },
          { name: 'Ring of Fire Citadel', cost: 1120, desc: 'Blazing 6m fire aura +65 dmg', damageAdd: 65, dotAdd: 50, rangeAdd: 1.4 },
        ],
      },
    ],
  },
  {
    id: 'missile',
    name: 'Missile Silo',
    shortName: 'Missiles',
    icon: '🚀',
    role: 'Anti-armor & Dreadnought Boss killer rockets',
    cost: 440,
    color: 0xef4444,
    accent: 0xf97316,
    range: 7.0,
    damage: 32,
    fireRate: 0.78,
    pierce: 4,
    splashRadius: 2.0,
    detectsCamo: false,
    popsArmored: true,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1.6,
    projSpeed: 20,
    projColor: 0xf87171,
    paths: [
      {
        label: 'Boss Killer',
        tiers: [
          { name: 'Armor-Buster Warhead', cost: 260, desc: '+25 dmg & 2.2x vs Boss', damageAdd: 25, bossBonusAdd: 0.6 },
          { name: 'Dreadnought Maulers', cost: 620, desc: '+65 dmg & 3.0x vs Boss', damageAdd: 65, bossBonusAdd: 0.8 },
          { name: 'Titan-Killer ICBM', cost: 1450, desc: '+160 dmg, 4.0x Boss shred & stun', damageAdd: 160, bossBonusAdd: 1.0, stunDuration: 0.5 },
        ],
      },
      {
        label: 'Swarm Pods',
        tiers: [
          { name: 'Twin Launch Pods', cost: 240, desc: '+50% salvo fire rate', fireRateMult: 1.5 },
          { name: 'Swarm Salvo Array', cost: 560, desc: '+65% rate & +0.9 blast', fireRateMult: 1.65, splashAdd: 0.9, damageAdd: 18 },
          { name: 'Barrage Command Center', cost: 1260, desc: '1.8x missile storm & +50 dmg', fireRateMult: 1.8, damageAdd: 50, splashAdd: 0.8 },
        ],
      },
      {
        label: 'Smart Lock',
        tiers: [
          { name: 'Radar Lock Optics', cost: 180, desc: 'Camo Detection & +1.6 range', detectsCamo: true, rangeAdd: 1.6 },
          { name: 'Frag Warheads', cost: 420, desc: '+1.2 blast radius & +24 dmg', splashAdd: 1.2, damageAdd: 24 },
          { name: 'Smart-Seeker Array', cost: 980, desc: '+3.0 range, +55 dmg & +35% speed', rangeAdd: 3.0, damageAdd: 55, fireRateMult: 1.35 },
        ],
      },
    ],
  },
  {
    id: 'acid',
    name: 'Acid Alchemist',
    shortName: 'Acid',
    icon: '🧪',
    role: 'Corrosive nano-gel melting armor & regen units',
    cost: 290,
    color: 0x84cc16,
    accent: 0xbef264,
    range: 5.0,
    damage: 14,
    fireRate: 1.15,
    pierce: 3,
    splashRadius: 1.5,
    detectsCamo: false,
    popsArmored: true,
    slowFactor: 0.28,
    slowDuration: 2.5,
    dotDamage: 16,
    dotDuration: 3.5,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1.15,
    projSpeed: 19,
    projColor: 0xa3e635,
    paths: [
      {
        label: 'Corrosive',
        tiers: [
          { name: 'Concentrated Acid', cost: 190, desc: '+20 acid DPS & +8 dmg', dotAdd: 20, damageAdd: 8 },
          { name: 'Armor-Melt Solver', cost: 480, desc: '+45 acid DPS & +30% brittle', dotAdd: 45, brittleBonus: 0.3, damageAdd: 18 },
          { name: 'Molecular Liquefier', cost: 1180, desc: '+110 acid DPS, melts bosses', dotAdd: 110, damageAdd: 48, bossBonusAdd: 0.5 },
        ],
      },
      {
        label: 'Splash Hose',
        tiers: [
          { name: 'Splash Vats', cost: 170, desc: '+1.0 splash & +35% rate', splashAdd: 1.0, fireRateMult: 1.35 },
          { name: 'Corrosive Hose', cost: 410, desc: '+55% rate & +1.0 splash', fireRateMult: 1.55, splashAdd: 1.0, damageAdd: 14 },
          { name: 'Bio-Hazard Storm', cost: 980, desc: 'Huge 4.4m acid storm +40 DPS', splashAdd: 0.9, dotAdd: 40, fireRateMult: 1.45, damageAdd: 30 },
        ],
      },
      {
        label: 'Polymer Gel',
        tiers: [
          { name: 'Sticky Polymer', cost: 160, desc: '+18% stronger slow & +1s dur', slowAdd: 0.18, slowDurAdd: 1.2 },
          { name: 'Anti-Regen Toxin', cost: 390, desc: 'Camo detect + 58% slow + De-Camo', detectsCamo: true, deCamo: true, slowAdd: 0.12, damageAdd: 16 },
          { name: 'Total Lockdown Gel', cost: 920, desc: '72% lockdown slow & +40 acid DPS', slowAdd: 0.14, dotAdd: 40, rangeAdd: 1.5 },
        ],
      },
    ],
  },
  {
    id: 'radar',
    name: 'Radar Command',
    shortName: 'Radar',
    icon: '📡',
    role: 'Support beacon boosting range, speed & Camo vision',
    cost: 400,
    color: 0x06b6d4,
    accent: 0x67e8f9,
    range: 5.4,
    damage: 0,
    fireRate: 0,
    pierce: 0,
    splashRadius: 0,
    detectsCamo: true,
    popsArmored: false,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0.12,
    buffRate: 0.12,
    buffCamo: false,
    bossBonus: 1,
    projSpeed: 0,
    projColor: 0x22d3ee,
    isSupport: true,
    paths: [
      {
        label: 'Overclock',
        tiers: [
          { name: 'Range Booster', cost: 240, desc: '+12% ally range & +1.2 aura', buffRangeAdd: 0.12, rangeAdd: 1.2 },
          { name: 'Tactical Uplink', cost: 520, desc: '+20% ally fire rate', buffRateAdd: 0.2, rangeAdd: 0.8 },
          { name: 'Overclock Command Hub', cost: 1180, desc: '+35% ally fire rate & +15% range', buffRateAdd: 0.35, buffRangeAdd: 0.15, rangeAdd: 1.2 },
        ],
      },
      {
        label: 'Intel Scan',
        tiers: [
          { name: 'Radar Scanner', cost: 260, desc: 'Grants Camo Vision to nearby towers', buffCamo: true },
          { name: 'Armor-Breach Telemetry', cost: 560, desc: 'Nearby towers fire +18% faster + wide aura', buffRateAdd: 0.18, rangeAdd: 1.5 },
          { name: 'Aegis Strike Beacon', cost: 1240, desc: '+25% ally rate, +20% range & +$120/wave', buffRateAdd: 0.25, buffRangeAdd: 0.2, incomeAdd: 120 },
        ],
      },
      {
        label: 'Logistics',
        tiers: [
          { name: 'Supply Relay', cost: 220, desc: '+$80 bonus cash per wave', incomeAdd: 80 },
          { name: 'Combat Logistics', cost: 480, desc: '+$160/wave & +10% ally rate', incomeAdd: 160, buffRateAdd: 0.1 },
          { name: 'Vanguard War Room', cost: 1100, desc: '+$320/wave & +20% ally rate', incomeAdd: 320, buffRateAdd: 0.2, buffRangeAdd: 0.12 },
        ],
      },
    ],
  },
  {
    id: 'foundry',
    name: 'Supply Foundry',
    shortName: 'Foundry',
    icon: '🏭',
    role: 'Economy generator producing cash every wave',
    cost: 460,
    color: 0xf59e0b,
    accent: 0xfde047,
    range: 2.5,
    damage: 0,
    fireRate: 0,
    pierce: 0,
    splashRadius: 0,
    detectsCamo: false,
    popsArmored: false,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 110,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1,
    projSpeed: 0,
    projColor: 0xfacc15,
    isEconomy: true,
    paths: [
      {
        label: 'Production',
        tiers: [
          { name: 'Automated Press', cost: 340, desc: '+$95 cash per wave', incomeAdd: 95 },
          { name: 'Alloy Plantation', cost: 720, desc: '+$210 cash per wave', incomeAdd: 210 },
          { name: 'Orbital Mint Complex', cost: 1650, desc: '+$520 cash per wave', incomeAdd: 520 },
        ],
      },
      {
        label: 'Vault Bank',
        tiers: [
          { name: 'Quantum Vault', cost: 360, desc: '+$105 cash per wave', incomeAdd: 105 },
          { name: 'Interest Syndicate', cost: 780, desc: '+$240 cash per wave', incomeAdd: 240 },
          { name: 'Vexora Reserve Core', cost: 1780, desc: '+$580 cash per wave', incomeAdd: 580 },
        ],
      },
      {
        label: 'Trade Hub',
        tiers: [
          { name: 'Market Drone', cost: 320, desc: '+$90 cash per wave', incomeAdd: 90 },
          { name: 'Citadel Trade Hub', cost: 680, desc: '+$195/wave & +10% nearby rate', incomeAdd: 195, buffRateAdd: 0.1, rangeAdd: 2.5 },
          { name: 'Megacorp HQ', cost: 1520, desc: '+$460/wave & +15% nearby rate', incomeAdd: 460, buffRateAdd: 0.15, rangeAdd: 2.0 },
        ],
      },
    ],
  },
  {
    id: 'titan',
    name: 'Vanguard Titan',
    shortName: 'Titan',
    icon: '🤖',
    role: 'Elite super-tower firing hyper-plasma volleys',
    cost: 1650,
    color: 0x6366f1,
    accent: 0xe879f9,
    range: 6.8,
    damage: 42,
    fireRate: 3.2,
    pierce: 3,
    splashRadius: 1.4,
    detectsCamo: true,
    popsArmored: true,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    chainCount: 0,
    incomePerWave: 0,
    buffRange: 0,
    buffRate: 0,
    buffCamo: false,
    bossBonus: 1.4,
    projSpeed: 36,
    projColor: 0xe879f9,
    paths: [
      {
        label: 'Sun Avatar',
        tiers: [
          { name: 'Twin Plasma Arms', cost: 950, desc: '+30 dmg & +45% fire rate', damageAdd: 30, fireRateMult: 1.45 },
          { name: 'Sun-Core Avatar', cost: 2100, desc: '+75 dmg, +2 chains & +40% rate', damageAdd: 75, chainAdd: 2, fireRateMult: 1.4 },
          { name: 'Apex Citadel Sovereign', cost: 4400, desc: '+190 dmg, 2x rate, +4 chains', damageAdd: 190, fireRateMult: 1.8, chainAdd: 4, bossBonusAdd: 0.8 },
        ],
      },
      {
        label: 'Dark Nova',
        tiers: [
          { name: 'Anti-Boss Rail', cost: 980, desc: '+55 dmg & 2.2x Boss dmg', damageAdd: 55, bossBonusAdd: 0.8 },
          { name: 'Dark-Matter Nova', cost: 2250, desc: '+110 dmg, +1.8 blast & stun', damageAdd: 110, splashAdd: 1.8, stunDuration: 0.4 },
          { name: 'Omega Annihilator', cost: 4600, desc: '+260 dmg, 3.4x Boss shred', damageAdd: 260, bossBonusAdd: 1.2, splashAdd: 1.4 },
        ],
      },
      {
        label: 'Omni-Guard',
        tiers: [
          { name: 'Phase-Shift Optics', cost: 820, desc: '+2.4 range & De-Camo', rangeAdd: 2.4, deCamo: true, damageAdd: 22 },
          { name: 'Omni-Range Array', cost: 1850, desc: '+4.0 range & +35% speed', rangeAdd: 4.0, fireRateMult: 1.35, damageAdd: 48 },
          { name: 'Vexora Prime Guardian', cost: 3900, desc: 'Map-wide 16m reach, +140 dmg & +30% ally rate', rangeAdd: 6.0, damageAdd: 140, buffRateAdd: 0.3 },
        ],
      },
    ],
  },
];

export function getTotalTowerVariantCount(): number {
  let total = 0;
  for (const t of TOWER_ARCHETYPES) {
    total += 1; // base tier 0
    for (const p of t.paths) total += p.tiers.length;
  }
  return total; // 12 * 10 = 120 distinct tower variants
}

export function computeTowerStats(
  arch: TowerArchetypeDef,
  tiers: [number, number, number]
): ComputedTowerStats {
  let damage = arch.damage;
  let fireRate = arch.fireRate;
  let range = arch.range;
  let pierce = arch.pierce;
  let splashRadius = arch.splashRadius;
  let detectsCamo = arch.detectsCamo;
  let popsArmored = arch.popsArmored;
  let slowFactor = arch.slowFactor;
  let slowDuration = arch.slowDuration;
  let dotDamage = arch.dotDamage;
  let dotDuration = arch.dotDuration || 3.2;
  let chainCount = arch.chainCount;
  let incomePerWave = arch.incomePerWave;
  let buffRange = arch.buffRange;
  let buffRate = arch.buffRate;
  let buffCamo = arch.buffCamo;
  let bossBonus = arch.bossBonus;
  let stunDuration = 0;
  let deCamo = false;
  let brittleBonus = 0;

  let highestTier = 0;
  let variantName = arch.name;

  for (let p = 0; p < 3; p++) {
    const level = tiers[p];
    for (let i = 0; i < level; i++) {
      const u = arch.paths[p].tiers[i];
      if (u.damageAdd) damage += u.damageAdd;
      if (u.damageMult) damage *= u.damageMult;
      if (u.fireRateMult) fireRate *= u.fireRateMult;
      if (u.rangeAdd) range += u.rangeAdd;
      if (u.pierceAdd) pierce += u.pierceAdd;
      if (u.splashAdd) splashRadius += u.splashAdd;
      if (u.detectsCamo) detectsCamo = true;
      if (u.popsArmored) popsArmored = true;
      if (u.slowAdd) slowFactor = Math.min(0.8, slowFactor + u.slowAdd);
      if (u.slowDurAdd) slowDuration += u.slowDurAdd;
      if (u.dotAdd) dotDamage += u.dotAdd;
      if (u.chainAdd) chainCount += u.chainAdd;
      if (u.incomeAdd) incomePerWave += u.incomeAdd;
      if (u.buffRangeAdd) buffRange += u.buffRangeAdd;
      if (u.buffRateAdd) buffRate += u.buffRateAdd;
      if (u.buffCamo) buffCamo = true;
      if (u.bossBonusAdd) bossBonus += u.bossBonusAdd;
      if (u.stunDuration) stunDuration = Math.max(stunDuration, u.stunDuration);
      if (u.deCamo) deCamo = true;
      if (u.brittleBonus) brittleBonus = Math.max(brittleBonus, u.brittleBonus);

      if (i + 1 >= highestTier) {
        highestTier = i + 1;
        variantName = u.name;
      }
    }
  }

  return {
    variantName,
    damage: Math.round(damage),
    fireRate: Number(fireRate.toFixed(2)),
    range: Number(range.toFixed(2)),
    pierce,
    splashRadius,
    detectsCamo,
    popsArmored,
    slowFactor,
    slowDuration,
    dotDamage,
    dotDuration,
    chainCount,
    incomePerWave,
    buffRange,
    buffRate,
    buffCamo,
    bossBonus,
    stunDuration,
    deCamo,
    brittleBonus,
    totalTier: tiers[0] + tiers[1] + tiers[2],
  };
}

// ============================================================================
// 210 DISTINCT ENEMY VARIANTS (14 CHASSIS CLASSES x 15 ESCALATING TIERS)
// ============================================================================
export interface EnemyVariantDef {
  id: string;
  index: number;
  name: string;
  chassis: string;
  tier: number;
  hp: number;
  shield: number;
  speed: number;
  reward: number;
  leakCost: number;
  armored: boolean;
  camo: boolean;
  regen: number;
  boss: boolean;
  shape: EnemyShape;
  color: number;
  scale: number;
}

interface ChassisBlueprint {
  key: string;
  label: string;
  shape: EnemyShape;
  baseHp: number;
  baseSpeed: number;
  baseColor: number;
  baseScale: number;
  armored?: boolean;
  camo?: boolean;
  regen?: boolean;
  shield?: boolean;
  boss?: boolean;
}

const CHASSIS_BLUEPRINTS: ChassisBlueprint[] = [
  { key: 'scout_drone', label: 'Scout Drone', shape: 'drone', baseHp: 22, baseSpeed: 3.1, baseColor: 0xef4444, baseScale: 0.42 },
  { key: 'striker_bot', label: 'Striker Walker', shape: 'walker', baseHp: 38, baseSpeed: 2.55, baseColor: 0x3b82f6, baseScale: 0.5 },
  { key: 'dart_skiff', label: 'Dart Speeder', shape: 'speeder', baseHp: 26, baseSpeed: 4.25, baseColor: 0xfacc15, baseScale: 0.45 },
  { key: 'aegis_crawler', label: 'Shielded Crawler', shape: 'walker', baseHp: 44, baseSpeed: 2.35, baseColor: 0x38bdf8, baseScale: 0.54, shield: true },
  { key: 'phantom_wisp', label: 'Stealth Infiltrator', shape: 'drone', baseHp: 34, baseSpeed: 3.55, baseColor: 0x64748b, baseScale: 0.44, camo: true },
  { key: 'iron_hulk', label: 'Armored Juggernaut', shape: 'heavy', baseHp: 85, baseSpeed: 1.75, baseColor: 0x94a3b8, baseScale: 0.68, armored: true },
  { key: 'nano_mender', label: 'Nano-Regen Swarm', shape: 'drone', baseHp: 52, baseSpeed: 2.8, baseColor: 0x22c55e, baseScale: 0.48, regen: true },
  { key: 'vortex_raider', label: 'Vortex Raider', shape: 'speeder', baseHp: 64, baseSpeed: 3.7, baseColor: 0xa855f7, baseScale: 0.52, shield: true },
  { key: 'ghost_stalker', label: 'Camo Stalker', shape: 'speeder', baseHp: 58, baseSpeed: 3.85, baseColor: 0x475569, baseScale: 0.5, camo: true, regen: true },
  { key: 'obsidian_ram', label: 'Obsidian Siege Ram', shape: 'heavy', baseHp: 135, baseSpeed: 1.55, baseColor: 0x334155, baseScale: 0.74, armored: true, shield: true },
  { key: 'plasma_hornet', label: 'Plasma Hornet', shape: 'drone', baseHp: 78, baseSpeed: 3.45, baseColor: 0xec4899, baseScale: 0.5, regen: true },
  { key: 'citadel_mech', label: 'Siege Mech', shape: 'heavy', baseHp: 190, baseSpeed: 1.45, baseColor: 0xf97316, baseScale: 0.82, armored: true },
  { key: 'dreadnought', label: 'Iron Dreadnought', shape: 'heavy', baseHp: 560, baseSpeed: 1.05, baseColor: 0xdc2626, baseScale: 1.18, armored: true, shield: true, boss: true },
  { key: 'omega_leviathan', label: 'Omega Leviathan', shape: 'heavy', baseHp: 1180, baseSpeed: 0.92, baseColor: 0x9333ea, baseScale: 1.38, armored: true, shield: true, regen: true, boss: true },
];

const TIER_PREFIXES = [
  'Mk.I', 'Mk.II', 'Mk.III', 'Reinforced', 'Tactical',
  'Hardened', 'Veteran', 'Elite', 'Overclocked', 'Vanguard',
  'Hyper', 'Apex', 'Titan', 'Sovereign', 'Omega',
];

function tintHex(hex: number, tierIdx: number): number {
  const r = Math.min(255, ((hex >> 16) & 255) + tierIdx * 4);
  const g = Math.min(255, ((hex >> 8) & 255) + (tierIdx % 3) * 10);
  const b = Math.min(255, (hex & 255) + Math.floor(tierIdx * 3.5));
  return (r << 16) | (g << 8) | b;
}

export const ENEMY_VARIANTS: EnemyVariantDef[] = (() => {
  const list: EnemyVariantDef[] = [];
  let idx = 0;
  for (let t = 0; t < TIER_PREFIXES.length; t++) {
    const hpMult = Math.pow(1.38, t);
    const speedMult = 1 + t * 0.04;
    for (const bp of CHASSIS_BLUEPRINTS) {
      idx += 1;
      const hp = Math.round(bp.baseHp * 1.25 * hpMult);
      const shield = bp.shield ? Math.round(hp * 0.5) : 0;
      const regen = bp.regen ? Math.max(4, Math.round(hp * 0.065)) : 0;
      const reward = Math.max(3, Math.round((bp.boss ? 65 : 5) + Math.sqrt(hp) * 0.52));
      const leakCost = bp.boss ? 35 : bp.armored ? 6 : 2;
      list.push({
        id: `${bp.key}_t${t + 1}`,
        index: idx,
        name: `${TIER_PREFIXES[t]} ${bp.label}`,
        chassis: bp.key,
        tier: t + 1,
        hp,
        shield,
        speed: Number((bp.baseSpeed * speedMult).toFixed(2)),
        reward,
        leakCost,
        armored: Boolean(bp.armored || (t >= 7 && bp.shape === 'heavy')),
        camo: Boolean(bp.camo),
        regen,
        boss: Boolean(bp.boss),
        shape: bp.shape,
        color: tintHex(bp.baseColor, t),
        scale: Number((bp.baseScale * (1 + t * 0.018)).toFixed(2)),
      });
    }
  }
  return list; // 14 * 15 = 210 distinct enemy variants
})();

export function getEnemyVariant(chassis: string, tier: number): EnemyVariantDef {
  const clampedTier = Math.max(1, Math.min(15, Math.round(tier)));
  return (
    ENEMY_VARIANTS.find((e) => e.chassis === chassis && e.tier === clampedTier) ??
    ENEMY_VARIANTS[0]
  );
}

// ============================================================================
// 6 DISTINCT 3D MAPS & 4 BALANCED DIFFICULTY LEVELS
// ============================================================================
export interface TdMapDef {
  id: string;
  name: string;
  rating: 'Easy' | 'Medium' | 'Hard' | 'Expert';
  desc: string;
  groundColor: number;
  roadColor: number;
  borderColor: number;
  accentColor: number;
  waypoints: [number, number][];
}

export const TD_MAPS: TdMapDef[] = [
  {
    id: 'iron_switchback',
    name: 'Iron Switchback',
    rating: 'Easy',
    desc: 'Winding S-curve fortress canyon with wide central kill-zones.',
    groundColor: 0x3b587a,
    roadColor: 0x475569,
    borderColor: 0x38bdf8,
    accentColor: 0x38bdf8,
    waypoints: [
      [-13.5, -6.5],
      [-3.0, -6.5],
      [-3.0, -1.5],
      [-10.0, -1.5],
      [-10.0, 5.5],
      [2.5, 5.5],
      [2.5, -5.0],
      [9.5, -5.0],
      [9.5, 4.5],
      [13.5, 4.5],
    ],
  },
  {
    id: 'twin_spire_loop',
    name: 'Twin Spire Loop',
    rating: 'Easy',
    desc: 'Double hairpin loop maximizing tower uptime on every bend.',
    groundColor: 0x266351,
    roadColor: 0x425954,
    borderColor: 0x22c55e,
    accentColor: 0x4ade80,
    waypoints: [
      [-13.5, 0],
      [-6.5, 0],
      [-6.5, -6.8],
      [0.5, -6.8],
      [0.5, 6.2],
      [-6.5, 6.2],
      [-6.5, 2.2],
      [7.0, 2.2],
      [7.0, -5.5],
      [13.5, -5.5],
    ],
  },
  {
    id: 'citadel_crossroads',
    name: 'Citadel Crossroads',
    rating: 'Medium',
    desc: 'Intersecting tactical plaza with a prized central turret island.',
    groundColor: 0x453b7a,
    roadColor: 0x4c4770,
    borderColor: 0xa855f7,
    accentColor: 0xc084fc,
    waypoints: [
      [-13.5, -6.0],
      [7.5, -6.0],
      [7.5, 5.8],
      [-7.5, 5.8],
      [-7.5, -1.0],
      [13.5, -1.0],
    ],
  },
  {
    id: 'magma_ravine',
    name: 'Magma Ravine',
    rating: 'Medium',
    desc: 'Volcanic obsidian ridge with tight zig-zag chokepoints.',
    groundColor: 0x6b352d,
    roadColor: 0x573734,
    borderColor: 0xf97316,
    accentColor: 0xfb923c,
    waypoints: [
      [-13.5, 6.2],
      [-7.0, 6.2],
      [-7.0, -5.8],
      [-0.5, -5.8],
      [-0.5, 5.8],
      [6.0, 5.8],
      [6.0, -5.8],
      [13.5, -5.8],
    ],
  },
  {
    id: 'cryo_glacier',
    name: 'Cryo Glacier Trench',
    rating: 'Hard',
    desc: 'High-speed frozen corridor with compact defensive pockets.',
    groundColor: 0x265c87,
    roadColor: 0x3b6587,
    borderColor: 0x22d3ee,
    accentColor: 0x7dd3fc,
    waypoints: [
      [-13.5, -4.5],
      [-2.0, -4.5],
      [2.0, 3.8],
      [8.5, -3.8],
      [13.5, 2.5],
    ],
  },
  {
    id: 'omega_nexus',
    name: 'Omega Nexus',
    rating: 'Expert',
    desc: 'Short, high-pressure cyber-fortress sprint for Apex commanders.',
    groundColor: 0x462869,
    roadColor: 0x472d66,
    borderColor: 0xf43f5e,
    accentColor: 0xe879f9,
    waypoints: [
      [-13.5, 0.0],
      [-4.0, -5.2],
      [4.0, 5.2],
      [13.5, 0.0],
    ],
  },
];

export interface TdDifficultyDef {
  id: TdDifficultyId;
  label: string;
  lives: number;
  startCash: number;
  costMult: number;
  hpMult: number;
  speedMult: number;
  targetWaves: number;
  coinMult: number;
}

export const TD_DIFFICULTIES: Record<TdDifficultyId, TdDifficultyDef> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    lives: 120,
    startCash: 430,
    costMult: 0.92,
    hpMult: 1.0,
    speedMult: 1.0,
    targetWaves: 30,
    coinMult: 0.75,
  },
  medium: {
    id: 'medium',
    label: 'Normal',
    lives: 75,
    startCash: 360,
    costMult: 1.08,
    hpMult: 1.42,
    speedMult: 1.12,
    targetWaves: 40,
    coinMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    lives: 35,
    startCash: 320,
    costMult: 1.22,
    hpMult: 1.92,
    speedMult: 1.24,
    targetWaves: 50,
    coinMult: 1.35,
  },
  apex: {
    id: 'apex',
    label: 'Extreme (1-Life)',
    lives: 1,
    startCash: 340,
    costMult: 1.35,
    hpMult: 2.65,
    speedMult: 1.38,
    targetWaves: 60,
    coinMult: 1.75,
  },
};

export interface WaveSpawnGroup {
  variant: EnemyVariantDef;
  count: number;
  interval: number;
  delay: number;
}

export interface WavePlan {
  wave: number;
  groups: WaveSpawnGroup[];
  clearBonus: number;
  previewText: string;
  tags: string[];
}

export function generateWavePlan(wave: number): WavePlan {
  const tier = Math.min(15, Math.max(1, Math.floor((wave - 1) / 2.6) + 1));
  const groups: WaveSpawnGroup[] = [];
  const tags = new Set<string>();

  if (wave === 1) {
    groups.push({ variant: getEnemyVariant('scout_drone', 1), count: 14, interval: 0.56, delay: 0 });
    groups.push({ variant: getEnemyVariant('striker_bot', 1), count: 4, interval: 0.78, delay: 3.2 });
  } else if (wave === 2) {
    groups.push({ variant: getEnemyVariant('scout_drone', 1), count: 16, interval: 0.45, delay: 0 });
    groups.push({ variant: getEnemyVariant('dart_skiff', 1), count: 8, interval: 0.48, delay: 2.2 });
  } else if (wave === 3) {
    groups.push({ variant: getEnemyVariant('striker_bot', 2), count: 14, interval: 0.48, delay: 0 });
    groups.push({ variant: getEnemyVariant('aegis_crawler', 1), count: 7, interval: 0.7, delay: 2.0 });
    tags.add('SHIELD');
  } else if (wave === 4) {
    groups.push({ variant: getEnemyVariant('dart_skiff', 2), count: 18, interval: 0.34, delay: 0 });
    groups.push({ variant: getEnemyVariant('iron_hulk', 1), count: 5, interval: 0.95, delay: 1.8 });
    tags.add('ARMORED');
  } else if (wave === 5) {
    groups.push({ variant: getEnemyVariant('striker_bot', 2), count: 18, interval: 0.36, delay: 0 });
    groups.push({ variant: getEnemyVariant('phantom_wisp', 2), count: 10, interval: 0.46, delay: 1.6 });
    groups.push({ variant: getEnemyVariant('iron_hulk', 2), count: 4, interval: 1.0, delay: 3.0 });
    tags.add('CAMO');
    tags.add('ARMORED');
  } else {
    // Relentless escalating procedural waves using all 210 enemy variants
    const baseCount = Math.min(54, 14 + Math.floor(wave * 1.45));
    const speedInterval = Math.max(0.11, 0.44 - wave * 0.0085);

    // Primary vanguard pack
    const mainChassis = wave % 3 === 0 ? 'dart_skiff' : wave % 2 === 0 ? 'striker_bot' : 'scout_drone';
    groups.push({
      variant: getEnemyVariant(mainChassis, tier),
      count: baseCount,
      interval: speedInterval,
      delay: 0,
    });

    // Combined-arms specialized threats
    if (wave >= 6) {
      const v = getEnemyVariant(wave >= 14 ? 'vortex_raider' : 'aegis_crawler', tier);
      groups.push({ variant: v, count: Math.min(28, 7 + Math.floor(wave * 0.55)), interval: speedInterval * 0.98, delay: 1.4 });
      tags.add('SHIELD');
    }
    if (wave >= 6 && (wave % 2 === 1 || wave >= 12)) {
      const v = getEnemyVariant(wave >= 16 ? 'ghost_stalker' : 'phantom_wisp', tier);
      groups.push({ variant: v, count: Math.min(26, 7 + Math.floor(wave * 0.48)), interval: speedInterval * 0.85, delay: 2.0 });
      tags.add('CAMO');
    }
    if (wave >= 6 && (wave % 2 === 0 || wave >= 11)) {
      const v = getEnemyVariant(wave >= 20 ? 'citadel_mech' : wave >= 12 ? 'obsidian_ram' : 'iron_hulk', tier);
      groups.push({ variant: v, count: Math.min(22, 4 + Math.floor(wave * 0.42)), interval: Math.max(0.24, 0.78 - wave * 0.014), delay: 1.8 });
      tags.add('ARMORED');
    }
    if (wave >= 7 && (wave % 3 === 0 || wave >= 15)) {
      const v = getEnemyVariant(wave >= 15 ? 'plasma_hornet' : 'nano_mender', tier);
      groups.push({ variant: v, count: Math.min(28, 8 + Math.floor(wave * 0.5)), interval: speedInterval * 0.95, delay: 2.4 });
      tags.add('REGEN');
    }
    // Early Siege Boss on Wave 8, then Dreadnought / Omega Leviathan Bosses every 5 waves starting at Wave 10
    if (wave === 8 || (wave >= 10 && wave % 5 === 0)) {
      const isOmega = wave >= 20 && wave % 10 === 0;
      const bossTier = Math.min(15, Math.max(1, Math.floor(wave / 4)));
      const bossVar = getEnemyVariant(isOmega ? 'omega_leviathan' : 'dreadnought', bossTier);
      const bossCount = isOmega ? Math.min(6, Math.max(1, Math.floor(wave / 15))) : Math.min(8, Math.max(1, Math.floor(wave / 8)));
      groups.push({
        variant: bossVar,
        count: Math.max(1, bossCount),
        interval: 2.0,
        delay: 2.8,
      });
      tags.add('BOSS');
    }
  }

  const totalEnemies = groups.reduce((s, g) => s + g.count, 0);
  const tagArr = Array.from(tags);
  const clearBonus = 55 + wave * 9;
  const previewText = `W${wave}: ${totalEnemies} foes${tagArr.length ? ` [${tagArr.join(' · ')}]` : ''}`;

  return {
    wave,
    groups,
    clearBonus,
    previewText,
    tags: tagArr,
  };
}
