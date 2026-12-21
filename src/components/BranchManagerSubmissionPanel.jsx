import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, RefreshCw, UserRound } from 'lucide-react';
import Notice from './Notice';
import EmptyState from './EmptyState';
import { useAuth } from '../features/auth/AuthContext';
import { apiRequest } from '../lib/api';

const dateTime = value => value ? new Date(value).toLocaleString() : '—';
const readable = value => String(value || 'Branch activity').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

export default function BranchManagerSubmissionPanel() {
  const { session } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');

  async function load(quiet = false) {
    if (!session?.access_token) return;
    quiet ? setRefreshing(true) : setLoading(true);
    setError('');
    try {
      const result = await apiRequest('/branch-submissions', { token: session.access_token });
      setData(result || { branches: [], managers: [], submissions: [] });
    } catch (e) {
      if (e?.status === 403 || e?.code === 'OWNER_REQUIRED') setData({ hidden: true });
      else setError(e.message || 'Branch manager submissions could not be loaded.');
    } finally { setLoading(false); setRefreshing(false); }
  }

  useEffect(() => {
    if (!session?.access_token) return undefined;
    load();
    const refresh = () => load(true);
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [session?.access_token]);
  const rows = useMemo(() => (data?.submissions || []).filter(row => branchFilter === 'all' || row.stationId === branchFilter), [data, branchFilter]);
  if (data?.hidden) return null;

  return <section className="content-card branch-manager-submissions">
    <div className="card-heading"><ClipboardCheck /><div><h2>Branch Manager submissions & accountability</h2><p>Company-wide, read-only activity submitted by each active Branch Manager. Every entry identifies its branch and submitting manager.</p></div></div>
    {error && <Notice type="warning">{error}</Notice>}
    <div className="recovery-toolbar">
      <label>Branch <select value={branchFilter} onChange={e => setBranchFilter(e.target.value)}><option value="all">All company branches</option>{(data?.branches || []).map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <button className="btn btn-outline" type="button" onClick={() => load(true)} disabled={refreshing || loading}><RefreshCw size={15}/>{refreshing ? 'Refreshing…' : 'Refresh submissions'}</button>
    </div>
    {loading ? <p className="loading-line">Loading manager submissions…</p> : <>
      <div className="stat-grid">
        <article className="stat-card"><div className="stat-top">Branches in scope</div><strong>{data?.branches?.length || 0}</strong></article>
        <article className="stat-card"><div className="stat-top">Active branch managers</div><strong>{data?.managers?.length || 0}</strong></article>
        <article className="stat-card"><div className="stat-top">Manager activity records</div><strong>{rows.length}</strong></article>
      </div>
      {data?.truncated && <Notice type="warning">The activity feed reached its retrieval limit. Narrow the branch filter or refresh later to review the latest records.</Notice>}
      {!rows.length ? <EmptyState title="No audited manager submissions found" description="No manager-attributed audit events were returned for this selection. This does not prove that the branch has no operational activity; some older records may not yet have a corresponding manager-submission event."/> :
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Submitted</th><th>Branch</th><th>Branch Manager</th><th>Submission / activity</th><th>Category</th><th>Record</th></tr></thead><tbody>
          {rows.map(row => <tr key={row.id}><td>{dateTime(row.submittedAt)}</td><td><strong>{row.branchName}</strong></td><td><span className="manager-identity"><UserRound size={14}/>{row.managerName}<small>{row.managerRole.replaceAll('_', ' ')}</small></span></td><td>{readable(row.action)}</td><td>{readable(row.submissionCategory)}</td><td><span title={row.entityId || ''}>{readable(row.entityType)} · {row.entityId ? row.entityId.slice(0, 8) : '—'}</span></td></tr>)}
        </tbody></table></div>}
      {(data?.managers || []).length > 0 && <div className="manager-roster"><h3>Branch manager register</h3>{data.managers.map(manager => <div key={`${manager.stationId}:${manager.userId}`} className="manager-roster-row"><span><strong>{manager.fullName}</strong><small>{manager.role.replaceAll('_', ' ')}</small></span><span>{manager.stationName}</span></div>)}</div>}
    </>}
  </section>;
}
