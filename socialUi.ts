import { RaceSimulation } from './simulation';
import { AVATAR_RING_COLORS, getPresetAvatar, PRESET_AVATARS, TrackWorldEntry } from './social';
import { GameMode, WeatherSelection } from './types';
import { formatTime } from './hud';

interface ModeCardDef {
  mode: GameMode;
  icon: string;
  title: string;
  desc: string;
  badge: string;
}

const MODE_CARDS: ModeCardDef[] = [
  { mode: 'quick_race', icon: '🏁', title: 'QUICK RACE', desc: 'Fast 3-lap coastal sprint against 7 rivals. Jump straight in!', badge: 'POPULAR' },
  { mode: 'grand_prix', icon: '🏆', title: 'GRAND PRIX CUP', desc: '3-race championship across Bay, Figure-8, and Midnight Twister.', badge: '3-RACE CUP' },
  { mode: 'time_trial', icon: '⏱', title: 'TIME TRIAL', desc: 'Solo time attack with your live Ghost Racer & best lap splits.', badge: 'GHOST' },
  { mode: 'drift_challenge', icon: '🔥', title: 'DRIFT CHALLENGE', desc: 'Score massive drift combo points in 90 seconds on Canyon Drift.', badge: '90s SCORE' },
  { mode: 'stunt_arena', icon: '🚀', title: 'STUNT ARENA', desc: 'Hit Mega Ramps, flip mid-air, and rack up stunt points in 90s!', badge: 'MEGA RAMPS' },
  { mode: 'elimination', icon: '☠', title: 'ELIMINATION', desc: 'Last-place driver is knocked out every 20 seconds. Survive!', badge: 'KNOCKOUT' },
  { mode: 'cat_and_mouse', icon: '🚛', title: 'ENFORCER CHASE', desc: 'Outrun the armored Enforcer Rig before it wrecks your car!', badge: 'SURVIVAL' },
  { mode: 'mirror_mode', icon: '🪞', title: 'MIRROR MODE', desc: 'Horizontally flipped coastal track for a fresh left/right challenge.', badge: 'FLIPPED' },
  { mode: 'reverse_mode', icon: '⇄', title: 'REVERSE MODE', desc: 'Race the entire Solaris Bay circuit backwards!', badge: 'BACKWARDS' },
  { mode: 'custom_track', icon: '🛠', title: 'MY CUSTOM TRACK', desc: 'Drive your latest Track Builder creation with custom rules.', badge: 'BUILDER' },
];

export class SocialUiController {
  private sim: RaceSimulation;
  private activeModal: string | null = null;

  // Leaderboard filter state
  private lbMode: GameMode | 'all' = 'all';
  private lbScope: 'global' | 'friends' = 'global';

  // Track World filter state
  private twSearch = '';
  private twTag = 'All';
  private twSort: 'top' | 'plays' | 'newest' = 'top';

  // Profile editor state
  private selectedAvatarId = 'helmet';
  private selectedAvatarColor = '#00f0ff';
  private pendingCustomAvatarUrl: string | null = null;

  constructor(sim: RaceSimulation) {
    this.sim = sim;
    this.bindNavigation();
    this.bindGameModesModal();
    this.bindMultiplayerModal();
    this.bindTrackWorldModal();
    this.bindLeaderboardsModal();
    this.bindProfileModal();
    this.refreshTitleProfileBadge();
  }

  public openModal(modalId: string): void {
    this.closeAllModals(false);
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('hidden');
    this.activeModal = modalId;
    this.sim.audio.unlock();
    this.sim.audio.playUiClick();

    if (modalId === 'modes-modal') this.renderModesModal();
    else if (modalId === 'multiplayer-modal') this.renderMultiplayerModal();
    else if (modalId === 'trackworld-modal') this.renderTrackWorldModal();
    else if (modalId === 'leaderboard-modal') this.renderLeaderboardsModal();
    else if (modalId === 'profile-modal') this.renderProfileModal();
  }

  public closeAllModals(playSound = true): void {
    const ids = [
      'modes-modal',
      'multiplayer-modal',
      'trackworld-modal',
      'leaderboard-modal',
      'profile-modal',
    ];
    for (const id of ids) {
      document.getElementById(id)?.classList.add('hidden');
    }
    if (playSound && this.activeModal) {
      this.sim.audio.playUiClick();
    }
    this.activeModal = null;
    this.refreshTitleProfileBadge();
  }

