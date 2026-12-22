import "./meadow";
import type {
  NormalizedLandmark,
  PoseLandmarkerResult,
} from "@mediapipe/tasks-vision";
import {
  buildBaseline,
  computeMetrics,
  PostureStateMachine,
  scorePosture,
  type PoseLandmark,
  type PostureBaseline,
  type PostureMetrics,
  type PostureState,
} from "./core/posture";
import { closeCamera, openCamera, CameraError } from "./vision/camera";
import { PoseTracker } from "./vision/pose-tracker";
import { drawSkeleton } from "./ui/draw-skeleton";
import { PalRenderer, type PalState } from "./ui/pal";
import { PalPictureInPicture } from "./ui/pip-pal";
import "./style.css";

const video = getElement<HTMLVideoElement>("camera-video");
const canvas = getElement<HTMLCanvasElement>("pose-overlay");
const cameraStage = getElement<HTMLDivElement>("camera-stage");
const placeholder = getElement<HTMLDivElement>("camera-placeholder");
const cameraButton = getElement<HTMLButtonElement>("camera-button");
const recalibrateButton = getElement<HTMLButtonElement>("recalibrate-button");
const recordButton = getElement<HTMLButtonElement>("record-button");
const snoozeButton = getElement<HTMLButtonElement>("snooze-button");
const snoozeDuration = getElement<HTMLSelectElement>("snooze-duration");
const notificationButton = getElement<HTMLButtonElement>("notification-button");
const debugToggle = getElement<HTMLButtonElement>("debug-toggle");
const debugReadout = getElement<HTMLDivElement>("debug-readout");
const errorMessage = getElement<HTMLParagraphElement>("error-message");
const status = getElement<HTMLSpanElement>("live-status");
const statusLabel = getElement<HTMLSpanElement>("status-label");
const loading = getElement<HTMLDivElement>("camera-loading");
const loadingLabel = getElement<HTMLSpanElement>("loading-label");
const trackingPanel = getElement<HTMLElement>("tracking-panel");
const trackingTitle = getElement<HTMLHeadingElement>("tracking-title");
const trackingHint = getElement<HTMLParagraphElement>("tracking-hint");
const countdownLabel = getElement<HTMLSpanElement>("calibration-countdown");
const currentScoreLabel = getElement<HTMLElement>("current-score");
const smoothedScoreLabel = getElement<HTMLElement>("smoothed-score");
const postureStateLabel = getElement<HTMLElement>("posture-state");
const stateDurationLabel = getElement<HTMLElement>("state-duration");
const recordStatus = getElement<HTMLParagraphElement>("record-status");
const palStage = getElement<HTMLDivElement>("pal-stage");
const palMessage = getElement<HTMLParagraphElement>("pal-message");
const popoutButton = getElement<HTMLButtonElement>("popout-button");
const themeToggle = getElement<HTMLButtonElement>("theme-toggle");
const toast = getElement<HTMLDivElement>("toast");
const tracker = new PoseTracker();
const pal = new PalRenderer(getElement<HTMLCanvasElement>("pal-canvas"));
const popout = new PalPictureInPicture((isOpen) => {
  popoutButton.querySelector("span")!.textContent = isOpen ? "Close floating Pal" : "Keep Pal on top";
  popoutButton.setAttribute("aria-pressed", String(isOpen));
});
const calibrationDurationMs = 5_000;
const sampleRecordingDurationMs = 3_000;
const nudgeCooldownMs = 5 * 60_000;
const nudgeMessages = [
  "Sit up straight with me!",
  "Psst, time to sit tall!",
  "Can we straighten up a little?",
];

let stream: MediaStream | null = null;
let isStarting = false;
let toastTimer: number | undefined;
let snoozeTimer: number | undefined;
let baseline: PostureBaseline | null = null;
let stateMachine: PostureStateMachine | null = null;
let sessionMode: "idle" | "calibrating" | "monitoring" | "snoozed" = "idle";
let calibrationStartedAt = 0;
let calibrationSamples: PostureMetrics[] = [];
let currentState: PostureState = "GOOD";
let currentStateStartedAt = 0;
let recalibrateOnStart = false;
let debugVisible = false;
let notificationsEnabled = false;
let popoutOpening = false;
let currentPalState: PalState = "happy";
let lastNudgeAt = Number.NEGATIVE_INFINITY;
let lastNudgeMessage = "";
let sampleRecording: {
  startedAt: number;
  frames: Array<{ elapsedMs: number; landmarks: PoseLandmark[] }>;
} | null = null;

