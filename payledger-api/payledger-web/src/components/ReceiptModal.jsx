import { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { extractApiError } from '../api/axiosClient';
import { transactionApi } from '../api/payledgerApi';
import { formatDateTime, formatMoney, statusBadgeClass } from '../utils/format';

export default function ReceiptModal({ referenceId, onClose }) {
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!referenceId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');

    transactionApi
      .getReceipt(referenceId)
      .then((res) => {
        if (!cancelled) setReceipt(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiError(err, 'Failed to load receipt'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [referenceId]);

  if (!referenceId) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Transaction Digital Receipt</h3>
            <div className="muted mono">TrxID: {referenceId}</div>
          </div>
          <div className="row-actions no-print">
            {receipt && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                Print
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClose}
              aria-label="Close receipt"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {loading && <p className="muted">Loading receipt...</p>}
        {error && <div className="alert alert-error">{error}</div>}

        {receipt && (
          <div className="stack-gap">
            <div
              className="card"
              style={{ background: 'var(--surface-alt)', boxShadow: 'none' }}
            >
              <div className="row-between">
                <span className="muted">Amount</span>
                <strong style={{ fontSize: '1.25rem' }}>
                  {formatMoney(receipt.amount, receipt.currency)}
                </strong>
              </div>
              <div className="row-between" style={{ marginTop: '0.5rem' }}>
                <span className="muted">Type / Status</span>
                <span className="row-actions">
                  <span className="badge badge-neutral">{receipt.type}</span>
                  <span className={statusBadgeClass(receipt.status)}>
                    {receipt.status}
                  </span>
                </span>
              </div>
              <div className="row-between" style={{ marginTop: '0.5rem' }}>
                <span className="muted">Timestamp</span>
                <span>{formatDateTime(receipt.transactionTimestamp)}</span>
              </div>
              {receipt.sourceWalletNumber && (
                <div className="row-between" style={{ marginTop: '0.5rem' }}>
                  <span className="muted">From</span>
                  <span>
                    {receipt.sourceOwnerName || 'Account'} (
                    <span className="mono">{receipt.sourceWalletNumber}</span>)
                  </span>
                </div>
              )}
              {receipt.destinationWalletNumber && (
                <div className="row-between" style={{ marginTop: '0.5rem' }}>
                  <span className="muted">To</span>
                  <span>
                    {receipt.destinationOwnerName || 'Account'} (
                    <span className="mono">
                      {receipt.destinationWalletNumber}
                    </span>
                    )
                  </span>
                </div>
              )}
              {receipt.description && (
                <div className="row-between" style={{ marginTop: '0.5rem' }}>
                  <span className="muted">Note</span>
                  <span>{receipt.description}</span>
                </div>
              )}
            </div>

            <div>
              <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>
                Double-Entry Ledger Entries
              </h4>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Entry</th>
                      <th>Wallet</th>
                      <th>Amount</th>
                      <th>Balance After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(receipt.ledgerEntries || []).map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          <span
                            className={`badge ${
                              entry.entryType === 'CREDIT'
                                ? 'badge-success'
                                : 'badge-warning'
                            }`}
                          >
                            {entry.entryType}
                          </span>
                        </td>
                        <td className="mono">{entry.walletNumber}</td>
                        <td>{formatMoney(entry.amount, receipt.currency)}</td>
                        <td>
                          {formatMoney(entry.balanceAfter, receipt.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
