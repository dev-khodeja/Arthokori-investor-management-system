import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ShieldCheck, LineChart, Wallet, CheckCircle2, MessageSquare, FileSpreadsheet,
  Bell, Users, ArrowRight, LogIn, UserPlus, Briefcase, Calculator, Lock, Menu, X,
  Send, Sparkles, TrendingUp,
} from 'lucide-react';
import { sendContactMessage } from '../services/api';
import Logo from '../components/Logo';

const PORTALS = [
  {
    key: 'investor', icon: Wallet, title: 'বিনিয়োগকারী', en: 'Investor',
    desc: 'আপনার ব্যালান্স, লেনদেন, প্রফিট/লস ও স্টেটমেন্ট দেখুন।',
    to: '/login', cta: 'Investor Login', secondary: { to: '/signup', label: 'নতুন অ্যাকাউন্ট' },
  },
  {
    key: 'admin', icon: Briefcase, title: 'অ্যাডমিন', en: 'Admin',
    desc: 'বিনিয়োগকারী, অনুমোদন, রিপোর্ট ও সম্পূর্ণ সিস্টেম পরিচালনা।',
    to: '/adminlogin', cta: 'Admin Login',
  },
  {
    key: 'accountant', icon: Calculator, title: 'হিসাবরক্ষক', en: 'Accountant',
    desc: 'লেনদেন যাচাই, খরচ অনুমোদন ও আর্থিক রিপোর্ট।',
    to: '/accountant/login', cta: 'Accountant Login',
  },
];

const FEATURES = [
  { icon: LineChart, title: 'রিয়েল-টাইম ড্যাশবোর্ড', desc: 'মোট বিনিয়োগ, ব্যালান্স ও মাসিক পারফরম্যান্স — এক নজরে।' },
  { icon: CheckCircle2, title: 'অনুমোদন ভিত্তিক লেনদেন', desc: 'প্রতিটি অ্যাড মানি, উইথড্র ও ট্রান্সফার অ্যাডমিন যাচাই করে অনুমোদন করেন।' },
  { icon: TrendingUp, title: 'প্রফিট ও লস ট্র্যাকিং', desc: 'প্রতিটি বিনিয়োগকারীর প্রফিট/লস স্বয়ংক্রিয়ভাবে হিসাব ও নোটিফাই।' },
  { icon: FileSpreadsheet, title: 'স্টেটমেন্ট ও রিপোর্ট', desc: 'মাসিক/বার্ষিক রিপোর্ট ও Excel স্টেটমেন্ট এক ক্লিকে।' },
  { icon: MessageSquare, title: 'সরাসরি মেসেজিং', desc: 'বিনিয়োগকারী, অ্যাডমিন ও হিসাবরক্ষকের মধ্যে নিরাপদ চ্যাট।' },
  { icon: Bell, title: 'ইমেইল ও পুশ নোটিফিকেশন', desc: 'অনুমোদন, প্রফিট বা নতুন মেসেজ — সাথে সাথে জানুন।' },
];

const STEPS = [
  { n: '01', title: 'অ্যাকাউন্ট খুলুন', desc: 'সাইন আপ করলেই একটি ইউনিক অ্যাকাউন্ট নম্বর পাবেন।' },
  { n: '02', title: 'বিনিয়োগ জমা দিন', desc: 'অ্যাড মানি রিকোয়েস্ট ও পেমেন্ট প্রুফ আপলোড করুন।' },
  { n: '03', title: 'অনুমোদন ও আপডেট', desc: 'অ্যাডমিন অনুমোদন দিলে ব্যালান্স ও রিপোর্ট আপডেট হয়।' },
];

