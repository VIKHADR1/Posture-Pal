export type CameraFailure =
  | "permission-denied"
  | "no-camera"
  | "camera-busy"
  | "camera-unavailable";

export class CameraError extends Error {
  constructor(
    public readonly reason: CameraFailure,
    message: string,
  ) {
    super(message);
    this.name = "CameraError";
  }
}

export async function openCamera(video: HTMLVideoElement): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError(
      "camera-unavailable",
      "This browser can't open a camera here. Try a current browser over HTTPS or localhost.",
    );
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
  } catch (error) {
    throw toCameraError(error);
  }

  video.srcObject = stream;
  try {
    await video.play();
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    throw toCameraError(error);
  }
  return stream;
}

export function closeCamera(video: HTMLVideoElement, stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
}

function toCameraError(error: unknown): CameraError {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return new CameraError(
      "permission-denied",
      "Camera access was blocked. Allow camera access in your browser settings, then try again.",
    );
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return new CameraError(
      "no-camera",
      "We couldn't find a camera. Connect one and give it another try.",
    );
  }
  if (name === "NotReadableError" || name === "AbortError") {
    return new CameraError(
      "camera-busy",
      "Your camera couldn't start. It may be in use by another app — close that app and retry.",
    );
  }
  return new CameraError(
    "camera-unavailable",
    "Something interrupted camera startup. Check your camera connection and try again.",
  );
}
