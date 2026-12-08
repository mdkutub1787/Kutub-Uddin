import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { extractApiError } from '../../api/axiosClient';
import AuthShell from '../../components/AuthShell';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsVerify, setNeedsVerify] = useState(false);
  const [loading, setLoading] = useState(false);

  const infoMessage = location.state?.message || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNeedsVerify(false);
    setLoading(true);
    try {
      await login(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Login failed');
      setError(msg);
      if (
        err?.response?.status === 403 ||
        msg.toLowerCase().includes('verif')
      ) {
        setNeedsVerify(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome to PayLedger"
      subtitle="Sign in with your email or username"
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {infoMessage && <div className="alert alert-success">{infoMessage}</div>}
        {error && (
          <div className="alert alert-error">
            <span>{error}</span>
            {needsVerify && (
              <Link
                to={`/verify-email${
                  identifier.includes('@')
                    ? `?email=${encodeURIComponent(identifier.trim())}`
                    : ''
                }`}
              >
                Verify your email with OTP →
              </Link>
            )}
          </div>
        )}

        <div className="field">
          <label htmlFor="identifier">Email or Username</label>
          <input
            id="identifier"
            className="input"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com or username"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>

        <div className="row-between">
          <Link to="/forgot-password" className="muted">
            Forgot password?
          </Link>
          <Link to="/verify-email" className="muted">
            Have an OTP code?
          </Link>
        </div>

        <button
          className="btn btn-primary btn-full"
          type="submit"
          disabled={loading}
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>

        <p className="muted" style={{ textAlign: 'center', margin: '0.25rem 0 0' }}>
          Don&apos;t have an account? <Link to="/register">Create account</Link>
        </p>
      </form>
    </AuthShell>
  );
}
