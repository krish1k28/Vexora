import { VEXORA_GAMES } from './catalog';
import { GameMeta, VexoraProfile } from './types';

export interface AiReply {
  text: string;
  suggestedGames?: GameMeta[];
  quickPrompts?: string[];
}

export type VexoraAiReactionEvent =
  | 'player_score'
  | 'player_win'
  | 'player_lose'
  | 'ai_score'
  | 'ai_win'
  | 'ai_lose';

export interface AiReactionContext {
  gameTitle?: string;
  score?: number;
  aiScore?: number;
  difficulty?: string;
  detail?: string;
}

const DAILY_DARES: { gameId: string; dare: string }[] = [
  { gameId: 'blocky-drift-speedway', dare: 'Drift around 3 corners and nail a Mini-Boost in Blocky Drift Speedway!' },
  { gameId: 'neon-cube-runner-3d', dare: 'Survive past 400 points in Neon Cube Runner 3D without missing a jump!' },
  { gameId: 'sky-hopper-3d', dare: 'Bounce across 12 floating platforms in Sky Hopper 3D!' },
  { gameId: 'orbital-blaster-3d', dare: 'Blast 15 enemy targets in Orbital Blaster 3D!' },
  { gameId: 'pixel-dungeon-dash', dare: 'Clear Floor 1 of Pixel Dungeon Dash without taking a hit!' },
  { gameId: 'retro-invaders', dare: 'Score 300+ points and snipe a Mystery UFO in Retro Invaders!' },
  { gameId: 'pixel-snake-turbo', dare: 'Grow your snake to length 12 in Pixel Snake Turbo!' },
  { gameId: '8-bit-brick-breaker', dare: 'Catch a Multi-Ball capsule in 8-Bit Brick Breaker!' },
  { gameId: 'cyber-slash', dare: 'Hit a 3x multi-slice combo in Cyber Slash without touching a bomb!' },
  { gameId: 'meteor-dodge', dare: 'Trigger 3 Near-Miss bonuses in a single Meteor Dodge run!' },
  { gameId: 'laser-reflex', dare: 'Score 250+ points in Laser Reflex!' },
  { gameId: 'tank-arena', dare: 'Destroy 3 rival AI tanks using wall-ricochet shots in Tank Arena!' },
  { gameId: 'flappy-jet', dare: 'Outscore the AI Rival Jet and pass 8 neon energy gates in Flappy Jet!' },
  { gameId: 'asteroids-blitz', dare: 'Clear Wave 1 of Asteroids Blitz!' },
  { gameId: 'vexora-chess', dare: 'Capture the Vexora Chess AI Queen or win a match!' },
  { gameId: 'vexora-checkers', dare: 'Crown a King and pull off a double jump in Checkers!' },
  { gameId: 'tic-tac-toe-ultimate', dare: 'Win a 4x4 match in Tic-Tac-Toe Ultimate!' },
  { gameId: 'connect-four', dare: 'Beat the Vexora AI in Connect Four using a diagonal 4-in-a-row!' },
  { gameId: 'minesweeper', dare: 'Clear an Easy Minesweeper board under 60 seconds!' },
  { gameId: '2048-neon', dare: 'Forge a 256 tile (or higher!) in 2048 Neon!' },
  { gameId: 'cyber-mech-arena', dare: 'Defeat the Wave 3 Boss Mech in Cyber Mech Arena 3D!' },
  { gameId: 'abyssal-sub-command', dare: 'Salvage 3 sunken treasure chests in Abyssal Sub Command 3D!' },
  { gameId: 'skyward-parkour', dare: 'Hit a 4x launch-pad combo across the skyline in Skyward Parkour 3D!' },
  { gameId: 'starforge-dogfighter', dare: 'Score 400+ points using Homing Missiles in Starforge Dogfighter 3D!' },
  { gameId: 'bastion-siege', dare: 'Unleash Arrow Rain and survive Wave 3 in Bastion Siege 3D!' },
  { gameId: 'apex-drift-rally', dare: 'Chain 3 gravel drifts and overtake the AI Rally Car in Apex Drift Rally 3D!' },
  { gameId: 'neon-strike-bowling', dare: 'Roll a Strike and outscore the AI Bowler in Neon Strike Bowling 3D!' },
  { gameId: 'skyline-sniper', dare: 'Land 3 scoped bullseyes in heavy crosswind in Skyline Sniper 3D!' },
  { gameId: 'hyper-air-hockey', dare: 'Score 7 goals to defeat the AI Striker in Hyper-Air Hockey 3D!' },
  { gameId: 'titan-mech-boxing', dare: 'Block a heavy hook and land a knockout Uppercut in Titan Mech Boxing 3D!' },
  { gameId: 'bastion-vanguard-td', dare: 'Clear Wave 10 on Medium or Hard with 3 upgraded tower types in Bastion Vanguard TD 3D!' },
];

