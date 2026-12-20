import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { Eye, EyeOff, User, Lock, LogIn, Download, Sparkles, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePwa } from '../context/PwaContext';
import CricketVideoBackground from '../components/CricketVideoBackground';

const REMEMBER_KEY = 'cms-remembered-username';

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const { showInstallOption, promptInstall } = usePwa();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState(() => localStorage.getItem(REMEMBER_KEY) || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem(REMEMBER_KEY)));
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const pageRef = useRef(null);
  const cardRef = useRef(null);
  const brandRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (brandRef.current) {
        gsap.fromTo(
          brandRef.current,
          { x: -24 },
          { x: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform' }
        );
      }
      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { y: 20, scale: 0.98 },
          { y: 0, scale: 1, duration: 0.7, ease: 'power3.out', clearProps: 'transform' }
        );
      }
      gsap.fromTo(
        '.holo-stagger',
        { y: 10 },
        { y: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out', clearProps: 'transform' }
      );
    }, pageRef);

    return () => ctx.revert();
  }, []);

  if (isAuthenticated) {
    const target = location.state?.from?.pathname || '/';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      return setError('Please enter your username (email or User ID).');
    }
    if (!password || password.length < 6) {
      return setError('Please enter a valid password (minimum 6 characters).');
    }

    try {
      setSubmitting(true);
      const user = await login(trimmedUser, password);
      if (rememberMe) {
        localStorage.setItem(REMEMBER_KEY, trimmedUser);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }

      showToast(`Welcome back, ${user.fullName}!`);
      const target = location.state?.from?.pathname || '/';
      if (cardRef.current) {
        gsap.to(cardRef.current, {
          opacity: 0,
          y: -15,
          duration: 0.28,
          onComplete: () => navigate(target, { replace: true })
        });
      } else {
        navigate(target, { replace: true });
      }
    } catch (err) {
      setError(err.message);
      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { x: -6 },
          { x: 0, duration: 0.35, ease: 'elastic.out(1, 0.3)' }
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={pageRef}
      className="relative min-h-screen w-full overflow-x-hidden bg-[#03120c] text-white font-poppins flex flex-col lg:flex-row items-center justify-between"
    >
      {/* Immersive Full-Screen Muted Looping Video Background + Emerald Stadium Overlay */}
      <CricketVideoBackground />

      {/* Left Side Stadium Branding Overlay */}
      <div
        ref={brandRef}
        className="relative z-10 w-full lg:w-1/2 px-6 pt-8 pb-2 lg:px-14 lg:py-12 flex flex-col justify-between pointer-events-none"
      >
        <div className="space-y-3.5 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/65 border border-emerald-400/35 backdrop-blur-md shadow-lg">
            <Trophy className="w-3.5 h-3.5 text-[#F2B544]" />
            <span className="text-[11px] font-bold tracking-[0.18em] text-[#DFF5E9] uppercase">
              Local Cricket Club Hub
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
            CRICKET{' '}
            <span className="bg-gradient-to-r from-[#13A875] via-emerald-300 to-[#F2B544] bg-clip-text text-transparent">
              MANAGEMENT
            </span>{' '}
            SYSTEM
          </h1>
          <p className="text-sm sm:text-base text-emerald-50/90 tracking-wide max-w-md drop-shadow">
            Manage players, build neighbourhood squads, score every delivery live, and track club statistics from any device.
          </p>
        </div>

        {/* Subtle Stadium Status Pills on Desktop */}
        <div className="hidden lg:flex items-center gap-4 mt-64">
          <div className="px-4 py-2.5 rounded-2xl bg-[#041710]/70 border border-emerald-400/30 backdrop-blur-md shadow-lg">
            <p className="text-[10px] font-bold tracking-widest text-[#13A875] uppercase">Live Scorer</p>
            <p className="text-sm font-bold text-white">Ball-by-Ball Engine Ready</p>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-[#041710]/70 border border-[#F2B544]/35 backdrop-blur-md shadow-lg">
            <p className="text-[10px] font-bold tracking-widest text-[#F2B544] uppercase">Shared Cloud Sync</p>
            <p className="text-sm font-bold text-white">Encrypted Session Active</p>
          </div>
        </div>
      </div>

      {/* Right Side Emerald Glassmorphism Login Card */}
      <div className="relative z-10 w-full lg:w-1/2 flex items-center justify-center px-4 py-8 sm:px-8 lg:px-14">
        <div
          ref={cardRef}
          className="w-full max-w-md rounded-3xl p-6 sm:p-8 bg-[#041710]/70 backdrop-blur-2xl border border-emerald-400/25 shadow-[0_24px_70px_rgba(8,123,80,0.42)] relative overflow-hidden"
        >
          {/* Emerald-to-Gold Top Accent Bar */}
          <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#087B50] via-[#13A875] to-[#F2B544]" />

          <div className="holo-stagger mb-6">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#13A875] uppercase">
              <Sparkles className="w-3.5 h-3.5 text-[#F2B544]" /> Player &amp; Coach Portal
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
              WELCOME BACK!
            </h2>
            <p className="text-sm text-emerald-100/80 mt-0.5">
              Login to Cricket Management System
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/20 border border-rose-400/45 text-xs font-medium text-rose-100">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="holo-stagger">
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-200 mb-1.5">
                Username
              </label>
              <div className="relative group">
                <User className="w-4 h-4 text-[#13A875] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-[#F2B544]" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Email or User ID (e.g. USR-0001)"
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#03100b]/80 border border-emerald-400/25 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#13A875] focus:ring-2 focus:ring-[#13A875]/35 transition-colors"
                />
              </div>
            </div>

            <div className="holo-stagger">
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-200 mb-1.5">
                Password
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-[#13A875] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-[#F2B544]" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-[#03100b]/80 border border-emerald-400/25 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#13A875] focus:ring-2 focus:ring-[#13A875]/35 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#13A875] transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="holo-stagger flex items-center justify-between text-xs pt-0.5">
              <label className="inline-flex items-center gap-2 text-emerald-100/85 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-emerald-400/40 bg-[#03100b] text-[#13A875] focus:ring-[#13A875]/40"
                />
                <span>Remember Me</span>
              </label>
              <Link
                to="/forgot-password"
                className="font-semibold text-[#F2B544] hover:text-emerald-300 transition-colors"
              >
                Forgot Password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                background: 'linear-gradient(90deg, #087B50 0%, #13A875 60%, #10b981 100%)',
                color: '#ffffff'
              }}
              className="holo-stagger w-full py-3.5 rounded-xl font-bold text-sm tracking-wider uppercase text-white border border-emerald-300/40 shadow-[0_0_26px_rgba(19,168,117,0.48)] hover:shadow-[0_0_36px_rgba(19,168,117,0.72)] hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition-shadow flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{submitting ? 'AUTHENTICATING...' : 'LOGIN'}</span>
            </button>
          </form>

          <div className="holo-stagger mt-6 pt-5 border-t border-emerald-400/20 space-y-3 text-center">
            <p className="text-xs text-emerald-100/85">
              New to the club?{' '}
              <Link
                to="/register"
                className="font-bold text-[#13A875] hover:text-[#F2B544] transition-colors"
              >
                Create Account
              </Link>
            </p>

            {showInstallOption && (
              <button
                type="button"
                onClick={promptInstall}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-emerald-300/25 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4 text-[#13A875]" /> Install Cricket Management System
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
