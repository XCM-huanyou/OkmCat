# 💙 OK Cat (OkmCat)

<p align="center">
  <a href="./README.md">🇨🇳 简体中文</a> &nbsp;|&nbsp;
  <strong>🇺🇸 English</strong> &nbsp;|&nbsp;
</p>

A desktop typing pet featuring the **OK Blue Cat** living in the corner of your screen: it slaps the keys as you type, watches your cursor, smiles with closed happy eyes when idle, and opens its big cartoon eyes when you wiggle the mouse fast.

Built with **Tauri v2 (native Rust global input hooks) + a dual Three.js 3D / Canvas 2D engine** — transparent, always-on-top, and lightweight, for Windows / macOS / Linux / Android.

## ✨ Features

- **💙 OK Blue Cat by default**: signature ∩-shaped happy closed eyes, curved eyebrows, forehead patch & twin dots — eyes pop open (white sclera + blue pupils) when curious or grumpy
- **✨ 3D / 🎨 2D dual engines**: volumetric 3D figurine look or classic hand-drawn 2D, switchable from the context menu
- **⌨️ Tech-blue keyboard & mouse**: 65% compact / 108 full-size layouts, cat-facing or viewer-facing orientation, key-press animations & highlights
- **🐾 Tail key-patting**: smart third-hand, custom key picking, edge zone, or sway-only — click keys directly to assign the tail
- **🙈 Password privacy guard**: detects OS password fields, closes the cat's eyes and hides every keycap instantly
- **📺 OBS transparent source**: `obs.html` with URL params for mode / breed / layout / scale
- **🖱️ Desktop comforts**: always-on-top, click-through lock (Alt to unlock), 20%–150% scaling, autostart, in-app updates, per-pixel transparency fallback for Win7

## 🚀 Development

Requirements: Node.js 18+; the desktop build also needs a Rust toolchain (rustup).

```bash
npm install
npm run dev          # Browser preview at http://localhost:1420 (interact with page-local input)
npm run tauri:dev    # Desktop app (global hooks, transparent window, tray menu)
npm run tauri:build  # Build installers
```

Other entry points:

- `obs.html` — OBS browser source with `?mode=2d|3d&breed=okcat&layout=65|108&orient=cat|viewer&scale=0.2-2.0`
- `menu.html` — standalone settings window
- `website/` — product site (`npx vite --config vite.web.config.ts`)

## 🎨 Brand Icons

- Master artwork: `src-tauri/icons/source-artwork.png` (OK Cat typing on the keyboard, rendered by the app's own engine via `icon-render.html`)
- Regenerate every icon (desktop / website / Android):

```bash
python scripts/build-brand-assets.py
```

## 📄 License

[MIT License](./LICENSE)
