// Live view of the hostel's CCTV cameras. The app keeps only each camera's address (Cameras list, module "cameras");
// the picture goes straight from the camera, NVR or stream gateway to this screen and is not recorded here.
// Feeds that are scrolled off screen, or on a hidden tab, are stopped so they do not use data.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cctv, CctvOff, Expand, Plus, RotateCw, Settings2, ShieldAlert } from 'lucide-react';
import { CreateDialog } from '../components/Record.jsx';
import { HostelScene } from '../components/HostelScene.jsx';
import { Button, IconButton, Load, Note, PageHeader, Segmented, cx } from '../components/ui.jsx';
import { useApi } from '../lib/api.js';
import { humanize } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const LAYOUT = 'cameras:layout';
const GRID = { 1: 'grid-cols-1', 2: 'grid-cols-1 sm:grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3' };
/** A secure page cannot show an http:// camera: the browser blocks it before it is even asked for. */
const blockedHttp = (url) => window.location.protocol === 'https:' && /^http:\/\//i.test(url);
const fresh = (url) => `${url}${url.includes('?') ? '&' : '?'}_t=${Date.now()}`;
const clock = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** True while the element is at least partly on screen and the tab is in front. */
function useOnScreen(ref) {
  const [seen, setSeen] = useState(false); const [front, setFront] = useState(document.visibilityState === 'visible');
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '120px' }) : null;
    if (io) io.observe(el); else setSeen(true);
    const vis = () => setFront(document.visibilityState === 'visible'); document.addEventListener('visibilitychange', vis);
    return () => { io?.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, [ref]);
  return seen && front;
}

/** HLS video: the browser's own player where it has one (Safari, Android), hls.js elsewhere. */
function HlsFeed({ url, onState }) {
  const video = useRef(null);
  useEffect(() => {
    const v = video.current; let hls = null; let gone = false;
    onState('connecting');
    if (v.canPlayType('application/vnd.apple.mpegurl')) v.src = url;
    else {
      import('hls.js').then(({ default: Hls }) => {
        if (gone) return;
        if (!Hls.isSupported()) { onState('error'); return; }
        hls = new Hls({ lowLatencyMode: true, liveDurationInfinity: true, manifestLoadingMaxRetry: 2 });
        hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) onState('error'); });
        hls.loadSource(url); hls.attachMedia(v);
      }).catch(() => onState('error'));
    }
    v.play?.().catch(() => {});
    return () => { gone = true; hls?.destroy(); v.removeAttribute('src'); v.load(); };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  return <video ref={video} className="size-full object-contain" muted autoPlay playsInline onPlaying={() => onState('live')} onError={() => onState('error')} />;
}

