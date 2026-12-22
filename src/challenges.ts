import { AchievementDef } from './types';

export type ChallengeMetric =
  | 'stunts'
  | 'near_misses'
  | 'boost_pads'
  | 'props_smashed'
  | 'overdrive'
  | 'takedowns'
  | 'shortcut_gates'
  | 'clean_blades'
  | 'drift_meters'
  | 'coins_collected';

export interface RaceChallenge {
  id: string;
  title: string;
  metric: ChallengeMetric;
  target: number;
  progress: number;
  reward: number;
  completed: boolean;
  failed?: boolean;
}

interface ChallengeTemplate {
  id: string;
  title: string;
  metric: ChallengeMetric;
  target: number;
  reward: number;
}

const CHALLENGE_POOL: ChallengeTemplate[] = [
  { id: 'c_drift', title: 'Drift 350m in Race', metric: 'drift_meters', target: 350, reward: 85 },
  { id: 'c_stunts', title: 'Land 3 Air Stunts', metric: 'stunts', target: 3, reward: 65 },
  { id: 'c_nearmiss', title: 'Score 5 Near-Misses', metric: 'near_misses', target: 5, reward: 75 },
  { id: 'c_boosts', title: 'Hit 4 Boost Pads', metric: 'boost_pads', target: 4, reward: 55 },
  { id: 'c_props', title: 'Smash 6 Track Props', metric: 'props_smashed', target: 6, reward: 60 },
  { id: 'c_overdrive', title: 'Trigger Nitro Overdrive', metric: 'overdrive', target: 1, reward: 80 },
  { id: 'c_takedown', title: 'Score 2 Rival Takedowns', metric: 'takedowns', target: 2, reward: 95 },
  { id: 'c_shortcut', title: 'Smash 2 Shortcut Gates', metric: 'shortcut_gates', target: 2, reward: 85 },
  { id: 'c_blades', title: 'Finish Without Hazard Hit', metric: 'clean_blades', target: 1, reward: 90 },
  { id: 'c_coins', title: 'Collect 12 Gold Cubes', metric: 'coins_collected', target: 12, reward: 70 },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_win', title: 'COASTAL CHAMPION', icon: '🏆', desc: 'Win your first race' },
  { id: 'speed_demon', title: 'SPEED DEMON', icon: '⚡', desc: 'Hit 290+ KM/H top speed' },
  { id: 'drift_king', title: 'DRIFT KING', icon: '🔥', desc: 'Drift 1,000m total' },
  { id: 'stunt_ace', title: 'STUNT ACE', icon: '✈', desc: 'Land 3+ stunts in one race' },
  { id: 'brawler', title: 'STREET ENFORCER', icon: '💥', desc: 'Score 5 total takedowns' },
  { id: 'architect', title: 'TRACK ARCHITECT', icon: '🛠', desc: 'Save a custom circuit' },
  { id: 'clean_run', title: 'UNTOUCHABLE', icon: '🛡', desc: 'Finish a race with zero hazard hits' },
  { id: 'collector', title: 'GARAGE MOGUL', icon: '🏎', desc: 'Own 3+ sports coupes' },
];

export function generateRaceChallenges(seed: number): RaceChallenge[] {
  const pool = [...CHALLENGE_POOL];
  const picked: RaceChallenge[] = [];
  let s = Math.abs(seed) + 17;
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const idx = s % pool.length;
    const tpl = pool.splice(idx, 1)[0];
    picked.push({
      id: tpl.id,
      title: tpl.title,
      metric: tpl.metric,
      target: tpl.target,
      progress: 0,
      reward: tpl.reward,
      completed: false,
      failed: false,
    });
  }
  return picked;
}
