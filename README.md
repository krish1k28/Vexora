# Vexora Ultra-3D Portal

A 31-game 3D Web Arcade Portal built with **TypeScript** and **Three.js**, featuring **Blocky Drift Speedway** (flagship 3D coastal racer + 3D Track Builder), **Bastion Vanguard TD 3D**, **Asteroids Blitz 3D**, **Apex Drift Rally 3D**, 3D Board Classics, full mobile touch support, and the **Vexora AI** companion.

## Highlights

- **31 3D Games**: Racing, Action, Retro 3D, Board & Strategy, and Tower Defense.
- **Mobile-First Controls**:
  - **Single Unified Virtual Joystick** in **Blocky Drift Speedway** & **Apex Drift Rally 3D** (push up = gas, down = brake/reverse, left/right = analog steer) + compact Drift / Nitro / Item buttons.
  - **360° Virtual Thumbstick + Fire/Shield** in **Asteroids Blitz 3D** and **Pixel Dungeon Dash 3D**, plus touch/tap/drag/gamepad controls across all 31 games.
- **Mobile Performance**: Adaptive DPR scaling, shadows disabled on mobile, zero-allocation instanced particles, throttled HUD updates, and automatic GPU resource cleanup on game switch.
- **Vexora AI Companion**: Works out-of-the-box offline, or connect your own browser API key for **Google Gemini** (`gemini-2.0-flash`, `gemini-1.5-flash`, `gemini-1.5-pro`), **OpenAI** (`gpt-4o-mini`, `gpt-4o`), **Anthropic** (`claude-3-5-haiku-latest`, `claude-3-5-sonnet-latest`), **Groq**, or **OpenRouter**.

## Publish on GitHub Pages (Zero Build Step Required)

`index.html`, `dist/bundle.js`, and `assets/` are already bundled and ready to serve statically:

1. Create a new GitHub repository and upload/push all files from this folder.
2. In your repository on GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, select **GitHub Actions** (uses the included `.github/workflows/pages.yml`) — or select **Deploy from a branch** → `main` / `(root)`.
4. Wait ~30 seconds and open your live `https://<username>.github.io/<repo>/` URL!

> **Note on Vexora AI API Keys:** Built-in sandboxed previews block external `fetch()` calls via CSP, so Vexora AI automatically uses its built-in offline engine there. Once hosted on **GitHub Pages** or run locally, your saved API key connects directly to Gemini, OpenAI, Anthropic, Groq, or OpenRouter from your browser.

## Local Development

```bash
# Serve immediately (no build required)
npx serve .

# Or install dev dependencies to modify TypeScript sources & rebuild
npm install
npm run typecheck
npm run build
```
