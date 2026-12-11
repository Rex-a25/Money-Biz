import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LogIn,
  Lock,
  Mail,
  AlertCircle,
  Loader2,
  ShieldCheck,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  Award,
  Users,
} from 'lucide-react';
import { Button } from '../Components/ui/Button';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, error: authError, clearError } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLocalError('');
    clearError();

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setLocalError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(cleanEmail, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      // Do not disclose whether an email exists
      const serverMsg = err?.data?.message || err?.message;
      if (serverMsg && typeof serverMsg === 'string' && serverMsg.toLowerCase().includes('too many')) {
        setLocalError('Too many failed sign-in attempts. Please try again later.');
      } else {
        setLocalError('Invalid email or password. Please verify your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex transition-colors">
      {/* Left Institutional Branding Showcase (Reference 3 VIDYA Coaching Institute) */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#0c1c36] text-white p-12 flex-col justify-between relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-96 h-96 rounded-full bg-blue-600/10 blur-3xl pointer-events-none" />

        {/* Top Branding */}
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-lg shadow-sm">
              BP
            </div>
            <div>
              <span className="text-xl font-black tracking-tight text-white">
                Biz<span className="text-amber-400">Pilot</span>
              </span>
              <p className="text-[10px] uppercase tracking-widest text-slate-300 font-bold">
                School Operating System
              </p>
            </div>
          </div>
        </div>

        {/* Center VIDYA Hero Content */}
        <div className="relative z-10 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold tracking-wider uppercase backdrop-blur-xs border border-white/10">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Shape Your Future</span>
          </div>

          <h1 className="text-4xl xl:text-5xl font-black tracking-tight leading-tight text-white">
            Better Learning.<br />
            <span className="text-amber-400">Brighter Future.</span>
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed">
            Enterprise multi-tenant school operating system with verifiable academic gradebooks, daily attendance roll call, and immutable parent portal records.
          </p>

          {/* 4 VIDYA Trust Metrics Strip */}
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-amber-400 shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-black text-white">5,000+</p>
                <p className="text-[11px] text-slate-300">Enrolled Learners</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-black text-white">100%</p>
                <p className="text-[11px] text-slate-300">Tenant Isolation</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-cyan-400 shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-black text-white">Audited</p>
                <p className="text-[11px] text-slate-300">Report Calculations</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-rose-400 shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-black text-white">Verified</p>
                <p className="text-[11px] text-slate-300">Parent Engagement</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Trust Badge */}
        <div className="relative z-10 flex items-center gap-3 pt-4 border-t border-white/10 text-xs text-slate-400">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Powered by Neon Lakebase Postgres • Strict Session Cookie Security</span>
        </div>
      </div>

      {/* Right Column: Authentication Card */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center py-12 px-6 sm:px-12 lg:px-16">
        <div className="max-w-md w-full mx-auto space-y-8">
          {/* Mobile Header */}
          <div className="lg:hidden text-center mb-4">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-400 text-slate-950 font-black text-xl mb-3 shadow-sm">
              BP
            </div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">
              Biz<span className="text-blue-600 dark:text-amber-400">Pilot</span>
            </h2>
            <p className="text-xs uppercase tracking-widest text-slate-400 font-bold mt-0.5">
              Enterprise School Operating System
            </p>
          </div>

          <div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-amber-400 flex items-center justify-center mb-4 border border-blue-100 dark:border-slate-700 shadow-2xs">
              <LogIn className="w-6 h-6" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Sign in to your portal
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Enter your authorized school credentials to access administrative, teaching, parent, or student tools.
            </p>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-start gap-3 text-xs text-rose-800 dark:text-rose-200 shadow-2xs"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="font-semibold leading-relaxed">{displayedError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label
                htmlFor="email-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="email-input"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@school.edu"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-amber-400 transition-colors shadow-2xs"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password-input"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="password-input"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-amber-400 transition-colors shadow-2xs"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={submitting}
                variant="primary"
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <span>Sign In to School OS</span>
                )}
              </Button>
            </div>
          </form>

          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
            Need to onboard a school or accept an invitation?{' '}
            <Link
              to="/signup"
              className="font-bold text-blue-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
            >
              School Onboarding & Invitations
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