const settings = document.querySelector("dialog")!;
getElement("settings").onclick = () => settings.showModal();
getElement("pet").onclick = () => pal.pet();
for (const button of [recalibrateButton, snoozeButton]) {
  button.addEventListener("click", () => settings.close());
}
video.addEventListener("resize",resizeOverlay);
window.addEventListener("pagehide", () => popout.close());

cameraButton.addEventListener("click", () => {
  if (sessionMode === "snoozed") {
    void startSession();
    return;
  }
  if (stream) {
    stopSession();
  } else {
    void startSession();
  }
});

recalibrateButton.addEventListener("click", () => {
  if (isStarting) return;
  if (!stream) {
    recalibrateOnStart = true;
    void startSession();
    return;
  }
  beginCalibration();
});

recordButton.addEventListener("click", startSampleRecording);
snoozeButton.addEventListener("click", snoozeSession);
notificationButton.addEventListener("click", () => void toggleNotifications());
popoutButton.addEventListener("click", () => void togglePalPopout());
debugToggle.addEventListener("click", toggleDebugReadout);
themeToggle.addEventListener("click", toggleTheme);
window.addEventListener("resize", resizeOverlay);
video.addEventListener("loadedmetadata", resizeOverlay);
window.addEventListener("pagehide", stopSession);

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing required interface element: #${id}`);
  return element as T;
}

async function startSession(): Promise<void> {
  if (isStarting || stream) return;
  clearSnoozeTimer();
  isStarting = true;
  errorMessage.hidden = true;
  loading.hidden = false;
  loadingLabel.textContent = "Warming up your camera…";
  cameraButton.disabled = true;

  try {
    stream = await openCamera(video);
    status.hidden = false;
    placeholder.hidden = true;
    cameraStage.classList.add("is-live");
    setStatus("loading", "Loading pose model");
    loadingLabel.textContent = "Loading your private, on-device pose model…";

    await tracker.initialize();
    if (!stream) return;

    loading.hidden = true;
    trackingPanel.hidden = false;
    recordButton.disabled = false;
    snoozeButton.disabled = false;
    cameraButton.innerHTML = `
      <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
      <span>Stop camera</span>`;
    if (recalibrateOnStart || !baseline) {
      recalibrateOnStart = false;
      beginCalibration();
    } else {
      beginMonitoring();
    }
    tracker.start(video, handlePose, handlePoseError, 3);
  } catch (error) {
    stopSession();
    errorMessage.textContent =
      error instanceof CameraError
        ? error.message
        : "The pose model couldn't load. Check your connection and try again.";
    errorMessage.hidden = false;
    setStatus("error", "Couldn’t start");
  } finally {
    isStarting = false;
    cameraButton.disabled = false;
    if (!stream) loading.hidden = true;
  }
}

function beginCalibration(): void {
  sessionMode = "calibrating";
  calibrationStartedAt = performance.now();
  calibrationSamples = [];
  stateMachine = null;
  setPalState("happy");
  setPalMessage("Sit tall for five seconds!");
  trackingPanel.hidden = false;
  countdownLabel.hidden = false;
  countdownLabel.textContent = "5";
  trackingTitle.textContent = "Sit comfortably upright";
  trackingHint.textContent =
    "Hold your natural, comfortable posture while we learn your baseline.";
  currentScoreLabel.textContent = "—";
  smoothedScoreLabel.textContent = "—";
  postureStateLabel.textContent = "CALIBRATING";
  stateDurationLabel.textContent = "0s";
  setStatus("loading", "Calibration starting");
  showToast("Sit comfortably upright for five seconds.");
}

