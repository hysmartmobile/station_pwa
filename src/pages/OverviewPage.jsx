import { formatMoney } from '../lib/currency';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Building2, ClipboardCheck, Fuel, Receipt, Users, ArrowUpRight, Clock3, ShieldCheck, RefreshCw, Wallet, AlertTriangle, Scale, BrainCircuit, X } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import StatCard from '../components/StatCard';
import Notice from '../components/Notice';
import { useAuth } from '../features/auth/AuthContext';
import { apiRequest } from '../lib/api';
import { Link, useNavigate } from 'react-router-dom';
import CompanyRiskPulse from './CompanyRiskPulse';
import CompanyDailyClosing from './CompanyDailyClosing';
import SubscriptionCountdownCard from '../components/SubscriptionCountdownCard';
import BranchManagerOversight from '../components/BranchManagerOversight';
import BranchManagerSubmissionPanel from '../components/BranchManagerSubmissionPanel';

const money = value => formatMoney(value);
const number = value => new Intl.NumberFormat('en-NG', { maximumFractionDigits: 2 }).format(Number(value || 0));
const localDateKey = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const COMPANY_LEADER_ROLES = new Set(['COMPANY_OWNER', 'COMPANY_ADMIN', 'COMPANY_DIRECTOR']);

export default function OverviewPage() {
  const { session, user } = useAuth();
  const nav = useNavigate();
  const [me, setMe] = useState(null);
  const [billing, setBilling] = useState(null);
  const [billingError, setBillingError] = useState('');
  const [billingLoading, setBillingLoading] = useState(false);
  const [audit, setAudit] = useState([]);
  const [summary, setSummary] = useState(null);
  const [stationWorkspace, setStationWorkspace] = useState(null);
  const [priceIntelligenceSummary, setPriceIntelligenceSummary] = useState(null);
  const [ownerControlCentre, setOwnerControlCentre] = useState(null);
  const [ownerControlCentreError, setOwnerControlCentreError] = useState('');
  const [priceIntelligenceError, setPriceIntelligenceError] = useState('');
  const [intelligence, setIntelligence] = useState({ alerts: [], lossBranches: [], generatedAt: null, note: '' });
  const [intelligencePopup, setIntelligencePopup] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  // A request generation prevents stale responses from overwriting a newer
  // session/request. Do not use a boolean lock here: React StrictMode runs
  // effects as setup -> cleanup -> setup in development, and a lock held by
  // the first (now inactive) request would suppress the second live request.
  const dashboardRequestGeneration = useRef(0);

  async function loadDashboard(token, activeCheck = () => true) {
    const requestGeneration = ++dashboardRequestGeneration.current;
    const isCurrentRequest = () => activeCheck() && requestGeneration === dashboardRequestGeneration.current;
    setRefreshing(true);
    setError('');
    try {
      // First resolve only authoritative active memberships. This lightweight
      // endpoint does not wait for station aggregation, billing, audit or dashboard
      // enrichment, so a valid Owner/Director role can render immediately.
      const roleProfile = await apiRequest('/me/role', { token, timeoutMs: 10000 });
      if (!isCurrentRequest()) return;
      setMe(roleProfile);

      // Load the complete profile and audit independently after the role is known.
      // A slow audit must never block role resolution. The full profile may enrich
      // the bootstrap profile, but a failure must not erase the verified role.
      const profile = await apiRequest('/me', { token, timeoutMs: 20000 });
      if (!isCurrentRequest()) return;
      setMe(profile);
      // Audit history is supplementary and must not hold up workspace loading.
      apiRequest('/companies/audit', { token })
        .then(auditData => { if (isCurrentRequest()) setAudit(auditData?.events || []); })
        .catch(() => { if (isCurrentRequest()) setAudit([]); });
      const hasCompanyBillingAccess = (profile.companies || []).some(company =>
        company.status === 'active' && COMPANY_LEADER_ROLES.has(company.role)
      );
      let plan = null;
      let planError = '';
      if (hasCompanyBillingAccess) {
        setBillingLoading(true);
        try {
          plan = await apiRequest('/billing/status', { token });
          if (!plan || typeof plan !== 'object') throw new Error('The billing service returned an invalid subscription response.');
        } catch (billingLoadError) {
          planError = billingLoadError?.message || 'Billing information could not be loaded.';
        } finally {
          setBillingLoading(false);
        }
      } else {
        setBilling(null);
        setBillingError('');
      }
      if (!isCurrentRequest()) return;
      // Keep the Owner/Director trial countdown visible even if the separate
      // billing endpoint is temporarily unavailable. The trial end date is
      // read-only data already returned by /me (or the fast /me/role bootstrap);
      // this fallback never grants or changes access.
      if (!plan && hasCompanyBillingAccess) {
        const membership = (profile.companies || []).find(company =>
          company.status === 'active' && COMPANY_LEADER_ROLES.has(company.role)
        );
        const trialEndsAt = profile.access?.trialEndsAt || membership?.companies?.trial_ends_at || null;
        if (trialEndsAt && Number.isFinite(new Date(trialEndsAt).getTime())) {
          const delta = new Date(trialEndsAt).getTime() - Date.now();
          const daysRemaining = delta > 0 ? Math.ceil(delta / 86400000) : 0;
          plan = {
            trialActive: delta > 0,
            paidActive: false,
            trialEndsAt,
            subscription: null,
            subscriptionCountdown: {
              kind: 'trial', label: 'Free trial', dueAt: new Date(trialEndsAt).toISOString(),
              daysRemaining, daysOverdue: delta > 0 ? 0 : Math.floor(Math.max(0, -delta) / 86400000),
              state: delta > 0 ? 'active' : 'due',
              licence: { perpetual: false, expiresAt: new Date(trialEndsAt).toISOString() },
              maintenance: null,
            },
          };
        }
      }
      setBilling(plan);
      setBillingError(planError);
      if (!profile.companies?.length && !profile.stations?.length) { nav('/setup', { replace: true }); return; }
      if (profile.companies?.length) {
        const [companySummary, controlCentre] = await Promise.all([
          apiRequest('/companies/dashboard-summary', { token }),
          apiRequest('/companies/owner-control-centre', { token }).catch(error => ({ __error: error.message || 'Unable to load pending approvals.' }))
        ]);
        if (isCurrentRequest()) {
          setSummary(companySummary);
          setOwnerControlCentre(controlCentre.__error ? null : controlCentre);
          setOwnerControlCentreError(controlCentre.__error || '');
          setStationWorkspace(null);
        }
      } else {
        setSummary(null);
        setOwnerControlCentre(null);
        setOwnerControlCentreError('');
        const assigned = (profile.stations || []).find(s => s.stationRole === 'STATION_MANAGER')
          || (profile.stations || []).find(s => s.stationRole === 'ATTENDANT')
          || (profile.stations || [])[0];
        if (assigned?.id) {
          const stationId = encodeURIComponent(assigned.id);
          const [operations, controls, attendance, approvals] = await Promise.all([
            apiRequest(`/operations?stationId=${stationId}`, { token }),
            apiRequest(`/controls?stationId=${stationId}`, { token }).catch(() => null),
            apiRequest(`/attendance?stationId=${stationId}`, { token }).catch(() => []),
            assigned.stationRole === 'STATION_MANAGER' ? apiRequest(`/operations/meter-approvals?stationId=${stationId}`, { token }).catch(() => null) : Promise.resolve(null),
          ]);
          if (isCurrentRequest()) setStationWorkspace({ station: assigned, operations, controls, attendance: Array.isArray(attendance) ? attendance : [], approvals });
        } else if (isCurrentRequest()) setStationWorkspace(null);
      }
    } catch (e) { if (isCurrentRequest()) setError(e.message || 'Unable to load dashboard data.'); }
    finally { if (isCurrentRequest()) setRefreshing(false); }
  }

  useEffect(() => {
    if (!session) {
      setMe(null);
      setBilling(null);
      setStationWorkspace(null);
      return undefined;
    }
    // Never show the previous account's role/dashboard while a new session loads.
    setMe(null);
    setBilling(null);
    setStationWorkspace(null);
    let active = true;
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard(session.access_token, () => active);
      }
    };
    loadDashboard(session.access_token, () => active);
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [session]);

  useEffect(() => {
    if (!session?.access_token || !me) return undefined;
    const isCompanyLeader = Boolean(me.companies?.length);
    const assignedManager = (me.stationMemberships || []).find(m => m.status === 'active' && m.role === 'STATION_MANAGER');
    const managerStationId = assignedManager?.station_id || assignedManager?.stationId;
    if (!isCompanyLeader && !managerStationId) return undefined;
    let active = true;
    const loadIntelligence = async () => {
      const to = localDateKey();
      const from = `${to.slice(0, 7)}-01`;
      try {
        const alertPath = isCompanyLeader ? '/alerts' : `/alerts?stationId=${encodeURIComponent(managerStationId)}`;
        const [alertsResult, pnlResult] = await Promise.all([
          apiRequest(alertPath, { token: session.access_token }),
          isCompanyLeader ? apiRequest(`/companies/profit-loss-report?from=${from}&to=${to}`, { token: session.access_token }).catch(() => null) : Promise.resolve(null),
        ]);
        if (!active) return;
        const lossBranches = (pnlResult?.branches || []).filter(branch => branch.costCoverageComplete === true && Number(branch.netOperatingResult) < 0);
        const alerts = (alertsResult?.alerts || []).slice(0, 12);
        const result = { alerts, lossBranches, generatedAt: new Date().toISOString(), note: pnlResult?.warnings?.join(' ') || alertsResult?.note || '' };
        setIntelligence(result);
        try {
          await apiRequest('/notifications/sync-management-alerts', { token: session.access_token, method: 'POST' });
          window.dispatchEvent(new Event('hysmart:notifications-refresh'));
        } catch { /* Dashboard signals remain visible even if inbox sync is unavailable. */ }
        const urgent = alerts.some(item => item.severity === 'critical') || lossBranches.length > 0;
        if (urgent) {
          const signature = [...alerts.filter(item => item.severity === 'critical').map(item => item.id), ...lossBranches.map(item => `loss:${item.stationId}:${to}`)].sort().join('|');
          let dismissed = '';
          try { dismissed = localStorage.getItem(`hysmart-intelligence-dismissed:${me.user?.id || 'user'}`) || ''; } catch {}
          if (signature && signature !== dismissed) setIntelligencePopup(true);
        }
      } catch {
        if (active) setIntelligence(current => ({ ...current, note: 'The intelligence review could not be refreshed. Check your connection and open Operational alerts to retry.' }));
      }
    };
    loadIntelligence();
    const timer = window.setInterval(loadIntelligence, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [session, me?.companies?.length, me?.stationMemberships?.length, me?.user?.id]);

  const dismissIntelligencePopup = () => {
    const urgent = intelligence.alerts.filter(item => item.severity === 'critical').map(item => item.id);
    const loss = intelligence.lossBranches.map(item => `loss:${item.stationId}:${localDateKey()}`);
    try { localStorage.setItem(`hysmart-intelligence-dismissed:${me?.user?.id || 'owner'}`, [...urgent, ...loss].sort().join('|')); } catch {}
    setIntelligencePopup(false);
  };

  const branches = summary?.branches || [];
  const totals = useMemo(() => branches.reduce((acc, b) => {
    acc.salesToday += Number(b.salesToday || 0);
    acc.salesAllTime += Number(b.salesAllTime || 0);
    acc.collectionsToday += Number(b.collectionsToday || 0);
    acc.collectionsAllTime += Number(b.collectionsAllTime || 0);
    acc.managers += Number(b.managerCount || 0);
    acc.attendants += Number(b.attendantCount || 0);
    acc.pumps += Number(b.pumpCount || 0);
    acc.tanks += Number(b.tankCount || 0);
    return acc;
  }, { salesToday: 0, salesAllTime: 0, collectionsToday: 0, collectionsAllTime: 0, managers: 0, attendants: 0, pumps: 0, tanks: 0 }), [branches]);

  const ownerMembership = (me?.companies || []).find(c => c.status === 'active' && COMPANY_LEADER_ROLES.has(c.role));
  const owner = !!ownerMembership;
  const activeStation = stationWorkspace?.station || (me?.stations || []).find(s => s.stationRole === 'STATION_MANAGER' || s.stationRole === 'ATTENDANT') || (me?.stations || [])[0];
  const displayName = me?.user?.displayName || user?.user_metadata?.full_name || user?.user_metadata?.name || me?.user?.email || user?.email || 'User';
  const companyName = ownerMembership?.companies?.name || activeStation?.company_name || 'Company';
  const assignedNozzles = stationWorkspace?.operations?.data?.assignedNozzles || [];
  const manager = me?.stationMemberships?.some(m => m.status === 'active' && m.role === 'STATION_MANAGER');
  const attendant = me?.stationMemberships?.some(m => m.status === 'active' && m.role === 'ATTENDANT');
  const roleLabel = owner ? (ownerMembership?.role === 'COMPANY_DIRECTOR' ? 'Company Director' : ownerMembership?.role === 'COMPANY_ADMIN' ? 'Company Owner/Director' : 'Company Owner') : manager ? 'Branch Manager' : attendant ? 'Attendant' : 'Workspace User';
  useEffect(() => {
    if (!session?.access_token || !owner) { setPriceIntelligenceSummary(null); setPriceIntelligenceError(''); return undefined; }
    let active = true;
    apiRequest('/price-intelligence', { token: session.access_token }).then(result => { if (active) { setPriceIntelligenceSummary(result.summary || null); setPriceIntelligenceError(''); } }).catch(error => { if (active) setPriceIntelligenceError(error.message || 'Price Intelligence is not available yet.'); });
    return () => { active = false; };
  }, [session?.access_token, owner]);
  const activeBranches = branches.filter(b => b.status === 'active').length;

  // /me is the source of truth for workspace role selection. Until it has loaded,
  // render a neutral loading/error state rather than assuming this user is staff.
  if (!me) {
    return <section className="content-card workspace-loading-card" aria-live="polite">
      <h2>{error ? 'Workspace could not be identified' : 'Loading your workspace…'}</h2>
      <p>{error || 'Verifying your active company and branch memberships before displaying role-specific information.'}</p>
      {error && <button className="btn btn-outline" type="button" onClick={() => session && loadDashboard(session.access_token)}>Retry</button>}
    </section>;
  }

  return <>
    <SectionHeader eyebrow={owner ? 'COMPANY CONTROL CENTRE' : 'DAILY CONTROL'} title={owner ? 'Company overview' : 'Operations overview'} description={owner ? 'Executive view of company finances, branch performance, management, approvals and operational risks.' : 'A clear starting point for your assigned station operations.'} action={<button className="btn btn-outline" onClick={() => session && loadDashboard(session.access_token)} disabled={refreshing}><RefreshCw size={15} className={refreshing ? 'spin' : ''}/> {refreshing ? 'Refreshing' : 'Refresh'}</button>} />
    <section className="identity-summary-card" aria-label="Signed-in workspace identity"><div className="identity-summary-main"><span className="identity-summary-role">{roleLabel}</span><h2>{displayName}</h2><p>{companyName}</p>{!owner && activeStation && <p className="identity-summary-location">{activeStation.name}{activeStation.address ? ` · ${activeStation.address}` : ''}</p>}</div>{!owner && <div className="identity-summary-assignment"><span>{manager ? 'Assigned branch' : 'Assigned nozzle(s)'}</span>{manager ? <strong>{activeStation?.name || 'Branch not assigned'}</strong> : assignedNozzles.length ? <strong>{assignedNozzles.map(n => n.name).join(', ')}</strong> : <strong>{stationWorkspace?.operations?.data?.openCashShift ? 'No nozzle assigned to your open shift' : 'No open shift / nozzle assignment'}</strong>}{attendant && assignedNozzles.length > 0 && <small>{assignedNozzles.map(n => `${n.name}${n.station_pumps?.name ? ` · ${n.station_pumps.name}` : ''}`).join(' | ')}</small>}</div>}</section>
    {error && <Notice type="error">{error} — check the API, database migration and environment configuration.</Notice>}
    {owner && billingError && <Notice type="warning">Your subscription and licence countdown could not be loaded: {billingError} Refresh the dashboard to retry. Your existing access permissions have not been changed.</Notice>}
    {me && !owner && <p className="identity-summary-billing-note">Subscription and licence countdown details are available to the Company Owner/Director account.</p>}
    <div className="welcome-panel"><div><span className="pill pill-light">HYSMART STATION</span><h2>{owner ? 'Your whole business. One clear view.' : manager ? 'Your branch. Your team. Your shift.' : attendant ? 'Your shift starts with clear records.' : 'Good operations start with good records.'}</h2><p>{owner ? 'Review sales, collections, branch performance, staffing, equipment, approvals and operational risks across the company.' : manager ? 'Manage only your assigned branch, support attendants and keep daily operations accountable.' : attendant ? 'Record your attendance and keep every shift reading and collection accurate.' : 'Manage branches, people, shifts and fuel records from one place.'}</p></div><div className="welcome-art"><Fuel size={70}/><span>MEASURE · REVIEW · IMPROVE</span></div></div>
    {billing && <div className={`plan-banner ${billing.paidActive ? 'plan-banner-active' : 'plan-banner-locked'}`}><div className="plan-banner-icon">{billing.paidActive ? <ShieldCheck size={20}/> : <Clock3 size={20}/>}</div><div className="plan-banner-copy"><b>{billing.paidActive ? (billing.subscription?.perpetual_licence || billing.subscription?.commercial_option === 'perpetual' ? 'Enterprise perpetual licence active' : `${billing.subscription?.plan === 'enterprise' ? 'Enterprise' : billing.subscription?.plan === 'multi' ? 'Multi-Branch' : 'Starter'} plan active`) : billing.trialActive ? 'Your 7-day trial is running' : 'Upgrade required to create branches'}</b><p>{billing.paidActive ? (billing.subscription?.perpetual_licence || billing.subscription?.commercial_option === 'perpetual' ? `${billing.branchCount} of ${billing.branchLimit} branches in use · software licence has no expiry; annual maintenance is renewed separately.` : `${billing.branchCount} of ${billing.branchLimit} branches in use · subscription / licence period ends ${billing.subscription?.current_period_end ? new Date(billing.subscription.current_period_end).toLocaleDateString() : 'on the recorded renewal date'}`) : billing.trialActive ? `Trial ends ${new Date(billing.trialEndsAt).toLocaleDateString()}. Branch creation, team setup and operational features are available during your trial.` : 'Choose Starter for one branch, Multi-Branch for up to five branches, or contact HySmart for a custom Enterprise plan for six or more branches.'}</p></div><Link className="btn btn-primary" to="/billing">{billing.paidActive ? 'Manage plan' : 'View plans'} <ArrowUpRight size={16}/></Link></div>}
    {owner && billingLoading && !billing && <section className="subscription-countdown-card" aria-live="polite"><div className="subscription-countdown-heading"><span className="subscription-countdown-eyebrow">SUBSCRIPTION &amp; LICENCE</span><h2>Loading your company subscription…</h2><p>Retrieving the authoritative billing and renewal record.</p></div></section>}
    {owner && billing?.subscriptionCountdown && <SubscriptionCountdownCard countdown={billing.subscriptionCountdown} subscription={billing.subscription} billingManagedByGroup={billing.billingManagedByGroup === true}/> }
    {owner && billing && !billing.subscriptionCountdown && <Notice type="warning">The billing service returned subscription details without a countdown. No expiry date has been assumed. Please refresh or contact support with the request ID if this persists.</Notice>}

    {owner ? <>
      <section className="content-card owner-price-intelligence-summary">
        <div className="card-heading"><Wallet/><div><h2>Cash Flow & Price Intelligence</h2><p>Three owner decisions at a glance. Open the module for branch and product details.</p></div><Link className="text-btn" to="/price-intelligence">Open Price Intelligence →</Link></div>
        {priceIntelligenceError ? <p className="report-footnote">{priceIntelligenceError} Apply migration 0063 and deploy the matching backend to enable this module.</p> : <div className="owner-price-intelligence-tiles">
          <Link to="/price-intelligence" className="owner-price-tile"><small>Inventory replacement-cost exposure</small><strong>{priceIntelligenceSummary?.exposureComplete ? money(priceIntelligenceSummary.exposure) : 'Insufficient data'}</strong><span>{priceIntelligenceSummary?.staleReplacementCosts ? `${priceIntelligenceSummary.staleReplacementCosts} stale cost input(s)` : 'Estimated inventory value sensitivity'}</span></Link>
          <Link to="/price-intelligence" className="owner-price-tile"><small>Stations below break-even</small><strong>{priceIntelligenceSummary ? `${priceIntelligenceSummary.belowBreakEvenStations}/${priceIntelligenceSummary.totalStations}` : 'Loading…'}</strong><span>Review pump-price margin pressure</span></Link>
          <Link to="/price-intelligence" className="owner-price-tile"><small>Restock decisions</small><strong>{priceIntelligenceSummary ? `${priceIntelligenceSummary.restock} / ${priceIntelligenceSummary.hold} / ${priceIntelligenceSummary.stop}` : 'Loading…'}</strong><span>RESTOCK · HOLD · STOP</span></Link>
        </div>}
      </section>
      <div className="stat-grid company-stat-grid">
        <StatCard label="Sales today" value={summary ? money(totals.salesToday) : '—'} detail="Meter-based expected sales" icon={Receipt}/>
        <StatCard label="Collections today" value={summary ? money(totals.collectionsToday) : '—'} detail="Recorded payments received" icon={Wallet}/>
        <StatCard label="Branches" value={summary ? `${activeBranches}/${branches.length}` : '—'} detail="Active / total branches" icon={Building2}/>
      </div>
      <div className="stat-grid company-stat-grid company-stat-grid-secondary">
        <StatCard label="All-time expected sales" value={summary ? money(totals.salesAllTime) : '—'} detail="Sum of saved meter readings" icon={Activity}/>
        <StatCard label="All-time collections" value={summary ? money(totals.collectionsAllTime) : '—'} detail="Net recorded collections after reversals" icon={Wallet}/>
        <StatCard label="Team members" value={summary ? number(totals.managers + totals.attendants) : '—'} detail={`${totals.managers} managers · ${totals.attendants} attendants`} icon={Users}/>
        <StatCard label="Pumps / tanks" value={summary ? `${number(totals.pumps)} / ${number(totals.tanks)}` : '—'} detail="Active equipment configured" icon={Fuel}/>
      </div>
      <CompanyRiskPulse />
      <BranchManagerOversight token={session?.access_token} />
      <BranchManagerSubmissionPanel />
      <section className="content-card intelligence-panel">
        <div className="card-heading"><BrainCircuit/><div><h2>HySmart Operational Intelligence</h2><p>Explainable checks of recorded branch activity, reconciliation patterns and covered month-to-date operating results.</p></div><Link className="text-btn" to="/alerts">Open all alerts</Link></div>
        {intelligence.lossBranches.length === 0 && intelligence.alerts.length === 0 ? <p className="loading-line">No current intelligence exceptions were returned. Normal daily reconciliation and physical stock checks are still required.</p> : <div className="record-list">
          {intelligence.lossBranches.map(branch => <article className="record-row" key={`loss:${branch.stationId}`}><span className="record-icon"><AlertTriangle size={18}/></span><div className="record-main"><b>Month-to-date operating loss signal · {branch.branch}</b><small>Estimated net operating result: {money(branch.netOperatingResult)}. Cost coverage is marked complete by the financial report. Review revenue, cost of goods sold, approved expenses and payroll before making a decision.</small><Link className="alert-action-link" to="/reports">Review financial report →</Link></div><span className="status-badge status-danger">Review</span></article>)}
          {intelligence.alerts.slice(0, 8).map(alert => <article className="record-row" key={alert.id}><span className="record-icon"><AlertTriangle size={18}/></span><div className="record-main"><b>{alert.title} · {alert.branch}</b><small>{alert.explanation || alert.detail}</small><small>{alert.recommendedSteps?.[0] || 'Open the relevant operational record and verify the source entries.'}</small><Link className="alert-action-link" to="/alerts">Investigate alert →</Link></div><span className={`status-badge ${alert.severity === 'critical' ? 'status-danger' : 'status-pending'}`}>{alert.severity}</span></article>)}
        </div>}
        <p className="report-footnote">Intelligence signals are prompts for investigation, not proof of fraud or a final accounting opinion. A branch is labelled loss-making only when the existing financial report marks its cost coverage complete. Generated: {intelligence.generatedAt ? new Date(intelligence.generatedAt).toLocaleString() : 'waiting for first review'}.</p>
      </section>
      <CompanyDailyClosing />
      <section className="content-card owner-approval-centre">
        <div className="card-heading"><ShieldCheck/><div><h2>Pending owner approvals</h2><p>Requests from your branches that require an independent owner/director decision. Reviewing an item opens its existing protected workflow.</p></div><Link className="text-btn" to="/governance">Open governance →</Link></div>
        {ownerControlCentreError && <Notice type="warning">{ownerControlCentreError} Refresh the dashboard to retry.</Notice>}
        {!ownerControlCentre && !ownerControlCentreError && <p className="loading-line">Loading pending approvals…</p>}
        {ownerControlCentre && <>
          <div className="owner-approval-counts">
            <div><b>{ownerControlCentre.counts?.deliveries || 0}</b><small>Delivery gauges</small></div>
            <div><b>{ownerControlCentre.counts?.fuelPrices || 0}</b><small>Fuel prices</small></div>
            <div><b>{(ownerControlCentre.counts?.litreStockAdjustments || 0) + (ownerControlCentre.counts?.kgStockAdjustments || 0)}</b><small>Stock adjustments</small></div>
          </div>
          {ownerControlCentre.approvals?.length ? <div className="record-list">
            {ownerControlCentre.approvals.slice(0, 12).map(item => {
              const route = item.type === 'delivery_gauge' || item.type === 'fuel_price' ? '/inventory' : '/controls';
              const title = item.type === 'delivery_gauge' ? 'Post-delivery tank gauge' : item.type === 'fuel_price' ? 'Fuel price change' : 'Stock adjustment';
              const detail = item.type === 'delivery_gauge'
                ? `${item.delivery?.supplier_name || 'Supplier not recorded'} · ${item.tankName || 'Tank'} · expected ${number(item.expected_stock_units)} ${item.unit_of_measure}, measured ${number(item.measured_stock_units)} · variance ${number(item.variance_units)}`
                : item.type === 'fuel_price'
                  ? `${item.productName || 'Product'} · ${money(item.previous_price_per_unit)} → ${money(item.proposed_price_per_unit)} · ${item.reason || 'No reason supplied'}`
                  : `${item.tankName || 'Tank'} · ${number(item.quantity_delta_litres ?? item.quantity_delta_kg)} ${item.type === 'kg_stock_adjustment' ? 'kg' : 'litres'} · ${item.reason}`;
              return <article className="record-row" key={`${item.type}:${item.id}`}>
                <span className="record-icon"><ClipboardCheck size={17}/></span>
                <div className="record-main"><b>{title} · {item.branchName}</b><small>{detail}</small><small>Submitted {item.submittedAt ? new Date(item.submittedAt).toLocaleString() : 'date unavailable'}</small><Link className="alert-action-link" to={route}>Review in {route === '/controls' ? 'Tank & cash controls' : 'Inventory & approvals'} →</Link></div>
                <span className="status-badge status-pending">Pending</span>
              </article>;
            })}
          </div> : <p className="loading-line">No pending owner approvals were found across your branches.</p>}
          <p className="report-footnote">Showing up to 12 of {ownerControlCentre.counts?.total || 0} loaded pending items. {ownerControlCentre.capped?.length ? `At least one queue reached its 1,000-item retrieval cap (${ownerControlCentre.capped.join(', ')}); open the relevant module for the full queue. ` : ''}Approval actions remain subject to branch ownership, self-approval prevention, validation and audit logging in their existing workflows. Updated {ownerControlCentre.generatedAt ? new Date(ownerControlCentre.generatedAt).toLocaleString() : 'recently'}.</p>
        </>}
      </section>
      <section className="content-card company-branch-report"><div className="card-heading"><Building2/><div><h2>Branch performance</h2><p>Sales and collections are calculated from the records stored for each branch.</p></div><Link className="text-btn" to="/stations">Manage branches</Link></div>
        {!summary ? <p className="loading-line">Loading company totals…</p> : branches.length === 0 ? <p className="loading-line">No branches have been created yet. Create your first branch to start recording operations.</p> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Branch</th><th>Team</th><th>Sales today</th><th>Collections today</th><th>Latest reconciliation</th></tr></thead><tbody>{branches.map(b => <tr key={b.id}><td><b>{b.name}</b><small className="table-subline">{b.address || 'No address recorded'} · {b.status}</small></td><td>{number(b.managerCount)} mgr · {number(b.attendantCount)} attendants</td><td>{money(b.salesToday)}</td><td>{money(b.collectionsToday)}</td><td>{b.latestReconciliation ? <><span className={`status-badge ${b.latestReconciliation.status === 'balanced' ? '' : 'status-pending'}`}>{b.latestReconciliation.status}</span><small className="table-subline">{b.latestReconciliation.date} · variance {money(b.latestReconciliation.variance)}</small></> : <span className="muted-text"><AlertTriangle size={13}/> Not reconciled</span>}</td></tr>)}</tbody><tfoot><tr><th>Company total</th><th>{number(totals.managers)} mgr · {number(totals.attendants)} attendants</th><th>{money(totals.salesToday)}</th><th>{money(totals.collectionsToday)}</th><th>All branches</th></tr></tfoot></table></div>}
        <p className="report-footnote">Sales are based on meter readings; collections are payment entries. They are intentionally shown separately. Collections are net of recorded approved reversals. Book stock is not a substitute for a physical tank dip, and pending or rejected meter readings must not be treated as official sales.</p>
      </section>
    </> : <>
      {manager ? <div className="stat-grid">
        <StatCard label="Assigned station" value={stationWorkspace?.station?.name || (me?.stations?.length ? `${me.stations.length} stations` : '—')} detail="Station manager workspace" icon={Building2}/>
        <StatCard label="Pending meter readings" value={stationWorkspace ? (stationWorkspace.approvals ? (stationWorkspace.approvals.litre || []).length + (stationWorkspace.approvals.kg || []).length : [...(stationWorkspace.operations.nozzle_meter_readings || []), ...(stationWorkspace.operations.kg_nozzle_meter_readings || [])].filter(r => r.status === 'pending').length) : '—'} detail="Awaiting independent approval" icon={ClipboardCheck}/>
        <StatCard label="Open cashier shifts" value={stationWorkspace?.controls ? (stationWorkspace.controls.station_cash_shifts || []).filter(s => s.status === 'open').length : '—'} detail="Require cash count and close" icon={Wallet}/>
        <StatCard label="Awaiting reconciliation" value={stationWorkspace?.controls ? (stationWorkspace.controls.station_cash_shifts || []).filter(s => s.status === 'closed' && !(stationWorkspace.controls.station_shift_reconciliations || []).some(r => r.cash_shift_id === s.id)).length : '—'} detail="Closed shifts without a saved reconciliation" icon={Scale}/>
      </div> : <div className="stat-grid">
        <StatCard label="My attendance" value={stationWorkspace?.attendance?.some(r => r.user_id === me?.user?.id && !r.clock_out_at) ? 'Clocked in' : stationWorkspace ? 'Not clocked in' : '—'} detail="Your active attendance record" icon={ClipboardCheck}/>
        <StatCard label="My pending readings" value={stationWorkspace ? [...(stationWorkspace.operations.nozzle_meter_readings || []), ...(stationWorkspace.operations.kg_nozzle_meter_readings || [])].filter(r => r.status === 'pending').length : '—'} detail="Recent readings waiting for manager review" icon={Receipt}/>
        <StatCard label="My collections" value={stationWorkspace ? (stationWorkspace.operations.sales_collections || []).length + (stationWorkspace.operations.kg_sales_collections || []).length : '—'} detail="Collections in recent operational history" icon={Wallet}/>
        <StatCard label="Assigned station" value={stationWorkspace?.station?.name || (me?.stations?.length ? `${me.stations.length} stations` : '—')} detail="Your station assignment" icon={Building2}/>
      </div>}
      {stationWorkspace && <section className="content-card"><div className="card-heading"><Activity/><div><h2>{manager ? 'Branch operations snapshot' : 'My operational snapshot'}</h2><p>{stationWorkspace.station?.name || 'Assigned station'} · Recent records returned by the station API; use the modules below for complete history.</p></div></div><div className="snapshot-inline-grid"><div><b>{(stationWorkspace.operations.station_pumps || []).filter(x => x.status === 'active').length}</b><small>Active pumps</small></div><div><b>{(stationWorkspace.operations.station_tanks || []).filter(x => x.status === 'active').length}</b><small>Active tanks</small></div><div><b>{(stationWorkspace.operations.pump_nozzles || []).filter(x => x.status === 'active').length}</b><small>Active nozzles</small></div><div><b>{(stationWorkspace.operations.tank_stock_checks || []).filter(x => Math.abs(Number(x.variance_litres || 0)) >= 0.01).length + (stationWorkspace.operations.kg_tank_stock_checks || []).filter(x => Math.abs(Number(x.variance_kg || 0)) >= 0.01).length}</b><small>Recent stock-check variances</small></div></div></section>}
      {manager && <section className="content-card intelligence-panel"><div className="card-heading"><BrainCircuit/><div><h2>Branch intelligence & coaching</h2><p>Signals based on your assigned branch records and its own reconciliation history.</p></div><Link className="text-btn" to="/alerts">Investigate all</Link></div>{intelligence.alerts.length ? <div className="record-list">{intelligence.alerts.slice(0, 8).map(alert => <article className="record-row" key={alert.id}><span className="record-icon"><AlertTriangle size={18}/></span><div className="record-main"><b>{alert.title}</b><small>{alert.explanation || alert.detail}</small>{Array.isArray(alert.recommendedSteps) && <ol className="intelligence-recommendations">{alert.recommendedSteps.slice(0, 3).map((step, index) => <li key={`${alert.id}-${index}`}>{step}</li>)}</ol>}<Link className="alert-action-link" to="/alerts">Open investigation →</Link></div><span className={`status-badge ${alert.severity === 'critical' ? 'status-danger' : 'status-pending'}`}>{alert.severity}</span></article>)}</div> : <p className="loading-line">No current branch exceptions were returned. Continue normal shift, stock and cash checks.</p>}<p className="report-footnote">Signals identify records that deserve review; they do not establish misconduct or authorize financial adjustments.</p></section>}
    </>}

    <div className="section-title-row"><div><h2>{attendant && !manager ? 'My shift shortcuts' : 'Operations shortcuts'}</h2><p>{attendant && !manager ? 'Start with attendance, then record meter readings and collections for your assigned station.' : 'Open a module to manage the records permitted for your role.'}</p></div></div>
    <div className="shortcut-grid">
      {(owner || manager) && <Link to="/stations" className="shortcut-card"><Building2/><span><b>Stations & branches</b><small>{owner ? 'Create branches and review company-wide assignments.' : 'Open your assigned branch.'}</small></span><ArrowUpRight/></Link>}
      {owner && <Link to="/price-intelligence" className="shortcut-card"><Wallet/><span><b>Cash Flow & Price Intelligence</b><small>Review break-even prices, inventory exposure and procurement decisions across branches.</small></span><ArrowUpRight/></Link>}
      {(owner || manager) && <Link to="/team" className="shortcut-card"><Users/><span><b>People & invitations</b><small>{owner ? 'Invite managers and attendants.' : 'Manage permitted branch team access.'}</small></span><ArrowUpRight/></Link>}
      {!owner && <Link to="/attendance" className="shortcut-card"><Clock3/><span><b>{attendant && !manager ? 'My attendance' : 'Attendance'}</b><small>{attendant && !manager ? 'Clock in or out and review your own shift records.' : 'Review attendance entries and exceptions.'}</small></span><ArrowUpRight/></Link>}
      {(owner || manager) && <Link to="/inventory" className="shortcut-card"><Fuel/><span><b>Fuel inventory</b><small>Configure products, tanks and stock checks.</small></span><ArrowUpRight/></Link>}
      <Link to="/sales" className="shortcut-card"><Receipt/><span><b>{attendant && !manager ? 'Meter readings & collections' : 'Sales & reconciliation'}</b><small>{attendant && !manager ? 'Record your meter readings and payment collections.' : 'Record sales and reconcile collections.'}</small></span><ArrowUpRight/></Link>
      {(owner || manager) && <Link to="/controls" className="shortcut-card"><Scale/><span><b>Tank & cash controls</b><small>Review stock controls, cash shifts and reconciliations.</small></span><ArrowUpRight/></Link>}
      {(owner || manager) && <div className="shortcut-card shortcut-static"><Activity/><span><b>Audit trail</b><small>Review recorded actions in the permitted scope.</small></span></div>}
    </div>
    {owner && <section className="content-card company-audit-card"><div className="card-heading"><ShieldCheck/><div><h2>Recent company activity</h2><p>Recorded audit events across your branches.</p></div><Link className="text-btn" to="/governance">Open governance</Link></div>{audit.length === 0 ? <p className="loading-line">No company-wide audit events are available yet.</p> : <div className="record-list">{audit.slice(0, 8).map(event => <div className="record-row" key={event.id}><span className="record-icon"><Activity size={17}/></span><div className="record-main"><b>{event.action.replaceAll('_', ' ')}</b><small>{event.station_name} · {event.entity_type} · {new Date(event.created_at).toLocaleString()}</small></div><span className="status-badge">Recorded</span></div>)}</div>}</section>}
    {(owner || manager) && intelligencePopup && <div className="intelligence-modal-backdrop" role="presentation"><section className="intelligence-modal" role="alertdialog" aria-modal="true" aria-labelledby="intelligence-modal-title"><div className="intelligence-modal-head"><BrainCircuit size={22}/><button className="icon-btn" type="button" onClick={dismissIntelligencePopup} aria-label="Dismiss intelligence alert"><X size={18}/></button></div><h2 id="intelligence-modal-title">HySmart detected items requiring management review</h2><p>{intelligence.lossBranches.length} covered branch loss signal(s) and {intelligence.alerts.filter(item => item.severity === 'critical').length} critical operational alert(s) need attention.</p><ul>{intelligence.lossBranches.slice(0, 3).map(item => <li key={item.stationId}><b>{item.branch}:</b> estimated operating result {money(item.netOperatingResult)} month to date.</li>)}{intelligence.alerts.filter(item => item.severity === 'critical').slice(0, 4).map(item => <li key={item.id}><b>{item.branch}:</b> {item.title}.</li>)}</ul><div className="form-actions"><Link className="btn btn-primary" to="/alerts" onClick={dismissIntelligencePopup}>Review management alerts</Link><button className="btn btn-outline" type="button" onClick={dismissIntelligencePopup}>Review later</button></div><small>These are explainable operational signals. Verify source records before taking action.</small></section></div>}
  </>;
}
