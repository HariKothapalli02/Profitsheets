import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { User, Mail, Lock, Eye, EyeOff, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AuthSwitch({ initialMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register, user } = useAuth();

  const [isSignUp, setIsSignUp] = useState(
    initialMode ? initialMode === 'signup' : location.pathname === '/signup'
  );

  // Sign In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Sign Up state
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const searchParams = new URLSearchParams(location.search);
  const rawRedirect = searchParams.get('redirect');
  const redirectTarget =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/';

  useEffect(() => {
    setIsSignUp(location.pathname === '/signup');
    setError('');
  }, [location.pathname]);

  useEffect(() => {
    if (user) {
      navigate(redirectTarget, { replace: true });
    }
  }, [user, redirectTarget, navigate]);

  if (user) {
    return null;
  }

  const switchMode = (nextSignUp) => {
    setError('');
    setIsSignUp(nextSignUp);
    const targetPath = nextSignUp ? '/signup' : '/login';
    const qs = location.search || '';
    navigate(`${targetPath}${qs}`, { replace: true });
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(loginEmail, loginPassword);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (signupPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    try {
      await register(signupName, signupEmail, signupPassword);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Account creation failed. Please try a different email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-switch">
      <style>{`
        .auth-switch,
        .auth-switch * {
          box-sizing: border-box;
        }

        .auth-switch {
          width: 100vw;
          height: 100vh;
          min-height: 100dvh;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 0;
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100dvh;
          overflow: hidden;
          overscroll-behavior: none;
        }

        .auth-switch .auth-container {
          position: relative;
          width: 100%;
          max-width: none;
          height: 100dvh;
          min-height: 0;
          max-height: 100dvh;
          background: #ffffff;
          border-radius: 0;
          border: none;
          overflow: hidden;
          overscroll-behavior: none;
        }

        .auth-switch .forms-container {
          position: absolute;
          width: 100%;
          height: 100%;
          top: 0;
          left: 0;
        }

        .auth-switch .signin-signup {
          position: absolute;
          top: 50%;
          transform: translate(-50%, -50%);
          left: 75%;
          width: 50%;
          transition: 0.55s 0.18s cubic-bezier(0.22, 1, 0.36, 1);
          display: grid;
          grid-template-columns: 1fr;
          z-index: 5;
        }

        .auth-switch form {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          padding: 0 3.2rem;
          transition: all 0.2s 0.2s;
          overflow: hidden;
          grid-column: 1 / 2;
          grid-row: 1 / 2;
        }

        .auth-switch form.sign-up-form {
          opacity: 0;
          z-index: 1;
          pointer-events: none;
        }

        .auth-switch form.sign-in-form {
          z-index: 2;
          pointer-events: all;
        }

        .auth-switch .title {
          font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
          font-size: 2.15rem;
          color: #171717;
          margin-bottom: 8px;
          font-weight: 600;
          letter-spacing: -0.02em;
        }

        .auth-switch .subtitle {
          font-size: 0.95rem;
          color: #737373;
          margin-bottom: 22px;
          text-align: center;
        }

        .auth-switch .input-field {
          max-width: 420px;
          width: 100%;
          background-color: #f4f4f5;
          border: 1px solid rgba(23, 23, 23, 0.08);
          margin: 9px 0;
          height: 54px;
          border-radius: 14px;
          display: flex;
          align-items: center;
          padding: 0 16px;
          gap: 12px;
          position: relative;
          transition: 0.25s;
        }

        .auth-switch .input-field:focus-within {
          background-color: #ffffff;
          border-color: #009973;
          box-shadow: 0 0 0 4px rgba(0, 153, 115, 0.12);
        }

        .auth-switch .input-field input {
          background: none;
          outline: none;
          border: none;
          line-height: 1.2;
          font-weight: 500;
          font-size: 0.95rem;
          color: #171717;
          width: 100%;
        }

        .auth-switch .input-field input::placeholder {
          color: #a3a3a3;
          font-weight: 400;
        }

        .auth-switch .auth-btn {
          max-width: 420px;
          width: 100%;
          background-color: #009973;
          border: none;
          outline: none;
          height: 50px;
          border-radius: 14px;
          color: #ffffff;
          font-weight: 600;
          margin: 14px 0 6px;
          cursor: pointer;
          transition: background-color 0.25s, transform 0.2s;
          font-size: 0.95rem;
        }

        .auth-switch .auth-btn:hover:not(:disabled) {
          background-color: #007f5f;
        }

        .auth-switch .auth-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .auth-switch .panels-container {
          position: absolute;
          height: 100%;
          width: 100%;
          top: 0;
          left: 0;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          pointer-events: none;
        }

        .auth-switch .panel {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          z-index: 6;
        }

        .auth-switch .left-panel {
          pointer-events: all;
          padding: 3rem 18% 3rem 10%;
        }

        .auth-switch .right-panel {
          pointer-events: none;
          padding: 3rem 10% 3rem 18%;
        }

        .auth-switch .panel .content {
          max-width: 360px;
          color: #ffffff;
          transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
          transition-delay: 0.12s;
        }

        .auth-switch .panel h3 {
          font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
          font-weight: 600;
          line-height: 1.2;
          font-size: 1.75rem;
          margin-bottom: 10px;
          color: #ffffff;
        }

        .auth-switch .panel p {
          font-size: 0.95rem;
          line-height: 1.55;
          color: rgba(226, 232, 240, 0.9);
          padding: 0.4rem 0 1.1rem;
        }

        .auth-switch .btn-transparent {
          margin: 0;
          background: transparent;
          border: 1.5px solid rgba(255, 255, 255, 0.85);
          border-radius: 12px;
          color: #ffffff;
          padding: 0 24px;
          height: 44px;
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          transition: background-color 0.25s, transform 0.2s;
        }

        .auth-switch .btn-transparent:hover {
          background: rgba(255, 255, 255, 0.12);
        }

        .auth-switch .right-panel .content {
          transform: translateX(800px);
        }

        .auth-switch .auth-container.sign-up-mode:before {
          transform: translate(100%, -50%);
          right: 52%;
        }

        .auth-switch .auth-container.sign-up-mode .left-panel .content {
          transform: translateX(-800px);
        }

        .auth-switch .auth-container.sign-up-mode .signin-signup {
          left: 25%;
        }

        .auth-switch .auth-container.sign-up-mode form.sign-up-form {
          opacity: 1;
          z-index: 2;
          pointer-events: all;
        }

        .auth-switch .auth-container.sign-up-mode form.sign-in-form {
          opacity: 0;
          z-index: 1;
          pointer-events: none;
        }

        .auth-switch .auth-container.sign-up-mode .right-panel .content {
          transform: translateX(0%);
        }

        .auth-switch .auth-container.sign-up-mode .left-panel {
          pointer-events: none;
        }

        .auth-switch .auth-container.sign-up-mode .right-panel {
          pointer-events: all;
        }

        .auth-switch .auth-container:before {
          content: "";
          position: absolute;
          height: 150vmax;
          width: 150vmax;
          top: 5%;
          right: 48%;
          transform: translateY(-50%);
          background: linear-gradient(135deg, #0c324e 0%, #14466b 60%, #009973 100%);
          transition: 0.75s cubic-bezier(0.22, 1, 0.36, 1);
          border-radius: 50%;
          z-index: 6;
        }

        @media (max-width: 870px) {
          .auth-switch .auth-container {
            min-height: 100dvh;
            height: 100dvh;
          }
          .auth-switch .signin-signup {
            width: 100%;
            top: 59%;
            transform: translate(-50%, -50%);
            transition: 0.55s 0.18s cubic-bezier(0.22, 1, 0.36, 1);
          }
          .auth-switch .signin-signup,
          .auth-switch .auth-container.sign-up-mode .signin-signup {
            left: 50%;
          }
          .auth-switch .panels-container {
            grid-template-columns: 1fr;
            grid-template-rows: 35% 33% 32%;
          }
          .auth-switch .panel {
            flex-direction: column;
            justify-content: center;
            align-items: center;
            text-align: center;
            padding: 1rem 6%;
            grid-column: 1 / 2;
          }
          .auth-switch .right-panel {
            grid-row: 3 / 4;
            justify-content: flex-start;
            padding-top: 2.25rem;
          }
          .auth-switch .left-panel {
            grid-row: 1 / 2;
            justify-content: flex-end;
            padding-bottom: 2.25rem;
          }
          .auth-switch .panel .content {
            max-width: 340px;
            transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
            transition-delay: 0.12s;
          }
          .auth-switch .panel .mb-7 {
            margin-bottom: 0.65rem;
          }
          .auth-switch .panel .font-display {
            font-size: 1.5rem;
          }
          .auth-switch .panel h3 {
            font-size: 1.15rem;
            margin-bottom: 4px;
          }
          .auth-switch .panel p {
            font-size: 0.78rem;
            padding: 0.15rem 0 0.5rem;
          }
          .auth-switch .btn-transparent {
            height: 36px;
            padding: 0 18px;
            font-size: 0.8rem;
          }
          .auth-switch .auth-container:before {
            width: 1500px;
            height: 1500px;
            transform: translateX(-50%);
            left: 50%;
            bottom: 63%;
            right: initial;
            top: initial;
            transition: 0.8s cubic-bezier(0.22, 1, 0.36, 1);
          }
          .auth-switch .auth-container.sign-up-mode:before {
            transform: translate(-50%, 100%);
            bottom: 30%;
            right: initial;
          }
          .auth-switch .auth-container.sign-up-mode .left-panel .content {
            transform: translateY(-300px);
          }
          .auth-switch .auth-container.sign-up-mode .right-panel .content {
            transform: translateY(0px);
          }
          .auth-switch .right-panel .content {
            transform: translateY(300px);
          }
          .auth-switch .auth-container.sign-up-mode .signin-signup {
            top: 38%;
            transform: translate(-50%, -50%);
          }
        }

        @media (max-width: 570px) {
          .auth-switch form {
            padding: 0 1.25rem;
          }
          .auth-switch .panel .content {
            padding: 0.25rem;
          }
          .auth-switch .panel p {
            display: none;
          }
          .auth-switch .title {
            font-size: 1.45rem;
            margin-bottom: 4px;
          }
          .auth-switch .subtitle {
            font-size: 0.8rem;
            margin-bottom: 12px;
          }
          .auth-switch .input-field {
            height: 46px;
            margin: 6px 0;
          }
          .auth-switch .auth-btn {
            height: 44px;
            margin-top: 10px;
          }
        }
      `}</style>

      <div className={isSignUp ? 'auth-container sign-up-mode' : 'auth-container'}>
        <Link
          to="/"
          className="fixed top-4 left-4 z-50 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 hover:bg-white text-neutral-900 border border-black/10 shadow-sm text-xs font-semibold transition-all"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </Link>

        <div className="forms-container">
          <div className="signin-signup">
            {/* SIGN IN FORM */}
            <form className="sign-in-form" onSubmit={handleLoginSubmit}>
              <h2 className="title">Sign in</h2>
              <p className="subtitle">Access your watchlist, holdings &amp; paper trading</p>

              {error && !isSignUp && (
                <div className="w-full max-w-[380px] mb-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              <div className="input-field">
                <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email address"
                />
              </div>

              <div className="input-field">
                <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="text-neutral-400 hover:text-neutral-700 shrink-0 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button type="submit" disabled={loading} className="auth-btn">
                {loading && !isSignUp ? 'Signing in...' : 'Login'}
              </button>
            </form>

            {/* SIGN UP FORM */}
            <form className="sign-up-form" onSubmit={handleSignupSubmit}>
              <h2 className="title">Sign up</h2>
              <p className="subtitle">Free account with ₹5,00,000 virtual cash</p>

              {error && isSignUp && (
                <div className="w-full max-w-[380px] mb-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              <div className="input-field">
                <User className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type="text"
                  required
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder="Full name"
                />
              </div>

              <div className="input-field">
                <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="Email address"
                />
              </div>

              <div className="input-field">
                <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type={showSignupPassword ? 'text' : 'password'}
                  required
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Password (min. 6 chars)"
                />
                <button
                  type="button"
                  onClick={() => setShowSignupPassword(!showSignupPassword)}
                  className="text-neutral-400 hover:text-neutral-700 shrink-0 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button type="submit" disabled={loading} className="auth-btn">
                {loading && isSignUp ? 'Creating account...' : 'Sign up'}
              </button>
            </form>
          </div>
        </div>

        <div className="panels-container">
          <div className="panel left-panel">
            <div className="content">
              <Link
                to="/"
                className="inline-block mb-7 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Profit<span className="text-[#00d084]">Sheets</span>
                </div>
                <p className="!p-0 !mt-1 text-xs uppercase tracking-[0.2em] text-slate-300/80 font-medium">
                  Investments made simple
                </p>
              </Link>
              <h3>New here?</h3>
              <p>
                Join ProfitSheets today and explore live NSE &amp; BSE quotes, audited financials, and ₹5,00,000 paper trading.
              </p>
              <button
                type="button"
                className="btn-transparent"
                onClick={() => switchMode(true)}
              >
                Sign up
              </button>
            </div>
          </div>

          <div className="panel right-panel">
            <div className="content">
              <Link
                to="/"
                className="inline-block mb-7 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Profit<span className="text-[#00d084]">Sheets</span>
                </div>
                <p className="!p-0 !mt-1 text-xs uppercase tracking-[0.2em] text-slate-300/80 font-medium">
                  Investments made simple
                </p>
              </Link>
              <h3>One of us?</h3>
              <p>
                Welcome back! Sign in to continue tracking your watchlist, holdings, and trade journal.
              </p>
              <button
                type="button"
                className="btn-transparent"
                onClick={() => switchMode(false)}
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

