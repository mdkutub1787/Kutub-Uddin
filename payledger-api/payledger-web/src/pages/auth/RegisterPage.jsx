import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractApiError } from '../../api/axiosClient';
import { authApi } from '../../api/payledgerApi';
import AuthShell from '../../components/AuthShell';
import { sanitizeBdPhoneInput } from '../../utils/format';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    phone: '',
    password: '',
  });
  const [usernameStatus, setUsernameStatus] = useState({
    checking: false,
    available: null,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const clean = form.username.trim();
    if (clean.length < 3) {
      setUsernameStatus({ checking: false, available: null });
      return;
    }

    let cancelled = false;
    setUsernameStatus({ checking: true, available: null });

    const timer = setTimeout(async () => {
      try {
        const res = await authApi.checkUsername(clean);
        if (!cancelled) {
          setUsernameStatus({
            checking: false,
            available: Boolean(res.data?.available),
          });
        }
      } catch {
        if (!cancelled) {
          setUsernameStatus({ checking: false, available: null });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.username]);

  const updateField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      };
      const res = await authApi.register(payload);
      navigate(
        `/verify-email?email=${encodeURIComponent(payload.email)}`,
        {
          state: {
            email: payload.email,
            message:
              res.message ||
              'Account created! Enter the 6-digit OTP sent to your email.',
          },
        }
      );
    } catch (err) {
      setError(extractApiError(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create PayLedger Account"
      subtitle="Your phone number becomes your default BDT wallet number"
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}

        <div className="form-row">
          <div className="field">
            <label htmlFor="firstName">First Name</label>
            <input
              id="firstName"
              className="input"
              value={form.firstName}
              onChange={updateField('firstName')}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="lastName">Last Name</label>
            <input
              id="lastName"
              className="input"
              value={form.lastName}
              onChange={updateField('lastName')}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            className="input"
            value={form.username}
            onChange={updateField('username')}
            placeholder="e.g. kutub_dev"
            minLength={3}
            required
          />
          {usernameStatus.checking && (
            <span className="field-hint">Checking availability...</span>
          )}
          {!usernameStatus.checking && usernameStatus.available === true && (
            <span className="field-hint ok">Username is available</span>
          )}
          {!usernameStatus.checking && usernameStatus.available === false && (
            <span className="field-hint err">Username is already taken</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            className="input"
            type="email"
            value={form.email}
            onChange={updateField('email')}
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="phone">Phone Number (BD 11 Digits — Default BDT Wallet)</label>
          <input
            id="phone"
            className="input mono"
            type="tel"
            inputMode="numeric"
            value={form.phone}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                phone: sanitizeBdPhoneInput(e.target.value),
              }))
            }
            placeholder="017XXXXXXXX"
            pattern="^01[3-9][0-9]{8}$"
            maxLength={11}
            required
          />
          <span className="field-hint">
            {form.phone.length}/11 digits (starts with 013–019). Becomes your wallet number.
          </span>
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            className="input"
            type="password"
            value={form.password}
            onChange={updateField('password')}
            placeholder="Min 8 chars, include letters & numbers"
            minLength={8}
            required
          />
        </div>

        <button
          className="btn btn-primary btn-full"
          type="submit"
          disabled={loading || usernameStatus.available === false}
        >
          {loading ? 'Creating account...' : 'Register & Send OTP'}
        </button>

        <p className="muted" style={{ textAlign: 'center', margin: '0.25rem 0 0' }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthShell>
  );
}
