import { GameMutatorId, GameSpecificFeatureDef, PowerUpId } from './types';

export interface UniversalFeatureSummary {
  id: string;
  category: 'gameplay' | 'visuals' | 'performance';
  icon: string;
  name: string;
}

/**
 * 44 Universal Features active across ALL 25 Vexora 3D games + 6 Game-Specific
 * Signature Features per game = 50+ Real, Interactive Features in EVERY game.
 */
export const UNIVERSAL_44_FEATURES: UniversalFeatureSummary[] = [
  // Gameplay & Combat (18)
  { id: 'u_combo', category: 'gameplay', icon: '🔥', name: '1x-10x Combo Streak Multiplier' },
  { id: 'u_overdrive', category: 'gameplay', icon: '⚡', name: 'Overdrive Fury Gauge & Surge' },
  { id: 'u_slowmo', category: 'gameplay', icon: '⏱️', name: 'Chrono Slow-Mo Bullet Time' },
  { id: 'u_hyperpulse', category: 'gameplay', icon: '💥', name: 'Hyper-Pulse 3D Shockwave' },
  { id: 'u_shield', category: 'gameplay', icon: '🛡️', name: 'Aegis Energy Shield Toggle' },
  { id: 'u_magnet', category: 'gameplay', icon: '🧲', name: 'Coin Magnet Field' },
  { id: 'u_double_score', category: 'gameplay', icon: '2️⃣', name: '2x Score Surge Booster' },
  { id: 'u_crits', category: 'gameplay', icon: '✨', name: 'Lucky 2x Golden Crit Rolls' },
  { id: 'u_fever', category: 'gameplay', icon: '🌈', name: 'Fever Rush Rainbow State' },
  { id: 'u_second_wind', category: 'gameplay', icon: '💫', name: 'Second Wind Auto-Revive' },
  { id: 'u_powerups', category: 'gameplay', icon: '🎁', name: '5 Live Activatable Power-Ups' },
  { id: 'u_missions', category: 'gameplay', icon: '🎯', name: '5 Live Match Coin Missions' },
  { id: 'u_mutators', category: 'gameplay', icon: '🎛️', name: '6 Gameplay Mutator Modifiers' },
  { id: 'u_rival_pace', category: 'gameplay', icon: '🏁', name: 'Live AI Rival Pace Tracker' },
  { id: 'u_callouts', category: 'gameplay', icon: '📣', name: 'Dynamic Streak Announcer' },
  { id: 'u_photo_mode', category: 'gameplay', icon: '📸', name: 'Instant 3D Photo Mode & PNG Snap' },
  { id: 'u_hotkeys', category: 'gameplay', icon: '⌨️', name: 'Pro Hotkeys (Q/X/Z/V/F/P)' },
  { id: 'u_telemetry', category: 'gameplay', icon: '📈', name: 'Live Session Stats & Telemetry' },

  // Visuals, Camera & Customization (16)
  { id: 'u_weather', category: 'visuals', icon: '🌦️', name: '6 Dynamic 3D Weather Presets' },
  { id: 'u_tod', category: 'visuals', icon: '🌅', name: '6 Time-of-Day PBR Lighting Rig' },
  { id: 'u_camera', category: 'visuals', icon: '🎥', name: '5 Live 3D Camera Angles' },
  { id: 'u_fov', category: 'visuals', icon: '🔭', name: 'Dynamic Camera FOV Slider' },
  { id: 'u_shake', category: 'visuals', icon: '📳', name: 'Camera Shake Intensity Control' },
  { id: 'u_filters', category: 'visuals', icon: '🎞️', name: '6 Zero-Lag Visual Post Filters' },
  { id: 'u_skins', category: 'visuals', icon: '🎨', name: '8 PBR Metallic Player Skins' },
  { id: 'u_trails', category: 'visuals', icon: '☄️', name: '5 Instanced 3D Aura Trails' },
  { id: 'u_rim', category: 'visuals', icon: '💡', name: 'Dynamic Rim Light Toggle' },
  { id: 'u_instanced_fx', category: 'visuals', icon: '⚡', name: 'Instanced Zero-Lag 3D Particles' },
  { id: 'u_pbr_tex', category: 'visuals', icon: '🪨', name: 'Procedural Cached PBR Textures' },
  { id: 'u_quick_reset', category: 'visuals', icon: '↻', name: 'Instant Zero-Reload Rematch' },
  { id: 'u_theater', category: 'visuals', icon: '⛶', name: 'Theater Fullscreen Stage' },
  { id: 'u_zen_hud', category: 'visuals', icon: '🧘', name: 'Minimalist Zen HUD Mode' },
  { id: 'u_colorblind', category: 'visuals', icon: '👁️', name: 'High-Contrast Visual Mode' },
  { id: 'u_ambient', category: 'visuals', icon: '🌌', name: 'Ambient 3D Starfield Motes' },

  // Performance, Audio, Controls & Meta (10)
  { id: 'u_quality', category: 'performance', icon: '🚀', name: '5 Graphics Tiers (inc. Turbo 0-Lag)' },
  { id: 'u_drs', category: 'performance', icon: '⚡', name: 'Adaptive Auto-DRS FPS Governor' },
  { id: 'u_perf_hud', category: 'performance', icon: '📊', name: 'Live FPS / Draw-Call / Tri Monitor' },
  { id: 'u_particles', category: 'performance', icon: '✨', name: 'Particle Budget Scaler' },
  { id: 'u_bgm', category: 'performance', icon: '🎵', name: '4-Mood Procedural Synth BGM' },
  { id: 'u_sfx', category: 'performance', icon: '🔊', name: 'Pitch-Scaled WebAudio SFX' },
  { id: 'u_mobile', category: 'performance', icon: '📱', name: 'Touch Gamepad & Haptic Pulse' },
  { id: 'u_gamepad', category: 'performance', icon: '🎮', name: 'Hardware Gamepad Support' },
  { id: 'u_leaderboard', category: 'performance', icon: '🏆', name: 'Per-Game Ranked Leaderboard' },
  { id: 'u_ai_coach', category: 'performance', icon: '🤖', name: 'Vexora AI Strategy Coach' },
];

