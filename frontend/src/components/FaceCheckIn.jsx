// Resident check-in with a live face check: the server sets random actions, checks the pictures, then attendance is marked.
import { useEffect, useRef, useState } from 'react';
import { CircleCheck, CircleX, RefreshCw } from 'lucide-react';
import { STEPS, stepDone, straightHint } from '../../../shared/face.js';
import { api, refresh } from '../lib/api.js';
import { preloadFace } from '../lib/face.js';
import { holdLive } from '../lib/live.js';
import { haptic } from '../lib/native.js';
import { position } from '../lib/position.js';
import { FaceCapture } from './FaceCapture.jsx';
import { Button, Dialog } from './ui.jsx';

const toSteps = (keys) => keys.map((k) => ({ key: k, text: STEPS[k] ?? STEPS.front, ok: (m) => stepDone(k, m), why: straightHint, hold: 2 }));

/**
 * Live face check, then location, then `send` (by default the roll-call check-in). `title` and `failed` name the
 * action for other uses, such as checking in or out at the gate.
 */
export function FaceCheckIn({ onClose: close, title = 'Check in with your face', failed = 'Not checked in', doing = 'check in', send = (p, id) => api.post('/attendance/check-in', { ...p, verification_id: id }) }) {
  useEffect(() => holdLive(), []); // the card holding this dialog must not reload away while it is open
  // The location is found while the face is checked, not after: a fresh GPS fix can take several seconds.
  const where = useRef(null);
  const [stage, setStage] = useState('starting'); const [challenge, setChallenge] = useState(null); const [result, setResult] = useState(null); const [run, setRun] = useState(0);
  useEffect(() => {
    let gone = false; setStage('starting'); setResult(null); preloadFace(); where.current = position(15_000);
    api.post('/face/challenge').then((c) => { if (!gone) { setChallenge(c); setStage('capture'); } }).catch((e) => { if (!gone) { setResult({ ok: false, text: e.message }); setStage('result'); } });
    return () => { gone = true; };
  }, [run]);
  const finish = async (frames) => {
    try {
      setStage('verifying');
      const v = await api.post('/face/verify', { challenge_id: challenge.id, frames: frames.map((f) => ({ step: f.key, image: f.image })) });
      setStage('locating'); const p = (await where.current) ?? (await position(10_000)); if (!p) throw new Error(`Allow location access to ${doing}`);
      const done = await send(p, v.verification_id);
      haptic('success'); setResult({ ok: true, text: done.message, similarity: v.similarity });
    } catch (e) { haptic('error'); setResult({ ok: false, text: e.message, left: e.body?.attempts_left }); }
    setStage('result');
  };
  // Refresh only when closing: the check-in card (and this dialog inside it) goes away once attendance is marked.
  const onClose = () => { if (result?.ok) refresh(); close(); };
  const busy = { starting: 'Starting the face check…', verifying: 'Checking your face…', locating: 'Checking your location…' }[stage];
  return (
    <Dialog title={title} onClose={onClose} footer={stage === 'result' ? <>{!result.ok && <Button icon={RefreshCw} onClick={() => setRun((n) => n + 1)}>Try again</Button>}<Button kind="primary" onClick={onClose}>{result.ok ? 'Done' : 'Close'}</Button></> : <Button onClick={onClose}>Cancel</Button>}>
      {stage === 'capture' && <FaceCapture steps={toSteps(challenge.steps)} onDone={finish} deadline={new Date(challenge.expires_at).getTime() - 5000} />}
      {busy && <p className="py-12 text-center font-medium text-soft" role="status">{busy}</p>}
      {stage === 'result' && (
        <div className="py-6 text-center" role="status">
          {result.ok ? <CircleCheck className="mx-auto size-16 text-good" aria-hidden /> : <CircleX className="mx-auto size-16 text-bad" aria-hidden />}
          <p className="mt-3 text-xl font-semibold">{result.ok ? 'Face matched' : failed}</p>
          <p className="mt-1 text-soft">{result.text}</p>
          {!result.ok && result.left != null && <p className="mt-2 text-sm text-soft">{result.left ? `${result.left} tries left in the next 15 minutes.` : 'No tries left for 15 minutes.'}</p>}
        </div>
      )}
    </Dialog>
  );
}
