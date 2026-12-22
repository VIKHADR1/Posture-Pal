# Posture Pal

> A gentle desk-side posture companion. Your camera stays on your device.

![Posture Pal demo placeholder](docs/posture-pal-demo.gif)

The animated Pal, calibration flow, posture scoring, history, and PWA install flow are planned for later build stages. **Stage 1** provides the Vite + TypeScript app shell, a live mirrored camera preview, and an on-device MediaPipe Pose Landmarker Lite skeleton overlay.

## What works in Stage 1

- Start and stop the webcam from the preview screen.
- Load MediaPipe Pose Landmarker Lite and detect one person at up to 3 frames per second.
- Draw the nose, ears, and shoulders on a mirrored canvas overlay.
- Prefer the GPU delegate and retry with CPU if GPU initialization fails.
- Show friendly errors for blocked permission, missing camera, camera-in-use, and model-load failures.
- Switch between light and dark themes; layout adapts to mobile screens.

## How detection works

The browser downloads the MediaPipe WASM runtime and the lightweight pose model on first use. Pose inference then runs locally in the browser; this stage only renders landmarks and does not yet score posture. A front-facing camera preview is mirrored for a familiar view, and the detected landmarks are mirrored with it.

## Privacy model

Camera access is requested only after you press **Start camera**. Video frames are passed directly to the on-device pose model; they are not recorded, stored, or uploaded by this app. Stopping the camera releases its media tracks. The first run needs an internet connection to fetch the WASM runtime and model; no user video is sent to those hosts. No account or backend is used.

## Run locally

Use Node.js 20 or newer and npm:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Browser camera access requires `localhost` or HTTPS. To create and preview a production build:

```sh
npm run build
npm run preview
```

## Free deployment

This is a static Vite site and can be hosted free on Vercel, Cloudflare Pages, or GitHub Pages:

1. Import the repository into your hosting provider.
2. Set the build command to `npm run build`.
3. Set the output directory to `dist`.
4. Deploy over HTTPS so browsers can grant camera access.

For GitHub Pages, the Vite base path may need to match the repository name before deploying to a project page.

## Known limitations

Pose tracking quality depends on lighting, camera angle, and having the head and shoulders visible. Strong backlighting, glasses, hats, or occlusion may reduce landmark confidence. Stage 1 is a preview and landmark-overlay demo, not a medical device or finished posture coach.

## Roadmap

1. Camera preview and pose landmarks (current).
2. Pure posture metrics, personal calibration, scoring, smoothing, and state-machine tests.
3. Live calibration and posture-state tracking.
4. Pixel-art Pal, nudges, and optional notifications.
5. Local aggregated statistics, dashboard, chart, and settings.
6. PWA, pause/privacy lifecycle, accessible error and recovery states.
7. Documentation polish and free-host deployment validation.