/** MJPEG: one long image response that keeps sending frames. Clearing the src ends it. */
function MjpegFeed({ url, onState }) {
  const img = useRef(null); const alive = useRef(true);
  useEffect(() => {
    alive.current = true; onState('connecting');
    // Some browsers never fire "load" on an endless picture, so also watch for the first frame.
    const t = setInterval(() => { if (img.current?.naturalWidth) { onState('live'); clearInterval(t); } }, 500);
    const el = img.current;
    return () => { alive.current = false; clearInterval(t); el.removeAttribute('src'); el.src = 'data:,'; };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = (s) => () => { if (alive.current) onState(s); };
  return <img ref={img} src={url} alt="" className="size-full object-contain" onLoad={say('live')} onError={say('error')} />;
}

/** A still picture fetched again every few seconds. The next one loads off screen, so the picture never flickers. */
function SnapshotFeed({ url, every, onState }) {
  const [src, setSrc] = useState(null); const [at, setAt] = useState(null);
  useEffect(() => {
    let gone = false; let fails = 0; let timer = null; onState('connecting');
    const next = () => {
      const im = new Image();
      im.onload = () => { if (gone) return; fails = 0; setSrc(im.src); setAt(new Date()); onState('live'); timer = setTimeout(next, every * 1000); };
      im.onerror = () => { if (gone) return; fails += 1; if (fails >= 3) onState('error'); else timer = setTimeout(next, 2000); };
      im.src = fresh(url);
    };
    next();
    return () => { gone = true; clearTimeout(timer); };
  }, [url, every]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{src && <img src={src} alt="" className="size-full object-contain" />}{at && <span className="absolute right-2 bottom-2 rounded-md bg-black/55 px-1.5 py-0.5 text-xs text-white/90 num">{clock(at)}</span>}</>;
}

/**
 * The camera's own web player (an NVR viewer, or a gateway page such as go2rtc's stream.html). A page on this app's
 * own site gets no scripts: with both scripts and same-origin it could reach the signed-in app.
 */
const sameSite = (url) => { try { return new URL(url).origin === window.location.origin; } catch { return true; } };
const EmbedFeed = ({ url, onState }) => <iframe title="Camera" src={url} className="size-full border-0" allow="autoplay; fullscreen" referrerPolicy="no-referrer" sandbox={sameSite(url) ? '' : 'allow-scripts allow-same-origin'} onLoad={() => onState('live')} />;

const FEEDS = { hls: HlsFeed, mjpeg: MjpegFeed, snapshot: SnapshotFeed, embed: EmbedFeed };

/*
 * Sample feeds, shown until real cameras are added (or when they cannot be loaded), so the page shows what it
 * does. They are drawn from the hostel picture and always say SAMPLE, so nobody takes them for real CCTV.
 */
const SAMPLES = [
  // Crops of the hostel picture, all 16:9 like the tiles. `ground`: how far up the tile the pavement is, for the walker.
  { id: 'demo-1', name: 'Main gate', area: 'main gate', view: '310 724 320 180', ground: 7 },
  { id: 'demo-2', name: 'Front of building', area: 'outside', view: '120 280 700 394' },
  { id: 'demo-3', name: 'Cycle parking', area: 'parking', view: '500 745 320 180', ground: 18 },
  { id: 'demo-4', name: 'Rooftop', area: 'outside', view: '230 180 540 304' },
];
function SampleFeed({ cam, index }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const stamp = `${now.toLocaleDateString('en-GB')} ${now.toLocaleTimeString('en-GB')}`;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="cam-pan absolute inset-0" style={{ animationDelay: `${-index * 7}s` }}><HostelScene className="size-full saturate-[.55] contrast-[1.08]" view={cam.view} fit="xMidYMid meet" /></div>
      {cam.ground != null && (
        <div className="cam-walk pointer-events-none absolute left-0 h-[26%] w-full" style={{ bottom: `${cam.ground}%`, animationDelay: `${-index * 5}s` }} aria-hidden>
          <svg viewBox="0 0 20 44" className="h-full w-auto"><circle cx="10" cy="6" r="5" fill="#2a1d18" /><path d="M4 14h12l2 16h-4l-1 14h-3l-1-12-1 12H5L4 30H2z" fill="#3b4f6b" /></svg>
        </div>
      )}
      <div className="cam-vignette absolute inset-0" /><div className="cam-lines pointer-events-none absolute inset-0" />
      <span className="absolute top-2 right-2 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[11px] text-white/90">CAM {String(index + 1).padStart(2, '0')}</span>
      <span className="absolute bottom-2 left-2 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[11px] text-white/90 num">{stamp}</span>
      <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[11px] text-white/90"><span className="cam-blink size-2 rounded-full bg-red-500" aria-hidden />REC</span>
    </div>
  );
}
function SampleTile({ cam, index }) {
  const box = useRef(null);
  const full = () => { const el = box.current; (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el); };
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-surface shadow-low">
      <div ref={box} className="relative aspect-video bg-[#05070c]">
        <SampleFeed cam={cam} index={index} />
        <span className="absolute top-2 left-2 rounded-md bg-amber-400 px-2 py-0.5 text-xs font-bold tracking-wide text-black">SAMPLE</span>
      </div>
      <figcaption className="flex items-center gap-3 px-3 py-2.5">
        <div className="min-w-0 flex-1"><p className="truncate font-semibold">{cam.name}</p><p className="truncate text-sm text-soft">{humanize(cam.area)} · sample view</p></div>
        <IconButton label={`Full screen: ${cam.name}`} icon={Expand} onClick={full} />
      </figcaption>
    </figure>
  );
}
function Samples({ cols, why, action }) {
  return (
    <>
      <Note tone={why ? 'warn' : 'info'} className="mb-4" title={why ? 'Your cameras could not be loaded' : 'These are sample views'} action={action}>
        {why ? `${why}. Showing sample views until it works.` : 'They show how this page looks with cameras. Add your cameras and their live pictures replace these.'}
      </Note>
      <div className={cx('grid gap-4', GRID[cols] ?? GRID[2])}>{SAMPLES.map((c, i) => <SampleTile key={c.id} cam={c} index={i} />)}</div>
    </>
  );
}

function CameraTile({ cam, showFacility }) {
  const box = useRef(null); const on = useOnScreen(box);
  const [state, setState] = useState('connecting'); const [round, setRound] = useState(0);
  const Feed = FEEDS[cam.kind] ?? EmbedFeed; const blocked = blockedHttp(cam.url);
  const full = () => { const el = box.current; (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el); };
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-surface shadow-low">
      <div ref={box} className="relative aspect-video bg-[#05070c]">
        {blocked ? (
          <div className="absolute inset-0 grid place-items-center p-5 text-center text-sm text-white/85"><div><ShieldAlert className="mx-auto mb-2 size-7 text-amber-300" aria-hidden /><p className="font-semibold text-white">This camera's address starts with http://</p><p className="mt-1">Secure sites cannot show it. Give the camera an https:// address, for example through your NVR's cloud link or a stream gateway.</p></div></div>
        ) : on ? <Feed key={round} url={cam.url} every={cam.refresh || 2} onState={setState} /> : null}
        {!blocked && on && state === 'connecting' && <div className="absolute inset-0 grid place-items-center text-sm text-white/80" role="status"><span className="flex items-center gap-2"><span className="size-2 animate-pulse rounded-full bg-white/80" />Connecting…</span></div>}
        {!blocked && state === 'error' && (
          <div className="absolute inset-0 grid place-items-center bg-[#05070c] p-5 text-center text-sm text-white/85"><div>
            <CctvOff className="mx-auto mb-2 size-7 text-white/70" aria-hidden /><p className="font-semibold text-white">Cannot reach this camera</p>
            <p className="mt-1">It may be switched off, or only reachable on the hostel's own network.</p>
            <Button small className="mt-3" icon={RotateCw} onClick={() => { setState('connecting'); setRound((n) => n + 1); }}>Try again</Button>
          </div></div>
        )}
        {!blocked && state === 'live' && on && <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 rounded-md bg-black/55 px-2 py-0.5 text-xs font-semibold tracking-wide text-white"><span className="size-2 rounded-full bg-red-500" aria-hidden />{cam.kind === 'snapshot' ? 'UPDATING' : 'LIVE'}</span>}
      </div>
      <figcaption className="flex items-center gap-3 px-3 py-2.5">
        <div className="min-w-0 flex-1"><p className="truncate font-semibold">{cam.name}</p><p className="truncate text-sm text-soft">{humanize(cam.area)}{showFacility && cam.facility_id__label ? ` · ${cam.facility_id__label}` : ''}</p></div>
        <IconButton label={`Full screen: ${cam.name}`} icon={Expand} onClick={full} disabled={blocked} />
      </figcaption>
    </figure>
  );
}

export function Cameras() {
  const { can } = useSession(); const query = useApi('/r/cameras?f_status=active&size=200');
  const [cols, setCols] = useState(() => localStorage.getItem(LAYOUT) ?? '2'); const [area, setArea] = useState(''); const [adding, setAdding] = useState(false);
  const pickCols = (v) => { setCols(v); localStorage.setItem(LAYOUT, v); };
  const manage = can('cameras', 'edit') || can('cameras', 'create');
  return (
    <>
      <PageHeader title="Cameras" icon={Cctv} about="Live view of the hostel's CCTV. The picture comes straight from the cameras and is not recorded by this app.">
        {manage && <Button as={Link} to="/r/cameras" icon={Settings2}>Manage cameras</Button>}
        {can('cameras', 'create') && <Button kind="primary" icon={Plus} onClick={() => setAdding(true)}>Add a camera</Button>}
      </PageHeader>
      {query.isError ? <Samples cols={cols} why={query.error?.message?.replace(/\.$/, '') || 'Something went wrong'} action={<Button small icon={RotateCw} onClick={() => query.refetch()}>Try again</Button>} /> : <Load query={query}>{({ rows }) => {
        if (!rows.length) return <Samples cols={cols} action={can('cameras', 'create') && <Button small kind="primary" icon={Plus} onClick={() => setAdding(true)}>Add a camera</Button>} />;
        const areas = [...new Set(rows.map((c) => c.area))]; const shown = area ? rows.filter((c) => c.area === area) : rows;
        const facilities = new Set(rows.map((c) => c.facility_id)).size > 1;
        return (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              {areas.length > 1 ? <Segmented label="Area" value={area} onChange={setArea} options={[{ value: '', label: `All (${rows.length})` }, ...areas.map((a) => ({ value: a, label: humanize(a) }))]} /> : <span className="text-sm text-soft">{rows.length} {rows.length === 1 ? 'camera' : 'cameras'}</span>}
              <span className="max-sm:hidden"><Segmented label="Cameras per row" value={cols} onChange={pickCols} options={[{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }]} /></span>
            </div>
            <div className={cx('grid gap-4', GRID[cols] ?? GRID[2])}>{shown.map((c) => <CameraTile key={c.id} cam={c} showFacility={facilities} />)}</div>
          </>
        );
      }}</Load>}
      <details className="mt-6 rounded-2xl border border-line bg-surface p-4 text-sm text-soft">
        <summary className="cursor-pointer font-semibold text-ink">How to connect your cameras</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Most CCTV cameras and NVRs give an RTSP stream (rtsp://…). Browsers cannot play RTSP, so run a small stream gateway such as go2rtc or MediaMTX on the hostel network. It turns each camera into an HLS (.m3u8) or MJPEG address, or a web player page.</li>
          <li>The address must start with https://. Secure sites, and this app, are not allowed to show http:// cameras.</li>
          <li>If the address only works on the hostel Wi-Fi, the cameras show only on phones and computers on that Wi-Fi.</li>
          <li>Use a viewer account on the camera, not the admin login, because everyone who can open this page can see the address.</li>
        </ul>
      </details>
      {adding && <CreateDialog resource="cameras" onClose={() => setAdding(false)} onCreated={() => query.refetch()} />}
    </>
  );
}