// ============================================================================
// REACTIVE AI BANTER ENGINE (Reacts to Player & AI Wins, Losses & Scores)
// ============================================================================
const REACTION_LINES: Record<VexoraAiReactionEvent, string[]> = {
  player_score: [
    'Nice shot! You just took momentum—let me recalibrate!',
    'Ooh, clean points! My circuits felt that one.',
    'You are heating up! I need to step up my game.',
    'Sharp play! That score boost put me on the back foot.',
    'Impressive! Keep that streak alive if you can!',
  ],
  player_win: [
    'GG! You beat me fair and square—rematch anytime!',
    'Defeat logged! My AI ego is bruised, well played!',
    'You outplayed my neural nets! Victory is yours!',
    'I lost that round—respect! Next time I am bringing my A-game.',
    'Checkmate on my circuits! You earned that trophy!',
  ],
  player_lose: [
    'Gotcha! That round goes to Vexora AI—care for a rematch?',
    'Tough break! I took the win this time, shake it off and run it back!',
    'Victory for the AI! You almost had me though—try again!',
    'My sensors predicted that move! Ready for round two?',
    'AI takes the W! One more run and you will crack my pattern.',
  ],
  ai_score: [
    'Boom! Point for the AI—can you answer back?',
    'Calculated to the millimeter! I am pulling ahead!',
    'Scored! My algorithms are locked in right now.',
    'Got one past you! Do not let me build a streak!',
  ],
  ai_win: [
    'Yes! Vexora AI claims the victory! Want a rematch?',
    'Mission accomplished—my circuits are celebrating that win!',
    'I win this round! Come back stronger and take the crown!',
  ],
  ai_lose: [
    'Whoa, I totally wiped out! You win this clash!',
    'Mayday! My thrusters misjudged that—point to you!',
    'Ouch, I took the L there! Nice flying, human!',
    'System crash! I lost control—enjoy the lead!',
  ],
};

export function generateVexoraAiReaction(
  event: VexoraAiReactionEvent,
  ctx?: AiReactionContext
): { icon: string; tone: string; text: string } {
  const pool = REACTION_LINES[event];
  const base = pool[Math.floor(Math.random() * pool.length)];
  const suffix = ctx?.detail ? ` (${ctx.detail})` : '';

  if (event === 'player_win' || event === 'ai_lose') {
    return { icon: '🏆', tone: '#4ade80', text: `${base}${suffix}` };
  }
  if (event === 'player_lose' || event === 'ai_win') {
    return { icon: '🤖', tone: '#f43f5e', text: `${base}${suffix}` };
  }
  if (event === 'ai_score') {
    return { icon: '⚡', tone: '#f59e0b', text: `${base}${suffix}` };
  }
  return { icon: '🔥', tone: '#38bdf8', text: `${base}${suffix}` };
}