function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled ? 'bg-[#0b1630]/90 backdrop-blur-xl border-b border-white/5 shadow-lg shadow-black/10' : 'bg-transparent'}`}>
      <nav className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
        <Link to="/" aria-label="Arthokori home"><Logo variant="light" /></Link>

        <div className="hidden items-center gap-8 text-sm text-white/70 md:flex">
          <a href="#portals" className="hover:text-white transition">পোর্টাল</a>
          <a href="#features" className="hover:text-white transition">ফিচার</a>
          <a href="#how" className="hover:text-white transition">কীভাবে কাজ করে</a>
          <a href="#contact" className="hover:text-white transition">যোগাযোগ</a>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <Link to="/adminlogin" className="rounded-full px-4 py-2 text-sm font-medium text-white/80 hover:text-white hover:bg-white/5 transition">Admin</Link>
          <Link to="/accountant/login" className="rounded-full px-4 py-2 text-sm font-medium text-white/80 hover:text-white hover:bg-white/5 transition">Accountant</Link>
          <Link to="/login" className="btn-gold btn-premium inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold">
            <LogIn size={16} /> Investor Login
          </Link>
        </div>

        <button onClick={() => setOpen(v => !v)} className="md:hidden rounded-xl p-2 text-white hover:bg-white/10" aria-label="Menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {open && (
        <div className="md:hidden border-t border-white/10 bg-[#0b1630]/95 backdrop-blur-xl px-5 pb-6 pt-3">
          <div className="flex flex-col gap-1 text-white/80">
            {[['#portals', 'পোর্টাল'], ['#features', 'ফিচার'], ['#how', 'কীভাবে কাজ করে'], ['#contact', 'যোগাযোগ']].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-white/5">{label}</a>
            ))}
          </div>
          <div className="mt-4 grid gap-2">
            <Link to="/login" className="btn-gold rounded-xl px-4 py-3 text-center text-sm font-semibold">Investor Login</Link>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/adminlogin" className="rounded-xl border border-white/15 px-4 py-3 text-center text-sm font-medium text-white">Admin Login</Link>
              <Link to="/accountant/login" className="rounded-xl border border-white/15 px-4 py-3 text-center text-sm font-medium text-white">Accountant</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function HeroPreview() {
  const bars = [38, 52, 46, 61, 58, 72, 69, 84];
  return (
    <div className="relative animate-float-slow">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-tr from-[#cfa75c]/25 via-transparent to-[#3d5d99]/30 blur-2xl" />
      <div className="relative glass-dark rounded-[1.75rem] p-6 shadow-2xl shadow-black/40">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Portfolio balance</p>
            <p className="mt-2 font-display text-4xl font-semibold text-white">৳ 12,48,500</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-[#e6cf98] ring-1 ring-[#cfa75c]/30">
            <TrendingUp size={13} /> +8.4%
          </span>
        </div>

        <div className="mt-6 flex h-32 items-end gap-2.5">
          {bars.map((h, i) => (
            <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-[#8c6a2c] to-[#e6cf98]" style={{ height: `${h}%`, opacity: 0.55 + i * 0.055 }} />
          ))}
        </div>
        <div className="gold-rule mt-4 opacity-60" />

        <div className="mt-5 space-y-3">
          {[
            ['Profit credited', '+ ৳ 18,200', 'text-[#e6cf98]'],
            ['Withdrawal approved', '− ৳ 25,000', 'text-white/80'],
            ['Add money · pending', '৳ 50,000', 'text-white/50'],
          ].map(([label, amt, cls]) => (
            <div key={label} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-4 py-3">
              <span className="text-sm text-white/70">{label}</span>
              <span className={`text-sm font-semibold ${cls}`}>{amt}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute -left-6 -bottom-6 hidden sm:flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-premium-lg">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#0f1a33] text-[#e6cf98]"><ShieldCheck size={20} /></div>
        <div>
          <p className="text-xs text-slate-500">Every transaction</p>
          <p className="text-sm font-semibold text-slate-900">Admin-verified</p>
        </div>
      </div>
    </div>
  );
}

function ContactForm() {
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [sending, setSending] = useState(false);
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('নাম লিখুন');
    if (!form.phone.trim() && !form.email.trim()) return toast.error('ফোন অথবা ইমেইল দিন');
    setSending(true);
    try {
      await sendContactMessage(form);
      toast.success('বার্তা পাঠানো হয়েছে — আমরা শীঘ্রই যোগাযোগ করব।');
      setForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'বার্তা পাঠানো যায়নি, আবার চেষ্টা করুন।');
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-[1.75rem] bg-white p-6 sm:p-8 shadow-premium-lg ring-1 ring-slate-200/70">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-slate-700">নাম</label>
          <input className="field" value={form.name} onChange={set('name')} placeholder="আপনার নাম" maxLength={100} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">ফোন</label>
          <input className="field" value={form.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" maxLength={30} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">ইমেইল</label>
          <input className="field" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" maxLength={150} />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-slate-700">বার্তা</label>
          <textarea className="field min-h-[120px] resize-y" value={form.message} onChange={set('message')} placeholder="কীভাবে সাহায্য করতে পারি?" maxLength={3000} />
        </div>
      </div>
      <button disabled={sending} className="btn-navy btn-premium mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold disabled:opacity-60">
        {sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Send size={16} />}
        {sending ? 'পাঠানো হচ্ছে…' : 'বার্তা পাঠান'}
      </button>
    </form>
  );
}

export default function Index() {
  useEffect(() => { document.title = 'Arthokori — Investor Management'; }, []);

  return (
    <div className="min-h-screen bg-[#f8f7f3] font-bangla text-slate-800">
      <Nav />

      <section className="surface-midnight relative overflow-hidden pt-28 pb-24 lg:pt-36 lg:pb-32">
        <div className="grid-texture pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-5 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#cfa75c]/30 bg-[#cfa75c]/10 px-4 py-1.5 text-xs font-medium tracking-wide text-[#e6cf98]">
              <Sparkles size={14} /> Investor Management System
            </span>
            <h1 className="mt-6 font-display text-4xl font-semibold leading-[1.15] text-white sm:text-5xl lg:text-[3.6rem]">
              আপনার বিনিয়োগ, <br className="hidden sm:block" />
              <span className="text-gold-foil">স্বচ্ছ ও নিরাপদ</span> ব্যবস্থাপনায়
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">
              অর্থকরী — বিনিয়োগকারী, অ্যাডমিন ও হিসাবরক্ষকের জন্য একটি সম্পূর্ণ প্ল্যাটফর্ম। প্রতিটি লেনদেন যাচাইকৃত, প্রতিটি টাকার হিসাব পরিষ্কার।
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/login" className="btn-gold btn-premium inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold">
                <LogIn size={17} /> Investor Login
              </Link>
              <Link to="/signup" className="btn-premium inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-7 py-3.5 text-sm font-semibold text-white hover:bg-white/10">
                <UserPlus size={17} /> অ্যাকাউন্ট খুলুন
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/55">
              <span>স্টাফ লগইন:</span>
              <Link to="/adminlogin" className="inline-flex items-center gap-1.5 font-medium text-white/80 hover:text-[#e6cf98] transition">
                <Briefcase size={15} /> Admin
              </Link>
              <span className="h-4 w-px bg-white/15" />
              <Link to="/accountant/login" className="inline-flex items-center gap-1.5 font-medium text-white/80 hover:text-[#e6cf98] transition">
                <Calculator size={15} /> Accountant
              </Link>
            </div>

            <div className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[['১০০%', 'যাচাইকৃত লেনদেন'], ['২৪/৭', 'অ্যাকাউন্ট অ্যাক্সেস'], ['৩', 'আলাদা পোর্টাল']].map(([v, l]) => (
                <div key={l}>
                  <p className="font-display text-2xl font-semibold text-white">{v}</p>
                  <p className="mt-1 text-xs text-white/50">{l}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="animate-fade-up [animation-delay:.15s]">
            <HeroPreview />
          </div>
        </div>
      </section>

      <section id="portals" className="relative -mt-14 pb-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="grid gap-5 md:grid-cols-3">
            {PORTALS.map(({ key, icon: Icon, title, en, desc, to, cta, secondary }) => (
              <div key={key} className="group relative flex flex-col rounded-[1.5rem] bg-white p-7 shadow-premium-lg ring-1 ring-slate-200/70 transition duration-300 hover:-translate-y-1 hover:shadow-premium-xl">
                <div className="flex items-center justify-between">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#0f1a33] text-[#e6cf98]">
                    <Icon size={22} />
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">{en}</span>
                </div>
                <h3 className="mt-6 font-display text-2xl font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">{desc}</p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link to={to} className={`${key === 'investor' ? 'btn-gold' : 'btn-navy'} btn-premium inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold`}>
                    {cta} <ArrowRight size={15} />
                  </Link>
                  {secondary && (
                    <Link to={secondary.to} className="text-sm font-medium text-slate-600 hover:text-slate-900 underline-offset-4 hover:underline">{secondary.label}</Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#8c6a2c]">Features</p>
            <h2 className="mt-3 font-display text-3xl font-semibold text-slate-900 sm:text-4xl">বিনিয়োগ ব্যবস্থাপনার সব কিছু, এক জায়গায়</h2>
            <p className="mt-4 text-slate-500">হিসাবের খাতা থেকে মুক্তি — প্রতিটি টাকার গতিপথ ডিজিটালি ট্র্যাক করুন।</p>
          </div>

          <div className="mt-14 grid gap-px overflow-hidden rounded-[1.75rem] bg-slate-200/70 ring-1 ring-slate-200/70 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white p-8 transition hover:bg-[#fbf8f0]">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#f5edd8] text-[#8c6a2c]"><Icon size={21} /></div>
                <h3 className="mt-5 text-lg font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="surface-midnight relative overflow-hidden py-20 lg:py-28">
        <div className="grid-texture pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
          <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#cfa75c]">How it works</p>
              <h2 className="mt-3 font-display text-3xl font-semibold text-white sm:text-4xl">তিন ধাপে শুরু করুন</h2>
              <p className="mt-4 max-w-md text-white/60">প্রতিটি রিকোয়েস্ট অ্যাডমিন বা হিসাবরক্ষক যাচাই করেন — তাই আপনার ব্যালান্স সবসময় নির্ভুল।</p>
              <Link to="/signup" className="btn-gold btn-premium mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold">
                এখনই অ্যাকাউন্ট খুলুন <ArrowRight size={16} />
              </Link>
            </div>
            <ol className="space-y-4">
              {STEPS.map(({ n, title, desc }) => (
                <li key={n} className="glass-dark flex gap-5 rounded-2xl p-6">
                  <span className="font-display text-3xl font-semibold text-gold-foil">{n}</span>
                  <div>
                    <h3 className="text-lg font-semibold text-white">{title}</h3>
                    <p className="mt-1 text-sm text-white/60">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 sm:grid-cols-3 lg:px-8">
          {[
            [Lock, 'এনক্রিপ্টেড পাসওয়ার্ড', 'bcrypt হ্যাশিং ও OTP ভিত্তিক পাসওয়ার্ড রিসেট।'],
            [ShieldCheck, 'রোল-ভিত্তিক অ্যাক্সেস', 'অ্যাডমিন, হিসাবরক্ষক ও বিনিয়োগকারী — প্রত্যেকের আলাদা অনুমতি।'],
            [Users, 'অডিট লগ', 'কে কখন কী অনুমোদন করেছেন — সব রেকর্ড থাকে।'],
          ].map(([Icon, title, desc]) => (
            <div key={title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white/60 p-6">
              <Icon className="mt-0.5 shrink-0 text-[#8c6a2c]" size={22} />
              <div>
                <h3 className="font-semibold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-500">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="contact" className="pb-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-2 lg:items-center lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#8c6a2c]">Contact</p>
            <h2 className="mt-3 font-display text-3xl font-semibold text-slate-900 sm:text-4xl">প্রশ্ন আছে? আমাদের লিখুন</h2>
            <p className="mt-4 max-w-md text-slate-500">বিনিয়োগ, অ্যাকাউন্ট বা যেকোনো বিষয়ে জানতে বার্তা পাঠান — অ্যাডমিন টিম সরাসরি উত্তর দেবেন।</p>
            <div className="mt-8 space-y-3 text-sm">
              <Link to="/login" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 hover:border-[#cfa75c] transition">
                <span className="font-medium text-slate-800">ইতিমধ্যে বিনিয়োগকারী? লগইন করুন</span><ArrowRight size={16} className="text-[#8c6a2c]" />
              </Link>
              <Link to="/forgot-password" className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 hover:border-[#cfa75c] transition">
                <span className="font-medium text-slate-800">পাসওয়ার্ড ভুলে গেছেন?</span><ArrowRight size={16} className="text-[#8c6a2c]" />
              </Link>
            </div>
          </div>
          <ContactForm />
        </div>
      </section>

      <footer className="surface-midnight text-white/60">
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
          <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
            <div className="max-w-sm">
              <Logo variant="light" />
              <p className="mt-4 text-sm leading-relaxed">বিনিয়োগকারী ব্যবস্থাপনার জন্য একটি নিরাপদ, স্বচ্ছ ও আধুনিক প্ল্যাটফর্ম।</p>
            </div>
            <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
              <div>
                <p className="mb-3 font-semibold text-white">Investor</p>
                <ul className="space-y-2">
                  <li><Link to="/login" className="hover:text-white">Login</Link></li>
                  <li><Link to="/signup" className="hover:text-white">Open account</Link></li>
                  <li><Link to="/forgot-password" className="hover:text-white">Reset password</Link></li>
                </ul>
              </div>
              <div>
                <p className="mb-3 font-semibold text-white">Staff</p>
                <ul className="space-y-2">
                  <li><Link to="/adminlogin" className="hover:text-white">Admin login</Link></li>
                  <li><Link to="/accountant/login" className="hover:text-white">Accountant login</Link></li>
                </ul>
              </div>
              <div>
                <p className="mb-3 font-semibold text-white">Explore</p>
                <ul className="space-y-2">
                  <li><a href="#features" className="hover:text-white">Features</a></li>
                  <li><a href="#contact" className="hover:text-white">Contact</a></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="gold-rule mt-12 opacity-40" />
          <p className="mt-6 text-xs text-white/40">© {new Date().getFullYear()} Arthokori. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
