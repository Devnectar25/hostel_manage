import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { Form } from '../components/Form.jsx';
import { HostelScene } from '../components/HostelScene.jsx';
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
  const [way, setWay] = useState('otp'); const [step, setStep] = useState(null);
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
  return (
    <SessionProvider me={NOBODY}>
      <main className="flex min-h-dvh flex-col bg-page lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(27rem,1fr)]">
        <section className="relative h-[30dvh] min-h-52 overflow-hidden lg:h-auto"><HostelScene className="absolute inset-0 size-full" /><p className="absolute inset-x-0 bottom-0 hidden p-8 text-lg font-medium text-white lg:block">Rooms, bills, visitors and meals in one place.</p></section>
        <section className="relative z-10 -mt-6 flex flex-1 flex-col items-center rounded-t-3xl bg-page bg-(image:--login) px-4 py-6 sm:px-5 sm:py-8 lg:mt-0 lg:justify-center lg:rounded-none lg:py-10 login-side">
          <div className="w-full max-w-[26rem] rounded-3xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgb(18_30_60/0.05),0_24px_60px_-24px_rgb(18_30_60/0.28)] ring-4 ring-surface/60 sm:p-9 login-card">
            <img src="/icon.svg" alt="" className="login-logo mb-5 size-12 rounded-xl" />
            {s ? <>{back}<h1 className="text-2xl">{s.title}</h1><p className="mt-1 mb-5 text-soft">{s.about}</p>{s.body}</> : (
              <>
                <h1 className="login-title text-[1.75rem] leading-tight">Sign in to your hostel</h1><p className="login-sub mt-1.5 mb-6 text-soft">{way === 'otp' ? 'For residents, parents and gate staff.' : 'For owners, wardens and office staff.'}</p>
                <Segmented full label="Sign-in method" value={way} onChange={setWay} options={[{ value: 'otp', label: 'Mobile code' }, { value: 'password', label: 'Email and password' }]} /><div className="login-gap h-5" />
                {way === 'otp' ? <Form stacked key="phone" fields={PHONE} submit="Send code" onSubmit={async (d) => setStep({ name: 'otp', ...d, ...(await api.post('/auth/otp/request', d)) })} /> : <><Form stacked key="password" fields={PASSWORD} submit="Sign in" onSubmit={async (d) => result(await api.post('/auth/login', d))} /><button type="button" className="mt-5 w-full text-center text-[15px] font-semibold text-brand-text" onClick={() => setStep({ name: 'forgot' })}>Forgot your password?</button></>}
              </>
            )}
          </div>
          <p className="login-help mt-5 max-w-[26rem] text-center text-sm text-soft">Trouble signing in? Ask your hostel office.</p>
        </section>
      </main>
    </SessionProvider>
  );
}
