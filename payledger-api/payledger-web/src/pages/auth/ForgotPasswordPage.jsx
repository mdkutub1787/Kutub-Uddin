import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractApiError } from '../../api/axiosClient';
import { authApi } from '../../api/payledgerApi';
import AuthShell from '../../components/AuthShell';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res.message || 'Password reset OTP sent if the email exists.');
      setStep('reset');
    } catch (err) {
      setError(extractApiError(err, 'Request failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await authApi.resetPassword({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });
      navigate('/login', {
        replace: true,
        state: {
          message:
            res.message || 'Password reset successful. You can sign in now.',
        },
      });
    } catch (err) {
      setError(extractApiError(err, 'Password reset failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle={
        step === 'request'
          ? 'Receive a 6-digit password reset code via email'
          : 'Enter the reset OTP and choose a new password'
      }
    >
      {step === 'request' ? (
        <form className="form-stack" onSubmit={handleRequestOtp}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="field">
            <label htmlFor="resetEmail">Email Address</label>
            <input
              id="resetEmail"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <button
            className="btn btn-primary btn-full"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Send Reset OTP'}
          </button>
          <p className="muted" style={{ textAlign: 'center', margin: 0 }}>
            <Link to="/login">Back to Sign In</Link>
          </p>
        </form>
      ) : (
        <form className="form-stack" onSubmit={handleReset}>
          {message && <div className="alert alert-info">{message}</div>}
          {error && <div className="alert alert-error">{error}</div>}
          <div className="field">
            <label htmlFor="confirmEmail">Email</label>
            <input
              id="confirmEmail"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="resetCode">6-Digit OTP</label>
            <input
              id="resetCode"
              className="input mono"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              maxLength={6}
              pattern="^\d{6}$"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="newPass">New Password</label>
            <input
              id="newPass"
              className="input"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              placeholder="Min 8 chars, letters & numbers"
              required
            />
          </div>
          <button
            className="btn btn-primary btn-full"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Resetting...' : 'Reset Password'}
          </button>
          <button
            className="btn btn-secondary btn-full"
            type="button"
            onClick={() => setStep('request')}
          >
            Use a different email
          </button>
        </form>
      )}
    </AuthShell>
  );
}