function beginMonitoring(): void {
  if (!baseline) {
    beginCalibration();
    return;
  }
  sessionMode = "monitoring";
  stateMachine = new PostureStateMachine();
  currentState = "GOOD";
  currentStateStartedAt = performance.now();
  countdownLabel.hidden = true;
  trackingTitle.textContent = "Posture check-in";
  trackingHint.textContent = "Your baseline is ready. Scores are estimates, not medical advice.";
  postureStateLabel.textContent = currentState;
  stateDurationLabel.textContent = "0s";
  setStatus("live", "Posture tracking");
  setPalMessage("Looking good!");
  setPalState("happy");
}

function handlePose(result: PoseLandmarkerResult): void {
  const landmarks = result.landmarks[0];
  drawSkeleton(canvas, landmarks);
  const timestamp = performance.now();
  captureSampleFrame(landmarks, timestamp);

  if (sessionMode === "calibrating") {
    updateCalibration(landmarks, timestamp);
  } else if (sessionMode === "monitoring") {
    updateMonitoring(landmarks, timestamp);
  } else {
    const hasPose = Boolean(landmarks?.length);
    setStatus(hasPose ? "live" : "searching", hasPose ? "Person in frame" : "Looking for you");
  }
}

function updateCalibration(
  landmarks: NormalizedLandmark[] | undefined,
  timestamp: number,
): void {
  const metrics = landmarks ? computeMetrics(landmarks) : null;
  if (metrics) calibrationSamples.push(metrics);
  setPalState(metrics ? "happy" : "sleepy");
  setPalMessage(metrics ? "Sit tall for five seconds!" : "Where did you go?");

  const elapsed = timestamp - calibrationStartedAt;
  const secondsRemaining = Math.max(
    0,
    Math.ceil((calibrationDurationMs - elapsed) / 1_000),
  );
  countdownLabel.textContent = String(secondsRemaining);
  setStatus("loading", `Calibrating · ${secondsRemaining}s`);

  if (elapsed < calibrationDurationMs) return;
  if (calibrationSamples.length < 3) {
    calibrationStartedAt = timestamp;
    calibrationSamples = [];
    showToast("I couldn't see your ears and shoulders clearly. Adjust your frame and try again.");
    return;
  }

  baseline = buildBaseline(calibrationSamples);
  beginMonitoring();
  updateMonitoring(landmarks, timestamp);
  showToast(`Baseline ready · averaged ${baseline.sampleCount} pose samples.`);
}

function updateMonitoring(
  landmarks: NormalizedLandmark[] | undefined,
  timestamp: number,
): void {
  if (!baseline || !stateMachine) return;
  const metrics = landmarks ? computeMetrics(landmarks) : null;
  const score = metrics ? scorePosture(metrics, baseline) : null;
  const snapshot = stateMachine.update(score, timestamp);

  currentScoreLabel.textContent = score === null ? "—" : String(score);
  smoothedScoreLabel.textContent =
    snapshot.smoothedScore === null
      ? "—"
      : String(Math.round(snapshot.smoothedScore));
  if (snapshot.state !== currentState) {
    const previousState = currentState;
    currentState = snapshot.state;
    currentStateStartedAt = timestamp;
    setPalForPosture(snapshot.state);
    if (snapshot.state === "SLOUCHING") {
      setPalMessage("Please sit up straight!");
    } else if (snapshot.state === "GOOD") {
      setPalMessage(previousState === "SLOUCHING" ? "That's it! Nice work!" : "Welcome back!");
    } else {
      setPalMessage("Zzz... I'll be here.");
    }
  }
  postureStateLabel.textContent = snapshot.state;
  stateDurationLabel.textContent = `${Math.floor(
    Math.max(0, timestamp - currentStateStartedAt) / 1_000,
  )}s`;

  const isMissing = snapshot.state === "AWAY" || snapshot.state === "SLEEPY";
  setStatus(isMissing ? "searching" : "live", statusText(snapshot.state));
  if (
    snapshot.nudgeDue &&
    timestamp - lastNudgeAt >= nudgeCooldownMs
  ) {
    deliverNudge(timestamp);
  }
}

function statusText(state: PostureState): string {
  switch (state) {
    case "GOOD":
      return "Posture looking good";
    case "SLOUCHING":
      return "Slouch detected";
    case "AWAY":
      return "Looking for you";
    case "SLEEPY":
      return "You stepped away";
  }
}

