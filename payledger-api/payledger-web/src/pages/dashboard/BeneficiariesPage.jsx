import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Edit2, Plus, Trash2 } from 'lucide-react';
import { extractApiError } from '../../api/axiosClient';
import { beneficiaryApi } from '../../api/payledgerApi';
import { sanitizeBdPhoneInput } from '../../utils/format';

export default function BeneficiariesPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [walletNumber, setWalletNumber] = useState('');
  const [nickname, setNickname] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingNickname, setEditingNickname] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadBeneficiaries = async () => {
    setLoading(true);
    try {
      const res = await beneficiaryApi.list();
      setList(res.data || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Failed to load beneficiaries'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBeneficiaries();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      await beneficiaryApi.add({
        walletNumber: walletNumber.trim(),
        nickname: nickname.trim(),
      });
      setWalletNumber('');
      setNickname('');
      setFeedback({ type: 'success', text: 'Beneficiary added.' });
      await loadBeneficiaries();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Could not add beneficiary'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (id) => {
    setFeedback({ type: '', text: '' });
    try {
      await beneficiaryApi.update(id, editingNickname.trim());
      setEditingId(null);
      setEditingNickname('');
      setFeedback({ type: 'success', text: 'Beneficiary updated.' });
      await loadBeneficiaries();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Could not update beneficiary'),
      });
    }
  };

  const handleDelete = async (id) => {
    setFeedback({ type: '', text: '' });
    try {
      await beneficiaryApi.remove(id);
      setList((prev) => prev.filter((item) => item.id !== id));
      setFeedback({ type: 'success', text: 'Beneficiary removed.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Could not delete beneficiary'),
      });
    }
  };

  return (
    <div className="stack-gap">
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Saved Beneficiaries</h1>
        <p className="muted" style={{ margin: '0.25rem 0 0' }}>
          Save frequent recipients by 11-digit BD phone number.
        </p>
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

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: '0.9rem' }}>
          Add Beneficiary
        </h3>
        <form className="form-row" onSubmit={handleAdd}>
          <div className="field">
            <label htmlFor="benWallet">BD Phone Number (11 Digits)</label>
            <input
              id="benWallet"
              className="input mono"
              type="tel"
              inputMode="numeric"
              value={walletNumber}
              onChange={(e) => setWalletNumber(sanitizeBdPhoneInput(e.target.value))}
              placeholder="017XXXXXXXX"
              pattern="^01[3-9][0-9]{8}$"
              maxLength={11}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="benNick">Nickname</label>
            <div className="row-actions">
              <input
                id="benNick"
                className="input"
                style={{ flex: 1 }}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Rahim"
                required
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                <Plus size={16} />
                {submitting ? 'Saving...' : 'Add'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: '0.9rem' }}>
          Beneficiary Directory ({list.length})
        </h3>
        {loading ? (
          <p className="muted">Loading beneficiaries...</p>
        ) : list.length === 0 ? (
          <p className="muted">No saved beneficiaries yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nickname</th>
                  <th>Recipient Name</th>
                  <th>Wallet Number</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b) => (
                  <tr key={b.id}>
                    <td>
                      {editingId === b.id ? (
                        <input
                          className="input"
                          style={{ padding: '0.35rem 0.5rem', width: '160px' }}
                          value={editingNickname}
                          onChange={(e) => setEditingNickname(e.target.value)}
                        />
                      ) : (
                        <strong>{b.nickname}</strong>
                      )}
                    </td>
                    <td>{b.recipientName || '-'}</td>
                    <td className="mono">{b.walletNumber}</td>
                    <td>
                      <div className="row-actions">
                        {editingId === b.id ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSaveEdit(b.id)}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <Link
                              to={`/operations?tab=transfer&to=${encodeURIComponent(
                                b.walletNumber
                              )}`}
                              className="btn btn-primary btn-sm"
                            >
                              <ArrowLeftRight size={14} />
                              Send
                            </Link>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setEditingId(b.id);
                                setEditingNickname(b.nickname);
                              }}
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(b.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
