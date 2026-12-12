import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import AuthShell, { Field, SubmitButton, PasswordToggle } from '../components/AuthShell';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) { toast.error('Please enter both email and password'); return; }
    setLoading(true);
    try {
      const result = await login(email.trim(), password);
      if (result.success) {
        toast.success(`Welcome back, ${result.name}!`);
        navigate(result.data?.role === 'accountant' ? '/accountant/dashboard' : '/admindashboard');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      audience="admin"
      title="Admin sign in"
      subtitle="অ্যাডমিন কনসোলে প্রবেশ করুন।"
      footer={
        <div className="flex items-center justify-between">
          <Link to="/accountant/login" className="hover:text-slate-900">Accountant login →</Link>
          <Link to="/login" className="hover:text-slate-900">Investor login</Link>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Email address" icon={Mail} type="email" value={email} onChange={e => setEmail(e.target.value)}
          placeholder="admin@example.com" autoComplete="username" required disabled={loading} />
        <Field label="Password" icon={Lock} type={showPassword ? 'text' : 'password'} value={password}
            onChange={e => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password"
            required disabled={loading} trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword(v => !v)} />}
            right={<Link to="/admin/forgot-password" className="text-xs font-semibold text-[#8c6a2c] hover:underline">Forgot password?</Link>} />
        <div className="pt-2">
          <SubmitButton loading={loading}>Sign in to console</SubmitButton>
        </div>
      </form>
    </AuthShell>
  );
}
