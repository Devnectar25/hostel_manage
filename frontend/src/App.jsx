import { Suspense, lazy, useRef } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { ResourceList } from './components/ResourceList.jsx';
import { Shell } from './components/Shell.jsx';
import { Button, Card, Empty, PageHeader, Problem, Spinner, Toasts } from './components/ui.jsx';
import { facility, useApi } from './lib/api.js';
import { SessionProvider, useSession } from './lib/session.jsx';
import { Login } from './pages/Login.jsx';

const page = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const occupancy = () => import('./pages/Occupancy.jsx'); const attendance = () => import('./pages/Attendance.jsx'); const food = () => import('./pages/Food.jsx'); const insights = () => import('./pages/Insights.jsx'); const setup = () => import('./pages/Setup.jsx');
const Home = page(() => import('./pages/Home.jsx'), 'Home'); const ResidentPage = page(() => import('./pages/Resident.jsx'), 'ResidentPage'); const Gate = page(() => import('./pages/Gate.jsx'), 'Gate'); const Platform = page(() => import('./pages/Platform.jsx'), 'Platform'); const Account = page(setup, 'Account');
const ClientApp = lazy(() => import('./pages/client/ClientApp.jsx'));
const STAFF = [['/occupancy', occupancy, 'BedMap'], ['/occupancy/summary', occupancy, 'OccupancySummary'], ['/occupancy/search', occupancy, 'BedSearch'], ['/attendance', attendance, 'RollCall'], ['/attendance/month', attendance, 'MonthGrid'], ['/food', food, 'FoodMenu'], ['/food/headcount', food, 'Headcount'], ['/analytics', insights, 'Analytics'], ['/reports', insights, 'Reports'], ['/reports/:key', insights, 'ReportPage'], ['/notices', () => import('./pages/NoticeBoard.jsx'), 'NoticeBoard'], ['/audit', insights, 'Audit'], ['/settings', setup, 'SettingsPage'], ['/notification-rules', setup, 'NotificationRules'], ['/outbox', setup, 'Outbox']].map(([path, load, name]) => [path, page(load, name)]);

export const NotFound = () => <Card><Empty icon={SearchX} title="This page does not exist" action={<Button as={Link} to="/" kind="primary">Go to home</Button>}>It may have moved, or you may not have access to it.</Empty></Card>;

function ResourcePage() {
  const { resource } = useParams(); const { meta } = useSession(); const m = meta[resource];
  return m ? <><PageHeader title={m.plural} /><ResourceList key={resource} resource={resource} /></> : <NotFound />;
}

function Portal() {
  const { me, ready, client, facilityId } = useSession();
  if (!ready) return <Spinner />;
  if (client) return <ClientApp />;
  if (me.portal === 'platform') return <Platform />;
  return (
    <Shell>
      <Suspense fallback={<Spinner />}>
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

export function App() {
  const me = useApi('/me', { staleTime: 60_000, retry: false });
  const signedOut = useRef(false);
  // A facility that is no longer allowed would block every request, so drop it and try again.
  if (me.error?.status === 403 && facility.get()) { facility.set(''); me.refetch(); return <Spinner />; }
  // Returning to the tab re-checks the session. That check clears the 401 while it runs, so remember
  // being signed out and keep the sign-in page (and whatever was typed in it) on screen meanwhile.
  if (me.data) signedOut.current = false;
  else if (me.data === null || me.error?.status === 401) signedOut.current = true;
  else if (me.isError) signedOut.current = false;
  let body = <Spinner />;
  if (me.data) body = <SessionProvider me={me.data}><Suspense fallback={<Spinner />}><Portal /></Suspense></SessionProvider>;
  else if (signedOut.current) body = <Login />;
  else if (me.isError) body = <Problem error={me.error} retry={me.refetch} />;
  return <>{body}<Toasts /></>;
}