function pickRandom<T>(arr: T[], count = 1): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (copy.length > 0 && out.length < count) {
    const idx = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

function findMentionedGame(lower: string, activeGameId?: string | null): GameMeta | undefined {
  for (const g of VEXORA_GAMES) {
    const titleLow = g.title.toLowerCase();
    if (lower.includes(titleLow) || lower.includes(g.id.replace(/-/g, ' '))) {
      return g;
    }
    const keywords = titleLow
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['game', 'pixel', 'neon', 'ultimate', 'apex'].includes(w));
    if (keywords.some((kw) => lower.includes(kw))) {
      return g;
    }
  }
  if (lower.includes('rally') || lower.includes('off-road') || lower.includes('offroad')) {
    return VEXORA_GAMES.find((g) => g.id === 'apex-drift-rally');
  }
  if (lower.includes('bowl') || lower.includes('strike') || lower.includes('pin')) {
    return VEXORA_GAMES.find((g) => g.id === 'neon-strike-bowling');
  }
  if (lower.includes('sniper') || lower.includes('scope') || lower.includes('drone')) {
    return VEXORA_GAMES.find((g) => g.id === 'skyline-sniper');
  }
  if (lower.includes('hockey') || lower.includes('puck')) {
    return VEXORA_GAMES.find((g) => g.id === 'hyper-air-hockey');
  }
  if (lower.includes('box') || lower.includes('punch') || lower.includes('titan')) {
    return VEXORA_GAMES.find((g) => g.id === 'titan-mech-boxing');
  }
  if (lower.includes('racing') || lower.includes('race') || lower.includes('drift') || lower.includes('car')) {
    return VEXORA_GAMES[0];
  }
  if (lower.includes('snake')) return VEXORA_GAMES.find((g) => g.id === 'pixel-snake-turbo');
  if (lower.includes('chess')) return VEXORA_GAMES.find((g) => g.id === 'vexora-chess');
  if (lower.includes('checker')) return VEXORA_GAMES.find((g) => g.id === 'vexora-checkers');
  if (lower.includes('tic') || lower.includes('tac')) return VEXORA_GAMES.find((g) => g.id === 'tic-tac-toe-ultimate');
  if (lower.includes('connect')) return VEXORA_GAMES.find((g) => g.id === 'connect-four');
  if (lower.includes('mine')) return VEXORA_GAMES.find((g) => g.id === 'minesweeper');
  if (lower.includes('2048')) return VEXORA_GAMES.find((g) => g.id === '2048-neon');
  if (lower.includes('brick') || lower.includes('breakout')) return VEXORA_GAMES.find((g) => g.id === '8-bit-brick-breaker');
  if (lower.includes('invader')) return VEXORA_GAMES.find((g) => g.id === 'retro-invaders');
  if (lower.includes('dungeon')) return VEXORA_GAMES.find((g) => g.id === 'pixel-dungeon-dash');
  if (lower.includes('tank')) return VEXORA_GAMES.find((g) => g.id === 'tank-arena');
  if (lower.includes('flappy') || lower.includes('jet')) return VEXORA_GAMES.find((g) => g.id === 'flappy-jet');
  if (lower.includes('asteroid')) return VEXORA_GAMES.find((g) => g.id === 'asteroids-blitz');
  if (lower.includes('slash') || lower.includes('sword')) return VEXORA_GAMES.find((g) => g.id === 'cyber-slash');
  if (lower.includes('meteor')) return VEXORA_GAMES.find((g) => g.id === 'meteor-dodge');
  if (lower.includes('laser') || lower.includes('aim') || lower.includes('reflex')) return VEXORA_GAMES.find((g) => g.id === 'laser-reflex');
  if (lower.includes('orbital') || lower.includes('space')) return VEXORA_GAMES.find((g) => g.id === 'orbital-blaster-3d');
  if (lower.includes('sky') || lower.includes('hop') || lower.includes('platform')) return VEXORA_GAMES.find((g) => g.id === 'sky-hopper-3d');
  if (lower.includes('cube') || lower.includes('runner')) return VEXORA_GAMES.find((g) => g.id === 'neon-cube-runner-3d');

  if (activeGameId && (lower.includes('this game') || lower.includes('tip') || lower.includes('help') || lower.includes('trivia'))) {
    return VEXORA_GAMES.find((g) => g.id === activeGameId);
  }
  return undefined;
}

