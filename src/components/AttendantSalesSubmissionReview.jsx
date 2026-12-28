import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatMoney } from '../lib/currency';
import Notice from './Notice';

const quantity = value => Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 3 });
const dateTime = value => value ? new Date(value).toLocaleString() : 'Date unavailable';
const varianceLabel = value => {
  const amount = Number(value || 0);
  if (amount < -0.009) return `Short by ${formatMoney(Math.abs(amount))}`;
  if (amount > 0.009) return `Over by ${formatMoney(amount)}`;
  return 'Balanced';
};

export default function AttendantSalesSubmissionReview({ stationId, token, onReviewed }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    if (!stationId || !token) return;
    setLoading(true); setError('');
    try {
      const result = await apiRequest(`/operations/attendant-sales-submissions?stationId=${encodeURIComponent(stationId)}`, { token });
      setRows(Array.isArray(result) ? result : result?.data || []);
    } catch (e) { setError(e.message || 'Unable to load attendant sales reports.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [stationId, token]);

  async function review(row, approve) {
    let note = '';
    if (!approve) {
      note = window.prompt('Explain why this sales report is being rejected. This reason will be visible to the attendant:', '');
      if (note === null) return;
      if (note.trim().length < 3) { setError('A rejection reason of at least three characters is required.'); return; }
    } else {
      if (Math.abs(Number(row.sales_variance || 0)) >= 0.01) {
        note = window.prompt(`This report has a ${Number(row.sales_variance) < 0 ? 'shortfall' : 'overage'} of ${formatMoney(Math.abs(Number(row.sales_variance)))}. Explain why you are approving this variance:`, '');
        if (note === null) return;
        if (note.trim().length < 3) { setError('A manager explanation of at least three characters is required for a variance.'); return; }
      }
      const confirmed = window.confirm(`Approve ${formatMoney(row.total_collected)} in collections for ${quantity(row.expected_quantity)} ${row.unit_of_measure === 'kg' ? 'kg' : 'litres'}? This posts the payment split to the official sales collection ledger.`);
      if (!confirmed) return;
    }
    setBusyId(row.id); setError(''); setNotice('');
    try {
      await apiRequest(`/operations/attendant-sales-submissions/${row.id}/review`, {
        token, method: 'POST', body: { stationId, approve, note },
      });
      setNotice(approve ? 'Sales report approved and posted to the official collections ledger.' : 'Sales report rejected and returned to the attendant with your reason.');
      await load();
      await onReviewed?.();
    } catch (e) { setError(e.message || 'Unable to review this sales report.'); }
    finally { setBusyId(''); }
  }

  const pending = rows.filter(row => row.status === 'pending');
  return <section className="content-card manager-sales-review">
    <div className="card-heading"><ShieldCheck/><div><h2>Attendant sales reports awaiting approval</h2><p>Check the expected sales, payment split and cash recipient before approving or returning a report.</p><small className="manager-sales-review-count">{pending.length} report(s) awaiting your decision</small></div><button type="button" className="btn btn-outline" onClick={load} disabled={loading}><RefreshCw size={14}/>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
    {error && <Notice type="error">{error}</Notice>}{notice && <Notice type="success">{notice}</Notice>}
    {loading ? <p className="loading-line">Loading sales submissions…</p> : !pending.length ? <p className="loading-line">No attendant sales reports are awaiting approval.</p> : <div className="manager-sales-review-list">{pending.map(row => {
      const variance = Number(row.sales_variance || 0);
      const handoverStatus = row.cash_handover_status === 'acknowledged' ? 'Cash receipt confirmed' : row.cash_handover_status === 'disputed' ? 'Cash handover disputed' : row.cash_handover_status === 'resolved' ? 'Cash dispute resolved' : 'Awaiting recipient confirmation';
      return <article className="manager-sales-review-card" key={row.id}>
        <div className="manager-sales-review-head"><div><h3>{row.attendant_name || `Staff ${row.attendant_id?.slice(0, 8)}`}</h3><small>Submitted {dateTime(row.submitted_at)}</small></div><span className="status-badge status-pending">Awaiting review</span></div>
        <div className="manager-sales-review-metrics">
          <div><span>Meter sales</span><strong>{quantity(row.expected_quantity)} {row.unit_of_measure === 'kg' ? 'kg' : 'L'}</strong></div>
          <div><span>Expected sales</span><strong>{formatMoney(row.expected_sales)}</strong></div>
          <div><span>Total collected</span><strong>{formatMoney(row.total_collected)}</strong></div>
          <div><span>Difference</span><strong className={Math.abs(variance) >= 0.01 ? 'manager-sales-variance' : ''}>{varianceLabel(variance)}</strong></div>
        </div>
        <details className="manager-sales-payment-details"><summary>View payment breakdown and cash recipient</summary><div className="manager-sales-payment-grid">
          <div><span>Cash</span><strong>{formatMoney(row.cash_amount)}</strong></div>
          <div><span>POS</span><strong>{formatMoney(row.pos_amount)}</strong></div>
          <div><span>Bank transfer</span><strong>{formatMoney(row.bank_transfer_amount)}</strong></div>
          <div><span>Other</span><strong>{formatMoney(row.other_amount)}</strong></div>
          <div><span>Cash recipient</span><strong>{row.cash_amount > 0 ? row.cash_recipient_name || `Staff ${row.cash_recipient_user_id?.slice(0, 8)}` : 'No physical cash'}</strong><small>{row.cash_amount > 0 && row.cash_handover_id ? handoverStatus : ''}</small></div>
        </div></details>
        <div className="manager-sales-review-actions"><button type="button" className="btn btn-outline" disabled={!!busyId} onClick={() => review(row, false)}><XCircle size={14}/>{busyId === row.id ? 'Saving…' : 'Reject with reason'}</button><button type="button" className="btn btn-primary" disabled={!!busyId} onClick={() => review(row, true)}><CheckCircle2 size={14}/>{busyId === row.id ? 'Saving…' : 'Approve report'}</button></div>
      </article>;
    })}</div>}
    <p className="report-footnote">Approving a report posts the recorded payment split. It does not erase a shortage or confirm physical cash receipt. The named recipient must separately acknowledge or dispute the handover.</p>
  </section>;
}
