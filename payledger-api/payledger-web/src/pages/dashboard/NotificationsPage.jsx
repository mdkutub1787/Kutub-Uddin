import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, ReceiptText } from 'lucide-react';
import { extractApiError } from '../../api/axiosClient';
import { notificationApi } from '../../api/payledgerApi';
import ReceiptModal from '../../components/ReceiptModal';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../utils/format';

export default function NotificationsPage() {
  const { refreshUnreadCount } = useAuth();
  const [page, setPage] = useState(0);
  const [pageData, setPageData] = useState({
    content: [],
    totalPages: 0,
    last: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receiptRef, setReceiptRef] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationApi.list(page, 15);
      setPageData(res.data || { content: [], totalPages: 0, last: true });
      await refreshUnreadCount();
    } catch (err) {
      setError(extractApiError(err, 'Failed to load notifications'));
    } finally {
      setLoading(false);
    }
  }, [page, refreshUnreadCount]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationApi.markRead(id);
      setPageData((prev) => ({
        ...prev,
        content: prev.content.map((n) =>
          n.id === id ? { ...n, read: true } : n
        ),
      }));
      await refreshUnreadCount();
    } catch (err) {
      setError(extractApiError(err, 'Could not mark notification read'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      setPageData((prev) => ({
        ...prev,
        content: prev.content.map((n) => ({ ...n, read: true })),
      }));
      await refreshUnreadCount();
    } catch (err) {
      setError(extractApiError(err, 'Could not mark all notifications read'));
    }
  };

  return (
    <div className="stack-gap">
      <div className="row-between">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Notifications</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0' }}>
            Real-time alerts for transfers, deposits, withdrawals, and security
            events.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleMarkAllRead}
        >
          <CheckCheck size={15} />
          Mark All Read
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="muted">Loading notifications...</p>
        ) : (pageData.content || []).length === 0 ? (
          <p className="muted">No notifications yet.</p>
        ) : (
          <div className="stack-gap" style={{ gap: '0.75rem' }}>
            {pageData.content.map((n) => (
              <div
                key={n.id}
                className="card"
                style={{
                  boxShadow: 'none',
                  background: n.read ? 'var(--surface)' : '#f0fdfa',
                  borderColor: n.read ? 'var(--border)' : '#99f6e4',
                }}
              >
                <div className="row-between">
                  <div className="row-actions">
                    <Bell size={16} color="var(--primary)" />
                    <strong>{n.title}</strong>
                    {!n.read && <span className="badge badge-success">New</span>}
                  </div>
                  <span className="muted">{formatDateTime(n.createdAt)}</span>
                </div>

                <p style={{ margin: '0.45rem 0 0.65rem', fontSize: '0.92rem' }}>
                  {n.message}
                </p>

                <div className="row-actions">
                  {n.referenceId && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setReceiptRef(n.referenceId)}
                    >
                      <ReceiptText size={14} />
                      View Receipt ({n.referenceId})
                    </button>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleMarkRead(n.id)}
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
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