function deliverNudge(timestamp: number): void {
  const choices = nudgeMessages.filter((message) => message !== lastNudgeMessage);
  const message = choices[Math.floor(Math.random() * choices.length)] ?? nudgeMessages[0];
  lastNudgeAt = timestamp;
  lastNudgeMessage = message;
  setPalMessage(message);
  showToast(message);

  if (!notificationsEnabled || !("Notification" in window)) return;
  try {
    new Notification("Posture Pal", {
      body: message,
      tag: "posture-pal-nudge",
    });
  } catch {
    notificationsEnabled = false;
    updateNotificationButton();
    showToast("In-page nudges are still on, but your browser notification could not be shown.");
  }
}

function setPalForPosture(state: PostureState): void {
  const palState: PalState =
    state === "SLOUCHING"
      ? "slouching"
      : state === "AWAY" || state === "SLEEPY"
        ? "sleepy"
        : "happy";
  setPalState(palState);
}

function setPalState(state: PalState): void {
  if (currentPalState === state) return;
  currentPalState = state;
  palStage.dataset.state = state;
  pal.setState(state);
  popout.setState(state, palMessage.textContent ?? "");
}

function setPalMessage(message: string): void {
  if (palMessage.textContent === message) return;
  palMessage.textContent = message;
  popout.setState(currentPalState, message);
}

async function togglePalPopout(): Promise<void> {
  if (popout.isOpen) {
    popout.close();
    return;
  }
  if (popoutOpening) return;

  popoutOpening = true;
  popoutButton.disabled = true;
  try {
    await popout.open(
      currentPalState,
      palMessage.textContent ?? "",
      document.documentElement.dataset.theme === "dark" ? "dark" : "light",
    );
  } catch (error) {
    // Errors from the companion window have a different Error prototype.
    console.error("Floating Pal failed to open", error);
    const reason = error && typeof error === "object" && "message" in error
      ? String(error.message)
      : String(error ?? "");
    showToast(reason || "Restart Posture Pal to reconnect the floating window.");
  } finally {
    popoutOpening = false;
    popoutButton.disabled = false;
  }
}

function toggleDebugReadout(): void {
  debugVisible = !debugVisible;
  debugReadout.hidden = !debugVisible;
  debugToggle.setAttribute("aria-expanded", String(debugVisible));
  debugToggle.textContent = debugVisible ? "Hide debug" : "Show debug";
}

async function toggleNotifications(): Promise<void> {
  if (notificationsEnabled) {
    notificationsEnabled = false;
    updateNotificationButton();
    showToast("Browser notifications are off. In-page nudges will still appear.");
    return;
  }
  if (!("Notification" in window)) {
    showToast("This browser doesn't support web notifications. In-page nudges still work.");
    return;
  }

  try {
    const permission =
      Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    if (permission === "granted") {
      notificationsEnabled = true;
      updateNotificationButton();
      showToast("Browser notifications are on.");
    } else {
      showToast(
        permission === "denied"
          ? "Notifications are blocked in browser settings. In-page nudges still work."
          : "Notifications weren't enabled. In-page nudges still work.",
      );
    }
  } catch {
    showToast("Could not request notification permission. In-page nudges still work.");
  }
}

function updateNotificationButton(): void {
  notificationButton.setAttribute("aria-pressed", String(notificationsEnabled));
  notificationButton.textContent = notificationsEnabled
    ? "Notifications on · turn off"
    : "Enable notifications";
}

function snoozeSession(): void {
  if (!stream || isStarting) return;
  const minutes = Number(snoozeDuration.value);
  if (![15, 30, 60].includes(minutes)) {
    showToast("Choose a snooze duration of 15, 30, or 60 minutes.");
    return;
  }

  tracker.stop();
  closeCamera(video, stream);
  stream = null;
  sessionMode = "snoozed";
  sampleRecording = null;
  cameraStage.classList.remove("is-live");
  status.hidden = true;
  placeholder.hidden = false;
  recordButton.disabled = true;
  snoozeButton.disabled = true;
  recordStatus.hidden = true;
  cameraButton.innerHTML = `
    <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
    <span>Resume now</span>`;
  trackingTitle.textContent = "Your Pal is snoozing";
  trackingHint.textContent = "Camera and detection are paused. Your baseline stays in memory.";
  currentScoreLabel.textContent = "—";
  smoothedScoreLabel.textContent = "—";
  postureStateLabel.textContent = "SNOOZED";
  stateDurationLabel.textContent = `${minutes} min`;
  countdownLabel.hidden = false;
  countdownLabel.textContent = `${minutes}m`;
  setStatus("idle", `Snoozed · ${minutes} min`);
  setPalState("snoozed");
  setPalMessage("Time for a little nap.");

  snoozeTimer = window.setTimeout(() => {
    snoozeTimer = undefined;
    sessionMode = "idle";
    setPalMessage("Welcome back. Let's find a comfy posture.");
    void startSession();
  }, minutes * 60_000);
}

