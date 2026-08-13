/* BRICKS.EXE — breakout */
ARCADE.register('bricks', (api) => {
  const { W, H, C, overlay, hud, rr } = api;

  const PW = 76, PH = 10, PY = H - 26, BR = 6;
  let paddle, ball, bricks, lives, score, state, launchAt, speed;

  function buildBricks() {
    bricks = [];
    const cols = 9, rows = 5, bw = 44, bh = 16, gap = 6;
    const ox = (W - (cols * bw + (cols - 1) * gap)) / 2, oy = 44;
    const rowColors = [C.DEEP, C.INK, C.BLUE3, C.DEEP, C.INK];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const acid = Math.random() < 0.1;
      bricks.push({
        x: ox + c * (bw + gap), y: oy + r * (bh + gap), w: bw, h: bh,
        color: acid ? C.ACID : rowColors[r], val: acid ? 50 : 10, acid,
      });
    }
  }

  function serve(now) {
    ball = { x: paddle.x + PW / 2, y: PY - BR - 1, vx: 0, vy: 0, stuck: true };
    launchAt = (now || performance.now()) + 900;
    speed = 4.0;
  }

  function launch() {
    if (!ball.stuck) return;
    ball.stuck = false;
    const a = (-0.75 + Math.random() * 0.5) * Math.PI / 2 - Math.PI / 2; // upward cone
    ball.vx = Math.cos(a) * speed; ball.vy = Math.sin(a) * speed;
    if (Math.abs(ball.vx) < 1.2) ball.vx = ball.vx < 0 ? -1.2 : 1.2;
  }

  function newGame(now) {
    paddle = { x: W / 2 - PW / 2 };
    buildBricks();
    lives = 3; score = 0; state = 'playing';
    serve(now);
  }

  function update(dt, now) {
    if (state !== 'playing') return;
    const s = dt / 16.667;

    if (ball.stuck) {
      ball.x = paddle.x + PW / 2; ball.y = PY - BR - 1;
      if (now >= launchAt) launch();
      return;
    }

    ball.x += ball.vx * s; ball.y += ball.vy * s;

    if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx); }
    if (ball.x > W - BR) { ball.x = W - BR; ball.vx = -Math.abs(ball.vx); }
    if (ball.y < BR) { ball.y = BR; ball.vy = Math.abs(ball.vy); }

    // paddle
    if (ball.vy > 0 && ball.y + BR >= PY && ball.y + BR <= PY + PH + 6 &&
        ball.x >= paddle.x - BR && ball.x <= paddle.x + PW + BR) {
      const hit = (ball.x - (paddle.x + PW / 2)) / (PW / 2); // -1..1
      const sp = Math.min(7, Math.hypot(ball.vx, ball.vy) * 1.02);
      const a = hit * (Math.PI / 3); // deflect up to 60° off vertical
      ball.vx = sp * Math.sin(a);
      ball.vy = -Math.abs(sp * Math.cos(a));
      ball.y = PY - BR;
    }

    // bricks
    for (const b of bricks) {
      if (b.dead) continue;
      if (ball.x + BR > b.x && ball.x - BR < b.x + b.w &&
          ball.y + BR > b.y && ball.y - BR < b.y + b.h) {
        b.dead = true; score += b.val;
        const px = Math.min(ball.x + BR - b.x, b.x + b.w - (ball.x - BR));
        const py = Math.min(ball.y + BR - b.y, b.y + b.h - (ball.y - BR));
        if (px < py) ball.vx = ball.x < b.x + b.w / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
        else ball.vy = ball.y < b.y + b.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
        break;
      }
    }
    if (bricks.every((b) => b.dead)) { state = 'win'; return; }

    // missed
    if (ball.y > H + BR) {
      lives--;
      if (lives <= 0) state = 'over';
      else serve(now);
    }
  }

  function draw(ctx, now) {
    ctx.fillStyle = C.WHITE;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.HAIR; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    bricks.forEach((b) => {
      if (b.dead) return;
      rr(b.x, b.y, b.w, b.h, 4);
      ctx.fillStyle = b.color; ctx.fill();
      if (b.acid) { ctx.strokeStyle = C.INK; ctx.lineWidth = 1.5; ctx.stroke(); }
    });

    rr(paddle.x, PY, PW, PH, 5);
    ctx.fillStyle = C.INK; ctx.fill();

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BR, 0, Math.PI * 2);
    ctx.fillStyle = C.ACID; ctx.fill();
    ctx.strokeStyle = C.INK; ctx.lineWidth = 1.5; ctx.stroke();

    if (state === 'ready') overlay([
      ['BRICKS.EXE', 26, -28, true],
      ['CLICK TO START', 14, 6, true],
      ['MOUSE / ARROWS TO MOVE — SWIPE ON MOBILE', 11, 30, false],
    ]);
    if (state === 'over') overlay([
      ['GAME OVER', 26, -28, true],
      [`SCORE ${score}`, 14, 6, true],
      ['CLICK TO RESTART', 11, 30, false],
    ]);
    if (state === 'win') overlay([
      ['WALL CLEARED ●', 26, -28, true],
      [`SCORE ${score}`, 14, 6, true],
      ['CLICK TO PLAY AGAIN', 11, 30, false],
    ]);

    hud(score, '● '.repeat(Math.max(0, lives)).trim());
  }

  function movePaddle(dx) {
    paddle.x = Math.max(4, Math.min(W - PW - 4, paddle.x + dx));
  }

  return {
    reset() {
      paddle = { x: W / 2 - PW / 2 };
      buildBricks(); lives = 3; score = 0; state = 'ready';
      serve();
    },
    update, draw,
    playing: () => state === 'playing',
    tap() {
      if (state !== 'playing') newGame();
      else if (ball.stuck) launch();
    },
    key(n) {
      if (n === 'left') { if (state !== 'playing') newGame(); movePaddle(-30); return true; }
      if (n === 'right') { if (state !== 'playing') newGame(); movePaddle(30); return true; }
      if (n === 'action') {
        if (state !== 'playing') newGame();
        else if (ball.stuck) launch();
        return true;
      }
      return false;
    },
    pointer(x) {
      if (state === 'playing') paddle.x = Math.max(4, Math.min(W - PW - 4, x - PW / 2));
    },
  };
});
