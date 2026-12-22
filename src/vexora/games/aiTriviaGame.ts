import { setMobileGamepad } from '../engine3d';
import { vexoraSfx } from '../sfx';
import { ActiveMiniGame, DifficultyLevel, MiniGameCallbacks } from '../types';
import {
  callVexoraAiRaw,
  getEffectiveModelId,
  getProviderMeta,
  getVexoraAiKeyConfig,
} from '../vexoraAi';

interface TriviaQuestion {
  question: string;
  choices: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  categoryTag: string;
}

const TOPICS = [
  { id: 'Science & Space', icon: '🪐', label: 'Science & Space' },
  { id: 'History & Oddities', icon: '🏛️', label: 'History & Oddities' },
  { id: 'Video Games & Tech', icon: '🎮', label: 'Gaming & Tech' },
  { id: 'Cinema & Pop Culture', icon: '🎬', label: 'Cinema & Culture' },
  { id: 'World Geography', icon: '🗺️', label: 'World Geography' },
  { id: 'Wildcard Mix', icon: '🎲', label: 'Wildcard Mix' },
];

const DIFF_CONFIG: Record<
  DifficultyLevel,
  { label: string; timeSec: number; ptsBase: number; promptDesc: string }
> = {
  rookie: {
    label: 'Easy',
    timeSec: 22,
    ptsBase: 60,
    promptDesc: 'accessible, fun, well-known general knowledge with clever framing',
  },
  pro: {
    label: 'Normal',
    timeSec: 16,
    ptsBase: 100,
    promptDesc: 'challenging, surprising trivia that makes smart players pause and think',
  },
  apex: {
    label: 'Hard',
    timeSec: 12,
    ptsBase: 150,
    promptDesc: 'genuinely difficult, deep-cut trivia with plausible distractors',
  },
  legend: {
    label: 'Extreme',
    timeSec: 9,
    ptsBase: 220,
    promptDesc: 'brutal pub-quiz champion level trivia with razor-sharp distractors',
  },
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseTriviaJson(raw: string): TriviaQuestion | null {
  const cleaned = raw
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as Partial<TriviaQuestion>;
    if (
      typeof obj.question !== 'string' ||
      !Array.isArray(obj.choices) ||
      obj.choices.length !== 4 ||
      !obj.choices.every((c) => typeof c === 'string' && c.trim().length > 0) ||
      typeof obj.correctIndex !== 'number' ||
      obj.correctIndex < 0 ||
      obj.correctIndex > 3
    ) {
      return null;
    }
    return {
      question: obj.question.trim(),
      choices: [
        obj.choices[0].trim(),
        obj.choices[1].trim(),
        obj.choices[2].trim(),
        obj.choices[3].trim(),
      ],
      correctIndex: Math.floor(obj.correctIndex),
      explanation:
        typeof obj.explanation === 'string' && obj.explanation.trim().length > 0
          ? obj.explanation.trim()
          : 'Verified by your Vexora AI host.',
      categoryTag:
        typeof obj.categoryTag === 'string' && obj.categoryTag.trim().length > 0
          ? obj.categoryTag.trim().slice(0, 24)
          : 'AI Trivia',
    };
  } catch {
    return null;
  }
}

