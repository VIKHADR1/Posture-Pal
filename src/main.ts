import type { PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import { closeCamera, openCamera, CameraError } from "./vision/camera";
import { PoseTracker } from "./vision/pose-tracker";
import { drawSkeleton } from "./ui/draw-skeleton";
import "./style.css";

const video = getElement<HTMLVideoElement>("camera-video");
const canvas = getElement<HTMLCanvasElement>("pose-overlay");
const cameraStage = getElement<HTMLDivElement>("camera-stage");
const placeholder = getElement<HTMLDivElement>("camera-placeholder");
const cameraButton = getElement<HTMLButtonElement>("camera-button");
const errorMessage = getElement<HTMLParagraphElement>("error-message");
const status = getElement<HTMLSpanElement>("live-status");
const statusLabel = getElement<HTMLSpanElement>("status-label");
const loading = getElement<HTMLDivElement>("camera-loading");
const loadingLabel = getElement<HTMLSpanElement>("loading-label");
const themeToggle = getElement<HTMLButtonElement>("theme-toggle");
const toast = getElement<HTMLDivElement>("toast");
const tracker = new PoseTracker();

let stream: MediaStream | null = null;
let isStarting = false;
let toastTimer: number | undefined;

cameraButton.addEventListener("click", () => {
  if (stream) {
    stopSession();
  } else {
    void startSession();
  }
});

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
  isStarting = true;
  errorMessage.hidden = true;
  loading.hidden = false;
  loadingLabel.textContent = "Warming up your camera…";
  cameraButton.disabled = true;

  try {
    stream = await openCamera(video);
    placeholder.hidden = true;
    cameraStage.classList.add("is-live");
    setStatus("loading", "Loading pose model");
    loadingLabel.textContent = "Loading your private, on-device pose model…";

    await tracker.initialize();
    if (!stream) return;

    loading.hidden = true;
    setStatus("live", "Live preview");
    cameraButton.innerHTML = `
      <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
      <span>Stop camera</span>`;
    tracker.start(video, handlePose, handlePoseError, 3);
    showToast("Nice and easy — find a comfy frame.");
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

function handlePose(result: PoseLandmarkerResult): void {
  drawSkeleton(canvas, result.landmarks[0]);
  const hasPose = Boolean(result.landmarks[0]?.length);
  setStatus(hasPose ? "live" : "searching", hasPose ? "Person in frame" : "Looking for you");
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
  tracker.stop();
  closeCamera(video, stream);
  stream = null;
  drawSkeleton(canvas, undefined);
  cameraStage.classList.remove("is-live");
  placeholder.hidden = false;
  loading.hidden = true;
  cameraButton.innerHTML = `
    <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 10l4.6-3a1 1 0 0 1 1.5.9v8.2a1 1 0 0 1-1.5.9L15 14M4 7h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" /></svg>
    <span>Start camera</span>`;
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
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
}

function showToast(message: string): void {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3600);
}

window.addEventListener("beforeunload", () => {
  stopSession();
  tracker.close();
});
