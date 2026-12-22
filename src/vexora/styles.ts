const VEXORA_CSS = `
body.vx-portal-open > #game-canvas,
body.vx-portal-open > #confetti-canvas,
body.vx-portal-open > #emp-flash,
body.vx-portal-open > #takedown-vignette,
body.vx-portal-open > #overdrive-vignette,
body.vx-portal-open > #photo-shutter,
body.vx-portal-open > #mute-btn,
body.vx-portal-open > #title-overlay,
body.vx-portal-open > #garage-overlay,
body.vx-portal-open > #builder-overlay,
body.vx-portal-open > #race-hud,
body.vx-portal-open > #photo-overlay,
body.vx-portal-open > #pause-overlay,
body.vx-portal-open > #results-overlay,
body.vx-portal-open > #modes-modal,
body.vx-portal-open > #multiplayer-modal,
body.vx-portal-open > #trackworld-modal,
body.vx-portal-open > #leaderboard-modal,
body.vx-portal-open > #profile-modal,
body.vx-portal-open > #racing-touch-controls {
  display: none !important;
}

#vexora-bg-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 199;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  touch-action: none !important;
}

#vexora-fx-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 205;
  pointer-events: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  touch-action: none !important;
}

#vexora-root {
  position: fixed;
  inset: 0;
  z-index: 200;
  background:
    radial-gradient(ellipse 75% 55% at 15% 8%, rgba(14, 165, 233, 0.22) 0%, transparent 62%),
    radial-gradient(ellipse 65% 50% at 88% 14%, rgba(168, 85, 247, 0.2) 0%, transparent 60%),
    radial-gradient(ellipse 60% 45% at 50% 95%, rgba(244, 63, 94, 0.12) 0%, transparent 60%),
    linear-gradient(180deg, rgba(6, 10, 23, 0.78) 0%, rgba(9, 15, 36, 0.76) 52%, rgba(4, 7, 18, 0.84) 100%);
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  transition: background 0.35s ease;
}
#vexora-root[data-home-skin]:not([data-home-skin="default"]) {
  background: transparent;
}
#vexora-root[data-home-skin="aurora"] .vx-nav { background: rgba(4, 18, 32, 0.74); border-bottom-color: rgba(52, 211, 153, 0.35); }
#vexora-root[data-home-skin="aurora"] .vx-hero { border-color: rgba(52, 211, 153, 0.45); background: linear-gradient(135deg, rgba(6, 28, 44, 0.82), rgba(16, 14, 48, 0.84)); }
#vexora-root[data-home-skin="cyber_grid"] .vx-nav { background: rgba(16, 6, 36, 0.78); border-bottom-color: rgba(236, 72, 153, 0.4); }
#vexora-root[data-home-skin="cyber_grid"] .vx-hero { border-color: rgba(236, 72, 153, 0.48); background: linear-gradient(135deg, rgba(28, 10, 56, 0.82), rgba(12, 10, 38, 0.86)); }
#vexora-root[data-home-skin="sakura_drift"] .vx-nav { background: rgba(30, 12, 38, 0.76); border-bottom-color: rgba(244, 114, 182, 0.4); }
#vexora-root[data-home-skin="sakura_drift"] .vx-hero { border-color: rgba(249, 168, 212, 0.45); background: linear-gradient(135deg, rgba(46, 16, 54, 0.8), rgba(24, 10, 36, 0.85)); }
#vexora-root[data-home-skin="solar_flare"] .vx-nav { background: rgba(34, 12, 8, 0.78); border-bottom-color: rgba(251, 146, 60, 0.42); }
#vexora-root[data-home-skin="solar_flare"] .vx-hero { border-color: rgba(251, 191, 36, 0.48); background: linear-gradient(135deg, rgba(52, 18, 10, 0.82), rgba(26, 10, 8, 0.86)); }
#vexora-root[data-home-skin="matrix_pulse"] .vx-nav { background: rgba(4, 20, 12, 0.8); border-bottom-color: rgba(34, 197, 94, 0.42); }
#vexora-root[data-home-skin="matrix_pulse"] .vx-hero { border-color: rgba(34, 197, 94, 0.48); background: linear-gradient(135deg, rgba(6, 30, 18, 0.82), rgba(4, 16, 12, 0.86)); }
#vexora-root[data-home-skin="crystal_frost"] .vx-nav { background: rgba(6, 24, 46, 0.76); border-bottom-color: rgba(125, 211, 252, 0.45); }
#vexora-root[data-home-skin="crystal_frost"] .vx-hero { border-color: rgba(186, 230, 253, 0.5); background: linear-gradient(135deg, rgba(12, 38, 68, 0.8), rgba(8, 22, 44, 0.85)); }
#vexora-root[data-home-skin="abyssal_void"] .vx-nav { background: rgba(16, 6, 34, 0.8); border-bottom-color: rgba(168, 85, 247, 0.45); }
#vexora-root[data-home-skin="abyssal_void"] .vx-hero { border-color: rgba(192, 132, 252, 0.5); background: linear-gradient(135deg, rgba(30, 12, 58, 0.82), rgba(10, 4, 24, 0.88)); }
#vexora-root[data-home-skin="royal_gold"] .vx-nav { background: rgba(28, 20, 6, 0.82); border-bottom-color: rgba(250, 204, 21, 0.5); }
#vexora-root[data-home-skin="royal_gold"] .vx-hero { border-color: rgba(250, 204, 21, 0.58); background: linear-gradient(135deg, rgba(44, 30, 8, 0.84), rgba(20, 14, 4, 0.88)); }
#vexora-root.hidden { display: none !important; }

/* Floating Back-to-Vexora button when playing flagship 3D racing game */
#vexora-racing-back-btn {
  position: fixed;
  top: 66px;
  left: 16px;
  z-index: 260;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.65);
  background: rgba(7, 11, 26, 0.9);
  color: #38bdf8;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 12.5px;
  letter-spacing: 0.05em;
  cursor: pointer;
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.52);
  transition: transform 0.14s ease, background 0.14s ease;
}
#vexora-racing-back-btn:hover {
  transform: translateY(-1px);
  background: rgba(14, 165, 233, 0.28);
  color: #ffffff;
}
#vexora-racing-back-btn.hidden { display: none !important; }

/* Top Glassmorphic Navbar */
.vx-nav {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  padding: 12px 22px;
  background: rgba(6, 10, 24, 0.82);
  border-bottom: 1px solid rgba(56, 189, 248, 0.22);
  box-shadow: 0 6px 28px rgba(0, 0, 0, 0.35);
}
.vx-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}
.vx-logo-badge {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #00f0ff, #6366f1 52%, #ec4899);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 21px;
  font-weight: 700;
  color: #050712;
  box-shadow: 0 0 22px rgba(0, 240, 255, 0.45);
}
.vx-logo-wrap {
  display: flex;
  flex-direction: column;
  line-height: 1;
}
.vx-logo-text {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.12em;
  background: linear-gradient(90deg, #38bdf8, #c084fc, #facc15);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.vx-logo-sub {
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #94a3b8;
  margin-top: 2px;
}
.vx-search-wrap {
  flex: 1 1 200px;
  max-width: 320px;
}
.vx-search {
  width: 100%;
  padding: 9px 15px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.78);
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-size: 13.5px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.vx-search:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.22);
}
.vx-nav-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.vx-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 13px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(30, 41, 59, 0.72);
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 12.5px;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
}
.vx-btn:hover {
  transform: translateY(-1px);
  border-color: #38bdf8;
  background: rgba(51, 65, 85, 0.88);
  box-shadow: 0 4px 16px rgba(56, 189, 248, 0.18);
}
.vx-btn-primary {
  background: linear-gradient(135deg, #06b6d4, #3b82f6 52%, #a855f7);
  border-color: rgba(255, 255, 255, 0.3);
  color: #ffffff;
  box-shadow: 0 5px 18px rgba(56, 189, 248, 0.35);
}
.vx-btn-primary:hover {
  filter: brightness(1.1);
  box-shadow: 0 8px 24px rgba(56, 189, 248, 0.45);
}
.vx-btn-accent {
  background: linear-gradient(135deg, #f59e0b, #ec4899);
  border-color: rgba(255, 255, 255, 0.3);
  color: #ffffff;
  box-shadow: 0 5px 16px rgba(245, 158, 11, 0.28);
}
.vx-select {
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.36);
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
  outline: none;
}
.vx-profile-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 13px 5px 6px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(15, 23, 42, 0.88);
  cursor: pointer;
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-size: 12.5px;
  transition: border-color 0.14s ease, transform 0.14s ease;
}
.vx-profile-pill:hover {
  border-color: #facc15;
  transform: translateY(-1px);
}
.vx-avatar-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, #38bdf8, #a855f7);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}

/* Main Portal Body */
.vx-main {
  width: 100%;
  max-width: 1360px;
  margin: 0 auto;
  padding: 20px 22px 48px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

/* Featured Hero Spotlight */
.vx-hero {
  position: relative;
  border-radius: 22px;
  padding: 28px 30px;
  background:
    radial-gradient(circle at 85% 20%, rgba(0, 240, 255, 0.26) 0%, transparent 48%),
    radial-gradient(circle at 12% 85%, rgba(236, 72, 153, 0.22) 0%, transparent 50%),
    linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(11, 17, 36, 0.96));
  border: 1px solid rgba(56, 189, 248, 0.36);
  box-shadow: 0 20px 55px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 22px;
  overflow: hidden;
}
.vx-hero-left {
  flex: 1 1 380px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.vx-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(0, 240, 255, 0.14);
  border: 1px solid rgba(0, 240, 255, 0.48);
  color: #38bdf8;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.vx-hero h1 {
  margin: 0;
  font-size: clamp(26px, 3.8vw, 42px);
  line-height: 1.06;
  letter-spacing: 0.02em;
  background: linear-gradient(95deg, #ffffff 10%, #bae6fd 55%, #f0abfc 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.vx-hero p {
  margin: 0;
  color: #cbd5e1;
  font-size: 15px;
  line-height: 1.48;
  max-width: 630px;
}
.vx-hero-cta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}
.vx-hero-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(96px, 1fr));
  gap: 10px;
  flex: 0 1 350px;
}
.vx-stat-box {
  background: rgba(7, 11, 26, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 15px;
  padding: 13px 10px;
  text-align: center;
}
.vx-stat-val {
  font-family: 'SpaceMono', monospace;
  font-size: 20px;
  font-weight: 700;
  color: #38bdf8;
}
.vx-stat-lbl {
  font-size: 10.5px;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-top: 3px;
}

/* Filter Row */
.vx-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.vx-filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.vx-chip {
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.14s ease;
}
.vx-chip:hover { border-color: #38bdf8; color: #ffffff; transform: translateY(-1px); }
.vx-chip.active {
  background: linear-gradient(135deg, #06b6d4, #6366f1);
  border-color: #38bdf8;
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(56, 189, 248, 0.3);
}

/* 20-Game Ultra 3D Grid */
.vx-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(248px, 1fr));
  gap: 18px;
}
.vx-card {
  position: relative;
  contain: layout style;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: rgba(12, 19, 38, 0.84);
  border: 1px solid rgba(148, 163, 184, 0.2);
  overflow: hidden;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.32);
  transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.18s ease, box-shadow 0.18s ease;
}
.vx-card:hover {
  transform: translateY(-5px);
  border-color: rgba(56, 189, 248, 0.72);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.5), 0 0 22px rgba(56, 189, 248, 0.16);
}
.vx-card-thumb {
  height: 124px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.vx-card-thumb::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.16) 0%, transparent 65%);
  pointer-events: none;
}
.vx-card-icon {
  font-size: 50px;
  filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.55));
  z-index: 2;
  transition: transform 0.2s ease;
}
.vx-card:hover .vx-card-icon {
  transform: scale(1.12) translateY(-2px);
}
.vx-card-num {
  position: absolute;
  top: 9px;
  left: 10px;
  font-family: 'SpaceMono', monospace;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(5, 7, 18, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #e2e8f0;
  z-index: 3;
}
.vx-3d-pill {
  position: absolute;
  bottom: 8px;
  left: 10px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(6, 182, 212, 0.25);
  border: 1px solid rgba(56, 189, 248, 0.55);
  color: #7dd3fc;
  z-index: 3;
}
.vx-fav-btn {
  position: absolute;
  top: 9px;
  right: 9px;
  z-index: 3;
  width: 31px;
  height: 31px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(5, 7, 18, 0.65);
  color: #cbd5e1;
  font-size: 15px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.vx-fav-btn.active { color: #f43f5e; border-color: #f43f5e; }
.vx-card-body {
  padding: 14px 15px 15px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}
.vx-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.vx-cat-tag {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
}
.vx-best-tag {
  font-family: 'SpaceMono', monospace;
  font-size: 11px;
  color: #facc15;
}
.vx-card-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #f8fafc;
}
.vx-card-desc {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
  line-height: 1.4;
  flex: 1;
}
.vx-card-play {
  margin-top: 8px;
  width: 100%;
}

/* Active 3D Game Stage */
#vexora-stage {
  position: fixed;
  inset: 0;
  z-index: 220;
  background: #040712;
  display: flex;
  flex-direction: column;
}
#vexora-stage.hidden { display: none !important; }
.vx-stage-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 14px;
  background: rgba(8, 12, 28, 0.94);
  border-bottom: 1px solid rgba(56, 189, 248, 0.28);
}
.vx-stage-left, .vx-stage-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vx-stage-title {
  font-size: 16px;
  font-weight: 700;
  color: #f8fafc;
}
.vx-score-pill {
  font-family: 'SpaceMono', monospace;
  font-size: 12.5px;
  padding: 5px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #38bdf8;
}
.vx-stage-status {
  padding: 5px 14px;
  font-size: 12.5px;
  color: #cbd5e1;
  background: rgba(12, 18, 36, 0.78);
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.vx-stage-body {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  overflow: hidden;
}
#vexora-stage.theater .vx-stage-body {
  padding: 0;
}
.vx-game-mount {
  width: 100%;
  height: 100%;
  max-width: 1120px;
  max-height: 760px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(56, 189, 248, 0.32);
  background: #040712;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.65);
}
#vexora-stage.theater .vx-game-mount {
  max-width: 100%;
  max-height: 100%;
  border-radius: 0;
  border: none;
}

/* Diegetic 3D HUD & Toolbar */
.vx-3d-hud {
  position: absolute;
  contain: layout style paint;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 6px 16px;
  border-radius: 999px;
  background: rgba(6, 10, 24, 0.76);
  border: 1px solid rgba(56, 189, 248, 0.38);
  font-family: 'SpaceMono', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #f8fafc;
  pointer-events: none;
  white-space: nowrap;
}
.vx-3d-toolbar {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 14px;
  background: rgba(6, 10, 24, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.28);
}

/* Racing-Grade Summary & Pause Overlay */
.vx-game-overlay {
  position: absolute;
  inset: 0;
  background: rgba(4, 7, 18, 0.76);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 15;
  padding: 16px;
}
.vx-game-overlay.hidden { display: none !important; }
.vx-summary-card {
  width: min(92%, 400px);
  background: linear-gradient(155deg, rgba(15, 23, 42, 0.96), rgba(9, 13, 28, 0.98));
  border: 1px solid rgba(56, 189, 248, 0.52);
  border-radius: 20px;
  padding: 24px 26px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
}
.vx-summary-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #facc15;
}
.vx-summary-card h3 {
  margin: 0;
  font-size: 24px;
  color: #f8fafc;
}
.vx-ai-note {
  font-size: 13px;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 10px;
  padding: 6px 10px;
}
.vx-summary-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.vx-summary-stat {
  background: rgba(6, 10, 24, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 12px;
  padding: 10px 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.vx-summary-stat span {
  font-size: 10px;
  color: #94a3b8;
  letter-spacing: 0.08em;
}
.vx-summary-stat strong {
  font-family: 'SpaceMono', monospace;
  font-size: 16px;
  color: #f8fafc;
}
.vx-summary-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 4px;
}

/* Vexora Shop Grid */
.vx-shop-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.vx-shop-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.24);
}
.vx-shop-item.owned {
  border-color: rgba(56, 189, 248, 0.5);
  background: rgba(14, 116, 144, 0.2);
}

/* Vexora AI Drawer */
#vexora-ai-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(94vw, 390px);
  z-index: 280;
  background: rgba(8, 12, 28, 0.96);
  border-left: 1px solid rgba(56, 189, 248, 0.42);
  box-shadow: -14px 0 44px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
}
#vexora-ai-drawer.hidden { display: none !important; }
.vx-ai-head {
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(56, 189, 248, 0.25);
  background: linear-gradient(90deg, rgba(6, 182, 212, 0.2), rgba(168, 85, 247, 0.2));
}
.vx-ai-messages {
  flex: 1;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.vx-ai-msg {
  padding: 10px 13px;
  border-radius: 13px;
  font-size: 13.5px;
  line-height: 1.42;
  white-space: pre-wrap;
}
.vx-ai-msg.bot {
  background: rgba(30, 41, 59, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.28);
  align-self: flex-start;
  max-width: 92%;
}
.vx-ai-msg.user {
  background: linear-gradient(135deg, #0284c7, #6366f1);
  align-self: flex-end;
  max-width: 85%;
}
.vx-ai-sugg-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.vx-ai-quick {
  padding: 8px 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
}
.vx-ai-form {
  display: flex;
  gap: 8px;
  padding: 10px 12px 14px;
  border-top: 1px solid rgba(148, 163, 184, 0.18);
}
.vx-ai-input {
  flex: 1;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: #0f172a;
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-size: 13.5px;
}

/* Generic Vexora Modal */
.vx-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 290;
  background: rgba(4, 7, 18, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.vx-modal-backdrop.hidden { display: none !important; }
.vx-modal {
  width: min(94vw, 560px);
  max-height: 86dvh;
  overflow-y: auto;
  background: linear-gradient(160deg, #0f172a, #090e20);
  border: 1px solid rgba(56, 189, 248, 0.48);
  border-radius: 20px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
}
.vx-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.vx-modal-head h2 { margin: 0; font-size: 20px; color: #38bdf8; }

.vx-ach-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.vx-ach-item.done {
  border-color: rgba(34, 197, 94, 0.55);
  background: rgba(20, 83, 45, 0.28);
}

.vx-avatar-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}
.vx-avatar-opt {
  font-size: 24px;
  padding: 8px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: #1e293b;
  cursor: pointer;
}
.vx-avatar-opt.active {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.25);
}

.vx-wheel-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 10px 0;
}
.vx-wheel {
  width: 190px;
  height: 190px;
  border-radius: 50%;
  border: 5px solid #38bdf8;
  background: conic-gradient(#06b6d4 0 60deg, #a855f7 60deg 120deg, #ec4899 120deg 180deg, #f59e0b 180deg 240deg, #22c55e 240deg 300deg, #3b82f6 300deg 360deg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 46px;
  box-shadow: 0 0 30px rgba(56, 189, 248, 0.45);
  transition: transform 1.8s cubic-bezier(0.18, 0.89, 0.22, 1);
}

.vx-toast {
  position: fixed;
  bottom: 108px;
  left: 18px;
  z-index: 320;
  max-width: min(320px, calc(100vw - 36px));
  padding: 6px 12px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.65);
  color: #f8fafc;
  font-weight: 700;
  font-size: 11.5px;
  line-height: 1.3;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  pointer-events: none;
  white-space: normal;
}
@media (max-width: 820px), (pointer: coarse) {
  .vx-toast {
    top: auto;
    right: auto;
    bottom: 92px;
    left: 50%;
    transform: translateX(-50%);
    max-width: min(260px, calc(100vw - 24px));
    font-size: 10.5px;
    padding: 5px 10px;
  }
}
.vx-toast.hidden { display: none !important; }

/* Universal 3D Build Mode Toolbar */
.vx-build-bar {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 10px;
  z-index: 42;
  background: rgba(7, 12, 28, 0.94);
  border: 1px solid rgba(56, 189, 248, 0.55);
  border-radius: 14px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
}
.vx-build-bar.hidden { display: none !important; }
.vx-build-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.vx-build-badge {
  font-size: 11.5px;
  font-weight: 700;
  color: #38bdf8;
  letter-spacing: 0.04em;
}
.vx-build-actions, .vx-build-pieces {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.vx-build-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 9px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(30, 41, 59, 0.85);
  color: #e2e8f0;
  font-family: 'ChakraPetch', sans-serif;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}
.vx-build-chip.active {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.35);
  color: #ffffff;
}
.vx-build-save {
  border-color: rgba(250, 204, 21, 0.55);
  color: #facc15;
}
.vx-build-play {
  background: linear-gradient(135deg, #10b981, #06b6d4);
  border-color: rgba(255, 255, 255, 0.3);
  color: #04131c;
}

/* Floating Score/Coin/Mission Popups (compact top-right corner, never blocks center playfield) */
.vx-popup-layer {
  position: absolute;
  top: 46px;
  right: 10px;
  left: auto;
  transform: none;
  z-index: 38;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  max-width: 220px;
}
.vx-float-pop {
  padding: 3px 9px;
  border-radius: 8px;
  background: rgba(7, 12, 28, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.18);
  font-family: 'SpaceMono', monospace;
  font-size: 10.5px;
  font-weight: 700;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  animation: vxPopFloat 0.95s ease-out forwards;
}
@keyframes vxPopFloat {
  0% { opacity: 0; transform: translateX(10px) scale(0.94); }
  15% { opacity: 1; transform: translateX(0) scale(1); }
  82% { opacity: 1; transform: translateY(-4px); }
  100% { opacity: 0; transform: translateY(-10px); }
}

/* Live FPS & Draw-Call Performance Telemetry */
.vx-perf-badge {
  position: absolute;
  bottom: 10px;
  left: 10px;
  z-index: 36;
  pointer-events: none;
  padding: 4px 9px;
  border-radius: 8px;
  background: rgba(4, 7, 18, 0.84);
  border: 1px solid rgba(34, 197, 94, 0.45);
  color: #4ade80;
  font-family: 'SpaceMono', monospace;
  font-size: 11px;
  font-weight: 700;
}
.vx-perf-badge.hidden { display: none !important; }

/* 30+ Features & Missions Quick Grid inside Modal */
.vx-feat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.vx-feat-card {
  padding: 10px;
  border-radius: 12px;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.vx-feat-card label {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.vx-new-pill {
  position: absolute;
  top: 10px;
  left: 48px;
  padding: 2px 7px;
  border-radius: 999px;
  background: linear-gradient(90deg, #f59e0b, #ec4899);
  color: #ffffff;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

/* Custom Game Preview Card in Build Mode */
.vx-build-preview-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.45);
}
.vx-build-preset {
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.35), rgba(56, 189, 248, 0.35)) !important;
  border-color: rgba(192, 132, 252, 0.65) !important;
  color: #f8fafc !important;
}

/* Vexora AI API Key Settings Panel */
.vx-ai-key-panel {
  padding: 10px 12px;
  background: rgba(15, 23, 42, 0.94);
  border-bottom: 1px solid rgba(56, 189, 248, 0.32);
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 12px;
}
.vx-ai-key-panel.hidden { display: none !important; }
.vx-ai-key-row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
}
.vx-ai-key-status {
  font-size: 11px;
  color: #94a3b8;
  line-height: 1.35;
}

/* Floating 50-FX button when playing flagship 3D racing game */
#vexora-racing-fx-btn {
  position: fixed;
  top: 66px;
  left: 168px;
  z-index: 260;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(250, 204, 21, 0.72);
  background: rgba(15, 23, 42, 0.94);
  color: #facc15;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 12.5px;
  letter-spacing: 0.05em;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5);
  transition: transform 0.14s ease, background 0.14s ease;
}
#vexora-racing-fx-btn:hover {
  transform: translateY(-1px);
  background: rgba(250, 204, 21, 0.22);
  color: #ffffff;
}
#vexora-racing-fx-btn.hidden { display: none !important; }

/* Live Combo / Overdrive / Power-Up Strip inside 3D stage (bottom-right corner) */
.vx-combo-strip {
  position: absolute;
  bottom: 10px;
  right: 10px;
  top: auto;
  left: auto;
  transform: none;
  z-index: 9;
  padding: 3px 9px;
  border-radius: 8px;
  background: rgba(7, 12, 28, 0.84);
  border: 1px solid rgba(250, 204, 21, 0.5);
  color: #facc15;
  font-family: 'SpaceMono', monospace;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  pointer-events: none;
  white-space: nowrap;
  max-width: min(260px, 60vw);
  overflow: hidden;
  text-overflow: ellipsis;
  contain: layout style paint;
}
.vx-combo-strip.fever {
  border-color: #ec4899;
  background: linear-gradient(90deg, rgba(168, 85, 247, 0.85), rgba(236, 72, 153, 0.85));
  color: #ffffff;
  box-shadow: 0 0 12px rgba(236, 72, 153, 0.45);
}
.vx-combo-strip.hidden { display: none !important; }

/* 3D Photo Mode Banner */
.vx-photo-banner {
  position: absolute;
  bottom: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 44;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(7, 12, 28, 0.95);
  border: 1px solid #38bdf8;
  color: #f8fafc;
  font-size: 12px;
  font-weight: 700;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65);
}
.vx-photo-banner.hidden { display: none !important; }

/* Zero-lag CSS CRT Scanlines Filter */
.vx-crt-scanlines::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 6;
  background: repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.16) 0px,
    rgba(0, 0, 0, 0.16) 1px,
    transparent 1px,
    transparent 3px
  );
}

/* 50-Feature Control Deck Tabs & Cards */
.vx-modal.vx-modal-wide {
  width: min(96vw, 680px);
}
.vx-deck-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  padding-bottom: 10px;
}
.vx-deck-tab {
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(15, 23, 42, 0.85);
  color: #cbd5e1;
  font-family: 'ChakraPetch', sans-serif;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.vx-deck-tab.active {
  background: linear-gradient(135deg, #06b6d4, #6366f1);
  border-color: #38bdf8;
  color: #ffffff;
}
.vx-deck-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.vx-deck-panel.hidden { display: none !important; }
.vx-sig-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.vx-sig-btn {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 11px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.9);
  color: #f8fafc;
  text-align: left;
  cursor: pointer;
  font-family: 'ChakraPetch', sans-serif;
  transition: border-color 0.12s ease, background 0.12s ease;
}
.vx-sig-btn:hover {
  border-color: #38bdf8;
  background: rgba(30, 41, 59, 0.95);
}
.vx-sig-btn.active {
  border-color: #facc15;
  background: rgba(250, 204, 21, 0.16);
}
.vx-sig-icon { font-size: 20px; line-height: 1; flex-shrink: 0; }
.vx-sig-title { font-size: 12.5px; font-weight: 700; color: #f8fafc; display: block; }
.vx-sig-desc { font-size: 11px; color: #94a3b8; display: block; line-height: 1.3; margin-top: 2px; }
.vx-telem-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.vx-telem-cell {
  background: rgba(6, 10, 24, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 10px;
  padding: 7px 6px;
  text-align: center;
}
.vx-telem-cell span { display: block; font-size: 9.5px; color: #94a3b8; letter-spacing: 0.06em; }
.vx-telem-cell strong { font-family: 'SpaceMono', monospace; font-size: 13px; color: #38bdf8; }
.vx-feat-pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  max-height: 130px;
  overflow-y: auto;
  padding: 6px;
  border-radius: 10px;
  background: rgba(6, 10, 24, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.vx-feat-pill {
  font-size: 10.5px;
  padding: 3px 7px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(56, 189, 248, 0.28);
  color: #cbd5e1;
}

/* Compact Corner Reactive AI Badge (Never Center-Screen Spam) */
.vx-ai-react-badge {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 26;
  max-width: min(310px, calc(100% - 24px));
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 11px;
  border-radius: 12px;
  background: rgba(7, 12, 28, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.55);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  color: #f8fafc;
  font-size: 11.5px;
  line-height: 1.3;
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.vx-ai-react-badge.hidden {
  display: none !important;
}
.vx-ai-react-icon {
  font-size: 18px;
  flex-shrink: 0;
}
.vx-ai-react-tag {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  display: block;
  margin-bottom: 1px;
}

/* Contextual Mobile Touch Action Bar (for Bowling, Sniper, Boxing, etc.) */
.vx-mobile-action-bar {
  position: absolute;
  left: 50%;
  bottom: max(10px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 25;
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
}
.vx-touch-btn {
  min-width: 54px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 12px;
  border: 1px solid rgba(56, 189, 248, 0.58);
  background: rgba(8, 14, 32, 0.86);
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 12.5px;
  cursor: pointer;
  touch-action: manipulation;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
}
.vx-touch-btn:active {
  transform: scale(0.95);
  background: rgba(56, 189, 248, 0.35);
}
.vx-touch-btn.accent {
  background: linear-gradient(135deg, rgba(244, 63, 94, 0.88), rgba(249, 115, 22, 0.88));
  border-color: rgba(255, 255, 255, 0.38);
}
.vx-touch-btn.primary {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.9), rgba(99, 102, 241, 0.9));
  border-color: rgba(255, 255, 255, 0.38);
}

/* Responsive Mobile Polish */
@media (max-width: 720px) {
  .vx-nav { padding: 8px 10px; gap: 6px; }
  .vx-main { padding: 10px 10px 36px; gap: 12px; }
  .vx-hero { padding: 14px 12px; gap: 12px; }
  .vx-hero h1 { font-size: 20px; }
  .vx-hero p { font-size: 12px; line-height: 1.35; }
  .vx-grid { grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 12px; }
  .vx-stage-bar { padding: 6px 8px; gap: 5px; }
  .vx-stage-bar .vx-btn, .vx-stage-bar .vx-select { padding: 6px 8px; font-size: 11px; }
  .vx-stage-status { display: none; }
  .vx-stage-body { padding: 3px; }
  .vx-3d-hud { font-size: 10.5px; gap: 8px; padding: 4px 10px; }
  .vx-ai-react-badge { max-width: 240px; font-size: 10.5px; padding: 6px 9px; bottom: 60px; right: 8px; }
  .vx-feat-grid { grid-template-columns: 1fr; }
  .vx-sig-grid { grid-template-columns: 1fr; }
  .vx-telem-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-height: 460px) {
  .vx-stage-bar { padding: 4px 8px; gap: 4px; }
  .vx-stage-status { display: none; }
  .vx-stage-body { padding: 2px; }
  .vx-ai-react-badge { bottom: 8px; max-width: 220px; font-size: 10px; padding: 5px 8px; }
}

/* Bastion Vanguard TD 3D Tactical Overlay */
.vx-td-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 15;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px;
}
.vx-td-topbar {
  pointer-events: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 12px;
  background: rgba(7, 13, 27, 0.88);
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
}
.vx-td-stat-group, .vx-td-ctrl-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.vx-td-pill {
  font-family: 'SpaceMono', monospace;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.25);
}
.vx-td-preview {
  font-size: 11.5px;
  color: #cbd5e1;
  background: rgba(30, 41, 59, 0.85);
  padding: 3px 8px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.vx-td-sm-btn {
  padding: 5px 9px !important;
  font-size: 11.5px !important;
}
.vx-td-dock {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  padding: 6px 8px;
  border-radius: 12px;
  background: rgba(7, 13, 27, 0.9);
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  scrollbar-width: thin;
}
.vx-td-dock-sep {
  width: 2px;
  height: 40px;
  background: rgba(148, 163, 184, 0.28);
  flex-shrink: 0;
}
.vx-td-card {
  flex-shrink: 0;
  min-width: 64px;
  padding: 5px 7px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.32);
  background: rgba(15, 23, 42, 0.9);
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  cursor: pointer;
  font-family: 'ChakraPetch', sans-serif;
  transition: transform 0.12s ease, border-color 0.12s ease;
}
.vx-td-card:hover { transform: translateY(-2px); border-color: #38bdf8; }
.vx-td-card.active {
  border-color: #22c55e;
  background: rgba(34, 197, 94, 0.22);
  box-shadow: 0 0 12px rgba(34, 197, 94, 0.4);
}
.vx-td-card.trap { border-color: rgba(250, 204, 21, 0.45); }
.vx-td-card.locked { opacity: 0.55; }
.vx-td-card-ico { font-size: 18px; line-height: 1.1; }
.vx-td-card-name { font-size: 10.5px; font-weight: 700; white-space: nowrap; }
.vx-td-card-cost { font-family: 'SpaceMono', monospace; font-size: 10.5px; color: #4ade80; font-weight: 700; }

.vx-td-inspector {
  pointer-events: auto;
  position: absolute;
  right: 10px;
  bottom: 84px;
  width: min(320px, calc(100% - 20px));
  padding: 10px;
  border-radius: 14px;
  background: rgba(7, 13, 27, 0.94);
  border: 1px solid rgba(56, 189, 248, 0.48);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: #f8fafc;
}
.vx-td-inspector.hidden { display: none !important; }
.vx-td-insp-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.vx-td-insp-sub { font-size: 11px; color: #94a3b8; }
.vx-td-insp-stats {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  padding: 4px 8px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.85);
  color: #cbd5e1;
}
.vx-td-insp-actions {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.vx-td-upg-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}
.vx-td-upg-btn {
  padding: 6px 5px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-family: 'ChakraPetch', sans-serif;
}
.vx-td-upg-btn.ready {
  border-color: rgba(34, 197, 94, 0.65);
  background: rgba(20, 83, 45, 0.35);
}
.vx-td-upg-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.vx-td-upg-head { display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; color: #94a3b8; font-weight: 700; }
.vx-td-pips { display: flex; gap: 2px; }
.vx-td-pip { width: 5px; height: 5px; border-radius: 50%; background: rgba(148, 163, 184, 0.3); }
.vx-td-pip.on { background: #38bdf8; }
.vx-td-upg-name { font-size: 10.5px; font-weight: 700; color: #f8fafc; line-height: 1.15; }
.vx-td-upg-desc { font-size: 9.5px; color: #94a3b8; line-height: 1.2; flex: 1; }
.vx-td-upg-cost { font-family: 'SpaceMono', monospace; font-size: 10.5px; font-weight: 700; color: #4ade80; margin-top: 2px; }

.vx-td-modal-wrap {
  pointer-events: auto;
  position: absolute;
  inset: 0;
  z-index: 30;
  background: rgba(2, 6, 23, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}
.vx-td-modal-wrap.hidden { display: none !important; }
.vx-td-modal-card {
  width: min(560px, 100%);
  max-height: 85%;
  overflow-y: auto;
  padding: 14px;
  border-radius: 16px;
  background: rgba(11, 18, 36, 0.97);
  border: 1px solid rgba(56, 189, 248, 0.45);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: #f8fafc;
}

/* Touch-first ergonomics across all 3D stages */
.vx-game-mount, .vx-game-mount canvas {
  touch-action: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
.vx-td-dock {
  touch-action: pan-x;
}
.vx-btn, .vx-chip, .vx-td-card, .vx-td-upg-btn, .vx-select {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

/* Fallback Virtual Touch Gamepad (only rendered when host gamepad is absent or stubbed) */
.vx-fallback-gamepad {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 255;
  touch-action: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
.vx-vpad-dpad {
  position: absolute;
  left: max(12px, env(safe-area-inset-left, 0px));
  bottom: max(14px, env(safe-area-inset-bottom, 0px));
  width: 146px;
  height: 146px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  gap: 4px;
  pointer-events: auto;
  touch-action: none;
}
.vx-vpad-up { grid-column: 2; grid-row: 1; }
.vx-vpad-left { grid-column: 1; grid-row: 2; }
.vx-vpad-right { grid-column: 3; grid-row: 2; }
.vx-vpad-down { grid-column: 2; grid-row: 3; }
.vx-vpad-actions {
  position: absolute;
  right: max(12px, env(safe-area-inset-right, 0px));
  bottom: max(14px, env(safe-area-inset-bottom, 0px));
  display: grid;
  grid-template-columns: repeat(2, minmax(56px, auto));
  gap: 8px;
  pointer-events: auto;
  touch-action: none;
}
.vx-vpad-btn {
  min-width: 46px;
  min-height: 46px;
  border-radius: 13px;
  border: 1.5px solid rgba(56, 189, 248, 0.72);
  background: rgba(8, 14, 34, 0.78);
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.vx-vpad-act {
  min-width: 58px;
  min-height: 54px;
  padding: 6px 10px;
  font-size: 12px;
  border-radius: 999px;
}
.vx-vpad-a { border-color: rgba(56, 189, 248, 0.9); background: rgba(6, 182, 212, 0.38); }
.vx-vpad-b { border-color: rgba(244, 63, 94, 0.9); background: rgba(244, 63, 94, 0.34); }
.vx-vpad-x { border-color: rgba(250, 204, 21, 0.9); background: rgba(234, 179, 8, 0.32); }
.vx-vpad-y { border-color: rgba(168, 85, 247, 0.9); background: rgba(168, 85, 247, 0.34); }
.vx-vpad-btn.pressed {
  transform: scale(0.92);
  filter: brightness(1.32);
}

/* Mobile Responsive Polish for Bastion Vanguard TD 3D & Stage Bars */
@media (max-width: 720px) {
  .vx-td-overlay { padding: 4px; }
  .vx-td-topbar { padding: 5px 7px; gap: 4px; }
  .vx-td-pill { font-size: 11px; padding: 2px 6px; }
  .vx-td-preview { display: none; }
  .vx-td-sm-btn { min-height: 36px; padding: 5px 8px !important; font-size: 11px !important; }
  .vx-td-dock { padding: 5px 6px; gap: 5px; }
  .vx-td-card { min-width: 58px; min-height: 52px; padding: 4px 5px; }
  .vx-td-inspector {
    left: 6px;
    right: 6px;
    bottom: 72px;
    width: auto;
    max-height: 54vh;
    overflow-y: auto;
    padding: 8px;
  }
  .vx-td-upg-btn { min-height: 44px; }
  .vx-stage-title { font-size: 13px; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vx-cat-tag { display: none; }
  #vexora-racing-back-btn { top: 54px; left: 8px; padding: 5px 10px; font-size: 11px; }
  #vexora-racing-fx-btn { top: 54px; left: 122px; padding: 5px 10px; font-size: 11px; }
}
@media (max-height: 460px) {
  .vx-td-topbar { padding: 4px 6px; }
  .vx-td-preview { display: none; }
  .vx-td-card { min-width: 54px; padding: 3px 5px; }
  .vx-td-inspector { bottom: 64px; max-height: 62vh; overflow-y: auto; padding: 7px; }
  .vx-vpad-dpad { width: 124px; height: 124px; }
  .vx-vpad-btn { min-width: 38px; min-height: 38px; font-size: 12px; }
  .vx-vpad-act { min-width: 52px; min-height: 46px; }
}

/* Stage-Embedded Virtual Analog Thumbstick (Asteroids, Rally, Dungeon on touch devices) */
.vx-stick-overlay {
  display: none;
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 42;
  touch-action: none;
}
body.vx-touch-active .vx-stick-overlay:not(.hidden) {
  display: block;
}
@media (pointer: coarse) {
  .vx-stick-overlay:not(.hidden) {
    display: block;
  }
}
.vx-stick-zone {
  position: absolute;
  left: max(14px, env(safe-area-inset-left, 0px));
  bottom: max(14px, env(safe-area-inset-bottom, 0px));
  pointer-events: auto;
  touch-action: none;
}
.vx-stick-base {
  position: relative;
  width: 132px;
  height: 132px;
  border-radius: 50%;
  border: 2px solid rgba(56, 189, 248, 0.72);
  background: radial-gradient(circle at center, rgba(15, 23, 42, 0.54) 0%, rgba(8, 14, 34, 0.84) 100%);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.48), inset 0 0 18px rgba(56, 189, 248, 0.16);
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.vx-stick-base.active {
  border-color: rgba(56, 189, 248, 0.96);
  box-shadow: 0 0 22px rgba(56, 189, 248, 0.48), inset 0 0 22px rgba(56, 189, 248, 0.24);
}
.vx-stick-hint {
  position: absolute;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 9.5px;
  letter-spacing: 0.05em;
  color: rgba(226, 232, 240, 0.7);
  pointer-events: none;
}
.vx-stick-hint.up { top: 7px; left: 50%; transform: translateX(-50%); }
.vx-stick-hint.down { bottom: 7px; left: 50%; transform: translateX(-50%); }
.vx-stick-hint.left { left: 9px; top: 50%; transform: translateY(-50%); }
.vx-stick-hint.right { right: 9px; top: 50%; transform: translateY(-50%); }
.vx-stick-knob {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 2px solid rgba(186, 230, 253, 0.95);
  background: radial-gradient(circle at 35% 30%, #38bdf8 0%, #0284c7 55%, #0f172a 100%);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 0 12px rgba(56, 189, 248, 0.5);
  pointer-events: none;
  will-change: transform;
}
.vx-stick-actions {
  position: absolute;
  right: max(14px, env(safe-area-inset-right, 0px));
  bottom: max(16px, env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  pointer-events: auto;
  touch-action: none;
}
.vx-stick-btn {
  min-width: 78px;
  min-height: 54px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 2px solid rgba(56, 189, 248, 0.85);
  background: rgba(8, 14, 34, 0.82);
  color: #f8fafc;
  font-family: 'ChakraPetch', sans-serif;
  font-weight: 700;
  font-size: 13px;
  letter-spacing: 0.04em;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  transition: transform 0.08s ease, filter 0.08s ease;
}
.vx-stick-btn.tone-cyan { border-color: rgba(56, 189, 248, 0.92); background: rgba(14, 116, 144, 0.82); }
.vx-stick-btn.tone-rose { border-color: rgba(244, 63, 94, 0.92); background: rgba(159, 18, 57, 0.82); }
.vx-stick-btn.tone-amber { border-color: rgba(250, 204, 21, 0.92); background: rgba(133, 77, 14, 0.84); color: #fef08a; }
.vx-stick-btn.tone-violet { border-color: rgba(168, 85, 247, 0.92); background: rgba(88, 28, 135, 0.82); }
.vx-stick-btn.pressed {
  transform: scale(0.92);
  filter: brightness(1.3);
}
@media (max-height: 440px) {
  .vx-stick-base { width: 112px; height: 112px; }
  .vx-stick-knob { width: 44px; height: 44px; }
  .vx-stick-btn { min-width: 66px; min-height: 44px; font-size: 11.5px; padding: 6px 10px; }
}
`;

export function injectVexoraStyles(): void {
  const existing = document.getElementById('vexora-portal-styles');
  if (existing) {
    existing.textContent = VEXORA_CSS;
    return;
  }
  const style = document.createElement('style');
  style.id = 'vexora-portal-styles';
  style.textContent = VEXORA_CSS;
  document.head.appendChild(style);
}
