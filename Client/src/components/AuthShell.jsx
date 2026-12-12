import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import Logo from './Logo';

const AUDIENCE = {
  investor:   { tag: 'Investor Portal',   headline: 'আপনার বিনিয়োগের সম্পূর্ণ চিত্র, এক জায়গায়।', points: ['রিয়েল-টাইম ব্যালান্স ও লেনদেন', 'প্রফিট/লস ও মাসিক রিপোর্ট', 'অ্যাডমিনের সাথে সরাসরি মেসেজ'] },
  admin:      { tag: 'Admin Console',     headline: 'সম্পূর্ণ নিয়ন্ত্রণ, সম্পূর্ণ স্বচ্ছতা।', points: ['বিনিয়োগকারী ও অনুমোদন ব্যবস্থাপনা', 'প্রফিট/লস বিতরণ ও রিপোর্ট', 'হিসাবরক্ষক ও অনুমতি নিয়ন্ত্রণ'] },
  accountant: { tag: 'Accountant Desk',   headline: 'প্রতিটি হিসাব, নির্ভুল ও যাচাইকৃত।', points: ['পেন্ডিং লেনদেন যাচাই', 'খরচ অনুমোদন', 'আর্থিক রিপোর্ট ও এক্সপোর্ট'] },
};

export default function AuthShell({ audience = 'investor', title, subtitle, children, footer }) {
  const a = AUDIENCE[audience] || AUDIENCE.investor;
  return (
    <div className="min-h-screen bg-[#0b1630] font-bangla lg:grid lg:grid-cols-[1fr_1.05fr] lg:bg-[#f8f7f3]">
      <aside className="surface-midnight relative flex flex-col gap-6 overflow-hidden px-5 pb-12 pt-6 sm:px-10 sm:pb-14 sm:pt-8 lg:justify-between lg:gap-0 lg:p-12 xl:p-16">
        <div className="grid-texture pointer-events-none absolute inset-0" />
        <div className="relative flex items-center justify-between gap-3">
          <Link to="/" aria-label="Home">
            <span className="lg:hidden"><Logo variant="light" size="sm" /></span>
            <span className="hidden lg:inline"><Logo variant="light" /></span>
          </Link>
          <span className="rounded-full border border-[#cfa75c]/30 bg-[#cfa75c]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e6cf98] sm:text-[11px]">{a.tag}</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="font-display text-2xl font-semibold leading-snug text-white sm:text-3xl lg:text-4xl lg:leading-tight xl:text-[2.75rem]">{a.headline}</h2>
          <div className="gold-rule my-5 w-20 opacity-80 lg:my-8 lg:w-24" />
          <ul className="flex flex-wrap gap-2 lg:block lg:space-y-4">
            {a.points.map(p => (
              <li key={p} className="flex items-center gap-2 rounded-full bg-white/[0.06] py-1.5 pl-1.5 pr-3 text-xs text-white/75 ring-1 ring-white/10 sm:text-sm lg:gap-3 lg:bg-transparent lg:p-0 lg:text-base lg:text-white/70 lg:ring-0">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#cfa75c]/15 text-[#e6cf98] lg:h-7 lg:w-7"><ShieldCheck size={14} /></span>
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative hidden text-xs text-white/40 lg:block">© {new Date().getFullYear()} Arthokori</p>
      </aside>

      <main className="relative -mt-6 flex flex-col rounded-t-[1.75rem] bg-[#f8f7f3] px-5 pb-10 pt-6 shadow-[0_-12px_40px_-20px_rgba(0,0,0,0.5)] sm:px-10 lg:mt-0 lg:min-h-screen lg:rounded-none lg:px-16 lg:py-8 lg:shadow-none">
        <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-none">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition">
            <ArrowLeft size={16} /> হোম
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8 lg:py-10">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#8c6a2c]">{a.tag}</p>
          <h1 className="mt-3 font-display text-3xl font-semibold text-slate-900 sm:text-[2.1rem]">{title}</h1>
          {subtitle && <p className="mt-2 text-sm leading-relaxed text-slate-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-slate-200 pt-6 text-sm text-slate-500">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function Field({ label, icon: Icon, right, trailing, ...props }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-700">{label}{right}</span>}
      <span className="relative block">
        {Icon && <Icon size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />}
        <input {...props} className={`field ${Icon ? 'pl-11' : ''} ${trailing ? 'pr-12' : ''} ${props.className || ''}`} />
        {trailing && <span className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</span>}
      </span>
    </label>
  );
}

export function SubmitButton({ loading, children, variant = 'navy', type = 'submit', disabled, ...props }) {
  return (
    <button type={type} disabled={loading || disabled} {...props}
      className={`${variant === 'gold' ? 'btn-gold' : 'btn-navy'} btn-premium flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60`}>
      {loading ? <span className={`h-5 w-5 animate-spin rounded-full border-2 ${variant === 'gold' ? 'border-[#0f1a33]/30 border-t-[#0f1a33]' : 'border-white/30 border-t-white'}`} /> : children}
    </button>
  );
}

export function PasswordToggle({ shown, onToggle }) {
  return (
    <button type="button" onClick={onToggle} aria-label={shown ? 'Hide password' : 'Show password'}
      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-slate-700">
      {shown ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );
}
