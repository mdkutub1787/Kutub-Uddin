import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { extractApiError } from '../../api/axiosClient';
import { userApi } from '../../api/payledgerApi';
import { useAuth } from '../../context/AuthContext';
import { sanitizeBdPhoneInput } from '../../utils/format';

export default function ProfilePage() {
  const { user, setUser, clearSession, logoutAll } = useAuth();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    phone: user?.phone || '',
  });
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ type: '', text: '' });
    try {
      const res = await userApi.updateProfile({
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        phone: profileForm.phone.trim(),
      });
      setUser(res.data);
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: extractApiError(err, 'Could not update profile'),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    setPwMsg({ type: '', text: '' });
    try {
      await userApi.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      clearSession();
      navigate('/login', {
        replace: true,
        state: {
          message:
            'Password changed and all sessions revoked. Please sign in again.',
        },
      });
    } catch (err) {
      setPwMsg({
        type: 'error',
        text: extractApiError(err, 'Could not change password'),
      });
      setSavingPw(false);
    }
  };

  return (
    <div className="stack-gap">
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
          Profile &amp; Account Security
        </h1>
        <p className="muted" style={{ margin: '0.25rem 0 0' }}>
          Account: <strong className="mono">{user?.phone}</strong> •{' '}
          {user?.email}
        </p>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '0.9rem' }}>
            Personal Details
          </h3>
          <form className="form-stack" onSubmit={handleProfileSave}>
            {profileMsg.text && (
              <div
                className={`alert ${
                  profileMsg.type === 'error' ? 'alert-error' : 'alert-success'
                }`}
              >
                {profileMsg.text}
              </div>
            )}

            <div className="form-row">
              <div className="field">
                <label htmlFor="profFirst">First Name</label>
                <input
                  id="profFirst"
                  className="input"
                  value={profileForm.firstName}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, firstName: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="profLast">Last Name</label>
                <input
                  id="profLast"
                  className="input"
                  value={profileForm.lastName}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, lastName: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="profPhone">Phone (BD 11 Digits)</label>
              <input
                id="profPhone"
                className="input mono"
                type="tel"
                inputMode="numeric"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm((p) => ({
                    ...p,
                    phone: sanitizeBdPhoneInput(e.target.value),
                  }))
                }
                placeholder="017XXXXXXXX"
                pattern="^01[3-9][0-9]{8}$"
                maxLength={11}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingProfile}
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        <div className="stack-gap">
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '0.9rem' }}>
              Change Password
            </h3>
            <form className="form-stack" onSubmit={handlePasswordChange}>
              {pwMsg.text && (
                <div className="alert alert-error">{pwMsg.text}</div>
              )}
              <div className="field">
                <label htmlFor="curPass">Current Password</label>
                <input
                  id="curPass"
                  className="input"
                  type="password"
                  value={pwForm.currentPassword}
                  onChange={(e) =>
                    setPwForm((p) => ({
                      ...p,
                      currentPassword: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="newPassProfile">New Password</label>
                <input
                  id="newPassProfile"
                  className="input"
                  type="password"
                  value={pwForm.newPassword}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, newPassword: e.target.value }))
                  }
                  minLength={8}
                  required
                />
                <span className="field-hint">
                  Changing your password revokes all active device sessions.
                </span>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingPw}
              >
                {savingPw ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="card">
            <div className="row-between">
              <div>
                <h3 className="card-title">Active Sessions</h3>
                <p className="muted" style={{ margin: '0.25rem 0 0' }}>
                  Revoke all refresh tokens across every browser and device.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={logoutAll}
              >
                <ShieldAlert size={15} />
                Logout All
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