  public hasOpenModal(): boolean {
    return this.activeModal !== null;
  }

  public refreshTitleProfileBadge(): void {
    const prof = this.sim.social.getActiveProfile();
    const avatar = getPresetAvatar(prof.avatarId);
    const nameEl = document.getElementById('title-profile-name');
    const rankEl = document.getElementById('title-profile-rank');
    const avatarEl = document.getElementById('title-profile-avatar');
    if (nameEl) nameEl.textContent = prof.nickname;
    if (rankEl) rankEl.textContent = `⭐ ${prof.onlineRating} • ${prof.racesWon}W`;
    if (avatarEl) {
      avatarEl.style.borderColor = prof.avatarColor;
      if (prof.customAvatarDataUrl) {
        avatarEl.innerHTML = `<img src="${prof.customAvatarDataUrl}" alt="Avatar" class="avatar-img" />`;
      } else {
        avatarEl.textContent = avatar.icon;
        avatarEl.style.background = avatar.bg;
      }
    }

    // Update active mode badge on Start button
    const modeLabel = document.getElementById('title-active-mode-label');
    if (modeLabel) {
      const card = MODE_CARDS.find((c) => c.mode === this.sim.mode);
      modeLabel.textContent = card ? `${card.icon} ${card.title}` : '🏁 QUICK RACE';
    }

    // Update quick graphics pill on title screen
    const qBtn = document.getElementById('title-quality-btn');
    if (qBtn) {
      const q = this.sim.getSnapshot().effectiveQuality;
      qBtn.textContent = q === 'ultra_low' ? '⚡ ULTRA-PERF' : q === 'performance' ? '⚖ BALANCED' : '✨ HIGH';
    }
  }

  private bindNavigation(): void {
    document.getElementById('title-modes-btn')?.addEventListener('click', () => this.openModal('modes-modal'));
    document.getElementById('title-online-btn')?.addEventListener('click', () => this.openModal('multiplayer-modal'));
    document.getElementById('title-trackworld-btn')?.addEventListener('click', () => this.openModal('trackworld-modal'));
    document.getElementById('title-leaderboard-btn')?.addEventListener('click', () => this.openModal('leaderboard-modal'));
    document.getElementById('title-profile-btn')?.addEventListener('click', () => this.openModal('profile-modal'));
    document.getElementById('title-profile-badge')?.addEventListener('click', () => this.openModal('profile-modal'));

    document.getElementById('title-quality-btn')?.addEventListener('click', () => {
      const cur = this.sim.getSnapshot().effectiveQuality;
      const next = cur === 'high' ? 'ultra_low' : cur === 'ultra_low' ? 'performance' : 'high';
      this.sim.setGraphicsQuality(next, true);
      this.refreshTitleProfileBadge();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllModals(true));
    });

