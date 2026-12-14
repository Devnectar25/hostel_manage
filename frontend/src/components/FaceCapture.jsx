// Camera with an oval guide. Walks the person through `steps` and captures each one automatically when it is done.
import { useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, SwitchCamera } from 'lucide-react';
import { FACE } from '../../../shared/face.js';
import { grab, loadFace, measure, openCamera, toJpeg } from '../lib/face.js';
import { haptic } from '../lib/native.js';
import { Button, Note, cx } from './ui.jsx';

/**
 * steps: [{ key, text, ok(measure), why(measure), hold }] — `hold` is how many good frames in a row before capturing;
 * `why` says what to change when the face is clear but the step is not yet done.
 * onDone([{ key, image }]) with JPEG data URLs. `deadline` (ms) stops a check that took too long. `facing` picks the camera.
 */
export function FaceCapture({ steps, onDone, deadline, facing: startFacing = 'user', canSwitch }) {
  const video = useRef(null); const [facing, setFacing] = useState(startFacing); const [state, setState] = useState('starting'); const [error, setError] = useState(null);
  const [at, setAt] = useState(0); const [hint, setHint] = useState(''); const [good, setGood] = useState(false); const [run, setRun] = useState(0);

  useEffect(() => {
    let gone = false; let stream = null; setState('starting'); setError(null);
    (async () => {
      try {
        const models = loadFace(); models.catch(() => {}); // loads while the camera starts
        stream = await openCamera(facing); if (gone) return;
        video.current.srcObject = stream; await video.current.play().catch(() => {});
        setState('loading'); await models; if (!gone) setState('running');
      } catch (e) { if (!gone) { setError(e.message); setState('error'); } }
    })();
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing, run]);

  useEffect(() => {
    if (state !== 'running') return undefined;
    let stop = false; let streak = 0; let i = 0; const frames = []; setAt(0);
    const tick = async () => {
      if (stop) return;
      if (deadline && Date.now() > deadline) { setError('That took too long. Start again.'); setState('error'); return; }
      const v = video.current; if (!v?.videoWidth) { setTimeout(tick, 120); return; }
      const canvas = grab(v); let m;
      try { m = await measure(canvas); } catch { setTimeout(tick, 200); return; }
      if (stop) return;
      const step = steps[i];
      const problem = m.faces === 0 ? 'Bring your face into the oval' : m.faces > 1 ? 'Only one face should be in view' : m.unclear ? 'Hold still' : m.share < FACE.MIN_FACE_SHARE ? 'Move closer' : '';
      const ok = !problem && step.ok(m);
      // A clear face that is not yet right is told what to change, instead of waiting with no hint.
      setHint(problem || (ok ? '' : step.why?.(m) ?? '')); setGood(ok); streak = ok ? streak + 1 : 0;
      if (streak >= (step.hold ?? 2)) {
        frames.push({ key: step.key, image: toJpeg(canvas) }); haptic(); streak = 0; i += 1; setAt(i);
        if (i >= steps.length) { stop = true; setState('done'); onDone(frames); return; }
        setTimeout(tick, 300); return; // a short gap, so each picture is a little different
      }
      setTimeout(tick, 40);
    };
    tick();
    return () => { stop = true; };
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = steps[Math.min(at, steps.length - 1)];
  if (state === 'error') {
    return <div className="space-y-4"><Note tone="warn" title="The face check could not continue">{error}</Note><Button icon={RefreshCw} onClick={() => setRun((n) => n + 1)}>Try again</Button></div>;
  }
  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-3xl bg-black">
        <video ref={video} playsInline muted autoPlay className={cx('size-full object-cover', facing === 'user' && '-scale-x-100')} />
        <div aria-hidden className={cx('pointer-events-none absolute top-1/2 left-1/2 h-[68%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] shadow-[0_0_0_9999px_rgb(0_0_0/0.5)] ring-4 transition-colors', good ? 'ring-good' : 'ring-white/70')} />
        {state !== 'running' && state !== 'done' && <div className="absolute inset-0 grid place-items-center bg-black/40 text-center text-sm font-medium text-white"><span className="flex items-center gap-2"><Camera className="size-5 animate-pulse" aria-hidden />{state === 'starting' ? 'Starting the camera…' : 'Getting the face check ready…'}</span></div>}
        {canSwitch && <button type="button" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} aria-label="Switch camera" className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-black/50 text-white"><SwitchCamera className="size-5" aria-hidden /></button>}
      </div>
      <div className="text-center" aria-live="polite">
        <p className="text-lg font-semibold">{state === 'done' ? 'Done' : step.text}</p>
        <p className={cx('min-h-6 text-sm', hint ? 'text-warn' : 'text-soft')}>{state === 'running' ? hint || 'Hold the phone at eye level, in good light.' : ''}</p>
      </div>
      <ol className="flex justify-center gap-2" aria-label={`Step ${Math.min(at + 1, steps.length)} of ${steps.length}`}>
        {steps.map((s, i) => <li key={s.key} className={cx('grid size-7 place-items-center rounded-full text-xs font-semibold', i < at ? 'bg-good text-surface' : i === at ? 'bg-brand text-on-brand' : 'bg-sunken text-soft')}>{i < at ? <Check className="size-4" aria-hidden /> : i + 1}</li>)}
      </ol>
    </div>
  );
}
