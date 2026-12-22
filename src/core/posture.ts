export interface PoseLandmark {
  x: number;
  y: number;
  visibility?: number;
  presence?: number;
}

export interface PostureMetrics {
  earShoulderRatio: number;
  faceScale: number;
  headTiltDeg: number;
  shoulderTiltDeg: number;
}

export interface PostureBaseline extends PostureMetrics {
  sampleCount: number;
}

export type PostureState = "GOOD" | "SLOUCHING" | "AWAY" | "SLEEPY";

export interface StateMachineOptions {
  slouchDelayMs?: number;
  awayDelayMs?: number;
  smoothingWindowMs?: number;
}

export interface PostureSnapshot {
  state: PostureState;
  smoothedScore: number | null;
  slouchDurationMs: number;
  awayDurationMs: number;
  nudgeDue: boolean;
}

const REQUIRED_LANDMARKS = {
  leftEar: 7,
  rightEar: 8,
  leftShoulder: 11,
  rightShoulder: 12,
} as const;
const MIN_CONFIDENCE = 0.5;
const ENTER_SLOUCH_SCORE = 60;
const EXIT_SLOUCH_SCORE = 70;
const MIN_SENSITIVITY = 0.5;
const MAX_SENSITIVITY = 2;

export function computeMetrics(
  landmarks: readonly (PoseLandmark | null | undefined)[],
): PostureMetrics | null {
  const leftEar = landmarks[REQUIRED_LANDMARKS.leftEar];
  const rightEar = landmarks[REQUIRED_LANDMARKS.rightEar];
  const leftShoulder = landmarks[REQUIRED_LANDMARKS.leftShoulder];
  const rightShoulder = landmarks[REQUIRED_LANDMARKS.rightShoulder];
  const required = [leftEar, rightEar, leftShoulder, rightShoulder];

  if (
    required.some(
      (point) =>
        !point ||
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y) ||
        confidenceOf(point) < MIN_CONFIDENCE,
    )
  ) {
    return null;
  }

  // The guard above narrows this list at runtime; keeping the points named avoids landmark-index logic below.
  const earLeft = leftEar!;
  const earRight = rightEar!;
  const shoulderLeft = leftShoulder!;
  const shoulderRight = rightShoulder!;
  const shoulderWidth = distance(shoulderLeft, shoulderRight);
  if (shoulderWidth <= Number.EPSILON) return null;

  const earMidY = (earLeft.y + earRight.y) / 2;
  const shoulderMidY = (shoulderLeft.y + shoulderRight.y) / 2;
  const metrics = {
    earShoulderRatio: Math.abs(shoulderMidY - earMidY) / shoulderWidth,
    faceScale: shoulderWidth,
    headTiltDeg: lineAngle(earLeft, earRight),
    shoulderTiltDeg: lineAngle(shoulderLeft, shoulderRight),
  };

  return Object.values(metrics).every(Number.isFinite) ? metrics : null;
}

export function buildBaseline(
  samples: readonly PostureMetrics[],
): PostureBaseline {
  if (samples.length === 0) {
    throw new RangeError("At least one valid posture sample is required.");
  }
  if (samples.some((sample) => !isValidMetrics(sample))) {
    throw new RangeError("Baseline samples must contain finite, positive measurements.");
  }

  const totals = samples.reduce(
    (sum, sample) => ({
      earShoulderRatio: sum.earShoulderRatio + sample.earShoulderRatio,
      faceScale: sum.faceScale + sample.faceScale,
      headTiltDeg: sum.headTiltDeg + sample.headTiltDeg,
      shoulderTiltDeg: sum.shoulderTiltDeg + sample.shoulderTiltDeg,
    }),
    { earShoulderRatio: 0, faceScale: 0, headTiltDeg: 0, shoulderTiltDeg: 0 },
  );
  const count = samples.length;

  return {
    earShoulderRatio: totals.earShoulderRatio / count,
    faceScale: totals.faceScale / count,
    headTiltDeg: totals.headTiltDeg / count,
    shoulderTiltDeg: totals.shoulderTiltDeg / count,
    sampleCount: count,
  };
}

export function scorePosture(
  metrics: PostureMetrics,
  baseline: PostureBaseline,
  sensitivity = 1,
): number {
  if (!isValidMetrics(metrics) || !isValidMetrics(baseline)) {
    throw new RangeError("Posture metrics and baseline must be finite and positive.");
  }
  if (!Number.isFinite(sensitivity) || sensitivity <= 0) {
    throw new RangeError("Sensitivity must be a finite number greater than zero.");
  }

  const adjustedSensitivity = clamp(sensitivity, MIN_SENSITIVITY, MAX_SENSITIVITY);
  const ratioLoss = clamp(
    (baseline.earShoulderRatio - metrics.earShoulderRatio) /
      baseline.earShoulderRatio /
      0.4,
    0,
    1,
  );
  const scaleGrowth = clamp(
    (metrics.faceScale - baseline.faceScale) / baseline.faceScale / 0.25,
    0,
    1,
  );
  const headTiltLoss = clamp(
    angleDifference(metrics.headTiltDeg, baseline.headTiltDeg) / 25,
    0,
    1,
  );
  const shoulderTiltLoss = clamp(
    angleDifference(metrics.shoulderTiltDeg, baseline.shoulderTiltDeg) / 20,
    0,
    1,
  );

  const weightedDeviation =
    ratioLoss * 45 +
    scaleGrowth * 30 +
    headTiltLoss * 15 +
    shoulderTiltLoss * 10;

  return Math.round(clamp(100 - weightedDeviation * adjustedSensitivity, 0, 100));
}

