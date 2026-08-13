# Portfolio

Personal portfolio site for Arnav Taya — static HTML/CSS/JS, no build step, no dependencies (fonts load from Google Fonts).

## Structure

```
index.html            # page markup
css/style.css         # all styles (theme variables at the top)
js/main.js            # scroll-reveal animation
js/arcade.js          # arcade shell: canvas, tabs, HUD, per-game high scores
js/games/             # cartridges: pacman.js, snake.js, bricks.js, pong.js
demo/                 # DriveSight live demo page (viewer + exported clip data)
drivesight/           # DriveSight source (PyTorch) — meant for its own repo
PROJECTS.md           # build spec for the flagship project
```

The resume and transcript PDFs in this folder are private working documents —
they are gitignored and intentionally NOT linked from the site (the resume gets
tailored per application instead; the transcript contains personal identifiers).

Note: `drivesight/` is the project source and will move to its own repo — the
site itself only needs `demo/` (the exported clip is static JS, no backend).
If deploying this folder to GitHub Pages, exclude `drivesight/.venv` and any
`node_modules` (see `.gitignore`).

## Preview locally

```bash
python3 -m http.server 4173
# open http://localhost:4173
```

## Deploy to GitHub Pages (free)

1. Create a repo named `<your-username>.github.io` on GitHub (this makes the site live at `https://<your-username>.github.io/`). Any other repo name works too — the site just lives at `https://<your-username>.github.io/<repo-name>/` instead.
2. Push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial portfolio"
   git branch -M main
   git remote add origin git@github.com:<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Source: Deploy from a branch → main / (root) → Save.**
4. The site is live within a minute or two.

## Customizing

Content lives in `index.html`; it's fully populated with real experience, education, and research from the resume. As the flagship projects (see `PROJECTS.md`) get built, point each project card's link at its live demo/repo — they currently link to the GitHub profile.

Theme colors are CSS variables at the top of `css/style.css` (`--paper`, `--ink`, `--acid`, etc.).
