import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, CalendarCheck, ClipboardCheck, RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatMoney } from '../lib/currency';
import { apiRequest } from '../lib/api';
import AttendantSalesSubmissionReview from './AttendantSalesSubmissionReview';
import Notice from './Notice';

const countPending = rows => (rows || []).filter(row => row.status === 'pending').length;

export default function ManagerTaskCentre({ token, station, currentUserId, meterApprovals = { litre: [], kg: [] }, onRefresh }) {
  const [outstanding, setOutstanding] = useState({ attendance: [], nozzleSessions: [], salesSubmissions: [], cashHandovers: [] });
  const [openingRows, setOpeningRows] = useState([]);
  const [salesRows, setSalesRows] = useState([]);
  const [expenseRows, setExpenseRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [expenseLoadError, setExpenseLoadError] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!token || !station?.id) return;
    quiet ? setRefreshing(true) : setLoading(true);
    setError('');
    try {
      const stationId = encodeURIComponent(station.id);
      const [issues, openings, sales, payroll] = await Promise.all([
        apiRequest(`/attendance/outstanding?stationId=${stationId}`, { token }),
        apiRequest(`/operations/shift-openings?stationId=${stationId}`, { token }),
        apiRequest(`/operations/attendant-sales-submissions?stationId=${stationId}`, { token }),
        apiRequest('/payroll', { token }).catch(() => ({ data: { expenses: [] }, expenseLoadError: true })),
      ]);
      setOutstanding(issues || { attendance: [], nozzleSessions: [], salesSubmissions: [], cashHandovers: [] });
      setOpeningRows(Array.isArray(openings) ? openings : openings?.data || []);
      setSalesRows(Array.isArray(sales) ? sales : sales?.data || []);
      const payrollData = payroll?.data || payroll || {};
      setExpenseLoadError(Boolean(payroll?.expenseLoadError));
      setExpenseRows((payrollData.expenses || []).filter(row => row.station_id === station.id && row.requested_by === currentUserId));
    } catch (err) {
      setError(err.message || 'Your branch task list could not be loaded. Refresh before making a decision.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, station?.id, currentUserId]);

  useEffect(() => {
    load();
    if (!token || !station?.id) return undefined;
    const timer = window.setInterval(() => load(true), 60_000);
    const refresh = () => { if (document.visibilityState === 'visible') load(true); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, token, station?.id]);

  const pendingAttendance = useMemo(() => (outstanding.attendance || []).filter(row => row.approval_status === 'pending' && row.user_id !== currentUserId), [outstanding, currentUserId]);
  const pendingOpenings = useMemo(() => openingRows.filter(row => row.status === 'pending'), [openingRows]);
  const pendingMeterReadings = (meterApprovals?.litre || []).length + (meterApprovals?.kg || []).length;
  const pendingSales = useMemo(() => salesRows.filter(row => row.status === 'pending'), [salesRows]);
  const rejectedItems = useMemo(() => salesRows.filter(row => row.status === 'rejected').length + (outstanding.attendance || []).filter(row => row.approval_status === 'rejected' && row.user_id !== currentUserId).length, [salesRows, outstanding, currentUserId]);
  const pendingCash = (outstanding.cashHandovers || []).filter(row => ['pending_acknowledgement', 'disputed'].includes(row.status)).length;
  const pendingExpenses = expenseRows.filter(row => row.status === 'pending').length;
  const rejectedExpenses = expenseRows.filter(row => row.status === 'rejected').length;
  const pendingCheckout = (outstanding.nozzleSessions || []).filter(row => row.status === 'closing_pending').length;
  const totalTasks = pendingAttendance.length + pendingOpenings.length + pendingMeterReadings + pendingSales.length + pendingCash + pendingCheckout + pendingExpenses + rejectedExpenses;

  return <section className="manager-task-centre" aria-labelledby="manager-task-title">
    <div className="manager-task-heading">
      <div><span className="eyebrow">BRANCH MANAGER WORKSPACE</span><h2 id="manager-task-title">Your branch tasks</h2><p>Work through attendant submissions, check the records, then send the completed branch report to the Company Owner.</p></div>
      <button className="btn btn-outline" type="button" onClick={() => { load(true); onRefresh?.(); }} disabled={refreshing || loading}><RefreshCw size={15}/>{refreshing ? 'Refreshing…' : 'Refresh tasks'}</button>
    </div>
    {expenseLoadError && <Notice type="warning">Your expense submission status could not be refreshed. The expense count is unavailable; open Branch Expenses and refresh before relying on it.</Notice>}
    {error && <Notice type="error">{error} These counts may be incomplete. Do not approve or submit reports until the task list has refreshed successfully.</Notice>}
    <div className="manager-task-summary">
      <article><span>Tasks to review</span><strong>{loading ? '—' : totalTasks}</strong><small>Items requiring attention</small></article>
      <article><span>Attendance</span><strong>{loading ? '—' : pendingAttendance.length}</strong><small>Staff clock-outs awaiting review</small></article>
      <article><span>Meter approvals</span><strong>{loading ? '—' : pendingOpenings.length + pendingMeterReadings}</strong><small>Opening and sales meter checks</small></article>
      <article><span>Sales reports</span><strong>{loading ? '—' : pendingSales.length}</strong><small>Attendant payment reports</small></article>
    </div>
    <div className="manager-task-list">
      <Link to="/attendance" className="manager-task-link"><span className="manager-task-icon"><CalendarCheck size={19}/></span><span><b>Review attendant attendance</b><small>Approve completed attendance or reject it with a correction reason.</small></span><strong>{loading ? '—' : pendingAttendance.length}</strong><ArrowRight size={17}/></Link>
      <Link to="/controls" className="manager-task-link"><span className="manager-task-icon"><ClipboardCheck size={19}/></span><span><b>Review meter readings and shift controls</b><small>Check opening meters, sales meters, cashier shifts and reconciliation.</small></span><strong>{loading ? '—' : pendingOpenings.length + pendingMeterReadings + pendingCheckout}</strong><ArrowRight size={17}/></Link>
      <Link to="/payroll" className="manager-task-link"><span className="manager-task-icon"><Wallet size={19}/></span><span><b>Submit and track branch expenses</b><small>Enter branch costs and supporting references. Company Owner/Director must approve before they enter financial reports.{rejectedExpenses ? ` ${rejectedExpenses} rejected item(s) need correction.` : ''}</small></span><strong>{loading ? '—' : pendingExpenses + rejectedExpenses}</strong><ArrowRight size={17}/></Link>
      <Link to="/sales" className="manager-task-link"><span className="manager-task-icon"><Wallet size={19}/></span><span><b>Review sales and cash submissions</b><small>Compare expected sales with cash, POS and transfers. Cash receipt is tracked separately.</small></span><strong>{loading ? '—' : pendingSales.length + pendingCash}</strong><ArrowRight size={17}/></Link>
      <Link to="/controls#branch-daily-close" className="manager-task-link manager-task-link-primary"><span className="manager-task-icon"><ShieldCheck size={19}/></span><span><b>Prepare and submit branch daily close</b><small>Complete shift reconciliation, explain variances and submit the branch report for Owner/Director review.</small></span><ArrowRight size={17}/></Link>
    </div>
    {!loading && rejectedItems > 0 && <Notice type="warning"><AlertCircle size={15}/> {rejectedItems} rejected item(s) need correction and resubmission by the attendant before the branch close can be finalized.</Notice>}
    {!loading && rejectedExpenses > 0 && <Notice type="warning">{rejectedExpenses} branch expense submission(s) were rejected by company leadership. Open Branch Expenses, review the reason and submit a corrected record.</Notice>}
    {!loading && pendingCash > 0 && <Notice type="warning">{pendingCash} cash handover(s) are awaiting recipient confirmation or dispute resolution. Sales approval does not confirm physical cash receipt.</Notice>}
    <AttendantSalesSubmissionReview stationId={station?.id} token={token} onReviewed={() => { load(true); onRefresh?.(); }}/>
    {expenseRows.length > 0 && <section className="content-card manager-expense-history" aria-labelledby="manager-expense-history-title"><div className="card-heading"><Wallet/><div><h3 id="manager-expense-history-title">Your recent branch expenses</h3><p>Track the expenses you submitted and the decision from Company Owner/Director.</p></div><Link to="/payroll">Submit another expense</Link></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Expense</th><th>Amount</th><th>Status</th><th>Review note</th></tr></thead><tbody>{[...expenseRows].sort((a,b)=>new Date(b.created_at||b.incurred_on)-new Date(a.created_at||a.incurred_on)).slice(0,5).map(row=><tr key={row.id}><td>{row.incurred_on ? new Date(`${row.incurred_on}T00:00:00`).toLocaleDateString() : '—'}</td><td><b>{String(row.category||'other').replaceAll('_',' ')}</b><small>{row.description}</small></td><td>{formatMoney(row.amount)}</td><td><span className={`status-badge ${row.status==='approved'?'':row.status==='rejected'?'status-danger':'status-pending'}`}>{row.status||'unknown'}</span></td><td>{row.review_note||'Awaiting company review'}</td></tr>)}</tbody></table></div></section>}
    <div className="manager-secondary-links"><Link to="/inventory">Stock and deliveries</Link><Link to="/team">Branch team</Link><Link to="/daily-operations">Branch daily report</Link><Link to="/alerts">Operational alerts</Link></div>
    <p className="report-footnote">The manager reviews records submitted by attendants. Attendance, nozzle checkout, meter approvals, cash handovers and daily close remain separate records; approving one does not automatically approve another.</p>
  </section>;
}
