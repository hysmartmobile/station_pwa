import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock3, RefreshCw, Wallet } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import Notice from '../components/Notice';
import EmptyState from '../components/EmptyState';
import StatCard from '../components/StatCard';
import { useAuth } from '../features/auth/AuthContext';
import { apiRequest } from '../lib/api';
import { formatMoney } from '../lib/currency';

const money = (value) => formatMoney(value);
const dateTime = (value) => value ? new Date(value).toLocaleString() : '—';

async function mapWithConcurrency(items, concurrency, worker) {
  const output = new Array(items.length);
  let nextIndex = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      output[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return output;
}

export default function RecoveryDashboardPage() {
  const { session } = useAuth();
  const [branches, setBranches] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const loadLock = useRef(false);

  const load = useCallback(async (quiet = false) => {
    if (!session?.access_token || loadLock.current) return;
    loadLock.current = true;
    if (quiet) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const stations = await apiRequest('/stations', { token: session.access_token });
      const visible = Array.isArray(stations) ? stations : [];
      // Keep branch fan-out bounded. Large enterprise groups should not turn
      // one dashboard refresh into an unbounded burst against the API/database.
      const results = await mapWithConcurrency(visible, 3, async (station) => {
        try {
          const controls = await apiRequest(`/controls?stationId=${encodeURIComponent(station.id)}`, { token: session.access_token });
          const shifts = Array.isArray(controls?.station_cash_shifts) ? controls.station_cash_shifts : [];
          return { station, shifts, error: '' };
        } catch (e) {
          return { station, shifts: [], error: e.message || 'Branch records could not be loaded.' };
        }
      });
      setBranches(visible);
      setRows(results);
      const failed = results.filter((item) => item.error).length;
      if (failed) setError(`${failed} branch${failed === 1 ? '' : 'es'} could not be refreshed. Other branch results are shown from the latest successful response.`);
      if (visible.length === 0 || results.some((item) => !item.error)) setLastUpdated(new Date().toISOString());
    } catch (e) {
      setError(e.message || 'Unable to load operational recovery information.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      loadLock.current = false;
    }
  }, [session?.access_token]);

  useEffect(() => {
    if (!session?.access_token) return undefined;
    let active = true;
    const refresh = () => {
      if (active && document.visibilityState === 'visible') load(true);
    };
    load(false);
    // Jitter refreshes so users signing in together do not poll in lockstep.
    const timer = window.setInterval(refresh, 45000 + Math.floor(Math.random() * 15000));
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [session?.access_token, load]);

  const shifts = useMemo(() => rows.flatMap(({ station, shifts: branchShifts }) => branchShifts.map((shift) => ({ ...shift, stationName: station.name, stationId: station.id }))), [rows]);
  const openShifts = shifts.filter((shift) => shift.status === 'open');
  const closedShifts = shifts.filter((shift) => shift.status === 'closed');
  const variances = closedShifts.filter((shift) => Number(shift.variance || 0) !== 0);
  const sorted = [...shifts].sort((a, b) => new Date(b.opened_at || 0) - new Date(a.opened_at || 0));

  if (loading) return <div className="page-container"><SectionHeader title="Operational recovery" description="Loading server-confirmed branch shift activity…" /></div>;

  return (
    <div className="page-container recovery-dashboard">
      <SectionHeader title="Operational recovery" description="A read-only view of server-confirmed cashier shift status and recorded cash variances across the branches you are authorised to access." />
      {error && <Notice type="warning">{error}</Notice>}
      {typeof navigator !== 'undefined' && !navigator.onLine && <Notice type="warning">You are offline. This page cannot confirm current server status. The figures below are the last successfully loaded records.</Notice>}
      <div className="recovery-toolbar">
        <span className="muted-text">{lastUpdated ? `Last server refresh: ${dateTime(lastUpdated)}` : 'No successful server refresh yet.'}</span>
        <button className="btn btn-outline" type="button" onClick={() => load(true)} disabled={refreshing || (typeof navigator !== 'undefined' && !navigator.onLine)}>
          <RefreshCw size={16} /> {refreshing ? 'Refreshing…' : 'Refresh status'}
        </button>
      </div>
      <div className="stat-grid">
        <StatCard label="Branches in scope" value={branches.length} detail="Branches visible to this account" icon={Activity} />
        <StatCard label="Currently open shifts" value={openShifts.length} detail="Server status: open" icon={Clock3} />
        <StatCard label="Recently closed shifts" value={closedShifts.length} detail="In the returned shift history" icon={CheckCircle2} />
        <StatCard label="Closed shifts with variance" value={variances.length} detail="Non-zero recorded cash variance" icon={AlertTriangle} />
      </div>
      <section className="content-card">
        <div className="card-heading"><Wallet /><div><h2>Open cashier shifts</h2><p>These shifts are currently marked open by the server. This dashboard does not open, close, or reconcile shifts.</p></div></div>
        {openShifts.length === 0 ? <EmptyState title="No open cashier shifts" description="No currently open shifts were returned for the branches you can access." /> : (
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Branch</th><th>Cashier account</th><th>Opened</th><th>Opening float</th><th>Server status</th></tr></thead><tbody>
            {openShifts.map((shift) => <tr key={shift.id}><td>{shift.stationName}</td><td>{shift.cashier_user_id}</td><td>{dateTime(shift.opened_at)}</td><td>{money(shift.opening_float)}</td><td><span className="status-pill status-warning">Open</span></td></tr>)}
          </tbody></table></div>
        )}
      </section>
      <section className="content-card">
        <div className="card-heading"><AlertTriangle /><div><h2>Recorded cash variances</h2><p>Variance is shown only for shifts the server confirms as closed. A non-zero amount is not automatically classified as misconduct.</p></div></div>
        {variances.length === 0 ? <EmptyState title="No recorded non-zero cash variances" description="No non-zero variance was found in the returned closed-shift records." /> : (
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Branch</th><th>Cashier account</th><th>Closed</th><th>Expected cash</th><th>Counted cash</th><th>Variance</th></tr></thead><tbody>
            {variances.sort((a,b) => new Date(b.closed_at || 0) - new Date(a.closed_at || 0)).map((shift) => <tr key={shift.id}><td>{shift.stationName}</td><td>{shift.cashier_user_id}</td><td>{dateTime(shift.closed_at)}</td><td>{money(shift.expected_cash)}</td><td>{money(shift.counted_cash)}</td><td className={Number(shift.variance) < 0 ? 'text-danger' : 'text-success'}>{money(shift.variance)}</td></tr>)}
          </tbody></table></div>
        )}
      </section>
      <section className="content-card">
        <div className="card-heading"><Activity /><div><h2>Recent shift outcomes</h2><p>Latest shift records returned by each branch endpoint, including open and closed states.</p></div></div>
        {sorted.length === 0 ? <EmptyState title="No shift records available" description="Cashier shift records will appear here after the first shift is recorded on an authorised branch." /> : (
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Branch</th><th>Cashier account</th><th>Opened</th><th>Closed</th><th>Status</th><th>Variance</th></tr></thead><tbody>
            {sorted.slice(0, 100).map((shift) => <tr key={shift.id}><td>{shift.stationName}</td><td>{shift.cashier_user_id}</td><td>{dateTime(shift.opened_at)}</td><td>{dateTime(shift.closed_at)}</td><td><span className={`status-pill ${shift.status === 'open' ? 'status-warning' : 'status-success'}`}>{shift.status}</span></td><td>{shift.status === 'closed' ? money(shift.variance) : 'Not yet calculated'}</td></tr>)}
          </tbody></table></div>
        )}
      </section>
      <p className="muted-text recovery-footnote">Data is limited to the branch records returned by your active account permissions and the existing Controls API record limit. Device-local unsent entries and requests whose outcome is still unknown are not represented as server-confirmed events here.</p>
    </div>
  );
}
