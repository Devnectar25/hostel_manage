import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Note } from './ui.jsx';

/** Reads QR codes from the camera. The same code is ignored for three seconds. */
export function Scanner({ onCode }) {
  const video = useRef(null); const handler = useRef(onCode); handler.current = onCode; const [error, setError] = useState(false);
  useEffect(() => {
    let stream; let timer; let gone = false; const seen = { code: '', at: 0 }; const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const look = () => {
      const v = video.current;
      if (v?.videoWidth) {
        const k = Math.min(1, 640 / v.videoWidth); canvas.width = v.videoWidth * k; canvas.height = v.videoHeight * k; ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const hit = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        if (hit?.data && (hit.data !== seen.code || Date.now() - seen.at > 3000)) { seen.code = hit.data; seen.at = Date.now(); navigator.vibrate?.(80); handler.current(hit.data); }
      }
      timer = setTimeout(look, 200);
    };
    (navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' } }) ?? Promise.reject(new Error('No camera'))).then((s) => { if (gone) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; video.current.srcObject = s; look(); }).catch(() => setError(true));
    return () => { gone = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  if (error) return <Note tone="warn">The camera is not available. Allow camera access, or type the code below.</Note>;
  return <div className="relative overflow-hidden rounded-xl bg-black"><video ref={video} autoPlay playsInline muted className="aspect-square w-full object-cover sm:aspect-video" /><span aria-hidden className="absolute inset-0 m-auto size-44 rounded-2xl border-4 border-white/85" /></div>;
}
