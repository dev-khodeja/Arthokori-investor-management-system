import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { User, Mail, Phone, Lock, KeyRound, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import { userSignup } from "../services/userApi";
import AuthShell, { Field, SubmitButton, PasswordToggle } from "../components/AuthShell";

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_#^()\-+=])[A-Za-z\d@$!%*?&_#^()\-+=]{8,}$/;
const BD_PHONE_REGEX = /^(?:\+8801|01)[3-9]\d{8}$/;

const Signup = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: "", email: "", phone: "", password: "", confirmPassword: "", agreeTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [accountNumber, setAccountNumber] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.fullName.trim()) newErrors.fullName = "Full name is required";
    else if (formData.fullName.length < 3) newErrors.fullName = "Name must be at least 3 characters";

    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!formData.email) newErrors.email = "Email is required";
    else if (!emailRegex.test(formData.email)) newErrors.email = "Please enter a valid email address";

    if (!formData.phone) newErrors.phone = "Mobile number is required";
    else if (!BD_PHONE_REGEX.test(formData.phone)) newErrors.phone = "Enter a valid BD number (01XXXXXXXXX or +8801XXXXXXXXX)";

    if (!formData.password) newErrors.password = "Password is required";
    else if (!PASSWORD_REGEX.test(formData.password))
      newErrors.password = "Must be 8+ chars with uppercase, lowercase, number & special char";

    if (!formData.confirmPassword) newErrors.confirmPassword = "Please confirm your password";
    else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = "Passwords do not match";

    if (!formData.agreeTerms) newErrors.agreeTerms = "Please accept the Terms & Conditions";
    return newErrors;
  };

  const getPasswordStrength = (p) => {
    if (!p) return null;
    if (p.length < 8) return { label: 'Too short', color: 'bg-red-400', bars: 1, text: 'text-red-500' };
    if (!PASSWORD_REGEX.test(p)) return { label: 'Needs uppercase, number & symbol', color: 'bg-orange-400', bars: 2, text: 'text-orange-500' };
    if (p.length >= 12) return { label: 'Strong', color: 'bg-green-600', bars: 4, text: 'text-green-700' };
    return { label: 'Good', color: 'bg-gold-500', bars: 3, text: 'text-gold-700' };
  };

  const strength = getPasswordStrength(formData.password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) { setErrors(validationErrors); return; }
    setIsLoading(true); setApiError("");
    try {
      const response = await userSignup({
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone,
        password: formData.password,
      });
      if (response?.accountNo || response?.success) {
        localStorage.setItem("token", response.token);
        localStorage.setItem("user", JSON.stringify(response));
        localStorage.setItem("accountNo", response.accountNo);
        toast.success(`Account created — your number is ${response.accountNo}`, { duration: 6000 });
        setSignupSuccess(true);
        setAccountNumber(response.accountNo);
        setFormData({ fullName: "", email: "", phone: "", password: "", confirmPassword: "", agreeTerms: false });
      } else {
        setApiError(response?.message || "Something went wrong");
        toast.error(response?.message || "Registration failed");
      }
    } catch (error) {
      const errorMsg = error.response?.data?.message || "Server connection failed. Please try again.";
      setApiError(errorMsg);
      if (errorMsg.toLowerCase().includes("email")) setErrors(p => ({ ...p, email: "This email is already registered" }));
      else if (errorMsg.toLowerCase().includes("phone")) setErrors(p => ({ ...p, phone: "This phone number is already registered" }));
      toast.error(errorMsg);
    } finally { setIsLoading(false); }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(p => ({ ...p, [name]: type === "checkbox" ? checked : value }));
    if (errors[name]) setErrors(p => ({ ...p, [name]: "" }));
    if (apiError) setApiError("");
  };

  const formatPhone = (value) => value.replace(/[^\d+]/g, "").slice(0, 14);

  const err = (k) => errors[k] && <p className="mt-1.5 text-xs text-red-600">{errors[k]}</p>;
  const invalid = (k) => (errors[k] ? "!border-red-300 !bg-red-50/40" : "");

  if (signupSuccess) {
    return (
      <AuthShell audience="investor" title="Account created" subtitle="আপনার বিনিয়োগকারী অ্যাকাউন্ট তৈরি হয়েছে।">
        <div className="rounded-2xl border border-gold-200 bg-gold-50 p-6 text-center">
          <CheckCircle2 className="mx-auto text-gold-600" size={36} />
          <p className="mt-3 text-sm text-slate-500">Your account number</p>
          <p className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] text-slate-900">{accountNumber}</p>
        </div>
        <p className="mt-5 text-sm text-slate-500">বিস্তারিত আপনার ইমেইলে পাঠানো হয়েছে। পরবর্তীতে ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।</p>
        <div className="mt-6 grid gap-3">
          <button onClick={() => navigate("/dashboard")} className="btn-gold btn-premium rounded-xl px-6 py-3.5 text-sm font-semibold">Go to dashboard</button>
          <Link to="/" className="rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50">Back to home</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      audience="investor"
      title="Open your account"
      subtitle="ফ্রি অ্যাকাউন্ট খুলুন — সাথে সাথেই অ্যাকাউন্ট নম্বর পাবেন।"
      footer={<span>ইতিমধ্যে অ্যাকাউন্ট আছে? <Link to="/login" className="font-semibold text-[#8c6a2c] hover:underline">Sign in</Link></span>}
    >
      {apiError && (
        <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{apiError}</span>
          <button type="button" onClick={() => setApiError("")} className="text-red-400 hover:text-red-600" aria-label="Dismiss">✕</button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Field label="Full name" icon={User} name="fullName" value={formData.fullName} onChange={handleChange}
            placeholder="আপনার পূর্ণ নাম" autoComplete="name" className={invalid("fullName")} />
          {err("fullName")}
        </div>
        <div>
          <Field label="Email address" icon={Mail} type="email" name="email" value={formData.email} onChange={handleChange}
            placeholder="you@example.com" autoComplete="email" className={invalid("email")} />
          {err("email")}
        </div>
        <div>
          <Field label="Mobile number" icon={Phone} type="tel" name="phone" value={formData.phone}
            onChange={e => { const val = formatPhone(e.target.value); setFormData(p => ({ ...p, phone: val })); if (errors.phone) setErrors(p => ({ ...p, phone: "" })); }}
            placeholder="01XXXXXXXXX" autoComplete="tel" className={invalid("phone")} />
          {err("phone")}
        </div>
        <div>
          <Field label="Password" icon={Lock} type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange}
            placeholder="Min 8 chars, Aa, 1, symbol" autoComplete="new-password" className={invalid("password")}
            trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword(v => !v)} />} />
          {err("password")}
          {formData.password && !errors.password && strength && (
            <div className="mt-2">
              <div className="mb-1 flex gap-1">
                {[1, 2, 3, 4].map(l => <div key={l} className={`h-1.5 flex-1 rounded-full transition-all ${l <= strength.bars ? strength.color : "bg-slate-200"}`} />)}
              </div>
              <p className={`text-xs ${strength.text}`}>{strength.label}</p>
            </div>
          )}
        </div>
        <div>
          <Field label="Confirm password" icon={KeyRound} type={showPassword ? "text" : "password"} name="confirmPassword" value={formData.confirmPassword} onChange={handleChange}
            placeholder="Re-enter password" autoComplete="new-password" className={invalid("confirmPassword")} />
          {err("confirmPassword")}
          {formData.password && formData.confirmPassword && !errors.confirmPassword && (
            <p className={`mt-1.5 text-xs ${formData.password === formData.confirmPassword ? "text-green-700" : "text-red-600"}`}>
              {formData.password === formData.confirmPassword ? "Passwords match" : "Passwords do not match"}
            </p>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input type="checkbox" name="agreeTerms" checked={formData.agreeTerms} onChange={handleChange} className="mt-0.5 h-4 w-4 shrink-0 accent-[#8c6a2c]" />
          <span className="text-sm text-slate-600">
            আমি শর্তাবলী ও গোপনীয়তা নীতিতে সম্মত। আমার দেওয়া তথ্য সঠিক।
            {err("agreeTerms")}
          </span>
        </label>

        <div className="pt-2">
          <SubmitButton loading={isLoading} variant="gold">Create account</SubmitButton>
        </div>
      </form>
    </AuthShell>
  );
};

export default Signup;
