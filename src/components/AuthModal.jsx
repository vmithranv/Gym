import React, { useState } from 'react';
import {
  Dumbbell,
  Mail,
  Lock,
  User,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  X,
  ShieldCheck
} from 'lucide-react';
import PrivacyPolicyModal from './PrivacyPolicyModal';
import {
  loginWithGoogle,
  loginWithLocalGoogleProfile,
  loginWithEmail,
  signUpWithEmail,
  resetPassword,
  loginAsGuest,
  isFirebaseConfigured,
  formatAuthError
} from '../utils/authService';

export default function AuthModal({ onAuthSuccess, onClose, isUpgrade = false }) {
  const [tab, setTab] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // When Firebase isn't configured, clicking Google shows a transparent local Gmail profile prompt
  const [showLocalGooglePrompt, setShowLocalGooglePrompt] = useState(false);
  const [googleName, setGoogleName] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const clearMessages = () => {
    setErrorMsg('');
    setSuccessMsg('');
  };

  // Google Sign-In Handler
  const handleGoogleSignIn = async () => {
    clearMessages();

    if (!isFirebaseConfigured) {
      setShowLocalGooglePrompt((prev) => !prev);
      return;
    }

    setLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result?.redirecting) {
        setSuccessMsg('Redirecting to Google Sign-In...');
        return;
      }
      onAuthSuccess(result);
    } catch (err) {
      console.error('Google sign-in error:', err);
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Local Gmail Profile Submit (when Firebase env keys are not added yet)
  const handleLocalGoogleSubmit = (e) => {
    e.preventDefault();
    clearMessages();
    try {
      const user = loginWithLocalGoogleProfile(googleName, googleEmail);
      onAuthSuccess(user);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    }
  };

  // Email Submit Handler
  const handleSubmitEmail = async (e) => {
    e.preventDefault();
    clearMessages();

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (tab === 'signup' && !name.trim()) {
      setErrorMsg('Please enter your name to create your profile.');
      return;
    }

    if (tab === 'login' && (!password || password.length < 6)) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (tab === 'signup' && (!password || password.length < 6)) {
      setErrorMsg('Please choose a password with at least 6 characters.');
      return;
    }

    if (tab === 'forgot' && !isFirebaseConfigured && (!newPassword || newPassword.length < 6)) {
      setErrorMsg('Enter a new password with at least 6 characters.');
      return;
    }

    setLoading(true);

    try {
      if (tab === 'login') {
        const user = await loginWithEmail(cleanEmail, password);
        onAuthSuccess(user);
      } else if (tab === 'signup') {
        if (!privacyConsent) {
          setErrorMsg('Please accept the Data & Privacy Promise to create your account.');
          setLoading(false);
          return;
        }
        const user = await signUpWithEmail(name.trim(), cleanEmail, password);
        onAuthSuccess(user);
      } else if (tab === 'forgot') {
        const res = await resetPassword(cleanEmail, newPassword);
        if (res.mode === 'firebase') {
          setSuccessMsg('Password reset link sent! Check your email inbox.');
        } else {
          setSuccessMsg('Password updated! You can now log in with your new password.');
          setPassword('');
          setNewPassword('');
          setTab('login');
        }
      }
    } catch (err) {
      console.error('Email auth error:', err);
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Guest Mode Handler
  const handleGuest = async () => {
    clearMessages();
    setLoading(true);
    try {
      const guestUser = await loginAsGuest();
      onAuthSuccess(guestUser);
    } catch (err) {
      console.error('Guest sign-in error:', err);
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#181B20] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] w-full max-w-md rounded-2xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col animate-in slide-in-from-bottom duration-300">
        {/* Header with RepKraft Signature Hero Gradient */}
        <div className="p-5 hero-gradient text-white relative">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-full hero-pill-badge hover:bg-white/30 text-white transition-all cursor-pointer"
              aria-label="Close login modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-10 h-10 rounded-2xl bg-white/20 text-white flex items-center justify-center shadow-md backdrop-blur-xs">
              <Dumbbell className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-wider uppercase leading-none">
                REP<span className="text-emerald-300">KRAFT</span>
              </h2>
              <span className="text-[10px] font-bold text-blue-100 tracking-widest uppercase">
                Master Your Routine
              </span>
            </div>
          </div>

          <h3 className="text-base font-black text-white mt-3">
            {isUpgrade ? 'Sign In or Create Your Account' : 'Welcome to RepKraft'}
          </h3>
          <p className="text-blue-100 text-xs mt-0.5">
            {isUpgrade
              ? 'Save your personal profile while keeping all logged workouts & saved reels.'
              : 'Sign in or create an account to track your 6-day PPL schedule, PRs, and saved reels.'}
          </p>
        </div>

        {/* Auth Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Transparent Mode Indicator when Cloud Firebase keys aren't configured */}
          {!isFirebaseConfigured && (
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 flex items-start gap-2 text-[11px] text-blue-800 dark:text-blue-200">
              <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                Running in <strong>Device Account Mode</strong>: Sign Up & Log In work locally in your browser. Add Firebase keys for cloud Google OAuth.
              </span>
            </div>
          )}

          {/* Error / Success Notifications */}
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="font-medium leading-relaxed">{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="font-medium leading-relaxed">{successMsg}</p>
            </div>
          )}

          {/* 1. Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full py-3 px-4 rounded-2xl bg-white dark:bg-[#20242C] text-slate-800 dark:text-white border border-slate-300 dark:border-[#2D333B] hover:bg-slate-50 dark:hover:bg-[#262B34] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-3 shadow-xs active:scale-98 transition-all cursor-pointer"
          >
            {/* Google SVG G-Logo */}
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>{isFirebaseConfigured ? 'Continue with Google' : 'Quick Google / Gmail Profile'}</span>
          </button>

          {/* Local Google Profile Prompt (only when Firebase isn't configured) */}
          {showLocalGooglePrompt && !isFirebaseConfigured && (
            <form
              onSubmit={handleLocalGoogleSubmit}
              noValidate
              className="p-3.5 rounded-2xl bg-[#F1F5F9] dark:bg-[#22262E] border border-slate-200 dark:border-[#2D333B] space-y-2.5 animate-in fade-in"
            >
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 leading-relaxed">
                Firebase OAuth keys are not set on this deployment yet. Enter your name and Gmail below to sign in locally on this device:
              </p>
              <input
                type="text"
                placeholder="Your Name (e.g. Mithran)"
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#181B20] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] text-xs font-medium outline-none focus:ring-2 focus:ring-teal-500"
              />
              <input
                type="email"
                placeholder="you@gmail.com"
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#181B20] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] text-xs font-medium outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs uppercase tracking-wider cursor-pointer"
              >
                Continue as Gmail Profile
              </button>
            </form>
          )}

          {/* Divider */}
          <div className="flex items-center gap-2 my-2">
            <div className="flex-1 border-t border-slate-200 dark:border-[#2D333B]" />
            <span className="bg-white dark:bg-[#181B20] px-2 text-[10px] font-black uppercase text-slate-400 shrink-0">
              or use email
            </span>
            <div className="flex-1 border-t border-slate-200 dark:border-[#2D333B]" />
          </div>

          {/* Login / Sign Up Tabs */}
          <div className="flex rounded-2xl bg-[#F1F5F9] dark:bg-[#20242C] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                clearMessages();
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tab === 'login'
                  ? 'bg-white dark:bg-[#181B20] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-white'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                clearMessages();
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tab === 'signup'
                  ? 'bg-white dark:bg-[#181B20] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleSubmitEmail} noValidate className="space-y-3">
            {tab === 'signup' && (
              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="e.g. Mithran"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-[#F1F5F9] dark:bg-[#22262E] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="athlete@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-[#F1F5F9] dark:bg-[#22262E] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                />
              </div>
            </div>

            {tab !== 'forgot' ? (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Password
                  </label>
                  {tab === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('forgot');
                        clearMessages();
                      }}
                      className="text-[10px] font-bold text-teal-600 dark:text-[#A3E635] hover:underline cursor-pointer"
                    >
                      Forgot?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-[#F1F5F9] dark:bg-[#22262E] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              !isFirebaseConfigured && (
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Set New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="New password (6+ characters)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-[#F1F5F9] dark:bg-[#22262E] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )
            )}

            {/* Your Data & Privacy Promise */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#20242C] border border-slate-200/80 dark:border-[#2D333B] space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#A3E635]" />
                  Your Data &amp; Privacy Promise
                </span>
                <button
                  type="button"
                  onClick={() => setShowPrivacyModal(true)}
                  className="text-[10px] font-bold text-teal-600 dark:text-[#A3E635] hover:underline cursor-pointer shrink-0"
                >
                  Privacy Policy
                </button>
              </div>
              <ul className="space-y-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400 list-disc pl-3.5">
                <li>We only store your fitness profile, workout logs, and optional phone number to sync your progress.</li>
                <li>We NEVER access your WhatsApp chats, contacts, SMS, or external files, and we never sell your data.</li>
              </ul>
              {tab === 'signup' && (
                <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={privacyConsent}
                    onChange={(e) => setPrivacyConsent(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                    I agree to the RepKraft Privacy Policy &amp; Data Promise.
                  </span>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || (tab === 'signup' && !privacyConsent)}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold text-xs uppercase tracking-wider shadow-md active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <span>
                {loading
                  ? 'Processing...'
                  : tab === 'login'
                  ? 'Log In'
                  : tab === 'signup'
                  ? 'Create Account'
                  : isFirebaseConfigured
                  ? 'Send Reset Link'
                  : 'Update Password'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {tab === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setTab('login');
                clearMessages();
              }}
              className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              Back to Log In
            </button>
          )}

          {/* 3. Continue as Guest Option (Hidden if upgrading) */}
          {!isUpgrade && (
            <div className="pt-2 border-t border-slate-100 dark:border-[#2D333B] text-center">
              <button
                type="button"
                onClick={handleGuest}
                disabled={loading}
                className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-[#A3E635] py-1 transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Starting Guest Session...' : <>Skip for now — <strong>Continue as Guest</strong></>}
              </button>
              <span className="block text-[10px] text-slate-400 mt-0.5">
                All records stay stored safely in your phone's browser.
              </span>
            </div>
          )}
        </div>
      </div>

      <PrivacyPolicyModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
      />
    </div>
  );
}
