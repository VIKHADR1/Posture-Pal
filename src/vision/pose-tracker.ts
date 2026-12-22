import {
  FilesetResolver,
  PoseLandmarker,
  type PoseLandmarkerResult,
} from "@mediapipe/tasks-vision";

const TASKS_VERSION = "0.10.35";
const WASM_ROOT = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

export type PoseDelegate = "GPU" | "CPU";
export type PoseCallback = (result: PoseLandmarkerResult) => void;
export type PoseErrorCallback = (error: unknown) => void;

export class PoseTracker {
  private landmarker: PoseLandmarker | null = null;
  private intervalId: number | null = null;
  private lastVideoTime = -1;
  private disposed = false;

  async initialize(): Promise<void> {
    if (this.landmarker) return;
    try {
      this.landmarker = await this.createLandmarker("GPU");
    } catch {
      if (this.disposed) return;
      this.landmarker = await this.createLandmarker("CPU");
    }
  }

  start(
    video: HTMLVideoElement,
    callback: PoseCallback,
    onError: PoseErrorCallback,
    fps = 3,
  ): void {
    this.stop();
    if (!this.landmarker) throw new Error("Pose tracker has not been initialized.");

    const interval = Math.max(200, 1000 / fps);
    this.intervalId = window.setInterval(() => {
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.currentTime === this.lastVideoTime) {
        return;
      }
      this.lastVideoTime = video.currentTime;
      try {
        callback(this.landmarker!.detectForVideo(video, performance.now()));
      } catch (error) {
        this.stop();
        onError(error);
      }
    }, interval);
  }

  stop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.lastVideoTime = -1;
  }

  close(): void {
    this.disposed = true;
    this.stop();
    this.landmarker?.close();
    this.landmarker = null;
  }

  private async createLandmarker(delegate: PoseDelegate): Promise<PoseLandmarker> {
    const vision = await FilesetResolver.forVisionTasks(WASM_ROOT);
    return PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.55,
      minPosePresenceConfidence: 0.55,
      minTrackingConfidence: 0.5,
    });
  }
}
