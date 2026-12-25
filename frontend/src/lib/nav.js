// Staff navigation. Each entry groups related lists as tabs. Entries a role cannot open are left out.
import { BedDouble, Bell, Boxes, Building2, CalendarCheck, Cctv, Coffee, ChartNoAxesColumn, ClipboardList, DoorOpen, Dumbbell, FileBarChart, Hotel, House, Luggage, Megaphone, MessageSquareHeart, Package, ReceiptIndianRupee, ReceiptText, Scale, ScrollText, Settings, Siren, UserCog, Users, UsersRound, Utensils, Wallet, WashingMachine, Zap } from 'lucide-react';

const r = (resource, label) => ({ to: `/r/${resource}`, label, resource });
const page = (to, label, module, action) => ({ to, label, module, action });

export const GROUPS = [
  { items: [
    { label: 'Home', icon: House, tabs: [page('/', 'Home')] },
    { label: 'Gate', icon: DoorOpen, tabs: [page('/gate', 'Gate console', 'visitors', 'edit'), r('gate_logs', 'In and out log')] },
  ] },
  { title: 'Residents', items: [
    { label: 'Residents', icon: Users, tabs: [r('residents', 'Residents'), r('enquiries', 'Enquiries'), r('waitlist', 'Waiting list'), r('bookings', 'Bookings'), r('allotments', 'Stays')] },
    { label: 'Occupancy', icon: BedDouble, tabs: [page('/occupancy', 'Bed map', 'occupancy'), page('/occupancy/summary', 'Summary', 'occupancy'), page('/occupancy/search', 'Find a bed', 'occupancy')] },
    { label: 'Attendance', icon: CalendarCheck, tabs: [page('/attendance', 'Roll call', 'attendance', 'approve'), page('/attendance/month', 'Monthly view', 'attendance', 'approve'), r('roll_calls', 'All roll calls'), r('attendance', 'Records'), page('/attendance/faces', 'Face ID', 'attendance'), page('/attendance/device', 'Connect device', 'attendance', 'approve'), r('devices', 'Devices')], needs: ['attendance', 'approve'] },
    { label: 'Leave', icon: Luggage, tabs: [r('leaves', 'Leave')] },
    { label: 'Breaks', icon: Coffee, tabs: [r('breaks', 'Breaks')] },
    { label: 'Discipline', icon: Scale, tabs: [r('discipline', 'Cases')] },
  ] },
  { title: 'Daily work', items: [
    { label: 'Complaints', icon: ClipboardList, tabs: [r('complaints', 'Complaints'), r('sla_rules', 'Response rules')] },
    { label: 'Emergency', icon: Siren, tabs: [r('emergencies', 'Alerts'), r('emergency_contacts', 'Contacts'), r('response_checklists', 'Checklists')] },
    { label: 'Visitors', icon: UsersRound, tabs: [r('visitors', 'Visitors'), r('visitor_blacklist', 'Blocked'), r('saved_visitors', 'Saved visitors')] },
    { label: 'Cameras', icon: Cctv, tabs: [page('/cameras', 'Live view', 'cameras'), r('cameras', 'Cameras')] },
    { label: 'Parcels', icon: Package, tabs: [r('parcels', 'Parcels')] },
    { label: 'Food', icon: Utensils, tabs: [page('/food', 'Menu', 'food'), page('/food/headcount', 'Headcount', 'food'), r('menus', 'Edit menu'), r('meal_skips', 'Skipped meals'), r('meal_ratings', 'Ratings')] },
    { label: 'Laundry', icon: WashingMachine, tabs: [r('laundry_orders', 'Orders'), r('laundry_subscriptions', 'Subscriptions'), r('laundry_plans', 'Plans'), r('laundry_rates', 'Rates')] },
    { label: 'Amenities', icon: Dumbbell, tabs: [r('amenity_bookings', 'Bookings'), r('amenities', 'Amenities')] },
    { label: 'Guest house', icon: Hotel, tabs: [r('guest_bookings', 'Bookings'), r('guest_rooms', 'Guest rooms')] },
    { label: 'Inventory', icon: Boxes, tabs: [r('assets', 'Assets'), r('stock_items', 'Stock'), r('stock_moves', 'Stock movements'), r('issued_items', 'Issued to residents')] },
  ] },
  { title: 'Money', items: [
    { label: 'Billing', icon: ReceiptIndianRupee, tabs: [r('invoices', 'Invoices'), r('payments', 'Payments'), r('refunds', 'Refunds'), r('credit_notes', 'Credit notes'), r('concessions', 'Concessions'), r('deposits', 'Deposits'), r('mandates', 'AutoPay')] },
    { label: 'Fees', icon: Wallet, tabs: [r('fee_plans', 'Fee plans'), r('fee_revisions', 'Revisions'), r('charge_heads', 'Charge heads')] },
    { label: 'Other charges', icon: ScrollText, tabs: [r('charges', 'One-time charges'), r('addons', 'Monthly add-ons')] },
    { label: 'Fines', icon: ReceiptText, tabs: [r('fines', 'Fines'), r('fine_types', 'Fine types')] },
    { label: 'Electricity', icon: Zap, tabs: [r('meter_readings', 'Meter readings')] },
  ] },
  { title: 'Communication', items: [
    { label: 'Notices', icon: Megaphone, tabs: [page('/notices', 'Notice board'), r('notices', 'All notices')] },
    { label: 'Feedback', icon: MessageSquareHeart, tabs: [r('surveys', 'Surveys'), r('suggestions', 'Suggestions')] },
  ] },
  { title: 'Insights', items: [
    { label: 'Analytics', icon: ChartNoAxesColumn, tabs: [page('/analytics', 'Analytics', 'analytics')] },
    { label: 'Reports', icon: FileBarChart, tabs: [page('/reports', 'Reports', 'reports'), r('report_schedules', 'Scheduled')] },
  ] },
  { title: 'Setup', items: [
    { label: 'Facilities', icon: Building2, tabs: [r('facilities', 'Facilities'), r('blocks', 'Blocks'), r('floors', 'Floors'), r('rooms', 'Rooms'), r('beds', 'Beds')] },
    { label: 'Users', icon: UserCog, tabs: [r('users', 'Users'), r('roles', 'Roles')] },
    { label: 'Notifications', icon: Bell, tabs: [page('/notification-rules', 'Messages', 'notifications'), page('/outbox', 'Delivery log', 'notifications')] },
    { label: 'Settings', icon: Settings, tabs: [page('/settings', 'Rules', 'facilities', 'edit'), r('vendors', 'Organisation'), page('/audit', 'Audit log', 'audit')] },
  ] },
];

/** Navigation filtered to what this person may open. */
export function navFor({ has, can }) {
  const ok = (t) => (t.resource ? has(t.resource) : !t.module || can(t.module, t.action));
  return GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.needs || can(...i.needs)).map((i) => ({ ...i, tabs: i.tabs.filter(ok) })).filter((i) => i.tabs.length) })).filter((g) => g.items.length);
}
/** The section that contains a path, so its tabs can be shown. */
export const sectionOf = (nav, path) => {
  const key = path.startsWith('/r/') ? path.split('/').slice(0, 3).join('/') : path.startsWith('/residents/') ? '/r/residents' : path;
  return nav.flatMap((g) => g.items).find((i) => i.tabs.some((t) => t.to === key));
};