export function generateVexoraAiReply(
  input: string,
  profile: VexoraProfile,
  activeGameId?: string | null
): AiReply {
  const lower = input.trim().toLowerCase();
  const totalGames = VEXORA_GAMES.length;

  // 1. Daily Dare / Challenge
  if (lower.includes('dare') || lower.includes('challenge') || lower.includes('quest') || lower.includes('mission')) {
    const pick = DAILY_DARES[Math.floor(Math.random() * DAILY_DARES.length)];
    const game = VEXORA_GAMES.find((g) => g.id === pick.gameId) ?? VEXORA_GAMES[0];
    return {
      text: `⚡ DAILY VEXORA DARE for ${profile.nickname}:\n"${pick.dare}"\n\nLaunch it below and show the leaderboard who's boss!`,
      suggestedGames: [game],
      quickPrompts: ['Another dare!', `Tips for ${game.title}`, 'Recommend a 3D game'],
    };
  }

  // 2. Surprise / Random pick
  if (lower.includes('surprise') || lower.includes('random') || lower.includes('bored') || lower.includes('anything')) {
    const picks = pickRandom(VEXORA_GAMES, 2);
    return {
      text: `🎲 Feeling spontaneous, ${profile.nickname}? Let's spin the arcade deck! How about **${picks[0].title}** (${picks[0].badge}) or **${picks[1].title}** (${picks[1].badge})?`,
      suggestedGames: picks,
      quickPrompts: ['Give me a daily dare!', 'Quick board game?', 'Something 3D!'],
    };
  }

  // 3. Stats / Profile / Coins / Achievements
  if (lower.includes('stat') || lower.includes('profile') || lower.includes('score') || lower.includes('coin') || lower.includes('xp')) {
    const playedCount = Object.keys(profile.gamesPlayed).length;
    const totalScore = Object.values(profile.highScores).reduce((a, b) => a + b, 0);
    return {
      text: `📊 Arcade Dossier for **${profile.nickname}** ${profile.avatar}:\n• Coins: **${profile.coins}** 🪙 | XP: **${profile.xp}** ⚡\n• Games Explored: **${playedCount}/${totalGames}**\n• Combined High Scores: **${totalScore}**\n• Custom 3D Builds Saved: **${Object.keys(profile.customLayouts).length}**\n• Achievements: **${profile.unlockedAchievements.length}**\n\nTry one of the 5 brand-new Ultra-3D games!`,
      suggestedGames: pickRandom(VEXORA_GAMES.filter((g) => !profile.gamesPlayed[g.id]), 2),
      quickPrompts: ['Give me a daily dare!', 'Recommend a 3D game', 'Recommend a board game'],
    };
  }

  // 4. Specific Game Tips / Trivia / Controls
  const mentioned = findMentionedGame(lower, activeGameId);
  if (mentioned) {
    if (lower.includes('trivia') || lower.includes('fact')) {
      return {
        text: `💡 **${mentioned.title} Trivia:**\n${mentioned.trivia}\n\nPro tip: ${mentioned.tips[0]}`,
        suggestedGames: [mentioned],
        quickPrompts: [`More tips for ${mentioned.title}`, 'Give me a daily dare!', 'Surprise me!'],
      };
    }
    const tipsList = mentioned.tips.map((t, i) => `${i + 1}. ${t}`).join('\n');
    return {
      text: `🎮 **${mentioned.title}** (${mentioned.badge})\nControls: ${mentioned.controls}\n\n**Vexora AI Pro Tips:**\n${tipsList}\n\n💡 Fun Fact: ${mentioned.trivia}`,
      suggestedGames: [mentioned],
      quickPrompts: ['Give me a daily dare!', 'Recommend something similar', 'Check my stats'],
    };
  }

  // 5. Category / Mood recommendations
  if (lower.includes('3d') || lower.includes('three') || lower.includes('new') || lower.includes('tower') || lower.includes('defense') || lower.includes('td')) {
    const games3d = VEXORA_GAMES.filter((g) => g.category === '3d' || g.number >= 26);
    return {
      text: `🧊 All ${totalGames} Vexora games run in Ultra 3D PBR with Mobile Touch Controls & 50+ FX! Try our brand-new **Bastion Vanguard TD 3D** (120 tower variants, 210 enemy types, 6 maps) or Blocky Drift Speedway's 3D Track Builder:`,
      suggestedGames: pickRandom(games3d, 4),
      quickPrompts: ['Tips for Bastion Vanguard TD 3D', 'Tips for Apex Drift Rally 3D', 'Give me a daily dare!'],
    };
  }

  if (lower.includes('pixel') || lower.includes('retro') || lower.includes('8-bit') || lower.includes('8bit')) {
    const pixelGames = VEXORA_GAMES.filter((g) => g.category === 'pixel');
    return {
      text: `👾 Classic arcade legends reborn in full 3D PBR! Try 3D Dungeon Dash, 3D Invaders, 3D Snake Turbo, or 3D Brick Breaker:`,
      suggestedGames: pixelGames,
      quickPrompts: ['Tips for Pixel Dungeon Dash 3D', 'Give me a daily dare!', 'Show me action games'],
    };
  }

  if (lower.includes('board') || lower.includes('strategy') || lower.includes('chess') || lower.includes('puzzle') || lower.includes('chill') || lower.includes('relax') || lower.includes('think') || lower.includes('2 player') || lower.includes('friend')) {
    const boardGames = VEXORA_GAMES.filter((g) => g.category === 'board');
    return {
      text: `♟️ Ready to outsmart our 3-tier AI or challenge a friend on realistic 3D marble & glass tabletops?`,
      suggestedGames: pickRandom(boardGames, 4),
      quickPrompts: ['Tips for Chess 3D', 'Tips for 2048 Neon 3D', 'Give me a daily dare!'],
    };
  }

  if (lower.includes('action') || lower.includes('fast') || lower.includes('intense') || lower.includes('shooter') || lower.includes('reflex') || lower.includes('quick')) {
    const actionGames = VEXORA_GAMES.filter((g) => g.category === 'action');
    return {
      text: `⚡ High-adrenaline 3D action coming right up! Test your reflexes against Reactive AI challengers:`,
      suggestedGames: pickRandom(actionGames, 4),
      quickPrompts: ['Tips for Skyline Sniper 3D', 'Tips for Titan Mech Boxing 3D', 'Give me a daily dare!'],
    };
  }

  // 6. Controls / Help / How to play
  if (lower.includes('control') || lower.includes('how to') || lower.includes('help') || lower.includes('hard') || lower.includes('easy')) {
    const activeGame = activeGameId ? VEXORA_GAMES.find((g) => g.id === activeGameId) : null;
    if (activeGame) {
      return {
        text: `🎮 **${activeGame.title} Controls & Tips:**\n• Controls: ${activeGame.controls}\n• Tip: ${activeGame.tips[0]}\n• You can also switch AI Difficulty (Rookie / Pro / Apex) in the top bar anytime!`,
        suggestedGames: [activeGame],
        quickPrompts: ['Give me a daily dare!', 'Recommend a 3D game', 'Check my stats'],
      };
    }
    return {
      text: `🎮 **Quick Vexora Guide for ${profile.nickname}:**\n• **Blocky Drift Speedway**: Hold **W / ↑** for Gas, **A / D** to steer into turns, **Space** to Drift-Boost, **Shift** for Nitro, **E** for Items.\n• **3D Arcade & Board Games**: Use **WASD / Arrows** or **Mouse / Touch** (controls are shown in the top bar of every game).\n• Ask me for tips on any specific game or say "Give me a daily dare!"`,
      suggestedGames: [VEXORA_GAMES[0], VEXORA_GAMES[1], VEXORA_GAMES[14]],
      quickPrompts: ['Tips for Blocky Drift Speedway', 'Give me a daily dare!', 'Surprise me!'],
    };
  }

  // 7. Greeting / General conversational fallback
  const newest = VEXORA_GAMES.slice(25);
  const picks = newest.length >= 3 ? pickRandom(newest, 3) : pickRandom(VEXORA_GAMES, 3);
  return {
    text: `Hey ${profile.nickname}! 🤖 I'm **Vexora AI**, your built-in co-pilot across all **${totalGames} Ultra-3D games**.\n\nYou asked: "${input.trim().slice(0, 80)}"\nAsk me for **game recommendations**, **controls & pro tips** for any game, **your stats**, or a **daily dare** — or optionally add an API key in **🔑 API Key** above!`,
    suggestedGames: picks,
    quickPrompts: ['Recommend a 3D game', 'Tips for Blocky Drift Speedway', 'Give me a daily dare!', 'Check my stats'],
  };
}

