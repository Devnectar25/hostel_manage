import { useState } from 'react';
import { ArrowLeft, ChevronLeft, Mail, Send, Smartphone } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { Form } from '../components/Form.jsx';
import { HostelScene } from '../components/HostelScene.jsx';
import { Intro, needsIntro, phoneSized } from '../components/Intro.jsx';
import { Button, Note, cx } from '../components/ui.jsx';
import { api, facility, queryClient } from '../lib/api.js';
import { humanize } from '../lib/format.js';
import { SessionProvider } from '../lib/session.jsx';

const code = f.text('6-digit code', { required: true, pattern: '^\\d{6}$', patternHint: 'must be 6 digits', max: 6 });
const PHONE = { phone: f.phone('Mobile number', { required: true }) };
const PASSWORD = { email: f.email('Email', { required: true }), password: { ...f.text('Password', { required: true }), type: 'password', autoComplete: 'current-password' } };
const RESET = { code, password: f.password('New password', { required: true, min: 8, help: 'At least 8 characters with a letter and a number' }) };
/** Forms need a session; sign-in forms use an empty one. */
const NOBODY = { user: {}, facilities: [], portal: 'public', permissions: {} };

const TestCode = ({ value }) => (value ? <Note tone="info" className="mb-4">Test mode: no message is sent. Your code is <strong className="num tracking-wider">{value}</strong></Note> : null);


/** A small hostel building with trees, drawn for the phone sign-in header. */
const HostelArt = () => (
  <svg aria-hidden viewBox="0 0 170 140" className="pointer-events-none -mr-3 h-32 w-auto shrink-0">
    <ellipse cx="92" cy="128" rx="78" ry="10" fill="color-mix(in oklab, var(--brand) 22%, var(--surface))" />
    <rect x="104" y="40" width="48" height="86" rx="3" fill="color-mix(in oklab, var(--brand) 30%, var(--surface))" /><rect x="102" y="36" width="52" height="6" rx="2" fill="color-mix(in oklab, var(--brand) 55%, #1c4b6e)" />
    {[0, 1, 2].map((r) => [0, 1].map((c) => <rect key={`s${r}${c}`} x={112 + c * 20} y={50 + r * 24} width="12" height="14" rx="2" fill={(r + c) % 2 ? '#fde68a' : 'color-mix(in oklab, var(--brand) 60%, #1c4b6e)'} />))}
    <rect x="34" y="22" width="76" height="104" rx="4" fill="#f8fafc" stroke="color-mix(in oklab, var(--brand) 30%, #cbd5e1)" /><rect x="30" y="16" width="84" height="8" rx="3" fill="color-mix(in oklab, var(--brand) 60%, #1c4b6e)" />
    {[0, 1].map((r) => [0, 1, 2].map((c) => <rect key={`m${r}${c}`} x={42 + c * 22} y={32 + r * 24} width="15" height="16" rx="2" fill={(r * 3 + c) % 3 === 1 ? '#fde68a' : 'color-mix(in oklab, var(--brand) 45%, #e0f2fe)'} stroke="color-mix(in oklab, var(--brand) 50%, #475569)" strokeWidth="1" />))}
    <rect x="44" y="82" width="56" height="13" rx="2.5" fill="color-mix(in oklab, var(--brand) 40%, #0f2f4a)" /><text x="72" y="91.6" textAnchor="middle" fontSize="8.5" fontWeight="800" letterSpacing="1.2" fill="#fff">HOSTEL</text>
    <rect x="60" y="100" width="24" height="26" rx="2" fill="#fcd34d" fillOpacity=".85" stroke="color-mix(in oklab, var(--brand) 40%, #475569)" /><path d="M72 100v26" stroke="color-mix(in oklab, var(--brand) 40%, #475569)" />
    <circle cx="20" cy="104" r="13" fill="#34a46b" /><circle cx="27" cy="94" r="10" fill="#45b97c" /><rect x="19" y="112" width="3" height="14" fill="#7a5a3a" />
    <circle cx="160" cy="110" r="10" fill="#34a46b" /><rect x="158.5" y="116" width="3" height="10" fill="#7a5a3a" />
  </svg>
);
/** Mobile code or email: two tabs with icons; the open one is a blue pill. */
const Ways = ({ value, onChange }) => (
  <div role="group" aria-label="Sign-in method" className="grid grid-cols-2 gap-1 rounded-2xl bg-side p-1 ring-1 ring-side-line lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
    {[['otp', 'Mobile code', 'Mobile code', Smartphone], ['password', 'Email and password', 'Email', Mail]].map(([k, label, short, I]) => <button key={k} type="button" aria-pressed={value === k} aria-label={label} onClick={() => onChange(k)} className={cx('nav-item flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium', value === k ? 'btn-brand font-semibold text-on-brand' : 'text-soft hover:text-ink')}><I className="size-[1.1rem] shrink-0" aria-hidden /><span className="min-w-0 text-center leading-tight lg:hidden">{short}</span><span className="min-w-0 truncate max-lg:hidden">{label}</span></button>)}
  </div>
);

