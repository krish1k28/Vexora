import { MiniGameFactory } from '../types';
import {
  createAsteroidsBlitz,
  createCyberSlash,
  createFlappyJet,
  createLaserReflex,
  createMeteorDodge,
  createTankArena,
} from './actionGames';
import {
  create2048Neon,
  createCheckersGame,
  createChessGame,
  createConnectFourGame,
  createMinesweeperGame,
  createTicTacToeUltimate,
} from './boardGames';
import {
  createApexDriftRally3D,
  createHyperAirHockey3D,
  createNeonStrikeBowling3D,
  createSkylineSniper3D,
  createTitanMechBoxing3D,
} from './expansion30Games';
import {
  createAbyssalSubCommand3D,
  createBastionSiege3D,
  createCyberMechArena3D,
  createSkywardParkour3D,
  createStarforgeDogfighter3D,
} from './hyper3DGames';
import {
  createBrickBreaker,
  createPixelDungeonDash,
  createPixelSnakeTurbo,
  createRetroInvaders,
} from './pixelGames';
import {
  createNeonCubeRunner3D,
  createOrbitalBlaster3D,
  createSkyHopper3D,
} from './threeDGames';
import { createAiTriviaShowdown } from './aiTriviaGame';
import { createBastionVanguardTD3D } from './towerDefense3D';

export const MINI_GAME_REGISTRY: Record<string, MiniGameFactory> = {
  // 3D (2–4)
  'neon-cube-runner-3d': createNeonCubeRunner3D,
  'sky-hopper-3d': createSkyHopper3D,
  'orbital-blaster-3d': createOrbitalBlaster3D,
  // Pixel (5–8)
  'pixel-dungeon-dash': createPixelDungeonDash,
  'retro-invaders': createRetroInvaders,
  'pixel-snake-turbo': createPixelSnakeTurbo,
  '8-bit-brick-breaker': createBrickBreaker,
  // Action (9–14)
  'cyber-slash': createCyberSlash,
  'meteor-dodge': createMeteorDodge,
  'laser-reflex': createLaserReflex,
  'tank-arena': createTankArena,
  'flappy-jet': createFlappyJet,
  'asteroids-blitz': createAsteroidsBlitz,
  // Board & Strategy (15–20)
  'vexora-chess': createChessGame,
  'vexora-checkers': createCheckersGame,
  'tic-tac-toe-ultimate': createTicTacToeUltimate,
  'connect-four': createConnectFourGame,
  minesweeper: createMinesweeperGame,
  '2048-neon': create2048Neon,
  // Hyper-Realistic 3D Expansion (21–25)
  'cyber-mech-arena': createCyberMechArena3D,
  'abyssal-sub-command': createAbyssalSubCommand3D,
  'skyward-parkour': createSkywardParkour3D,
  'starforge-dogfighter': createStarforgeDogfighter3D,
  'bastion-siege': createBastionSiege3D,
  // Ultra-Realistic 30-Game Expansion (26–30)
  'apex-drift-rally': createApexDriftRally3D,
  'neon-strike-bowling': createNeonStrikeBowling3D,
  'skyline-sniper': createSkylineSniper3D,
  'hyper-air-hockey': createHyperAirHockey3D,
  'titan-mech-boxing': createTitanMechBoxing3D,
  // Tactical Fortress Tower Defense (31)
  'bastion-vanguard-td': createBastionVanguardTD3D,
  // AI Trivia Studio (32, API Key Required)
  'ai-trivia-showdown': createAiTriviaShowdown,
};
