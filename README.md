# Posture Pal

[Download Posture Pal for Windows](https://vikhadr1.github.io/Posture-Pal/) · [Release notes and installer](https://github.com/VIKHADR1/Posture-Pal/releases/tag/v0.1.0)

Pal is a desktop fox who notices when you slouch, cheers when you straighten up, and naps when you leave. The Windows x64 beta is unsigned. Windows may display a warning about the publisher.

## Getting started

1. Install PosturePal-Setup.exe on a Windows x64 PC.
2. Open Posture Pal and click **Start camera**. Keep your head and shoulders visible and sit comfortably upright for five seconds while Pal calibrates.
3. Click **Keep Pal on top**. Drag the fox anywhere on your desktop or click to pet him. Keep the main app running for reminders.
4. Open Settings to recalibrate, enable notifications or snooze for 15, 30 or 60 minutes. Snoozing releases the camera.

## Privacy and limitations

The desktop app downloads MediaPipe runtime files and a pose model from jsDelivr and Google. Internet access is needed for model loading. Video stays on your device. Detection runs locally at up to three frames per second. Calibration stays in memory. The debug sample button explicitly exports landmark coordinates to a local JSON file.

Lighting and camera angle affect detection. Posture scores are estimates. The public website only offers a download and a preview of Pal. It never requests camera access.

## Development

Use Node.js 22 and npm. Run `npm ci` and `npm ci --prefix desktop` from the repository root.

- `npm run desktop` builds the desktop renderer from desktop.html and launches Electron.
- `npm run package:win` builds the x64 NSIS installer at desktop/dist/PosturePal-Setup.exe.
- `npm test` runs the posture, motion and input tests.
- `npm run dev` previews the download page. `npm run build` produces the static site in dist/.

The desktop build lives in desktop/app/ and is excluded from the public site. For a new version, update the version numbers and release URLs, test the packaged app, upload the installer and checksum to GitHub Releases, and publish the contents of dist/ to the gh-pages branch.
