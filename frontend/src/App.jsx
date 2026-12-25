import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { ResourceList } from './components/ResourceList.jsx';
import { Shell } from './components/Shell.jsx';
import { AppLoader, Button, Card, Empty, PageHeader, PageLoader, Problem, Toasts } from './components/ui.jsx';
import { facility, useApi } from './lib/api.js';
import { useLiveUpdates } from './lib/live.js';
import { SessionProvider, useSession } from './lib/session.jsx';
import { Login } from './pages/Login.jsx';
import { AppSetup } from './components/AppSetup.jsx';
import { hideSplash, isNative, onOpenSetup, setNavigator, setupDone } from './lib/native.js';

const page = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const occupancy = () => import('./pages/Occupancy.jsx'); const attendance = () => import('./pages/Attendance.jsx'); const food = () => import('./pages/Food.jsx'); const insights = () => import('./pages/Insights.jsx'); const setup = () => import('./pages/Setup.jsx');
const Home = page(() => import('./pages/Home.jsx'), 'Home'); const ResidentPage = page(() => import('./pages/Resident.jsx'), 'ResidentPage'); const Gate = page(() => import('./pages/Gate.jsx'), 'Gate'); const Platform = page(() => import('./pages/Platform.jsx'), 'Platform'); const Account = page(setup, 'Account');
const ClientApp = lazy(() => import('./pages/client/ClientApp.jsx'));
const STAFF = [['/occupancy', occupancy, 'BedMap'], ['/occupancy/summary', occupancy, 'OccupancySummary'], ['/occupancy/search', occupancy, 'BedSearch'], ['/attendance', attendance, 'RollCall'], ['/attendance/month', attendance, 'MonthGrid'], ['/attendance/faces', () => import('./pages/FaceAdmin.jsx'), 'FaceAdmin'], ['/attendance/device', () => import('./pages/DeviceConnect.jsx'), 'DeviceConnect'], ['/food', food, 'FoodMenu'], ['/food/headcount', food, 'Headcount'], ['/analytics', insights, 'Analytics'], ['/reports', insights, 'Reports'], ['/reports/:key', insights, 'ReportPage'], ['/notices', () => import('./pages/NoticeBoard.jsx'), 'NoticeBoard'], ['/cameras', () => import('./pages/Cameras.jsx'), 'Cameras'], ['/audit', insights, 'Audit'], ['/settings', setup, 'SettingsPage'], ['/notification-rules', setup, 'NotificationRules'], ['/outbox', setup, 'Outbox']].map(([path, load, name]) => [path, page(load, name)]);

export const NotFound = () => <Card><Empty icon={SearchX} title="This page does not exist" action={<Button as={Link} to="/" kind="primary">Go to home</Button>}>It may have moved, or you may not have access to it.</Empty></Card>;

function ResourcePage() {
  const { resource } = useParams(); const { meta } = useSession(); const m = meta[resource];
  return m ? <><PageHeader title={m.plural} /><ResourceList key={resource} resource={resource} /></> : <NotFound />;
}

// Until the first page has shown, a page that is still loading keeps the full-screen loader up, so sign-in goes
// loader -> page with no placeholder in between. Later page changes use the page-shaped placeholder.
let shown = false;
const Shown = () => { useEffect(() => { shown = true; }, []); return null; };
const PageWait = () => (shown ? <PageLoader /> : <AppLoader />);

function Portal() {
  const { me, ready, client, facilityId } = useSession();
  // Fetch the first screen's code while the loader is still up, so the loader goes straight to the page instead of to a placeholder.
  useEffect(() => { if (client) import('./pages/client/ClientApp.jsx'); else if (me.portal === 'platform') import('./pages/Platform.jsx'); else if (window.location.pathname === '/') import('./pages/Home.jsx'); }, [client, me.portal]);
  if (!ready) return <AppLoader />;
  if (client) return <ClientApp />;
  if (me.portal === 'platform') return <Platform />;
  return (
    <Shell>
      <Suspense fallback={<PageWait />}>
        <Shown />
        {/* A new key reloads the page content when the facility changes. */}
        <Routes key={facilityId}>
          <Route path="/" element={<Home />} /><Route path="/gate" element={<Gate />} /><Route path="/residents/:id" element={<ResidentPage />} /><Route path="/account" element={<Account />} />
          {STAFF.map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
          <Route path="/r/:resource" element={<ResourcePage />} /><Route path="/r/:resource/:id" element={<ResourcePage />} /><Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}

/**
 * Like a native app: a new screen opens at the top, and going back returns to where you were on that screen.
 * Filters and tabs inside a page change only the query string, so they keep the scroll position.
 */
const scrollMemory = new Map();
function useScrollMemory() {
  const { pathname, key } = useLocation(); const type = useNavigationType(); const shown = useRef(pathname);
  useEffect(() => { window.history.scrollRestoration = 'manual'; }, []);
  useEffect(() => { const save = () => scrollMemory.set(key, window.scrollY); window.addEventListener('scroll', save, { passive: true }); return () => window.removeEventListener('scroll', save); }, [key]);
  useEffect(() => {
    if (shown.current === pathname) return; shown.current = pathname;
    const y = type === 'POP' ? scrollMemory.get(key) ?? 0 : 0;
    requestAnimationFrame(() => window.scrollTo(0, y));
  }, [pathname, key, type]);
}

export function App() {
  const me = useApi('/me', { staleTime: 60_000, retry: false });
  const signedOut = useRef(false); useScrollMemory(); useLiveUpdates(me.data?.portal ?? null);
  // Android app: router-aware back button and notification taps, splash until the first screen, permission set-up.
  const navigate = useNavigate(); useEffect(() => setNavigator(navigate), [navigate]);
  const settled = !me.isPending; useEffect(() => { if (settled) hideSplash(); }, [settled]);
  const [setup, setSetup] = useState(() => isNative() && !setupDone()); useEffect(() => onOpenSetup(() => setSetup(true)), []);
  // A facility that is no longer allowed would block every request, so drop it and try again.
  if (me.error?.status === 403 && facility.get()) { facility.set(''); me.refetch(); return <AppLoader />; }
  // Returning to the tab re-checks the session. That check clears the 401 while it runs, so remember
  // being signed out and keep the sign-in page (and whatever was typed in it) on screen meanwhile.
  if (me.data) signedOut.current = false;
  else if (me.data === null || me.error?.status === 401) signedOut.current = true;
  else if (me.isError) signedOut.current = false;
  let body = <AppLoader />;
  if (me.data) body = <SessionProvider me={me.data}><Suspense fallback={<AppLoader />}><Portal /></Suspense></SessionProvider>;
  else if (signedOut.current) body = <Login />;
  else if (me.isError) body = <Problem error={me.error} retry={me.refetch} />;
  // Residents and parents first accept the privacy notice; the permission screen follows it.
  const consentPending = ['resident', 'parent'].includes(me.data?.portal) && !me.data?.consent;
  return <>{body}{me.data && setup && !consentPending && <AppSetup me={me.data} onDone={() => setSetup(false)} />}<Toasts /></>;
}
