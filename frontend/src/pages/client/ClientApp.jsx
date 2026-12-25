import { Route, Routes } from 'react-router-dom';
import { NotFound } from '../../App.jsx';
import { ScanNotice } from '../../components/DeviceGate.jsx';
import { useSession } from '../../lib/session.jsx';
import { Account } from '../Setup.jsx';
import { ClientHome, More } from './ClientHome.jsx';
import { Amenities, Attendance, Complaints, Discipline, Emergency, Feedback, Fines, Food, GuestHouse, Laundry, Leave, Notices, Parcels, Pay, Profile, Suggestions, Visitors } from './ClientPages.jsx';
import { ClientShell } from './ClientShell.jsx';

/** path, page, resource the person must be able to open */
const PAGES = [
  ['/pay', Pay, 'invoices'], ['/complaints', Complaints, 'complaints'], ['/leave', Leave, 'leaves'], ['/visitors', Visitors, 'visitors'], ['/parcels', Parcels, 'parcels'], ['/laundry', Laundry, 'laundry_orders'], ['/fines', Fines, 'fines'], ['/discipline', Discipline, 'discipline'],
  ['/amenities', Amenities, 'amenity_bookings'], ['/guesthouse', GuestHouse, 'guest_bookings'], ['/notices', Notices, 'notices'], ['/suggestions', Suggestions, 'suggestions'], ['/attendance', Attendance, 'attendance'], ['/emergency', Emergency, 'emergencies'], ['/food', Food], ['/feedback', Feedback], ['/profile', Profile], ['/more', More], ['/account', Account],
];

export default function ClientApp() {
  const { has, me } = useSession();
  return <ClientShell>{me.portal === 'resident' && <ScanNotice />}<Routes><Route path="/" element={<ClientHome />} />{PAGES.filter(([, , need]) => !need || has(need)).map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}<Route path="*" element={<NotFound />} /></Routes></ClientShell>;
}
