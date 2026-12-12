import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { userLogin } from '../services/userApi';
import AuthShell, { Field, SubmitButton, PasswordToggle } from '../components/AuthShell';

export default function Login() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) { toast.error('Email and password are required'); return; }
    try {
      setLoading(true);
      const response = await userLogin({ email: formData.email.trim(), password: formData.password });
      if (response?.success) {
        localStorage.setItem('token', response.token);
        localStorage.setItem('accountNo', response.accountNo);
        localStorage.setItem('user', JSON.stringify({
          token: response.token,
          accountNo: response.accountNo,
          fullName: response.fullName,
          email: response.email,
          balance: response.balance,
          role: response.role,
        }));
        toast.success(`Welcome back, ${response.fullName}!`);
        navigate('/dashboard');
      } else {
        toast.error(response?.message || 'Login failed');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Invalid email or password');
    } finally { setLoading(false); }
  };

  return (
    <AuthShell
      audience="investor"
      title="Welcome back"
      subtitle="আপনার বিনিয়োগকারী অ্যাকাউন্টে সাইন ইন করুন।"
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>নতুন? <Link to="/signup" className="font-semibold text-[#8c6a2c] hover:underline">অ্যাকাউন্ট খুলুন</Link></span>
          <span className="flex gap-4">
            <Link to="/adminlogin" className="hover:text-slate-900">Admin</Link>
            <Link to="/accountant/login" className="hover:text-slate-900">Accountant</Link>
          </span>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Email address" icon={Mail} type="email" value={formData.email}
          onChange={e => setFormData({ ...formData, email: e.target.value })}
          placeholder="you@example.com" autoComplete="email" required disabled={loading} />
        <Field label="Password" icon={Lock} type={showPassword ? 'text' : 'password'} value={formData.password}
            onChange={e => setFormData({ ...formData, password: e.target.value })}
            placeholder="••••••••" autoComplete="current-password" required disabled={loading} trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword(v => !v)} />}
            right={<Link to="/forgot-password" className="text-xs font-semibold text-[#8c6a2c] hover:underline">Forgot password?</Link>} />
        <div className="pt-2">
          <SubmitButton loading={loading} variant="gold">Sign in</SubmitButton>
        </div>
      </form>
    </AuthShell>
  );
}
