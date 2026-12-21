import { formatMoney, getPreferredCurrency } from '../lib/currency';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarCheck,
  Download,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

import Notice from '../components/Notice';
import StatCard from '../components/StatCard';
import { useAuth } from '../features/auth/AuthContext';
import { apiRequest } from '../lib/api';

const money = (value) => formatMoney(value);

const dateString = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;

const formatTime = (value) => {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleTimeString();
};

const cell = (value) => {
  let text = String(value ?? '');

  // Prevent spreadsheet formula injection in exported CSV cells.
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replaceAll('"', '""')}"`;
};

function exportCsv(report) {
  if (!report) return;

  const rows = [
    ['HySmart Station Daily Closing Report'],
    ['Date', report.date ?? ''],
    [
      'Branch',
      'Shift ID',
      'Attendant / cashier',
      'Shift status',
      'Opening time',
      'Closing time',
      'Closing state',
      'Approved meter sales NGN',
      'Net collections NGN',
      'Sales difference NGN',
      'Cash variance NGN',
      'Approved litres',
      'Approved kilograms',
      'Pending meter reviews',
      'Reconciled at',
      'Handover note',
    ],
  ];

  for (const branch of report.branches ?? []) {
    for (const shift of branch.shifts ?? []) {
      const reconciliation = shift.reconciliation;

      rows.push([
        branch.branch ?? '',
        shift.shiftId ?? '',
        shift.attendantName || shift.attendantEmail || shift.cashierUserId || '',
        shift.status ?? '',
        shift.openedAt ?? '',
        shift.closedAt ?? '',
        shift.closingState ?? '',
        reconciliation?.expectedSales ?? shift.expectedSales ?? '',
        reconciliation?.collections ?? shift.collections ?? '',
        reconciliation?.salesVariance ?? shift.salesVariance ?? '',
        reconciliation?.cashVariance ?? shift.cashVariance ?? '',
        shift.gaugeLitres ?? '',
        shift.gaugeKg ?? '',
        shift.pendingMeterReadings ?? '',
        reconciliation?.reconciledAt ?? '',
        reconciliation?.handoverNote ?? '',
      ]);
    }
  }

  const csv = '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = `hysmart-daily-closing-${report.date || 'report'}.csv`;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  // Give the browser time to begin processing the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}


const htmlSafe = (value) => String(value ?? '').replace(/[&<>\"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
function printCompanyDailyClosing(report, companyName) {
  if (!report) return;
  const win = window.open('', '_blank');
  if (!win) { window.alert('Please allow pop-ups to print or save this report as PDF.'); return; }
  const pdfMoney = (value) => formatMoney(value, report.currency || getPreferredCurrency());
  const branches = (report.branches || []).map((branch) => {
    const shifts = (branch.shifts || []).map((shift) => {
      const rec = shift.reconciliation || {};
      return `<tr><td>${htmlSafe(branch.branch)}</td><td>${htmlSafe(branch.address || 'Not provided')}</td><td>${htmlSafe(shift.attendantName || shift.attendantEmail || shift.cashierUserId)}</td><td>${htmlSafe(shift.openedAt ? new Date(shift.openedAt).toLocaleString() : '—')}</td><td>${htmlSafe(shift.closedAt ? new Date(shift.closedAt).toLocaleString() : 'Open')}</td><td>${htmlSafe(shift.closingState || 'unknown')}</td><td>${shift.expectedSales == null ? '—' : htmlSafe(pdfMoney(shift.expectedSales))}</td><td>${shift.collections == null ? '—' : htmlSafe(pdfMoney(shift.collections))}</td><td>${shift.salesVariance == null ? '—' : htmlSafe(pdfMoney(shift.salesVariance))}</td><td>${shift.cashVariance == null ? '—' : htmlSafe(pdfMoney(shift.cashVariance))}</td><td>${htmlSafe(branch.dailyCloseSubmission?.status || 'Not submitted')}</td></tr>`;
    }).join('');
    return shifts || `<tr><td>${htmlSafe(branch.branch)}</td><td>${htmlSafe(branch.address || 'Not provided')}</td><td colspan="9">No cashier shifts opened on this date.</td></tr>`;
  }).join('');
  const totals = report.totals || {};
  win.document.open();
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Daily Closing - ${htmlSafe(companyName)}</title><style>@page{size:A4 landscape;margin:14mm}body{font:11px Arial,sans-serif;color:#172033}.letterhead{display:flex;justify-content:space-between;border-bottom:4px solid #174b36;padding-bottom:12px;margin-bottom:18px}.brand{font-size:22px;font-weight:800;color:#174b36}.company{font-size:17px;font-weight:700;margin-top:5px}h1{font-size:18px}h2{font-size:13px;color:#174b36;margin-top:18px}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #d5dce3;padding:6px;text-align:left;vertical-align:top}th{background:#edf3ef}.summary{display:flex;gap:18px;flex-wrap:wrap}.summary div{border:1px solid #d5dce3;padding:8px;min-width:120px}.foot{margin-top:20px;border-top:1px solid #d5dce3;padding-top:8px;font-size:9px;color:#667085}</style></head><body><header class="letterhead"><div><div class="brand">HYSMART STATION</div><div class="company">${htmlSafe(companyName || 'Company name not configured')}</div><div>Company-wide branch operations and shift accountability</div></div><div style="text-align:right"><b>ALL BRANCHES</b><div>Business date: ${htmlSafe(report.date)}</div><div>Generated: ${htmlSafe(new Date().toLocaleString())}</div></div></header><h1>Daily Closing & Branch Activity Report</h1><div class="summary"><div><b>Total shifts</b><br>${htmlSafe(totals.shifts || 0)}</div><div><b>Open shifts</b><br>${htmlSafe(totals.openShifts || 0)}</div><div><b>Awaiting reconciliation</b><br>${htmlSafe(totals.closedUnreconciled || 0)}</div><div><b>Reconciled shifts</b><br>${htmlSafe(totals.reconciledShifts || 0)}</div><div><b>Expected sales</b><br>${htmlSafe(pdfMoney(totals.expectedSales || 0))}</div><div><b>Collections</b><br>${htmlSafe(pdfMoney(totals.collections || 0))}</div><div><b>Sales variance</b><br>${htmlSafe(pdfMoney(totals.salesVariance || 0))}</div><div><b>Cash variance</b><br>${htmlSafe(pdfMoney(totals.cashVariance || 0))}</div></div><h2>Branch-by-branch shift status and manager submissions</h2><table><thead><tr><th>Branch</th><th>Branch address</th><th>Cashier</th><th>Opened</th><th>Closed</th><th>Shift state</th><th>Expected sales</th><th>Collections</th><th>Sales variance</th><th>Cash variance</th><th>Manager daily close</th></tr></thead><tbody>${branches || '<tr><td colspan="11">No branches configured.</td></tr>'}</tbody></table><div class="foot">Open shifts are not finalized. Closed shifts without reconciliations remain outstanding. Manager daily-close submissions require independent company-owner/director review. Variances are review signals, not automatic findings of misconduct. This report is generated from HySmart Station records and is not an independently audited financial statement.</div><script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`);
  win.document.close();
}

export default function CompanyDailyClosing() {
  const { session } = useAuth();
  const accessToken = session?.access_token;

  const [date, setDate] = useState(() => dateString(new Date()));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reviewBusy, setReviewBusy] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [companyName, setCompanyName] = useState('');

  // Ignore results from older requests when a newer request has started.
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    if (!accessToken) {
      latestRequest.current += 1;
      setReport(null);
      setLoading(false);
      setError('');
      return;
    }

    const requestId = ++latestRequest.current;

    setLoading(true);
    setError('');

    try {
      const [result, billing] = await Promise.all([
        apiRequest(`/companies/daily-closing-report?date=${encodeURIComponent(date)}`, { token: accessToken }),
        apiRequest('/billing/status', { token: accessToken }).catch(() => null),
      ]);

      if (requestId === latestRequest.current) {
        setReport(result);
        setCompanyName(billing?.companyName || billing?.company?.name || '');
      }
    } catch (err) {
      if (requestId === latestRequest.current) {
        setReport(null);
        setError(err?.message || 'Unable to load the daily closing report.');
      }
    } finally {
      if (requestId === latestRequest.current) {
        setLoading(false);
      }
    }
  }, [accessToken, date]);

  useEffect(() => {
    void load();

    return () => {
      // Prevent a response from updating this screen after cleanup.
      latestRequest.current += 1;
    };
  }, [load]);

  const review = async (id, approve) => {
    if (!accessToken || !id || reviewBusy) return;
    let note = 'Reviewed by company owner/director';
    if (!approve) {
      note = window.prompt('Enter the reason for rejecting this branch daily close. The manager will need this to correct and resubmit:', 'Please investigate the reported sales or cash variance and resubmit.');
      if (note === null) return;
      if (note.trim().length < 3) {
        setError('A rejection reason of at least 3 characters is required.');
        return;
      }
    }

    setReviewBusy(id);
    setError('');
    setReviewNotice('');

    try {
      await apiRequest(`/companies/daily-closing-review/${id}`, {
        token: accessToken,
        method: 'POST',
        body: {
          approve,
          note: note.trim(),
        },
      });

      setReviewNotice(
        approve
          ? 'Branch daily close approved.'
          : 'Branch daily close rejected; manager must review and resubmit.'
      );

      await load();
    } catch (err) {
      setError(err?.message || 'Could not review submission.');
    } finally {
      setReviewBusy('');
    }
  };

  const totals = report?.totals ?? {};
  const branches = Array.isArray(report?.branches) ? report.branches : [];

  return (
    <section className="content-card company-daily-closing">
      <div className="card-heading">
        <CalendarCheck />

        <div>
          <h2>Daily closing report</h2>
          <p>
            Company-wide branch sales, attendant performance, collections,
            reconciliation differences and manager-submitted daily closes.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => void load()}
          disabled={loading || !accessToken}
        >
          <RefreshCw
            size={15}
            className={loading ? 'spin' : undefined}
          />
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <div className="report-filter-row">
        <label>
          Report date
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void load()}
          disabled={loading || !accessToken}
        >
          <ShieldCheck size={16} />
          Review closing
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => exportCsv(report)}
          disabled={!report}
        >
          <Download size={15} />
          Export CSV
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => printCompanyDailyClosing(report, companyName)}
          disabled={!report}
        >
          <Download size={15} />
          Print / Save PDF
        </button>
      </div>

      {error && <Notice type="error">{error}</Notice>}

      {reviewNotice && <Notice type="success">{reviewNotice}</Notice>}

      <div className="stat-grid company-stat-grid">
        <StatCard
          label="Open shifts"
          value={report ? (totals.openShifts ?? 0) : '—'}
          detail="Not yet closed"
          icon={CalendarCheck}
        />

        <StatCard
          label="Awaiting reconciliation"
          value={report ? (totals.closedUnreconciled ?? 0) : '—'}
          detail="Closed, no saved reconciliation"
          icon={CalendarCheck}
        />

        <StatCard
          label="Reconciled shifts"
          value={report ? (totals.reconciledShifts ?? 0) : '—'}
          detail="Saved manager review"
          icon={ShieldCheck}
        />

        <StatCard
          label="Approved meter volume"
          value={report ? `${Number(totals.gaugeLitres || 0).toLocaleString()} L · ${Number(totals.gaugeKg || 0).toLocaleString()} kg` : '—'}
          detail="Approved nozzle-meter volume; not a physical tank dip"
          icon={CalendarCheck}
        />

        <StatCard
          label="Net collections recorded"
          value={report ? money(totals.collections) : '—'}
          detail={`Approved meter sales ${money(totals.expectedSales)}`}
          icon={ShieldCheck}
        />
      </div>

      {report && branches.length > 0 && (
        <>
          <div className="card-heading company-branch-accountability-heading">
            <div><h3>Branch sales & reconciliation at a glance</h3><p>Meter-derived approved sales are compared with net recorded collections. Unreconciled shifts are clearly marked provisional.</p></div>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Branch</th><th>Approved meter sales</th><th>Approved meter volume</th><th>Net collections</th><th>Difference</th><th>Balance status</th><th>Manager submission</th></tr></thead>
              <tbody>{branches.map((branch) => {
                const variance = Number(branch.salesVariance || 0);
                const hasPending = Number(branch.shiftsAwaitingReconciliation || 0) > 0 || (branch.shifts || []).some((shift) => shift.status === 'open');
                const status = Number(branch.shortShifts || 0) > 0 ? 'Short' : Number(branch.overShifts || 0) > 0 ? 'Over' : hasPending ? 'Provisional' : Number(branch.balancedShifts || 0) > 0 ? 'Balanced' : 'No sales';
                return <tr key={branch.stationId}>
                  <td><b>{branch.branch}</b><small className="table-subline">{branch.status || ''} · {branch.shifts?.length || 0} shifts</small></td>
                  <td>{money(branch.expectedSales)}</td>
                  <td>{Number(branch.gaugeLitres || 0).toLocaleString()} L · {Number(branch.gaugeKg || 0).toLocaleString()} kg</td>
                  <td>{money(branch.collections)}</td>
                  <td>{money(variance)}</td>
                  <td><span className={`status-badge ${status === 'Balanced' ? '' : status === 'Short' || status === 'Over' ? 'status-pending' : ''}`}>{status}</span><small className="table-subline">{branch.balancedShifts || 0} balanced · {branch.shortShifts || 0} short · {branch.overShifts || 0} over</small></td>
                  <td>
                    <span className={`status-badge ${branch.dailyCloseSubmission?.status === 'approved' ? '' : branch.dailyCloseSubmission?.status === 'submitted' ? 'status-pending' : ''}`}>{branch.dailyCloseSubmission?.status || 'Not submitted'}</span>
                    {branch.dailyCloseSubmission && <small className="table-subline">Revision {branch.dailyCloseSubmission.revision ?? 1}</small>}
                    {branch.dailyCloseSubmission?.submittedByName && <small className="table-subline">Submitted by {branch.dailyCloseSubmission.submittedByName} · Branch Manager</small>}
                    {branch.dailyCloseSubmission?.submitted_at && <small className="table-subline">Submitted: {new Date(branch.dailyCloseSubmission.submitted_at).toLocaleString()}</small>}
                    {branch.dailyCloseSubmission?.summary && <small className="table-subline">Manager report: {branch.dailyCloseSubmission.summary.shiftCount ?? 0} shifts · sales {money(branch.dailyCloseSubmission.summary.expectedSales)} · collections {money(branch.dailyCloseSubmission.summary.collections)} · sales difference {money(branch.dailyCloseSubmission.summary.salesVariance)} · cash difference {money(branch.dailyCloseSubmission.summary.cashVariance)}</small>}
                    {branch.dailyCloseSubmission?.manager_note && <small className="table-subline">Handover: {branch.dailyCloseSubmission.manager_note}</small>}
                    {branch.dailyCloseSubmission?.reviewedByName && <small className="table-subline">Reviewed by {branch.dailyCloseSubmission.reviewedByName} · Company leadership</small>}
                    {branch.dailyCloseSubmission?.reviewed_at && <small className="table-subline">Reviewed: {new Date(branch.dailyCloseSubmission.reviewed_at).toLocaleString()}</small>}
                    {branch.dailyCloseSubmission?.review_note && <small className="table-subline">Owner review: {branch.dailyCloseSubmission.review_note}</small>}
                    {(branch.dailyCloseRevisions || []).length > 0 && <details className="daily-close-revision-history">
                      <summary>Previous revisions ({branch.dailyCloseRevisions.length})</summary>
                      {branch.dailyCloseRevisions.map((revision) => <article key={revision.id} className="revision-history-item">
                        <strong>Revision {revision.revision} · {revision.status}</strong>
                        <small className="table-subline">Submitted by {revision.submittedByName || 'Branch Manager'} · {revision.submitted_at ? new Date(revision.submitted_at).toLocaleString() : 'Date unavailable'}</small>
                        {revision.reviewedByName && <small className="table-subline">Reviewed by {revision.reviewedByName}</small>}
                        {revision.reviewed_at && <small className="table-subline">Reviewed: {new Date(revision.reviewed_at).toLocaleString()}</small>}
                        {revision.review_note && <small className="table-subline">Review reason: {revision.review_note}</small>}
                        {revision.manager_note && <small className="table-subline">Manager handover: {revision.manager_note}</small>}
                        {revision.summary && <small className="table-subline">Sales {money(revision.summary.expectedSales)} · collections {money(revision.summary.collections)} · sales difference {money(revision.summary.salesVariance)} · cash difference {money(revision.summary.cashVariance)}</small>}
                      </article>)}
                    </details>}
                    {branch.dailyCloseSubmission?.status === 'submitted' && <div className="tabs-row"><button type="button" className="btn btn-primary" disabled={Boolean(reviewBusy)} onClick={() => void review(branch.dailyCloseSubmission.id, true)}>{reviewBusy === branch.dailyCloseSubmission.id ? 'Reviewing…' : 'Approve'}</button><button type="button" className="btn btn-outline" disabled={Boolean(reviewBusy)} onClick={() => void review(branch.dailyCloseSubmission.id, false)}>Reject</button></div>}
                  </td>
                </tr>;
              })}</tbody>
              <tfoot><tr><th>Company total</th><th>{money(totals.expectedSales)}</th><th>{Number(totals.gaugeLitres || 0).toLocaleString()} L · {Number(totals.gaugeKg || 0).toLocaleString()} kg</th><th>{money(totals.collections)}</th><th>{money(totals.salesVariance)}</th><th>{totals.balancedShifts || 0} balanced</th><th>{totals.pendingManagerReview || 0} awaiting owner review</th></tr></tfoot>
            </table>
          </div>
          <div className="card-heading company-attendant-accountability-heading"><div><h3>Attendant / cashier sales by branch</h3><p>Each attendant is identified by the cashier account assigned to the shift. Click into the branch shift ledger for full source transactions.</p></div></div>
          {branches.map((branch) => <details className="company-attendant-branch" key={`attendants:${branch.stationId}`}>
            <summary><b>{branch.branch}</b><span>{(branch.attendants || []).length} attendants · {money(branch.expectedSales)} approved sales</span></summary>
            <div className="table-scroll"><table className="data-table"><thead><tr><th>Attendant / cashier</th><th>Shifts</th><th>Meter sales</th><th>Collections</th><th>Difference</th><th>Cash variance</th><th>Meter review queue</th></tr></thead><tbody>
              {(branch.attendants || []).map((attendant) => <tr key={attendant.userId || attendant.name}><td><b>{attendant.name}</b><small className="table-subline">{attendant.email || 'Account email unavailable'}</small></td><td>{attendant.shiftCount}</td><td>{money(attendant.expectedSales)}<small className="table-subline">{Number(attendant.gaugeLitres || 0).toLocaleString()} L · {Number(attendant.gaugeKg || 0).toLocaleString()} kg</small></td><td>{money(attendant.collections)}</td><td>{money(attendant.salesVariance)}</td><td>{money(attendant.cashVariance)}</td><td>{attendant.pendingMeterReadings ? `${attendant.pendingMeterReadings} pending manager review` : 'No pending readings'}{attendant.rejectedMeterReadings ? ` · ${attendant.rejectedMeterReadings} rejected` : ''}</td></tr>)}
              {(branch.attendants || []).length === 0 && <tr><td colSpan={7}>No cashier shifts recorded for this branch on the selected date.</td></tr>}
            </tbody></table></div>
          </details>)}
          <p className="report-footnote">A zero difference is labelled balanced only when a saved shift reconciliation exists. Open and unreconciled shifts remain provisional. Pending or rejected meter readings are visible as workflow status but excluded from approved sales totals. Meter volume is not the same as a physical tank dip; tank gauge balances remain in branch stock checks. These controls support transparency; they do not by themselves establish fraud.</p>
        </>
      )}

      {!report && loading ? (
        <p className="loading-line">Loading shift closure data…</p>
      ) : !report ? (
        <p className="loading-line">
          {error ? 'The report could not be loaded.' : 'No report loaded.'}
        </p>
      ) : branches.length === 0 ? (
        <p className="loading-line">
          No branches are configured for this company.
        </p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Branch / attendant / shift</th>
                <th>Shift status</th>
                <th>Approved meter sales</th>
                <th>Net collections</th>
                <th>Sales difference</th>
                <th>Cash variance</th>
                <th>Handover</th>
              </tr>
            </thead>

            <tbody>
              {branches.map((branch) => {
                const shifts = Array.isArray(branch.shifts)
                  ? branch.shifts
                  : [];

                return (
                  <Fragment key={branch.stationId ?? branch.branch}>
                    {shifts.length === 0 ? (
                      <tr>
                        <td>
                          <b>{branch.branch ?? 'Unnamed branch'}</b>
                          <small className="table-subline">
                            {branch.status ?? ''}
                          </small>
                        </td>
                        <td colSpan={6}>
                          No shifts opened on this date.
                        </td>
                      </tr>
                    ) : (
                      shifts.map((shift) => {
                        const reconciliation = shift.reconciliation;
                        const closingState = shift.closingState ?? 'unknown';
                        return (
                          <tr key={shift.shiftId}>
                            <td>
                              <b>{branch.branch ?? 'Unnamed branch'}</b>
                              <small className="table-subline">{shift.attendantName || shift.attendantEmail || 'Attendant account unavailable'}</small>
                              <small className="table-subline">
                                {shift.shiftId
                                  ? `${shift.shiftId.slice(0, 8)} · `
                                  : ''}
                                {formatTime(shift.openedAt)}
                              </small>
                            </td>

                            <td>
                              <span
                                className={`status-badge ${
                                  closingState === 'reconciled'
                                    ? ''
                                    : 'status-pending'
                                }`}
                              >
                                {String(closingState).replaceAll('_', ' ')}
                              </span>

                              <small className="table-subline">
                                {shift.closedAt
                                  ? `Closed ${formatTime(shift.closedAt)}`
                                  : 'Still open'}
                              </small>
                            </td>

                            <td>{money(shift.expectedSales)}<small className="table-subline">{Number(shift.gaugeLitres || 0).toLocaleString()} L · {Number(shift.gaugeKg || 0).toLocaleString()} kg</small></td>
                            <td>{money(shift.collections)}</td>
                            <td>{shift.salesVariance == null ? '—' : money(shift.salesVariance)}<small className="table-subline">{String(shift.balanceStatus || 'unverified').replaceAll('_', ' ')}</small></td>
                            <td>{shift.cashVariance == null ? '—' : money(shift.cashVariance)}</td>

                            <td>
                              {reconciliation?.handoverNote || '—'}
                            </td>

                          </tr>
                        );
                      })
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {report?.note && (
        <p className="report-footnote">
          {report.note} Access is restricted to an active company owner or director.
        </p>
      )}
    </section>
  );
}
