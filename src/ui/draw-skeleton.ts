import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

const POINTS = {
  nose: 0,
  leftEar: 7,
  rightEar: 8,
  leftShoulder: 11,
  rightShoulder: 12,
} as const;

export function drawSkeleton(
  canvas: HTMLCanvasElement,
  landmarks: NormalizedLandmark[] | undefined,
): void {
  const context = canvas.getContext("2d");
  if (!context) return;

  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = window.devicePixelRatio || 1;
  const width = Math.round(bounds.width * pixelRatio);
  const height = Math.round(bounds.height * pixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.clearRect(0, 0, width, height);
  if (!landmarks?.length) return;

  context.save();
  context.scale(pixelRatio, pixelRatio);
  const positions = Object.fromEntries(
    Object.entries(POINTS).map(([name, index]) => [name, landmarks[index]]),
  ) as Record<keyof typeof POINTS, NormalizedLandmark | undefined>;

  const drawLine = (
    start: NormalizedLandmark | undefined,
    end: NormalizedLandmark | undefined,
    color: string,
  ) => {
    if (!visible(start) || !visible(end)) return;
    context.beginPath();
    context.moveTo(start.x * bounds.width, start.y * bounds.height);
    context.lineTo(end.x * bounds.width, end.y * bounds.height);
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.lineCap = "round";
    context.stroke();
  };
  const drawPoint = (point: NormalizedLandmark | undefined, color: string, radius = 4) => {
    if (!visible(point)) return;
    context.beginPath();
    context.arc(point.x * bounds.width, point.y * bounds.height, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
    context.strokeStyle = "rgba(255,255,255,.92)";
    context.lineWidth = 1.5;
    context.stroke();
  };

  drawLine(positions.leftShoulder, positions.rightShoulder, "rgba(244, 154, 118, .9)");
  drawLine(positions.leftEar, positions.rightEar, "rgba(244, 154, 118, .72)");
  drawLine(positions.leftEar, positions.leftShoulder, "rgba(214, 233, 182, .9)");
  drawLine(positions.rightEar, positions.rightShoulder, "rgba(214, 233, 182, .9)");
  drawLine(positions.nose, positions.leftEar, "rgba(255, 255, 255, .52)");
  drawLine(positions.nose, positions.rightEar, "rgba(255, 255, 255, .52)");

  drawPoint(positions.leftShoulder, "#f49a76", 4.5);
  drawPoint(positions.rightShoulder, "#f49a76", 4.5);
  drawPoint(positions.leftEar, "#d6e9b6");
  drawPoint(positions.rightEar, "#d6e9b6");
  drawPoint(positions.nose, "#fff", 3);
  context.restore();
}

function visible(point: NormalizedLandmark | undefined): point is NormalizedLandmark {
  return Boolean(point && (point.visibility ?? 1) >= 0.45);
}
