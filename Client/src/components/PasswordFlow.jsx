import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, KeyRound, LogIn, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthShell, { Field, SubmitButton, PasswordToggle } from './AuthShell';
import { forgotPassword, verifyOTP, verifyOTPAndLogin, resetPassword } from '../services/userApi';
import { adminForgotPassword, adminVerifyOTP, adminResetPassword } from '../services/api';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_#^()\-+=])[A-Za-z\d@$!%*?&_#^()\-+=]{8,}$/;
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const FLOWS = {
  investor: {
    audience: 'investor',
    base: '',
    login: '/login',
    request: async (email) => forgotPassword(email),
    verify: async (email, otp) => verifyOTP(email, otp),
    reset: async (token, pw) => resetPassword(token, pw),
  },
  staff: {
    audience: 'admin',
    base: '/admin',
    login: '/adminlogin',
    request: async (email) => (await adminForgotPassword(email)).data,
    verify: async (email, otp) => (await adminVerifyOTP(email, otp)).data,
    reset: async (token, pw) => (await adminResetPassword(token, pw)).data,
  },
};

const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

export function ForgotPasswordPage({ kind = 'investor' }) {
  const flow = FLOWS[kind];
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const clean = email.trim();
    if (!EMAIL_REGEX.test(clean)) return toast.error('Please enter a valid email address');
    setLoading(true);
    try {
      const res = await flow.request(clean);
      if (res?.success) {
        toast.success(res.message || 'OTP sent to your email');
        navigate(`${flow.base}/verify-otp`, { state: { email: clean } });
      } else toast.error(res?.message || 'Failed to send OTP');
    } catch (e2) {
      toast.error(errMsg(e2, 'Could not send OTP. Please try again.'));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell audience={flow.audience} title="Forgot password?"
      subtitle="আপনার ইমেইল দিন — আমরা ৬ সংখ্যার একটি কোড পাঠাব।"
      footer={<Link to={flow.login} className="font-semibold text-[#8c6a2c] hover:underline">← Back to sign in</Link>}>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email address" icon={Mail} type="email" value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com" autoComplete="email" required disabled={loading} />
        <SubmitButton loading={loading}>Send code</SubmitButton>
      </form>
    </AuthShell>
  );
}

function OtpBoxes({ value, onChange, disabled }) {
  const refs = useRef([]);
  const set = (i, v) => {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...value]; next[i] = d; onChange(next);
    if (d && i < 5) refs.current[i + 1]?.focus();
  };
  const onKey = (i, e) => {
    if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus();
  };
  const onPaste = (e) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!digits) return;
    e.preventDefault();
    const next = [...value];
    digits.split('').forEach((d, i) => { next[i] = d; });
    onChange(next);
    refs.current[Math.min(digits.length, 5)]?.focus();
  };
  return (
    <div className="flex justify-between gap-2" onPaste={onPaste}>
      {value.map((d, i) => (
        <input key={i} ref={el => { refs.current[i] = el; }} value={d} disabled={disabled}
          onChange={e => set(i, e.target.value)} onKeyDown={e => onKey(i, e)}
          inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1} aria-label={`Digit ${i + 1}`}
          className="h-14 w-12 rounded-xl border border-slate-200 bg-white text-center font-mono text-2xl font-semibold text-slate-900 outline-none transition focus:border-gold-400 focus:ring-4 focus:ring-gold-200/50 sm:w-14" />
      ))}
    </div>
  );
}

