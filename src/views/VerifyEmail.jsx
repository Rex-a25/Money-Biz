import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { authApi } from '../api/auth';
import { CheckCircle2, AlertTriangle, Mail, Loader2, ArrowRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../Components/ui/Card';
import { Button } from '../Components/ui/Button';

export const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [loading, setLoading] = useState(Boolean(token));
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(token ? null : 'No verification token provided in the link.');
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  useEffect(() => {
    if (!token) return;

    let isMounted = true;
    authApi
      .verifyEmail(token)
      .then(() => {
        if (isMounted) {
          setSuccess(true);
          setError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(
            err?.data?.message ||
              'This verification link is invalid, expired, or has already been used.'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (!resendEmail) return;

    setResendLoading(true);
    setResendSuccess(false);

    try {
      await authApi.resendVerification(resendEmail);
      setResendSuccess(true);
    } catch {
      // Intentionally do not reveal whether the email exists
      setResendSuccess(true);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center mb-6">
          <span className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Biz<span className="text-blue-600 dark:text-blue-400">Pilot</span>
          </span>
          <p className="mt-1 text-xs uppercase tracking-widest text-slate-400 font-semibold">
            Account Email Verification
          </p>
        </div>

        <Card className="shadow-lg">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 flex items-center justify-center w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              ) : success ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-amber-600" />
              )}
            </div>
            <CardTitle className="text-center">
              {loading
                ? 'Verifying Your Email...'
                : success
                ? 'Email Verified Successfully'
                : 'Verification Incomplete'}
            </CardTitle>
            <CardDescription className="text-center">
              {loading
                ? 'Please wait while we validate your one-time verification token.'
                : success
                ? 'Your email address has been verified. Your administrator account is now active.'
                : error}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 space-y-4">
            {success && (
              <div className="pt-2">
                <Link to="/login" className="w-full block">
                  <Button variant="primary" className="w-full flex items-center justify-center gap-2">
                    <span>Proceed to Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            )}

            {!loading && !success && (
              <div className="space-y-4 pt-2">
                {resendSuccess ? (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                    If an account with that email address exists, a new verification link has been sent.
                  </div>
                ) : (
                  <form onSubmit={handleResend} className="space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Request a fresh verification link:
                    </p>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={resendEmail}
                        onChange={(e) => setResendEmail(e.target.value)}
                        placeholder="admin@school.edu"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <Button
                      type="submit"
                      disabled={resendLoading}
                      variant="outline"
                      className="w-full flex items-center justify-center gap-2"
                    >
                      {resendLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Link...</span>
                        </>
                      ) : (
                        <span>Resend Verification Email</span>
                      )}
                    </Button>
                  </form>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                  <Link
                    to="/login"
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Back to Sign In
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default VerifyEmail;