// ============================================================================
// VEXORA AI MULTI-PROVIDER API KEY SETTINGS (Up-to-Date 2026 Models)
// ============================================================================
export type VexoraAiProvider = 'gemini' | 'openai' | 'anthropic' | 'groq' | 'openrouter';

export interface ProviderModelOption {
  id: string;
  label: string;
}

export interface ProviderCatalogEntry {
  id: VexoraAiProvider;
  label: string;
  defaultModel: string;
  models: ProviderModelOption[];
  placeholder: string;
}

export const VEXORA_AI_PROVIDERS: ProviderCatalogEntry[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.0-flash',
    models: [
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Recommended)' },
      { id: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash-Lite (Fastest)' },
      { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash (Classic Free Tier)' },
      { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro (High Reasoning)' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (If Enabled on Key)' },
    ],
    placeholder: 'AIza...',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast & Reliable)' },
      { id: 'gpt-4o', label: 'GPT-4o (Flagship)' },
      { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini (Fast)' },
      { id: 'gpt-4.1', label: 'GPT-4.1 (Precision)' },
    ],
    placeholder: 'sk-...',
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    defaultModel: 'claude-3-5-haiku-latest',
    models: [
      { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku (Fast)' },
      { id: 'claude-3-5-sonnet-latest', label: 'Claude 3.5 Sonnet (Balanced)' },
      { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet (Reasoning)' },
      { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
    ],
    placeholder: 'sk-ant-...',
  },
  {
    id: 'groq',
    label: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    models: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Ultra Fast)' },
      { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout 17B' },
    ],
    placeholder: 'gsk_...',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultModel: 'google/gemini-2.0-flash-001',
    models: [
      { id: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash via OpenRouter' },
      { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini via OpenRouter' },
      { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B via OpenRouter' },
      { id: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku via OpenRouter' },
    ],
    placeholder: 'sk-or-...',
  },
];

export function getProviderMeta(provider: VexoraAiProvider): ProviderCatalogEntry {
  return VEXORA_AI_PROVIDERS.find((p) => p.id === provider) ?? VEXORA_AI_PROVIDERS[0];
}

export interface VexoraAiKeyConfig {
  apiKey: string;
  provider: VexoraAiProvider;
  model: string;
  customModel: string;
}

const AI_KEY_STORAGE = 'vexora_ai_api_key_v2';
const AI_PROVIDER_STORAGE = 'vexora_ai_provider_v2';
const AI_MODEL_STORAGE = 'vexora_ai_model_v2';
const AI_CUSTOM_MODEL_STORAGE = 'vexora_ai_custom_model_v2';

let memoryKeyFallback = '';
let memoryProviderFallback: VexoraAiProvider = 'gemini';
let memoryModelFallback = 'gemini-2.0-flash';
let memoryCustomModelFallback = '';

function sanitizeProvider(raw: string | null): VexoraAiProvider {
  if (raw === 'openai' || raw === 'anthropic' || raw === 'groq' || raw === 'openrouter' || raw === 'gemini') {
    return raw;
  }
  return 'gemini';
}

export function getVexoraAiKeyConfig(): VexoraAiKeyConfig {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const apiKey = window.localStorage.getItem(AI_KEY_STORAGE) ?? memoryKeyFallback;
      const provider = sanitizeProvider(window.localStorage.getItem(AI_PROVIDER_STORAGE));
      const meta = getProviderMeta(provider);
      const savedModel = window.localStorage.getItem(AI_MODEL_STORAGE) ?? memoryModelFallback;
      const validModel = meta.models.some((m) => m.id === savedModel) ? savedModel : meta.defaultModel;
      const customModel = window.localStorage.getItem(AI_CUSTOM_MODEL_STORAGE) ?? memoryCustomModelFallback;
      return {
        apiKey: apiKey.trim(),
        provider,
        model: validModel,
        customModel: customModel.trim(),
      };
    }
  } catch {
    // Sandboxed iframe fallback
  }
  const meta = getProviderMeta(memoryProviderFallback);
  const validModel = meta.models.some((m) => m.id === memoryModelFallback) ? memoryModelFallback : meta.defaultModel;
  return {
    apiKey: memoryKeyFallback.trim(),
    provider: memoryProviderFallback,
    model: validModel,
    customModel: memoryCustomModelFallback.trim(),
  };
}

export function saveVexoraAiKeyConfig(
  apiKey: string,
  provider: VexoraAiProvider,
  model?: string,
  customModel?: string
): VexoraAiKeyConfig {
  const meta = getProviderMeta(provider);
  const cleaned = apiKey.trim();
  const chosenModel = model && meta.models.some((m) => m.id === model) ? model : meta.defaultModel;
  const cleanedCustom = (customModel ?? '').trim();

  memoryKeyFallback = cleaned;
  memoryProviderFallback = provider;
  memoryModelFallback = chosenModel;
  memoryCustomModelFallback = cleanedCustom;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (cleaned) window.localStorage.setItem(AI_KEY_STORAGE, cleaned);
      else window.localStorage.removeItem(AI_KEY_STORAGE);
      window.localStorage.setItem(AI_PROVIDER_STORAGE, provider);
      window.localStorage.setItem(AI_MODEL_STORAGE, chosenModel);
      if (cleanedCustom) window.localStorage.setItem(AI_CUSTOM_MODEL_STORAGE, cleanedCustom);
      else window.localStorage.removeItem(AI_CUSTOM_MODEL_STORAGE);
    }
  } catch {
    // Ignore SecurityError in sandboxed frames
  }
  return { apiKey: cleaned, provider, model: chosenModel, customModel: cleanedCustom };
}

export function clearVexoraAiKeyConfig(): void {
  memoryKeyFallback = '';
  memoryCustomModelFallback = '';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(AI_KEY_STORAGE);
      window.localStorage.removeItem(AI_CUSTOM_MODEL_STORAGE);
    }
  } catch {
    // Ignore
  }
}

