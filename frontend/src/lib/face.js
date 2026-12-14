// Live face guidance in the browser and the app. It only helps the person line up and captures the right moments;
// the server measures the captured pictures again and makes every decision.
import { eyeOpenness, headTurn } from '../../../shared/face.js';

let human = null; let loading = null;
/** Loads the detector, mesh and iris models once, from this site (public/models/face). */
export async function loadFace() {
  if (human) return human;
  loading ??= (async () => {
    const { Human } = await import('@vladmandic/human');
    const config = {
      modelBasePath: '/models/face/', debug: false, cacheSensitivity: 0, filter: { enabled: false },
      face: { enabled: true, detector: { rotation: true, maxDetected: 3, minConfidence: 0.4, return: false }, mesh: { enabled: true }, iris: { enabled: false }, description: { enabled: false }, emotion: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false }, attention: { enabled: false } },
      body: { enabled: false }, hand: { enabled: false }, object: { enabled: false }, gesture: { enabled: false }, segmentation: { enabled: false },
    };
    // WebGL is fast on phones; the plain CPU backend is a slow but dependable fallback.
    for (const backend of ['humangl', 'webgl', 'cpu']) {
      try { const h = new Human({ ...config, backend }); await h.load(); await h.warmup(); human = h; return h; } catch { /* try the next one */ }
    }
    throw new Error('Face check-in cannot run on this device. Ask the warden to mark you.');
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

/** Starts loading the models early (on a screen that leads to a face check), so the check itself opens quickly. */
export const preloadFace = () => { loadFace().catch(() => {}); };

/** Measures one canvas frame: how many faces, and for one face its size, head turn and eye openness. */
export async function measure(canvas) {
  const h = await loadFace(); const res = await h.detect(canvas);
  const faces = (res.face ?? []).filter((f) => (f.score ?? 0) >= 0.5);
  if (faces.length !== 1) return { faces: faces.length };
  const f = faces[0]; const mesh = f.mesh ?? [];
  if (mesh.length < 468) return { faces: 1, unclear: true };
  return { faces: 1, share: f.box[2] / canvas.width, turn: headTurn(mesh), eyes: eyeOpenness(mesh) };
}

/** Opens the front camera. Errors carry a message a person can act on. */
export async function openCamera(facing = 'user') {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This device has no camera the app can use.');
  try {
    return await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
  } catch (e) {
    if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') throw new Error('Camera access is turned off. Allow the camera for this app in your phone settings, then try again.');
    if (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError') throw new Error('No camera was found on this device.');
    if (e?.name === 'NotReadableError') throw new Error('The camera is being used by another app. Close it and try again.');
    throw new Error('The camera could not be opened.');
  }
}

/** Copies the current video frame onto a canvas, unmirrored, at most 720 px wide. */
export function grab(video, canvas = document.createElement('canvas')) {
  const k = Math.min(1, 720 / video.videoWidth); canvas.width = Math.round(video.videoWidth * k); canvas.height = Math.round(video.videoHeight * k);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height); return canvas;
}
/** The canvas as a JPEG data URL for upload. */
export const toJpeg = (canvas) => canvas.toDataURL('image/jpeg', 0.9);
