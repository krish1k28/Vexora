import * as THREE from 'three';
import {
  createPlayerPbrMaterial,
  createUltraThreeStage,
  difficultyScalar,
  getPbrTexture,
  makeLabelTexture,
  setMobileGamepad,
} from '../engine3d';
import { buildFlagBeaconModel } from '../models3d';
import { vexoraSfx } from '../sfx';
import {
  ActiveMiniGame,
  DifficultyLevel,
  MiniGameCallbacks,
  PlayerSkinId,
  QualityPreset,
} from '../types';

// Helper for small diegetic 3D tabletop toolbar (Mode, Undo, Hint, Rotate View)
function makeToolbar(container: HTMLElement): HTMLDivElement {
  const bar = document.createElement('div');
  bar.className = 'vx-3d-toolbar';
  container.appendChild(bar);
  return bar;
}

// ============================================================================
// #15 CHESS 3D — Ultra-Realistic Marble & Obsidian 3D Chess + Smart AI & 2P
// ============================================================================
export function createChessGame(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'tabletop',
    fov: 46,
    quality: callbacks.quality,
    fogDensity: 0.008,
    shadowArea: 14,
  });
  const { renderer, scene, camera, particles } = stage;

  const toolbar = makeToolbar(container);

  // Walnut frame & 8x8 Marble Board (Fast MeshStandardMaterial)
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.52, 9.2),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('wood_walnut', 2, 2), roughness: 0.3, metalness: 0.15 })
  );
  frame.position.y = -0.3;
  frame.receiveShadow = true;
  scene.add(frame);

  const lightMarble = new THREE.MeshStandardMaterial({ map: getPbrTexture('marble_light'), roughness: 0.22, metalness: 0.1 });
  const darkMarble = new THREE.MeshStandardMaterial({ map: getPbrTexture('marble_dark'), roughness: 0.22, metalness: 0.22 });
  const sqGeo = new THREE.BoxGeometry(1, 0.12, 1);

  const squareMeshes: THREE.Mesh[][] = [];
  const highlightMeshes: THREE.Mesh[][] = [];
  const hlGeo = new THREE.PlaneGeometry(0.86, 0.86);

  const sqPos = (r: number, c: number) => new THREE.Vector3(c - 3.5, 0, r - 3.5);

  for (let r = 0; r < 8; r++) {
    squareMeshes[r] = [];
    highlightMeshes[r] = [];
    for (let c = 0; c < 8; c++) {
      const m = new THREE.Mesh(sqGeo, (r + c) % 2 === 0 ? lightMarble : darkMarble);
      m.position.set(c - 3.5, -0.02, r - 3.5);
      m.receiveShadow = true;
      m.userData = { r, c, sharedGeo: true };
      scene.add(m);
      squareMeshes[r][c] = m;

      const hl = new THREE.Mesh(
        hlGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
      );
      hl.rotation.x = -Math.PI / 2;
      hl.position.set(c - 3.5, 0.06, r - 3.5);
      hl.visible = false;
      hl.userData.sharedGeo = true;
      scene.add(hl);
      highlightMeshes[r][c] = hl;
    }
  }

  // Shared 3D Sculpted Chess Piece geometries (zero allocation / zero leak on moves!)
  const pieceGeos = {
    base: new THREE.CylinderGeometry(0.32, 0.38, 0.18, 12),
    collar: new THREE.TorusGeometry(0.2, 0.05, 6, 12),
    stemP: new THREE.CylinderGeometry(0.14, 0.25, 0.44, 10),
    stemR: new THREE.CylinderGeometry(0.18, 0.27, 0.62, 10),
    stemN: new THREE.CylinderGeometry(0.16, 0.26, 0.46, 10),
    stemB: new THREE.CylinderGeometry(0.15, 0.25, 0.7, 10),
    stemQ: new THREE.CylinderGeometry(0.16, 0.26, 0.84, 10),
    stemK: new THREE.CylinderGeometry(0.17, 0.27, 0.94, 10),
    pawnHead: new THREE.SphereGeometry(0.21, 10, 8),
    rookCrown: new THREE.CylinderGeometry(0.27, 0.22, 0.22, 10),
    rookMerlon: new THREE.BoxGeometry(0.12, 0.14, 0.12),
    knightNeck: new THREE.BoxGeometry(0.22, 0.34, 0.24),
    knightSnout: new THREE.BoxGeometry(0.18, 0.18, 0.34),
    knightEar: new THREE.ConeGeometry(0.055, 0.14, 5),
    bishopMitre: new THREE.ConeGeometry(0.22, 0.38, 10),
    bishopFinial: new THREE.SphereGeometry(0.08, 8, 6),
    queenRing: new THREE.TorusGeometry(0.21, 0.06, 6, 12),
    queenOrb: new THREE.SphereGeometry(0.13, 8, 8),
    kingV: new THREE.BoxGeometry(0.08, 0.34, 0.08),
    kingH: new THREE.BoxGeometry(0.26, 0.08, 0.08),
  };

  let whitePieceMat = createPlayerPbrMaterial(skin, 0xf8fafc, 0x334155);
  const blackPieceMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x0f172a,
    emissiveIntensity: 0.25,
    metalness: 0.85,
    roughness: 0.18,
  });

  function createChessPieceMesh(code: string): THREE.Group {
    const isWhite = code[0] === 'w';
    const type = code[1];
    const mat = isWhite ? whitePieceMat : blackPieceMat;
    const g = new THREE.Group();
    const base = new THREE.Mesh(pieceGeos.base, mat);
    base.position.y = 0.09;
    g.add(base);

    const hMap: Record<string, [number, THREE.BufferGeometry]> = {
      P: [0.44, pieceGeos.stemP],
      R: [0.62, pieceGeos.stemR],
      N: [0.46, pieceGeos.stemN],
      B: [0.7, pieceGeos.stemB],
      Q: [0.84, pieceGeos.stemQ],
      K: [0.94, pieceGeos.stemK],
    };
    const [stemH, stemGeo] = hMap[type] ?? [0.44, pieceGeos.stemP];
    const stem = new THREE.Mesh(stemGeo, mat);
    stem.position.y = 0.18 + stemH / 2;
    g.add(stem);

    const topY = 0.18 + stemH;
    const collar = new THREE.Mesh(pieceGeos.collar, mat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = topY;
    g.add(collar);

    if (type === 'P') {
      const head = new THREE.Mesh(pieceGeos.pawnHead, mat);
      head.position.y = topY + 0.18;
      g.add(head);
    } else if (type === 'R') {
      const crown = new THREE.Mesh(pieceGeos.rookCrown, mat);
      crown.position.y = topY + 0.12;
      g.add(crown);
      for (const [mx, mz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
        const m = new THREE.Mesh(pieceGeos.rookMerlon, mat);
        m.position.set(mx, topY + 0.28, mz);
        g.add(m);
      }
    } else if (type === 'N') {
      const dirZ = isWhite ? -1 : 1;
      const neck = new THREE.Mesh(pieceGeos.knightNeck, mat);
      neck.position.set(0, topY + 0.18, -dirZ * 0.04);
      neck.rotation.x = dirZ * 0.22;
      const snout = new THREE.Mesh(pieceGeos.knightSnout, mat);
      snout.position.set(0, topY + 0.32, dirZ * 0.12);
      snout.rotation.x = dirZ * 0.32;
      const earL = new THREE.Mesh(pieceGeos.knightEar, mat);
      earL.position.set(-0.07, topY + 0.45, -dirZ * 0.04);
      const earR = new THREE.Mesh(pieceGeos.knightEar, mat);
      earR.position.set(0.07, topY + 0.45, -dirZ * 0.04);
      g.add(neck, snout, earL, earR);
    } else if (type === 'B') {
      const mitre = new THREE.Mesh(pieceGeos.bishopMitre, mat);
      mitre.position.y = topY + 0.2;
      const finial = new THREE.Mesh(pieceGeos.bishopFinial, mat);
      finial.position.y = topY + 0.42;
      g.add(mitre, finial);
    } else if (type === 'Q') {
      const ring = new THREE.Mesh(pieceGeos.queenRing, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = topY + 0.14;
      const orb = new THREE.Mesh(pieceGeos.queenOrb, mat);
      orb.position.y = topY + 0.28;
      g.add(ring, orb);
    } else if (type === 'K') {
      const vBar = new THREE.Mesh(pieceGeos.kingV, mat);
      vBar.position.y = topY + 0.22;
      const hBar = new THREE.Mesh(pieceGeos.kingH, mat);
      hBar.position.y = topY + 0.26;
      g.add(vBar, hBar);
    }
    g.traverse((ch) => {
      if ((ch as THREE.Mesh).isMesh) ch.userData.sharedGeo = true;
    });
    return g;
  }

  interface CastlingRights {
    wK: boolean;
    wQ: boolean;
    bK: boolean;
    bQ: boolean;
  }
  interface ChessMove {
    fr: number;
    fc: number;
    tr: number;
    tc: number;
    castle?: 'K' | 'Q';
    enPassant?: boolean;
  }
  interface HistorySnapshot {
    board: (string | null)[][];
    turn: 'w' | 'b';
    castling: CastlingRights;
    enPassant: [number, number] | null;
    score: number;
  }

  let board: (string | null)[][] = [];
  let pieceMeshes: (THREE.Group | null)[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
  let turn: 'w' | 'b' = 'w';
  let castling: CastlingRights = { wK: true, wQ: true, bK: true, bQ: true };
  let enPassant: [number, number] | null = null;
  let vsAi = true;
  let camAngle = 0;
  let selected: [number, number] | null = null;
  let legalMoves: ChessMove[] = [];
  let history: HistorySnapshot[] = [];
  let score = 0;
  let gameOver = false;
  let inCheckNow = false;
  let aiTimer: number | null = null;
  let rafId = 0;
  const timer = new THREE.Timer();
  const raycaster = new THREE.Raycaster();

  const VALS: Record<string, number> = { P: 10, N: 32, B: 33, R: 50, Q: 90, K: 900 };
  const inBounds = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

  const findKing = (b: (string | null)[][], col: 'w' | 'b'): [number, number] | null => {
    const target = `${col}K`;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (b[r][c] === target) return [r, c];
      }
    }
    return null;
  };

  // Accurate attack detection for strict check / pin / castling validation
  const isSquareAttacked = (b: (string | null)[][], r: number, c: number, byCol: 'w' | 'b'): boolean => {
    // 1. Pawn attacks
    const pawnDir = byCol === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = r + pawnDir;
      const pc = c + dc;
      if (inBounds(pr, pc) && b[pr][pc] === `${byCol}P`) return true;
    }
    // 2. Knight attacks
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && b[nr][nc] === `${byCol}N`) return true;
    }
    // 3. King attacks
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc) && b[nr][nc] === `${byCol}K`) return true;
      }
    }
    // 4. Rook / Queen orthogonal slides
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const piece = b[nr][nc];
        if (piece) {
          if (piece === `${byCol}R` || piece === `${byCol}Q`) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    // 5. Bishop / Queen diagonal slides
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const piece = b[nr][nc];
        if (piece) {
          if (piece === `${byCol}B` || piece === `${byCol}Q`) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return false;
  };

  const isKingInCheck = (b: (string | null)[][], col: 'w' | 'b'): boolean => {
    const kPos = findKing(b, col);
    if (!kPos) return true;
    return isSquareAttacked(b, kPos[0], kPos[1], col === 'w' ? 'b' : 'w');
  };

  const applyMoveToBoard = (b: (string | null)[][], m: ChessMove): (string | null)[][] => {
    const next = b.map((row) => [...row]);
    const mover = next[m.fr][m.fc]!;
    next[m.tr][m.tc] = mover;
    next[m.fr][m.fc] = null;
    if (m.enPassant) {
      next[m.fr][m.tc] = null;
    }
    if (m.castle === 'K') {
      next[m.fr][5] = next[m.fr][7];
      next[m.fr][7] = null;
    } else if (m.castle === 'Q') {
      next[m.fr][3] = next[m.fr][0];
      next[m.fr][0] = null;
    }
    if (mover === 'wP' && m.tr === 0) next[m.tr][m.tc] = 'wQ';
    if (mover === 'bP' && m.tr === 7) next[m.tr][m.tc] = 'bQ';
    return next;
  };

  const getPseudoMoves = (
    b: (string | null)[][],
    r: number,
    c: number,
    cr: CastlingRights,
    ep: [number, number] | null
  ): ChessMove[] => {
    const p = b[r][c];
    if (!p) return [];
    const col = p[0] as 'w' | 'b';
    const opp: 'w' | 'b' = col === 'w' ? 'b' : 'w';
    const type = p[1];
    const out: ChessMove[] = [];

    const addSlide = (dr: number, dc: number) => {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        if (!b[nr][nc]) out.push({ fr: r, fc: c, tr: nr, tc: nc });
        else {
          if (b[nr][nc]![0] !== col) out.push({ fr: r, fc: c, tr: nr, tc: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    };

    if (type === 'P') {
      const dir = col === 'w' ? -1 : 1;
      if (inBounds(r + dir, c) && !b[r + dir][c]) {
        out.push({ fr: r, fc: c, tr: r + dir, tc: c });
        const startR = col === 'w' ? 6 : 1;
        if (r === startR && !b[r + dir * 2][c]) {
          out.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
        }
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir, nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        if (b[nr][nc] && b[nr][nc]![0] !== col) {
          out.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else if (ep && ep[0] === nr && ep[1] === nc) {
          out.push({ fr: r, fc: c, tr: nr, tc: nc, enPassant: true });
        }
      }
    } else if (type === 'R') {
      addSlide(1, 0); addSlide(-1, 0); addSlide(0, 1); addSlide(0, -1);
    } else if (type === 'B') {
      addSlide(1, 1); addSlide(1, -1); addSlide(-1, 1); addSlide(-1, -1);
    } else if (type === 'Q') {
      addSlide(1, 0); addSlide(-1, 0); addSlide(0, 1); addSlide(0, -1);
      addSlide(1, 1); addSlide(1, -1); addSlide(-1, 1); addSlide(-1, -1);
    } else if (type === 'N') {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc) && (!b[nr][nc] || b[nr][nc]![0] !== col)) {
          out.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    } else if (type === 'K') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nr = r + dr, nc = c + dc;
          if (inBounds(nr, nc) && (!b[nr][nc] || b[nr][nc]![0] !== col)) {
            out.push({ fr: r, fc: c, tr: nr, tc: nc });
          }
        }
      }
      // Castling (only if king not in check and transit/dest squares are unattacked)
      const homeR = col === 'w' ? 7 : 0;
      if (r === homeR && c === 4 && !isSquareAttacked(b, homeR, 4, opp)) {
        const canK = col === 'w' ? cr.wK : cr.bK;
        const canQ = col === 'w' ? cr.wQ : cr.bQ;
        if (
          canK &&
          b[homeR][7] === `${col}R` &&
          !b[homeR][5] &&
          !b[homeR][6] &&
          !isSquareAttacked(b, homeR, 5, opp) &&
          !isSquareAttacked(b, homeR, 6, opp)
        ) {
          out.push({ fr: homeR, fc: 4, tr: homeR, tc: 6, castle: 'K' });
        }
        if (
          canQ &&
          b[homeR][0] === `${col}R` &&
          !b[homeR][1] &&
          !b[homeR][2] &&
          !b[homeR][3] &&
          !isSquareAttacked(b, homeR, 3, opp) &&
          !isSquareAttacked(b, homeR, 2, opp)
        ) {
          out.push({ fr: homeR, fc: 4, tr: homeR, tc: 2, castle: 'Q' });
        }
      }
    }
    return out;
  };

  // STRICT LEGAL MOVES: filters out any move that leaves own king in check!
  const getLegalMovesForSquare = (
    b: (string | null)[][],
    r: number,
    c: number,
    cr: CastlingRights,
    ep: [number, number] | null
  ): ChessMove[] => {
    const p = b[r][c];
    if (!p) return [];
    const col = p[0] as 'w' | 'b';
    const pseudo = getPseudoMoves(b, r, c, cr, ep);
    return pseudo.filter((m) => !isKingInCheck(applyMoveToBoard(b, m), col));
  };

  const getAllLegalMoves = (
    b: (string | null)[][],
    col: 'w' | 'b',
    cr: CastlingRights,
    ep: [number, number] | null
  ): ChessMove[] => {
    const all: ChessMove[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (b[r][c]?.[0] === col) {
          all.push(...getLegalMovesForSquare(b, r, c, cr, ep));
        }
      }
    }
    return all;
  };

  const sync3DPieces = () => {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (pieceMeshes[r][c]) {
          scene.remove(pieceMeshes[r][c]!);
          pieceMeshes[r][c] = null;
        }
        const code = board[r][c];
        if (code) {
          const pm = createChessPieceMesh(code);
          pm.position.copy(sqPos(r, c));
          scene.add(pm);
          pieceMeshes[r][c] = pm;
        }
      }
    }
  };

  const updateHighlights = () => {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) highlightMeshes[r][c].visible = false;

    // Highlight checked King in bright red!
    if (inCheckNow) {
      const kp = findKing(board, turn);
      if (kp) {
        const khl = highlightMeshes[kp[0]][kp[1]];
        (khl.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
        khl.visible = true;
      }
    }

    if (selected) {
      const hl = highlightMeshes[selected[0]][selected[1]];
      (hl.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
      hl.visible = true;
    }
    for (const m of legalMoves) {
      const hl = highlightMeshes[m.tr][m.tc];
      const isCapture = Boolean(board[m.tr][m.tc] || m.enPassant);
      (hl.material as THREE.MeshBasicMaterial).color.setHex(isCapture ? 0xf43f5e : m.castle ? 0x22c55e : 0x38bdf8);
      hl.visible = true;
    }
  };

  const renderToolbar = () => {
    toolbar.innerHTML = `
      <button type="button" class="vx-btn" data-mode>${vsAi ? '🤖 vs AI' : '👥 2P Local'}</button>
      <button type="button" class="vx-btn" data-undo>↩ Undo</button>
      <button type="button" class="vx-btn" data-rot>🔄 Rotate 3D</button>
    `;
    toolbar.querySelector('[data-mode]')?.addEventListener('click', () => {
      vsAi = !vsAi;
      vexoraSfx.click();
      renderToolbar();
      callbacks.onStatus?.(vsAi ? 'Mode: vs Beatable 3D Chess AI' : 'Mode: 2-Player Local Tabletop');
    });
    toolbar.querySelector('[data-undo]')?.addEventListener('click', () => {
      if (history.length > 0 && !gameOver) {
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        // In vs AI mode, pop back to White's turn cleanly
        let snap = history.pop()!;
        if (vsAi && snap.turn === 'b' && history.length > 0) {
          snap = history.pop()!;
        }
        board = snap.board;
        turn = snap.turn;
        castling = { ...snap.castling };
        enPassant = snap.enPassant ? [...snap.enPassant] : null;
        score = snap.score;
        selected = null;
        legalMoves = [];
        inCheckNow = isKingInCheck(board, turn);
        callbacks.onScore(score);
        sync3DPieces();
        updateHighlights();
        vexoraSfx.move();
      }
    });
    toolbar.querySelector('[data-rot]')?.addEventListener('click', () => {
      camAngle += Math.PI / 2;
      vexoraSfx.click();
    });
  };

  const makeMove = (m: ChessMove) => {
    history.push({
      board: board.map((row) => [...row]),
      turn,
      castling: { ...castling },
      enPassant: enPassant ? [...enPassant] : null,
      score,
    });

    const mover = board[m.fr][m.fc]!;
    const target = m.enPassant ? board[m.fr][m.tc] : board[m.tr][m.tc];

    // Update castling rights
    if (mover === 'wK') { castling.wK = false; castling.wQ = false; }
    if (mover === 'bK') { castling.bK = false; castling.bQ = false; }
    if (m.fr === 7 && m.fc === 0) castling.wQ = false;
    if (m.fr === 7 && m.fc === 7) castling.wK = false;
    if (m.fr === 0 && m.fc === 0) castling.bQ = false;
    if (m.fr === 0 && m.fc === 7) castling.bK = false;
    if (m.tr === 7 && m.tc === 0) castling.wQ = false;
    if (m.tr === 7 && m.tc === 7) castling.wK = false;
    if (m.tr === 0 && m.tc === 0) castling.bQ = false;
    if (m.tr === 0 && m.tc === 7) castling.bK = false;

    // Update en passant target square
    if (mover[1] === 'P' && Math.abs(m.tr - m.fr) === 2) {
      enPassant = [(m.fr + m.tr) / 2, m.fc];
    } else {
      enPassant = null;
    }

    board = applyMoveToBoard(board, m);

    if (target) {
      vexoraSfx.explosion();
      particles.burst(sqPos(m.tr, m.tc).add(new THREE.Vector3(0, 0.4, 0)), target[0] === 'b' ? 0xfacc15 : 0xf43f5e, 14, 7, 12);
      if (mover[0] === 'w') {
        score += (VALS[target[1]] ?? 10) * 5;
        callbacks.onScore(score);
      }
    } else {
      vexoraSfx.move();
    }

    turn = turn === 'w' ? 'b' : 'w';
    selected = null;
    legalMoves = [];
    inCheckNow = isKingInCheck(board, turn);
    sync3DPieces();
    updateHighlights();

    // Strict Checkmate & Stalemate check
    const nextLegal = getAllLegalMoves(board, turn, castling, enPassant);
    if (nextLegal.length === 0) {
      gameOver = true;
      if (inCheckNow) {
        const won = turn === 'b'; // If Black has no legal moves in check, White wins!
        if (won) vexoraSfx.win(); else vexoraSfx.lose();
        const finalSc = score + (won ? 350 : 0);
        callbacks.onScore(finalSc);
        const summary = callbacks.onGameOver(
          finalSc,
          won,
          won ? `Checkmate! You defeated ${difficultyScalar(diff).label} Chess AI!` : 'Checkmate! AI cornered your King.'
        );
        stage.showGameOver(won ? '3D Checkmate!' : 'Checkmate — AI Wins!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      } else {
        vexoraSfx.coin();
        const summary = callbacks.onGameOver(score + 75, false, 'Stalemate — No legal moves left (Draw).');
        stage.showGameOver('Stalemate Draw!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      }
      return;
    }

    if (inCheckNow) {
      stage.showFloatingPopup(`⚠️ ${turn === 'w' ? 'WHITE' : 'BLACK'} IN CHECK!`, '#ef4444');
      callbacks.onStatus?.(`⚠️ ${turn === 'w' ? 'Your King is' : 'Black King is'} in CHECK! Only legal escapes allowed.`);
    } else {
      callbacks.onStatus?.(turn === 'w' ? 'White to move • Click/Tap any 3D piece!' : vsAi ? 'AI thinking...' : 'Black to move');
    }

    if (vsAi && turn === 'b' && !gameOver) {
      aiTimer = window.setTimeout(runAiMove, 320);
    }
  };

  // Fast, lightweight, BEATABLE Chess AI (zero deep-recursion lag!)
  const runAiMove = () => {
    aiTimer = null;
    if (gameOver || turn !== 'b') return;
    const allLegal = getAllLegalMoves(board, 'b', castling, enPassant);
    if (allLegal.length === 0) return;

    const scored = allLegal.map((m) => {
      const cap = m.enPassant ? board[m.fr][m.tc] : board[m.tr][m.tc];
      const mover = board[m.fr][m.fc]!;
      const nextB = applyMoveToBoard(board, m);
      let val = 0;

      // Capture incentive (Rookie frequently overlooks tactical captures)
      if (cap && (diff !== 'rookie' || Math.random() < 0.55)) {
        val += (VALS[cap[1]] ?? 10) * 10 - (VALS[mover[1]] ?? 10) * 0.8;
      }
      // Castling & center control
      if (m.castle) val += diff === 'rookie' ? 12 : 32;
      val += (3.5 - Math.abs(m.tr - 3.5)) * 2.2 + (3.5 - Math.abs(m.tc - 3.5)) * 2.2;
      // Pawn advancement
      if (mover[1] === 'P') val += m.tr * 1.8;
      // Check bonus
      if (isKingInCheck(nextB, 'w')) val += diff === 'rookie' ? 8 : 20;
      // Hanging-piece awareness (skipped on Rookie, fair on Pro/Apex)
      if (diff !== 'rookie' && isSquareAttacked(nextB, m.tr, m.tc, 'w')) {
        val -= (VALS[mover[1]] ?? 10) * (diff === 'apex' ? 5.5 : 3.2);
      }

      // Natural human-like variance so AI is never robotic or unbeatable
      const noiseScale = diff === 'rookie' ? 165 : diff === 'pro' ? 68 : 28;
      val += Math.random() * noiseScale;
      return { m, val };
    });

    scored.sort((a, b) => b.val - a.val);

    // Pick from top-K pool to keep AI fun and genuinely losable
    let poolSize = 1;
    if (diff === 'rookie') {
      poolSize = Math.max(2, Math.min(scored.length, Math.ceil(scored.length * 0.65)));
    } else if (diff === 'pro') {
      poolSize = Math.min(scored.length, Math.random() < 0.35 ? 4 : 2);
    } else {
      poolSize = Math.min(scored.length, Math.random() < 0.22 ? 3 : 1);
    }
    const pick = scored[Math.floor(Math.random() * poolSize)].m;
    makeMove(pick);
  };

  const reset = () => {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    particles.clear();
    stage.hideOverlays();
    paused = false;
    board = [
      ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
      ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
      ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'],
    ];
    turn = 'w';
    castling = { wK: true, wQ: true, bK: true, bQ: true };
    enPassant = null;
    inCheckNow = false;
    selected = null;
    legalMoves = [];
    history = [];
    score = 0;
    gameOver = false;
    sync3DPieces();
    updateHighlights();
    renderToolbar();
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('White to move • Strict Chess Rules Active (Check/Pins/Castling)');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver || stage.buildMode.active || (vsAi && turn === 'b')) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(squareMeshes.flat());
    if (hits.length === 0) return;
    const { r, c } = hits[0].object.userData as { r: number; c: number };

    const chosenMove = selected ? legalMoves.find((m) => m.tr === r && m.tc === c) : undefined;
    if (chosenMove) {
      makeMove(chosenMove);
      return;
    }
    if (board[r][c] && board[r][c]![0] === turn) {
      const pieceMoves = getLegalMovesForSquare(board, r, c, castling, enPassant);
      if (pieceMoves.length === 0 && inCheckNow) {
        vexoraSfx.hit();
        callbacks.onStatus?.('⚠️ King is in CHECK! You must move your King or block/capture the threat.');
        selected = null;
        legalMoves = [];
        updateHighlights();
        return;
      }
      selected = [r, c];
      legalMoves = pieceMoves;
      vexoraSfx.click();
      updateHighlights();
    } else {
      selected = null;
      legalMoves = [];
      updateHighlights();
    }
  };
  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('keydown', onKeyDown);

  let curCamAngle = 0;
  const step = (dt: number) => {
    particles.update(dt);
    curCamAngle += (camAngle - curCamAngle) * Math.min(1, dt * 6);
    camera.position.set(Math.sin(curCamAngle) * 10.5, 9.6, Math.cos(curCamAngle) * 10.5);
    camera.lookAt(0, 0, 0);
    stage.hudTopEl.innerHTML = `<span>♟️ Turn: ${turn === 'w' ? 'WHITE' : 'BLACK'}${inCheckNow ? ' · ⚠️ CHECK!' : ''}</span><span>🤖 ${vsAi ? difficultyScalar(diff).label + ' AI' : '2P Local'}</span>`;
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta()));
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0xf8fafc, 0x334155);
      whitePieceMat.dispose();
      whitePieceMat = nextMat;
      sync3DPieces();
    },
    destroy: () => {
      if (aiTimer) clearTimeout(aiTimer);
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('keydown', onKeyDown);
      sqGeo.dispose();
      hlGeo.dispose();
      Object.values(pieceGeos).forEach((g) => g.dispose());
      stage.dispose();
    },
  };
}

