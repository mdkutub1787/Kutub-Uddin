import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  Eye,
  EyeOff,
  Plus,
  ReceiptText,
} from 'lucide-react';
import { extractApiError } from '../../api/axiosClient';
import { transactionApi, walletApi } from '../../api/payledgerApi';
import {
  CashInIcon,
  CashOutIcon,
  SavedContactsIcon,
  SendMoneyIcon,
  StatementsIcon,
  WalletEmblemIcon,
} from '../../components/PayLedgerIcons';
import ReceiptModal from '../../components/ReceiptModal';
import { useAuth } from '../../context/AuthContext';
import {
  formatDateTime,
  formatMoney,
  statusBadgeClass,
} from '../../utils/format';

export default function DashboardPage() {
  const { user, wallets, refreshWallets } = useAuth();
  const [selectedWallet, setSelectedWallet] = useState('');
  const [recentTx, setRecentTx] = useState([]);
  const [txLoading, setTxLoading] = useState(false);
  const [newCurrency, setNewCurrency] = useState('USD');
  const [creatingWallet, setCreatingWallet] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [copiedWallet, setCopiedWallet] = useState('');
  const [showBalance, setShowBalance] = useState(true);
  const [receiptRef, setReceiptRef] = useState('');

  useEffect(() => {
    if (wallets.length > 0 && !selectedWallet) {
      setSelectedWallet(wallets[0].walletNumber);
    }
  }, [wallets, selectedWallet]);

  useEffect(() => {
    if (!selectedWallet) return;
    let cancelled = false;
    setTxLoading(true);
    transactionApi
      .getWalletTransactions(selectedWallet, 0, 5)
      .then((res) => {
        if (!cancelled) {
          setRecentTx(res.data?.content || []);
        }
      })
      .catch(() => {
        if (!cancelled) setRecentTx([]);
      })
      .finally(() => {
        if (!cancelled) setTxLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedWallet]);

  const handleCreateWallet = async (e) => {
    e.preventDefault();
    const code = newCurrency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      setFeedback({
        type: 'error',
        text: 'Currency must be a 3-letter uppercase ISO code (e.g. USD, EUR).',
      });
      return;
    }
    setCreatingWallet(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await walletApi.create(code);
      await refreshWallets();
      setSelectedWallet(res.data?.walletNumber || '');
      setFeedback({
        type: 'success',
        text: `${code} wallet created (${res.data?.walletNumber}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Could not create wallet'),
      });
    } finally {
      setCreatingWallet(false);
    }
  };

  const copyWalletNumber = async (num) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedWallet(num);
      setTimeout(() => setCopiedWallet(''), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const activeWalletObj = wallets.find(
    (w) => w.walletNumber === selectedWallet
  );

  return (
    <div className="stack-gap">
      <div className="row-between">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
            Hello, {user?.firstName || user?.username}
          </h1>
          <p className="muted" style={{ margin: '0.25rem 0 0' }}>
            Account Number: <strong className="mono">{user?.phone}</strong> •
            Send money instantly by phone number
          </p>
        </div>

        <form
          onSubmit={handleCreateWallet}
          className="row-actions"
          style={{ alignItems: 'center' }}
        >
          <input
            className="input"
            style={{ width: '92px', textTransform: 'uppercase' }}
            value={newCurrency}
            onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
            maxLength={3}
            placeholder="USD"
            aria-label="New wallet currency"
          />
          <button
            type="submit"
            className="btn btn-secondary btn-sm"
            disabled={creatingWallet}
          >
            <Plus size={15} />
            {creatingWallet ? 'Adding...' : 'Add Wallet'}
          </button>
        </form>
      </div>

      {feedback.text && (
        <div
          className={`alert ${
            feedback.type === 'error' ? 'alert-error' : 'alert-success'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {activeWalletObj && Number(activeWalletObj.balance) <= 0 && (
        <div className="alert alert-info row-between">
          {user?.role === 'ADMIN' ? (
            <>
              <span>
                Balance is <strong>0.00 {activeWalletObj.currency}</strong>. Use{' '}
                <strong>Admin Cash In</strong> to fund your wallet or any user/agent.
              </span>
              <Link to="/admin" className="btn btn-primary btn-sm">
                Open Admin Cash In
              </Link>
            </>
          ) : (
            <span>
              Your wallet starts at{' '}
              <strong>0.00 {activeWalletObj.currency}</strong>. For financial
              security, users cannot add free balance themselves — receive{' '}
              <strong>Cash In</strong> from an Agent or Admin to{' '}
              <strong className="mono">{user?.phone}</strong>.
            </span>
          )}
        </div>
      )}

      <div className="wallet-grid">
        {wallets.map((w) => {
          const isSelected = w.walletNumber === selectedWallet;
          const isPrimaryPhoneWallet = w.walletNumber === user?.phone;
          return (
            <div
              key={w.id}
              className={`wallet-card ${isSelected ? 'selected' : ''}`}
              onClick={() => setSelectedWallet(w.walletNumber)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setSelectedWallet(w.walletNumber);
              }}
            >
              <div className="wallet-currency">
                <span className="row-actions">
                  <WalletEmblemIcon size={18} />
                  <strong>{w.currency}</strong>
                  {isPrimaryPhoneWallet && (
                    <span className="badge badge-success">Primary</span>
                  )}
                </span>
                <button
                  type="button"
                  className="balance-pill"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowBalance((v) => !v);
                  }}
                >
                  {showBalance ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showBalance ? 'Hide' : 'Tap for Balance'}
                </button>
              </div>

              <div className="wallet-balance">
                {showBalance
                  ? formatMoney(w.balance, w.currency)
                  : `•••••• ${w.currency}`}
              </div>

              <div className="wallet-number">
                <span>{w.walletNumber}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: '#cbd5e1', padding: '0.2rem 0.45rem' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    copyWalletNumber(w.walletNumber);
                  }}
                >
                  <Copy size={13} />
                  {copiedWallet === w.walletNumber ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="service-grid">
        <Link
          to={`/operations?tab=transfer&wallet=${encodeURIComponent(
            activeWalletObj?.walletNumber || ''
          )}`}
          className="service-tile"
        >
          <span className="service-icon-wrap send">
            <SendMoneyIcon size={24} />
          </span>
          <span>{user?.role === 'AGENT' ? 'Agent Cash In' : 'Send Money'}</span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>
            {user?.role === 'AGENT' ? 'To customer number' : 'By phone number'}
          </span>
        </Link>

        {user?.role === 'ADMIN' && (
          <Link to="/admin" className="service-tile">
            <span className="service-icon-wrap cashin">
              <CashInIcon size={24} />
            </span>
            <span>Treasury Cash In</span>
            <span className="muted" style={{ fontSize: '0.76rem' }}>
              Fund user or agent
            </span>
          </Link>
        )}

        <Link
          to={`/operations?tab=withdraw&wallet=${encodeURIComponent(
            activeWalletObj?.walletNumber || ''
          )}`}
          className="service-tile"
        >
          <span className="service-icon-wrap cashout">
            <CashOutIcon size={24} />
          </span>
          <span>Cash Out</span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>
            Withdraw funds
          </span>
        </Link>

        <Link to="/beneficiaries" className="service-tile">
          <span className="service-icon-wrap contacts">
            <SavedContactsIcon size={24} />
          </span>
          <span>Saved Numbers</span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>
            Quick contacts
          </span>
        </Link>

        <Link
          to={`/transactions?wallet=${encodeURIComponent(
            activeWalletObj?.walletNumber || ''
          )}`}
          className="service-tile"
        >
          <span className="service-icon-wrap statements">
            <StatementsIcon size={24} />
          </span>
          <span>Statements</span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>
            History &amp; Ledger
          </span>
        </Link>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            Recent Transactions{' '}
            {selectedWallet ? `(${selectedWallet})` : ''}
          </h3>
          <Link
            to={`/transactions?wallet=${encodeURIComponent(selectedWallet)}`}
            className="btn btn-secondary btn-sm"
          >
            View Full History &amp; Ledger
          </Link>
        </div>

        {txLoading ? (
          <p className="muted">Loading recent transactions...</p>
        ) : recentTx.length === 0 ? (
          <p className="muted">No transactions found for this wallet yet.</p>
        ) : (
          <div className="tx-list">
            {recentTx.map((tx) => {
              const isOutgoing = tx.sourceWalletNumber === selectedWallet;
              const counterparty = isOutgoing
                ? tx.destinationWalletNumber
                : tx.sourceWalletNumber;
              const title =
                tx.type === 'DEPOSIT'
                  ? 'Cash In'
                  : tx.type === 'WITHDRAWAL'
                  ? 'Cash Out'
                  : isOutgoing
                  ? `Sent to ${counterparty || '-'}`
                  : `Received from ${counterparty || '-'}`;

              return (
                <div key={tx.referenceId} className="tx-row">
                  <div className="tx-row-left">
                    <span
                      className={`tx-icon ${isOutgoing ? 'debit' : 'credit'}`}
                    >
                      {isOutgoing ? (
                        <ArrowUpRight size={18} />
                      ) : (
                        <ArrowDownLeft size={18} />
                      )}
                    </span>
                    <div>
                      <div style={{ fontWeight: 600 }}>{title}</div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        TrxID:{' '}
                        <span
                          className="mono trx-truncate"
                          title={tx.referenceId}
                        >
                          {tx.referenceId}
                        </span>{' '}
                        • {formatDateTime(tx.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="tx-row-right">
                    <div style={{ textAlign: 'right' }}>
                      <strong
                        style={{
                          color: isOutgoing
                            ? 'var(--danger)'
                            : 'var(--success)',
                        }}
                      >
                        {isOutgoing ? '-' : '+'}
                        {formatMoney(tx.amount, tx.currency)}
                      </strong>
                      <div>
                        <span className={statusBadgeClass(tx.status)}>
                          {tx.status}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setReceiptRef(tx.referenceId)}
                    >
                      <ReceiptText size={14} />
                      Receipt
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ReceiptModal
        referenceId={receiptRef}
        onClose={() => setReceiptRef('')}
      />
    </div>
  );
}