export const MUTATOR_DEFS: { id: GameMutatorId; icon: string; name: string; desc: string }[] = [
  { id: 'turbo_pace', icon: '⚡', name: 'Turbo Pace', desc: '1.35x game speed & +25% bonus coins' },
  { id: 'zen_pace', icon: '🧘', name: 'Zen Flow', desc: '0.78x relaxed pace for chill runs' },
  { id: 'glass_cannon', icon: '💎', name: 'Glass Cannon', desc: '+50% score multiplier, high stakes' },
  { id: 'low_grav', icon: '🌙', name: 'Low Gravity FX', desc: 'Floaty zero-G particle physics' },
  { id: 'mirror_fx', icon: '🪞', name: 'Mirror Arena', desc: 'Flips viewport horizontally for a twist' },
  { id: 'hardcore_ai', icon: '🔥', name: 'Apex Overclock', desc: 'Boosts rival pressure & coin payout' },
];

export const POWERUP_DEFS: { id: PowerUpId; icon: string; name: string; desc: string; color: string }[] = [
  { id: 'turbo_core', icon: '🚀', name: 'Turbo Core', desc: '5s speed & overdrive burst', color: '#38bdf8' },
  { id: 'magnet_surge', icon: '🧲', name: 'Magnet Surge', desc: '10s coin magnet & +15 coins', color: '#facc15' },
  { id: 'time_freeze', icon: '❄️', name: 'Time Freeze', desc: '4s Chrono slow-motion field', color: '#22d3ee' },
  { id: 'nova_bomb', icon: '💥', name: 'Nova Blast', desc: 'Massive 3D shockwave + bonus', color: '#f43f5e' },
  { id: 'gold_rush', icon: '🪙', name: 'Gold Rush', desc: '10s 2x Score & Golden Crits', color: '#f59e0b' },
];

/**
 * 6 Unique, Interactive Game-Specific Signature Features for EVERY ONE of the 25 Games.
 */