export function createAiTriviaShowdown(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  setMobileGamepad(null);

  const TOTAL_ROUNDS = 10;
  let diff: DifficultyLevel = callbacks.difficulty;
  let phase: 'locked' | 'lobby' | 'loading' | 'question' | 'reveal' | 'summary' | 'error' = 'lobby';
  let selectedTopic = TOPICS[0].id;
  let customTopic = '';
  let roundIndex = 0;
  let score = 0;
  let streak = 0;
  let bestStreak = 0;
  let correctCount = 0;
  let currentQ: TriviaQuestion | null = null;
  let selectedChoice: number | null = null;
  let timeLeft = 16;
  let errorMsg = '';
  let destroyed = false;
  let paused = false;
  let askedQuestions: string[] = [];
  let roundResults: Array<'correct' | 'wrong' | 'pending'> = Array(TOTAL_ROUNDS).fill('pending');

  let abortCtrl: AbortController | null = null;
  let tickTimer: number | null = null;

  const root = document.createElement('div');
  root.className = 'vx-trivia-root';
  root.innerHTML = '';
  container.innerHTML = '';
  container.appendChild(root);

  const styleEl = document.createElement('style');
  styleEl.textContent = `
    .vx-trivia-root {
      width: 100%;
      height: 100%;
      overflow-y: auto;
      background:
        radial-gradient(circle at 18% 12%, rgba(251, 191, 36, 0.14), transparent 42%),
        radial-gradient(circle at 84% 85%, rgba(236, 72, 153, 0.14), transparent 44%),
        #f8f6f1;
      color: #111827;
      font-family: 'Chakra Petch', system-ui, -apple-system, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      box-sizing: border-box;
    }
    .vx-trivia-card {
      width: 100%;
      max-width: 720px;
      background: #ffffff;
      border: 2.5px solid #111827;
      border-radius: 22px;
      box-shadow: 0 10px 0 #111827, 0 22px 44px rgba(15, 23, 42, 0.14);
      padding: 26px 28px;
      display: flex;
      flex-direction: column;
      gap: 18px;
      box-sizing: border-box;
    }
    .vx-trivia-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .vx-trivia-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 2px solid #111827;
      background: #fef3c7;
      font-weight: 700;
      font-size: 12.5px;
      color: #111827;
    }
    .vx-trivia-pill.dark {
      background: #111827;
      color: #f8fafc;
    }
    .vx-trivia-pill.green {
      background: #dcfce7;
      border-color: #15803d;
      color: #14532d;
    }
    .vx-trivia-pill.lock {
      background: #fee2e2;
      border-color: #b91c1c;
      color: #7f1d1d;
    }
    .vx-trivia-title {
      margin: 0;
      font-size: clamp(24px, 3.6vw, 34px);
      line-height: 1.1;
      letter-spacing: -0.02em;
      color: #0f172a;
    }
    .vx-trivia-sub {
      margin: 0;
      font-size: 14.5px;
      line-height: 1.5;
      color: #475569;
    }
    .vx-trivia-topics {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 10px;
    }
    .vx-trivia-topic {
      border: 2px solid #111827;
      border-radius: 14px;
      background: #ffffff;
      padding: 11px 13px;
      text-align: left;
      font: inherit;
      font-weight: 700;
      font-size: 13.5px;
      color: #111827;
      cursor: pointer;
      box-shadow: 0 3px 0 #111827;
      transition: transform 0.1s ease, background 0.12s ease;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vx-trivia-topic:hover:not(:disabled) {
      transform: translateY(-2px);
      background: #fef9c3;
    }
    .vx-trivia-topic.active {
      background: #fde047;
      transform: translateY(-1px);
    }
    .vx-trivia-topic:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .vx-trivia-input-row {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .vx-trivia-input {
      flex: 1 1 220px;
      border: 2px solid #111827;
      border-radius: 12px;
      padding: 10px 14px;
      font: inherit;
      font-size: 14px;
      color: #111827;
      background: #f8fafc;
      outline: none;
    }
    .vx-trivia-input:focus {
      background: #ffffff;
      box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.35);
    }
    .vx-trivia-cta {
      border: 2.5px solid #111827;
      border-radius: 14px;
      padding: 12px 22px;
      font: inherit;
      font-weight: 800;
      font-size: 15px;
      color: #111827;
      background: #facc15;
      box-shadow: 0 4px 0 #111827;
      cursor: pointer;
      transition: transform 0.1s ease, box-shadow 0.1s ease;
    }
    .vx-trivia-cta:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 6px 0 #111827;
    }
    .vx-trivia-cta:active:not(:disabled) {
      transform: translateY(2px);
      box-shadow: 0 2px 0 #111827;
    }
    .vx-trivia-cta:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .vx-trivia-cta.secondary {
      background: #e2e8f0;
    }
    .vx-trivia-dots {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
    }
    .vx-trivia-dot {
      width: 22px;
      height: 10px;
      border-radius: 999px;
      border: 2px solid #111827;
      background: #e2e8f0;
    }
    .vx-trivia-dot.correct { background: #22c55e; }
    .vx-trivia-dot.wrong { background: #ef4444; }
    .vx-trivia-dot.current { background: #facc15; }
    .vx-trivia-timer-track {
      width: 100%;
      height: 10px;
      border-radius: 999px;
      border: 2px solid #111827;
      background: #e2e8f0;
      overflow: hidden;
    }
    .vx-trivia-timer-fill {
      height: 100%;
      background: linear-gradient(90deg, #22c55e, #facc15, #ef4444);
      transition: width 0.12s linear;
    }
    .vx-trivia-q {
      font-size: clamp(19px, 2.6vw, 25px);
      font-weight: 800;
      line-height: 1.3;
      color: #0f172a;
      margin: 4px 0;
    }
    .vx-trivia-choices {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 11px;
    }
    .vx-trivia-choice {
      border: 2.5px solid #111827;
      border-radius: 15px;
      background: #ffffff;
      padding: 13px 15px;
      text-align: left;
      font: inherit;
      font-weight: 700;
      font-size: 14.5px;
      color: #111827;
      cursor: pointer;
      box-shadow: 0 4px 0 #111827;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: transform 0.1s ease, background 0.12s ease;
    }
    .vx-trivia-choice:hover:not(:disabled) {
      transform: translateY(-2px);
      background: #fef3c7;
    }
    .vx-trivia-choice.correct {
      background: #bbf7d0;
      border-color: #15803d;
      box-shadow: 0 4px 0 #15803d;
    }
    .vx-trivia-choice.wrong {
      background: #fecaca;
      border-color: #b91c1c;
      box-shadow: 0 4px 0 #b91c1c;
    }
    .vx-trivia-choice-key {
      width: 26px;
      height: 26px;
      flex: 0 0 26px;
      border-radius: 8px;
      border: 2px solid #111827;
      background: #f1f5f9;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 800;
    }
    .vx-trivia-explain {
      border: 2px solid #111827;
      border-radius: 14px;
      background: #f8fafc;
      padding: 13px 16px;
      font-size: 14px;
      line-height: 1.45;
      color: #1e293b;
    }
    .vx-trivia-lock-box {
      border: 2px dashed #b91c1c;
      border-radius: 16px;
      background: #fef2f2;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
  `;
  root.appendChild(styleEl);

  const cardEl = document.createElement('div');
  cardEl.className = 'vx-trivia-card';
  root.appendChild(cardEl);

  const stopTimer = () => {
    if (tickTimer !== null) {
      window.clearInterval(tickTimer);
      tickTimer = null;
    }
  };

  const abortFetch = () => {
    if (abortCtrl) {
      abortCtrl.abort();
      abortCtrl = null;
    }
  };

  const hasApiKey = (): boolean => getVexoraAiKeyConfig().apiKey.length > 0;

  const updateStatus = (text: string) => {
    callbacks.onStatus?.(text);
  };

  const renderDotsHtml = () =>
    roundResults
      .map((r, i) => {
        const cls =
          r !== 'pending'
            ? r
            : i === roundIndex && (phase === 'question' || phase === 'loading' || phase === 'reveal')
              ? 'current'
              : '';
        return `<span class="vx-trivia-dot ${cls}" title="Round ${i + 1}"></span>`;
      })
      .join('');

  const finishGame = () => {
    stopTimer();
    phase = 'summary';
    const won = correctCount >= 6;
    if (won) vexoraSfx.win();
    else vexoraSfx.lose();
    callbacks.onScore(score);
    const summary = callbacks.onGameOver(
      score,
      won,
      `Scored ${correctCount}/${TOTAL_ROUNDS} (${DIFF_CONFIG[diff].label}) on ${customTopic || selectedTopic}!`
    );
    updateStatus(`Finished ${correctCount}/${TOTAL_ROUNDS} · +${summary.coinsEarned} Coins`);
    render();
  };

  const submitAnswer = (choiceIdx: number | null) => {
    if (phase !== 'question' || !currentQ) return;
    stopTimer();
    selectedChoice = choiceIdx;
    const isCorrect = choiceIdx === currentQ.correctIndex;
    roundResults[roundIndex] = isCorrect ? 'correct' : 'wrong';

    if (isCorrect) {
      correctCount += 1;
      streak += 1;
      if (streak > bestStreak) bestStreak = streak;
      const cfg = DIFF_CONFIG[diff];
      const speedBonus = Math.round((timeLeft / cfg.timeSec) * 45);
      const streakMult = 1 + Math.min(streak - 1, 5) * 0.25;
      const gained = Math.round((cfg.ptsBase + speedBonus) * streakMult);
      score += gained;
      callbacks.onScore(score);
      vexoraSfx.coin();
      updateStatus(`Correct! +${gained} pts · ${streak}x Streak`);
    } else {
      streak = 0;
      vexoraSfx.hit();
      updateStatus(choiceIdx === null ? 'Time up! Streak reset.' : 'Not quite! Streak reset.');
    }

    phase = 'reveal';
    render();
  };

  const fetchNextQuestion = async () => {
    if (destroyed) return;
    if (!hasApiKey()) {
      phase = 'locked';
      render();
      return;
    }

    stopTimer();
    abortFetch();
    abortCtrl = new AbortController();
    phase = 'loading';
    currentQ = null;
    selectedChoice = null;
    render();

    const cfg = DIFF_CONFIG[diff];
    const activeTopic = (customTopic.trim() || selectedTopic).slice(0, 60);
    const avoidClause =
      askedQuestions.length > 0
        ? `Do NOT repeat any of these previous questions: ${askedQuestions.slice(-8).join(' | ')}`
        : '';

    const sysPrompt =
      'You are a sharp, witty editorial trivia writer (like neal.fun). Return ONLY valid JSON with no markdown or extra prose.';
    const userPrompt = `Write 1 original multiple-choice trivia question about "${activeTopic}".
Difficulty: ${cfg.label} (${cfg.promptDesc}).
${avoidClause}
Return strict JSON with exact keys:
{
  "question": "crisp single-sentence question under 140 chars",
  "choices": ["Option A", "Option B", "Option C", "Option D"],
  "correctIndex": 0,
  "explanation": "1 punchy, surprising sentence explaining the answer (under 160 chars)",
  "categoryTag": "short 1-2 word subtopic tag"
}
Ensure exactly 4 distinct choices, 1 unambiguously correct answer, and randomize correctIndex between 0 and 3.`;

    try {
      const raw = await callVexoraAiRaw(userPrompt, sysPrompt, 420, abortCtrl.signal);
      if (destroyed) return;
      const parsed = parseTriviaJson(raw);
      if (!parsed) {
        throw new Error('AI returned an unexpected format. Tap Retry for a fresh question.');
      }
      currentQ = parsed;
      askedQuestions.push(parsed.question);
      timeLeft = cfg.timeSec;
      phase = 'question';
      updateStatus(`Round ${roundIndex + 1}/${TOTAL_ROUNDS} · ${cfg.label} · ${activeTopic}`);
      render();

      tickTimer = window.setInterval(() => {
        if (destroyed || paused || phase !== 'question') return;
        timeLeft = Math.max(0, timeLeft - 0.1);
        const fill = cardEl.querySelector<HTMLElement>('[data-timer-fill]');
        const num = cardEl.querySelector<HTMLElement>('[data-timer-num]');
        if (fill) fill.style.width = `${Math.max(0, (timeLeft / cfg.timeSec) * 100)}%`;
        if (num) num.textContent = `${Math.ceil(timeLeft)}s`;
        if (timeLeft <= 0) {
          submitAnswer(null);
        }
      }, 100);
    } catch (err) {
      if (destroyed) return;
      errorMsg = err instanceof Error ? err.message : 'Unable to reach AI provider.';
      phase = 'error';
      updateStatus('AI Trivia error — check API key or retry');
      render();
    }
  };

  const startRoundSet = () => {
    if (!hasApiKey()) {
      phase = 'locked';
      render();
      return;
    }
    vexoraSfx.launch();
    roundIndex = 0;
    score = 0;
    streak = 0;
    bestStreak = 0;
    correctCount = 0;
    askedQuestions = [];
    roundResults = Array(TOTAL_ROUNDS).fill('pending');
    callbacks.onScore(0);
    void fetchNextQuestion();
  };

  const resetToLobby = () => {
    stopTimer();
    abortFetch();
    score = 0;
    streak = 0;
    bestStreak = 0;
    correctCount = 0;
    roundIndex = 0;
    currentQ = null;
    selectedChoice = null;
    roundResults = Array(TOTAL_ROUNDS).fill('pending');
    callbacks.onScore(0);
    phase = hasApiKey() ? 'lobby' : 'locked';
    updateStatus(
      phase === 'locked'
        ? 'Locked — Add your Vexora AI API key to play AI Trivia Studio'
        : `Ready · ${DIFF_CONFIG[diff].label} · Pick a topic to begin!`
    );
    render();
  };

  const render = () => {
    if (destroyed) return;
    const keyCfg = getVexoraAiKeyConfig();
    const unlocked = keyCfg.apiKey.length > 0;
    const provMeta = getProviderMeta(keyCfg.provider);
    const diffCfg = DIFF_CONFIG[diff];

    if (!unlocked && phase !== 'locked') {
      phase = 'locked';
    }

    if (phase === 'locked') {
      cardEl.innerHTML = `
        <div class="vx-trivia-top">
          <span class="vx-trivia-pill lock">🔒 API KEY REQUIRED</span>
          <span class="vx-trivia-pill">Difficulty: ${diffCfg.label}</span>
        </div>
        <h2 class="vx-trivia-title">🧠 AI Trivia Studio</h2>
        <p class="vx-trivia-sub">
          Crisp, endlessly original trivia crafted live by <strong>your own AI model</strong> — zero pre-written banks, any topic you can imagine.
        </p>
        <div class="vx-trivia-lock-box">
          <strong style="color:#991b1b;font-size:15px">🔑 Connect Your Vexora AI API Key to Unlock</strong>
          <div style="font-size:13.5px;color:#7f1d1d;line-height:1.45">
            AI Trivia Studio is powered exclusively by your configured Vexora AI key (Google Gemini, OpenAI, Anthropic, Groq, or OpenRouter). Add your key in Vexora AI settings and this game unlocks immediately.
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">
            <button type="button" class="vx-trivia-cta" data-open-key>🔑 Open Vexora AI Key Settings</button>
            <button type="button" class="vx-trivia-cta secondary" data-check-key>↻ I Added My Key</button>
          </div>
        </div>
        <div class="vx-trivia-topics">
          ${TOPICS.map(
            (t) => `<button type="button" class="vx-trivia-topic" disabled>${t.icon} ${t.label}</button>`
          ).join('')}
        </div>
      `;
      cardEl.querySelector('[data-open-key]')?.addEventListener('click', () => {
        vexoraSfx.click();
        callbacks.onOpenAiKeySettings?.();
      });
      cardEl.querySelector('[data-check-key]')?.addEventListener('click', () => {
        vexoraSfx.click();
        if (hasApiKey()) {
          phase = 'lobby';
          updateStatus(`Unlocked with ${getProviderMeta(getVexoraAiKeyConfig().provider).label}!`);
        }
        render();
      });
      return;
    }

    if (phase === 'lobby') {
      cardEl.innerHTML = `
        <div class="vx-trivia-top">
          <span class="vx-trivia-pill green">🟢 ${escapeHtml(provMeta.label)} · ${escapeHtml(getEffectiveModelId(keyCfg))}</span>
          <span class="vx-trivia-pill">⚡ ${diffCfg.label} (${diffCfg.timeSec}s/Q)</span>
        </div>
        <h2 class="vx-trivia-title">🧠 AI Trivia Studio</h2>
        <p class="vx-trivia-sub">
          10 fresh AI-authored questions. Answer fast, protect your streak, and conquer <strong>${diffCfg.label}</strong> mode!
        </p>
        <div class="vx-trivia-topics">
          ${TOPICS.map(
            (t) => `
            <button type="button" class="vx-trivia-topic ${selectedTopic === t.id && !customTopic.trim() ? 'active' : ''}" data-topic="${escapeHtml(t.id)}">
              <span>${t.icon}</span><span>${escapeHtml(t.label)}</span>
            </button>`
          ).join('')}
        </div>
        <div class="vx-trivia-input-row">
          <input class="vx-trivia-input" type="text" maxlength="60" placeholder="Or type ANY custom topic (e.g. '90s Skateboarding', 'Deep Sea Creatures')..." value="${escapeHtml(customTopic)}" data-custom-topic>
          <button type="button" class="vx-trivia-cta" data-start-trivia>▶ START 10-ROUND SHOWDOWN</button>
        </div>
      `;

      cardEl.querySelectorAll<HTMLButtonElement>('[data-topic]').forEach((btn) => {
        btn.addEventListener('click', () => {
          vexoraSfx.click();
          selectedTopic = btn.dataset.topic || TOPICS[0].id;
          customTopic = '';
          render();
        });
      });

      const inputEl = cardEl.querySelector<HTMLInputElement>('[data-custom-topic]');
      inputEl?.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          customTopic = inputEl.value;
          startRoundSet();
        }
      });
      inputEl?.addEventListener('keyup', (e) => e.stopPropagation());
      inputEl?.addEventListener('input', () => {
        customTopic = inputEl.value;
      });

      cardEl.querySelector('[data-start-trivia]')?.addEventListener('click', () => {
        startRoundSet();
      });
      return;
    }

    if (phase === 'loading') {
      const topicLabel = customTopic.trim() || selectedTopic;
      cardEl.innerHTML = `
        <div class="vx-trivia-top">
          <span class="vx-trivia-pill dark">ROUND ${roundIndex + 1} / ${TOTAL_ROUNDS}</span>
          <span class="vx-trivia-pill">🔥 Streak: ${streak}</span>
        </div>
        <div class="vx-trivia-dots">${renderDotsHtml()}</div>
        <div style="padding:36px 12px;text-align:center">
          <div style="font-size:36px;margin-bottom:10px">✨</div>
          <h3 style="margin:0 0 6px;font-size:20px">Crafting Question ${roundIndex + 1}...</h3>
          <p class="vx-trivia-sub">Asking ${escapeHtml(provMeta.label)} for a <strong>${diffCfg.label}</strong> question on <strong>${escapeHtml(topicLabel)}</strong>.</p>
        </div>
      `;
      return;
    }

    if (phase === 'error') {
      cardEl.innerHTML = `
        <div class="vx-trivia-top">
          <span class="vx-trivia-pill lock">⚠️ AI REQUEST ISSUE</span>
          <span class="vx-trivia-pill">Score: ${score}</span>
        </div>
        <div class="vx-trivia-lock-box">
          <strong style="color:#991b1b">Could not fetch the next trivia question</strong>
          <div style="font-size:13.5px;color:#7f1d1d">${escapeHtml(errorMsg)}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">
            <button type="button" class="vx-trivia-cta" data-retry>↻ Retry Question</button>
            <button type="button" class="vx-trivia-cta secondary" data-open-key>🔑 API Key Settings</button>
            <button type="button" class="vx-trivia-cta secondary" data-lobby>← Topics</button>
          </div>
        </div>
      `;
      cardEl.querySelector('[data-retry]')?.addEventListener('click', () => {
        vexoraSfx.click();
        void fetchNextQuestion();
      });
      cardEl.querySelector('[data-open-key]')?.addEventListener('click', () => {
        vexoraSfx.click();
        callbacks.onOpenAiKeySettings?.();
      });
      cardEl.querySelector('[data-lobby]')?.addEventListener('click', () => {
        vexoraSfx.click();
        resetToLobby();
      });
      return;
    }

    if ((phase === 'question' || phase === 'reveal') && currentQ) {
      const isReveal = phase === 'reveal';
      const pct = Math.max(0, Math.min(100, (timeLeft / diffCfg.timeSec) * 100));
      const letters = ['1', '2', '3', '4'];

      cardEl.innerHTML = `
        <div class="vx-trivia-top">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <span class="vx-trivia-pill dark">Q${roundIndex + 1}/${TOTAL_ROUNDS}</span>
            <span class="vx-trivia-pill">${escapeHtml(currentQ.categoryTag)}</span>
            <span class="vx-trivia-pill">🔥 ${streak}x</span>
          </div>
          <span class="vx-trivia-pill ${timeLeft <= 4 ? 'lock' : ''}" data-timer-num>${Math.ceil(timeLeft)}s</span>
        </div>
        <div class="vx-trivia-dots">${renderDotsHtml()}</div>
        <div class="vx-trivia-timer-track">
          <div class="vx-trivia-timer-fill" data-timer-fill style="width:${pct}%"></div>
        </div>
        <div class="vx-trivia-q">${escapeHtml(currentQ.question)}</div>
        <div class="vx-trivia-choices">
          ${currentQ.choices
            .map((c, idx) => {
              let cls = '';
              if (isReveal) {
                if (idx === currentQ!.correctIndex) cls = 'correct';
                else if (idx === selectedChoice) cls = 'wrong';
              }
              return `
                <button type="button" class="vx-trivia-choice ${cls}" data-choice="${idx}" ${isReveal ? 'disabled' : ''}>
                  <span class="vx-trivia-choice-key">${letters[idx]}</span>
                  <span>${escapeHtml(c)}</span>
                </button>`;
            })
            .join('')}
        </div>
        ${
          isReveal
            ? `
          <div class="vx-trivia-explain">
            <strong>${selectedChoice === currentQ.correctIndex ? '✅ Spot on!' : selectedChoice === null ? '⏱ Time up!' : '❌ Not quite!'}</strong>
            ${escapeHtml(currentQ.explanation)}
          </div>
          <div style="display:flex;justify-content:flex-end">
            <button type="button" class="vx-trivia-cta" data-next-q>
              ${roundIndex + 1 >= TOTAL_ROUNDS ? '🏆 VIEW FINAL SCORE' : 'NEXT QUESTION →'}
            </button>
          </div>`
            : ''
        }
      `;

      if (!isReveal) {
        cardEl.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.choice);
            if (Number.isFinite(idx)) submitAnswer(idx);
          });
        });
      } else {
        cardEl.querySelector('[data-next-q]')?.addEventListener('click', () => {
          vexoraSfx.click();
          if (roundIndex + 1 >= TOTAL_ROUNDS) {
            finishGame();
          } else {
            roundIndex += 1;
            void fetchNextQuestion();
          }
        });
      }
      return;
    }

    if (phase === 'summary') {
      const acc = Math.round((correctCount / TOTAL_ROUNDS) * 100);
      const rank =
        correctCount >= 9
          ? '🏆 Grand Polymath'
          : correctCount >= 7
            ? '⚡ Trivia Sharp'
            : correctCount >= 5
              ? '🎯 Solid Contender'
              : '📚 Warm-Up Round';
      cardEl.innerHTML = `
        <div class="vx-trivia-top">
          <span class="vx-trivia-pill dark">SHOWDOWN COMPLETE</span>
          <span class="vx-trivia-pill green">${rank}</span>
        </div>
        <div class="vx-trivia-dots">${renderDotsHtml()}</div>
        <h2 class="vx-trivia-title">${correctCount} / ${TOTAL_ROUNDS} Correct (${acc}%)</h2>
        <p class="vx-trivia-sub">
          Final Score: <strong>${score}</strong> · Best Streak: <strong>${bestStreak}x</strong> · Difficulty: <strong>${diffCfg.label}</strong>
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button type="button" class="vx-trivia-cta" data-play-again>▶ PLAY NEW 10 QUESTIONS</button>
          <button type="button" class="vx-trivia-cta secondary" data-lobby>🗂 Change Topic</button>
          <button type="button" class="vx-trivia-cta secondary" data-hub>← Back to Vexora</button>
        </div>
      `;
      cardEl.querySelector('[data-play-again]')?.addEventListener('click', () => startRoundSet());
      cardEl.querySelector('[data-lobby]')?.addEventListener('click', () => {
        vexoraSfx.click();
        resetToLobby();
      });
      cardEl.querySelector('[data-hub]')?.addEventListener('click', () => {
        callbacks.onBackToHub?.();
      });
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (destroyed || paused) return;
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (phase === 'question') {
      if (e.key === '1') submitAnswer(0);
      else if (e.key === '2') submitAnswer(1);
      else if (e.key === '3') submitAnswer(2);
      else if (e.key === '4') submitAnswer(3);
    } else if (phase === 'reveal' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (roundIndex + 1 >= TOTAL_ROUNDS) finishGame();
      else {
        roundIndex += 1;
        void fetchNextQuestion();
      }
    }
  };

  const onKeyUpdated = () => {
    if (destroyed) return;
    if (hasApiKey() && phase === 'locked') {
      phase = 'lobby';
      updateStatus('API Key detected — AI Trivia Studio unlocked!');
      render();
    } else if (!hasApiKey() && phase !== 'locked') {
      stopTimer();
      abortFetch();
      phase = 'locked';
      updateStatus('API Key removed — AI Trivia Studio locked.');
      render();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('vexora-ai-key-updated', onKeyUpdated);

  resetToLobby();

  return {
    restart: resetToLobby,
    getScore: () => score,
    setDifficulty: (d) => {
      diff = d;
      if (phase === 'lobby' || phase === 'locked') render();
    },
    setPaused: (p) => {
      paused = p;
    },
    destroy: () => {
      destroyed = true;
      stopTimer();
      abortFetch();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('vexora-ai-key-updated', onKeyUpdated);
      root.remove();
    },
  };
}