export function Login() {
  const [way, setWay] = useState('otp'); const [step, setStep] = useState(null); const [intro, setIntro] = useState(needsIntro);
  const done = () => { facility.set(''); queryClient.clear(); window.location.assign('/'); };
  const result = (r) => (r.need_code ? setStep({ name: '2fa', ticket: r.ticket }) : r.choose ? setStep({ name: 'choose', ...r }) : done());
  const back = <Button kind="ghost" small icon={ArrowLeft} className="mb-3 -ml-3" onClick={() => setStep(null)}>Back</Button>;
  const screens = {
    otp: { title: 'Enter your code', about: `Sent to ${step?.phone}`, body: <><TestCode value={step?.dev_code} /><Form stacked key="otp" fields={{ code }} submit="Sign in" onSubmit={async (d) => result(await api.post('/auth/otp/verify', { phone: step.phone, ...d }))} /></> },
    choose: { title: 'Choose an account', about: 'This number is linked to more than one account.', body: <ul className="space-y-2">{step?.choose?.map((a) => <li key={a.id}><button type="button" className="flex w-full items-center justify-between gap-3 rounded-xl border border-line-strong px-4 py-3 text-left hover:bg-sunken" onClick={async () => { await api.post('/auth/otp/choose', { ticket: step.ticket, user_id: a.id }); done(); }}><span className="font-medium">{a.name}</span><span className="text-sm text-soft">{humanize(a.portal)}, {a.vendor}</span></button></li>)}</ul> },
    '2fa': { title: 'Two-factor code', about: 'Open your authenticator app and enter the code it shows.', body: <Form stacked key="2fa" fields={{ code }} submit="Verify" onSubmit={async (d) => { await api.post('/auth/2fa', { ticket: step.ticket, ...d }); done(); }} /> },
    forgot: { title: 'Reset your password', about: 'We will email you a code.', body: <Form stacked key="forgot" fields={{ email: PASSWORD.email }} submit="Send code" onSubmit={async (d) => setStep({ name: 'reset', ...d, ...(await api.post('/auth/forgot', d)) })} /> },
    reset: { title: 'Set a new password', about: `If ${step?.email} has an account, a code is on its way.`, body: <><TestCode value={step?.dev_code} /><Form stacked key="reset" fields={RESET} submit="Save and sign in" onSubmit={async (d) => { await api.post('/auth/reset', { email: step.email, ...d }); result(await api.post('/auth/login', { email: step.email, password: d.password })); }} /></> },
  };
  const s = step && screens[step.name];
  if (intro) return <Intro onDone={() => setIntro(false)} />;
  return (
    <SessionProvider me={NOBODY}>
      <main className="flex min-h-[calc(100dvh_-_var(--sat))] flex-col bg-page lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(27rem,1fr)]">
        <section className="relative hidden overflow-hidden lg:block"><HostelScene className="absolute inset-0 size-full" /><p className="absolute inset-x-0 bottom-0 p-8 text-lg font-medium text-white">Rooms, bills, visitors and meals in one place.</p></section>
        <section className="relative flex flex-col overflow-hidden bg-linear-to-br from-[color-mix(in_oklab,var(--brand)_34%,var(--surface))] to-[color-mix(in_oklab,var(--brand)_14%,var(--surface))] px-6 pt-4 pb-14 text-ink lg:hidden">
          <span aria-hidden className="absolute -top-16 -right-14 size-56 rounded-full bg-surface/40" /><span aria-hidden className="absolute -bottom-20 -left-10 size-44 rounded-full bg-surface/30" /><span aria-hidden className="absolute top-20 right-44 size-2.5 rounded-full bg-brand/40" /><span aria-hidden className="absolute top-10 right-32 size-2 rounded-full bg-brand/30" />
          {/* The drawing has its own row, so large phone font sizes cannot push the title into it. */}
          <div className="relative flex items-start justify-between gap-3">
            {phoneSized() ? <button type="button" aria-label="Back to the introduction" onClick={() => setIntro(true)} className="-ml-1 grid size-10 shrink-0 place-items-center rounded-full bg-surface/70 shadow-sm active:bg-surface"><ChevronLeft className="size-5" aria-hidden /></button> : <span className="block h-10" />}
            <HostelArt />
          </div>
          <div className="relative mt-2 flex min-w-0 items-center gap-4"><span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-surface shadow-[0_10px_24px_-10px_var(--brand-glow)] ring-1 ring-brand/15"><img src="/icon.svg" alt="" className="size-11 rounded-xl" /></span><div className="min-w-0"><h1 className="text-[1.7rem] leading-tight font-bold">Welcome back</h1><p className="text-soft">Sign in to your hostel</p></div></div>
        </section>
        <section className="relative z-10 -mt-8 flex flex-1 flex-col items-center rounded-t-[2rem] bg-surface px-6 pt-7 pb-[calc(1rem_+_var(--sab))] shadow-[0_-12px_32px_-16px_rgb(0_0_0/0.3)] sm:bg-page sm:shadow-none lg:mt-0 lg:rounded-none sm:bg-(image:--login) sm:px-5 sm:py-8 sm:shadow-none lg:mt-0 lg:justify-center lg:rounded-none lg:py-10 login-side">
          <div className="login-form w-full max-w-[26rem] sm:rounded-3xl sm:border sm:border-line sm:bg-surface sm:p-9 sm:shadow-[0_1px_2px_rgb(18_30_60/0.05),0_24px_60px_-24px_rgb(18_30_60/0.28)] sm:ring-4 sm:ring-surface/60 login-card">
            <img src="/icon.svg" alt="" className="login-logo mb-5 size-20 rounded-2xl shadow-[0_10px_24px_-12px_rgb(28_120_180/0.45)] ring-1 ring-line max-lg:hidden" />
            {s ? <>{back}<h1 className="text-2xl">{s.title}</h1><p className="mt-1 mb-5 text-soft">{s.about}</p>{s.body}</> : (
              <>
                <h1 className="login-title text-[1.75rem] leading-tight max-lg:hidden">Sign in to your hostel</h1><p className="login-sub mt-1 mb-5 text-soft max-lg:mt-0 max-lg:font-medium max-lg:text-ink sm:mt-1.5 sm:mb-6">{way === 'otp' ? 'For residents, parents and gate staff.' : 'For owners, wardens and office staff.'}<span aria-hidden className="mt-2 block h-[3px] w-10 rounded-full bg-brand lg:hidden" /></p>
                <Ways value={way} onChange={setWay} /><div className="login-gap h-5" />
                {way === 'otp' ? <Form stacked key="phone" fields={PHONE} submit={<><Send className="size-[1.1rem]" aria-hidden />Send code</>} onSubmit={async (d) => setStep({ name: 'otp', ...d, ...(await api.post('/auth/otp/request', d)) })} /> : <><Form stacked key="password" fields={PASSWORD} submit="Sign in" onSubmit={async (d) => result(await api.post('/auth/login', d))} /><button type="button" className="mt-5 w-full text-center text-[15px] font-semibold text-brand-text" onClick={() => setStep({ name: 'forgot' })}>Forgot your password?</button></>}
              </>
            )}
          </div>
          <p className="login-help mt-6 flex w-full max-w-[26rem] items-center gap-3 text-center text-sm text-soft sm:mt-5"><span aria-hidden className="h-px flex-1 bg-line-strong/70" />Trouble signing in? Ask your hostel office.<span aria-hidden className="h-px flex-1 bg-line-strong/70" /></p>
          <svg aria-hidden viewBox="0 0 400 90" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full sm:hidden"><path d="M0 50C80 20 150 80 230 55s120-45 170-20v55H0z" fill="var(--brand)" fillOpacity=".08" /><path d="M0 70c90-30 170 25 250 2s110-30 150-12v30H0z" fill="var(--brand)" fillOpacity=".12" /></svg>
        </section>
      </main>
    </SessionProvider>
  );
}