function clearSnoozeTimer(): void {
  if (snoozeTimer !== undefined) {
    window.clearTimeout(snoozeTimer);
    snoozeTimer = undefined;
  }
}

function startSampleRecording(): void {
  if (!stream || sampleRecording) return;
  sampleRecording = { startedAt: performance.now(), frames: [] };
  recordButton.disabled = true;
  recordStatus.hidden = false;
  recordStatus.textContent = "Recording landmark samples for 3 seconds…";
}

function captureSampleFrame(
  landmarks: NormalizedLandmark[] | undefined,
  timestamp: number,
): void {
  if (!sampleRecording) return;
  const elapsedMs = Math.round(timestamp - sampleRecording.startedAt);
  sampleRecording.frames.push({
    elapsedMs,
    landmarks: (landmarks ?? []).map(toPlainLandmark),
  });
  if (elapsedMs < sampleRecordingDurationMs) return;

  const recording = sampleRecording;
  sampleRecording = null;
  downloadRecording(recording);
  recordStatus.textContent = `Downloaded ${recording.frames.length} landmark frames.`;
  recordButton.disabled = false;
}

function toPlainLandmark(point: NormalizedLandmark): PoseLandmark {
  return {
    x: point.x,
    y: point.y,
    ...(point.visibility === undefined ? {} : { visibility: point.visibility }),
  };
}

function downloadRecording(recording: {
  frames: Array<{ elapsedMs: number; landmarks: PoseLandmark[] }>;
}): void {
  const payload = {
    format: "posture-pal-landmark-sample-v1",
    capturedAt: new Date().toISOString(),
    durationMs: sampleRecordingDurationMs,
    frames: recording.frames,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `posture-pal-landmarks-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function handlePoseError(error: unknown): void {
  stopSession();
  errorMessage.textContent =
    error instanceof Error
      ? `Pose detection stopped: ${error.message}`
      : "Pose detection stopped unexpectedly. Please try again.";
  errorMessage.hidden = false;
  setStatus("error", "Tracking paused");
}

function stopSession(): void {
  clearSnoozeTimer();
  tracker.stop();
  closeCamera(video, stream);
  stream = null;
  sessionMode = "idle";
  sampleRecording = null;
  drawSkeleton(canvas, undefined);
  status.hidden = true;
  cameraStage.classList.remove("is-live");
  placeholder.hidden = false;
  loading.hidden = true;
  trackingPanel.hidden = true;
  recordButton.disabled = true;
  snoozeButton.disabled = true;
  recordStatus.hidden = true;
  countdownLabel.hidden = true;
  setPalState("happy");
  cameraButton.innerHTML = `
    <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 10l4.6-3a1 1 0 0 1 1.5.9v8.2a1 1 0 0 1-1.5.9L15 14M4 7h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" /></svg>
    <span>Start camera</span>`;
  setPalMessage("Ready when you are!");
  setStatus("idle", "Camera off");
}

function setStatus(state: string, label: string): void {
  status.dataset.state = state;
  statusLabel.textContent = label;
}

function resizeOverlay(): void {
  drawSkeleton(canvas, undefined);
}

function toggleTheme(): void {
  const isDark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  popout.setTheme(isDark ? "dark" : "light");
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
}

function showToast(message: string): void {
  toast.textContent = message;
  if (toast.showPopover) toast.showPopover();
  else toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (toast.hidePopover) toast.hidePopover();
    else toast.hidden = true;
  }, 3_600);
}

window.addEventListener("beforeunload", () => {
  stopSession();
  tracker.close();
});
