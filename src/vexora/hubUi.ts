import {
  VEXORA_ACHIEVEMENTS,
  VEXORA_AVATARS,
  VEXORA_GAMES,
  VEXORA_SHOP_ITEMS,
  getGameById,
} from './catalog';
import { getActiveUltraStage, setMobileGamepad, setNextStageContext } from './engine3d';
import {
  MUTATOR_DEFS,
  POWERUP_DEFS,
  UNIVERSAL_44_FEATURES,
  getGameSpecificFeatures,
  getTotalFeatureCount,
} from './features50';
import { MINI_GAME_REGISTRY } from './games/registry';
import { VexoraHubEffects } from './hubEffects';
import { vexoraSfx } from './sfx';
import {
  evaluateAchievements,
  getPlayerLevel,
  getTodayKey,
  hydrateProfileAsync,
  loadProfileSync,
  recordLeaderboardScore,
  saveProfile,
} from './storage';
import { injectVexoraStyles } from './styles';
import {
  ActiveMiniGame,
  BgmMoodPreset,
  CameraAnglePreset,
  DifficultyLevel,
  FilterCategory,
  GameMeta,
  GameMutatorId,
  GameOverSummary,
  PlayerSkinId,
  PowerUpId,
  QualityPreset,
  TimeOfDayPreset,
  TrailStylePreset,
  VexoraProfile,
  VisualFilterPreset,
  WeatherPreset,
} from './types';
import {
  VEXORA_AI_PROVIDERS,
  VexoraAiProvider,
  clearVexoraAiKeyConfig,
  generateVexoraAiReply,
  generateVexoraAiReplyAsync,
  getEffectiveModelId,
  getProviderMeta,
  getVexoraAiKeyConfig,
  saveVexoraAiKeyConfig,
  testVexoraAiApiKey,
} from './vexoraAi';

export interface RacingBridge {
  enterRacing: () => void;
  exitRacing: () => void;
  getRacingScore: () => number;
  triggerRacingFeature?: (featureId: string) => void;
  setRacingDifficulty?: (d: DifficultyLevel) => void;
  setRacingQuality?: (q: QualityPreset) => void;
  toggleRacingPhotoMode?: () => void;
}

interface ChatEntry {
  sender: 'bot' | 'user';
  text: string;
  suggestedGames?: GameMeta[];
}

export class VexoraPortal {
  private profile: VexoraProfile;
  private filter: FilterCategory = 'all';
  private searchQuery = '';
  private activeGameMeta: GameMeta | null = null;
  private activeMiniGame: ActiveMiniGame | null = null;
  private isRacingActive = false;
  private theaterMode = false;
  private isPaused = false;
  private aiKeyPanelOpen = false;
  private aiKeyStatus = '';
  private aiBusy = false;
  private activeDeckTab: 'gameplay' | 'visuals' | 'game' | 'perf' | 'missions' = 'gameplay';
  private activeShopTab: 'all' | 'homepage_skin' | 'trail' | 'skin' | 'upgrade' | 'prestige' = 'all';

  private rootEl!: HTMLDivElement;
  private hubEffects!: VexoraHubEffects;
  private stageEl!: HTMLDivElement;
  private racingBackBtn!: HTMLButtonElement;
  private racingFxBtn!: HTMLButtonElement;
  private aiDrawerEl!: HTMLDivElement;
  private modalBackdropEl!: HTMLDivElement;
  private toastEl!: HTMLDivElement;
  private toastTimer: number | null = null;

  private chatHistory: ChatEntry[] = [];
  private quickPrompts: string[] = [
    'Recommend a 3D game',
    'Quick 3D board game?',
    'Give me a daily dare!',
    'Tips for Chess 3D',
  ];

  private racingBridge: RacingBridge;

  constructor(racingBridge: RacingBridge) {
    this.racingBridge = racingBridge;
    this.profile = loadProfileSync();
    vexoraSfx.enabled = this.profile.sfxEnabled;
    vexoraSfx.hapticsEnabled = this.profile.hapticsEnabled ?? true;
    injectVexoraStyles();
    this.buildShell();
    this.hubEffects = new VexoraHubEffects(this.rootEl);
    this.hubEffects.setSkin(this.profile.activeHomepageSkin, this.rootEl);
    this.hubEffects.setTrail(this.profile.activeTrail);
    this.bindGlobalHotkeys();
    this.renderHub();

    this.chatHistory.push({
      sender: 'bot',
      text: `Welcome to **Vexora Ultra 3D**, ${this.profile.nickname}! 🤖 Explore **${VEXORA_GAMES.length} 3D games**—including the brand-new **Bastion Vanguard TD 3D** (120 tower variants, 210 enemy types, 6 maps) and **Blocky Drift Speedway** with 3D Track Builder!`,
      suggestedGames: [VEXORA_GAMES[VEXORA_GAMES.length - 1], VEXORA_GAMES[0], VEXORA_GAMES[14]],
    });
    this.renderAiDrawer();

    void hydrateProfileAsync().then((hydrated) => {
      this.profile = hydrated;
      vexoraSfx.enabled = this.profile.sfxEnabled;
      vexoraSfx.hapticsEnabled = this.profile.hapticsEnabled ?? true;
      this.hubEffects.setSkin(this.profile.activeHomepageSkin, this.rootEl);
      this.hubEffects.setTrail(this.profile.activeTrail);
      this.renderHub();
    });
  }