export function getEffectiveModelId(cfg: VexoraAiKeyConfig): string {
  return cfg.customModel.trim() || cfg.model || getProviderMeta(cfg.provider).defaultModel;
}

async function parseApiError(res: Response, provider: VexoraAiProvider, modelId: string): Promise<string> {
  let detail = '';
  try {
    const raw = (await res.json()) as {
      error?: { message?: string; status?: string; type?: string } | string;
      message?: string;
    };
    if (typeof raw.error === 'string') detail = raw.error;
    else if (raw.error?.message) detail = raw.error.message;
    else if (raw.message) detail = raw.message;
  } catch {
    // Ignore non-JSON error body
  }
  const shortDetail = detail ? `: ${detail.slice(0, 140)}` : '';
  if (res.status === 401 || res.status === 403) {
    return `Invalid or unauthorized API key (HTTP ${res.status})${shortDetail}`;
  }
  if (res.status === 404) {
    const hint = provider === 'gemini' ? ' — try gemini-2.0-flash or gemini-1.5-flash' : ' — pick another model';
    return `Model "${modelId}" not available for this key (HTTP 404${hint})${shortDetail}`;
  }
  if (res.status === 429) {
    return `Rate limit / quota exceeded (HTTP 429)${shortDetail}`;
  }
  return `HTTP ${res.status}${shortDetail}`;
}

