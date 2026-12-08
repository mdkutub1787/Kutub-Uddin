import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ReceiptText, Search } from 'lucide-react';
import { extractApiError } from '../../api/axiosClient';
import { transactionApi } from '../../api/payledgerApi';
import ReceiptModal from '../../components/ReceiptModal';
import { useAuth } from '../../context/AuthContext';
import {
  formatDateTime,
  formatMoney,
  statusBadgeClass,
} from '../../utils/format';

export default function TransactionsPage() {
  const { wallets } = useAuth();
  const [searchParams] = useSearchParams();
  const [selectedWallet, setSelectedWallet] = useState(
    searchParams.get('wallet') || ''
  );
  const [view, setView] = useState('transactions');
  const [page, setPage] = useState(0);
  const [pageData, setPageData] = useState({
    content: [],
    totalPages: 0,
    totalElements: 0,
    last: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lookupRef, setLookupRef] = useState('');
  const [receiptRef, setReceiptRef] = useState('');

  useEffect(() => {
    if (wallets.length > 0 && !selectedWallet) {
      setSelectedWallet(wallets[0].walletNumber);
    }
  }, [wallets, selectedWallet]);

  useEffect(() => {
    if (!selectedWallet) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    const req =
      view === 'transactions'
        ? transactionApi.getWalletTransactions(selectedWallet, page, 12)
        : transactionApi.getWalletLedger(selectedWallet, page, 15);

    req
      .then((res) => {
        if (!cancelled) {
          setPageData(
            res.data || {
              content: [],
              totalPages: 0,
              totalElements: 0,
              last: true,
            }
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiError(err, 'Could not load records'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedWallet, view, page]);

  const currentCurrency =
    wallets.find((w) => w.walletNumber === selectedWallet)?.currency || 'BDT';

  const handleLookup = async (e) => {
    e.preventDefault();
    const ref = lookupRef.trim();
    if (!ref) return;
    setError('');
    try {
      await transactionApi.getByReference(ref);
      setReceiptRef(ref);
    } catch (err) {
      setError(extractApiError(err, 'Transaction not found'));
    }
  };

  return (
    <div className="stack-gap">
      <div className="row-between">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
            Transactions &amp; Double-Entry Ledger
          </h1>
          <p className="muted" style={{ margin: '0.25rem 0 0' }}>
            Inspect wallet transactions, running ledger balances, and digital
            receipts.
          </p>
        </div>

        <form onSubmit={handleLookup} className="row-actions">
          <input
            className="input mono"
            style={{ width: '210px' }}
            value={lookupRef}
            onChange={(e) => setLookupRef(e.target.value)}
            placeholder="Lookup Reference ID"
          />
          <button type="submit" className="btn btn-secondary btn-sm">
            <Search size={14} />
            Find
          </button>
        </form>
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: '1rem' }}>
          <div className="row-actions">
            <select
              className="select"
              style={{ width: 'auto', minWidth: '230px' }}
              value={selectedWallet}
              onChange={(e) => {
                setSelectedWallet(e.target.value);
                setPage(0);
              }}
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.walletNumber}>
                  {w.walletNumber} ({w.currency}) —{' '}
                  {formatMoney(w.balance, w.currency)}
                </option>
              ))}
            </select>

            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${
                  view === 'transactions' ? 'active' : ''
                }`}
                onClick={() => {
                  setView('transactions');
                  setPage(0);
                }}
              >
                Transactions
              </button>
              <button
                type="button"
                className={`tab-btn ${view === 'ledger' ? 'active' : ''}`}
                onClick={() => {
                  setView('ledger');
                  setPage(0);
                }}
              >
                Ledger Statement
              </button>
            </div>
          </div>

          <span className="muted">
            Total records: {pageData.totalElements ?? 0}
          </span>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        {loading ? (
          <p className="muted">Loading {view}...</p>
        ) : (pageData.content || []).length === 0 ? (
          <p className="muted">No records available for this wallet.</p>
        ) : view === 'transactions' ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>TrxID</th>
                  <th>Type</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pageData.content.map((tx) => (
                  <tr key={tx.referenceId}>
                    <td className="mono">
                      <span
                        className="trx-truncate"
                        title={tx.referenceId}
                      >
                        {tx.referenceId}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{tx.type}</span>
                    </td>
                    <td className="mono">{tx.sourceWalletNumber || '-'}</td>
                    <td className="mono">
                      {tx.destinationWalletNumber || '-'}
                    </td>
                    <td>
                      <strong>{formatMoney(tx.amount, tx.currency)}</strong>
                    </td>
                    <td>
                      <span className={statusBadgeClass(tx.status)}>
                        {tx.status}
                      </span>
                    </td>
                    <td>{formatDateTime(tx.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setReceiptRef(tx.referenceId)}
                      >
                        <ReceiptText size={14} />
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Entry ID</th>
                  <th>Transaction Ref</th>
                  <th>Entry Type</th>
                  <th>Amount</th>
                  <th>Balance After</th>
                  <th>Timestamp</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pageData.content.map((entry) => (
                  <tr key={entry.id}>
                    <td className="mono">#{entry.id}</td>
                    <td className="mono">{entry.transactionReferenceId}</td>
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
                    <td>{formatMoney(entry.amount, currentCurrency)}</td>
                    <td>
                      <strong>
                        {formatMoney(entry.balanceAfter, currentCurrency)}
                      </strong>
                    </td>
                    <td>{formatDateTime(entry.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setReceiptRef(entry.transactionReferenceId)
                        }
                      >
                        <ReceiptText size={14} />
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pageData.totalPages > 1 && (
          <div className="pagination">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page <= 0}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <span className="muted">
              Page {page + 1} of {pageData.totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pageData.last}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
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