    document.getElementById('results-home-btn')?.addEventListener('click', () => {
      this.sim.returnToTitle();
      this.refreshTitleProfileBadge();
    });
    document.getElementById('results-lb-btn')?.addEventListener('click', () => {
      this.sim.returnToTitle();
      this.openModal('leaderboard-modal');
    });
    document.getElementById('pause-home-btn')?.addEventListener('click', () => {
      this.sim.returnToTitle();
      this.refreshTitleProfileBadge();
    });
  }

  private bindGameModesModal(): void {
    const simpleBtn = document.getElementById('modes-simple-btn');
    simpleBtn?.addEventListener('click', () => {
      const cur = this.sim.getSnapshot().assists;
      const next = !cur.simpleMode;
      this.sim.setAssists({ simpleMode: next, autoAccelerate: next, driftAssist: next });
      this.renderModesModal();
    });

    document.querySelectorAll<HTMLButtonElement>('#modes-modal [data-weather-sel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.weatherSel as WeatherSelection;
        this.sim.setWeatherSelection(w);
        this.renderModesModal();
      });
    });
  }

  private renderModesModal(): void {
    const snap = this.sim.getSnapshot();
    const grid = document.getElementById('modes-cards-grid');
    if (grid) {
      grid.innerHTML = '';
      for (const c of MODE_CARDS) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `big-mode-card${snap.mode === c.mode ? ' active' : ''}`;
        card.innerHTML = `
          <div class="big-mode-top">
            <span class="big-mode-icon">${c.icon}</span>
            <span class="big-mode-badge">${c.badge}</span>
          </div>
          <div class="big-mode-title">${c.title}</div>
          <div class="big-mode-desc">${c.desc}</div>
        `;
        card.addEventListener('click', () => {
          this.sim.setMode(c.mode);
          this.closeAllModals(false);
          this.sim.startRace(c.mode);
        });
        grid.appendChild(card);
      }
    }

    const simpleBtn = document.getElementById('modes-simple-btn');
    if (simpleBtn) {
      const on = Boolean(snap.assists.simpleMode);
      simpleBtn.textContent = on ? '👍 EASY CONTROLS: ON (AUTO-GAS + ASSIST)' : '🎮 EASY CONTROLS: OFF (MANUAL)';
      simpleBtn.classList.toggle('active', on);
    }

    document.querySelectorAll<HTMLButtonElement>('#modes-modal [data-weather-sel]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.weatherSel === snap.weatherSelection);
    });
  }

  private bindMultiplayerModal(): void {
    document.getElementById('mp-quick-match-btn')?.addEventListener('click', () => {
      const code = this.sim.social.generateRoomCode();
      this.sim.social.generateOnlineLobby(code);
      this.renderMultiplayerModal();
      this.sim.audio.playUnlock();
    });

    document.getElementById('mp-create-room-btn')?.addEventListener('click', () => {
      const code = this.sim.social.generateRoomCode();
      this.sim.social.generateOnlineLobby(code);
      const inp = document.getElementById('mp-room-input') as HTMLInputElement | null;
      if (inp) inp.value = code;
      this.renderMultiplayerModal();
      this.sim.audio.playUnlock();
    });

    document.getElementById('mp-join-room-btn')?.addEventListener('click', () => {
      const inp = document.getElementById('mp-room-input') as HTMLInputElement | null;
      const code = inp?.value.trim().toUpperCase() || this.sim.social.currentRoomCode;
      this.sim.social.generateOnlineLobby(code);
      this.renderMultiplayerModal();
      this.sim.audio.playUnlock();
    });

    document.getElementById('mp-start-online-btn')?.addEventListener('click', () => {
      this.closeAllModals(false);
      this.sim.startOnlineRace(this.sim.social.currentRoomCode);
    });

    document.getElementById('mp-hotseat-btn')?.addEventListener('click', () => {
      const p1 = (document.getElementById('mp-p1-name') as HTMLInputElement | null)?.value || this.sim.social.getActiveProfile().nickname;
      const p2 = (document.getElementById('mp-p2-name') as HTMLInputElement | null)?.value || 'PLAYER 2';
      this.closeAllModals(false);
      this.sim.startHotSeatChallenge(p1, p2);
    });
  }

  private renderMultiplayerModal(): void {
    if (this.sim.social.lobbyRivals.length === 0) {
      this.sim.social.generateOnlineLobby(this.sim.social.currentRoomCode);
    }
    const codeEl = document.getElementById('mp-room-code-display');
    if (codeEl) codeEl.textContent = this.sim.social.currentRoomCode;
    const inp = document.getElementById('mp-room-input') as HTMLInputElement | null;
    if (inp && !inp.value) inp.value = this.sim.social.currentRoomCode;

    const p1Inp = document.getElementById('mp-p1-name') as HTMLInputElement | null;
    if (p1Inp && !p1Inp.value) p1Inp.value = this.sim.social.getActiveProfile().nickname;

    const list = document.getElementById('mp-lobby-list');
    if (!list) return;
    const prof = this.sim.social.getActiveProfile();
    const avatar = getPresetAvatar(prof.avatarId);

    list.innerHTML = '';
    // Player row first
    const youRow = document.createElement('div');
    youRow.className = 'mp-racer-row is-you';
    youRow.innerHTML = `
      <span class="mp-avatar" style="border-color:${prof.avatarColor}">${prof.customAvatarDataUrl ? `<img src="${prof.customAvatarDataUrl}" class="avatar-img"/>` : avatar.icon}</span>
      <span class="mp-name">${prof.nickname} <b>(YOU)</b></span>
      <span class="mp-meta">⭐ ${prof.onlineRating} • READY</span>
      <span class="mp-ping good">14ms</span>
    `;
    list.appendChild(youRow);

    for (const r of this.sim.social.lobbyRivals) {
      const row = document.createElement('div');
      row.className = 'mp-racer-row';
      row.innerHTML = `
        <span class="mp-avatar" style="border-color:${r.avatarColor}">${r.avatarIcon}</span>
        <span class="mp-name">${r.nickname} <small>[${r.region}]</small></span>
        <span class="mp-meta">${r.carName} • ⭐ ${r.rating}</span>
        <span class="mp-ping ${r.pingMs < 45 ? 'good' : 'med'}">${r.pingMs}ms</span>
      `;
      list.appendChild(row);
    }
  }

  private bindTrackWorldModal(): void {
    const searchEl = document.getElementById('tw-search-input') as HTMLInputElement | null;
    searchEl?.addEventListener('input', () => {
      this.twSearch = searchEl.value.trim().toLowerCase();
      this.renderTrackWorldModal();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-tw-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.twTag = btn.dataset.twTag || 'All';
        this.renderTrackWorldModal();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-tw-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.twSort = (btn.dataset.twSort as 'top' | 'plays' | 'newest') || 'top';
        this.renderTrackWorldModal();
      });
    });
  }

  private renderTrackWorldModal(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-tw-tag]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.twTag === this.twTag);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-tw-sort]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.twSort === this.twSort);
    });

    const list = document.getElementById('tw-tracks-grid');
    if (!list) return;

    let tracks = this.sim.social.data.trackWorld.filter((t) => {
      if (this.twTag === 'Mine' && !t.isPlayerCreated) return false;
      if (this.twTag !== 'All' && this.twTag !== 'Mine' && t.tag !== this.twTag) return false;
      if (this.twSearch) {
        const hay = `${t.name} ${t.creatorName} ${t.description} ${t.tag}`.toLowerCase();
        if (!hay.includes(this.twSearch)) return false;
      }
      return true;
    });

    tracks = [...tracks].sort((a, b) => {
      if (this.twSort === 'plays') return b.plays - a.plays;
      if (this.twSort === 'newest') return b.createdAt - a.createdAt;
      return b.ratingSum / Math.max(1, b.ratingCount) - a.ratingSum / Math.max(1, a.ratingCount);
    });

    list.innerHTML = '';
    if (tracks.length === 0) {
      list.innerHTML = '<div class="empty-state">No tracks match your filter. Publish your own from Track Builder!</div>';
      return;
    }

    for (const trk of tracks) {
      const avg = (trk.ratingSum / Math.max(1, trk.ratingCount)).toFixed(1);
      const card = document.createElement('div');
      card.className = 'tw-card';
      card.innerHTML = `
        <div class="tw-card-head">
          <div>
            <div class="tw-title">${trk.name}</div>
            <div class="tw-creator"><span style="color:${trk.creatorColor}">${trk.creatorAvatar}</span> by ${trk.creatorName}</div>
          </div>
          <span class="tw-tag-badge">${trk.tag}</span>
        </div>
        <div class="tw-desc">${trk.description}</div>
        <div class="tw-meta">
          <span>★ ${avg} (${trk.ratingCount})</span>
          <span>▶ ${trk.plays.toLocaleString()} PLAYS</span>
          <span>${(trk.config.surfaceType || 'asphalt').toUpperCase()}</span>
        </div>
        <div class="tw-actions">
          <div class="tw-stars" data-rate-id="${trk.id}">
            ${[1, 2, 3, 4, 5]
              .map(
                (s) =>
                  `<button type="button" class="star-btn${(trk.playerRating || 0) >= s ? ' lit' : ''}" data-star="${s}" title="Rate ${s} stars">★</button>`
              )
              .join('')}
          </div>
          <button type="button" class="cta-btn compact tw-play-btn">▶ PLAY TRACK</button>
        </div>
      `;

      card.querySelectorAll<HTMLButtonElement>('.star-btn').forEach((sb) => {
        sb.addEventListener('click', () => {
          const stars = Number(sb.dataset.star || '5');
          this.sim.social.rateTrack(trk.id, stars);
          this.sim.audio.playCoinPickup();
          this.renderTrackWorldModal();
        });
      });

      card.querySelector('.tw-play-btn')?.addEventListener('click', () => {
        this.closeAllModals(false);
        this.sim.playTrackWorldEntry(trk);
      });

      list.appendChild(card);
    }
  }

  private bindLeaderboardsModal(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-lb-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lbScope = (btn.dataset.lbScope as 'global' | 'friends') || 'global';
        this.renderLeaderboardsModal();
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-lb-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lbMode = (btn.dataset.lbMode as GameMode | 'all') || 'all';
        this.renderLeaderboardsModal();
      });
    });
  }

  private renderLeaderboardsModal(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-lb-scope]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lbScope === this.lbScope);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-lb-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lbMode === this.lbMode);
    });

    const table = document.getElementById('lb-rows-list');
    if (!table) return;
    const entries = this.sim.social.getLeaderboard(this.lbMode, this.lbScope);
    const friends = new Set(this.sim.social.getActiveProfile().friends);

    table.innerHTML = '';
    if (entries.length === 0) {
      table.innerHTML = '<div class="empty-state">No records yet for this filter — finish a race to set the pace!</div>';
      return;
    }

    entries.forEach((e, idx) => {
      const rank = idx + 1;
      const isFriend = friends.has(e.nickname);
      const row = document.createElement('div');
      row.className = `lb-row${e.isPlayer ? ' is-player' : ''}`;
      const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
      row.innerHTML = `
        <span class="lb-rank">${medal}</span>
        <span class="lb-avatar" style="border-color:${e.avatarColor}">${e.customAvatarDataUrl ? `<img src="${e.customAvatarDataUrl}" class="avatar-img"/>` : e.avatarIcon}</span>
        <div class="lb-driver">
          <div class="lb-name">${e.nickname} ${e.isPlayer ? '<span class="you-pill">YOU</span>' : ''}</div>
          <div class="lb-sub">${e.trackName} • ${e.carName}</div>
        </div>
        <div class="lb-stats">
          <div class="lb-time">${formatTime(e.timeSec)}</div>
          <div class="lb-score">${e.score.toLocaleString()} PTS</div>
        </div>
        ${
          e.isPlayer
            ? '<span class="lb-friend-self">★</span>'
            : `<button type="button" class="builder-chip lb-friend-btn${isFriend ? ' active' : ''}">${isFriend ? '✓ FRIEND' : '+ FRIEND'}</button>`
        }
      `;
      row.querySelector('.lb-friend-btn')?.addEventListener('click', () => {
        this.sim.social.toggleFriend(e.nickname);
        this.sim.audio.playUiClick();
        this.renderLeaderboardsModal();
      });
      table.appendChild(row);
    });
  }

  private bindProfileModal(): void {
    const fileInp = document.getElementById('profile-avatar-upload') as HTMLInputElement | null;
    fileInp?.addEventListener('change', () => {
      const file = fileInp.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 64;
          const ctx = c.getContext('2d');
          if (!ctx) return;
          const s = Math.min(img.width, img.height);
          const sx = (img.width - s) / 2;
          const sy = (img.height - s) / 2;
          ctx.drawImage(img, sx, sy, s, s, 0, 0, 64, 64);
          this.pendingCustomAvatarUrl = c.toDataURL('image/jpeg', 0.72);
          this.sim.social.updateActiveProfile({ customAvatarDataUrl: this.pendingCustomAvatarUrl });
          this.sim.audio.playUnlock();
          this.renderProfileModal();
          this.refreshTitleProfileBadge();
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('profile-save-btn')?.addEventListener('click', () => {
      const nameInp = document.getElementById('profile-name-input') as HTMLInputElement | null;
      const tagInp = document.getElementById('profile-tag-input') as HTMLInputElement | null;
      this.sim.social.updateActiveProfile({
        nickname: nameInp?.value || 'SOLARIS DRIVER',
        arcadeTag: tagInp?.value || '0001',
        avatarId: this.selectedAvatarId,
        avatarColor: this.selectedAvatarColor,
      });
      this.sim.audio.playUnlock();
      this.renderProfileModal();
      this.refreshTitleProfileBadge();
    });

    document.getElementById('profile-create-btn')?.addEventListener('click', () => {
      const nameInp = document.getElementById('profile-new-name') as HTMLInputElement | null;
      const tagInp = document.getElementById('profile-new-tag') as HTMLInputElement | null;
      const nick = nameInp?.value.trim() || `DRIVER ${this.sim.social.data.profiles.length + 1}`;
      const tag = tagInp?.value.trim() || String(1000 + Math.floor(Math.random() * 8999));
      this.sim.social.createProfile(nick, tag, this.selectedAvatarId, this.selectedAvatarColor, null);
      if (nameInp) nameInp.value = '';
      if (tagInp) tagInp.value = '';
      this.sim.audio.playUnlock();
      this.renderProfileModal();
      this.refreshTitleProfileBadge();
    });

    document.getElementById('profile-clear-photo-btn')?.addEventListener('click', () => {
      this.pendingCustomAvatarUrl = null;
      this.sim.social.updateActiveProfile({ customAvatarDataUrl: null });
      this.sim.audio.playUiClick();
      this.renderProfileModal();
      this.refreshTitleProfileBadge();
    });
  }

  private renderProfileModal(): void {
    const prof = this.sim.social.getActiveProfile();
    this.selectedAvatarId = prof.avatarId;
    this.selectedAvatarColor = prof.avatarColor;

    const nameInp = document.getElementById('profile-name-input') as HTMLInputElement | null;
    const tagInp = document.getElementById('profile-tag-input') as HTMLInputElement | null;
    if (nameInp) nameInp.value = prof.nickname;
    if (tagInp) tagInp.value = prof.arcadeTag;

    const statsEl = document.getElementById('profile-stats-summary');
    if (statsEl) {
      statsEl.innerHTML = `
        <span>🏁 ${prof.racesPlayed} RACES</span>
        <span>🥇 ${prof.racesWon} WINS</span>
        <span>⭐ ${prof.onlineRating} RATING</span>
        <span>🔥 BEST ${prof.bestScore.toLocaleString()}</span>
      `;
    }

    const avatarGrid = document.getElementById('profile-avatar-grid');
    if (avatarGrid) {
      avatarGrid.innerHTML = '';
      for (const av of PRESET_AVATARS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `avatar-pick-btn${prof.avatarId === av.id && !prof.customAvatarDataUrl ? ' active' : ''}`;
        btn.style.background = av.bg;
        btn.title = av.label;
        btn.textContent = av.icon;
        btn.addEventListener('click', () => {
          this.selectedAvatarId = av.id;
          this.sim.social.updateActiveProfile({ avatarId: av.id, customAvatarDataUrl: null });
          this.sim.audio.playUiClick();
          this.renderProfileModal();
          this.refreshTitleProfileBadge();
        });
        avatarGrid.appendChild(btn);
      }
    }

    const ringGrid = document.getElementById('profile-ring-grid');
    if (ringGrid) {
      ringGrid.innerHTML = '';
      for (const col of AVATAR_RING_COLORS) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `paint-dot${prof.avatarColor === col ? ' active' : ''}`;
        dot.style.background = col;
        dot.addEventListener('click', () => {
          this.selectedAvatarColor = col;
          this.sim.social.updateActiveProfile({ avatarColor: col });
          this.sim.audio.playUiClick();
          this.renderProfileModal();
          this.refreshTitleProfileBadge();
        });
        ringGrid.appendChild(dot);
      }
    }

    const switcher = document.getElementById('profile-switcher-list');
    if (switcher) {
      switcher.innerHTML = '';
      for (const p of this.sim.social.data.profiles) {
        const av = getPresetAvatar(p.avatarId);
        const active = p.id === prof.id;
        const row = document.createElement('div');
        row.className = `saved-track-row${active ? ' active-prof' : ''}`;
        row.innerHTML = `
          <span class="saved-track-name"><span style="color:${p.avatarColor}">${av.icon}</span> ${p.nickname} <small>#${p.arcadeTag}</small></span>
          <div class="saved-track-btns">
            ${active ? '<span class="you-pill">ACTIVE</span>' : '<button type="button" class="builder-chip sw-btn">SWITCH</button>'}
            ${this.sim.social.data.profiles.length > 1 ? '<button type="button" class="builder-chip del-btn">✕</button>' : ''}
          </div>
        `;
        row.querySelector('.sw-btn')?.addEventListener('click', () => {
          this.sim.social.switchProfile(p.id);
          this.sim.audio.playUiClick();
          this.renderProfileModal();
          this.refreshTitleProfileBadge();
        });
        row.querySelector('.del-btn')?.addEventListener('click', () => {
          this.sim.social.deleteProfile(p.id);
          this.sim.audio.playUiClick();
          this.renderProfileModal();
          this.refreshTitleProfileBadge();
        });
        switcher.appendChild(row);
      }
    }
  }
}
