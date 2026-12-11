import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { schoolsApi } from '../api/schools';
import { membershipsApi } from '../api/memberships';
import {
  Building2,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  ShieldCheck,
  GraduationCap,
  Award,
  Users,
  Mail,
  Lock,
  Phone,
  User,
  Hash,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../Components/ui/Card';
import { Button } from '../Components/ui/Button';

export const Signup = () => {
  const [activeTab, setActiveTab] = useState('onboard'); // 'onboard' | 'invitation'
  const navigate = useNavigate();

  // Onboard form state
  const [schoolData, setSchoolData] = useState({
    name: '',
    slug: '',
    contactEmail: '',
    phone: '',
    adminEmail: '',
    adminPassword: '',
    adminFullName: '',
  });
  const [onboardLoading, setOnboardLoading] = useState(false);
  const [onboardError, setOnboardError] = useState('');
  const [onboardSuccess, setOnboardSuccess] = useState(false);

  // Invitation accept form state
  const [invitationToken, setInvitationToken] = useState('');
  const [invitationLoading, setInvitationLoading] = useState(false);
  const [invitationError, setInvitationError] = useState('');
  const [invitationSuccess, setInvitationSuccess] = useState(false);

  const handleOnboardSubmit = async (e) => {
    e.preventDefault();
    setOnboardLoading(true);
    setOnboardError('');
    setOnboardSuccess(false);

    try {
      await schoolsApi.onboardSchool({
        name: schoolData.name.trim(),
        slug: schoolData.slug.trim(),
        contactEmail: schoolData.contactEmail.trim(),
        phone: schoolData.phone.trim(),
        adminEmail: schoolData.adminEmail.trim(),
        adminPassword: schoolData.adminPassword,
        adminFullName: schoolData.adminFullName.trim(),
      });
      setOnboardSuccess(true);
    } catch (err) {
      const backendMsg = err?.data?.message;
      let formattedMsg = '';

      if (Array.isArray(backendMsg)) {
        formattedMsg = backendMsg.join('\n');
      } else if (typeof backendMsg === 'string') {
        formattedMsg = backendMsg;
      } else {
        formattedMsg =
          err?.message ||
          'Public school onboarding is currently disabled pending email delivery verification. Please contact platform support.';
      }

      setOnboardError(formattedMsg);
    } finally {
      setOnboardLoading(false);
    }
  };

  const handleInvitationSubmit = async (e) => {
    e.preventDefault();
    setInvitationLoading(true);
    setInvitationError('');
    setInvitationSuccess(false);

    try {
      await membershipsApi.acceptInvitation(invitationToken.trim());
      setInvitationSuccess(true);
    } catch (err) {
      setInvitationError(
        err?.data?.message ||
          err?.message ||
          'Invalid, expired, or already accepted invitation token.'
      );
    } finally {
      setInvitationLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex transition-colors">
      {/* Left Institutional Branding Showcase (Reference 3 VIDYA Coaching Institute) */}
      <div className="hidden lg:flex lg:w-5/12 bg-[#0c1c36] text-white p-12 flex-col justify-between relative overflow-hidden">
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

        {/* Center Content */}
        <div className="relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold tracking-wider uppercase backdrop-blur-xs border border-white/10">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Institutional Onboarding</span>
          </div>

          <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-tight text-white">
            Architected for<br />
            <span className="text-amber-400">School Excellence.</span>
          </h1>

          <p className="text-xs xl:text-sm text-slate-300 leading-relaxed">
            Provision modern educational infrastructure with unified role portals for platform operators, school principals, teachers, parents, and students.
          </p>

          {/* 4 Feature Points */}
          <div className="space-y-3.5 pt-2">
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-amber-400 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <span>Dedicated Multi-Tenant Isolation in PostgreSQL</span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400 shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <span>Automated Academic Terms, Classes & Subject Allocations</span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-cyan-400 shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <span>Continuous Assessment Scoring & Audited Report Cards</span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-rose-400 shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <span>Verified Direct Parent Engagement & Attendance Roll Call</span>
            </div>
          </div>
        </div>

        {/* Bottom Trust Badge */}
        <div className="relative z-10 flex items-center gap-2 pt-4 border-t border-white/10 text-xs text-slate-400">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Enterprise Grade • Encrypted Invitation Tokens</span>
        </div>
      </div>

      {/* Right Form Column */}
      <div className="w-full lg:w-7/12 flex flex-col justify-center py-10 px-6 sm:px-12 lg:px-16 overflow-y-auto">
        <div className="max-w-xl w-full mx-auto space-y-6">
          {/* Mobile Header */}
          <div className="lg:hidden text-center mb-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-400 text-slate-950 font-black text-xl mb-3 shadow-sm">
              BP
            </div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">
              Biz<span className="text-blue-600 dark:text-amber-400">Pilot</span>
            </h2>
            <p className="text-xs uppercase tracking-widest text-slate-400 font-bold mt-0.5">
              Institutional Access & Onboarding
            </p>
          </div>

          <Card className="shadow-lg border-slate-200 dark:border-slate-800">
            {/* Akkhor-Style Segmented Tab Toggle (Reference 2) */}
            <div className="grid grid-cols-2 p-1.5 m-5 mb-0 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold shadow-inner">
              <button
                type="button"
                onClick={() => setActiveTab('onboard')}
                className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 ${
                  activeTab === 'onboard'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Building2 className="w-4 h-4 text-blue-600 dark:text-amber-400" />
                <span>Register Institution</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('invitation')}
                className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 ${
                  activeTab === 'invitation'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <KeyRound className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Accept Invitation</span>
              </button>
            </div>

            {activeTab === 'onboard' && (
              <>
                <CardHeader className="pt-5 pb-2">
                  <CardTitle className="text-xl">School Institution Onboarding</CardTitle>
                  <CardDescription className="text-xs">
                    Register a new educational organization with its primary school administrator credentials.
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-6 pt-2 space-y-4">
                  {/* Security Notice */}
                  <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-gradient-to-r from-amber-50/80 to-amber-100/40 dark:from-amber-950/40 dark:to-slate-900 text-xs text-amber-900 dark:text-amber-200 space-y-1 shadow-2xs">
                    <div className="flex items-center gap-2 font-bold">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Public Registration Advisory</span>
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90">
                      Public self-service registration requires verified institutional SMTP domain records. Pre-configured schools can be logged into directly.
                    </p>
                  </div>

                  {onboardError && (
                    <div
                      role="alert"
                      className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200 shadow-2xs"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span className="font-semibold whitespace-pre-line leading-relaxed">{onboardError}</span>
                    </div>
                  )}

                  {onboardSuccess ? (
                    <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-3 shadow-2xs">
                      <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Application Received
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Please check your email to verify your administrator account before signing in.
                      </p>
                      <Link to="/login" className="inline-block mt-2">
                        <Button variant="primary">Proceed to Sign In</Button>
                      </Link>
                    </div>
                  ) : (
                    <form onSubmit={handleOnboardSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            School Institution Name
                          </label>
                          <div className="relative">
                            <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                            <input
                              type="text"
                              required
                              value={schoolData.name}
                              onChange={(e) =>
                                setSchoolData({
                                  ...schoolData,
                                  name: e.target.value,
                                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                                })
                              }
                              placeholder="Apex Academy Lagos"
                              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            School Slug Identifier
                          </label>
                          <div className="relative">
                            <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                            <input
                              type="text"
                              required
                              value={schoolData.slug}
                              onChange={(e) => setSchoolData({ ...schoolData, slug: e.target.value })}
                              placeholder="apex-academy-lagos"
                              className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Official Contact Email
                          </label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                            <input
                              type="email"
                              required
                              maxLength={255}
                              value={schoolData.contactEmail}
                              onChange={(e) => setSchoolData({ ...schoolData, contactEmail: e.target.value })}
                              placeholder="contact@apexacademy.edu"
                              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Official Phone Number
                          </label>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                            <input
                              type="tel"
                              required
                              minLength={5}
                              maxLength={50}
                              value={schoolData.phone}
                              onChange={(e) => setSchoolData({ ...schoolData, phone: e.target.value })}
                              placeholder="+234 801 234 5678"
                              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3.5">
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          Primary Administrator Account
                        </p>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Administrator Full Name
                          </label>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                            <input
                              type="text"
                              required
                              value={schoolData.adminFullName}
                              onChange={(e) =>
                                setSchoolData({ ...schoolData, adminFullName: e.target.value })
                              }
                              placeholder="Dr. Samuel Adebayo"
                              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                              Admin Email Address
                            </label>
                            <div className="relative">
                              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                              <input
                                type="email"
                                required
                                value={schoolData.adminEmail}
                                onChange={(e) =>
                                  setSchoolData({ ...schoolData, adminEmail: e.target.value })
                                }
                                placeholder="principal@apexacademy.edu"
                                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                              Password (min 12 chars)
                            </label>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                              <input
                                type="password"
                                required
                                minLength={12}
                                value={schoolData.adminPassword}
                                onChange={(e) =>
                                  setSchoolData({ ...schoolData, adminPassword: e.target.value })
                                }
                                placeholder="••••••••••••••••"
                                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2">
                        <Button
                          type="submit"
                          disabled={onboardLoading}
                          variant="primary"
                          className="w-full flex items-center justify-center gap-2 py-3 font-bold text-sm rounded-xl"
                        >
                          {onboardLoading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Submitting Application...</span>
                            </>
                          ) : (
                            <span>Submit Onboarding Application</span>
                          )}
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </>
            )}

            {activeTab === 'invitation' && (
              <>
                <CardHeader className="pt-5 pb-2">
                  <CardTitle className="text-xl">Accept School Invitation</CardTitle>
                  <CardDescription className="text-xs">
                    Enter the secure verification token dispatched to your email by school administration.
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-6 pt-2 space-y-4">
                  {invitationError && (
                    <div
                      role="alert"
                      className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200 shadow-2xs"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span className="font-semibold leading-relaxed">{invitationError}</span>
                    </div>
                  )}

                  {invitationSuccess ? (
                    <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-3 shadow-2xs">
                      <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Invitation Accepted!
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Your school membership has been activated. You can now access your portal.
                      </p>
                      <Button variant="primary" onClick={() => navigate('/dashboard')} className="rounded-xl">
                        Go to Dashboard
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleInvitationSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Invitation Token
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                          <input
                            type="text"
                            required
                            value={invitationToken}
                            onChange={(e) => setInvitationToken(e.target.value)}
                            placeholder="inv_00915615adbe80..."
                            className="w-full pl-10 pr-4 py-2.5 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Paste the complete token included in your official invitation email.
                        </p>
                      </div>

                      <Button
                        type="submit"
                        disabled={invitationLoading || !invitationToken.trim()}
                        variant="primary"
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm"
                      >
                        {invitationLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Verifying Token...</span>
                          </>
                        ) : (
                          <span>Accept Invitation & Activate Access</span>
                        )}
                      </Button>
                    </form>
                  )}
                </CardContent>
              </>
            )}

            <div className="p-6 pt-0 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              Already have an active account?{' '}
              <Link
                to="/login"
                className="font-bold text-blue-600 dark:text-amber-400 hover:underline"
              >
                Sign In
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Signup;
