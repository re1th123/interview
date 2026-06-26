import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import Input from '../components/Input';
import Button from '../components/Button';
import AlertBanner from '../components/AlertBanner';
import { Eye, EyeOff, Keyboard } from 'lucide-react';
import { getDashboardRoute } from '../utils/authRouting';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Field errors
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [authError, setAuthError] = useState('');

  // Caps Lock State
  const [capsLock, setCapsLock] = useState(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Detect Caps Lock state on standard key events
    const capsActive = e.getModifierState && e.getModifierState('CapsLock');
    setCapsLock(capsActive);
  };

  const handleValidation = (): boolean => {
    let valid = true;
    setEmailError('');
    setPasswordError('');
    setAuthError('');

    if (!email) {
      setEmailError('Email is required');
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError('Please enter a valid email address');
      valid = false;
    }

    if (!password) {
      setPasswordError('Password is required');
      valid = false;
    }

    return valid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleValidation()) return;

    if (!navigator.onLine) {
      setAuthError('Unable to connect — please check your internet connection');
      return;
    }

    const { error } = await signIn({ email, password });

    if (!isMounted.current) return;

    if (error) {
      console.warn('[auth] login attempt failed:', error);
      // Hard requirement: generic failure message to secure against email discovery
      setAuthError('Invalid email or password');
    } else {
      // Success: check if we need to redirect to a deep link or role dashboard
      const redirectState = location.state as { from?: string } | null;
      const destination = redirectState?.from || '/';
      
      // Navigate to destination
      navigate(destination, { replace: true });
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <div className="rounded-2xl border border-cockpit-border bg-cockpit-surface p-8 shadow-2xl space-y-6 text-center">
        <div>
          <h1 className="text-2xl font-bold text-cockpit-text">Welcome Back</h1>
          <p className="mt-1 text-xs text-cockpit-text-muted">
            Sign in to access your interview or practice dashboard
          </p>
        </div>

        {authError && (
          <AlertBanner
            severity={authError.includes('connection') ? 'danger' : 'warning'}
            message={authError}
            onDismiss={() => setAuthError('')}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
            placeholder="name@organization.com"
            disabled={isLoading}
          />

          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleKeyDown}
              onKeyUp={handleKeyDown}
              error={passwordError}
              placeholder="••••••••"
              disabled={isLoading}
              suffix={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-1 rounded text-cockpit-dim hover:text-cockpit-text-muted focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            {/* Caps Lock warning indicator */}
            {capsLock && (
              <div className="absolute right-0 top-0 flex items-center gap-1 text-[10px] font-semibold text-warning">
                <Keyboard className="h-3.5 w-3.5" />
                <span>Caps Lock is ON</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => navigate('/reset-password')}
              className="font-medium text-primary-400 hover:text-primary-300 focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          <Button
            type="submit"
            loading={isLoading}
            className="w-full py-3"
            disabled={isLoading}
          >
            Sign In
          </Button>
        </form>

        <div className="border-t border-cockpit-border-subtle pt-4 text-xs text-cockpit-dim">
          Don't have an account?{' '}
          <button
            onClick={() => navigate('/register')}
            className="font-semibold text-primary-400 hover:text-primary-300 focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
          >
            Sign up now
          </button>
        </div>
      </div>
    </div>
  );
}