export class PostureStateMachine {
  private readonly slouchDelayMs: number;
  private readonly awayDelayMs: number;
  private readonly smoothingWindowMs: number;
  private state: PostureState = "GOOD";
  private scores: Array<{ score: number; timestampMs: number }> = [];
  private slouchStartedAt: number | null = null;
  private awayStartedAt: number | null = null;
  private lastTimestamp: number | null = null;
  private nudgeSent = false;

  constructor(options: StateMachineOptions = {}) {
    this.slouchDelayMs = options.slouchDelayMs ?? 20_000;
    this.awayDelayMs = options.awayDelayMs ?? 30_000;
    this.smoothingWindowMs = options.smoothingWindowMs ?? 2_000;
    if (
      [this.slouchDelayMs, this.awayDelayMs, this.smoothingWindowMs].some(
        (duration) => !Number.isFinite(duration) || duration < 0,
      )
    ) {
      throw new RangeError("State machine durations must be finite and non-negative.");
    }
  }

  update(score: number | null, timestampMs: number): PostureSnapshot {
    if (!Number.isFinite(timestampMs) || timestampMs < 0) {
      throw new RangeError("Timestamp must be a finite, non-negative number.");
    }
    if (this.lastTimestamp !== null && timestampMs < this.lastTimestamp) {
      throw new RangeError("Timestamps must be monotonic.");
    }
    if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) {
      throw new RangeError("Score must be null or a number between 0 and 100.");
    }
    this.lastTimestamp = timestampMs;

    if (score === null) return this.updateAway(timestampMs);

    const wasAway = this.awayStartedAt !== null;
    this.awayStartedAt = null;
    if (wasAway) {
      this.scores = [];
      this.slouchStartedAt = null;
      this.nudgeSent = false;
      this.state = "GOOD";
    }

    this.scores.push({ score, timestampMs });
    const cutoff = timestampMs - this.smoothingWindowMs;
    this.scores = this.scores.filter((entry) => entry.timestampMs >= cutoff);
    const smoothedScore =
      this.scores.reduce((total, entry) => total + entry.score, 0) /
      this.scores.length;

    if (this.state === "SLOUCHING") {
      if (smoothedScore > EXIT_SLOUCH_SCORE) this.setState("GOOD", timestampMs);
    } else if (this.state !== "SLEEPY" && smoothedScore < ENTER_SLOUCH_SCORE) {
      this.setState("SLOUCHING", timestampMs);
    } else if (this.state === "SLEEPY") {
      this.setState("GOOD", timestampMs);
    }

    const slouchDurationMs =
      this.state === "SLOUCHING" && this.slouchStartedAt !== null
        ? timestampMs - this.slouchStartedAt
        : 0;
    const nudgeDue =
      this.state === "SLOUCHING" &&
      !this.nudgeSent &&
      slouchDurationMs > this.slouchDelayMs;
    if (nudgeDue) this.nudgeSent = true;

    return {
      state: this.state,
      smoothedScore,
      slouchDurationMs,
      awayDurationMs: 0,
      nudgeDue,
    };
  }

  private updateAway(timestampMs: number): PostureSnapshot {
    if (this.awayStartedAt === null) {
      this.awayStartedAt = timestampMs;
      this.scores = [];
      this.slouchStartedAt = null;
      this.nudgeSent = false;
      this.setState("AWAY", timestampMs);
    }

    const awayDurationMs = timestampMs - this.awayStartedAt;
    if (awayDurationMs > this.awayDelayMs) this.setState("SLEEPY", timestampMs);

    return {
      state: this.state,
      smoothedScore: null,
      slouchDurationMs: 0,
      awayDurationMs,
      nudgeDue: false,
    };
  }

  private setState(state: PostureState, timestampMs: number): void {
    if (this.state === state) return;
    this.state = state;
    this.slouchStartedAt = state === "SLOUCHING" ? timestampMs : null;
    if (state !== "SLOUCHING") this.nudgeSent = false;
  }
}

function confidenceOf(point: PoseLandmark): number {
  const values = [point.visibility, point.presence].filter(
    (value): value is number => value !== undefined,
  );
  if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) {
    return 0;
  }
  return values.length ? Math.min(...values) : 1;
}

function distance(a: PoseLandmark, b: PoseLandmark): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function lineAngle(a: PoseLandmark, b: PoseLandmark): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

function angleDifference(a: number, b: number): number {
  return Math.abs((((a - b + 90) % 180) + 180) % 180 - 90);
}

function isValidMetrics(value: PostureMetrics): boolean {
  return (
    Number.isFinite(value.earShoulderRatio) &&
    value.earShoulderRatio > 0 &&
    Number.isFinite(value.faceScale) &&
    value.faceScale > 0 &&
    Number.isFinite(value.headTiltDeg) &&
    Number.isFinite(value.shoulderTiltDeg)
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
