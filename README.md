# CodeCircuit Academy

An offline Android app that teaches **Python**, **Rust** and **PyTorch ideas** from zero.
Short lessons, 3D pictures, a built-in code runner, and cheat sheets that play like a video.
No internet needed (except the optional "Run real Rust (online)" button).

## Get the APK on your phone
1. Open this repo on GitHub, tap the **Actions** tab.
2. Open the latest green run of **Android APK**.
3. Scroll down to **Artifacts** and download **CodeCircuit-Academy-debug-apk**.
4. Unzip it, open `app-debug.apk` on your phone and install it (allow "install unknown apps" if asked).

## For developers
`npm ci && npm run fetch-pyodide && npm run dev`
Checks: `npm run typecheck && npm test && npm run build`. See `CLAUDE.md` for the layout.
