import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  RotateCcw,
  Shield,
  Unlock,
  UserCog,
} from 'lucide-react';
import { extractApiError } from '../../api/axiosClient';
import { adminApi, walletApi } from '../../api/payledgerApi';
import {
  createIdempotencyKey,
  formatMoney,
  sanitizeBdPhoneInput,
} from '../../utils/format';

const ADMIN_PRESETS = [500, 1000, 5000, 10000, 50000];

export default function AdminPage() {
  const [target, setTarget] = useState('');
  const [currency, setCurrency] = useState('BDT');
  const [recipient, setRecipient] = useState(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [cashInMsg, setCashInMsg] = useState({ type: '', text: '' });
  const [cashInLoading, setCashInLoading] = useState(false);

  const [roleTarget, setRoleTarget] = useState('');
  const [newRole, setNewRole] = useState('AGENT');
  const [roleMsg, setRoleMsg] = useState({ type: '', text: '' });
  const [roleLoading, setRoleLoading] = useState(false);

  const [riskWallet, setRiskWallet] = useState('');
  const [reverseRef, setReverseRef] = useState('');
  const [riskMsg, setRiskMsg] = useState({ type: '', text: '' });

  const handleLookup = async () => {
    const clean = target.trim();
    if (!clean) return;
    setCashInMsg({ type: '', text: '' });
    try {
      const res = await walletApi.lookup(clean, currency.trim().toUpperCase());
      setRecipient(res.data);
    } catch (err) {
      setRecipient(null);
      setCashInMsg({
        type: 'error',
        text: extractApiError(err, 'Target wallet not found'),
      });
    }
  };

  const handleTreasuryCashIn = async (e) => {
    e.preventDefault();
    setCashInLoading(true);
    setCashInMsg({ type: '', text: '' });
    try {
      const res = await adminApi.cashIn({
        target: target.trim(),
        currency: currency.trim().toUpperCase() || 'BDT',
        amount: Number(amount),
        idempotencyKey: createIdempotencyKey(),
        description: description.trim() || 'Admin Treasury Cash In',
      });
      setCashInMsg({
        type: 'success',
        text: `Cash In completed: ${formatMoney(
          res.data?.amount,
          res.data?.currency
        )} credited to ${res.data?.destinationWalletNumber} (Ref: ${
          res.data?.referenceId
        })`,
      });
      setAmount('');
      setDescription('');
    } catch (err) {
      setCashInMsg({
        type: 'error',
        text: extractApiError(err, 'Treasury Cash In failed'),
      });
    } finally {
      setCashInLoading(false);
    }
  };

  const handleRoleUpdate = async (e) => {
    e.preventDefault();
    setRoleLoading(true);
    setRoleMsg({ type: '', text: '' });
    try {
      const res = await adminApi.updateRole({
        target: roleTarget.trim(),
        role: newRole,
      });
      setRoleMsg({
        type: 'success',
        text: `${res.data?.fullName} (${res.data?.phone}) is now ${res.data?.role}.`,
      });
    } catch (err) {
      setRoleMsg({
        type: 'error',
        text: extractApiError(err, 'Could not update role'),
      });
    } finally {
      setRoleLoading(false);
    }
  };

  const handleWalletStatus = async (freeze) => {
    const clean = riskWallet.trim();
    if (!clean) return;
    setRiskMsg({ type: '', text: '' });
    try {
      const res = freeze
        ? await adminApi.freezeWallet(clean)
        : await adminApi.unfreezeWallet(clean);
      setRiskMsg({
        type: 'success',
        text: `Wallet ${res.data?.walletNumber} status is now ${res.data?.status}.`,
      });
    } catch (err) {
      setRiskMsg({
        type: 'error',
        text: extractApiError(err, 'Could not update wallet status'),
      });
    }
  };

  const handleReverse = async (e) => {
    e.preventDefault();
    const ref = reverseRef.trim();
    if (!ref) return;
    setRiskMsg({ type: '', text: '' });
    try {
      const res = await adminApi.reverseTransaction(ref);
      setRiskMsg({
        type: 'success',
        text: `Reversed transaction ${ref}. Reversal ref: ${res.data?.referenceId}`,
      });
      setReverseRef('');
    } catch (err) {
      setRiskMsg({
        type: 'error',
        text: extractApiError(err, 'Could not reverse transaction'),
      });
    }
  };

  return (
    <div className="stack-gap">
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
          <Shield
            size={22}
            style={{ verticalAlign: 'middle', marginRight: 8 }}
          />
          Admin Treasury &amp; Risk Portal
        </h1>
        <p className="muted" style={{ margin: '0.25rem 0 0' }}>
          Only ADMIN can mint/issue Treasury Cash In to customer or agent phone
          numbers.
        </p>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '0.9rem' }}>
            Treasury Cash In (Fund User / Agent)
          </h3>

          <form className="form-stack" onSubmit={handleTreasuryCashIn}>
            {cashInMsg.text && (
              <div
                className={`alert ${
                  cashInMsg.type === 'error' ? 'alert-error' : 'alert-success'
                }`}
              >
                {cashInMsg.text}
              </div>
            )}

            <div className="form-row">
              <div className="field">
                <label htmlFor="admTarget">BD Phone Number (11 Digits)</label>
                <div className="row-actions">
                  <input
                    id="admTarget"
                    className="input mono"
                    style={{ flex: 1 }}
                    type="tel"
                    inputMode="numeric"
                    value={target}
                    onChange={(e) => {
                      setTarget(sanitizeBdPhoneInput(e.target.value));
                      setRecipient(null);
                    }}
                    placeholder="017XXXXXXXX"
                    pattern="^01[3-9][0-9]{8}$"
                    maxLength={11}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleLookup}
                  >
                    Verify
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="admCurrency">Currency</label>
                <input
                  id="admCurrency"
                  className="input"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  maxLength={3}
                  required
                />
              </div>
            </div>

            {recipient && (
              <div className="alert alert-info">
                <span className="row-actions">
                  <CheckCircle2 size={16} />
                  <strong>{recipient.ownerName}</strong> •{' '}
                  <span className="mono">{recipient.walletNumber}</span>
                </span>
              </div>
            )}

            <div className="field">
              <label htmlFor="admAmount">Amount ({currency})</label>
              <input
                id="admAmount"
                className="input amount-input-hero mono"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1000.00"
                required
              />
              <div className="amount-presets" style={{ marginTop: '0.35rem' }}>
                {ADMIN_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="preset-btn"
                    onClick={() => setAmount(String(p))}
                  >
                    +{p.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="admDesc">Note</label>
              <input
                id="admDesc"
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Initial balance / Agent float"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={cashInLoading}
            >
              {cashInLoading ? 'Crediting...' : 'Credit Wallet (Cash In)'}
              <ArrowRight size={16} />
            </button>
          </form>
        </div>

        <div className="stack-gap">
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '0.9rem' }}>
              <UserCog
                size={18}
                style={{ verticalAlign: 'middle', marginRight: 6 }}
              />
              Assign Agent / Customer Role
            </h3>
            <form className="form-stack" onSubmit={handleRoleUpdate}>
              {roleMsg.text && (
                <div
                  className={`alert ${
                    roleMsg.type === 'error' ? 'alert-error' : 'alert-success'
                  }`}
                >
                  {roleMsg.text}
                </div>
              )}
              <div className="field">
                <label htmlFor="roleTarget">User BD Phone Number (11 Digits)</label>
                <input
                  id="roleTarget"
                  className="input mono"
                  type="tel"
                  inputMode="numeric"
                  value={roleTarget}
                  onChange={(e) => setRoleTarget(sanitizeBdPhoneInput(e.target.value))}
                  placeholder="017XXXXXXXX"
                  pattern="^01[3-9][0-9]{8}$"
                  maxLength={11}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="roleSelect">New Role</label>
                <select
                  id="roleSelect"
                  className="select"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                >
                  <option value="AGENT">AGENT (Can Cash In to Customers)</option>
                  <option value="USER">USER (Standard Customer)</option>
                </select>
              </div>
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={roleLoading}
              >
                {roleLoading ? 'Updating...' : 'Update User Role'}
              </button>
            </form>
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '0.9rem' }}>
              Wallet Freeze &amp; Reversal Controls
            </h3>
            {riskMsg.text && (
              <div
                className={`alert ${
                  riskMsg.type === 'error' ? 'alert-error' : 'alert-success'
                }`}
                style={{ marginBottom: '0.8rem' }}
              >
                {riskMsg.text}
              </div>
            )}

            <div className="form-stack">
              <div className="field">
                <label htmlFor="riskWallet">Wallet Number</label>
                <div className="row-actions">
                  <input
                    id="riskWallet"
                    className="input mono"
                    style={{ flex: 1 }}
                    value={riskWallet}
                    onChange={(e) => setRiskWallet(e.target.value)}
                    placeholder="01763001787"
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleWalletStatus(true)}
                  >
                    <Lock size={14} />
                    Freeze
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleWalletStatus(false)}
                  >
                    <Unlock size={14} />
                    Unfreeze
                  </button>
                </div>
              </div>

              <form onSubmit={handleReverse} className="field">
                <label htmlFor="revRef">Reverse Transaction Reference ID</label>
                <div className="row-actions">
                  <input
                    id="revRef"
                    className="input mono"
                    style={{ flex: 1 }}
                    value={reverseRef}
                    onChange={(e) => setReverseRef(e.target.value)}
                    placeholder="TrxID (e.g. D7K4M9P2XQ)"
                  />
                  <button type="submit" className="btn btn-secondary btn-sm">
                    <RotateCcw size={14} />
                    Reverse
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
