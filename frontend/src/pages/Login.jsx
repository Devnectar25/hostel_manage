import { useState } from 'react';
import { ArrowLeft, ChevronLeft } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { Form } from '../components/Form.jsx';
import { HostelScene } from '../components/HostelScene.jsx';
import { Intro, needsIntro, phoneSized } from '../components/Intro.jsx';
import { Button, Note, Segmented } from '../components/ui.jsx';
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
        <section className="relative overflow-hidden bg-linear-to-br from-brand to-[color-mix(in_oklab,var(--brand)_55%,#7c3aed)] flex min-h-[34dvh] flex-col px-6 pt-4 pb-16 text-white lg:hidden">
          <span aria-hidden className="absolute -top-16 -right-14 size-56 rounded-full bg-white/10" /><span aria-hidden className="absolute -bottom-20 -left-10 size-44 rounded-full bg-white/[0.07]" /><span aria-hidden className="absolute top-20 right-16 size-3 rounded-full bg-white/40" /><span aria-hidden className="absolute top-10 right-36 size-2 rounded-full bg-white/30" />
          {phoneSized() ? <button type="button" aria-label="Back to the introduction" onClick={() => setIntro(true)} className="relative -ml-1 grid size-10 place-items-center rounded-full bg-white/15 active:bg-white/25"><ChevronLeft className="size-5" aria-hidden /></button> : <span className="block h-10" />}
          <div className="relative mt-auto flex items-center gap-4 pt-6"><span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white shadow-[0_10px_24px_-10px_rgb(0_0_0/0.45)]"><img src="/icon.svg" alt="" className="size-10 rounded-xl" /></span><div><h1 className="text-[1.65rem] leading-tight font-semibold text-white">Welcome back</h1><p className="text-white/85">Sign in to your hostel</p></div></div>
        </section>
        <section className="relative z-10 -mt-8 flex flex-1 flex-col items-center rounded-t-[2rem] bg-surface px-6 pt-7 pb-[calc(1rem_+_var(--sab))] shadow-[0_-12px_32px_-16px_rgb(0_0_0/0.3)] sm:bg-page sm:shadow-none lg:mt-0 lg:rounded-none sm:bg-(image:--login) sm:px-5 sm:py-8 sm:shadow-none lg:mt-0 lg:justify-center lg:rounded-none lg:py-10 login-side">
          <div className="w-full max-w-[26rem] sm:rounded-3xl sm:border sm:border-line sm:bg-surface sm:p-9 sm:shadow-[0_1px_2px_rgb(18_30_60/0.05),0_24px_60px_-24px_rgb(18_30_60/0.28)] sm:ring-4 sm:ring-surface/60 login-card">
            <img src="/icon.svg" alt="" className="login-logo mb-4 size-11 rounded-xl max-lg:hidden sm:mb-5 sm:size-12" />
            {s ? <>{back}<h1 className="text-2xl">{s.title}</h1><p className="mt-1 mb-5 text-soft">{s.about}</p>{s.body}</> : (
              <>
                <h1 className="login-title text-[1.75rem] leading-tight max-lg:hidden">Sign in to your hostel</h1><p className="login-sub mt-1 mb-5 text-soft max-lg:mt-0 sm:mt-1.5 sm:mb-6">{way === 'otp' ? 'For residents, parents and gate staff.' : 'For owners, wardens and office staff.'}</p>
                <Segmented full label="Sign-in method" value={way} onChange={setWay} options={[{ value: 'otp', label: 'Mobile code' }, { value: 'password', label: 'Email and password' }]} /><div className="login-gap h-5" />
                {way === 'otp' ? <Form stacked key="phone" fields={PHONE} submit="Send code" onSubmit={async (d) => setStep({ name: 'otp', ...d, ...(await api.post('/auth/otp/request', d)) })} /> : <><Form stacked key="password" fields={PASSWORD} submit="Sign in" onSubmit={async (d) => result(await api.post('/auth/login', d))} /><button type="button" className="mt-5 w-full text-center text-[15px] font-semibold text-brand-text" onClick={() => setStep({ name: 'forgot' })}>Forgot your password?</button></>}
              </>
            )}
          </div>
          <p className="login-help mt-6 max-w-[26rem] text-center text-sm text-soft sm:mt-5">Trouble signing in? Ask your hostel office.</p>
        </section>
      </main>
    </SessionProvider>
  );
}
