import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock3, Mail, MapPin, MessageSquare, RefreshCw, Search, Users, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Link } from 'react-router-dom';
import Notice from './Notice';

const lagosDate = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const dateTime = value => value ? new Date(value).toLocaleString() : '—';
const statusLabel = value => String(value || 'unknown').replaceAll('_', ' ');

export default function BranchManagerOversight({ token }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [from, setFrom] = useState(lagosDate);
  const [to, setTo] = useState(lagosDate);
  const [search, setSearch] = useState('');
  const [expandedStation, setExpandedStation] = useState('');
  const [attendance, setAttendance] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState('');
  const [attendancePage, setAttendancePage] = useState(1);
  const [attendanceStaffUserId, setAttendanceStaffUserId] = useState('');
  const [reviewBusyId, setReviewBusyId] = useState('');
  const [attendanceNotice, setAttendanceNotice] = useState('');
  const [messageTarget, setMessageTarget] = useState(null);
  const [messageTitle, setMessageTitle] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [requiresAcknowledgement, setRequiresAcknowledgement] = useState(true);
  const [sending, setSending] = useState(false);
  const [messageError, setMessageError] = useState('');
  const [messageSuccess, setMessageSuccess] = useState('');

  const loadOverview = useCallback(async (quiet = false) => {
    if (!token) return;
    if (quiet) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const result = await apiRequest(`/companies/manager-oversight?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token });
      setOverview(result);
    } catch (err) {
      setError(err.message || 'Unable to load branch manager oversight.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, from, to]);

  useEffect(() => { loadOverview(); }, [loadOverview]);

  const filteredBranches = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return overview?.branches || [];
    return (overview?.branches || []).filter(branch =>
      [branch.branchName, branch.location, ...(branch.managers || []).flatMap(manager => [manager.fullName, manager.email, manager.phone])]
        .filter(Boolean).some(value => String(value).toLowerCase().includes(query))
    );
  }, [overview, search]);

  const loadAttendance = async (stationId, page = 1, staffUserId = '') => {
    setExpandedStation(stationId);
    setAttendanceLoading(true);
    setAttendanceError('');
    try {
      const staffFilter = staffUserId ? `&userId=${encodeURIComponent(staffUserId)}` : '';
      const result = await apiRequest(`/companies/manager-oversight/${encodeURIComponent(stationId)}/attendance?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&page=${page}&limit=25${staffFilter}`, { token });
      setAttendance(result);
      setAttendancePage(page);
      setAttendanceStaffUserId(staffUserId);
    } catch (err) {
      setAttendance(null);
      setAttendanceError(err.message || 'Unable to load branch attendance.');
    } finally { setAttendanceLoading(false); }
  };

  const reviewAttendance = async (record, approve, stationId) => {
    if (!record?.id || !stationId || reviewBusyId) return;

    let note = '';
    if (!approve) {
      note = window.prompt(
        'Enter the reason for rejecting this attendance record (at least 3 characters):',
        'Please verify the recorded attendance time.'
      );
      if (note === null) return;
      if (note.trim().length < 3) {
        setAttendanceError('A rejection reason of at least 3 characters is required.');
        return;
      }
    }

    setReviewBusyId(record.id);
    setAttendanceError('');
    setAttendanceNotice('');

    try {
      const result = await apiRequest(`/attendance/${encodeURIComponent(record.id)}/review`, {
        token,
        method: 'POST',
        body: { stationId, approve, note: note.trim() },
      });

      setAttendanceNotice(
        result.message || (approve
          ? 'Branch Manager attendance approved.'
          : 'Branch Manager attendance rejected and returned for correction.')
      );

      await Promise.all([
        loadAttendance(stationId, attendancePage, attendanceStaffUserId),
        loadOverview(true),
      ]);
    } catch (err) {
      setAttendanceError(err.message || 'Unable to review this attendance record.');
    } finally {
      setReviewBusyId('');
    }
  };

  useEffect(() => {
    if (expandedStation) loadAttendance(expandedStation, 1, attendanceStaffUserId);
    // Keep an open attendance drill-down aligned with the selected date range.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to]);

  const openMessage = (branch, manager) => {
    setMessageTarget({ branch, manager });
    setMessageTitle('');
    setMessageBody('');
    setRequiresAcknowledgement(true);
    setMessageError('');
    setMessageSuccess('');
  };

  const sendMessage = async event => {
    event.preventDefault();
    if (!messageTarget || !messageBody.trim() || !messageTitle.trim()) return;
    setSending(true);
    setMessageError('');
    setMessageSuccess('');
    try {
      const result = await apiRequest('/messages', {
        token,
        method: 'POST',
        body: {
          stationId: messageTarget.branch.stationId,
          recipientUserIds: [messageTarget.manager.userId],
          title: messageTitle.trim(),
          message: messageBody.trim(),
          requiresAcknowledgement,
        },
      });
      setMessageSuccess(result.message || 'Your in-app message has been delivered.');
      setMessageBody('');
    } catch (err) {
      setMessageError(err.message || 'The message could not be sent.');
    } finally { setSending(false); }
  };

  return <section className="content-card branch-manager-oversight" aria-labelledby="branch-manager-oversight-title">
    <div className="card-heading">
      <span className="record-icon"><Users size={19}/></span>
      <div><h2 id="branch-manager-oversight-title">Branch Manager Oversight</h2><p>Company-wide manager directory, branch attendance and direct management communication.</p></div>
      <button type="button" className="btn btn-outline" onClick={() => loadOverview(true)} disabled={refreshing || loading} aria-label="Refresh manager oversight"><RefreshCw size={15} className={refreshing ? 'spin' : ''}/><span>Refresh</span></button>
    </div>

    <div className="manager-oversight-toolbar">
      <label>From<input type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)}/></label>
      <label>To<input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)}/></label>
      <label className="manager-oversight-search"><span>Find branch or manager</span><div><Search size={15}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search names, branch or location"/></div></label>
    </div>
    <p className="manager-oversight-timezone"><CalendarDays size={13}/> Attendance date filters use Africa/Lagos time.</p>

    {error && <Notice type="warning">{error} Check your connection and refresh. Access is restricted to active Company Owners and Directors.</Notice>}
    {loading && !overview ? <p className="loading-line">Loading company branches and manager assignments…</p> : null}
    {overview && <>
      <div className="manager-oversight-summary">
        <div><strong>{overview.totals?.branches ?? 0}</strong><small>Branches</small></div>
        <div><strong>{overview.totals?.managers ?? 0}</strong><small>Active managers</small></div>
        <div><strong>{overview.totals?.unassignedBranches ?? 0}</strong><small>Branches without a manager</small></div>
        <div><strong>{overview.totals?.pendingReview ?? 0}</strong><small>Manager attendance awaiting owner review</small></div>
      </div>
      {filteredBranches.length === 0 ? <p className="loading-line">{overview.branches?.length ? 'No branches or managers match your search.' : 'No branches have been created for this company yet.'}</p> : <div className="manager-oversight-branches">
        {filteredBranches.map(branch => <article className="manager-oversight-branch" key={branch.stationId}>
          <div className="manager-oversight-branch-head">
            <div><h3>{branch.branchName}</h3><p><MapPin size={13}/>{branch.location || 'Branch location not provided'}</p></div>
            <span className={`status-badge ${branch.status === 'active' ? 'status-success' : 'status-pending'}`}>{statusLabel(branch.status)}</span>
          </div>
          <div className="manager-oversight-metrics">
            <div><strong>{branch.attendance?.records ?? 0}</strong><small>Attendance records</small></div>
            <div><strong>{branch.attendance?.openShifts ?? 0}</strong><small>Open attendance</small></div>
            <div><strong>{branch.attendance?.pendingReview ?? 0}</strong><small>Manager attendance awaiting owner review</small></div>
            <div><strong>{branch.attendance?.attendantPendingReview ?? 0}</strong><small>Attendant attendance awaiting branch manager</small></div>
            <div><strong>{branch.attendance?.managerRecords ?? 0}</strong><small>Manager attendance records</small></div>
          </div>
          <div className="manager-oversight-team-heading"><b>Assigned branch manager{branch.managers?.length === 1 ? '' : 's'}</b><span>{branch.managerCount || 0} active</span></div>
          {branch.managers?.length ? <div className="manager-oversight-managers">{branch.managers.map(manager => <div className="manager-oversight-manager" key={manager.userId}>
            <div className="manager-oversight-avatar"><Users size={17}/></div>
            <div className="manager-oversight-manager-info"><b>{manager.fullName || 'Full name not provided'}</b><small>Branch Manager · {manager.email || 'Email not available'}</small>{manager.phone && <small>{manager.phone}</small>}</div>
            <div className="manager-oversight-manager-actions"><button type="button" className="btn btn-outline btn-sm" onClick={() => loadAttendance(branch.stationId, 1, manager.userId)}><Clock3 size={14}/> Attendance</button><button type="button" className="btn btn-primary btn-sm" onClick={() => openMessage(branch, manager)}><MessageSquare size={14}/> Message</button></div>
          </div>)}</div> : <Notice type="warning">No active Branch Manager is assigned to this branch. Review the branch team assignment.</Notice>}
          <div className="manager-oversight-branch-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => expandedStation === branch.stationId ? (setExpandedStation(''), setAttendance(null), setAttendanceError('')) : loadAttendance(branch.stationId, 1)}><Activity size={14}/>{expandedStation === branch.stationId ? 'Close attendance' : 'View branch attendance'}<ChevronDown size={14}/></button>
            <span>{branch.attendantCount ?? 0} active attendant assignments</span>
          </div>
          {expandedStation === branch.stationId && <div className="manager-oversight-attendance">
            <div className="manager-oversight-attendance-head"><div><h4>{attendanceStaffUserId ? `Manager attendance · ${branch.managers?.find(item => item.userId === attendanceStaffUserId)?.fullName || 'Selected manager'}` : `Attendance history · ${branch.branchName}`}</h4><p>{attendanceStaffUserId ? 'Attendance records for this assigned Branch Manager.' : 'All staff attendance records for this branch, including the manager’s own attendance.'}</p></div><button type="button" className="btn btn-outline btn-sm" onClick={() => loadAttendance(branch.stationId, attendancePage, attendanceStaffUserId)} disabled={attendanceLoading}><RefreshCw size={14} className={attendanceLoading ? 'spin' : ''}/>Refresh</button></div>
            {attendanceError && <Notice type="warning">{attendanceError}</Notice>}
            {attendanceNotice && <Notice type="success">{attendanceNotice}</Notice>}
            {attendanceLoading && <p className="loading-line">Loading attendance records…</p>}
            {attendance && attendance.branch?.id === branch.stationId && <>
              <div className="table-scroll"><table className="data-table manager-oversight-attendance-table"><thead><tr><th>Staff member</th><th>Role</th><th>Clock-in</th><th>Clock-out</th><th>Duration</th><th>Attendance</th><th>Review</th><th>Reviewed by</th><th>Owner action</th></tr></thead><tbody>
                {attendance.records?.length ? attendance.records.map(record => {
                  const duration = record.clock_out_at ? Math.max(0, new Date(record.clock_out_at) - new Date(record.clock_in_at)) : null;
                  const durationLabel = duration === null ? 'In progress' : `${Math.floor(duration / 3600000)}h ${Math.floor((duration % 3600000) / 60000)}m`;
                  const canReviewManagerAttendance =
                    record.staffRole === 'STATION_MANAGER' &&
                    record.membershipStatus === 'active' &&
                    record.approval_status === 'pending' &&
                    Boolean(record.clock_out_at);

                  return <tr key={record.id}><td><b>{record.staffName || 'Name not available'}</b><small className="table-subline">{record.membershipStatus === 'active' ? 'Current assignment' : 'Former or unassigned staff'}</small></td><td>{record.staffRole === 'STATION_MANAGER' ? 'Branch Manager' : record.staffRole === 'ATTENDANT' ? 'Attendant' : 'Historical assignment'}</td><td>{dateTime(record.clock_in_at)}</td><td>{dateTime(record.clock_out_at)}</td><td>{durationLabel}</td><td>{statusLabel(record.status)}</td><td>{statusLabel(record.approval_status)}</td><td>{record.reviewerName || '—'}{record.reviewed_at && <small className="table-subline">{dateTime(record.reviewed_at)}</small>}</td><td>{canReviewManagerAttendance ? <div className="tabs-row"><button type="button" className="btn btn-primary btn-sm" disabled={Boolean(reviewBusyId)} onClick={() => reviewAttendance(record, true, branch.stationId)}><CheckCircle2 size={14}/>{reviewBusyId === record.id ? 'Saving…' : 'Approve'}</button><button type="button" className="btn btn-outline btn-sm" disabled={Boolean(reviewBusyId)} onClick={() => reviewAttendance(record, false, branch.stationId)}><AlertCircle size={14}/>Reject</button></div> : '—'}</td></tr>;
                }) : <tr><td colSpan="9">No attendance records were found for this branch and date range.</td></tr>}
              </tbody></table></div>
              <div className="manager-oversight-pagination"><span>Showing page {attendance.pagination.page} of {Math.max(1, attendance.pagination.pageCount)} · {attendance.pagination.total} records</span><div><button type="button" className="btn btn-outline btn-sm" disabled={attendancePage <= 1 || attendanceLoading} onClick={() => loadAttendance(branch.stationId, attendancePage - 1, attendanceStaffUserId)}><ChevronLeft size={14}/>Previous</button><button type="button" className="btn btn-outline btn-sm" disabled={attendancePage >= attendance.pagination.pageCount || attendanceLoading} onClick={() => loadAttendance(branch.stationId, attendancePage + 1, attendanceStaffUserId)}>Next<ChevronRight size={14}/></button></div></div>
            </>}
          </div>}
        </article>)}
      </div>}
      <p className="report-footnote">Attendance totals are based on recorded clock-in events in the selected date range, not inferred absence. Manager attendance is identified from branch manager membership history. Review pending or rejected entries using the existing attendance workflow.</p>
      <div className="manager-oversight-message-link"><Link to="/messages">View sent messages, read receipts and manager acknowledgements →</Link></div>
    </>}

    {messageTarget && <div className="intelligence-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !sending) setMessageTarget(null); }}>
      <section className="intelligence-modal manager-message-modal" role="dialog" aria-modal="true" aria-labelledby="manager-message-title">
        <div className="intelligence-modal-head"><MessageSquare size={21}/><button className="icon-btn" type="button" onClick={() => !sending && setMessageTarget(null)} aria-label="Close message"><X size={18}/></button></div>
        <h2 id="manager-message-title">Message {messageTarget.manager.fullName || 'Branch Manager'}</h2>
        <p>{messageTarget.branch.branchName} · Private in-app message</p>
        {messageError && <Notice type="error">{messageError}</Notice>}
        {messageSuccess && <Notice type="success">{messageSuccess} {requiresAcknowledgement ? 'Acknowledgement is requested; follow its status in Staff Messages.' : 'You can track delivery in Staff Messages.'}</Notice>}
        <form className="manager-message-form" onSubmit={sendMessage}>
          <label>Subject<input required minLength={3} maxLength={120} value={messageTitle} onChange={event => setMessageTitle(event.target.value)} placeholder="e.g. Attendance clarification"/></label>
          <label>Message<textarea required minLength={1} maxLength={3000} rows={5} value={messageBody} onChange={event => setMessageBody(event.target.value)} placeholder="Write your instruction or query to this manager…"/></label>
          <label className="manager-message-ack"><input type="checkbox" checked={requiresAcknowledgement} onChange={event => setRequiresAcknowledgement(event.target.checked)}/> Request acknowledgement from this manager</label>
          <div className="form-actions"><button type="button" className="btn btn-outline" onClick={() => setMessageTarget(null)} disabled={sending}>Close</button><button type="submit" className="btn btn-primary" disabled={sending || !messageTitle.trim() || !messageBody.trim()}><Mail size={15}/>{sending ? 'Sending…' : 'Send message'}</button></div>
        </form>
        <small>Messages are delivered to the manager’s in-app notification centre. Optional email delivery depends on the recipient’s notification preference.</small>
      </section>
    </div>}
  </section>;
}
