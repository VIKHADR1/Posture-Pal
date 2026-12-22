# Posture Pal

> A gentle desk-side posture companion. Your camera stays on your device.

![Posture Pal demo placeholder](docs/posture-pal-demo.gif)

History and PWA install flow are planned for later build stages. **Stages 1–4** provide the Vite + TypeScript app shell, a live mirrored camera preview and MediaPipe Pose Landmarker Lite overlay, pure posture-scoring logic, in-memory calibration/monitoring, and the pixel-art Pal with delayed gentle nudges.

## What works

- Start and stop the webcam from the preview screen.
- Load MediaPipe Pose Landmarker Lite and detect one person at up to 3 frames per second.
- Draw the nose, ears, and shoulders on a mirrored canvas overlay.
- Prefer the GPU delegate and retry with CPU if GPU initialization fails.
- Show friendly errors for blocked permission, missing camera, camera-in-use, and model-load failures.
- Switch between light and dark themes; layout adapts to mobile screens.
- Pure `src/core/` posture metrics, baseline, scoring, state-machine timers, and daily-total aggregation, with Vitest coverage.
- Five-second upright calibration, 3 fps live scoring/state updates, always-available recalibration, and an explicit three-second landmark-sample download (landmarks only; no video).
- Pixel-art Pal states, in-page nudges after the slouch delay with a five-minute cooldown, opt-in browser notifications, 15/30/60-minute snoozes that release the camera, and a floating Picture-in-Picture Pal for supported browsers.

## How detection works

The browser downloads the MediaPipe WASM runtime and the lightweight pose model on first use. Pose inference runs locally in the browser. The pure core module extracts the ear-to-shoulder ratio, shoulder-width scale proxy, and head/shoulder tilt from sufficiently visible landmarks. `buildBaseline` averages calibration samples; `scorePosture` applies weighted deviations from that baseline, with sensitivity scaling those deviations. `PostureStateMachine` smooths scores over two seconds, enters slouch below 60 and recovers above 70, delays nudges, and moves through AWAY to SLEEPY when landmarks are missing. Stage 3 connects the core to the live camera feed; Stage 4 adds the Pal and delayed nudges.

The test fixtures are synthetic landmark coordinates because no fixture JSON was attached with the Stage 2 request. The **Record sample** control downloads explicitly requested landmark JSON only (no frames/images); use its captured frame coordinates to replace or add fixture examples. Calibration baselines remain in memory and are not persisted.

On current Chrome and Edge, click **Keep Pal on top** to open a floating Picture-in-Picture companion that remains above other tabs and windows. Keep the Posture Pal tab open and monitoring; the camera and pose model continue running there. The browser may throttle background tabs, and operating-system notification permission is required for an alert while you are working in another tab. Other browsers can still use the in-page Pal and opt-in notifications.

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
npm test
```

## Free deployment

This is a static Vite site and can be hosted free on Vercel, Cloudflare Pages, or GitHub Pages:

1. Import the repository into your hosting provider.
2. Set the build command to `npm run build`.
3. Set the output directory to `dist`.
4. Deploy over HTTPS so browsers can grant camera access.

For GitHub Pages, the Vite base path may need to match the repository name before deploying to a project page.

## Known limitations

Pose tracking quality depends on lighting, camera angle, and having the head and shoulders visible. Strong backlighting, glasses, hats, or occlusion may reduce landmark confidence. Posture scoring is an estimate, not a medical device or substitute for movement breaks.

## Roadmap

1. Camera preview and pose landmarks (complete).
2. Pure posture metrics, scoring, smoothing, state machine, and tests (complete).
3. Live calibration and posture-state tracking (complete).
4. Pixel-art Pal, nudges, notifications, and snooze (complete).
5. Local aggregated statistics, dashboard, chart, and settings.
6. PWA, pause/privacy lifecycle, accessible error and recovery states.
7. Documentation polish and free-host deployment validation.