export const GAME_SPECIFIC_FEATURES: Record<string, GameSpecificFeatureDef[]> = {
  'blocky-drift-speedway': [
    { id: 'gs_nitro', icon: '🔥', name: 'Instant Nitrous Surge', desc: 'Fires full Nitrous boost on the circuit', kind: 'action', color: '#00f0ff' },
    { id: 'gs_stunt', icon: '🌀', name: 'Launch Aerial Stunt', desc: 'Triggers a mid-air barrel roll stunt', kind: 'action', color: '#f59e0b' },
    { id: 'gs_homing', icon: '🧱', name: 'Equip Homing Brick', desc: 'Loads a tracking Homing Brick pickup', kind: 'action', color: '#f43f5e' },
    { id: 'gs_radio', icon: '📻', name: 'Cycle Coastal Radio', desc: 'Switches live arcade synth radio station', kind: 'action', color: '#a855f7' },
    { id: 'gs_garage', icon: '🔧', name: 'Open 3D Car Garage', desc: 'Jump straight into coupe customization', kind: 'action', color: '#22c55e' },
    { id: 'gs_builder', icon: '🛣️', name: 'Open 3D Track Builder', desc: 'Design custom gravity-defying circuits', kind: 'action', color: '#38bdf8' },
  ],
  'neon-cube-runner-3d': [
    { id: 'gs_phase', icon: '⚡', name: 'Phase-Shift Surge', desc: 'Activates hyper-speed lane phase aura', kind: 'action', color: '#38bdf8' },
    { id: 'gs_emp_lanes', icon: '💥', name: 'Laser Barrier EMP', desc: 'Sends shockwave clearing lane hazards', kind: 'action', color: '#f43f5e' },
    { id: 'gs_drone_jam', icon: '📡', name: 'Rival Drone Jammer', desc: 'Slows the crimson AI pace drone', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_hover_cam', icon: '🎥', name: 'Low-Slung Chase Cam', desc: 'Drops camera closer to cyber asphalt', kind: 'toggle', color: '#22d3ee' },
    { id: 'gs_neon_over', icon: '🌈', name: 'Cyber Grid Overglow', desc: 'Supercharges neon lane reflections', kind: 'toggle', color: '#ec4899' },
    { id: 'gs_orb_rain', icon: '🪙', name: 'Energy Cube Jackpot', desc: 'Triggers bonus energy coin burst', kind: 'action', color: '#facc15' },
  ],
  'sky-hopper-3d': [
    { id: 'gs_jetpack', icon: '🚀', name: 'Sky-Jet Super Bounce', desc: 'Launches an instant upward boost impulse', kind: 'action', color: '#22d3ee' },
    { id: 'gs_cloud_net', icon: '☁️', name: 'Cloud Safety Cushion', desc: 'Activates Aegis cushion on falls', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_feather', icon: '🪶', name: 'Feather Fall Glider', desc: 'Enables low-gravity slow descent feel', kind: 'toggle', color: '#facc15' },
    { id: 'gs_prism_glow', icon: '💎', name: 'Prism Island Beacon', desc: 'Enhances landing pad contrast & rim light', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_bot_race', icon: '🤖', name: 'Sky-Bot Pace Pulse', desc: 'Triggers rival altitude bonus burst', kind: 'action', color: '#f43f5e' },
    { id: 'gs_altitude', icon: '🏆', name: 'Summit Coin Surge', desc: 'Awards altitude explorer coin drop', kind: 'action', color: '#4ade80' },
  ],
  'orbital-blaster-3d': [
    { id: 'gs_overcharge', icon: '🔫', name: 'Twin Plasma Overcharge', desc: 'Ignites Overdrive rapid-fire aura', kind: 'action', color: '#f43f5e' },
    { id: 'gs_barrel', icon: '🌀', name: 'Deflector Barrel Roll', desc: 'Activates Aegis hull shield barrier', kind: 'action', color: '#38bdf8' },
    { id: 'gs_emp_nova', icon: '💥', name: 'Orbital EMP Nova', desc: 'Detonates space-wide shockwave burst', kind: 'action', color: '#a855f7' },
    { id: 'gs_lock_on', icon: '🎯', name: 'Crystal Core Highlighter', desc: 'High-contrast targeting filter for cores', kind: 'toggle', color: '#facc15' },
    { id: 'gs_warp_stars', icon: '🌌', name: 'Hyperspace Starfield', desc: 'Toggles deep-space ambient warp motes', kind: 'toggle', color: '#60a5fa' },
    { id: 'gs_salvage', icon: '🪙', name: 'Asteroid Salvage Beam', desc: 'Activates coin magnet for debris', kind: 'action', color: '#22c55e' },
  ],
  'pixel-dungeon-dash': [
    { id: 'gs_shadow_step', icon: '👤', name: 'Shadow-Step Blink', desc: 'Triggers brief invulnerable dash aura', kind: 'action', color: '#a855f7' },
    { id: 'gs_torch_flare', icon: '🔥', name: 'Vault Torch Flare', desc: 'Switches to warm golden torch lighting', kind: 'toggle', color: '#f97316' },
    { id: 'gs_chest_radar', icon: '🧭', name: 'Gold Chest Magnet', desc: 'Pulls vault coin bonuses automatically', kind: 'action', color: '#facc15' },
    { id: 'gs_frost_rune', icon: '❄️', name: 'Sentinel Frost Rune', desc: 'Slows chasing dungeon slimes & guards', kind: 'action', color: '#38bdf8' },
    { id: 'gs_ward', icon: '🛡️', name: 'Paladin Aegis Ward', desc: 'Activates protective dungeon rune shield', kind: 'toggle', color: '#4ade80' },
    { id: 'gs_dungeon_cam', icon: '🎥', name: 'Tactical Vault Overhead', desc: 'Switches to wide overhead vault camera', kind: 'toggle', color: '#e2e8f0' },
  ],
  'retro-invaders': [
    { id: 'gs_ion_cannon', icon: '⚡', name: 'Ion Spread Overcharge', desc: 'Ignites Overdrive plasma fire bonus', kind: 'action', color: '#22c55e' },
    { id: 'gs_bunker_rep', icon: '🛡️', name: 'Bunker Shield Restore', desc: 'Reinforces orbital defense shield', kind: 'action', color: '#38bdf8' },
    { id: 'gs_ufo_bait', icon: '🛸', name: 'Mystery UFO Beacon', desc: 'Triggers golden bonus coin flare', kind: 'action', color: '#facc15' },
    { id: 'gs_crt_mode', icon: '📺', name: '80s Arcade CRT Mode', desc: 'Applies crisp retro scanline filter', kind: 'toggle', color: '#a3e635' },
    { id: 'gs_chrono_def', icon: '⏱️', name: 'Armada Time Dilation', desc: 'Slows incoming dive-bomber volleys', kind: 'action', color: '#22d3ee' },
    { id: 'gs_synth_wave', icon: '🎵', name: 'Arcade Synthwave Rig', desc: 'Switches lighting to neon synthwave', kind: 'toggle', color: '#ec4899' },
  ],
  'pixel-snake-turbo': [
    { id: 'gs_frost_berry', icon: '❄️', name: 'Frost Berry Pulse', desc: 'Slows arena speed while keeping combos', kind: 'action', color: '#22d3ee' },
    { id: 'gs_turbo_fang', icon: '⚡', name: 'Turbo Viper Surge', desc: 'Activates 2x score overdrive rush', kind: 'action', color: '#10b981' },
    { id: 'gs_berry_mag', icon: '🧲', name: 'Golden Berry Magnet', desc: 'Pulls bonus coin sparks on pickups', kind: 'action', color: '#facc15' },
    { id: 'gs_neon_tail', icon: '🌈', name: 'Prism Serpent Trail', desc: 'Equips rainbow instanced 3D tail aura', kind: 'toggle', color: '#ec4899' },
    { id: 'gs_arena_top', icon: '🎥', name: 'Top-Down Arena Cam', desc: 'Locks crisp overhead tactical view', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_viper_shock', icon: '💥', name: 'Rival Viper Shockwave', desc: 'Unleashes arena-wide particle blast', kind: 'action', color: '#f43f5e' },
  ],
  '8-bit-brick-breaker': [
    { id: 'gs_multiball', icon: '🔮', name: 'Plasma Surge Burst', desc: 'Ignites overdrive & particle storm', kind: 'action', color: '#ec4899' },
    { id: 'gs_twin_laser', icon: '⚡', name: 'Twin Laser Overclock', desc: 'Activates 2x brick shatter score mode', kind: 'action', color: '#f97316' },
    { id: 'gs_slow_ball', icon: '⏱️', name: 'Precision Slow-Ball', desc: 'Triggers Chrono slow-mo for tight saves', kind: 'action', color: '#38bdf8' },
    { id: 'gs_mag_paddle', icon: '🧲', name: 'Magnetic Catch Field', desc: 'Activates bonus capsule coin magnet', kind: 'toggle', color: '#facc15' },
    { id: 'gs_chrome_glow', icon: '✨', name: 'Titanium Brick HDR', desc: 'Boosts vivid HDR contrast on fortresses', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_drone_emp', icon: '💥', name: 'Defense Drone EMP', desc: 'Fires shockwave at the AI blocker', kind: 'action', color: '#f43f5e' },
  ],
  'cyber-slash': [
    { id: 'gs_chrono_orb', icon: '⏱️', name: 'Zen Chrono Blade', desc: 'Triggers bullet-time for 5x+ cleave combos', kind: 'action', color: '#06b6d4' },
    { id: 'gs_flame_katana', icon: '🔥', name: 'Solar Flame Ribbon', desc: 'Equips fiery 3D plasma blade trail', kind: 'toggle', color: '#f97316' },
    { id: 'gs_emp_ward', icon: '🛡️', name: 'EMP Bomb Deflector', desc: 'Activates Aegis protection shield', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_sensei_rush', icon: '⚔️', name: 'Sensei Fury Overdrive', desc: 'Doubles slice points & sparks', kind: 'action', color: '#f43f5e' },
    { id: 'gs_prism_split', icon: '🌈', name: 'Prism Slice Aura', desc: 'Switches blade trail to rainbow prism', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_dojo_night', icon: '🌙', name: 'Midnight Cyber Dojo', desc: 'Switches arena lighting to Midnight Ops', kind: 'toggle', color: '#6366f1' },
  ],
  'meteor-dodge': [
    { id: 'gs_graze_boost', icon: '✨', name: 'Near-Miss Overclock', desc: 'Activates 2x golden graze score surge', kind: 'action', color: '#facc15' },
    { id: 'gs_aegis_pod', icon: '🛡️', name: 'Orbital Aegis Hull', desc: 'Activates pod impact shield barrier', kind: 'action', color: '#38bdf8' },
    { id: 'gs_repulsor', icon: '💥', name: 'Magma Repulsor Wave', desc: 'Fires radial shockwave pulse', kind: 'action', color: '#f97316' },
    { id: 'gs_ember_storm', icon: '☄️', name: 'Solar Ember Storm', desc: 'Triggers volcanic ember particle weather', kind: 'toggle', color: '#ef4444' },
    { id: 'gs_zero_g', icon: '⏱️', name: 'Zero-G Thruster Drift', desc: 'Activates Chrono slow-mo weaving', kind: 'action', color: '#22d3ee' },
    { id: 'gs_drone_decoy', icon: '📡', name: 'Hunter Drone Chaff', desc: 'Deploys spark burst & bonus coins', kind: 'action', color: '#a855f7' },
  ],
  'laser-reflex': [
    { id: 'gs_deadeye', icon: '🎯', name: 'Deadeye Focus Mode', desc: 'Activates 3.2s slow-mo precision aim', kind: 'action', color: '#e879f9' },
    { id: 'gs_gold_surge', icon: '🪙', name: 'Golden Target Rush', desc: 'Triggers 2x score & crit multiplier', kind: 'action', color: '#facc15' },
    { id: 'gs_holo_hi', icon: '👁️', name: 'Holo High-Contrast', desc: 'Maximizes target ring visibility', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_turret_over', icon: '⚡', name: 'Turret Beam Overdrive', desc: 'Unleashes overdrive laser burst', kind: 'action', color: '#f43f5e' },
    { id: 'gs_marksman', icon: '🤖', name: 'Marksman Pace Sync', desc: 'Triggers rival duel bonus coins', kind: 'action', color: '#4ade80' },
    { id: 'gs_range_wide', icon: '🎥', name: 'Wide Range Optics', desc: 'Expands camera FOV for full target view', kind: 'toggle', color: '#22d3ee' },
  ],
  'tank-arena': [
    { id: 'gs_ricochet', icon: '💥', name: 'Plasma Bank-Shot Surge', desc: 'Activates 2x overdrive shell power', kind: 'action', color: '#84cc16' },
    { id: 'gs_reactive', icon: '🛡️', name: 'Reactive Hull Armor', desc: 'Activates Aegis tank shield', kind: 'action', color: '#38bdf8' },
    { id: 'gs_artillery', icon: '🔥', name: 'Orbital Artillery Ping', desc: 'Triggers arena shockwave explosion', kind: 'action', color: '#f97316' },
    { id: 'gs_tactical_cam', icon: '🎥', name: 'Commander Overhead Cam', desc: 'Switches to tactical top-down view', kind: 'toggle', color: '#14b8a6' },
    { id: 'gs_repair_mag', icon: '🧲', name: 'Repair Crate Magnet', desc: 'Boosts salvage & coin collection', kind: 'action', color: '#facc15' },
    { id: 'gs_night_ops', icon: '🌙', name: 'Night-Vision Tank Ops', desc: 'Switches arena to Emerald Cyber light', kind: 'toggle', color: '#22c55e' },
  ],
  'flappy-jet': [
    { id: 'gs_afterburn', icon: '🔥', name: 'Afterburner Jet Trail', desc: 'Equips blazing solar flame exhaust', kind: 'toggle', color: '#fbbf24' },
    { id: 'gs_airbrake', icon: '⏱️', name: 'Aero Air-Brake Slow-Mo', desc: 'Slows pylon approach for tight threads', kind: 'action', color: '#38bdf8' },
    { id: 'gs_ring_mag', icon: '🧲', name: 'Golden Ring Magnet', desc: 'Activates bonus coin surge on gates', kind: 'action', color: '#facc15' },
    { id: 'gs_sunset_sky', icon: '🌅', name: 'Golden Hour Skyline', desc: 'Switches skyline to warm sunset PBR', kind: 'toggle', color: '#f97316' },
    { id: 'gs_wing_shield', icon: '🛡️', name: 'Wingtip Deflector', desc: 'Activates Aegis emergency shield', kind: 'toggle', color: '#60a5fa' },
    { id: 'gs_sonic_boom', icon: '💥', name: 'Sonic Boom Pulse', desc: 'Unleashes supersonic particle burst', kind: 'action', color: '#ec4899' },
  ],
  'asteroids-blitz': [
    { id: 'gs_hyper_warp', icon: '🌌', name: 'Hyperspace Jump Burst', desc: 'Triggers shockwave & particle flash', kind: 'action', color: '#6366f1' },
    { id: 'gs_holo_shield', icon: '🛡️', name: 'Holographic Hull Shield', desc: 'Activates zero-G deflector bubble', kind: 'action', color: '#22d3ee' },
    { id: 'gs_fracture_2x', icon: '💎', name: 'Crystal Fracture 2x', desc: 'Doubles asteroid shatter points', kind: 'action', color: '#facc15' },
    { id: 'gs_zero_grav_fx', icon: '🌙', name: 'Zero-G Debris Field', desc: 'Enables floaty low-gravity shatter FX', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_ufo_jam', icon: '🛸', name: 'UFO Lock-On Slow-Mo', desc: 'Activates Chrono time dilation', kind: 'action', color: '#f43f5e' },
    { id: 'gs_belt_wide', icon: '🔭', name: 'Wide Belt Scanner', desc: 'Expands orbital camera view', kind: 'toggle', color: '#38bdf8' },
  ],
  'vexora-chess': [
    { id: 'gs_grandmaster', icon: '👑', name: 'Grandmaster Gold Board', desc: 'Switches lighting to Golden Hour marble', kind: 'toggle', color: '#f59e0b' },
    { id: 'gs_blitz_cam', icon: '🎥', name: 'Overhead Strategy Cam', desc: 'Snaps to clean top-down chess view', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_cinematic', icon: '🎬', name: 'Dramatic Duel Angle', desc: 'Cinematic low-angle marble framing', kind: 'toggle', color: '#fde047' },
    { id: 'gs_study_zen', icon: '🧘', name: 'Deep Focus Zen Mode', desc: 'Hides side chrome for pure calculation', kind: 'toggle', color: '#4ade80' },
    { id: 'gs_victory_fx', icon: '✨', name: 'Royal Checkmate Sparks', desc: 'Triggers celebratory golden burst', kind: 'action', color: '#facc15' },
    { id: 'gs_lofi_study', icon: '🎵', name: 'Chess Lo-Fi Ambience', desc: 'Plays chill lo-fi procedural soundtrack', kind: 'toggle', color: '#a855f7' },
  ],
  'vexora-checkers': [
    { id: 'gs_crown_fx', icon: '👑', name: 'King Crown Fanfare', desc: 'Triggers golden royal spark celebration', kind: 'action', color: '#facc15' },
    { id: 'gs_table_top', icon: '🎥', name: 'Tabletop Overhead View', desc: 'Snaps camera directly above diagonals', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_warm_parlor', icon: '🌅', name: 'Sunset Mahogany Light', desc: 'Rich warm parlor lighting on walnut board', kind: 'toggle', color: '#f97316' },
    { id: 'gs_streak_2x', icon: '🔥', name: 'Multi-Jump 2x Bonus', desc: 'Doubles capture combo points', kind: 'action', color: '#ef4444' },
    { id: 'gs_high_vis', icon: '👁️', name: 'High-Contrast Discs', desc: 'Boosts ruby/sapphire piece separation', kind: 'toggle', color: '#22d3ee' },
    { id: 'gs_calm_bgm', icon: '🎵', name: 'Parlor Ambient Synth', desc: 'Plays relaxed background ambience', kind: 'toggle', color: '#a855f7' },
  ],
  'tic-tac-toe-ultimate': [
    { id: 'gs_laser_win', icon: '⚡', name: 'Neon Laser Flourish', desc: 'Fires holographic victory shockwave', kind: 'action', color: '#38bdf8' },
    { id: 'gs_synth_grid', icon: '🌆', name: 'Synthwave Glass Glow', desc: 'Illuminates backlit grid in synthwave', kind: 'toggle', color: '#f472b6' },
    { id: 'gs_fork_cam', icon: '🎥', name: 'Flat Holo-Grid View', desc: 'Overhead view for spotting 4x4 forks', kind: 'toggle', color: '#22d3ee' },
    { id: 'gs_speed_zen', icon: '🧘', name: 'Minimalist Glass HUD', desc: 'Clean distraction-free puzzle framing', kind: 'toggle', color: '#4ade80' },
    { id: 'gs_prism_fx', icon: '🌈', name: 'Prism Piece Aura', desc: 'Adds rainbow crystal trail bursts', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_duel_bonus', icon: '🪙', name: 'Tactician Coin Drop', desc: 'Triggers bonus arcade coin burst', kind: 'action', color: '#facc15' },
  ],
  'connect-four': [
    { id: 'gs_gravity_fx', icon: '🟡', name: 'Zero-G Spark Bounce', desc: 'Enhances metallic disc impact sparks', kind: 'toggle', color: '#eab308' },
    { id: 'gs_wide_frame', icon: '🎥', name: 'Wide Stand Framing', desc: 'Pulls camera back for full 7x6 sightline', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_gold_stage', icon: '🌅', name: 'Golden Studio Light', desc: 'Polishes cobalt-titanium stand reflections', kind: 'toggle', color: '#facc15' },
    { id: 'gs_trap_2x', icon: '🔥', name: '7-Trap Combo Surge', desc: 'Activates 2x match victory multiplier', kind: 'action', color: '#ef4444' },
    { id: 'gs_vivid_discs', icon: '🎨', name: 'Vivid Disc Contrast', desc: 'Crisp HDR color pop on red/gold discs', kind: 'toggle', color: '#ec4899' },
    { id: 'gs_snap_board', icon: '📸', name: 'Board Snapshot Mode', desc: 'Freeze & export PNG of your winning line', kind: 'action', color: '#22c55e' },
  ],
  minesweeper: [
    { id: 'gs_sonar_ping', icon: '📡', name: 'Tactical Minefield Ping', desc: 'Fires 3D scanner wave across steel grid', kind: 'action', color: '#14b8a6' },
    { id: 'gs_top_grid', icon: '🎥', name: 'Orthogonal Top View', desc: 'Overhead angle for zero-error clicking', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_hi_num', icon: '👁️', name: 'High-Contrast Numbers', desc: 'Sharpens glowing tile number legibility', kind: 'toggle', color: '#facc15' },
    { id: 'gs_defuse_ward', icon: '🛡️', name: 'Blast Shield Ward', desc: 'Activates Aegis safety indicator', kind: 'toggle', color: '#22c55e' },
    { id: 'gs_speedrun', icon: '⏱️', name: 'Speedrun Chrono Focus', desc: 'Slow-mo focus & crisp telemetry HUD', kind: 'action', color: '#0ea5e9' },
    { id: 'gs_steel_night', icon: '🌙', name: 'Midnight Ops Steel', desc: 'Switches minefield to tactical night light', kind: 'toggle', color: '#6366f1' },
  ],
  '2048-neon': [
    { id: 'gs_monolith_fx', icon: '💎', name: 'Crystal Merge Burst', desc: 'Triggers celebratory prism spark shower', kind: 'action', color: '#a855f7' },
    { id: 'gs_prism_cam', icon: '🎥', name: 'Overhead Matrix View', desc: 'Crisp top-down view of all 16 prism cells', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_synth_slate', icon: '🌆', name: 'Synthwave Prism Glow', desc: 'Supercharges neon magenta/cyan reflection', kind: 'toggle', color: '#ec4899' },
    { id: 'gs_chain_2x', icon: '🔥', name: 'Chain Merge Overdrive', desc: 'Activates 2x score boost for big fusions', kind: 'action', color: '#facc15' },
    { id: 'gs_chill_lofi', icon: '🎵', name: 'Puzzle Lo-Fi Synth', desc: 'Plays soothing procedural synth chords', kind: 'toggle', color: '#22d3ee' },
    { id: 'gs_zen_matrix', icon: '🧘', name: 'Zen Matrix Mode', desc: 'Hides extra chrome for deep puzzle flow', kind: 'toggle', color: '#4ade80' },
  ],
  'cyber-mech-arena': [
    { id: 'gs_mech_over', icon: '⚡', name: 'Reactor Overdrive', desc: 'Ignites 2x score & plasma core surge', kind: 'action', color: '#06b6d4' },
    { id: 'gs_orbital_emp', icon: '💥', name: 'Arena EMP Shockwave', desc: 'Unleashes massive 3D mech pulse blast', kind: 'action', color: '#a855f7' },
    { id: 'gs_aegis_mech', icon: '🛡️', name: 'Titan Aegis Barrier', desc: 'Activates regenerative mech hull shield', kind: 'action', color: '#38bdf8' },
    { id: 'gs_core_magnet', icon: '🧲', name: 'Coin Core Tractor Beam', desc: 'Auto-pulls dropped golden coin cores', kind: 'action', color: '#facc15' },
    { id: 'gs_boss_bgm', icon: '🎵', name: 'Boss Mech Synth Track', desc: 'Engages high-tempo boss battle music', kind: 'toggle', color: '#f43f5e' },
    { id: 'gs_mech_cam', icon: '🎥', name: 'Wide Combat Pit Cam', desc: 'Expands FOV to spot flanking AI mechs', kind: 'toggle', color: '#22c55e' },
  ],
  'abyssal-sub-command': [
    { id: 'gs_sonar_wave', icon: '📡', name: 'Abyssal Sonar Blast', desc: 'Unleashes deep-sea shockwave ring', kind: 'action', color: '#0ea5e9' },
    { id: 'gs_torp_over', icon: '🔥', name: 'Torpedo Overcharge', desc: 'Activates 2x score & overdrive burst', kind: 'action', color: '#f59e0b' },
    { id: 'gs_salvage_mag', icon: '🧲', name: 'Treasure Chest Magnet', desc: 'Boosts sunken gold salvage payouts', kind: 'action', color: '#facc15' },
    { id: 'gs_bio_glow', icon: '✨', name: 'Bioluminescent Trench', desc: 'Switches lighting to Emerald Cyber glow', kind: 'toggle', color: '#14b8a6' },
    { id: 'gs_pressure', icon: '🛡️', name: 'Titanium Hull Shield', desc: 'Activates deep-sea mine deflector', kind: 'action', color: '#38bdf8' },
    { id: 'gs_deep_slow', icon: '⏱️', name: 'Hydro-Brake Slow-Mo', desc: 'Slows trench hazards for precision dodge', kind: 'action', color: '#22d3ee' },
  ],
  'skyward-parkour': [
    { id: 'gs_air_dash', icon: '⚡', name: 'Skyline Hyper-Dash', desc: 'Ignites overdrive trail & speed surge', kind: 'action', color: '#38bdf8' },
    { id: 'gs_low_g_hop', icon: '🌙', name: 'Roof-Vault Low Gravity', desc: 'Enables floaty aerial parkour FX', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_coin_arc', icon: '🧲', name: 'Rooftop Coin Vacuum', desc: 'Activates coin arc magnet surge', kind: 'action', color: '#facc15' },
    { id: 'gs_sunset_city', icon: '🌅', name: 'Sunset Metropolis', desc: 'Bathes glass skyscrapers in golden light', kind: 'toggle', color: '#f97316' },
    { id: 'gs_bullet_vault', icon: '⏱️', name: 'Parkour Bullet-Time', desc: 'Triggers 3.2s slow-mo for tricky leaps', kind: 'action', color: '#22d3ee' },
    { id: 'gs_runner_aura', icon: '🌈', name: 'Prism Parkour Trail', desc: 'Leaves rainbow 3D streak behind jumps', kind: 'toggle', color: '#ec4899' },
  ],
  'starforge-dogfighter': [
    { id: 'gs_homing_salvo', icon: '🚀', name: 'Starforge Missile Surge', desc: 'Triggers overdrive shockwave & bonus', kind: 'action', color: '#f43f5e' },
    { id: 'gs_roll_shield', icon: '🛡️', name: 'Aegis Barrel Deflector', desc: 'Activates invulnerable deflector aura', kind: 'action', color: '#38bdf8' },
    { id: 'gs_ring_slow', icon: '⏱️', name: 'Ace Pilot Bullet-Time', desc: 'Slows enemy interceptors for clean locks', kind: 'action', color: '#22d3ee' },
    { id: 'gs_warp_trail', icon: '☄️', name: 'Plasma Wingtip Trail', desc: 'Equips luminous plasma wingtip streaks', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_cockpit_fov', icon: '🔭', name: 'Dogfight Wide Optics', desc: 'Widens orbital ring situational awareness', kind: 'toggle', color: '#6366f1' },
    { id: 'gs_boss_synth', icon: '🎵', name: 'Ace Dogfight Synth', desc: 'Engages adrenaline boss rush BGM', kind: 'toggle', color: '#facc15' },
  ],
  'bastion-siege': [
    { id: 'gs_fire_volcano', icon: '🔥', name: 'Flaming Boulder Embers', desc: 'Ignites volcanic ember siege weather', kind: 'toggle', color: '#f97316' },
    { id: 'gs_arrow_storm', icon: '🏹', name: 'Citadel Arrow Overdrive', desc: 'Activates 2x siege score & shockwave', kind: 'action', color: '#eab308' },
    { id: 'gs_gate_ward', icon: '🛡️', name: 'Fortress Gate Shield', desc: 'Activates defensive citadel Aegis aura', kind: 'action', color: '#38bdf8' },
    { id: 'gs_siege_slow', icon: '⏱️', name: 'Trebuchet Aim Slow-Mo', desc: 'Slows marching battering rams for leads', kind: 'action', color: '#22d3ee' },
    { id: 'gs_sunset_keep', icon: '🌅', name: 'Dusk Battleground', desc: 'Dramatic solar sunset over castle walls', kind: 'toggle', color: '#ef4444' },
    { id: 'gs_war_chest', icon: '🪙', name: 'Royal War-Chest Drop', desc: 'Activates coin magnet & gold bonus', kind: 'action', color: '#facc15' },
  ],
  'apex-drift-rally': [
    { id: 'gs_rally_nitro', icon: '🔥', name: 'Gravel Nitrous Surge', desc: 'Fires turbo boost with rooster-tail dirt sparks', kind: 'action', color: '#f97316' },
    { id: 'gs_mud_storm', icon: '🌧️', name: 'Rally Rain & Mud Stage', desc: 'Activates dramatic off-road rain weather', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_rally_cam', icon: '🎥', name: 'Low Bumper Rally Cam', desc: 'Drops chase camera for intense drift speed', kind: 'toggle', color: '#facc15' },
    { id: 'gs_rollcage', icon: '🛡️', name: 'Titanium Roll-Cage Ward', desc: 'Activates chassis impact deflection shield', kind: 'toggle', color: '#22c55e' },
    { id: 'gs_hairpin_slow', icon: '⏱️', name: 'Hairpin Drift Slow-Mo', desc: 'Activates precision cornering bullet-time', kind: 'action', color: '#22d3ee' },
    { id: 'gs_flame_exh', icon: '☄️', name: 'Anti-Lag Flame Exhaust', desc: 'Equips blazing rally exhaust trail sparks', kind: 'toggle', color: '#ef4444' },
  ],
  'neon-strike-bowling': [
    { id: 'gs_hook_surge', icon: '⚡', name: 'Pro Hook Spin Surge', desc: 'Boosts 2x strike multiplier & overdrive', kind: 'action', color: '#ec4899' },
    { id: 'gs_cosmic_lane', icon: '🌆', name: 'Cosmic Bowling Glow', desc: 'Switches alley to neon synthwave lighting', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_pin_cam', icon: '🎥', name: 'Pin-Deck Close Angle', desc: 'Cinematic low-lane camera angle', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_strike_boom', icon: '💥', name: 'Pin-Deck Shockwave', desc: 'Unleashes celebratory strike spark blast', kind: 'action', color: '#facc15' },
    { id: 'gs_ball_trail', icon: '🌈', name: 'Prism Ball Trail', desc: 'Equips luminous rainbow lane trail', kind: 'toggle', color: '#22d3ee' },
    { id: 'gs_alley_lofi', icon: '🎵', name: 'Alley Synth Groove', desc: 'Plays chill neon bowling lounge BGM', kind: 'toggle', color: '#4ade80' },
  ],
  'skyline-sniper': [
    { id: 'gs_breath_slow', icon: '⏱️', name: 'Steady Breath Slow-Mo', desc: 'Activates 3.2s sniper focus time dilation', kind: 'action', color: '#38bdf8' },
    { id: 'gs_thermal_vis', icon: '👁️', name: 'Thermal High-Contrast', desc: 'Boosts armored drone & target silhouette', kind: 'toggle', color: '#f43f5e' },
    { id: 'gs_ap_rounds', icon: '⚡', name: 'AP Overdrive Rounds', desc: 'Activates 2x bullseye score multiplier', kind: 'action', color: '#facc15' },
    { id: 'gs_rooftop_night', icon: '🌙', name: 'Midnight Overwatch', desc: 'Switches skyline range to night ops', kind: 'toggle', color: '#6366f1' },
    { id: 'gs_wind_pulse', icon: '💥', name: 'EMP Drone Ping', desc: 'Unleashes electromagnetic pulse burst', kind: 'action', color: '#a855f7' },
    { id: 'gs_spotter_zen', icon: '🧘', name: 'Clean Optics Zen HUD', desc: 'Minimalist HUD for pure long-range focus', kind: 'toggle', color: '#22c55e' },
  ],
  'hyper-air-hockey': [
    { id: 'gs_slapshot', icon: '⚡', name: 'Hyper-Slap Overdrive', desc: 'Ignites 2x goal score overdrive surge', kind: 'action', color: '#06b6d4' },
    { id: 'gs_goal_wall', icon: '🛡️', name: 'Goal-Line Aegis Ward', desc: 'Activates defensive energy aura', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_puck_slow', icon: '⏱️', name: 'Reflex Save Slow-Mo', desc: 'Slows supersonic puck shots briefly', kind: 'action', color: '#22d3ee' },
    { id: 'gs_arcade_top', icon: '🎥', name: 'Pure Overhead Table', desc: 'Locks crisp top-down tournament view', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_puck_trail', icon: '☄️', name: 'Plasma Puck Streak', desc: 'Equips glowing plasma trail sparks', kind: 'toggle', color: '#f43f5e' },
    { id: 'gs_goal_boom', icon: '💥', name: 'Goal Horn Shockwave', desc: 'Fires celebratory arena spark burst', kind: 'action', color: '#facc15' },
  ],
  'titan-mech-boxing': [
    { id: 'gs_titan_fury', icon: '🔥', name: 'Titan Reactor Overdrive', desc: 'Supercharges punch damage & 2x score', kind: 'action', color: '#ef4444' },
    { id: 'gs_hydraulic', icon: '💥', name: 'Hydraulic Shockwave', desc: 'Unleashes ring-shaking spark impact', kind: 'action', color: '#f97316' },
    { id: 'gs_aegis_guard', icon: '🛡️', name: 'Reinforced Guard Matrix', desc: 'Activates glowing mech block shield', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_ko_slow', icon: '⏱️', name: 'Counter-Punch Slow-Mo', desc: 'Triggers bullet-time to read enemy hooks', kind: 'action', color: '#22d3ee' },
    { id: 'gs_ring_cin', icon: '🎥', name: 'Ringside Close Cam', desc: 'Dramatic heavyweight boxing camera', kind: 'toggle', color: '#facc15' },
    { id: 'gs_champ_bgm', icon: '🎵', name: 'Championship Boss Track', desc: 'Plays high-energy mech arena synth', kind: 'toggle', color: '#a855f7' },
  ],
  'bastion-vanguard-td': [
    { id: 'gs_orbital_emp', icon: '💥', name: 'Orbital EMP Strike', desc: 'Unleashes battlefield shockwave & bonus coins', kind: 'action', color: '#f43f5e' },
    { id: 'gs_chrono_slow', icon: '❄️', name: 'Cryo Stasis Field', desc: 'Activates 3.5s battlefield slow-motion', kind: 'action', color: '#22d3ee' },
    { id: 'gs_war_overdrive', icon: '⚡', name: 'Turret Overclock', desc: 'Ignites Overdrive surge across your defense grid', kind: 'action', color: '#facc15' },
    { id: 'gs_aegis_fort', icon: '🛡️', name: 'Citadel Aegis Dome', desc: 'Activates defensive energy aura on command hub', kind: 'toggle', color: '#38bdf8' },
    { id: 'gs_tactical_cam', icon: '🎥', name: 'High-Altitude Tactical Cam', desc: 'Switches to wide overhead command view', kind: 'toggle', color: '#a855f7' },
    { id: 'gs_supply_drop', icon: '🪙', name: 'Vanguard Supply Drop', desc: 'Triggers bonus Vexora Coin & cash rush', kind: 'action', color: '#4ade80' },
  ],
};

export function getGameSpecificFeatures(gameId: string): GameSpecificFeatureDef[] {
  return (
    GAME_SPECIFIC_FEATURES[gameId] ?? [
      { id: 'gs_surge', icon: '⚡', name: 'Arcade Overdrive', desc: 'Ignites 2x score overdrive surge', kind: 'action', color: '#38bdf8' },
      { id: 'gs_blast', icon: '💥', name: 'Shockwave Blast', desc: 'Unleashes 3D particle shockwave', kind: 'action', color: '#f43f5e' },
      { id: 'gs_ward', icon: '🛡️', name: 'Aegis Shield', desc: 'Activates protective energy shield', kind: 'toggle', color: '#22c55e' },
      { id: 'gs_chrono', icon: '⏱️', name: 'Chrono Focus', desc: 'Activates 3.2s slow-motion focus', kind: 'action', color: '#22d3ee' },
      { id: 'gs_cam', icon: '🎥', name: 'Wide Action Cam', desc: 'Expands camera field of view', kind: 'toggle', color: '#a855f7' },
      { id: 'gs_gold', icon: '🪙', name: 'Gold Surge', desc: 'Activates coin magnet bonus', kind: 'action', color: '#facc15' },
    ]
  );
}

export function getTotalFeatureCount(gameId: string): number {
  return UNIVERSAL_44_FEATURES.length + getGameSpecificFeatures(gameId).length;
}