export function VerifyOtpPage({ kind = 'investor' }) {
  const flow = FLOWS[kind];
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(null);
  const [resending, setResending] = useState(false);
  const [timer, setTimer] = useState(600);

  useEffect(() => {
    if (!email) { toast.error('Session expired. Please try again.'); navigate(`${flow.base}/forgot-password`); }
  }, [email, flow.base, navigate]);

  useEffect(() => {
    const t = setInterval(() => setTimer(s => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  const code = otp.join('');
  const complete = code.length === 6;

  const verifyForReset = async () => {
    if (!complete) return toast.error('Enter the 6-digit code');
    setLoading('reset');
    try {
      const res = await flow.verify(email, code);
      if (res?.success) {
        toast.success('Code verified');
        navigate(`${flow.base}/reset-password`, { state: { token: res.data?.token, email } });
      } else toast.error(res?.message || 'Invalid code');
    } catch (e) { toast.error(errMsg(e, 'Invalid or expired code')); }
    finally { setLoading(null); }
  };

  const verifyAndLogin = async () => {
    if (!complete) return toast.error('Enter the 6-digit code');
    setLoading('login');
    try {
      const res = await verifyOTPAndLogin(email, code);
      if (res?.success) {
        const d = res.data || res;
        localStorage.setItem('token', d.token);
        localStorage.setItem('accountNo', d.accountNo);
        localStorage.setItem('user', JSON.stringify(d));
        toast.success(`Welcome, ${d.fullName}!`);
        navigate('/dashboard');
      } else toast.error(res?.message || 'Invalid code');
    } catch (e) { toast.error(errMsg(e, 'Invalid or expired code')); }
    finally { setLoading(null); }
  };

  const resend = async () => {
    setResending(true);
    try {
      const res = await flow.request(email);
      if (res?.success) { toast.success('A new code was sent'); setOtp(['', '', '', '', '', '']); setTimer(600); }
      else toast.error(res?.message || 'Failed to resend');
    } catch (e) { toast.error(errMsg(e, 'Failed to resend')); }
    finally { setResending(false); }
  };

  const mm = `${Math.floor(timer / 60)}:${String(timer % 60).padStart(2, '0')}`;

  return (
    <AuthShell audience={flow.audience} title="Enter verification code"
      subtitle={<>কোড পাঠানো হয়েছে <span className="font-semibold text-slate-800">{email}</span> ঠিকানায়।</>}
      footer={<Link to={`${flow.base}/forgot-password`} className="font-semibold text-[#8c6a2c] hover:underline">← Use a different email</Link>}>
      <OtpBoxes value={otp} onChange={setOtp} disabled={!!loading} />
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className={timer > 0 ? 'text-slate-500' : 'text-red-600'}>{timer > 0 ? `Expires in ${mm}` : 'Code expired'}</span>
        <button type="button" onClick={resend} disabled={resending}
          className="inline-flex items-center gap-1.5 font-semibold text-[#8c6a2c] hover:underline disabled:opacity-50">
          <RefreshCw size={14} className={resending ? 'animate-spin' : ''} /> Resend code
        </button>
      </div>
      <div className="mt-7 grid gap-3">
        <SubmitButton type="button" onClick={verifyForReset} loading={loading === 'reset'} disabled={!complete || !!loading}>
          <KeyRound size={16} /> Verify & set new password
        </SubmitButton>
        {kind === 'investor' && (
          <SubmitButton type="button" variant="gold" onClick={verifyAndLogin} loading={loading === 'login'} disabled={!complete || !!loading}>
            <LogIn size={16} /> Verify & sign in
          </SubmitButton>
        )}
      </div>
    </AuthShell>
  );
}

export function ResetPasswordPage({ kind = 'investor' }) {
  const flow = FLOWS[kind];
  const navigate = useNavigate();
  const location = useLocation();
  const token = location.state?.token || '';
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) { toast.error('Session expired. Please try again.'); navigate(`${flow.base}/forgot-password`); }
  }, [token, flow.base, navigate]);

  const strong = PASSWORD_REGEX.test(pw);
  const submit = async (e) => {
    e.preventDefault();
    if (!strong) return toast.error('Use 8+ characters with uppercase, lowercase, a number and a symbol (@$!%*?&_#^()-+=)');
    if (pw !== confirm) return toast.error('Passwords do not match');
    setLoading(true);
    try {
      const res = await flow.reset(token, pw);
      if (res?.success) { toast.success('Password updated — please sign in'); navigate(flow.login); }
      else toast.error(res?.message || 'Failed to reset password');
    } catch (e2) { toast.error(errMsg(e2, 'Failed to reset password')); }
    finally { setLoading(false); }
  };

  return (
    <AuthShell audience={flow.audience} title="Set a new password" subtitle="একটি শক্তিশালী নতুন পাসওয়ার্ড দিন।">
      <form onSubmit={submit} className="space-y-5">
        <div>
          <Field label="New password" icon={Lock} type={show ? 'text' : 'password'} value={pw} onChange={e => setPw(e.target.value)}
            autoComplete="new-password" placeholder="••••••••" required disabled={loading}
            trailing={<PasswordToggle shown={show} onToggle={() => setShow(v => !v)} />} />
          <p className={`mt-1.5 text-xs ${pw ? (strong ? 'text-green-700' : 'text-amber-700') : 'text-slate-400'}`}>
            {pw && strong ? 'Strong password' : '8+ characters · upper & lower case · number · symbol'}
          </p>
        </div>
        <div>
          <Field label="Confirm password" icon={KeyRound} type={show ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)}
            autoComplete="new-password" placeholder="••••••••" required disabled={loading} />
          {confirm && pw !== confirm && <p className="mt-1.5 text-xs text-red-600">Passwords do not match</p>}
        </div>
        <SubmitButton loading={loading} variant="gold">Update password</SubmitButton>
      </form>
    </AuthShell>
  );
}