function classifyFetchError(err: unknown): string {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return 'Request timed out (15s) — check connection or try a faster model.';
  }
  if (err instanceof TypeError) {
    return 'Blocked by built-in preview sandbox (CSP blocks external API fetch) or CORS/offline. Your key works directly when hosted on GitHub Pages or opened locally!';
  }
  return err instanceof Error ? err.message : 'Network error';
}

async function callLiveAiApi(
  prompt: string,
  systemContext: string,
  cfg: VexoraAiKeyConfig,
  maxTokens = 360,
  externalSignal?: AbortSignal
): Promise<string> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 18000);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const modelId = getEffectiveModelId(cfg);

  try {
    if (cfg.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemContext }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: { maxOutputTokens: maxTokens, temperature: 0.75 },
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(await parseApiError(res, cfg.provider, modelId));
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const replyText = data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim();
      if (!replyText) throw new Error('Empty response from Gemini');
      return replyText;
    }

    if (cfg.provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cfg.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: maxTokens,
          system: systemContext,
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(await parseApiError(res, cfg.provider, modelId));
      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const replyText = data.content?.find((c) => c.text)?.text?.trim();
      if (!replyText) throw new Error('Empty response from Anthropic');
      return replyText;
    }

    // OpenAI-compatible endpoints: OpenAI, Groq, OpenRouter
    const endpoint =
      cfg.provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : cfg.provider === 'openrouter'
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    };
    if (cfg.provider === 'openrouter') {
      if (typeof window !== 'undefined' && window.location?.origin) {
        headers['HTTP-Referer'] = window.location.origin;
      }
      headers['X-Title'] = 'Vexora 3D Portal';
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelId,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: systemContext },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(await parseApiError(res, cfg.provider, modelId));
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const replyText = data.choices?.[0]?.message?.content?.trim();
    if (!replyText) throw new Error(`Empty response from ${getProviderMeta(cfg.provider).label}`);
    return replyText;
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function callVexoraAiRaw(
  prompt: string,
  systemContext: string,
  maxTokens = 650,
  signal?: AbortSignal
): Promise<string> {
  const cfg = getVexoraAiKeyConfig();
  if (!cfg.apiKey) {
    throw new Error('No Vexora AI API key configured. Open Vexora AI → 🔑 API Key to add your key.');
  }
  try {
    return await callLiveAiApi(prompt, systemContext, cfg, maxTokens, signal);
  } catch (err) {
    throw new Error(classifyFetchError(err));
  }
}

