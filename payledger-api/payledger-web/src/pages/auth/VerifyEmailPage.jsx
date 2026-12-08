import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { extractApiError } from '../../api/axiosClient';
import { authApi } from '../../api/payledgerApi';
import AuthShell from '../../components/AuthShell';
import { useAuth } from '../../context/AuthContext';

export default function VerifyEmailPage() {
  const { verifyEmail } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialEmail =
    location.state?.email || searchParams.get('email') || '';

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState(location.state?.message || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      await verifyEmail(email.trim(), code.trim());
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Verification failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError('Enter your email address first');
      return;
    }
    setError('');
    setMessage('');
    try {
      const res = await authApi.resendVerification(email.trim());
      setMessage(res.message || 'Verification OTP sent to your email.');
      setCooldown(60);
    } catch (err) {
      setError(extractApiError(err, 'Could not resend OTP'));
    }
  };

  return (
    <AuthShell
      title="Verify Your Email"
      subtitle="Enter the 6-digit OTP code from your email (or OTP table in dev)"
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="field">
          <label htmlFor="verifyEmail">Email</label>
          <input
            id="verifyEmail"
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="otpCode">6-Digit OTP Code</label>
          <input
            id="otpCode"
            className="input mono"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            pattern="^\d{6}$"
            maxLength={6}
            required
          />
        </div>

        <button
          className="btn btn-primary btn-full"
          type="submit"
          disabled={loading}
        >
          {loading ? 'Verifying...' : 'Verify & Open Dashboard'}
        </button>

        <button
          className="btn btn-secondary btn-full"
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0}
        >
          {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
        </button>

        <p className="muted" style={{ textAlign: 'center', margin: '0.25rem 0 0' }}>
          <Link to="/login">Back to Sign In</Link>
        </p>
      </form>
    </AuthShell>
  );
}