  private bindGlobalHotkeys(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.activeGameMeta || this.isRacingActive) return;
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const stage = getActiveUltraStage();
      if (!stage) return;

      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) {
        this.openFeaturesModal(this.activeGameMeta);
      } else if (e.code === 'KeyX') {
        stage.triggerOverdrive();
      } else if (e.code === 'KeyZ') {
        stage.triggerSpecial();
      } else if (e.code === 'KeyV') {
        stage.togglePhotoMode();
      } else if (e.code === 'KeyP') {
        this.isPaused = !this.isPaused;
        this.activeMiniGame?.setPaused?.(this.isPaused);
      }
    });
  }

  public getActiveGameId(): string | null {
    return this.activeGameMeta?.id ?? null;
  }

  public isInHub(): boolean {
    return !this.activeGameMeta;
  }

  public isPlayingRacing(): boolean {
    return this.isRacingActive;
  }

  public getCurrentScore(): number {
    if (this.isRacingActive) return this.racingBridge.getRacingScore();
    return this.activeMiniGame?.getScore() ?? 0;
  }

  public simActiveMiniGame(dt: number): void {
    this.activeMiniGame?.simStep?.(dt);
  }

  public getProfile(): VexoraProfile {
    return this.profile;
  }

  private lastToastMsg = '';
  private lastToastTs = 0;

  private showToast(msg: string): void {
    const now = performance.now();
    if (msg === this.lastToastMsg && now - this.lastToastTs < 2000) return;
    this.lastToastMsg = msg;
    this.lastToastTs = now;
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 1800);
  }

  private persistAndCheckAchievements(): void {
    const unlocked = evaluateAchievements(this.profile);
    saveProfile(this.profile);
    if (unlocked.length > 0) {
      vexoraSfx.win();
      this.showToast(`🏆 Achievement Unlocked: ${unlocked[0].title} (+${unlocked[0].rewardCoins} Coins!)`);
    }
  }

  private buildShell(): void {
    this.rootEl = document.createElement('div');
    this.rootEl.id = 'vexora-root';
    document.body.appendChild(this.rootEl);

    this.stageEl = document.createElement('div');
    this.stageEl.id = 'vexora-stage';
    this.stageEl.className = 'hidden';
    document.body.appendChild(this.stageEl);

    this.racingBackBtn = document.createElement('button');
    this.racingBackBtn.id = 'vexora-racing-back-btn';
    this.racingBackBtn.type = 'button';
    this.racingBackBtn.className = 'hidden';
    this.racingBackBtn.textContent = '← Back to Vexora';
    this.racingBackBtn.addEventListener('click', () => {
      this.backToHub();
    });
    document.body.appendChild(this.racingBackBtn);

    this.racingFxBtn = document.createElement('button');
    this.racingFxBtn.id = 'vexora-racing-fx-btn';
    this.racingFxBtn.type = 'button';
    this.racingFxBtn.className = 'hidden';
    this.racingFxBtn.textContent = '⚡ 50 FX Deck';
    this.racingFxBtn.addEventListener('click', () => {
      vexoraSfx.click();
      const racingMeta = getGameById('blocky-drift-speedway');
      if (racingMeta) this.openFeaturesModal(racingMeta);
    });
    document.body.appendChild(this.racingFxBtn);

    this.aiDrawerEl = document.createElement('div');
    this.aiDrawerEl.id = 'vexora-ai-drawer';
    this.aiDrawerEl.className = 'hidden';
    document.body.appendChild(this.aiDrawerEl);

    this.modalBackdropEl = document.createElement('div');
    this.modalBackdropEl.className = 'vx-modal-backdrop hidden';
    this.modalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.modalBackdropEl) this.closeModal();
    });
    document.body.appendChild(this.modalBackdropEl);

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'vx-toast hidden';
    document.body.appendChild(this.toastEl);
  }

  private dailySpinCountdownTimer: number | null = null;

  private closeModal(): void {
    if (this.dailySpinCountdownTimer !== null) {
      window.clearInterval(this.dailySpinCountdownTimer);
      this.dailySpinCountdownTimer = null;
    }
    this.modalBackdropEl.classList.add('hidden');
    this.modalBackdropEl.innerHTML = '';
  }

  public launchGame(gameId: string): void {
    const meta = getGameById(gameId);
    if (!meta) return;
    vexoraSfx.stopAll();
    vexoraSfx.launch();
    this.closeModal();
    this.aiDrawerEl.classList.add('hidden');
    this.isPaused = false;

    if (this.activeMiniGame) {
      this.activeMiniGame.destroy();
      this.activeMiniGame = null;
    }

    this.activeGameMeta = meta;
    this.profile.gamesPlayed[meta.id] = (this.profile.gamesPlayed[meta.id] ?? 0) + 1;
    this.profile.xp += 15;
    this.persistAndCheckAchievements();

    this.hubEffects.setActive(false);

    if (meta.isRacingFlagship) {
      this.isRacingActive = true;
      this.rootEl.classList.add('hidden');
      this.stageEl.classList.add('hidden');
      this.racingBackBtn.classList.remove('hidden');
      this.racingFxBtn.classList.remove('hidden');
      this.racingBridge.setRacingDifficulty?.(this.profile.difficulty);
      this.racingBridge.enterRacing();
      return;
    }

    this.isRacingActive = false;
    this.racingBackBtn.classList.add('hidden');
    this.racingFxBtn.classList.add('hidden');
    this.racingBridge.exitRacing();
    this.rootEl.classList.add('hidden');
    this.stageEl.classList.remove('hidden');
    this.stageEl.classList.toggle('theater', this.theaterMode);

    const best = this.profile.highScores[meta.id] ?? 0;
    const totalFeats = getTotalFeatureCount(meta.id);
    this.stageEl.innerHTML = `
      <div class="vx-stage-bar">
        <div class="vx-stage-left">
          <button type="button" class="vx-btn" data-back>← Portal</button>
          <span class="vx-stage-title">${meta.icon} ${meta.title}</span>
          <span class="vx-cat-tag">${meta.badge}</span>
        </div>
        <div class="vx-stage-right">
          <span class="vx-score-pill">SCORE: <strong data-live-score>0</strong></span>
          <span class="vx-score-pill" style="color:#facc15;border-color:rgba(250,204,21,0.4)">BEST: <strong data-best-score>${best}</strong></span>
          <span class="vx-score-pill" style="color:#fde047;border-color:rgba(250,204,21,0.45)">🪙 <strong data-live-coins>${this.profile.coins}</strong></span>
          <button type="button" class="vx-btn vx-btn-accent" data-features title="Open ${totalFeats}-Feature Control Deck [F]">⚡ ${totalFeats} FX</button>
          <select class="vx-select" data-diff title="Difficulty Level">
            <option value="rookie" ${this.profile.difficulty === 'rookie' ? 'selected' : ''}>Diff: Easy</option>
            <option value="pro" ${this.profile.difficulty === 'pro' ? 'selected' : ''}>Diff: Normal</option>
            <option value="apex" ${this.profile.difficulty === 'apex' ? 'selected' : ''}>Diff: Hard</option>
            <option value="legend" ${this.profile.difficulty === 'legend' ? 'selected' : ''}>Diff: Extreme</option>
          </select>
          <select class="vx-select" data-qual title="3D Graphics Quality (Turbo = Zero Lag)">
            <option value="turbo" ${this.profile.quality === 'turbo' ? 'selected' : ''}>3D: Turbo (0-Lag)</option>
            <option value="balanced" ${this.profile.quality === 'balanced' ? 'selected' : ''}>3D: Smooth</option>
            <option value="auto" ${this.profile.quality === 'auto' ? 'selected' : ''}>3D: Auto DRS</option>
            <option value="high" ${this.profile.quality === 'high' ? 'selected' : ''}>3D: High</option>
            <option value="ultra" ${this.profile.quality === 'ultra' ? 'selected' : ''}>3D: Ultra</option>
          </select>
          <button type="button" class="vx-btn" data-pause title="Pause [P]">⏸</button>
          <button type="button" class="vx-btn vx-btn-primary" data-stage-ai title="Ask Vexora AI for tips">🤖 AI</button>
          <button type="button" class="vx-btn vx-btn-accent" data-shop title="Vexora Shop">🛒</button>
          <button type="button" class="vx-btn" data-theater title="Theater Fullscreen">${this.theaterMode ? '↙' : '⛶'}</button>
          <button type="button" class="vx-btn vx-btn-primary" data-restart title="Restart Match">↻</button>
        </div>
      </div>
      <div class="vx-stage-status">
        <span data-status-text>Loading Ultra 3D Engine...</span>
        <span style="color:#94a3b8">${meta.controls}</span>
      </div>
      <div class="vx-stage-body">
        <div class="vx-game-mount" data-game-mount></div>
      </div>
    `;

    const scoreEl = this.stageEl.querySelector<HTMLElement>('[data-live-score]')!;
    const bestEl = this.stageEl.querySelector<HTMLElement>('[data-best-score]')!;
    const coinsEl = this.stageEl.querySelector<HTMLElement>('[data-live-coins]')!;
    const statusEl = this.stageEl.querySelector<HTMLElement>('[data-status-text]')!;
    const mountEl = this.stageEl.querySelector<HTMLElement>('[data-game-mount]')!;

    let matchLiveCoinsEarned = 0;
    const awardLiveCoins = (amount: number, _reason?: string) => {
      if (matchLiveCoinsEarned >= 12) return;
      const mult = this.profile.ownedUpgrades.includes('upg_coin_magnet') ? 1.2 : 1.0;
      const gained = Math.max(1, Math.min(12 - matchLiveCoinsEarned, Math.round(amount * 0.25 * mult)));
      matchLiveCoinsEarned += gained;
      this.profile.coins += gained;
      coinsEl.textContent = String(this.profile.coins);
      saveProfile(this.profile);
    };

    this.stageEl.querySelector('[data-back]')?.addEventListener('click', () => {
      this.backToHub();
    });
    this.stageEl.querySelector('[data-restart]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.isPaused = false;
      matchLiveCoinsEarned = 0;
      this.activeMiniGame?.restart();
    });
    this.stageEl.querySelector('[data-pause]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.isPaused = !this.isPaused;
      this.activeMiniGame?.setPaused?.(this.isPaused);
    });
    this.stageEl.querySelector('[data-stage-ai]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.openAiDrawer();
    });
    this.stageEl.querySelector('[data-shop]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.openShopModal();
    });
    this.stageEl.querySelector('[data-features]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.openFeaturesModal(meta);
    });
    this.stageEl.querySelector('[data-theater]')?.addEventListener('click', (e) => {
      vexoraSfx.click();
      this.theaterMode = !this.theaterMode;
      this.stageEl.classList.toggle('theater', this.theaterMode);
      (e.currentTarget as HTMLButtonElement).textContent = this.theaterMode ? '↙' : '⛶';
      window.dispatchEvent(new Event('resize'));
    });

    const diffSel = this.stageEl.querySelector<HTMLSelectElement>('[data-diff]');
    diffSel?.addEventListener('change', () => {
      this.profile.difficulty = diffSel.value as DifficultyLevel;
      saveProfile(this.profile);
      this.activeMiniGame?.setDifficulty?.(this.profile.difficulty);
      const labelMap: Record<DifficultyLevel, string> = {
        rookie: 'EASY',
        pro: 'NORMAL',
        apex: 'HARD',
        legend: 'EXTREME',
      };
      this.showToast(`Difficulty set to ${labelMap[this.profile.difficulty]}`);
    });

    const qualSel = this.stageEl.querySelector<HTMLSelectElement>('[data-qual]');
    qualSel?.addEventListener('change', () => {
      this.profile.quality = qualSel.value as QualityPreset;
      saveProfile(this.profile);
      this.activeMiniGame?.setQuality?.(this.profile.quality);
      this.showToast(`3D Quality set to ${this.profile.quality.toUpperCase()}`);
    });

    const factory = MINI_GAME_REGISTRY[meta.id];
    if (factory) {
      setNextStageContext({
        gameId: meta.id,
        onCoinsEarned: awardLiveCoins,
      });
      let lastDisplayedScore = -1;
      let lastScoreDomTs = 0;
      let lastDisplayedStatus = '';
      let nextReactMilestone = 100;
      this.activeMiniGame = factory(mountEl, {
        gameId: meta.id,
        difficulty: this.profile.difficulty,
        quality: this.profile.quality,
        activeSkin: this.profile.activeSkin,
        ownedUpgrades: [...this.profile.ownedUpgrades],
        onCoinsEarned: awardLiveCoins,
        onScore: (sc) => {
          if (sc === 0) nextReactMilestone = 100;
          if (sc === lastDisplayedScore) return;
          const now = performance.now();
          if (sc !== 0 && now - lastScoreDomTs < 85 && Math.abs(sc - lastDisplayedScore) < 25) return;
          lastDisplayedScore = sc;
          lastScoreDomTs = now;
          scoreEl.textContent = String(sc);
          const activeStage = getActiveUltraStage();
          activeStage?.notifyScoreProgress(sc);
          if (sc >= nextReactMilestone) {
            nextReactMilestone = sc + 120;
            activeStage?.triggerAiReaction('player_score', `${sc} pts`);
          }
          const prevBest = this.profile.highScores[meta.id] ?? 0;
          if (sc > prevBest) {
            this.profile.highScores[meta.id] = sc;
            bestEl.textContent = String(sc);
          }
        },
        onGameOver: (finalScore, won, aiNote): GameOverSummary => {
          lastDisplayedScore = finalScore;
          scoreEl.textContent = String(finalScore);
          const prevBest = this.profile.highScores[meta.id] ?? 0;
          if (finalScore > prevBest) {
            this.profile.highScores[meta.id] = finalScore;
            bestEl.textContent = String(finalScore);
          }
          recordLeaderboardScore(this.profile, meta.id, finalScore);
          const mult = this.profile.ownedUpgrades.includes('upg_coin_magnet') ? 1.2 : 1.0;
          const diffMult =
            this.profile.difficulty === 'legend'
              ? 1.65
              : this.profile.difficulty === 'apex'
                ? 1.3
                : this.profile.difficulty === 'rookie'
                  ? 0.7
                  : 1.0;
          const baseCoins = Math.max(3, Math.min(34, Math.round(finalScore / 140) + (won ? 10 : 2)));
          const coinsEarned = Math.min(60, Math.round(baseCoins * mult * diffMult));
          const xpEarned = Math.round(
            Math.max(10, Math.min(110, Math.round(finalScore / 28) + (won ? 28 : 8))) * mult
          );
          this.profile.coins += coinsEarned;
          this.profile.xp += xpEarned;
          coinsEl.textContent = String(this.profile.coins);
          this.persistAndCheckAchievements();
          this.showToast(`+${coinsEarned} 🪙 Coins & +${xpEarned} ⚡ XP earned!`);
          return { finalScore, won, coinsEarned, xpEarned, aiNote };
        },
        onStatus: (text) => {
          if (text === lastDisplayedStatus) return;
          lastDisplayedStatus = text;
          statusEl.textContent = text;
        },
        onOpenShop: () => this.openShopModal(),
        onBackToHub: () => this.backToHub(),
        onOpenAiKeySettings: () => {
          this.aiKeyPanelOpen = true;
          this.openAiDrawer();
        },
      });
      (document.activeElement as HTMLElement | null)?.blur?.();
      const stageCanvas = mountEl.querySelector<HTMLCanvasElement>('canvas');
      if (stageCanvas) {
        if (!stageCanvas.hasAttribute('tabindex')) stageCanvas.tabIndex = 0;
        stageCanvas.focus({ preventScroll: true });
      }
    }
  }

  public backToHub(): void {
    setMobileGamepad(null);
    // Immediately stop ALL active audio/BGM/SFX from any game so nothing lingers on the homepage!
    vexoraSfx.stopAll();
    if (this.isRacingActive) {
      const rScore = this.racingBridge.getRacingScore();
      if (rScore > (this.profile.highScores['blocky-drift-speedway'] ?? 0)) {
        this.profile.highScores['blocky-drift-speedway'] = rScore;
      }
      this.racingBridge.exitRacing();
      this.isRacingActive = false;
    }
    if (this.activeMiniGame) {
      const sc = this.activeMiniGame.getScore();
      if (this.activeGameMeta && sc > (this.profile.highScores[this.activeGameMeta.id] ?? 0)) {
        this.profile.highScores[this.activeGameMeta.id] = sc;
      }
      this.activeMiniGame.destroy();
      this.activeMiniGame = null;
    }
    this.activeGameMeta = null;
    this.isPaused = false;
    this.persistAndCheckAchievements();
    this.racingBackBtn.classList.add('hidden');
    this.racingFxBtn.classList.add('hidden');
    this.stageEl.classList.add('hidden');
    this.stageEl.innerHTML = '';
    this.rootEl.classList.remove('hidden');
    this.hubEffects.setActive(true);
    this.renderHub();
  }

  private getFilteredGames(): GameMeta[] {
    const q = this.searchQuery.trim().toLowerCase();
    return VEXORA_GAMES.filter((g) => {
      if (this.filter === 'favorites' && !this.profile.favorites.includes(g.id)) return false;
      if (this.filter !== 'all' && this.filter !== 'favorites' && g.category !== this.filter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q) ||
        g.badge.toLowerCase().includes(q) ||
        g.category.includes(q)
      );
    });
  }

  private buildCardsHtml(filtered: GameMeta[]): string {
    if (filtered.length === 0) {
      return '<div style="grid-column:1/-1;text-align:center;padding:40px;color:#94a3b8">No games match your search. Try clearing the search filter!</div>';
    }
    const hasAiKey = getVexoraAiKeyConfig().apiKey.length > 0;
    return filtered
      .map((g) => {
        const isFav = this.profile.favorites.includes(g.id);
        const best = this.profile.highScores[g.id] ?? 0;
        const featCount = getTotalFeatureCount(g.id);
        const isKeyLocked = Boolean(g.requiresApiKey && !hasAiKey);
        const pillText = g.requiresApiKey
          ? isKeyLocked
            ? '🔒 API KEY REQUIRED'
            : '🔑 AI KEY READY'
          : g.isRacingFlagship
            ? `🛠️ BUILD · ${featCount} FX`
            : `⚡ ${featCount} FX`;
        const playLabel = isKeyLocked ? '🔒 ADD API KEY TO PLAY' : g.requiresApiKey ? '🧠 PLAY AI TRIVIA' : '▶ PLAY 3D';
        return `
        <article class="vx-card" data-game-card="${g.id}">
          <div class="vx-card-thumb" style="background: linear-gradient(135deg, ${g.accent}52 0%, ${g.accent2}58 100%), #0c142a;">
            <span class="vx-card-num">#${String(g.number).padStart(2, '0')}</span>
            ${g.isNewHyper3D ? '<span class="vx-new-pill">HYPER 3D</span>' : ''}
            <span class="vx-3d-pill">${pillText}</span>
            <button type="button" class="vx-fav-btn ${isFav ? 'active' : ''}" data-fav="${g.id}" title="Toggle Favorite">${isFav ? '♥' : '♡'}</button>
            <div class="vx-card-icon">${g.icon}</div>
          </div>
          <div class="vx-card-body">
            <div class="vx-card-meta">
              <span class="vx-cat-tag">${g.badge}</span>
              ${best > 0 ? `<span class="vx-best-tag">★ ${best}</span>` : ''}
            </div>
            <h3 class="vx-card-title">${g.title}</h3>
            <p class="vx-card-desc">${g.tagline}</p>
            <button type="button" class="vx-btn ${isKeyLocked ? '' : 'vx-btn-primary'} vx-card-play" data-launch="${g.id}">${playLabel}</button>
          </div>
        </article>`;
      })
      .join('');
  }

  private updateHubGridOnly(): void {
    const filtered = this.getFilteredGames();
    const gridEl = this.rootEl.querySelector<HTMLElement>('[data-hub-grid]');
    const countEl = this.rootEl.querySelector<HTMLElement>('[data-hub-count]');
    if (gridEl) gridEl.innerHTML = this.buildCardsHtml(filtered);
    if (countEl) countEl.textContent = String(filtered.length);
    this.rootEl.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === this.filter);
    });
    const favBtn = this.rootEl.querySelector<HTMLButtonElement>('[data-filter="favorites"]');
    if (favBtn) favBtn.textContent = `❤️ Favorites (${this.profile.favorites.length})`;
  }

  private renderHub(): void {
    const lvl = getPlayerLevel(this.profile.xp);
    const filtered = this.getFilteredGames();
    const playedCount = Object.keys(this.profile.gamesPlayed).length;
    const totalBest = Object.values(this.profile.highScores).reduce((a, b) => a + b, 0);

    const catCounts = {
      all: VEXORA_GAMES.length,
      '3d': VEXORA_GAMES.filter((g) => g.category === '3d').length,
      pixel: VEXORA_GAMES.filter((g) => g.category === 'pixel').length,
      action: VEXORA_GAMES.filter((g) => g.category === 'action').length,
      board: VEXORA_GAMES.filter((g) => g.category === 'board').length,
      favorites: this.profile.favorites.length,
    };

    const cardsHtml = this.buildCardsHtml(filtered);
    const totalGames = VEXORA_GAMES.length;
    const badgePrefix = this.profile.activeBadge ? `${this.profile.activeBadge} ` : '';
    const titleSuffix = this.profile.activeTitle ? ` · <span style="color:#facc15">${this.profile.activeTitle}</span>` : '';
    this.rootEl.innerHTML = `
      <header class="vx-nav">
        <div class="vx-brand" data-reset-filter>
          <div class="vx-logo-badge">V</div>
          <div class="vx-logo-wrap">
            <span class="vx-logo-text">VEXORA</span>
            <span class="vx-logo-sub">${totalGames} GAMES · ZERO-LAG 3D</span>
          </div>
        </div>

        <div class="vx-search-wrap">
          <input id="vx-search-input" class="vx-search" type="search" placeholder="Search ${totalGames} Ultra-3D games..." value="${this.searchQuery.replace(/"/g, '&quot;')}">
        </div>

        <div class="vx-nav-actions">
          <button type="button" class="vx-btn vx-btn-accent" data-open-shop>🛒 Shop</button>
          <button type="button" class="vx-btn" data-daily-spin>🎡 Daily Spin</button>
          <button type="button" class="vx-btn" data-achievements>🏆 ${this.profile.unlockedAchievements.length}/${VEXORA_ACHIEVEMENTS.length}</button>
          <button type="button" class="vx-btn" data-sfx-toggle>${this.profile.sfxEnabled ? '🔊 SFX' : '🔇'}</button>
          <button type="button" class="vx-btn vx-btn-primary" data-open-ai>🤖 Vexora AI</button>
          <button type="button" class="vx-profile-pill" data-open-profile>
            <span class="vx-avatar-dot">${this.profile.avatar}</span>
            <span><strong>${badgePrefix}${this.profile.nickname}</strong>${titleSuffix} · Lv.${lvl.level} · 🪙${this.profile.coins.toLocaleString()}</span>
          </button>
        </div>
      </header>

      <main class="vx-main">
        <section class="vx-hero">
          <div class="vx-hero-left">
            <span class="vx-kicker">⚡ ${totalGames} GAMES · 4 DIFFICULTY TIERS · PRESTIGE SHOP · AI TRIVIA STUDIO</span>
            <h1>Vexora ${totalGames}-Game 3D Portal</h1>
            <p>Play ${totalGames} challenging Three.js 3D realms—including <strong>Blocky Drift Speedway</strong>, <strong>Bastion Vanguard TD 3D</strong>, and the new API-key-powered <strong>AI Trivia Studio</strong>!</p>
            <div class="vx-hero-cta-row">
              <button type="button" class="vx-btn vx-btn-primary" id="vx-hero-play-btn" data-launch="blocky-drift-speedway" style="padding:10px 18px;font-size:14.5px">🏎️ PLAY BLOCKY DRIFT SPEEDWAY</button>
              <button type="button" class="vx-btn vx-btn-accent" data-open-shop>🛒 Prestige Shop &amp; Skins</button>
              <button type="button" class="vx-btn" data-surprise>🎲 Surprise Game</button>
            </div>
          </div>
          <div class="vx-hero-stats">
            <div class="vx-stat-box">
              <div class="vx-stat-val">4 Tiers</div>
              <div class="vx-stat-lbl">Difficulty</div>
            </div>
            <div class="vx-stat-box">
              <div class="vx-stat-val">${playedCount}/${totalGames}</div>
              <div class="vx-stat-lbl">Explored</div>
            </div>
            <div class="vx-stat-box">
              <div class="vx-stat-val">${totalBest}</div>
              <div class="vx-stat-lbl">Total Best</div>
            </div>
          </div>
        </section>

        <section class="vx-filters">
          <div class="vx-filter-pills">
            <button type="button" class="vx-chip ${this.filter === 'all' ? 'active' : ''}" data-filter="all">All (${catCounts.all})</button>
            <button type="button" class="vx-chip ${this.filter === '3d' ? 'active' : ''}" data-filter="3d">🏎️ Speed &amp; Space (${catCounts['3d']})</button>
            <button type="button" class="vx-chip ${this.filter === 'pixel' ? 'active' : ''}" data-filter="pixel">👾 3D Retro (${catCounts.pixel})</button>
            <button type="button" class="vx-chip ${this.filter === 'action' ? 'active' : ''}" data-filter="action">⚡ 3D Action (${catCounts.action})</button>
            <button type="button" class="vx-chip ${this.filter === 'board' ? 'active' : ''}" data-filter="board">♟️ Strategy &amp; Trivia (${catCounts.board})</button>
            <button type="button" class="vx-chip ${this.filter === 'favorites' ? 'active' : ''}" data-filter="favorites">❤️ Favorites (${catCounts.favorites})</button>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:#cbd5e1">
              <span>Difficulty:</span>
              <select class="vx-select" id="vx-hub-diff" title="Global Difficulty Level for All Games">
                <option value="rookie" ${this.profile.difficulty === 'rookie' ? 'selected' : ''}>Easy (0.7× 🪙)</option>
                <option value="pro" ${this.profile.difficulty === 'pro' ? 'selected' : ''}>Normal (1.0× 🪙)</option>
                <option value="apex" ${this.profile.difficulty === 'apex' ? 'selected' : ''}>Hard (1.3× 🪙)</option>
                <option value="legend" ${this.profile.difficulty === 'legend' ? 'selected' : ''}>Extreme (1.65× 🪙)</option>
              </select>
            </label>
            <span style="font-size:13px;color:#94a3b8">Showing <strong style="color:#f8fafc" data-hub-count>${filtered.length}</strong> of ${totalGames}</span>
          </div>
        </section>

        <section class="vx-grid" data-hub-grid>
          ${cardsHtml}
        </section>
      </main>
    `;

    // Wire events (zero-thrash reactive grid updates + event delegation)
    this.rootEl.querySelector<HTMLSelectElement>('#vx-hub-diff')?.addEventListener('change', (e) => {
      const nextDiff = (e.currentTarget as HTMLSelectElement).value as DifficultyLevel;
      this.profile.difficulty = nextDiff;
      saveProfile(this.profile);
      this.racingBridge.setRacingDifficulty?.(nextDiff);
      vexoraSfx.click();
      const labelMap: Record<DifficultyLevel, string> = {
        rookie: 'EASY',
        pro: 'NORMAL',
        apex: 'HARD',
        legend: 'EXTREME',
      };
      this.showToast(`Global Difficulty set to ${labelMap[nextDiff]}!`);
    });
    this.rootEl.querySelector('[data-reset-filter]')?.addEventListener('click', () => {
      this.filter = 'all';
      this.searchQuery = '';
      const si = this.rootEl.querySelector<HTMLInputElement>('#vx-search-input');
      if (si) si.value = '';
      this.updateHubGridOnly();
    });

    const searchInput = this.rootEl.querySelector<HTMLInputElement>('#vx-search-input');
    searchInput?.addEventListener('input', () => {
      this.searchQuery = searchInput.value;
      this.updateHubGridOnly();
    });

    this.rootEl.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vexoraSfx.click();
        this.filter = btn.dataset.filter as FilterCategory;
        this.updateHubGridOnly();
      });
    });

    const gridEl = this.rootEl.querySelector<HTMLElement>('[data-hub-grid]');
    gridEl?.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const favBtn = target.closest<HTMLButtonElement>('[data-fav]');
      if (favBtn) {
        e.stopPropagation();
        const id = favBtn.dataset.fav;
        if (!id) return;
        vexoraSfx.click();
        const idx = this.profile.favorites.indexOf(id);
        if (idx >= 0) this.profile.favorites.splice(idx, 1);
        else this.profile.favorites.push(id);
        this.persistAndCheckAchievements();
        this.updateHubGridOnly();
        return;
      }
      const launchBtn = target.closest<HTMLButtonElement>('[data-launch]');
      if (launchBtn && launchBtn.dataset.launch) {
        this.launchGame(launchBtn.dataset.launch);
      }
    });

    this.rootEl.querySelector<HTMLButtonElement>('#vx-hero-play-btn')?.addEventListener('click', (e) => {
      const targetId = (e.currentTarget as HTMLButtonElement).dataset.launch || 'bastion-vanguard-td';
      this.launchGame(targetId);
    });

    this.rootEl.querySelectorAll('[data-surprise]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pick = VEXORA_GAMES[Math.floor(Math.random() * VEXORA_GAMES.length)];
        this.showToast(`🎲 Surprise Launch: ${pick.title}!`);
        this.launchGame(pick.id);
      });
    });

    this.rootEl.querySelector('[data-sfx-toggle]')?.addEventListener('click', () => {
      this.profile.sfxEnabled = !this.profile.sfxEnabled;
      vexoraSfx.enabled = this.profile.sfxEnabled;
      if (this.profile.sfxEnabled) vexoraSfx.click();
      saveProfile(this.profile);
      this.renderHub();
    });

    this.rootEl.querySelectorAll('[data-open-ai]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vexoraSfx.click();
        this.openAiDrawer();
      });
    });

    this.rootEl.querySelectorAll('[data-open-shop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vexoraSfx.click();
        this.openShopModal();
      });
    });

    this.rootEl.querySelector('[data-daily-spin]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.openDailySpinModal();
    });

    this.rootEl.querySelector('[data-achievements]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.openAchievementsModal();
    });

    this.rootEl.querySelector('[data-open-profile]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.openProfileModal();
    });
  }

  // ── VEXORA 3D SHOP & PRESTIGE FLEX MODAL ──────────────────────────────────
  public openShopModal(): void {
    const tab = this.activeShopTab;
    const filteredItems = VEXORA_SHOP_ITEMS.filter((item) => {
      if (tab === 'all') return true;
      if (tab === 'prestige') return Boolean(item.prestige);
      return item.kind === tab;
    });

    const itemsHtml = filteredItems
      .map((item) => {
        const owned = this.profile.ownedUpgrades.includes(item.id);
        const equipped =
          (item.kind === 'skin' && item.skinId === this.profile.activeSkin) ||
          (item.kind === 'homepage_skin' && item.homepageSkinId === this.profile.activeHomepageSkin) ||
          (item.kind === 'trail' && item.trailId === this.profile.activeTrail) ||
          (item.kind === 'title' && item.titleText === this.profile.activeTitle) ||
          (item.kind === 'badge' && item.badgeIcon === this.profile.activeBadge);
        const btnText = equipped
          ? '✅ EQUIPPED'
          : owned &&
              (item.kind === 'skin' ||
                item.kind === 'homepage_skin' ||
                item.kind === 'trail' ||
                item.kind === 'title' ||
                item.kind === 'badge')
            ? item.kind === 'homepage_skin'
              ? 'Equip Theme'
              : item.kind === 'trail'
                ? 'Equip Trail'
                : item.kind === 'skin'
                  ? 'Equip Skin'
                  : item.kind === 'title'
                    ? 'Equip Title'
                    : 'Equip Badge'
            : owned
              ? '✅ ACTIVE'
              : `Buy ${item.cost.toLocaleString()} 🪙`;
        const prestigeBorder = item.prestige
          ? 'border-color:rgba(250,204,21,0.55);background:linear-gradient(135deg,rgba(250,204,21,0.08),rgba(168,85,247,0.08));'
          : '';
        const kindBadge =
          item.kind === 'homepage_skin'
            ? `<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:rgba(52,211,153,0.2);color:#6ee7b7;font-size:10px;font-weight:800;letter-spacing:0.05em">ANIMATED THEME</span>`
            : item.kind === 'trail'
              ? `<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:rgba(56,189,248,0.2);color:#7dd3fc;font-size:10px;font-weight:800;letter-spacing:0.05em">TRAIL / TAP FX</span>`
              : '';
        const prestigeTag = item.prestige
          ? `<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:rgba(250,204,21,0.2);color:#fde047;font-size:10px;font-weight:800;letter-spacing:0.06em">PRESTIGE</span>`
          : '';
        return `
        <div class="vx-shop-item ${owned ? 'owned' : ''}" style="${prestigeBorder}">
          <div style="display:flex;align-items:center;gap:12px">
            <span style="font-size:28px">${item.icon}</span>
            <div>
              <strong style="font-size:14.5px;color:#f8fafc">${item.name}${kindBadge}${prestigeTag}</strong>
              <div style="font-size:12px;color:#94a3b8;line-height:1.35">${item.description}</div>
            </div>
          </div>
          <button type="button" class="vx-btn ${equipped ? '' : owned ? 'vx-btn-primary' : 'vx-btn-accent'}" data-shop-item="${item.id}" style="white-space:nowrap">
            ${btnText}
          </button>
        </div>
      `;
      })
      .join('');

    this.modalBackdropEl.innerHTML = `
      <div class="vx-modal vx-modal-wide">
        <div class="vx-modal-head">
          <h2>🛒 Vexora Shop &amp; Skins Vault</h2>
          <button type="button" class="vx-btn" data-close-modal>✕</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 12px;border-radius:12px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.3)">
          <span style="font-size:13px;color:#cbd5e1">Wallet: <strong style="color:#facc15;font-size:15px">${this.profile.coins.toLocaleString()} 🪙</strong></span>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="vx-btn" data-reset-home-skin>Default Theme</button>
            <button type="button" class="vx-btn" data-toggle-trail>${this.profile.activeTrail === 'none' ? '✨ Enable Trail' : '🚫 Trail Off'}</button>
            <button type="button" class="vx-btn" data-reset-skin>Default 3D Skin</button>
            <button type="button" class="vx-btn" data-clear-flex>Clear Flex</button>
          </div>
        </div>
        <div class="vx-deck-tabs">
          <button type="button" class="vx-deck-tab ${tab === 'all' ? 'active' : ''}" data-shop-tab="all">🛒 All</button>
          <button type="button" class="vx-deck-tab ${tab === 'homepage_skin' ? 'active' : ''}" data-shop-tab="homepage_skin">🌌 Homepage Skins</button>
          <button type="button" class="vx-deck-tab ${tab === 'trail' ? 'active' : ''}" data-shop-tab="trail">✨ Trails &amp; Tap FX</button>
          <button type="button" class="vx-deck-tab ${tab === 'skin' ? 'active' : ''}" data-shop-tab="skin">🎨 3D Skins</button>
          <button type="button" class="vx-deck-tab ${tab === 'upgrade' ? 'active' : ''}" data-shop-tab="upgrade">⚡ Upgrades</button>
          <button type="button" class="vx-deck-tab ${tab === 'prestige' ? 'active' : ''}" data-shop-tab="prestige">👑 Prestige</button>
        </div>
        <div class="vx-shop-grid">${itemsHtml}</div>
      </div>
    `;
    this.modalBackdropEl.classList.remove('hidden');
    this.modalBackdropEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.closeModal());

    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.shopTab as typeof this.activeShopTab;
        if (!nextTab) return;
        this.activeShopTab = nextTab;
        vexoraSfx.click();
        this.openShopModal();
      });
    });

    this.modalBackdropEl.querySelector('[data-reset-home-skin]')?.addEventListener('click', () => {
      this.profile.activeHomepageSkin = 'default';
      this.hubEffects.setSkin('default', this.rootEl);
      saveProfile(this.profile);
      vexoraSfx.click();
      this.showToast('Homepage skin reset to Deep Space Default');
      this.openShopModal();
    });

    this.modalBackdropEl.querySelector('[data-toggle-trail]')?.addEventListener('click', () => {
      this.profile.activeTrail = this.profile.activeTrail === 'none' ? 'neon_spark' : 'none';
      this.hubEffects.setTrail(this.profile.activeTrail);
      saveProfile(this.profile);
      vexoraSfx.click();
      this.showToast(this.profile.activeTrail === 'none' ? 'Mouse / Tap Trail disabled' : 'Neon Spark Trail enabled!');
      this.openShopModal();
    });

    this.modalBackdropEl.querySelector('[data-reset-skin]')?.addEventListener('click', () => {
      this.profile.activeSkin = 'default';
      saveProfile(this.profile);
      this.activeMiniGame?.setSkin?.('default');
      vexoraSfx.click();
      this.openShopModal();
    });

    this.modalBackdropEl.querySelector('[data-clear-flex]')?.addEventListener('click', () => {
      this.profile.activeTitle = '';
      this.profile.activeBadge = '';
      saveProfile(this.profile);
      vexoraSfx.click();
      this.renderHub();
      this.openShopModal();
    });

    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-shop-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.shopItem;
        const item = VEXORA_SHOP_ITEMS.find((x) => x.id === id);
        if (!item) return;
        const owned = this.profile.ownedUpgrades.includes(item.id);
        if (!owned) {
          if (this.profile.coins < item.cost) {
            vexoraSfx.hit();
            this.showToast(`Need ${(item.cost - this.profile.coins).toLocaleString()} more Vexora Coins!`);
            return;
          }
          this.profile.coins -= item.cost;
          this.profile.ownedUpgrades.push(item.id);
          if (item.kind === 'skin' && item.skinId) {
            this.profile.activeSkin = item.skinId;
            this.activeMiniGame?.setSkin?.(item.skinId);
          } else if (item.kind === 'homepage_skin' && item.homepageSkinId) {
            this.profile.activeHomepageSkin = item.homepageSkinId;
            this.hubEffects.setSkin(item.homepageSkinId, this.rootEl);
          } else if (item.kind === 'trail' && item.trailId) {
            this.profile.activeTrail = item.trailId;
            this.hubEffects.setTrail(item.trailId);
          } else if (item.kind === 'title' && item.titleText) {
            this.profile.activeTitle = item.titleText;
          } else if (item.kind === 'badge' && item.badgeIcon) {
            this.profile.activeBadge = item.badgeIcon;
          }
          vexoraSfx.win();
          this.showToast(`Unlocked & Equipped ${item.name}!`);
        } else if (item.kind === 'skin' && item.skinId) {
          this.profile.activeSkin = item.skinId;
          this.activeMiniGame?.setSkin?.(item.skinId);
          vexoraSfx.click();
          this.showToast(`Equipped ${item.name} across all 3D games!`);
        } else if (item.kind === 'homepage_skin' && item.homepageSkinId) {
          this.profile.activeHomepageSkin = item.homepageSkinId;
          this.hubEffects.setSkin(item.homepageSkinId, this.rootEl);
          vexoraSfx.click();
          this.showToast(`Equipped Homepage Theme: ${item.name}!`);
        } else if (item.kind === 'trail' && item.trailId) {
          this.profile.activeTrail = item.trailId;
          this.hubEffects.setTrail(item.trailId);
          vexoraSfx.click();
          this.showToast(`Equipped Trail FX: ${item.name}!`);
        } else if (item.kind === 'title' && item.titleText) {
          this.profile.activeTitle = item.titleText;
          vexoraSfx.click();
          this.showToast(`Equipped Prestige Title: ${item.titleText}!`);
        } else if (item.kind === 'badge' && item.badgeIcon) {
          this.profile.activeBadge = item.badgeIcon;
          vexoraSfx.click();
          this.showToast(`Equipped Prestige Badge: ${item.badgeIcon}!`);
        }
        this.persistAndCheckAchievements();
        this.renderHub();
        this.openShopModal();
      });
    });
  }

  // ── VEXORA AI DRAWER ──────────────────────────────────────────────────────
  public openAiDrawer(autoPrompt?: string): void {
    this.aiDrawerEl.classList.remove('hidden');
    if (autoPrompt) {
      this.sendAiMessage(autoPrompt);
    } else {
      this.renderAiDrawer();
      this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-input]')?.focus();
    }
  }

  private sendAiMessage(text: string): void {
    const trimmed = text.trim();
    if (!trimmed || this.aiBusy) return;
    this.chatHistory.push({ sender: 'user', text: trimmed });
    this.profile.aiMessagesSent += 1;

    const cfg = getVexoraAiKeyConfig();
    if (!cfg.apiKey) {
      // No external API key configured: answer immediately via built-in Vexora AI
      try {
        const reply = generateVexoraAiReply(trimmed, this.profile, this.activeGameMeta?.id);
        this.chatHistory.push({
          sender: 'bot',
          text: reply.text,
          suggestedGames: reply.suggestedGames,
        });
        if (reply.quickPrompts && reply.quickPrompts.length > 0) {
          this.quickPrompts = reply.quickPrompts;
        }
      } catch {
        this.chatHistory.push({
          sender: 'bot',
          text: `Hey ${this.profile.nickname}! Ask me for tips on any of our ${VEXORA_GAMES.length} 3D games, or say "Give me a daily dare!"`,
        });
      }
      this.aiBusy = false;
      this.persistAndCheckAchievements();
      this.renderAiDrawer();
      this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-input]')?.focus();
      return;
    }

    this.aiBusy = true;
    this.chatHistory.push({ sender: 'bot', text: `Thinking via ${cfg.provider.toUpperCase()} API...` });
    this.renderAiDrawer();

    void generateVexoraAiReplyAsync(trimmed, this.profile, this.activeGameMeta?.id)
      .then((reply) => {
        if (
          this.chatHistory.length > 0 &&
          this.chatHistory[this.chatHistory.length - 1].text.startsWith('Thinking via ')
        ) {
          this.chatHistory.pop();
        }
        this.chatHistory.push({
          sender: 'bot',
          text: reply.text,
          suggestedGames: reply.suggestedGames,
        });
        if (reply.quickPrompts && reply.quickPrompts.length > 0) {
          this.quickPrompts = reply.quickPrompts;
        }
      })
      .catch(() => {
        if (
          this.chatHistory.length > 0 &&
          this.chatHistory[this.chatHistory.length - 1].text.startsWith('Thinking via ')
        ) {
          this.chatHistory.pop();
        }
        const fallback = generateVexoraAiReply(trimmed, this.profile, this.activeGameMeta?.id);
        this.chatHistory.push({
          sender: 'bot',
          text: `${fallback.text}\n\n_(Switched to built-in Vexora AI fallback)_`,
          suggestedGames: fallback.suggestedGames,
        });
      })
      .finally(() => {
        this.aiBusy = false;
        this.persistAndCheckAchievements();
        this.renderAiDrawer();
        this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-input]')?.focus();
      });
  }

  private renderAiDrawer(): void {
    const keyCfg = getVexoraAiKeyConfig();
    const hasKey = keyCfg.apiKey.length > 0;

    const msgsHtml = this.chatHistory
      .map((m) => {
        const escaped = m.text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        const formatted = escaped
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/_\((.+?)\)_/g, '<span style="color:#94a3b8;font-size:11px">($1)</span>');
        const suggs =
          m.suggestedGames && m.suggestedGames.length > 0
            ? `<div class="vx-ai-sugg-row">${m.suggestedGames
                .map(
                  (g) =>
                    `<button type="button" class="vx-chip" data-ai-launch="${g.id}">${g.icon} Play ${g.title}</button>`
                )
                .join('')}</div>`
            : '';
        return `<div class="vx-ai-msg ${m.sender}">${formatted}${suggs}</div>`;
      })
      .join('');

    const quickHtml = this.quickPrompts
      .map((p) => `<button type="button" class="vx-chip" data-ai-quick="${p.replace(/"/g, '&quot;')}">${p}</button>`)
      .join('');

    const provMeta = getProviderMeta(keyCfg.provider);
    const providerOptionsHtml = VEXORA_AI_PROVIDERS.map(
      (p) => `<option value="${p.id}" ${keyCfg.provider === p.id ? 'selected' : ''}>${p.label}</option>`
    ).join('');
    const modelOptionsHtml = provMeta.models
      .map((m) => `<option value="${m.id}" ${keyCfg.model === m.id ? 'selected' : ''}>${m.label}</option>`)
      .join('');

    this.aiDrawerEl.innerHTML = `
      <div class="vx-ai-head">
        <div>
          <strong style="font-size:17px;color:#38bdf8">🤖 VEXORA AI</strong>
          <div style="font-size:11.5px;color:${hasKey ? '#4ade80' : '#94a3b8'}">
            ${hasKey ? `🟢 ${provMeta.label} (${getEffectiveModelId(keyCfg)})` : `⚡ Built-in Reactive AI · ${VEXORA_GAMES.length}-Game Expert`}
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          <button type="button" class="vx-btn ${this.aiKeyPanelOpen ? 'vx-btn-primary' : ''}" data-ai-key-toggle title="Configure OpenAI, Anthropic, Gemini, Groq or OpenRouter API key">🔑 API Key</button>
          <button type="button" class="vx-btn" data-ai-close>✕</button>
        </div>
      </div>
      <div class="vx-ai-key-panel ${this.aiKeyPanelOpen ? '' : 'hidden'}">
        <div style="font-weight:700;color:#f8fafc">🔑 Vexora AI Multi-Provider Settings <span style="font-weight:400;color:#94a3b8">(local browser storage)</span></div>
        <div class="vx-ai-key-row">
          <select class="vx-select" data-ai-provider style="flex:1 1 120px">${providerOptionsHtml}</select>
          <select class="vx-select" data-ai-model style="flex:1 1 150px">${modelOptionsHtml}</select>
        </div>
        <div class="vx-ai-key-row">
          <input class="vx-ai-input" type="password" autocomplete="off" placeholder="API Key (${provMeta.placeholder})" value="${keyCfg.apiKey.replace(/"/g, '&quot;')}" data-ai-key-input style="flex:1 1 150px;padding:6px 10px;font-size:12px">
        </div>
        <div class="vx-ai-key-row">
          <input class="vx-ai-input" type="text" autocomplete="off" placeholder="Optional custom model ID override..." value="${keyCfg.customModel.replace(/"/g, '&quot;')}" data-ai-custom-model style="flex:1 1 150px;padding:5px 10px;font-size:11.5px">
        </div>
        <div class="vx-ai-key-row">
          <button type="button" class="vx-btn vx-btn-primary" data-ai-key-save style="padding:5px 10px;font-size:11.5px">💾 Save</button>
          <button type="button" class="vx-btn" data-ai-key-test style="padding:5px 10px;font-size:11.5px">🔌 Test</button>
          <button type="button" class="vx-btn" data-ai-key-clear style="padding:5px 10px;font-size:11.5px">🗑 Clear</button>
        </div>
        <div class="vx-ai-key-status" data-ai-key-status>${this.aiKeyStatus || (hasKey ? `Saved locally for ${provMeta.label} (${getEffectiveModelId(keyCfg)}). Live API works on GitHub Pages/local; preview sandbox uses built-in AI fallback.` : 'Supports Gemini (2.0/1.5 Flash), OpenAI, Anthropic, Groq & OpenRouter — or use built-in Vexora AI free.')}</div>
      </div>
      <div class="vx-ai-messages" data-ai-scroll>${msgsHtml}</div>
      <div class="vx-ai-quick">${quickHtml}</div>
      <div class="vx-ai-form" data-ai-form>
        <input class="vx-ai-input" type="text" autocomplete="off" placeholder="Ask for tips, a 3D game, or a daily dare..." data-ai-input>
        <button type="button" class="vx-btn vx-btn-primary" data-ai-send ${this.aiBusy ? 'disabled' : ''}>${this.aiBusy ? '...' : 'Send'}</button>
      </div>
    `;

    const scrollBox = this.aiDrawerEl.querySelector('[data-ai-scroll]');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;

    // Isolate all keyboard typing inside AI drawer inputs so active games never steal keys
    this.aiDrawerEl.querySelectorAll<HTMLElement>('input, select, textarea').forEach((el) => {
      el.addEventListener('keydown', (e) => e.stopPropagation());
      el.addEventListener('keyup', (e) => e.stopPropagation());
    });

    this.aiDrawerEl.querySelector('[data-ai-close]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.aiDrawerEl.classList.add('hidden');
    });

    this.aiDrawerEl.querySelector('[data-ai-key-toggle]')?.addEventListener('click', () => {
      vexoraSfx.click();
      this.aiKeyPanelOpen = !this.aiKeyPanelOpen;
      this.renderAiDrawer();
    });

    const readKeyForm = () => {
      const provSel = this.aiDrawerEl.querySelector<HTMLSelectElement>('[data-ai-provider]');
      const modelSel = this.aiDrawerEl.querySelector<HTMLSelectElement>('[data-ai-model]');
      const keyIn = this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-key-input]');
      const customIn = this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-custom-model]');
      const prov = (provSel?.value ?? 'gemini') as VexoraAiProvider;
      return {
        prov,
        model: modelSel?.value ?? getProviderMeta(prov).defaultModel,
        key: keyIn?.value ?? '',
        customModel: customIn?.value ?? '',
      };
    };

    this.aiDrawerEl.querySelector<HTMLSelectElement>('[data-ai-provider]')?.addEventListener('change', (e) => {
      const nextProv = (e.currentTarget as HTMLSelectElement).value as VexoraAiProvider;
      const keyIn = this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-key-input]');
      const customIn = this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-custom-model]');
      saveVexoraAiKeyConfig(keyIn?.value ?? keyCfg.apiKey, nextProv, getProviderMeta(nextProv).defaultModel, customIn?.value ?? '');
      this.renderAiDrawer();
    });

    this.aiDrawerEl.querySelector<HTMLSelectElement>('[data-ai-model]')?.addEventListener('change', () => {
      const f = readKeyForm();
      saveVexoraAiKeyConfig(f.key, f.prov, f.model, f.customModel);
      this.renderAiDrawer();
    });

    this.aiDrawerEl.querySelector('[data-ai-key-save]')?.addEventListener('click', () => {
      const f = readKeyForm();
      const saved = saveVexoraAiKeyConfig(f.key, f.prov, f.model, f.customModel);
      const label = getProviderMeta(saved.provider).label;
      this.aiKeyStatus = saved.apiKey
        ? `✅ Saved ${label} (${getEffectiveModelId(saved)}) locally!`
        : 'Cleared API key — using built-in Vexora AI.';
      vexoraSfx.win();
      this.showToast(saved.apiKey ? `🔑 ${label} Key Saved` : 'API Key Cleared');
      window.dispatchEvent(new Event('vexora-ai-key-updated'));
      if (this.isInHub()) this.updateHubGridOnly();
      this.renderAiDrawer();
    });

    this.aiDrawerEl.querySelector('[data-ai-key-test]')?.addEventListener('click', () => {
      const f = readKeyForm();
      const saved = saveVexoraAiKeyConfig(f.key, f.prov, f.model, f.customModel);
      const label = getProviderMeta(saved.provider).label;
      this.aiKeyStatus = `⏳ Testing ${label} (${getEffectiveModelId(saved)})...`;
      window.dispatchEvent(new Event('vexora-ai-key-updated'));
      this.renderAiDrawer();
      void testVexoraAiApiKey(saved.apiKey, saved.provider, saved.model, saved.customModel).then((res) => {
        this.aiKeyStatus = res.ok ? `✅ ${res.message}` : `⚠️ ${res.message}`;
        this.renderAiDrawer();
      });
    });

    this.aiDrawerEl.querySelector('[data-ai-key-clear]')?.addEventListener('click', () => {
      clearVexoraAiKeyConfig();
      this.aiKeyStatus = '🗑 API key removed from localStorage. Built-in Vexora AI active.';
      vexoraSfx.click();
      this.showToast('🔑 API Key Cleared');
      window.dispatchEvent(new Event('vexora-ai-key-updated'));
      if (this.isInHub()) this.updateHubGridOnly();
      this.renderAiDrawer();
    });

    this.aiDrawerEl.querySelectorAll<HTMLButtonElement>('[data-ai-launch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.aiLaunch;
        if (id) this.launchGame(id);
      });
    });

    this.aiDrawerEl.querySelectorAll<HTMLButtonElement>('[data-ai-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.aiQuick;
        if (q) {
          vexoraSfx.click();
          this.sendAiMessage(q);
        }
      });
    });

    const aiInput = this.aiDrawerEl.querySelector<HTMLInputElement>('[data-ai-input]');
    const triggerSend = () => {
      if (!aiInput) return;
      const val = aiInput.value.trim();
      if (!val || this.aiBusy) return;
      aiInput.value = '';
      vexoraSfx.click();
      this.sendAiMessage(val);
    };

    this.aiDrawerEl.querySelector<HTMLButtonElement>('[data-ai-send]')?.addEventListener('click', () => {
      triggerSend();
    });

    aiInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        triggerSend();
      }
    });
  }

  // ── DAILY SPIN / MYSTERY WHEEL (STRICT 1 SPIN PER DAY COOLDOWN) ──────────
  private formatTimeUntilTomorrow(): string {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const diffSec = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
    const h = Math.floor(diffSec / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  }

  private openDailySpinModal(): void {
    if (this.dailySpinCountdownTimer !== null) {
      window.clearInterval(this.dailySpinCountdownTimer);
      this.dailySpinCountdownTimer = null;
    }
    const today = getTodayKey();
    const alreadySpunToday = this.profile.lastDailySpinDate === today;
    const prizes = [
      { label: '+15 Coins 🪙', coins: 15, xp: 20 },
      { label: '+25 Coins & 35 XP ⚡', coins: 25, xp: 35 },
      { label: '+40 Coins 🎁', coins: 40, xp: 50 },
      { label: '+65 Coins & 70 XP 💎', coins: 65, xp: 70 },
      { label: 'DAILY JACKPOT +120 Coins! 🏆', coins: 120, xp: 100 },
    ];

    this.modalBackdropEl.innerHTML = `
      <div class="vx-modal">
        <div class="vx-modal-head">
          <h2>🎡 Daily Spin &amp; Mystery Wheel</h2>
          <button type="button" class="vx-btn" data-close-modal>✕</button>
        </div>
        <div class="vx-wheel-box">
          <div class="vx-wheel" id="vx-spin-wheel">🎁</div>
          <div id="vx-spin-result" style="font-size:15px;color:${alreadySpunToday ? '#94a3b8' : '#facc15'};font-weight:700;text-align:center">
            ${
              alreadySpunToday
                ? `Daily spin claimed today! Next spin in <span id="vx-spin-cd">${this.formatTimeUntilTomorrow()}</span>`
                : 'Your FREE Daily Mystery Spin is ready! (1 spin per day)'
            }
          </div>
          <button type="button" class="vx-btn ${alreadySpunToday ? '' : 'vx-btn-primary'}" id="vx-spin-go" ${alreadySpunToday ? 'disabled' : ''}>
            ${alreadySpunToday ? '⏳ COME BACK TOMORROW' : '🎡 SPIN DAILY WHEEL!'}
          </button>
        </div>
      </div>
    `;
    this.modalBackdropEl.classList.remove('hidden');
    this.modalBackdropEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.closeModal());

    const startCountdown = () => {
      if (this.dailySpinCountdownTimer !== null) window.clearInterval(this.dailySpinCountdownTimer);
      this.dailySpinCountdownTimer = window.setInterval(() => {
        const cdEl = document.getElementById('vx-spin-cd');
        if (cdEl) cdEl.textContent = this.formatTimeUntilTomorrow();
        if (this.profile.lastDailySpinDate !== getTodayKey()) {
          if (this.dailySpinCountdownTimer !== null) {
            window.clearInterval(this.dailySpinCountdownTimer);
            this.dailySpinCountdownTimer = null;
          }
          this.openDailySpinModal();
        }
      }, 1000);
    };

    if (alreadySpunToday) {
      startCountdown();
    }

    let spinning = false;
    let rot = 0;
    this.modalBackdropEl.querySelector('#vx-spin-go')?.addEventListener('click', (e) => {
      if (spinning) return;
      const curToday = getTodayKey();
      if (this.profile.lastDailySpinDate === curToday) {
        this.showToast('You already claimed today’s Daily Spin! Come back tomorrow.');
        return;
      }
      // Lock the daily spin immediately & flush to storage so refreshing mid-spin cannot bypass the cooldown!
      this.profile.lastDailySpinDate = curToday;
      this.profile.totalSpins += 1;
      saveProfile(this.profile, true);

      spinning = true;
      const btn = e.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      btn.textContent = '🎡 SPINNING...';
      vexoraSfx.spinTick();
      rot += 1080 + Math.floor(Math.random() * 360);
      const wheel = document.getElementById('vx-spin-wheel');
      if (wheel) wheel.style.transform = `rotate(${rot}deg)`;

      // Weighted prize roll so Jackpot feels genuinely rare
      const roll = Math.random();
      const prize =
        roll < 0.34 ? prizes[0] : roll < 0.64 ? prizes[1] : roll < 0.84 ? prizes[2] : roll < 0.95 ? prizes[3] : prizes[4];

      setTimeout(() => {
        this.profile.coins += prize.coins;
        this.profile.xp += prize.xp;
        this.persistAndCheckAchievements();
        saveProfile(this.profile, true);
        vexoraSfx.win();
        const resEl = document.getElementById('vx-spin-result');
        if (resEl) {
          resEl.style.color = '#facc15';
          resEl.innerHTML = `YOU WON: ${prize.label}!<br><span style="font-size:12.5px;color:#94a3b8">Next spin in <span id="vx-spin-cd">${this.formatTimeUntilTomorrow()}</span></span>`;
        }
        btn.disabled = true;
        btn.classList.remove('vx-btn-primary');
        btn.textContent = '⏳ COME BACK TOMORROW';
        spinning = false;
        startCountdown();
        this.renderHub();
      }, 1850);
    });
  }

  // ── ACHIEVEMENTS MODAL ────────────────────────────────────────────────────
  private openAchievementsModal(): void {
    const listHtml = VEXORA_ACHIEVEMENTS.map((a) => {
      const done = this.profile.unlockedAchievements.includes(a.id);
      return `
        <div class="vx-ach-item ${done ? 'done' : ''}">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:24px">${a.icon}</span>
            <div>
              <strong style="font-size:14.5px;color:${done ? '#4ade80' : '#f8fafc'}">${a.title}</strong>
              <div style="font-size:12px;color:#94a3b8">${a.description}</div>
            </div>
          </div>
          <div style="text-align:right;font-size:12px;color:#facc15;font-weight:700">
            ${done ? '✅ UNLOCKED' : `+${a.rewardCoins} 🪙`}
          </div>
        </div>
      `;
    }).join('');

    this.modalBackdropEl.innerHTML = `
      <div class="vx-modal">
        <div class="vx-modal-head">
          <h2>🏆 Vexora Achievements (${this.profile.unlockedAchievements.length}/${VEXORA_ACHIEVEMENTS.length})</h2>
          <button type="button" class="vx-btn" data-close-modal>✕</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">${listHtml}</div>
      </div>
    `;
    this.modalBackdropEl.classList.remove('hidden');
    this.modalBackdropEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.closeModal());
  }

  // ── PROFILE MODAL ─────────────────────────────────────────────────────────
  private openProfileModal(): void {
    const lvl = getPlayerLevel(this.profile.xp);
    let selectedAvatar = this.profile.avatar;

    const avatarsHtml = VEXORA_AVATARS.map(
      (av) => `<button type="button" class="vx-avatar-opt ${av === selectedAvatar ? 'active' : ''}" data-av="${av}">${av}</button>`
    ).join('');

    this.modalBackdropEl.innerHTML = `
      <div class="vx-modal">
        <div class="vx-modal-head">
          <h2>👤 Vexora Arcade Profile</h2>
          <button type="button" class="vx-btn" data-close-modal>✕</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
          <div class="vx-stat-box"><div class="vx-stat-val">Lv.${lvl.level}</div><div class="vx-stat-lbl">${this.profile.xp} XP</div></div>
          <div class="vx-stat-box"><div class="vx-stat-val">${this.profile.coins}</div><div class="vx-stat-lbl">Coins 🪙</div></div>
          <div class="vx-stat-box"><div class="vx-stat-val">${Object.keys(this.profile.gamesPlayed).length}/${VEXORA_GAMES.length}</div><div class="vx-stat-lbl">Played</div></div>
        </div>
        <label style="display:flex;flex-direction:column;gap:6px;font-size:13px;color:#cbd5e1">
          Player Nickname
          <input id="vx-nick-input" class="vx-ai-input" type="text" maxlength="18" value="${this.profile.nickname.replace(/"/g, '&quot;')}">
        </label>
        <div style="font-size:13px;color:#cbd5e1">Choose Avatar</div>
        <div class="vx-avatar-grid">${avatarsHtml}</div>
        <button type="button" class="vx-btn vx-btn-primary" id="vx-save-profile">💾 SAVE PROFILE</button>
      </div>
    `;
    this.modalBackdropEl.classList.remove('hidden');
    this.modalBackdropEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.closeModal());

    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-av]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedAvatar = btn.dataset.av || selectedAvatar;
        this.modalBackdropEl.querySelectorAll('.vx-avatar-opt').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        vexoraSfx.click();
      });
    });

    this.modalBackdropEl.querySelector('#vx-save-profile')?.addEventListener('click', () => {
      const nickInput = this.modalBackdropEl.querySelector<HTMLInputElement>('#vx-nick-input');
      if (nickInput && nickInput.value.trim().length > 0) {
        this.profile.nickname = nickInput.value.trim().slice(0, 18);
      }
      this.profile.avatar = selectedAvatar;
      saveProfile(this.profile);
      vexoraSfx.win();
      this.showToast(`Profile updated for ${this.profile.nickname} ${this.profile.avatar}!`);
      this.closeModal();
      this.renderHub();
    });
  }

  // ── 50-FEATURE CONTROL DECK (UNIVERSAL + GAME-SPECIFIC + ZERO-LAG PERF) ──
  private openFeaturesModal(meta: GameMeta): void {
    const stage = getActiveUltraStage();
    const isRacing = Boolean(meta.isRacingFlagship);
    const totalFeats = getTotalFeatureCount(meta.id);
    const sigFeatures = getGameSpecificFeatures(meta.id);
    const activeSig = new Set(stage?.getActiveGameFeatures() ?? []);
    const activeMuts = new Set(stage?.getMutators() ?? []);
    const fState = stage?.getFeatureState() ?? {
      weather: 'clear' as WeatherPreset,
      tod: 'day' as TimeOfDayPreset,
      camera: 'standard' as CameraAnglePreset,
      fov: 58,
      filter: 'none' as VisualFilterPreset,
      trail: 'none' as TrailStylePreset,
      shakeScale: 1.0,
      rimLight: true,
      zenHud: false,
      ambientMotes: false,
      particleBudget: 1.0,
      drsEnabled: true,
      photoMode: false,
      perfOverlay: false,
      quality: this.profile.quality,
    };
    const telem = stage?.getTelemetry() ?? {
      score: this.getCurrentScore(),
      combo: 1,
      maxCombo: 1,
      crits: 0,
      overdrivePct: 50,
      overdriveActive: false,
      feverActive: false,
      shieldActive: false,
      magnetActive: false,
      doubleScoreActive: false,
      secondWindReady: true,
      specialsUsed: 0,
      coinsEarned: 0,
      timeAlive: 0,
      fps: 60,
      frameMs: 16.6,
      drawCalls: 18,
      triangles: 4200,
      dpr: 1.0,
      drsActive: false,
    };
    const missions = stage?.getMissions() ?? [
      { id: 'r1', label: 'Hit Drift Mini-Boosts on Track', target: 150, progress: this.getCurrentScore(), rewardCoins: 35, completed: this.getCurrentScore() >= 150 },
      { id: 'r2', label: 'Launch a Mid-Air Stunt or Nitrous', target: 1, progress: 0, rewardCoins: 45, completed: false },
      { id: 'r3', label: 'Customize Coupe in 3D Garage', target: 1, progress: 0, rewardCoins: 50, completed: false },
      { id: 'r4', label: 'Build a Custom 3D Circuit', target: 1, progress: 0, rewardCoins: 55, completed: false },
      { id: 'r5', label: 'Finish on the Coastal Podium', target: 500, progress: this.getCurrentScore(), rewardCoins: 75, completed: this.getCurrentScore() >= 500 },
    ];
    const lb = this.profile.leaderboards[meta.id] ?? [
      { name: 'Vexora Apex AI', score: 650, date: 'AI', isAi: true },
      { name: 'CyberRival AI', score: 380, date: 'AI', isAi: true },
      { name: 'Rookie Bot', score: 150, date: 'AI', isAi: true },
    ];

    const powerupsHtml = POWERUP_DEFS.map(
      (p) => `
      <button type="button" class="vx-sig-btn" data-f-powerup="${p.id}">
        <span class="vx-sig-icon">${p.icon}</span>
        <span>
          <span class="vx-sig-title">${p.name}</span>
          <span class="vx-sig-desc">${p.desc}</span>
        </span>
      </button>`
    ).join('');

    const mutatorsHtml = MUTATOR_DEFS.map(
      (m) => `
      <button type="button" class="vx-sig-btn ${activeMuts.has(m.id) ? 'active' : ''}" data-f-mutator="${m.id}">
        <span class="vx-sig-icon">${m.icon}</span>
        <span>
          <span class="vx-sig-title">${m.name} ${activeMuts.has(m.id) ? '✅' : ''}</span>
          <span class="vx-sig-desc">${m.desc}</span>
        </span>
      </button>`
    ).join('');

    const sigHtml = sigFeatures
      .map(
        (sf) => `
      <button type="button" class="vx-sig-btn ${activeSig.has(sf.id) ? 'active' : ''}" data-f-sig="${sf.id}">
        <span class="vx-sig-icon">${sf.icon}</span>
        <span>
          <span class="vx-sig-title">${sf.name} ${activeSig.has(sf.id) ? '✅' : ''}</span>
          <span class="vx-sig-desc">${sf.desc}</span>
        </span>
      </button>`
      )
      .join('');

    const missionsHtml = missions
      .map(
        (m) => `
      <div class="vx-ach-item ${m.completed ? 'done' : ''}">
        <div>
          <strong style="font-size:12.5px;color:${m.completed ? '#4ade80' : '#f8fafc'}">${m.completed ? '✅' : '🎯'} ${m.label}</strong>
          <div style="font-size:11px;color:#94a3b8">Progress: ${Math.min(m.target, Math.floor(m.progress))}/${m.target}</div>
        </div>
        <strong style="font-size:12px;color:#facc15">+${m.rewardCoins} 🪙</strong>
      </div>`
      )
      .join('');

    const lbHtml = lb
      .map(
        (e, i) => `
      <div style="display:flex;justify-content:space-between;padding:5px 8px;border-radius:8px;background:rgba(15,23,42,0.75);font-size:12px">
        <span>#${i + 1} ${e.isAi ? '🤖' : '⭐'} <strong>${e.name}</strong></span>
        <strong style="color:#38bdf8;font-family:'SpaceMono',monospace">${e.score}</strong>
      </div>`
      )
      .join('');

    const all50PillsHtml = [
      ...sigFeatures.map((s) => `<span class="vx-feat-pill" style="border-color:rgba(250,204,21,0.55);color:#fde047">${s.icon} ${s.name}</span>`),
      ...UNIVERSAL_44_FEATURES.map((u) => `<span class="vx-feat-pill">${u.icon} ${u.name}</span>`),
    ].join('');

    const skinsList: { id: PlayerSkinId; label: string }[] = [
      { id: 'default', label: 'Default' },
      { id: 'gold', label: '24K Gold' },
      { id: 'chrome', label: 'Chrome' },
      { id: 'crimson', label: 'Crimson' },
      { id: 'emerald', label: 'Emerald' },
      { id: 'obsidian', label: 'Obsidian' },
      { id: 'plasma', label: 'Plasma' },
      { id: 'solar', label: 'Solar' },
    ];

    const tab = this.activeDeckTab;
    this.modalBackdropEl.innerHTML = `
      <div class="vx-modal vx-modal-wide">
        <div class="vx-modal-head">
          <h2>⚡ ${meta.icon} ${meta.title} — ${totalFeats} Features</h2>
          <button type="button" class="vx-btn" data-close-modal>✕</button>
        </div>

        <div class="vx-deck-tabs">
          <button type="button" class="vx-deck-tab ${tab === 'gameplay' ? 'active' : ''}" data-deck-tab="gameplay">⚡ Gameplay (18)</button>
          <button type="button" class="vx-deck-tab ${tab === 'visuals' ? 'active' : ''}" data-deck-tab="visuals">🎨 Visuals &amp; Cam (16)</button>
          <button type="button" class="vx-deck-tab ${tab === 'game' ? 'active' : ''}" data-deck-tab="game">${meta.icon} Signature (6)</button>
          <button type="button" class="vx-deck-tab ${tab === 'perf' ? 'active' : ''}" data-deck-tab="perf">🚀 Perf &amp; Audio (10)</button>
          <button type="button" class="vx-deck-tab ${tab === 'missions' ? 'active' : ''}" data-deck-tab="missions">🎯 Missions &amp; 50 List</button>
        </div>

        <!-- TAB 1: GAMEPLAY & COMBAT (18 FEATURES) -->
        <div class="vx-deck-panel ${tab === 'gameplay' ? '' : 'hidden'}" data-panel="gameplay">
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <button type="button" class="vx-btn vx-btn-primary" data-f-overdrive>⚡ Overdrive (${telem.overdrivePct}%)</button>
            <button type="button" class="vx-btn vx-btn-primary" data-f-slowmo>⏱️ Slow-Mo [Q]</button>
            <button type="button" class="vx-btn vx-btn-accent" data-f-special>💥 Hyper-Pulse [Z]</button>
            <button type="button" class="vx-btn" data-f-shield>🛡️ Shield: ${telem.shieldActive ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-magnet>🧲 Magnet: ${telem.magnetActive ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-double>2️⃣ 2x Score: ${telem.doubleScoreActive ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-photo>📸 Photo Mode [V]</button>
          </div>
          <div style="font-size:11px;color:#94a3b8;font-weight:700;letter-spacing:0.06em">🎁 5 LIVE POWER-UP DROPS</div>
          <div class="vx-sig-grid">${powerupsHtml}</div>
          <div style="font-size:11px;color:#94a3b8;font-weight:700;letter-spacing:0.06em">🎛️ 6 PLAYABLE MUTATOR MODIFIERS</div>
          <div class="vx-sig-grid">${mutatorsHtml}</div>
        </div>

        <!-- TAB 2: VISUALS, CAMERA & CUSTOMIZATION (16 FEATURES) -->
        <div class="vx-deck-panel ${tab === 'visuals' ? '' : 'hidden'}" data-panel="visuals">
          <div class="vx-feat-grid">
            <div class="vx-feat-card">
              <label>🌦️ 6 Dynamic Weathers</label>
              <select class="vx-select" data-f-weather>
                <option value="clear" ${fState.weather === 'clear' ? 'selected' : ''}>Clear Skies</option>
                <option value="rain" ${fState.weather === 'rain' ? 'selected' : ''}>Cyber Rain</option>
                <option value="storm" ${fState.weather === 'storm' ? 'selected' : ''}>Neon Storm</option>
                <option value="embers" ${fState.weather === 'embers' ? 'selected' : ''}>Volcanic Embers</option>
                <option value="snow" ${fState.weather === 'snow' ? 'selected' : ''}>Cryo Snowfall</option>
                <option value="fog" ${fState.weather === 'fog' ? 'selected' : ''}>Zero-G Mist</option>
              </select>
            </div>
            <div class="vx-feat-card">
              <label>🌅 6 Lighting Presets</label>
              <select class="vx-select" data-f-tod>
                <option value="day" ${fState.tod === 'day' ? 'selected' : ''}>Daylight PBR</option>
                <option value="sunset" ${fState.tod === 'sunset' ? 'selected' : ''}>Solar Sunset</option>
                <option value="midnight" ${fState.tod === 'midnight' ? 'selected' : ''}>Midnight Ops</option>
                <option value="synthwave" ${fState.tod === 'synthwave' ? 'selected' : ''}>Synthwave Glow</option>
                <option value="emerald_cyber" ${fState.tod === 'emerald_cyber' ? 'selected' : ''}>Emerald Cyber</option>
                <option value="golden_hour" ${fState.tod === 'golden_hour' ? 'selected' : ''}>Golden Hour</option>
              </select>
            </div>
            <div class="vx-feat-card">
              <label>🎥 5 Camera Angles</label>
              <select class="vx-select" data-f-cam>
                <option value="standard" ${fState.camera === 'standard' ? 'selected' : ''}>Standard</option>
                <option value="dynamic" ${fState.camera === 'dynamic' ? 'selected' : ''}>Dynamic Action</option>
                <option value="wide" ${fState.camera === 'wide' ? 'selected' : ''}>Wide Tactical</option>
                <option value="cinematic" ${fState.camera === 'cinematic' ? 'selected' : ''}>Cinematic Close</option>
                <option value="overhead" ${fState.camera === 'overhead' ? 'selected' : ''}>Overhead Tactical</option>
              </select>
            </div>
            <div class="vx-feat-card">
              <label>🎞️ 6 Zero-Lag Visual Filters</label>
              <select class="vx-select" data-f-filter>
                <option value="none" ${fState.filter === 'none' ? 'selected' : ''}>Standard Clean</option>
                <option value="vivid" ${fState.filter === 'vivid' ? 'selected' : ''}>Vivid HDR Pop</option>
                <option value="noir" ${fState.filter === 'noir' ? 'selected' : ''}>Cyber Noir</option>
                <option value="crt" ${fState.filter === 'crt' ? 'selected' : ''}>Retro CRT Scanlines</option>
                <option value="sunset_warm" ${fState.filter === 'sunset_warm' ? 'selected' : ''}>Sunset Warmth</option>
                <option value="high_contrast" ${fState.filter === 'high_contrast' ? 'selected' : ''}>High-Contrast Access</option>
              </select>
            </div>
            <div class="vx-feat-card">
              <label>☄️ 5 Instanced 3D Aura Trails</label>
              <select class="vx-select" data-f-trail>
                <option value="none" ${fState.trail === 'none' ? 'selected' : ''}>Trail Off</option>
                <option value="cyan" ${fState.trail === 'cyan' ? 'selected' : ''}>Neon Cyan</option>
                <option value="flame" ${fState.trail === 'flame' ? 'selected' : ''}>Solar Flame</option>
                <option value="plasma" ${fState.trail === 'plasma' ? 'selected' : ''}>Plasma Violet</option>
                <option value="rainbow" ${fState.trail === 'rainbow' ? 'selected' : ''}>Rainbow Prism</option>
              </select>
            </div>
            <div class="vx-feat-card">
              <label>🎨 Quick PBR Skin (8 Finishes)</label>
              <select class="vx-select" data-f-skin>
                ${skinsList.map((s) => `<option value="${s.id}" ${this.profile.activeSkin === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="vx-feat-grid">
            <div class="vx-feat-card">
              <label>🔭 Camera FOV: <span data-fov-val>${fState.fov}°</span></label>
              <input type="range" min="44" max="86" value="${fState.fov}" data-f-fov>
            </div>
            <div class="vx-feat-card">
              <label>📳 Shake Intensity: <span data-shake-val>${Math.round(fState.shakeScale * 100)}%</span></label>
              <input type="range" min="0" max="150" value="${Math.round(fState.shakeScale * 100)}" data-f-shake>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <button type="button" class="vx-btn" data-f-rim>💡 Rim Light: ${fState.rimLight ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-zen>🧘 Zen HUD: ${fState.zenHud ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-motes>🌌 Starfield: ${fState.ambientMotes ? 'ON' : 'OFF'}</button>
            ${isRacing ? '<button type="button" class="vx-btn vx-btn-primary" data-f-build>🛠️ Open 3D Track Builder</button>' : ''}
          </div>
        </div>

        <!-- TAB 3: GAME-SPECIFIC SIGNATURE FEATURES (6 PER GAME) -->
        <div class="vx-deck-panel ${tab === 'game' ? '' : 'hidden'}" data-panel="game">
          <div style="font-size:12px;color:#cbd5e1">Unique signature mechanics built specifically for <strong style="color:#38bdf8">${meta.title}</strong>:</div>
          <div class="vx-sig-grid">${sigHtml}</div>
        </div>

        <!-- TAB 4: ZERO-LAG PERFORMANCE & PROCEDURAL AUDIO (10 FEATURES) -->
        <div class="vx-deck-panel ${tab === 'perf' ? '' : 'hidden'}" data-panel="perf">
          <div class="vx-telem-grid">
            <div class="vx-telem-cell"><span>LIVE FPS</span><strong>${telem.fps}</strong></div>
            <div class="vx-telem-cell"><span>FRAME MS</span><strong>${telem.frameMs}ms</strong></div>
            <div class="vx-telem-cell"><span>DRAW CALLS</span><strong>${telem.drawCalls}</strong></div>
            <div class="vx-telem-cell"><span>PIXEL RATIO</span><strong>${telem.dpr}${telem.drsActive ? ' DRS' : ''}</strong></div>
          </div>
          <div class="vx-feat-grid">
            <div class="vx-feat-card">
              <label>🚀 5 Graphics Quality Tiers</label>
              <select class="vx-select" data-f-quality>
                <option value="turbo" ${this.profile.quality === 'turbo' ? 'selected' : ''}>Turbo (Zero-Lag 0.75x)</option>
                <option value="balanced" ${this.profile.quality === 'balanced' ? 'selected' : ''}>Smooth Balanced (0.85x)</option>
                <option value="auto" ${this.profile.quality === 'auto' ? 'selected' : ''}>Auto Adaptive DRS</option>
                <option value="high" ${this.profile.quality === 'high' ? 'selected' : ''}>High PBR + Shadows</option>
                <option value="ultra" ${this.profile.quality === 'ultra' ? 'selected' : ''}>Ultra 1024px Shadows</option>
              </select>
            </div>
            <div class="vx-feat-card">
              <label>🎵 4-Mood Procedural Synth BGM</label>
              <select class="vx-select" data-f-bgm-mood>
                <option value="off" ${vexoraSfx.bgmMood === 'off' ? 'selected' : ''}>Music Off</option>
                <option value="synth" ${vexoraSfx.bgmMood === 'synth' ? 'selected' : ''}>Cyber Synthwave</option>
                <option value="lofi" ${vexoraSfx.bgmMood === 'lofi' ? 'selected' : ''}>Chill Lo-Fi Study</option>
                <option value="boss" ${vexoraSfx.bgmMood === 'boss' ? 'selected' : ''}>Boss Rush Adrenaline</option>
                <option value="ambient" ${vexoraSfx.bgmMood === 'ambient' ? 'selected' : ''}>Deep Space Ambient</option>
              </select>
            </div>
          </div>
          <div class="vx-feat-card">
            <label>✨ Particle Budget Scaler: <span data-pbud-val>${Math.round(fState.particleBudget * 100)}%</span></label>
            <input type="range" min="20" max="140" value="${Math.round(fState.particleBudget * 100)}" data-f-pbud>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <button type="button" class="vx-btn vx-btn-primary" data-f-drs>⚡ Adaptive Auto-DRS: ${fState.drsEnabled ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-perf>📊 FPS Overlay: ${fState.perfOverlay ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-sfx>🔊 SFX: ${this.profile.sfxEnabled ? 'ON' : 'OFF'}</button>
            <button type="button" class="vx-btn" data-f-haptics>📱 Haptics: ${vexoraSfx.hapticsEnabled ? 'ON' : 'OFF'}</button>
          </div>
        </div>

        <!-- TAB 5: MISSIONS, TELEMETRY, LEADERBOARD & ALL 50 FEATURES -->
        <div class="vx-deck-panel ${tab === 'missions' ? '' : 'hidden'}" data-panel="missions">
          <div class="vx-telem-grid">
            <div class="vx-telem-cell"><span>MAX COMBO</span><strong>${Math.max(1, telem.maxCombo)}x</strong></div>
            <div class="vx-telem-cell"><span>CRITS</span><strong>${telem.crits}</strong></div>
            <div class="vx-telem-cell"><span>COINS WON</span><strong style="color:#facc15">+${telem.coinsEarned}</strong></div>
            <div class="vx-telem-cell"><span>TIME ALIVE</span><strong>${Math.floor(telem.timeAlive)}s</strong></div>
          </div>
          <div style="font-size:11px;color:#94a3b8;font-weight:700;letter-spacing:0.06em">🎯 5 LIVE MATCH MISSIONS</div>
          <div style="display:flex;flex-direction:column;gap:5px">${missionsHtml}</div>
          <div style="font-size:11px;color:#94a3b8;font-weight:700;letter-spacing:0.06em">🏆 GAME LEADERBOARD</div>
          <div style="display:flex;flex-direction:column;gap:4px">${lbHtml}</div>
          <div style="font-size:11px;color:#94a3b8;font-weight:700;letter-spacing:0.06em">✅ ALL ${totalFeats} ACTIVE FEATURES IN ${meta.title.toUpperCase()}</div>
          <div class="vx-feat-pill-list">${all50PillsHtml}</div>
        </div>
      </div>
    `;
    this.modalBackdropEl.classList.remove('hidden');

    // Close & Tab switching
    this.modalBackdropEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.closeModal());
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-deck-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vexoraSfx.click();
        this.activeDeckTab = btn.dataset.deckTab as typeof this.activeDeckTab;
        this.openFeaturesModal(meta);
      });
    });

    // Gameplay tab wiring
    this.modalBackdropEl.querySelector('[data-f-overdrive]')?.addEventListener('click', () => {
      if (isRacing) this.racingBridge.triggerRacingFeature?.('gs_nitro');
      else stage?.triggerOverdrive();
      this.closeModal();
    });
    this.modalBackdropEl.querySelector('[data-f-slowmo]')?.addEventListener('click', () => {
      stage?.triggerSlowMo();
      this.closeModal();
    });
    this.modalBackdropEl.querySelector('[data-f-special]')?.addEventListener('click', () => {
      if (isRacing) this.racingBridge.triggerRacingFeature?.('gs_homing');
      else stage?.triggerSpecial();
      this.closeModal();
    });
    this.modalBackdropEl.querySelector('[data-f-shield]')?.addEventListener('click', () => {
      stage?.toggleShield();
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-magnet]')?.addEventListener('click', () => {
      stage?.toggleMagnet();
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-double]')?.addEventListener('click', () => {
      stage?.toggleDoubleScore();
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-photo]')?.addEventListener('click', () => {
      if (isRacing) this.racingBridge.toggleRacingPhotoMode?.();
      else stage?.togglePhotoMode();
      this.closeModal();
    });
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-f-powerup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.fPowerup as PowerUpId;
        if (isRacing) this.racingBridge.triggerRacingFeature?.('gs_nitro');
        else stage?.activatePowerUp(pid);
        this.closeModal();
      });
    });
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-f-mutator]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.fMutator as GameMutatorId;
        stage?.toggleMutator(mid);
        this.openFeaturesModal(meta);
      });
    });

    // Visuals tab wiring
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-weather]')?.addEventListener('change', (e) => {
      stage?.setWeather((e.currentTarget as HTMLSelectElement).value as WeatherPreset);
    });
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-tod]')?.addEventListener('change', (e) => {
      stage?.setTimeOfDay((e.currentTarget as HTMLSelectElement).value as TimeOfDayPreset);
    });
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-cam]')?.addEventListener('change', (e) => {
      stage?.setCameraAngle((e.currentTarget as HTMLSelectElement).value as CameraAnglePreset);
    });
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-filter]')?.addEventListener('change', (e) => {
      stage?.setVisualFilter((e.currentTarget as HTMLSelectElement).value as VisualFilterPreset);
    });
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-trail]')?.addEventListener('change', (e) => {
      stage?.setTrailStyle((e.currentTarget as HTMLSelectElement).value as TrailStylePreset);
    });
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-skin]')?.addEventListener('change', (e) => {
      const sk = (e.currentTarget as HTMLSelectElement).value as PlayerSkinId;
      this.profile.activeSkin = sk;
      saveProfile(this.profile);
      this.activeMiniGame?.setSkin?.(sk);
      vexoraSfx.click();
      this.showToast(`🎨 Equipped ${sk.toUpperCase()} PBR Finish!`);
    });
    this.modalBackdropEl.querySelector<HTMLInputElement>('[data-f-fov]')?.addEventListener('input', (e) => {
      const v = Number((e.currentTarget as HTMLInputElement).value);
      stage?.setFov(v);
      const lbl = this.modalBackdropEl.querySelector('[data-fov-val]');
      if (lbl) lbl.textContent = `${v}°`;
    });
    this.modalBackdropEl.querySelector<HTMLInputElement>('[data-f-shake]')?.addEventListener('input', (e) => {
      const v = Number((e.currentTarget as HTMLInputElement).value);
      stage?.setShakeScale(v / 100);
      const lbl = this.modalBackdropEl.querySelector('[data-shake-val]');
      if (lbl) lbl.textContent = `${v}%`;
    });
    this.modalBackdropEl.querySelector('[data-f-rim]')?.addEventListener('click', () => {
      stage?.setRimLightEnabled(!fState.rimLight);
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-zen]')?.addEventListener('click', () => {
      stage?.setZenHud(!fState.zenHud);
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-motes]')?.addEventListener('click', () => {
      stage?.setAmbientMotes(!fState.ambientMotes);
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-build]')?.addEventListener('click', () => {
      this.closeModal();
      if (isRacing) this.racingBridge.triggerRacingFeature?.('gs_builder');
      else stage?.buildMode.setActive(true);
    });

    // Game-Specific Signature tab wiring
    this.modalBackdropEl.querySelectorAll<HTMLButtonElement>('[data-f-sig]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.fSig;
        if (!sid) return;
        vexoraSfx.click();
        if (isRacing) {
          this.racingBridge.triggerRacingFeature?.(sid);
          this.closeModal();
        } else {
          stage?.triggerGameFeature(sid);
          this.openFeaturesModal(meta);
        }
      });
    });

    // Performance & Audio tab wiring
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-quality]')?.addEventListener('change', (e) => {
      const q = (e.currentTarget as HTMLSelectElement).value as QualityPreset;
      this.profile.quality = q;
      saveProfile(this.profile);
      if (isRacing) this.racingBridge.setRacingQuality?.(q);
      else this.activeMiniGame?.setQuality?.(q);
      const topQual = this.stageEl.querySelector<HTMLSelectElement>('[data-qual]');
      if (topQual) topQual.value = q;
      this.showToast(`🚀 3D Quality set to ${q.toUpperCase()}`);
    });
    this.modalBackdropEl.querySelector<HTMLSelectElement>('[data-f-bgm-mood]')?.addEventListener('change', (e) => {
      const mood = (e.currentTarget as HTMLSelectElement).value as BgmMoodPreset;
      this.profile.bgmMood = mood;
      this.profile.bgmEnabled = mood !== 'off';
      vexoraSfx.setBgm(mood !== 'off', mood);
      saveProfile(this.profile);
      this.showToast(mood === 'off' ? '🎵 Music Off' : `🎵 Playing ${mood.toUpperCase()} BGM`);
    });
    this.modalBackdropEl.querySelector<HTMLInputElement>('[data-f-pbud]')?.addEventListener('input', (e) => {
      const v = Number((e.currentTarget as HTMLInputElement).value);
      stage?.setParticleBudget(v / 100);
      const lbl = this.modalBackdropEl.querySelector('[data-pbud-val]');
      if (lbl) lbl.textContent = `${v}%`;
    });
    this.modalBackdropEl.querySelector('[data-f-drs]')?.addEventListener('click', () => {
      stage?.setDrsEnabled(!fState.drsEnabled);
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-perf]')?.addEventListener('click', () => {
      const on = stage?.togglePerfOverlay();
      this.showToast(on ? '📊 Live FPS & Draw-Call Monitor ON' : '📊 FPS Monitor OFF');
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-sfx]')?.addEventListener('click', () => {
      this.profile.sfxEnabled = !this.profile.sfxEnabled;
      vexoraSfx.enabled = this.profile.sfxEnabled;
      saveProfile(this.profile);
      this.openFeaturesModal(meta);
    });
    this.modalBackdropEl.querySelector('[data-f-haptics]')?.addEventListener('click', () => {
      vexoraSfx.hapticsEnabled = !vexoraSfx.hapticsEnabled;
      this.profile.hapticsEnabled = vexoraSfx.hapticsEnabled;
      saveProfile(this.profile);
      if (vexoraSfx.hapticsEnabled) vexoraSfx.vibrate(18);
      this.openFeaturesModal(meta);
    });
  }
}
