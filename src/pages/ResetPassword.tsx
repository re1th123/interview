import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSupabase } from '../lib/supabase';
import Input from '../components/Input';
import Button from '../components/Button';
import AlertBanner from '../components/AlertBanner';
import { Eye, EyeOff, Check, X, Mail, ShieldCheck } from 'lucide-react';
import useAuth from '../hooks/useAuth';

export default function ResetPassword() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  // Mode: request (Step 1) vs update (Step 2)
  const [mode, setMode] = useState<'request' | 'update'>('request');
  const [email, setEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  // Update states
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Errors & Loading
  const [errorText, setErrorText] = useState('');
  const [loading, setLoading] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [sessionEstablished, setSessionEstablished] = useState(false);

  // 1. Detect if we are loading with a recovery hash token
  useEffect(() => {
    const parseRecoveryToken = async () => {
      const hash = window.location.hash;
      if (hash && (hash.includes('access_token=') || hash.includes('type=recovery'))) {
        setMode('update');
        setLoading(true);
        try {
          const params = new URLSearchParams(hash.substring(1));
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');
          const type = params.get('type');

          if (accessToken && type === 'recovery') {
            const { error } = await getSupabase().auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken || '',
            });

            if (error) {
              setTokenError('This reset link is invalid or has expired.');
            } else {
              setSessionEstablished(true);
            }
          } else {
            setTokenError('The reset link parameters are invalid.');
          }
        } catch (e: any) {
          setTokenError('Failed to parse recovery parameters.');
        } finally {
          setLoading(false);
        }
      }
    };
    parseRecoveryToken();
  }, []);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');
    if (!email) {
      setErrorText('Email is required');
      return;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorText('Please enter a valid email address');
      return;
    }

    setLoading(true);
    const redirectToUrl = `${window.location.origin}/reset-password`;

    const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: redirectToUrl,
    });

    // Hard security requirement: always show success to prevent email discovery
    if (error) {
      console.error('[auth] recovery request failed:', error.message);
    }
    setLoading(false);
    setEmailSent(true);
  };

  const passesLength = password.length >= 8;
  const passesNumber = /\d/.test(password);

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    if (!password) {
      setErrorText('Password is required');
      return;
    } else if (!passesLength || !passesNumber) {
      setErrorText('Password requirements not met');
      return;
    }

    if (password !== confirmPassword) {
      setErrorText('Passwords do not match');
      return;
    }

    setLoading(true);
    const { error } = await getSupabase().auth.updateUser({
      password,
    });

    if (error) {
      console.error('[auth] update password failed:', error.message);
      setErrorText('Password reset failed — your link may have expired. Request a new one');
      setLoading(false);
    } else {
      // Password updated successfully. Sign out to clear temporary recovery session
      await signOut();
      setLoading(false);
      // Redirect to login page
      navigate('/login', {
        state: { from: '/' },
        replace: true,
      });
      // Fire small event to trigger success toast on login
      setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent('auth-toast', { detail: 'Password updated. Please login.' })
        );
      }, 50);
    }
  };

  const renderRequirementItem = (text: string, met: boolean) => (
    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-cockpit-dim">
      {met ? (
        <Check className="h-3.5 w-3.5 text-success shrink-0" />
      ) : (
        <X className="h-3.5 w-3.5 text-error shrink-0" />
      )}
      <span className={met ? 'text-success' : ''}>{text}</span>
    </div>
  );

  if (mode === 'request') {
    return (
      <div className="mx-auto w-full max-w-sm px-4 py-8">
        <div className="rounded-2xl border border-cockpit-border bg-cockpit-surface p-8 shadow-2xl space-y-6 text-center">
          <div>
            <h1 className="text-2xl font-bold">Reset Password</h1>
            <p className="mt-1 text-xs text-cockpit-text-muted">
              Enter your email and we will send you a secure link to update your credentials
            </p>
          </div>

          {emailSent ? (
            <div className="space-y-4">
              <AlertBanner
                severity="info"
                message="If an account exists with this email, a reset link has been sent."
              />
              <p className="text-xs text-cockpit-text-muted leading-relaxed">
                Please check your inbox (and spam folder) for further instructions. Links are valid for a limited time.
              </p>
              <Button
                onClick={() => navigate('/login')}
                className="w-full"
              >
                Back to Login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleRequestSubmit} className="space-y-4" noValidate>
              {errorText && (
                <AlertBanner
                  severity="warning"
                  message={errorText}
                  onDismiss={() => setErrorText('')}
                />
              )}
              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                disabled={loading}
                suffix={<Mail className="h-4 w-4 text-cockpit-dim" />}
              />
              <Button
                type="submit"
                loading={loading}
                className="w-full"
                disabled={loading}
              >
                Send Reset Link
              </Button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full text-xs font-semibold text-cockpit-dim hover:text-cockpit-text transition-colors mt-2"
              >
                Cancel & Return
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // mode === 'update' (Step 2)
  return (
    <div className="mx-auto w-full max-w-sm px-4 py-8">
      <div className="rounded-2xl border border-cockpit-border bg-cockpit-surface p-8 shadow-2xl space-y-6 text-center">
        <div>
          <h1 className="text-2xl font-bold">New Password</h1>
          <p className="mt-1 text-xs text-cockpit-text-muted">
            Configure a strong password to secure your account credentials
          </p>
        </div>

        {tokenError ? (
          <div className="space-y-4">
            <AlertBanner severity="danger" message={tokenError} />
            <Button
              onClick={() => {
                setMode('request');
                setTokenError('');
                window.location.hash = '';
              }}
              className="w-full"
            >
              Request New Link
            </Button>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
            <p className="text-xs text-cockpit-dim">Verifying recovery tokens...</p>
          </div>
        ) : sessionEstablished ? (
          <form onSubmit={handleUpdateSubmit} className="space-y-4" noValidate>
            {errorText && (
              <AlertBanner
                severity="warning"
                message={errorText}
                onDismiss={() => setErrorText('')}
              />
            )}

            <div>
              <Input
                label="New Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                disabled={loading}
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 rounded text-cockpit-dim hover:text-cockpit-text-muted cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
              <div className="mt-1.5 flex gap-3">
                {renderRequirementItem('8+ Characters', passesLength)}
                {renderRequirementItem('At least 1 Number', passesNumber)}
              </div>
            </div>

            <Input
              label="Confirm New Password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              disabled={loading}
              suffix={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="p-1 rounded text-cockpit-dim hover:text-cockpit-text-muted cursor-pointer"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <Button
              type="submit"
              loading={loading}
              className="w-full py-3"
              disabled={loading}
            >
              Update Password
            </Button>
          </form>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
            <p className="text-xs text-cockpit-dim">Establishing secure session...</p>
          </div>
        )}
      </div>
    </div>
  );
}