export async function testVexoraAiApiKey(
  apiKey: string,
  provider: VexoraAiProvider,
  model?: string,
  customModel?: string
): Promise<{ ok: boolean; message: string }> {
  const cleaned = apiKey.trim();
  if (!cleaned) return { ok: false, message: 'Enter an API key first.' };
  const meta = getProviderMeta(provider);
  const cfg: VexoraAiKeyConfig = {
    apiKey: cleaned,
    provider,
    model: model || meta.defaultModel,
    customModel: (customModel ?? '').trim(),
  };
  try {
    const reply = await callLiveAiApi(
      'Say "Vexora AI Connected!" in 5 words or less.',
      'You are Vexora AI, an arcade companion.',
      cfg
    );
    return {
      ok: true,
      message: `Connected (${meta.label} · ${getEffectiveModelId(cfg)}): ${reply.slice(0, 80)}`,
    };
  } catch (err) {
    const reason = classifyFetchError(err);
    return {
      ok: false,
      message: `${meta.label} (${getEffectiveModelId(cfg)}): ${reason}`,
    };
  }
}

export async function generateVexoraAiReplyAsync(
  input: string,
  profile: VexoraProfile,
  activeGameId?: string | null
): Promise<AiReply> {
  const offlineReply = generateVexoraAiReply(input, profile, activeGameId);
  const cfg = getVexoraAiKeyConfig();
  if (!cfg.apiKey) {
    return offlineReply;
  }

  const activeGame = activeGameId ? VEXORA_GAMES.find((g) => g.id === activeGameId) : null;
  const sysPrompt = `You are Vexora AI, an upbeat reactive arcade co-pilot inside the Vexora ${VEXORA_GAMES.length}-Game 3D Portal. Player: ${profile.nickname} (${profile.coins} coins, ${profile.xp} XP). ${activeGame ? `Currently playing: ${activeGame.title}.` : `Currently in the ${VEXORA_GAMES.length}-game hub.`} Keep answers concise (2-4 sentences), helpful, and fun.`;

  try {
    const liveText = await callLiveAiApi(input, sysPrompt, cfg);
    const provLabel = getProviderMeta(cfg.provider).label;
    return {
      text: `${liveText}\n\n_(⚡ Live ${provLabel} · ${getEffectiveModelId(cfg)})_`,
      suggestedGames: offlineReply.suggestedGames,
      quickPrompts: offlineReply.quickPrompts,
    };
  } catch (err) {
    const reason = classifyFetchError(err);
    return {
      ...offlineReply,
      text: `${offlineReply.text}\n\n_(Built-in Vexora AI fallback — ${reason})_`,
    };
  }
}
