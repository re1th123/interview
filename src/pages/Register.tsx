import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import Input from '../components/Input';
import Button from '../components/Button';
import AlertBanner from '../components/AlertBanner';
import { Eye, EyeOff, Check, X, ShieldAlert, Building } from 'lucide-react';
import type { UserRole } from '../types/auth';

export default function Register() {
  const navigate = useNavigate();
  const { signUp, isLoading } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('candidate');
  const [organization, setOrganization] = useState('');

  // Password visibility
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Field/Submission Errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const isMounted = useRef(true);

  // 1. Detect if form has unsaved modifications (beforeunload alert)
  const isDirty = fullName || email || password || confirmPassword || organization;

  useEffect(() => {
    isMounted.current = true;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes';
        return 'You have unsaved changes';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      isMounted.current = false;
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty]);

  // Real-time password validation helpers
  const passesLength = password.length >= 8;
  const passesNumber = /\d/.test(password);

  const handleBlurConfirmPassword = () => {
    setErrors((prev) => {
      const next = { ...prev };
      if (confirmPassword && password !== confirmPassword) {
        next.confirmPassword = 'Passwords do not match';
      } else {
        delete next.confirmPassword;
      }
      return next;
    });
  };

  const handleValidation = (): boolean => {
    const nextErrors: Record<string, string> = {};
    let valid = true;

    if (!fullName.trim()) {
      nextErrors.fullName = 'Full Name is required';
      valid = false;
    }

    if (!email) {
      nextErrors.email = 'Email is required';
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = 'Please enter a valid email address';
      valid = false;
    }

    if (!password) {
      nextErrors.password = 'Password is required';
      valid = false;
    } else if (!passesLength || !passesNumber) {
      nextErrors.password = 'Password does not meet requirements';
      valid = false;
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Confirm Password is required';
      valid = false;
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match';
      valid = false;
    }

    setErrors(nextErrors);
    return valid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleValidation()) return;

    if (!navigator.onLine) {
      setSubmitError('Unable to connect — please check your internet connection');
      return;
    }

    const { error } = await signUp({
      email,
      password,
      role,
      fullName: fullName.trim(),
      organization: role !== 'candidate' ? organization.trim() : undefined,
    });

    if (!isMounted.current) return;

    if (error) {
      console.error('[auth] signup attempt failed:', error);
      if (error.includes('already exists') || error.toLowerCase().includes('duplicate')) {
        setSubmitError('An account with this email already exists');
      } else {
        setSubmitError('Registration failed — please try again');
      }
    } else {
      // Automatic login is handled by authStore, so we can route directly to the dashboard
      navigate('/', { replace: true });
    }
  };

  const handleRoleCardSelect = (selectedRole: UserRole) => {
    setRole(selectedRole);
    // Clear organization if candidate is selected
    if (selectedRole === 'candidate') {
      setOrganization('');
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

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-8 text-cockpit-text">
      <div className="rounded-2xl border border-cockpit-border bg-cockpit-surface p-8 shadow-2xl space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Create Account</h1>
          <p className="mt-1 text-xs text-cockpit-text-muted">
            Establish your identity profile and select your primary platform role
          </p>
        </div>

        {submitError && (
          <AlertBanner
            severity={submitError.includes('exists') ? 'warning' : 'danger'}
            message={submitError}
            onDismiss={() => setSubmitError('')}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={errors.fullName}
              placeholder="Alex Johnson"
              disabled={isLoading}
            />
            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              placeholder="alex@company.com"
              disabled={isLoading}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Input
                label="Create Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                placeholder="Min. 8 characters"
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
              <div className="mt-1.5 flex gap-3">
                {renderRequirementItem('8+ Characters', passesLength)}
                {renderRequirementItem('At least 1 Number', passesNumber)}
              </div>
            </div>

            <Input
              label="Confirm Password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onBlur={handleBlurConfirmPassword}
              error={errors.confirmPassword}
              placeholder="Re-enter password"
              disabled={isLoading}
              suffix={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="p-1 rounded text-cockpit-dim hover:text-cockpit-text-muted focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
                  tabIndex={-1}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
          </div>

          {/* Role Selection Radio Cards */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label select-none">
              Choose Platform Role
            </span>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: 'interviewer',
                  title: 'Interviewer',
                  desc: 'Conduct and score live candidate interviews.',
                },
                {
                  id: 'hiring_manager',
                  title: 'Hiring Manager',
                  desc: 'Review shared completed reports asynchronously.',
                },
                {
                  id: 'candidate',
                  title: 'Candidate',
                  desc: 'Practice speaking to the screen & receive feedback.',
                },
              ].map((item) => {
                const active = role === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleRoleCardSelect(item.id as UserRole)}
                    onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), handleRoleCardSelect(item.id as UserRole))}
                    tabIndex={0}
                    role="radio"
                    aria-checked={active}
                    className={`rounded-xl border p-4 text-left cursor-pointer transition-all flex flex-col justify-between hover:bg-cockpit-surface-raised active:scale-[0.98] ${
                      active
                        ? 'border-primary-500 bg-primary-500/5 shadow-md ring-1 ring-primary-500'
                        : 'border-cockpit-border-subtle bg-cockpit-bg/50'
                    }`}
                  >
                    <div>
                      <h4 className="text-sm font-bold text-cockpit-text">{item.title}</h4>
                      <p className="text-[10px] text-cockpit-dim leading-relaxed mt-1">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-cockpit-dim flex items-center gap-1 mt-1">
              <ShieldAlert className="h-3 w-3 text-primary-400" />
              <span>Role configuration can only be changed by your system administrator.</span>
            </p>
          </div>

          {/* Organization Input - Show/Hide dynamically based on role */}
          {role !== 'candidate' && (
            <div className="space-y-1.5 animate-fade-in">
              <Input
                label="Organization / Company"
                type="text"
                autoComplete="organization"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="e.g. Acme Corp"
                disabled={isLoading}
                suffix={<Building className="h-4 w-4 text-cockpit-dim" />}
              />
            </div>
          )}

          <Button
            type="submit"
            loading={isLoading}
            className="w-full py-3"
            disabled={isLoading}
          >
            Create Account & Sign In
          </Button>
        </form>

        <div className="border-t border-cockpit-border-subtle pt-4 text-xs text-cockpit-dim text-center">
          Already have an account?{' '}
          <button
            onClick={() => navigate('/login')}
            className="font-semibold text-primary-400 hover:text-primary-300 focus-visible:outline-2 focus-visible:outline-primary-500 cursor-pointer"
          >
            Log in here
          </button>
        </div>
      </div>
    </div>
  );
}
