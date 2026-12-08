import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Phone,
  ReceiptText,
  RefreshCw,
  Send,
  UserPlus,
} from 'lucide-react';
import { extractApiError } from '../../api/axiosClient';
import {
  beneficiaryApi,
  transactionApi,
  walletApi,
} from '../../api/payledgerApi';
import ReceiptModal from '../../components/ReceiptModal';
import { useAuth } from '../../context/AuthContext';
import {
  createIdempotencyKey,
  formatDateTime,
  formatMoney,
  isValidBdPhone,
  sanitizeBdPhoneInput,
} from '../../utils/format';

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];
const CASH_PRESETS = [500, 1000, 2000, 5000, 10000];

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TransferPage() {
  const { user, wallets, refreshWallets, refreshUnreadCount } = useAuth();
  const [searchParams] = useSearchParams();
  const isAdmin = user?.role === 'ADMIN';
  const isAgent = user?.role === 'AGENT';

  const allowedTabs = isAdmin
    ? ['transfer', 'deposit', 'withdraw']
    : ['transfer', 'withdraw'];
  const initialTab = searchParams.get('tab') || 'transfer';
  const [tab, setTab] = useState(
    allowedTabs.includes(initialTab) ? initialTab : 'transfer'
  );
  const [walletNumber, setWalletNumber] = useState(
    searchParams.get('wallet') || ''
  );

  // Single-screen web flow: 'form' -> 'confirm' -> 'done'
  const [sendStep, setSendStep] = useState('form');
  const [targetInput, setTargetInput] = useState(() =>
    sanitizeBdPhoneInput(searchParams.get('to') || '')
  );
  const [recipient, setRecipient] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    createIdempotencyKey()
  );
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultTx, setResultTx] = useState(null);
  const [receiptRef, setReceiptRef] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [copiedTrx, setCopiedTrx] = useState(false);

  useEffect(() => {
    if (wallets.length > 0 && !walletNumber) {
      setWalletNumber(wallets[0].walletNumber);
    }
  }, [wallets, walletNumber]);

  const loadBeneficiaries = useCallback(() => {
    beneficiaryApi
      .list()
      .then((res) => setBeneficiaries(res.data || []))
      .catch(() => setBeneficiaries([]));
  }, []);

  useEffect(() => {
    loadBeneficiaries();
  }, [loadBeneficiaries]);

  const selectedWallet = wallets.find((w) => w.walletNumber === walletNumber);
  const currentCurrency = selectedWallet?.currency || 'BDT';
  const currencyLabel = currentCurrency === 'BDT' ? '৳' : `${currentCurrency} `;

  // Auto-lookup recipient as soon as a valid 11-digit BD number is entered
  useEffect(() => {
    if (tab !== 'transfer' || !selectedWallet || sendStep !== 'form') {
      return undefined;
    }

    const clean = sanitizeBdPhoneInput(targetInput);
    if (clean.length < 11) {
      setRecipient(null);
      setLookupError('');
      setLookupLoading(false);
      return undefined;
    }

    if (!isValidBdPhone(clean)) {
      setRecipient(null);
      setLookupError('Valid BD number must be 11 digits starting with 013–019.');
      setLookupLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLookupLoading(true);
    setLookupError('');

    walletApi
      .lookup(clean, currentCurrency)
      .then((res) => {
        if (!cancelled) {
          setRecipient(res.data);
          setLookupError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRecipient(null);
          setLookupError(
            extractApiError(err, 'Recipient wallet not found for this currency.')
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLookupLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, targetInput, selectedWallet, currentCurrency, sendStep]);

  // Live transfer fee quote
  useEffect(() => {
    if (tab !== 'transfer' || !selectedWallet || sendStep !== 'form') {
      return undefined;
    }
    const numeric = Number(amount);
    if (!numeric || numeric <= 0) {
      setQuote(null);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await transactionApi.getQuote(numeric, currentCurrency);
        if (!cancelled) setQuote(res.data);
      } catch {
        if (!cancelled) setQuote(null);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, amount, selectedWallet, currentCurrency, sendStep]);

  const resetSendMoneyFlow = () => {
    setSendStep('form');
    setRecipient(null);
    setTargetInput('');
    setLookupError('');
    setAmount('');
    setDescription('');
    setQuote(null);
    setResultTx(null);
    setSaveNotice('');
    setCopiedTrx(false);
    setError('');
    setIdempotencyKey(createIdempotencyKey());
  };

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setError('');
    setResultTx(null);
    setSaveNotice('');
    setCopiedTrx(false);
    setIdempotencyKey(createIdempotencyKey());
    if (nextTab === 'transfer') {
      setSendStep('form');
    }
  };

  const handleReviewTransfer = async (e) => {
    e.preventDefault();
    setError('');

    if (!isValidBdPhone(targetInput)) {
      setError('Enter a valid 11-digit BD number (starts with 013–019).');
      return;
    }
    if (!recipient) {
      setError(lookupError || 'Please wait for recipient verification.');
      return;
    }

    const numeric = Number(amount);
    if (!numeric || numeric <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    if (selectedWallet && numeric > Number(selectedWallet.balance)) {
      setError(
        `Insufficient balance. Available: ${formatMoney(
          selectedWallet.balance,
          currentCurrency
        )}`
      );
      return;
    }

    try {
      const qRes = await transactionApi.getQuote(numeric, currentCurrency);
      setQuote(qRes.data);
    } catch {
      // Keep current quote if lookup fails transiently
    }
    setSendStep('confirm');
  };

  const handleConfirmTransfer = async () => {
    if (!recipient) return;
    setError('');
    setLoading(true);
    try {
      const res = await transactionApi.transfer({
        fromWalletNumber: walletNumber,
        toWalletNumber: recipient.walletNumber,
        amount: Number(amount),
        idempotencyKey,
        description:
          description.trim() || (isAgent ? 'Agent Cash In' : 'Send Money'),
      });
      setResultTx(res.data);
      setSendStep('done');
      setIdempotencyKey(createIdempotencyKey());
      await Promise.all([refreshWallets(), refreshUnreadCount()]);
    } catch (err) {
      setError(extractApiError(err, 'Send Money failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleCashSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResultTx(null);
    setLoading(true);
    try {
      const res =
        tab === 'deposit'
          ? await transactionApi.deposit({
              walletNumber,
              amount: Number(amount),
              idempotencyKey,
              description: description.trim() || 'Treasury Cash In',
            })
          : await transactionApi.withdraw({
              walletNumber,
              amount: Number(amount),
              idempotencyKey,
              description: description.trim() || 'Cash Out withdrawal',
            });

      setResultTx(res.data);
      setAmount('');
      setDescription('');
      setIdempotencyKey(createIdempotencyKey());
      await Promise.all([refreshWallets(), refreshUnreadCount()]);
    } catch (err) {
      setError(extractApiError(err, 'Transaction failed'));
    } finally {
      setLoading(false);
    }
  };

  const isAlreadyBeneficiary = recipient
    ? beneficiaries.some((b) => b.walletNumber === recipient.walletNumber)
    : false;

  const handleSaveBeneficiary = async () => {
    if (!recipient) return;
    try {
      await beneficiaryApi.add({
        walletNumber: recipient.walletNumber,
        nickname: recipient.ownerName || recipient.username || recipient.phone,
      });
      setSaveNotice('Saved to your contacts!');
      loadBeneficiaries();
    } catch (err) {
      setSaveNotice(extractApiError(err, 'Could not save contact'));
    }
  };

  const copyTrxId = async (trxId) => {
    try {
      await navigator.clipboard.writeText(trxId);
      setCopiedTrx(true);
      setTimeout(() => setCopiedTrx(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="stack-gap">
      <div className="row-between">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
            {tab === 'transfer'
              ? isAgent
                ? 'Agent Cash In'
                : 'Send Money'
              : tab === 'deposit'
              ? 'Treasury Deposit (Admin)'
              : 'Cash Out (Withdraw)'}
          </h1>
          <p className="muted" style={{ margin: '0.25rem 0 0' }}>
            {isAgent
              ? 'Transfer float from your Agent wallet to any 11-digit BD customer number.'
              : 'Enter an 11-digit BD number to auto-verify recipient name and send instantly.'}
          </p>
        </div>

        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'transfer' ? 'active' : ''}`}
            onClick={() => handleTabChange('transfer')}
          >
            {isAgent ? 'Agent Cash In' : 'Send Money'}
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`tab-btn ${tab === 'deposit' ? 'active' : ''}`}
              onClick={() => handleTabChange('deposit')}
            >
              Deposit (Admin)
            </button>
          )}
          <button
            type="button"
            className={`tab-btn ${tab === 'withdraw' ? 'active' : ''}`}
            onClick={() => handleTabChange('withdraw')}
          >
            Cash Out
          </button>
        </div>
      </div>

      {tab === 'transfer' ? (
        <div className="card" style={{ maxWidth: '640px', width: '100%' }}>
          {error && (
            <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          {sendStep === 'form' && (
            <form className="form-stack" onSubmit={handleReviewTransfer}>
              <div className="confirm-summary" style={{ gap: '0.45rem' }}>
                <div className="row-between">
                  <span className="muted">
                    Sending from <strong className="mono">{walletNumber}</strong>
                  </span>
                  <strong>
                    {formatMoney(selectedWallet?.balance, currentCurrency)}
                  </strong>
                </div>
                {wallets.length > 1 && (
                  <div className="row-actions">
                    {wallets.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        className="preset-btn"
                        style={
                          w.walletNumber === walletNumber
                            ? {
                                background: 'var(--primary-soft)',
                                borderColor: 'var(--primary)',
                                color: 'var(--primary-text)',
                              }
                            : undefined
                        }
                        onClick={() => setWalletNumber(w.walletNumber)}
                      >
                        {w.currency}: {formatMoney(w.balance, w.currency)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedWallet && Number(selectedWallet.balance) <= 0 && (
                <div className="alert alert-info">
                  {isAdmin ? (
                    <Link to="/admin" className="btn btn-secondary btn-sm">
                      Go to Admin Treasury Cash In
                    </Link>
                  ) : (
                    <span>
                      Your balance is 0.00 {currentCurrency}. Receive Cash In
                      from an Agent or Admin to{' '}
                      <strong className="mono">{user?.phone}</strong> first.
                    </span>
                  )}
                </div>
              )}

              <div className="field">
                <label htmlFor="recipientPhone">
                  To — BD Phone Number (11 Digits)
                </label>
                <input
                  id="recipientPhone"
                  className="input mono"
                  style={{ fontSize: '1.08rem' }}
                  type="tel"
                  inputMode="numeric"
                  value={targetInput}
                  onChange={(e) => {
                    setTargetInput(sanitizeBdPhoneInput(e.target.value));
                    setError('');
                  }}
                  placeholder="017XXXXXXXX"
                  pattern="^01[3-9][0-9]{8}$"
                  maxLength={11}
                  required
                />
                <span className="field-hint">
                  {targetInput.length}/11 digits • Auto-verifies when 11 valid BD
                  digits are entered
                </span>
              </div>

              {lookupLoading && (
                <div className="muted" style={{ fontSize: '0.86rem' }}>
                  Verifying recipient name...
                </div>
              )}

              {lookupError && (
                <div className="alert alert-error">{lookupError}</div>
              )}

              {recipient && (
                <div className="recipient-chip">
                  <div className="recipient-info">
                    <span className="avatar-circle">
                      {getInitials(recipient.ownerName)}
                    </span>
                    <div>
                      <div style={{ fontWeight: 700 }}>{recipient.ownerName}</div>
                      <div className="muted mono" style={{ fontSize: '0.82rem' }}>
                        <Phone
                          size={12}
                          style={{ verticalAlign: 'middle', marginRight: 4 }}
                        />
                        {recipient.phone || recipient.walletNumber}
                      </div>
                    </div>
                  </div>
                  <span className="badge badge-success">Verified</span>
                </div>
              )}

              {beneficiaries.length > 0 && (
                <div>
                  <div className="row-between" style={{ marginBottom: '0.4rem' }}>
                    <span className="muted" style={{ fontWeight: 600 }}>
                      Saved Numbers
                    </span>
                    <Link to="/beneficiaries" className="muted">
                      Manage
                    </Link>
                  </div>
                  <div className="amount-presets" style={{ justifyContent: 'flex-start' }}>
                    {beneficiaries.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className="preset-btn"
                        style={
                          targetInput === sanitizeBdPhoneInput(b.walletNumber)
                            ? {
                                background: 'var(--primary-soft)',
                                borderColor: 'var(--primary)',
                                color: 'var(--primary-text)',
                              }
                            : undefined
                        }
                        onClick={() =>
                          setTargetInput(sanitizeBdPhoneInput(b.walletNumber))
                        }
                      >
                        {b.nickname} ({b.walletNumber})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="sendAmount">Amount ({currentCurrency})</label>
                <input
                  id="sendAmount"
                  className="input amount-input-hero mono"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                />
              </div>

              <div className="amount-presets">
                {QUICK_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="preset-btn"
                    onClick={() => setAmount(String(preset))}
                  >
                    {currencyLabel}
                    {preset.toLocaleString()}
                  </button>
                ))}
              </div>

              {quote && (
                <div className="confirm-summary" style={{ fontSize: '0.88rem' }}>
                  <div className="row-between">
                    <span className="muted">
                      Fee ({quote.feeRatePercent ?? 0}%)
                    </span>
                    <span>{formatMoney(quote.feeAmount, quote.currency)}</span>
                  </div>
                  <div className="row-between">
                    <span className="muted">Total Debit</span>
                    <strong>
                      {formatMoney(quote.totalDebitAmount, quote.currency)}
                    </strong>
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="sendRef">Reference / Note (optional)</label>
                <input
                  id="sendRef"
                  className="input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Lunch, Rent, Gift"
                  maxLength={255}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={
                  lookupLoading ||
                  !recipient ||
                  !amount ||
                  Number(amount) <= 0 ||
                  !walletNumber
                }
              >
                Review &amp; Send Money
                <ArrowRight size={16} />
              </button>
            </form>
          )}

          {sendStep === 'confirm' && recipient && (
            <div className="form-stack">
              <div className="recipient-chip">
                <div className="recipient-info">
                  <span className="avatar-circle">
                    {getInitials(recipient.ownerName)}
                  </span>
                  <div>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      Sending money to
                    </div>
                    <div style={{ fontWeight: 700 }}>{recipient.ownerName}</div>
                    <div className="muted mono" style={{ fontSize: '0.82rem' }}>
                      {recipient.walletNumber}
                    </div>
                  </div>
                </div>
              </div>

              <div className="confirm-summary">
                <div className="row-between">
                  <span className="muted">From Wallet</span>
                  <span className="mono">{walletNumber}</span>
                </div>
                <div className="row-between">
                  <span className="muted">Send Amount</span>
                  <strong>{formatMoney(amount, currentCurrency)}</strong>
                </div>
                <div className="row-between">
                  <span className="muted">Charge / Fee</span>
                  <span>
                    {formatMoney(quote?.feeAmount ?? 0, currentCurrency)}
                  </span>
                </div>
                <div className="row-between">
                  <span className="muted">Total Debit</span>
                  <strong style={{ fontSize: '1.1rem' }}>
                    {formatMoney(
                      quote?.totalDebitAmount ?? amount,
                      currentCurrency
                    )}
                  </strong>
                </div>
                <div className="row-between">
                  <span className="muted">Remaining Balance</span>
                  <span>
                    {formatMoney(
                      Math.max(
                        0,
                        Number(selectedWallet?.balance ?? 0) -
                          Number(quote?.totalDebitAmount ?? amount)
                      ),
                      currentCurrency
                    )}
                  </span>
                </div>
                {description.trim() && (
                  <div className="row-between">
                    <span className="muted">Reference</span>
                    <span>{description.trim()}</span>
                  </div>
                )}
              </div>

              <div className="row-between">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={loading}
                  onClick={() => {
                    setSendStep('form');
                    setError('');
                  }}
                >
                  <ArrowLeft size={16} />
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={loading}
                  onClick={handleConfirmTransfer}
                >
                  <Send size={16} />
                  {loading ? 'Sending Money...' : 'Confirm & Send Money'}
                </button>
              </div>
            </div>
          )}

          {sendStep === 'done' && resultTx && (
            <div className="stack-gap">
              <div className="success-banner">
                <CheckCircle2 size={46} color="var(--success)" />
                <h2 style={{ margin: '0.25rem 0 0', color: 'var(--success)' }}>
                  {isAgent ? 'Agent Cash In Successful!' : 'Send Money Successful!'}
                </h2>
                <p className="muted" style={{ margin: 0 }}>
                  {formatMoney(resultTx.amount, resultTx.currency)} sent to{' '}
                  <strong>
                    {recipient?.ownerName || resultTx.destinationWalletNumber}
                  </strong>
                </p>
              </div>

              <div className="confirm-summary">
                <div className="row-between">
                  <span className="muted">Recipient Number</span>
                  <span className="mono">{resultTx.destinationWalletNumber}</span>
                </div>
                <div className="row-between">
                  <span className="muted">TrxID</span>
                  <div className="row-actions">
                    <strong className="mono">{resultTx.referenceId}</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => copyTrxId(resultTx.referenceId)}
                    >
                      <Copy size={13} />
                      {copiedTrx ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div className="row-between">
                  <span className="muted">Time</span>
                  <span>{formatDateTime(resultTx.createdAt)}</span>
                </div>
                <div className="row-between">
                  <span className="muted">Updated Balance</span>
                  <strong>
                    {formatMoney(selectedWallet?.balance, currentCurrency)}
                  </strong>
                </div>
              </div>

              {saveNotice && <div className="alert alert-info">{saveNotice}</div>}

              <div className="row-actions" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setReceiptRef(resultTx.referenceId)}
                >
                  <ReceiptText size={16} />
                  View Digital Receipt
                </button>

                {!isAlreadyBeneficiary && recipient && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleSaveBeneficiary}
                  >
                    <UserPlus size={16} />
                    Save Number
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={resetSendMoneyFlow}
                >
                  Send Again
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <form className="form-stack" onSubmit={handleCashSubmit}>
              {error && <div className="alert alert-error">{error}</div>}

              <div className="field">
                <label htmlFor="cashWallet">Wallet</label>
                <select
                  id="cashWallet"
                  className="select"
                  value={walletNumber}
                  onChange={(e) => setWalletNumber(e.target.value)}
                  required
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.walletNumber}>
                      {w.walletNumber} ({w.currency}) —{' '}
                      {formatMoney(w.balance, w.currency)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="cashAmount">Amount ({currentCurrency})</label>
                <input
                  id="cashAmount"
                  className="input amount-input-hero mono"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="500.00"
                  required
                />
                <div className="amount-presets" style={{ marginTop: '0.4rem' }}>
                  {CASH_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="preset-btn"
                      onClick={() => setAmount(String(preset))}
                    >
                      +{currencyLabel}
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="cashDesc">Note (optional)</label>
                <input
                  id="cashDesc"
                  className="input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    tab === 'deposit' ? 'Treasury Cash In note' : 'Cash Out note'
                  }
                  maxLength={255}
                />
              </div>

              <div className="field">
                <label>Idempotency Key</label>
                <div className="row-actions">
                  <input
                    className="input mono"
                    value={idempotencyKey}
                    readOnly
                    style={{ flex: 1, fontSize: '0.8rem' }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setIdempotencyKey(createIdempotencyKey())}
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={loading || !walletNumber}
              >
                {loading
                  ? 'Processing...'
                  : tab === 'deposit'
                  ? 'Confirm Deposit'
                  : 'Confirm Cash Out'}
              </button>
            </form>
          </div>

          {resultTx && (
            <div className="card" style={{ borderColor: '#86efac' }}>
              <h3 className="card-title" style={{ color: 'var(--success)' }}>
                {tab === 'deposit' ? 'Deposit Successful' : 'Cash Out Successful'}
              </h3>
              <div
                className="stack-gap"
                style={{ gap: '0.5rem', marginTop: '0.75rem' }}
              >
                <div className="row-between">
                  <span className="muted">TrxID</span>
                  <strong className="mono">{resultTx.referenceId}</strong>
                </div>
                <div className="row-between">
                  <span className="muted">Amount</span>
                  <strong>
                    {formatMoney(resultTx.amount, resultTx.currency)}
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setReceiptRef(resultTx.referenceId)}
                >
                  <ReceiptText size={15} />
                  Open Digital Receipt
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ReceiptModal
        referenceId={receiptRef}
        onClose={() => setReceiptRef('')}
      />
    </div>
  );
}
