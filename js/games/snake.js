/* SNAKE.EXE */
ARCADE.register('snake', (api) => {
  const { W, H, C, overlay, hud, rr } = api;
  const T = 24, COLS = 19, ROWS = 15;

  let snake, dir, nextDir, food, state, score, stepMs, acc;

  function init() {
    snake = [{ x: 9, y: 7 }, { x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }];
    dir = { x: 1, y: 0 }; nextDir = dir;
    score = 0; stepMs = 130; acc = 0;
    placeFood();
  }

  function placeFood() {
    while (true) {
      const f = { x: 1 + Math.floor(Math.random() * (COLS - 2)), y: 1 + Math.floor(Math.random() * (ROWS - 2)) };
      if (!snake.some((s) => s.x === f.x && s.y === f.y)) { food = f; return; }
    }
  }

  function start() { init(); state = 'playing'; }

  function step() {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS ||
        snake.some((s) => s.x === head.x && s.y === head.y)) {
      state = 'over'; return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      stepMs = Math.max(72, stepMs - 2.5);
      placeFood();
    } else snake.pop();
  }

  function update(dt) {
    if (state !== 'playing') return;
    acc += dt;
    while (acc >= stepMs && state === 'playing') { acc -= stepMs; step(); }
  }

  function draw(ctx, now) {
    ctx.fillStyle = C.WHITE;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.HAIR; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    // food
    const pulse = 6 + Math.sin(now / 150) * 1.5;
    ctx.beginPath();
    ctx.arc((food.x + 0.5) * T, (food.y + 0.5) * T, pulse, 0, Math.PI * 2);
    ctx.fillStyle = C.ACID; ctx.fill();
    ctx.strokeStyle = C.INK; ctx.lineWidth = 1.5; ctx.stroke();

    // snake
    snake.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? C.INK : (i % 2 ? C.DEEP : C.INK);
      const inset = i === 0 ? 2 : 3;
      rr(s.x * T + inset, s.y * T + inset, T - inset * 2, T - inset * 2, 6);
      ctx.fill();
      if (i === 0) { // eyes on the head, facing travel direction
        const cx = (s.x + 0.5) * T, cy = (s.y + 0.5) * T;
        const ox = dir.y !== 0 ? 4 : 0, oy = dir.x !== 0 ? 4 : 0;
        const fx = dir.x * 3, fy = dir.y * 3;
        ctx.fillStyle = C.ACID;
        ctx.beginPath(); ctx.arc(cx + fx - ox, cy + fy - oy, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + fx + ox, cy + fy + oy, 2, 0, Math.PI * 2); ctx.fill();
      }
    });

    if (state === 'ready') overlay([
      ['SNAKE.EXE', 26, -28, true],
      ['CLICK TO START', 14, 6, true],
      ['ARROWS / WASD — SWIPE ON MOBILE', 11, 30, false],
    ]);
    if (state === 'over') overlay([
      ['GAME OVER', 26, -28, true],
      [`SCORE ${score} — LENGTH ${snake.length}`, 14, 6, true],
      ['CLICK TO RESTART', 11, 30, false],
    ]);

    hud(score, 'LEN ' + snake.length);
  }

  const DIRS = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
    left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  };

  return {
    reset() { init(); state = 'ready'; },
    update, draw,
    playing: () => state === 'playing',
    tap() { if (state !== 'playing') start(); },
    key(n) {
      if (!(n in DIRS)) return false;
      if (state !== 'playing') { start(); return true; }
      const d = DIRS[n];
      if (d.x !== -dir.x || d.y !== -dir.y) nextDir = d;
      return true;
    },
  };
});
