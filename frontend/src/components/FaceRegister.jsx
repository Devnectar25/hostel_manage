// Staff register (or re-register) a resident's face in person: consent, three straight-on samples, then the server checks them.
import { useState } from 'react';
import { ScanFace, ShieldCheck } from 'lucide-react';
import { SAMPLES, sampleOk, straightHint } from '../../../shared/face.js';
import { api } from '../lib/api.js';
import { haptic } from '../lib/native.js';
import { toast } from '../lib/toast.js';
import { FaceCapture } from './FaceCapture.jsx';
import { Button, Dialog, Note, Segmented } from './ui.jsx';

const STEPS = SAMPLES.map((s) => ({ key: s.kind, text: s.text, ok: (m) => sampleOk(s.kind, m), why: straightHint, hold: 3 }));

export function FaceRegister({ resident, update, onClose, onDone }) {
  const [stage, setStage] = useState('consent'); const [consent, setConsent] = useState(false); const [mode, setMode] = useState('replace'); const [reason, setReason] = useState('');
  const [error, setError] = useState(null); const [attempt, setAttempt] = useState(0);
  const send = async (frames) => {
    setStage('saving'); setError(null);
    try {
      const body = { resident_id: resident.id, consent: true, samples: frames.map((f) => ({ kind: f.key, image: f.image })), ...(update ? { mode, reason } : {}) };
      const r = await api.post(update ? '/face/reregister' : '/face/register', body);
      haptic('success'); toast(r.message); onDone?.(); onClose();
    } catch (e) { haptic('error'); setError(e.message); setStage('capture'); setAttempt((n) => n + 1); }
  };
  const ready = consent && (!update || reason.trim().length >= 5);
  return (
    <Dialog title={update ? `Update face: ${resident.name}` : `Register face: ${resident.name}`} onClose={onClose}
      footer={stage === 'consent' ? <><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon={ScanFace} disabled={!ready} onClick={() => setStage('capture')}>Start camera</Button></> : <Button onClick={onClose}>Cancel</Button>}>
      {stage === 'consent' && (
        <div className="space-y-4">
          <Note tone="info" title="How face data is kept">The resident's face is stored as an encrypted template made from three pictures, never as a photo. It is used only to check them in, and it is deleted when they leave or ask for it.</Note>
          {update && (
            <div className="space-y-3">
              <Segmented full label="How to update" value={mode} onChange={setMode} options={[{ value: 'replace', label: 'Replace the old samples' }, { value: 'add', label: 'Add to them' }]} />
              <label className="block"><span className="mb-1.5 block font-medium">Reason</span><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: new glasses, beard, failed checks" maxLength={200} /></label>
            </div>
          )}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-3.5">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-(--brand)" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span><span className="flex items-center gap-1.5 font-medium"><ShieldCheck className="size-4 text-good" aria-hidden />{resident.name} is here in person and agrees</span><span className="text-sm text-soft">I have checked who they are and explained how their face data is used.</span></span>
          </label>
        </div>
      )}
      {stage === 'capture' && (
        <div className="space-y-4">
          {error && <Note tone="bad" title="Not saved">{error}</Note>}
          <FaceCapture key={attempt} steps={STEPS} onDone={send} facing="environment" canSwitch />
          <p className="text-center text-sm text-soft">Point the camera at {resident.name}. Each picture is taken automatically once they are in position.</p>
        </div>
      )}
      {stage === 'saving' && <p className="py-10 text-center font-medium text-soft">Checking the pictures…</p>}
    </Dialog>
  );
}