// ============================================================================
// #16 CHECKERS 3D — 3D Walnut & Chrome Checkerboard + King Crowns + Smart AI
// ============================================================================
export function createCheckersGame(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'tabletop',
    fov: 46,
    quality: callbacks.quality,
    fogDensity: 0.008,
    shadowArea: 14,
  });
  const { renderer, scene, camera, particles } = stage;
  const toolbar = makeToolbar(container);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(9.1, 0.5, 9.1),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('wood_walnut', 2, 2), roughness: 0.28, metalness: 0.18 })
  );
  frame.position.y = -0.28;
  frame.receiveShadow = true;
  scene.add(frame);

  const sqGeo = new THREE.BoxGeometry(1, 0.12, 1);
  const lightMat = new THREE.MeshStandardMaterial({ map: getPbrTexture('marble_light'), roughness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ map: getPbrTexture('marble_dark'), roughness: 0.22 });
  const squareMeshes: THREE.Mesh[][] = [];
  const hlMeshes: THREE.Mesh[][] = [];
  const hlGeo = new THREE.PlaneGeometry(0.84, 0.84);

  for (let r = 0; r < 8; r++) {
    squareMeshes[r] = [];
    hlMeshes[r] = [];
    for (let c = 0; c < 8; c++) {
      const m = new THREE.Mesh(sqGeo, (r + c) % 2 === 0 ? lightMat : darkMat);
      m.position.set(c - 3.5, -0.02, r - 3.5);
      m.receiveShadow = true;
      m.userData = { r, c, sharedGeo: true };
      scene.add(m);
      squareMeshes[r][c] = m;

      const hl = new THREE.Mesh(hlGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      hl.rotation.x = -Math.PI / 2;
      hl.position.set(c - 3.5, 0.06, r - 3.5);
      hl.visible = false;
      hl.userData.sharedGeo = true;
      scene.add(hl);
      hlMeshes[r][c] = hl;
    }
  }

  let p1Mat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
  const p2Mat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.35, metalness: 0.76, roughness: 0.18 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.4, metalness: 0.92, roughness: 0.14 });
  const checkerDiscGeo = new THREE.CylinderGeometry(0.38, 0.4, 0.2, 16);
  const checkerCrownGeo = new THREE.TorusGeometry(0.24, 0.07, 8, 14);

  interface Piece { side: 1 | 2; king: boolean }
  interface Move { fr: number; fc: number; tr: number; tc: number; cap?: [number, number] }

  let board: (Piece | null)[][] = [];
  let pieceGroups: THREE.Group[] = [];
  let turn: 1 | 2 = 1;
  let vsAi = true;
  let selected: [number, number] | null = null;
  let movesForSel: Move[] = [];
  let score = 0;
  let gameOver = false;
  let aiTimer: number | null = null;
  let rafId = 0;
  const timer = new THREE.Timer();
  const raycaster = new THREE.Raycaster();

  camera.position.set(0, 9.6, 10.2);
  camera.lookAt(0, 0, 0);

  const syncPieces = () => {
    for (const g of pieceGroups) scene.remove(g);
    pieceGroups = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const g = new THREE.Group();
        const disc = new THREE.Mesh(checkerDiscGeo, p.side === 1 ? p1Mat : p2Mat);
        disc.position.y = 0.12;
        disc.userData.sharedGeo = true;
        g.add(disc);
        if (p.king) {
          const crown = new THREE.Mesh(checkerCrownGeo, crownMat);
          crown.rotation.x = Math.PI / 2;
          crown.position.y = 0.28;
          crown.userData.sharedGeo = true;
          g.add(crown);
        }
        g.position.set(c - 3.5, 0, r - 3.5);
        scene.add(g);
        pieceGroups.push(g);
      }
    }
  };

  const getMovesFor = (r: number, c: number): Move[] => {
    const p = board[r][c];
    if (!p) return [];
    const dirs = p.king ? [-1, 1] : p.side === 1 ? [-1] : [1];
    const jumps: Move[] = [];
    const steps: Move[] = [];
    for (const dr of dirs) {
      for (const dc of [-1, 1]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        if (!board[nr][nc]) steps.push({ fr: r, fc: c, tr: nr, tc: nc });
        else if (board[nr][nc]!.side !== p.side) {
          const jr = nr + dr, jc = nc + dc;
          if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
            jumps.push({ fr: r, fc: c, tr: jr, tc: jc, cap: [nr, nc] });
          }
        }
      }
    }
    return jumps.length > 0 ? jumps : steps;
  };

  const getAllMoves = (side: 1 | 2): Move[] => {
    const all: Move[] = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (board[r][c]?.side === side) all.push(...getMovesFor(r, c));
    }
    const jumps = all.filter((m) => m.cap);
    return jumps.length > 0 ? jumps : all;
  };

  const updateHl = () => {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) hlMeshes[r][c].visible = false;
    if (selected) {
      (hlMeshes[selected[0]][selected[1]].material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
      hlMeshes[selected[0]][selected[1]].visible = true;
    }
    for (const m of movesForSel) {
      (hlMeshes[m.tr][m.tc].material as THREE.MeshBasicMaterial).color.setHex(m.cap ? 0xfacc15 : 0x38bdf8);
      hlMeshes[m.tr][m.tc].visible = true;
    }
  };

  const execMove = (m: Move) => {
    const p = board[m.fr][m.fc]!;
    board[m.tr][m.tc] = p;
    board[m.fr][m.fc] = null;
    if (m.cap) {
      board[m.cap[0]][m.cap[1]] = null;
      vexoraSfx.explosion();
      particles.burst(new THREE.Vector3(m.cap[1] - 3.5, 0.3, m.cap[0] - 3.5), 0xfacc15, 14, 7, 10);
      if (p.side === 1) { score += 60; callbacks.onScore(score); }
    } else {
      vexoraSfx.move();
    }
    if ((p.side === 1 && m.tr === 0) || (p.side === 2 && m.tr === 7)) {
      if (!p.king) { p.king = true; vexoraSfx.coin(); }
    }
    turn = turn === 1 ? 2 : 1;
    selected = null;
    movesForSel = [];
    syncPieces();
    updateHl();

    const nextMoves = getAllMoves(turn);
    if (nextMoves.length === 0) {
      gameOver = true;
      const won = turn === 2;
      if (won) vexoraSfx.win(); else vexoraSfx.lose();
      const summary = callbacks.onGameOver(score + (won ? 250 : 0), won, won ? `Defeated ${difficultyScalar(diff).label} Checkers AI!` : 'AI swept the board!');
      stage.showGameOver(won ? '3D Checkers Victory!' : 'AI Wins!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      return;
    }
    if (vsAi && turn === 2) {
      aiTimer = window.setTimeout(() => {
        if (gameOver || turn !== 2) return;
        const ms = getAllMoves(2);
        if (ms.length === 0) return;
        const ds = difficultyScalar(diff);
        if (diff === 'rookie' && Math.random() < 0.65) {
          execMove(ms[Math.floor(Math.random() * ms.length)]);
          return;
        }
        const scored = ms.map((m) => {
          const kingBonus = m.tr === 7 ? 6 : 0;
          const centerBonus = (3.5 - Math.abs(m.tc - 3.5)) * 0.4;
          const noise = (Math.random() - 0.5) * (1 - ds.aiSkill) * 12;
          return { m, val: (m.cap ? 10 : 0) + m.tr * 0.5 + kingBonus + centerBonus + noise };
        });
        scored.sort((a, b) => b.val - a.val);
        const pool = diff === 'rookie' ? Math.min(scored.length, 4) : diff === 'pro' ? Math.min(scored.length, 3) : Math.min(scored.length, 2);
        execMove(scored[Math.floor(Math.random() * pool)].m);
      }, 360);
    }
  };

  const renderToolbar = () => {
    toolbar.innerHTML = `<button type="button" class="vx-btn" data-mode>${vsAi ? '🤖 vs AI' : '👥 2P Local'}</button>`;
    toolbar.querySelector('[data-mode]')?.addEventListener('click', () => {
      vsAi = !vsAi;
      vexoraSfx.click();
      renderToolbar();
    });
  };

  const reset = () => {
    if (aiTimer) clearTimeout(aiTimer);
    particles.clear();
    stage.hideOverlays();
    paused = false;
    board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) board[r][c] = { side: 2, king: false };
    for (let r = 5; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) board[r][c] = { side: 1, king: false };
    turn = 1;
    selected = null;
    movesForSel = [];
    score = 0;
    gameOver = false;
    syncPieces();
    updateHl();
    renderToolbar();
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('Your Turn (Cyan) • Tap a 3D checker to move or jump!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver || stage.buildMode.active || (vsAi && turn === 2)) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(squareMeshes.flat());
    if (hits.length === 0) return;
    const { r, c } = hits[0].object.userData as { r: number; c: number };
    const chosen = movesForSel.find((m) => m.tr === r && m.tc === c);
    if (chosen) { execMove(chosen); return; }
    if (board[r][c]?.side === turn) {
      const all = getAllMoves(turn);
      movesForSel = all.filter((m) => m.fr === r && m.fc === c);
      selected = movesForSel.length > 0 ? [r, c] : null;
      vexoraSfx.click();
      updateHl();
    }
  };
  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('keydown', onKeyDown);

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    particles.update(Math.min(0.05, timer.getDelta()));
    stage.hudTopEl.innerHTML = `<span>🔴 Turn: ${turn === 1 ? 'PLAYER' : 'AI'}</span><span>🤖 ${difficultyScalar(diff).label}</span>`;
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { particles.update(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
      p1Mat.dispose();
      p1Mat = nextMat;
      syncPieces();
    },
    destroy: () => {
      if (aiTimer) clearTimeout(aiTimer);
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('keydown', onKeyDown);
      sqGeo.dispose();
      hlGeo.dispose();
      checkerDiscGeo.dispose();
      checkerCrownGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #17 TIC-TAC-TOE 3D — Illuminated 3D Glass Grid (3x3 & 4x4) + Smart AI
// ============================================================================
export function createTicTacToeUltimate(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'neon',
    fov: 46,
    quality: callbacks.quality,
    fogDensity: 0.01,
    shadowArea: 14,
  });
  const { renderer, scene, camera, particles } = stage;
  const toolbar = makeToolbar(container);

  camera.position.set(0, 8.8, 7.6);
  camera.lookAt(0, 0, 0);

  let gridSize = 3;
  let vsAi = true;
  let cells: ('' | 'X' | 'O')[] = [];
  let turn: 'X' | 'O' = 'X';
  let score = 0;
  let gameOver = false;
  let tileMeshes: THREE.Mesh[] = [];
  let pieceMeshes: THREE.Object3D[] = [];
  let aiTimer: number | null = null;
  let rafId = 0;
  const timer = new THREE.Timer();
  const raycaster = new THREE.Raycaster();

  let xMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
  const oMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.55, metalness: 0.82, roughness: 0.16 });
  const tileMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.22 });
  const xBarGeo = new THREE.BoxGeometry(1.15, 0.26, 0.24);
  const oTorusGeo = new THREE.TorusGeometry(0.48, 0.14, 10, 18);

  const buildBoard = () => {
    for (const m of tileMeshes) {
      scene.remove(m);
      m.geometry.dispose();
    }
    for (const p of pieceMeshes) scene.remove(p);
    tileMeshes = [];
    pieceMeshes = [];
    const gap = gridSize === 3 ? 2.15 : 1.7;
    const tileW = gap * 0.88;
    const offset = ((gridSize - 1) * gap) / 2;
    for (let i = 0; i < gridSize * gridSize; i++) {
      const r = Math.floor(i / gridSize);
      const c = i % gridSize;
      const m = new THREE.Mesh(new THREE.BoxGeometry(tileW, 0.25, tileW), tileMat);
      m.position.set(c * gap - offset, 0, r * gap - offset);
      m.receiveShadow = true;
      m.userData = { idx: i };
      scene.add(m);
      tileMeshes.push(m);
    }
  };

  const spawnPiece = (idx: number, sym: 'X' | 'O') => {
    const pos = tileMeshes[idx].position.clone();
    if (sym === 'X') {
      const g = new THREE.Group();
      const b1 = new THREE.Mesh(xBarGeo, xMat);
      b1.rotation.y = Math.PI / 4;
      b1.userData.sharedGeo = true;
      const b2 = new THREE.Mesh(xBarGeo, xMat);
      b2.rotation.y = -Math.PI / 4;
      b2.userData.sharedGeo = true;
      g.add(b1, b2);
      g.position.set(pos.x, 0.34, pos.z);
      scene.add(g);
      pieceMeshes.push(g);
    } else {
      const torus = new THREE.Mesh(oTorusGeo, oMat);
      torus.rotation.x = Math.PI / 2;
      torus.position.set(pos.x, 0.34, pos.z);
      torus.userData.sharedGeo = true;
      scene.add(torus);
      pieceMeshes.push(torus);
    }
    particles.burst(pos.add(new THREE.Vector3(0, 0.4, 0)), sym === 'X' ? 0x38bdf8 : 0xf472b6, 12, 6, 10);
  };

  const checkWin = (arr: ('' | 'X' | 'O')[]): 'X' | 'O' | 'DRAW' | null => {
    const n = gridSize;
    const lines: number[][] = [];
    for (let r = 0; r < n; r++) lines.push(Array.from({ length: n }, (_, c) => r * n + c));
    for (let c = 0; c < n; c++) lines.push(Array.from({ length: n }, (_, r) => r * n + c));
    lines.push(Array.from({ length: n }, (_, i) => i * n + i));
    lines.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));
    for (const line of lines) {
      const first = arr[line[0]];
      if (first && line.every((i) => arr[i] === first)) return first;
    }
    if (arr.every((v) => v !== '')) return 'DRAW';
    return null;
  };

  const place = (idx: number) => {
    if (cells[idx] !== '' || gameOver) return;
    cells[idx] = turn;
    spawnPiece(idx, turn);
    vexoraSfx.move();
    const res = checkWin(cells);
    if (res) {
      gameOver = true;
      const won = res === 'X';
      if (won) { score += gridSize === 4 ? 220 : 150; vexoraSfx.win(); }
      else if (res === 'DRAW') { score += 50; vexoraSfx.coin(); }
      else vexoraSfx.lose();
      callbacks.onScore(score);
      const summary = callbacks.onGameOver(score, won, res === 'DRAW' ? 'Tactical Draw!' : `${res} wins on ${gridSize}x${gridSize} 3D grid!`);
      stage.showGameOver(res === 'DRAW' ? 'Draw Match!' : `${res} Wins!`, summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      return;
    }
    turn = turn === 'X' ? 'O' : 'X';
    if (vsAi && turn === 'O') {
      aiTimer = window.setTimeout(() => {
        if (gameOver || turn !== 'O') return;
        const empty = cells.map((v, i) => (v === '' ? i : -1)).filter((i) => i >= 0);
        if (empty.length === 0) return;
        const ds = difficultyScalar(diff);
        let pick = empty[Math.floor(Math.random() * empty.length)];
        if (Math.random() < ds.aiSkill) {
          let found = false;
          for (const i of empty) {
            const c2 = [...cells]; c2[i] = 'O';
            if (checkWin(c2) === 'O') { pick = i; found = true; break; }
          }
          if (!found) {
            for (const i of empty) {
              const c2 = [...cells]; c2[i] = 'X';
              if (checkWin(c2) === 'X') { pick = i; break; }
            }
          }
        }
        place(pick);
      }, 320);
    }
  };

  const renderToolbar = () => {
    toolbar.innerHTML = `
      <button type="button" class="vx-btn" data-grid>${gridSize}×${gridSize} Grid</button>
      <button type="button" class="vx-btn" data-mode>${vsAi ? '🤖 vs AI' : '👥 2P Local'}</button>
    `;
    toolbar.querySelector('[data-grid]')?.addEventListener('click', () => {
      gridSize = gridSize === 3 ? 4 : 3;
      vexoraSfx.click();
      reset();
    });
    toolbar.querySelector('[data-mode]')?.addEventListener('click', () => {
      vsAi = !vsAi;
      vexoraSfx.click();
      renderToolbar();
    });
  };

  const reset = () => {
    if (aiTimer) clearTimeout(aiTimer);
    particles.clear();
    stage.hideOverlays();
    paused = false;
    cells = Array(gridSize * gridSize).fill('');
    turn = 'X';
    gameOver = false;
    buildBoard();
    renderToolbar();
    setMobileGamepad(null);
    callbacks.onStatus?.(`Tap any 3D Glass Tile (${gridSize}×${gridSize})!`);
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver || stage.buildMode.active || (vsAi && turn === 'O')) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(tileMeshes);
    if (hits.length > 0) place(hits[0].object.userData.idx as number);
  };
  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('keydown', onKeyDown);

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    particles.update(Math.min(0.05, timer.getDelta()));
    stage.hudTopEl.innerHTML = `<span>❌ Turn: ${turn}</span><span>Grid: ${gridSize}×${gridSize}</span><span>🤖 ${difficultyScalar(diff).label}</span>`;
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { particles.update(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
      xMat.dispose();
      xMat = nextMat;
    },
    destroy: () => {
      if (aiTimer) clearTimeout(aiTimer);
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('keydown', onKeyDown);
      xBarGeo.dispose();
      oTorusGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #18 CONNECT FOUR 3D — 3D Titanium Frame + Gravity Discs + Smart AI
// ============================================================================
export function createConnectFourGame(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'tabletop',
    fov: 46,
    quality: callbacks.quality,
    fogDensity: 0.008,
    shadowArea: 14,
  });
  const { renderer, scene, camera, particles } = stage;
  const toolbar = makeToolbar(container);

  const COLS = 7;
  const ROWS = 6;
  camera.position.set(0, 3.6, 10.6);
  camera.lookAt(0, 2.8, 0);

  // Sleek 3D cobalt-titanium stand + clickable invisible column hitboxes
  const standMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.82, roughness: 0.22 });
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.45, 1.8), standMat);
  basePlate.position.y = -0.22;
  basePlate.receiveShadow = true;
  scene.add(basePlate);

  const colHits: THREE.Mesh[] = [];
  for (let c = 0; c < COLS; c++) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.4, 0.72), standMat);
    pillar.position.set((c - 3) * 1.12 - 0.56, 3.2, 0);
    scene.add(pillar);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, 6.8, 0.9),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set((c - 3) * 1.12, 3.4, 0);
    hit.userData = { col: c };
    scene.add(hit);
    colHits.push(hit);
  }
  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.4, 0.72), standMat);
  rightPillar.position.set(3 * 1.12 + 0.56, 3.2, 0);
  scene.add(rightPillar);

  let p1Mat = createPlayerPbrMaterial(skin, 0xfacc15, 0xb45309);
  const p2Mat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.4, metalness: 0.8, roughness: 0.16 });
  const discGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16);

  interface FallingDisc { mesh: THREE.Mesh; targetY: number; vy: number }
  let grid: number[][] = [];
  let discs: FallingDisc[] = [];
  let turn = 1;
  let vsAi = true;
  let score = 0;
  let gameOver = false;
  let aiTimer: number | null = null;
  let rafId = 0;
  const timer = new THREE.Timer();
  const raycaster = new THREE.Raycaster();

  const checkWin = (g: number[][], p: number): boolean => {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (g[r][c] !== p) continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        let cnt = 0;
        for (let k = 0; k < 4; k++) {
          const nr = r + dr * k, nc = c + dc * k;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && g[nr][nc] === p) cnt++;
        }
        if (cnt === 4) return true;
      }
    }
    return false;
  };

  const dropCol = (col: number) => {
    if (gameOver) return;
    let row = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (grid[r][col] === 0) { row = r; break; }
    }
    if (row < 0) return;
    grid[row][col] = turn;
    const mesh = new THREE.Mesh(discGeo, turn === 1 ? p1Mat : p2Mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set((col - 3) * 1.12, 7.4, 0);
    mesh.userData.sharedGeo = true;
    scene.add(mesh);
    const targetY = (ROWS - 1 - row) * 1.02 + 0.55;
    discs.push({ mesh, targetY, vy: 0 });
    vexoraSfx.move();

    if (checkWin(grid, turn)) {
      gameOver = true;
      const won = turn === 1;
      if (won) { score += 200; vexoraSfx.win(); } else vexoraSfx.lose();
      callbacks.onScore(score);
      particles.burst(new THREE.Vector3((col - 3) * 1.12, targetY, 0.5), won ? 0xfacc15 : 0xf43f5e, 18, 9, 10);
      const summary = callbacks.onGameOver(score, won, won ? `Connected 4 against ${difficultyScalar(diff).label} AI!` : 'AI Connected 4!');
      stage.showGameOver(won ? 'Connect Four Victory!' : 'AI Wins!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      return;
    }
    if (grid[0].every((v) => v !== 0)) {
      gameOver = true;
      const summary = callbacks.onGameOver(score + 50, false, 'Full Board Draw!');
      stage.showGameOver('Draw Match!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      return;
    }
    turn = turn === 1 ? 2 : 1;
    if (vsAi && turn === 2) {
      aiTimer = window.setTimeout(() => {
        if (gameOver || turn !== 2) return;
        const valid = [3, 2, 4, 1, 5, 0, 6].filter((c) => grid[0][c] === 0);
        if (valid.length === 0) return;
        let pick = valid[Math.floor(Math.random() * valid.length)];
        const ds = difficultyScalar(diff);
        if (Math.random() < ds.aiSkill) {
          let found = false;
          for (const c of valid) {
            const r = grid.map((row) => row[c]).lastIndexOf(0);
            grid[r][c] = 2;
            const win = checkWin(grid, 2);
            grid[r][c] = 0;
            if (win) { pick = c; found = true; break; }
          }
          if (!found) {
            for (const c of valid) {
              const r = grid.map((row) => row[c]).lastIndexOf(0);
              grid[r][c] = 1;
              const blk = checkWin(grid, 1);
              grid[r][c] = 0;
              if (blk) { pick = c; break; }
            }
          }
        }
        dropCol(pick);
      }, 340);
    }
  };

  const renderToolbar = () => {
    toolbar.innerHTML = `<button type="button" class="vx-btn" data-mode>${vsAi ? '🤖 vs AI' : '👥 2P Local'}</button>`;
    toolbar.querySelector('[data-mode]')?.addEventListener('click', () => {
      vsAi = !vsAi;
      vexoraSfx.click();
      renderToolbar();
    });
  };

  const reset = () => {
    if (aiTimer) clearTimeout(aiTimer);
    for (const d of discs) scene.remove(d.mesh);
    discs = [];
    particles.clear();
    stage.hideOverlays();
    paused = false;
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    turn = 1;
    gameOver = false;
    renderToolbar();
    setMobileGamepad(null);
    callbacks.onStatus?.('Tap any 3D column to drop your metallic disc!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver || stage.buildMode.active || (vsAi && turn === 2)) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(colHits);
    if (hits.length > 0) dropCol(hits[0].object.userData.col as number);
  };
  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('keydown', onKeyDown);

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    const dt = Math.min(0.05, timer.getDelta());
    particles.update(dt);
    for (const d of discs) {
      if (d.mesh.position.y > d.targetY) {
        d.vy -= 30 * dt;
        d.mesh.position.y += d.vy * dt;
        if (d.mesh.position.y <= d.targetY) {
          d.mesh.position.y = d.targetY;
          d.vy = 0;
        }
      }
    }
    stage.hudTopEl.innerHTML = `<span>🟡 Turn: ${turn === 1 ? 'GOLD' : 'CRIMSON AI'}</span><span>🤖 ${difficultyScalar(diff).label}</span>`;
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { particles.update(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0xfacc15, 0xb45309);
      p1Mat.dispose();
      p1Mat = nextMat;
    },
    destroy: () => {
      if (aiTimer) clearTimeout(aiTimer);
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('keydown', onKeyDown);
      discGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #19 MINESWEEPER 3D — 3D Brushed-Steel Tactical Grid + AI Scanner Hint
// ============================================================================
export function createMinesweeperGame(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'arena',
    fov: 48,
    quality: callbacks.quality,
    fogDensity: 0.009,
    shadowArea: 16,
  });
  const { renderer, scene, camera, particles } = stage;
  const toolbar = makeToolbar(container);

  const SIZE = 9;
  const getMineCount = () => (diff === 'apex' ? 15 : diff === 'rookie' ? 8 : 12);

  camera.position.set(0, 11.2, 8.6);
  camera.lookAt(0, 0, 0.4);

  interface Cell { mine: boolean; open: boolean; flag: boolean; adj: number; mesh: THREE.Mesh; flagMesh?: THREE.Object3D }
  let cells: Cell[][] = [];
  let flagMode = false;
  let firstClick = true;
  let elapsed = 0;
  let score = 0;
  let gameOver = false;
  let rafId = 0;
  const timer = new THREE.Timer();
  const raycaster = new THREE.Raycaster();

  const hiddenMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 });
  const openEmptyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.2 });
  const mineHitMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.1 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.0 });
  const cellGeo = new THREE.BoxGeometry(0.92, 0.32, 0.92);
  const flagGeo = new THREE.ConeGeometry(0.24, 0.65, 8);
  const numColors = ['#38bdf8', '#4ade80', '#facc15', '#f97316', '#f43f5e', '#a855f7', '#ec4899', '#e2e8f0'];
  const numMats = new Map<number, THREE.MeshStandardMaterial>();
  const getNumMat = (n: number): THREE.MeshStandardMaterial => {
    let m = numMats.get(n);
    if (!m) {
      const tex = makeLabelTexture(String(n), '#1e293b', numColors[n - 1] ?? '#ffffff');
      m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.3 });
      numMats.set(n, m);
    }
    return m;
  };

  const clearBoard = () => {
    for (const row of cells) for (const c of row) {
      scene.remove(c.mesh);
      if (c.flagMesh) scene.remove(c.flagMesh);
    }
    cells = [];
  };

  const placeMines = (safeR: number, safeC: number) => {
    let placed = 0;
    const count = getMineCount();
    while (placed < count) {
      const r = Math.floor(Math.random() * SIZE);
      const c = Math.floor(Math.random() * SIZE);
      if ((Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) || cells[r][c].mine) continue;
      cells[r][c].mine = true;
      placed++;
    }
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      let adj = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && cells[nr][nc].mine) adj++;
      }
      cells[r][c].adj = adj;
    }
  };

  const reveal = (r: number, c: number) => {
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return;
    const cell = cells[r][c];
    if (cell.open || cell.flag) return;
    if (firstClick) {
      firstClick = false;
      placeMines(r, c);
    }
    cell.open = true;
    cell.mesh.position.y = -0.14;
    if (cell.mine) {
      gameOver = true;
      cell.mesh.material = mineHitMat;
      vexoraSfx.explosion();
      stage.triggerShake(0.45);
      particles.burst(cell.mesh.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xf43f5e, 22, 10, 12);
      const summary = callbacks.onGameOver(score, false, `Detonated mine at ${elapsed.toFixed(1)}s`);
      stage.showGameOver('Cyber-Mine Triggered!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      return;
    }
    score += 15;
    callbacks.onScore(score);
    if (cell.adj > 0) {
      cell.mesh.material = getNumMat(cell.adj);
    } else {
      cell.mesh.material = openEmptyMat;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) reveal(r + dr, c + dc);
    }

    // Check victory
    const safeLeft = cells.flat().filter((cl) => !cl.mine && !cl.open).length;
    if (safeLeft === 0) {
      gameOver = true;
      score += Math.max(100, Math.round(350 - elapsed * 2));
      callbacks.onScore(score);
      vexoraSfx.win();
      const summary = callbacks.onGameOver(score, true, `Cleared 3D Minefield in ${elapsed.toFixed(1)}s!`);
      stage.showGameOver('Minefield Cleared!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }
  };

  const toggleFlag = (r: number, c: number) => {
    const cell = cells[r][c];
    if (cell.open) return;
    cell.flag = !cell.flag;
    if (cell.flag) {
      const beacon = buildFlagBeaconModel();
      beacon.position.set(cell.mesh.position.x, 0.16, cell.mesh.position.z);
      scene.add(beacon);
      cell.flagMesh = beacon;
      vexoraSfx.click();
    } else if (cell.flagMesh) {
      scene.remove(cell.flagMesh);
      cell.flagMesh = undefined;
    }
  };

  const renderToolbar = () => {
    toolbar.innerHTML = `
      <button type="button" class="vx-btn ${flagMode ? 'vx-btn-accent' : ''}" data-flag>${flagMode ? '🚩 Flag Mode: ON' : '⛏️ Reveal Mode'}</button>
      <button type="button" class="vx-btn" data-hint>🤖 AI Safe Scan</button>
    `;
    toolbar.querySelector('[data-flag]')?.addEventListener('click', () => {
      flagMode = !flagMode;
      vexoraSfx.click();
      renderToolbar();
    });
    toolbar.querySelector('[data-hint]')?.addEventListener('click', () => {
      if (gameOver) return;
      const safe = cells.flatMap((row, r) => row.map((cl, c) => ({ cl, r, c }))).filter((x) => !x.cl.open && !x.cl.mine);
      if (safe.length > 0) {
        const pick = safe[Math.floor(Math.random() * safe.length)];
        reveal(pick.r, pick.c);
        vexoraSfx.coin();
      }
    });
  };

  const reset = () => {
    clearBoard();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    firstClick = true;
    elapsed = 0;
    score = 0;
    gameOver = false;
    for (let r = 0; r < SIZE; r++) {
      cells[r] = [];
      for (let c = 0; c < SIZE; c++) {
        const mesh = new THREE.Mesh(cellGeo, hiddenMat);
        mesh.position.set(c - (SIZE - 1) / 2, 0, r - (SIZE - 1) / 2);
        mesh.receiveShadow = true;
        mesh.userData = { r, c, sharedGeo: true };
        scene.add(mesh);
        cells[r][c] = { mine: false, open: false, flag: false, adj: 0, mesh };
      }
    }
    renderToolbar();
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('Tap 3D steel tiles to reveal • Use Flag Mode or Right-Click for beacons!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver || stage.buildMode.active) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(cells.flat().map((c) => c.mesh));
    if (hits.length === 0) return;
    const { r, c } = hits[0].object.userData as { r: number; c: number };
    if (e.button === 2 || flagMode) toggleFlag(r, c);
    else { vexoraSfx.move(); reveal(r, c); }
  };
  const onCtx = (e: MouseEvent) => e.preventDefault();
  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  renderer.domElement.addEventListener('contextmenu', onCtx);
  window.addEventListener('keydown', onKeyDown);

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    const dt = Math.min(0.05, timer.getDelta());
    particles.update(dt);
    if (!paused && !gameOver && !firstClick) elapsed += dt;
    stage.hudTopEl.innerHTML = `<span>💣 Mines: ${getMineCount()}</span><span>⏱️ ${elapsed.toFixed(1)}s</span>`;
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { particles.update(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    destroy: () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      renderer.domElement.removeEventListener('contextmenu', onCtx);
      window.removeEventListener('keydown', onKeyDown);
      clearBoard();
      cellGeo.dispose();
      flagGeo.dispose();
      numMats.forEach((m) => m.dispose());
      mineHitMat.dispose();
      flagMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #20 2048 NEON 3D — 3D Glowing Crystal Prism Blocks + AI Tactician Hint
// ============================================================================
export function create2048Neon(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'neon',
    fov: 46,
    quality: callbacks.quality,
    fogDensity: 0.01,
    shadowArea: 14,
  });
  const { renderer, scene, camera, particles } = stage;
  const toolbar = makeToolbar(container);

  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.4, 6.8),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('carbon', 4, 4), roughness: 0.25, metalness: 0.65 })
  );
  boardMesh.position.y = -0.2;
  boardMesh.receiveShadow = true;
  scene.add(boardMesh);

  camera.position.set(0, 8.2, 6.8);
  camera.lookAt(0, 0.3, 0.2);

  const tilePalette: Record<number, string> = {
    2: '#1e3a8a', 4: '#0369a1', 8: '#0d9488', 16: '#16a34a',
    32: '#ca8a04', 64: '#ea580c', 128: '#e11d48', 256: '#9333ea',
    512: '#7c3aed', 1024: '#db2777', 2048: '#f59e0b',
  };

  // Shared unit cube geometry + cached materials per tile value (zero texture/material leak!)
  const unitTileGeo = new THREE.BoxGeometry(1.38, 1, 1.38);
  const tileMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getTileMat = (val: number): THREE.MeshStandardMaterial => {
    let m = tileMatCache.get(val);
    if (!m) {
      const level = Math.log2(val);
      const colStr = tilePalette[val] ?? '#facc15';
      const tex = makeLabelTexture(String(val), colStr, '#ffffff');
      m = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(colStr),
        emissiveIntensity: 0.24 + level * 0.035,
        metalness: 0.52,
        roughness: 0.2,
      });
      tileMatCache.set(val, m);
    }
    return m;
  };

  let grid: number[][] = [];
  let blockMeshes: THREE.Mesh[] = [];
  let score = 0;
  let aiRivalGoal = 600;
  let gameOver = false;
  let rafId = 0;
  const timer = new THREE.Timer();

  const syncBlocks = () => {
    for (const m of blockMeshes) scene.remove(m);
    blockMeshes = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = grid[r][c];
        if (!val) continue;
        const level = Math.log2(val);
        const h = 0.32 + level * 0.12;
        const m = new THREE.Mesh(unitTileGeo, getTileMat(val));
        m.scale.set(1, h, 1);
        m.position.set((c - 1.5) * 1.55, h / 2, (r - 1.5) * 1.55);
        m.userData.sharedGeo = true;
        scene.add(m);
        blockMeshes.push(m);
      }
    }
  };

  const spawnTile = () => {
    const empty: [number, number][] = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (grid[r][c] === 0) empty.push([r, c]);
    if (empty.length === 0) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    grid[r][c] = Math.random() < 0.88 ? 2 : 4;
  };

  const slideRow = (row: number[]): { next: number[]; gained: number } => {
    const nz = row.filter((v) => v > 0);
    let gained = 0;
    for (let i = 0; i < nz.length - 1; i++) {
      if (nz[i] === nz[i + 1]) {
        nz[i] *= 2;
        gained += nz[i];
        nz.splice(i + 1, 1);
      }
    }
    while (nz.length < 4) nz.push(0);
    return { next: nz, gained };
  };

  const canMove = (): boolean => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
    }
    return false;
  };

  const move = (dir: 'left' | 'right' | 'up' | 'down') => {
    if (paused || gameOver || stage.buildMode.active) return;
    const prev = JSON.stringify(grid);
    let gained = 0;
    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < 4; r++) {
        const line = dir === 'right' ? [...grid[r]].reverse() : [...grid[r]];
        const res = slideRow(line);
        gained += res.gained;
        grid[r] = dir === 'right' ? res.next.reverse() : res.next;
      }
    } else {
      for (let c = 0; c < 4; c++) {
        const col = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
        const line = dir === 'down' ? col.reverse() : col;
        const res = slideRow(line);
        gained += res.gained;
        const fin = dir === 'down' ? res.next.reverse() : res.next;
        for (let r = 0; r < 4; r++) grid[r][c] = fin[r];
      }
    }
    if (JSON.stringify(grid) !== prev) {
      score += gained;
      callbacks.onScore(score);
      if (gained > 0) {
        vexoraSfx.coin();
        particles.burst(new THREE.Vector3(0, 1.2, 0), 0xa855f7, 12, 7, 10);
      } else {
        vexoraSfx.move();
      }
      spawnTile();
      syncBlocks();
      if (!canMove()) {
        gameOver = true;
        const won = score >= aiRivalGoal;
        if (won) vexoraSfx.win(); else vexoraSfx.lose();
        const summary = callbacks.onGameOver(score, won, `AI Tactician Goal: ${aiRivalGoal}`);
        stage.showGameOver('No Moves Left!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      }
    }
  };

  const renderToolbar = () => {
    toolbar.innerHTML = `<button type="button" class="vx-btn" data-ai-step>🤖 AI Tactician Move</button>`;
    toolbar.querySelector('[data-ai-step]')?.addEventListener('click', () => {
      const dirs: ('left' | 'right' | 'up' | 'down')[] = ['down', 'right', 'left', 'up'];
      move(dirs[Math.floor(Math.random() * 3)]);
    });
  };

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    grid = Array.from({ length: 4 }, () => Array(4).fill(0));
    score = 0;
    aiRivalGoal = Math.round(500 * difficultyScalar(diff).aiSkill + 250);
    gameOver = false;
    spawnTile();
    spawnTile();
    syncBlocks();
    renderToolbar();
    setMobileGamepad({ dpad: 'arrows' });
    callbacks.onScore(0);
    callbacks.onStatus?.(`Slide 3D Prisms with Arrows or Swipe • AI Goal: ${aiRivalGoal}`);
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'arrows' });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); move('left'); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); move('right'); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); move('up'); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); move('down'); }
  };
  let sx0 = 0, sy0 = 0, draggingMouse = false;
  const onPDown = (e: PointerEvent) => {
    // Touch swipes are handled cleanly by attachCanvasSwipeBridge via setMobileGamepad; avoid double-moves
    if (e.pointerType === 'touch') return;
    draggingMouse = true;
    sx0 = e.clientX;
    sy0 = e.clientY;
  };
  const onPUp = (e: PointerEvent) => {
    if (!draggingMouse) return;
    draggingMouse = false;
    const dx = e.clientX - sx0, dy = e.clientY - sy0;
    if (Math.hypot(dx, dy) < 25) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  };
  window.addEventListener('keydown', onKeyDown);
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('pointerup', onPUp);

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    particles.update(Math.min(0.05, timer.getDelta()));
    stage.hudTopEl.innerHTML = `<span>🔢 Max Prism: ${Math.max(...grid.flat())}</span><span>🤖 Goal: ${aiRivalGoal}</span>`;
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { particles.update(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('pointerup', onPUp);
      unitTileGeo.dispose();
      tileMatCache.forEach((m) => m.dispose());
      stage.dispose();
    },
  };
}
