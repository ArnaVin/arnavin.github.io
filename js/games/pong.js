/* PONG.EXE — first to 7 vs the machine */
ARCADE.register('pong', (api) => {
  const { W, H, C, overlay, hud, rr } = api;

  const PW = 10, PH = 64, MARGIN = 16, WIN = 7, BR = 6;
  let pl, ai, ball, state, plScore, aiScore, serveAt, serveDir;

  function resetRound(now) {
    ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    serveAt = (now || performance.now()) + 800;
  }

  function serve() {
    const a = (Math.random() * 0.5 - 0.25) * Math.PI; // shallow angle
    const sp = 4.2;
    ball.vx = Math.cos(a) * sp * serveDir;
    ball.vy = Math.sin(a) * sp;
  }

  function newGame(now) {
    pl = { y: H / 2 - PH / 2 };
    ai = { y: H / 2 - PH / 2 };
    plScore = 0; aiScore = 0; serveDir = 1;
    state = 'playing';
    resetRound(now);
  }

  function paddleBounce(paddleY, fromLeft) {
    const hit = (ball.y - (paddleY + PH / 2)) / (PH / 2); // -1..1
    const sp = Math.min(8, Math.hypot(ball.vx, ball.vy) * 1.05);
    const a = hit * (Math.PI / 3.2);
    ball.vx = (fromLeft ? 1 : -1) * Math.abs(sp * Math.cos(a));
    ball.vy = sp * Math.sin(a);
  }

  function update(dt, now) {
    if (state !== 'playing') return;
    const s = dt / 16.667;

    if (ball.vx === 0 && ball.vy === 0 && now >= serveAt) serve();

    ball.x += ball.vx * s; ball.y += ball.vy * s;

    if (ball.y < BR) { ball.y = BR; ball.vy = Math.abs(ball.vy); }
    if (ball.y > H - BR) { ball.y = H - BR; ball.vy = -Math.abs(ball.vy); }

    // AI tracks with capped speed and a small dead zone
    const target = ball.y - PH / 2;
    const diff = target - ai.y;
    if (Math.abs(diff) > 8) ai.y += Math.sign(diff) * Math.min(Math.abs(diff), 2.9 * s);
    ai.y = Math.max(4, Math.min(H - PH - 4, ai.y));

    // player paddle
    if (ball.vx < 0 && ball.x - BR <= MARGIN + PW && ball.x - BR >= MARGIN - 8 &&
        ball.y >= pl.y - BR && ball.y <= pl.y + PH + BR) {
      ball.x = MARGIN + PW + BR;
      paddleBounce(pl.y, true);
    }
    // AI paddle
    const aiX = W - MARGIN - PW;
    if (ball.vx > 0 && ball.x + BR >= aiX && ball.x + BR <= aiX + PW + 8 &&
        ball.y >= ai.y - BR && ball.y <= ai.y + PH + BR) {
      ball.x = aiX - BR;
      paddleBounce(ai.y, false);
    }

    // scoring
    if (ball.x < -BR) { aiScore++; serveDir = -1; after(now); }
    if (ball.x > W + BR) { plScore++; serveDir = 1; after(now); }
  }

  function after(now) {
    if (plScore >= WIN) state = 'win';
    else if (aiScore >= WIN) state = 'over';
    else resetRound(now);
  }

  function draw(ctx, now) {
    ctx.fillStyle = C.WHITE;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.HAIR; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    // center line
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 8); ctx.lineTo(W / 2, H - 8);
    ctx.strokeStyle = C.HAIR; ctx.lineWidth = 2; ctx.stroke();
    ctx.setLineDash([]);

    // score, big and faint behind play
    ctx.font = '700 44px "Courier Prime", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,41,222,.18)';
    ctx.fillText(plScore, W / 2 - 60, 60);
    ctx.fillText(aiScore, W / 2 + 60, 60);

    rr(MARGIN, pl.y, PW, PH, 4); ctx.fillStyle = C.INK; ctx.fill();
    rr(W - MARGIN - PW, ai.y, PW, PH, 4); ctx.fillStyle = C.DEEP; ctx.fill();

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BR, 0, Math.PI * 2);
    ctx.fillStyle = C.ACID; ctx.fill();
    ctx.strokeStyle = C.INK; ctx.lineWidth = 1.5; ctx.stroke();

    if (state === 'ready') overlay([
      ['PONG.EXE', 26, -28, true],
      ['CLICK TO START — FIRST TO 7', 14, 6, true],
      ['MOUSE / ARROWS TO MOVE', 11, 30, false],
    ]);
    if (state === 'over') overlay([
      ['THE MACHINE WINS', 26, -28, true],
      [`${plScore} — ${aiScore}`, 14, 6, true],
      ['CLICK FOR A REMATCH', 11, 30, false],
    ]);
    if (state === 'win') overlay([
      ['YOU BEAT THE MACHINE ●', 26, -28, true],
      [`${plScore} — ${aiScore}`, 14, 6, true],
      ['CLICK TO PLAY AGAIN', 11, 30, false],
    ]);

    hud(plScore, 'AI ' + aiScore);
  }

  function movePl(dy) {
    pl.y = Math.max(4, Math.min(H - PH - 4, pl.y + dy));
  }

  return {
    reset() {
      pl = { y: H / 2 - PH / 2 }; ai = { y: H / 2 - PH / 2 };
      plScore = 0; aiScore = 0; serveDir = 1; state = 'ready';
      resetRound();
    },
    update, draw,
    playing: () => state === 'playing',
    tap() { if (state !== 'playing') newGame(); },
    key(n) {
      if (n === 'up') { if (state !== 'playing') newGame(); movePl(-26); return true; }
      if (n === 'down') { if (state !== 'playing') newGame(); movePl(26); return true; }
      if (n === 'action') { if (state !== 'playing') { newGame(); return true; } }
      return false;
    },
    pointer(x, y) {
      if (state === 'playing') pl.y = Math.max(4, Math.min(H - PH - 4, y - PH / 2));
    },
  };
});
