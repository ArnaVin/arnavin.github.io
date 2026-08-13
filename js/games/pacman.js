/* PAC.EXE */
ARCADE.register('pac', (api) => {
  const { W, H, C, overlay, hud, rr } = api;
  const MAP = [
    '###################',
    '#........#........#',
    '#.##.###.#.###.##.#',
    '#o...............o#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.###.#.###.####',
    '#.......G G.......#',
    '####.###.#.###.####',
    '#....#...#...#....#',
    '#.##.#.#####.#.##.#',
    '#o...............o#',
    '#.##.###.#.###.##.#',
    '#........P........#',
    '###################',
  ];
  const ROWS = MAP.length, COLS = MAP[0].length, T = 24;
  const GHOST_COLORS = [C.INK, C.DEEP, C.BLUE3];

  const DIRS = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
    left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  };
  const DIR_LIST = [DIRS.up, DIRS.down, DIRS.left, DIRS.right];

  let pellets, powers;
  const ghostSpawns = [], playerSpawn = { x: 9, y: 13 };
  MAP.forEach((row, y) => {
    for (let x = 0; x < COLS; x++) {
      const c = row[x];
      if (c === 'G' || (c === ' ' && y === 7)) ghostSpawns.push({ x, y });
      if (c === 'P') { playerSpawn.x = x; playerSpawn.y = y; }
    }
  });

  const open = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS && MAP[y][x] !== '#';
  const key = (x, y) => x + ',' + y;

  const makeEnt = (sx, sy) => ({ sx, sy, tx: sx, ty: sy, dir: null, prog: 0 });
  const player = makeEnt(playerSpawn.x, playerSpawn.y);
  player.desired = null;
  const ghosts = ghostSpawns.map((s, i) => Object.assign(makeEnt(s.x, s.y), { i, frightened: false }));

  let state = 'ready'; // ready | playing | dying | over | win
  let score = 0, lives = 3, eatChain = 0;
  let frightenedUntil = 0, dieAt = 0, mouthPhase = 0;

  function resetBoard() {
    pellets = new Set(); powers = new Set();
    MAP.forEach((row, y) => {
      for (let x = 0; x < COLS; x++) {
        if (row[x] === '.') pellets.add(key(x, y));
        if (row[x] === 'o') powers.add(key(x, y));
      }
    });
  }

  function resetPositions() {
    player.tx = playerSpawn.x; player.ty = playerSpawn.y;
    player.dir = null; player.desired = null; player.prog = 0;
    ghosts.forEach((g) => {
      g.tx = g.sx; g.ty = g.sy; g.dir = null; g.prog = 0; g.frightened = false;
    });
    frightenedUntil = 0;
  }

  function newGame() {
    resetBoard(); resetPositions();
    score = 0; lives = 3; state = 'playing';
  }

  const pix = (e) => ({
    x: (e.tx + 0.5) * T + (e.dir ? e.dir.x * e.prog : 0),
    y: (e.ty + 0.5) * T + (e.dir ? e.dir.y * e.prog : 0),
  });

  function setDesired(d) {
    player.desired = d;
    if (state !== 'playing') return;
    if (player.dir && d.x === -player.dir.x && d.y === -player.dir.y && player.prog > 0) {
      player.tx += player.dir.x; player.ty += player.dir.y;
      player.prog = T - player.prog;
      player.dir = d;
    }
  }

  function playerDecide() {
    const p = player;
    if (p.desired && open(p.tx + p.desired.x, p.ty + p.desired.y)) p.dir = p.desired;
    else if (!(p.dir && open(p.tx + p.dir.x, p.ty + p.dir.y))) p.dir = null;
  }

  function ghostDecide(g) {
    const rev = g.dir ? { x: -g.dir.x, y: -g.dir.y } : null;
    let opts = DIR_LIST.filter((d) =>
      open(g.tx + d.x, g.ty + d.y) && !(rev && d.x === rev.x && d.y === rev.y));
    if (!opts.length) opts = rev && open(g.tx + rev.x, g.ty + rev.y) ? [rev] : [];
    if (!opts.length) { g.dir = null; return; }

    let target = { x: player.tx, y: player.ty };
    if (g.i === 1 && player.dir) target = { x: player.tx + player.dir.x * 3, y: player.ty + player.dir.y * 3 };
    if (g.i === 2 && (Math.abs(g.tx - player.tx) + Math.abs(g.ty - player.ty)) < 5) target = { x: 1, y: 1 };

    const dist = (d) => {
      const dx = g.tx + d.x - target.x, dy = g.ty + d.y - target.y;
      return dx * dx + dy * dy;
    };
    const greedy = Math.random() < (g.frightened ? 0.8 : 0.75);
    if (greedy) opts.sort((a, b) => g.frightened ? dist(b) - dist(a) : dist(a) - dist(b));
    else opts.sort(() => Math.random() - 0.5);
    g.dir = opts[0];
  }

  function advance(e, speed, decide, onTile) {
    if (!e.dir) { decide(e); if (!e.dir) return; }
    e.prog += speed;
    while (e.prog >= T) {
      e.prog -= T;
      e.tx += e.dir.x; e.ty += e.dir.y;
      if (onTile) onTile();
      decide(e);
      if (!e.dir) { e.prog = 0; break; }
    }
  }

  function eatAtTile() {
    const k = key(player.tx, player.ty);
    if (pellets.delete(k)) score += 10;
    if (powers.delete(k)) {
      score += 50; eatChain = 0;
      frightenedUntil = performance.now() + 6000;
      ghosts.forEach((g) => {
        g.frightened = true;
        if (g.dir && g.prog > 0) {
          g.tx += g.dir.x; g.ty += g.dir.y;
          g.prog = T - g.prog;
          g.dir = { x: -g.dir.x, y: -g.dir.y };
        }
      });
    }
    if (pellets.size + powers.size === 0) state = 'win';
  }

  function update(dt, now) {
    if (state === 'dying') {
      if (now - dieAt > 1000) {
        lives--;
        if (lives <= 0) state = 'over';
        else { resetPositions(); state = 'playing'; }
      }
      return;
    }
    if (state !== 'playing') return;

    const s = dt / 16.667;
    if (now > frightenedUntil) ghosts.forEach((g) => { g.frightened = false; });

    advance(player, 2.3 * s, playerDecide, eatAtTile);
    mouthPhase += dt;
    ghosts.forEach((g) => advance(g, (g.frightened ? 1.25 : 1.9) * s, ghostDecide));

    const pp = pix(player);
    for (const g of ghosts) {
      const gp = pix(g);
      if (Math.hypot(pp.x - gp.x, pp.y - gp.y) < T * 0.55) {
        if (g.frightened) {
          score += 200 * Math.pow(2, eatChain++);
          g.tx = g.sx; g.ty = g.sy; g.dir = null; g.prog = 0; g.frightened = false;
        } else { state = 'dying'; dieAt = now; return; }
      }
    }
  }

  function drawPac(ctx, now) {
    const p = pix(player);
    let r = 9.5;
    if (state === 'dying') {
      r *= Math.max(0, 1 - (now - dieAt) / 900);
      if (r <= 0.5) return;
    }
    const mouth = state === 'playing' && player.dir
      ? 0.28 + Math.abs(Math.sin(mouthPhase / 90)) * 0.22 : 0.28;
    let ang = 0;
    if (player.dir === DIRS.left) ang = Math.PI;
    else if (player.dir === DIRS.up) ang = -Math.PI / 2;
    else if (player.dir === DIRS.down) ang = Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, r, ang + mouth * Math.PI, ang - mouth * Math.PI);
    ctx.closePath();
    ctx.fillStyle = C.ACID; ctx.fill();
    ctx.strokeStyle = C.INK; ctx.lineWidth = 1.5; ctx.stroke();
  }

  function drawGhost(ctx, g, now) {
    const p = pix(g), r = 9;
    const flashing = g.frightened && frightenedUntil - now < 1800 && Math.floor(now / 200) % 2 === 0;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 1, r, Math.PI, 0);
    const by = p.y + r - 1;
    ctx.lineTo(p.x + r, by);
    for (let i = 0; i < 3; i++) {
      const x1 = p.x + r - (i * 2 + 1) * (r / 3), x2 = p.x + r - (i * 2 + 2) * (r / 3);
      ctx.quadraticCurveTo((x1 + x2) / 2 + r / 6, by - 4, x2, by);
    }
    ctx.closePath();
    if (g.frightened) {
      ctx.fillStyle = flashing ? C.WHITE : C.PAPER; ctx.fill();
      ctx.strokeStyle = C.INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.INK;
      ctx.beginPath(); ctx.arc(p.x - 3.2, p.y - 3, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + 3.2, p.y - 3, 1.6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = GHOST_COLORS[g.i % GHOST_COLORS.length]; ctx.fill();
      const dx = g.dir ? g.dir.x * 1.6 : 0, dy = g.dir ? g.dir.y * 1.6 : 0;
      [[-3.2, -3], [3.2, -3]].forEach(([ex, ey]) => {
        ctx.beginPath(); ctx.arc(p.x + ex, p.y + ey, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = C.WHITE; ctx.fill();
        ctx.beginPath(); ctx.arc(p.x + ex + dx, p.y + ey + dy, 1.3, 0, Math.PI * 2);
        ctx.fillStyle = C.INK; ctx.fill();
      });
    }
  }

  function draw(ctx, now) {
    ctx.fillStyle = C.WHITE;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.SOFT;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (MAP[y][x] === '#') { rr(x * T + 2, y * T + 2, T - 4, T - 4, 5); ctx.fill(); }
    }
    ctx.fillStyle = C.INK;
    pellets.forEach((k) => {
      const [x, y] = k.split(',').map(Number);
      ctx.beginPath();
      ctx.arc((x + 0.5) * T, (y + 0.5) * T, 2.4, 0, Math.PI * 2);
      ctx.fill();
    });
    const pulse = 5.5 + Math.sin(now / 150) * 1.5;
    powers.forEach((k) => {
      const [x, y] = k.split(',').map(Number);
      ctx.beginPath();
      ctx.arc((x + 0.5) * T, (y + 0.5) * T, pulse, 0, Math.PI * 2);
      ctx.fillStyle = C.ACID; ctx.fill();
      ctx.strokeStyle = C.INK; ctx.lineWidth = 1.5; ctx.stroke();
    });
    ghosts.forEach((g) => drawGhost(ctx, g, now));
    drawPac(ctx, now);

    if (state === 'ready') overlay([
      ['PAC.EXE', 26, -28, true],
      ['CLICK TO START', 14, 6, true],
      ['ARROWS / WASD — SWIPE ON MOBILE', 11, 30, false],
    ]);
    if (state === 'over') overlay([
      ['GAME OVER', 26, -28, true],
      [`SCORE ${score}`, 14, 6, true],
      ['CLICK TO RESTART', 11, 30, false],
    ]);
    if (state === 'win') overlay([
      ['MAZE CLEARED ●', 26, -28, true],
      [`SCORE ${score}`, 14, 6, true],
      ['CLICK TO PLAY AGAIN', 11, 30, false],
    ]);

    hud(score, '● '.repeat(Math.max(0, lives)).trim());
  }

  return {
    reset() { resetBoard(); resetPositions(); score = 0; lives = 3; state = 'ready'; },
    update, draw,
    playing: () => state === 'playing',
    tap() { if (state === 'ready' || state === 'over' || state === 'win') newGame(); },
    key(n) {
      if (!(n in DIRS)) return false;
      if (state === 'playing') { setDesired(DIRS[n]); return true; }
      if (state === 'ready' || state === 'over' || state === 'win') {
        newGame(); setDesired(DIRS[n]); return true;
      }
      return false;
    },
  };
});
