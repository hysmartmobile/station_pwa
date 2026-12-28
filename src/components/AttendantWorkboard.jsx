import { useEffect, useMemo, useState } from 'react';
import { Activity, Clock3, Fuel, RefreshCw, Wallet } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatMoney, getPreferredCurrency } from '../lib/currency';
import SectionHeader from './SectionHeader';
import Notice from './Notice';

const number = value => new Intl.NumberFormat('en-NG', { maximumFractionDigits: 2 }).format(Number(value || 0));
const liveStatuses = new Set(['opening_pending', 'active', 'closing_pending']);
const fuelSections = [
  { id: 'petrol', label: 'Petrol', description: 'Petrol pumps and nozzles', unit: 'litre' },
  { id: 'diesel', label: 'Diesel', description: 'Diesel pumps and nozzles', unit: 'litre' },
  { id: 'gas', label: 'Gas (LPG)', description: 'LPG pumps and nozzles', unit: 'kg' }
];

function getNozzleFuelType(nozzle, tanks, products) {
  const tank = tanks.find(item => item.id === nozzle?.tank_id);
  const product = products.find(item => item.id === nozzle?.product_id);
  const unit = String(tank?.unit_of_measure || product?.unit_of_measure || 'litre').toLowerCase();
  const identity = `${product?.name || ''} ${product?.code || ''} ${tank?.name || ''}`.toLowerCase();
  if (unit === 'kg' || /\b(lpg|cooking gas|autogas|gas)\b/.test(identity)) return 'gas';
  if (/\b(diesel|ago|automotive gas oil)\b/.test(identity)) return 'diesel';
  if (/\b(petrol|pms|gasoline|premium motor spirit)\b/.test(identity)) return 'petrol';
  // Legacy liquid products without a fuel label remain in the petrol section;
  // the database's unit and configured product still determine the actual meter.
  return unit === 'litre' ? 'petrol' : null;
}

export default function AttendantWorkboard({
  me, stationWorkspace, attendanceRecords = [], displayName, companyName, error, refreshing, onRefresh, token
}) {
  const ops = stationWorkspace?.operations?.data || stationWorkspace?.operations || {};
  const station = stationWorkspace?.station;
  const stationId = station?.id;
  const pumps = (ops.station_pumps || []).filter(p => p.status === 'active');
  const nozzles = (ops.pump_nozzles || []).filter(n => n.status === 'active');
  const tanks = ops.station_tanks || [];
  const products = ops.fuel_products || [];
  const openShift = ops.openCashShift;
  const [sessions, setSessions] = useState(stationWorkspace?.nozzleSessions?.data || stationWorkspace?.nozzleSessions || []);
  const [salesSummary, setSalesSummary] = useState(stationWorkspace?.nozzleSessions?.summary || null);
  const [fuelType, setFuelType] = useState('petrol');
  const [pumpId, setPumpId] = useState('');
  const [nozzleId, setNozzleId] = useState('');
  const [openingMeter, setOpeningMeter] = useState('');
  const [openingFloat, setOpeningFloat] = useState('0');
  const [closingMeter, setClosingMeter] = useState('');
  const [collection, setCollection] = useState({ readingId: '', cashAmount: '', posAmount: '', bankTransferAmount: '', otherAmount: '', cashRecipientUserId: '', notes: '' });
  const [salesSubmissions, setSalesSubmissions] = useState([]);
  const [outstandingIssues, setOutstandingIssues] = useState({ attendance: [], nozzleSessions: [], salesSubmissions: [], cashHandovers: [] });
  const [cashRecipients, setCashRecipients] = useState([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(false);
  const ownAttendance = attendanceRecords.find(row => row.user_id === me?.user?.id && !row.clock_out_at) || null;

  const mySessions = useMemo(() => sessions.filter(s => s.attendant_id === me?.user?.id), [sessions, me?.user?.id]);
  const liveSession = mySessions.find(s => liveStatuses.has(s.status));
  const fuelNozzles = nozzles.filter(n => getNozzleFuelType(n, tanks, products) === fuelType);
  const selectedPumpNozzles = fuelNozzles.filter(n => n.pump_id === pumpId);
  const availableForPump = selectedPumpNozzles.filter(n => !sessions.some(s => s.nozzle_id === n.id && liveStatuses.has(s.status)));
  const pumpsForFuel = [...pumps].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const pumpLabel = pump => {
    const configuredName = String(pump?.name || '').trim();
    const numberedPump = configuredName.match(/^pump\s*[-#]?\s*(\d+)$/i);
    return numberedPump ? `Pump ${Number(numberedPump[1])}` : configuredName || `Pump ${pumpsForFuel.findIndex(item => item.id === pump?.id) + 1}`;
  };
  const selectedNozzle = nozzles.find(n => n.id === nozzleId);
  const selectedPumpHasNozzles = selectedPumpNozzles.length > 0;
  const selectedPumpFullyOccupied = selectedPumpHasNozzles && availableForPump.length === 0;
  const nozzleTank = tanks.find(t => t.id === selectedNozzle?.tank_id);
  const unit = nozzleTank?.unit_of_measure || products.find(p => p.id === selectedNozzle?.product_id)?.unit_of_measure || 'litre';

  async function loadSessions() {
    if (!stationId || !token) return;
    setLoadingSessions(true);
    try {
      const response = await apiRequest(`/operations/nozzle-sessions?stationId=${encodeURIComponent(stationId)}`, { token });
      setSessions(response?.data || []);
      setSalesSummary(response?.summary || null);
    } catch (e) {
      setActionError(e.message || 'Unable to load your nozzle session.');
    } finally {
      setLoadingSessions(false);
    }
  }

  async function loadSalesSubmissions() {
    if (!stationId || !token) return;
    try {
      const response = await apiRequest(`/operations/attendant-sales-submissions?stationId=${encodeURIComponent(stationId)}`, { token });
      setSalesSubmissions(Array.isArray(response) ? response : response?.data || []);
    } catch (e) { setActionError(e.message || 'Unable to load your sales submissions.'); }
  }

  async function loadOutstandingIssues() {
    if (!stationId || !token) return;
    try {
      const response = await apiRequest(`/attendance/outstanding?stationId=${encodeURIComponent(stationId)}`, { token });
      setOutstandingIssues(response?.data || { attendance: [], nozzleSessions: [], salesSubmissions: [], cashHandovers: [] });
    } catch (e) { setActionError(e.message || 'Unable to load outstanding shift issues.'); }
  }

  async function loadCashRecipients() {
    if (!stationId || !token) return;
    try {
      const [accountability, members] = await Promise.all([
        apiRequest('/accountability', { token }),
        apiRequest(`/stations/${encodeURIComponent(stationId)}/members`, { token }).catch(() => [])
      ]);
      const managerRows = (accountability?.staff || []).filter(row => row.station_id === stationId && row.role === 'STATION_MANAGER' && row.status === 'active');
      const leaders = (accountability?.companyLeaders || []).filter(row => row.status === 'active');
      const memberNames = new Map((members || []).map(row => [row.user_id, row.full_name || row.name || row.email || '']));
      const rows = [
        ...managerRows.map(row => ({ user_id: row.user_id, label: `Branch Manager · ${memberNames.get(row.user_id) || row.user_id.slice(0, 8)}` })),
        ...leaders.map(row => ({ user_id: row.user_id, label: `${row.role === 'COMPANY_OWNER' ? 'Company Owner' : row.role === 'COMPANY_DIRECTOR' ? 'Company Director' : 'Company Admin'} · ${row.user_id.slice(0, 8)}` }))
      ].filter(row => row.user_id !== me?.user?.id);
      setCashRecipients([...new Map(rows.map(row => [row.user_id, row])).values()]);
    } catch (e) { setCashRecipients([]); setActionError(e.message || 'Unable to load authorized cash recipients.'); }
  }

  useEffect(() => {
    setSessions(stationWorkspace?.nozzleSessions?.data || stationWorkspace?.nozzleSessions || []);
    setSalesSummary(stationWorkspace?.nozzleSessions?.summary || null);
  }, [stationWorkspace?.nozzleSessions]);

  useEffect(() => { loadSalesSubmissions(); loadCashRecipients(); loadOutstandingIssues(); }, [stationId, token]);

  const litreReadings = ops.nozzle_meter_readings || [];
  const kgReadings = ops.kg_nozzle_meter_readings || [];
  const litreCollections = ops.sales_collections || [];
  const kgCollections = ops.kg_sales_collections || [];
  const completed = mySessions.filter(s => s.status === 'completed');
  const completedTotals = completed.reduce((totals, session) => {
    const reading = session.unit_of_measure === 'kg'
      ? kgReadings.find(r => r.id === session.closing_reading_id)
      : litreReadings.find(r => r.id === session.closing_reading_id);
    const collections = session.unit_of_measure === 'kg'
      ? kgCollections.filter(c => c.reading_id === session.closing_reading_id)
      : litreCollections.filter(c => c.reading_id === session.closing_reading_id);
    const sold = Number(reading?.kg_sold ?? reading?.litres_sold ?? 0);
    const sales = Number(reading?.expected_amount || 0);
    const collected = collections.reduce((sum, c) => sum + Number(c.amount || 0), 0);
    totals.sold += sold;
    totals.sales += sales;
    totals.collected += collected;
    return totals;
  }, { sold: 0, sales: 0, collected: 0 });
  const balance = completedTotals.sales - completedTotals.collected;
  const pendingSubmittedAmount = salesSubmissions.filter(row => row.status === 'pending').reduce((sum,row) => sum + Number(row.total_collected || 0),0);
  const unaccountedAfterPending = balance - pendingSubmittedAmount;
  const pendingBalanceLabel = unaccountedAfterPending > 0.009 ? `Still to balance ${formatMoney(unaccountedAfterPending)}` : unaccountedAfterPending < -0.009 ? `Over by ${formatMoney(Math.abs(unaccountedAfterPending))}` : 'Balanced after pending reports';
  const collectableReadings = completed.flatMap(session => {
    const reading = session.unit_of_measure === 'kg'
      ? kgReadings.find(r => r.id === session.closing_reading_id && r.status === 'approved')
      : litreReadings.find(r => r.id === session.closing_reading_id && r.status === 'approved');
    if (!reading || !openShift?.id || reading.cash_shift_id !== openShift.id) return [];
    const rows = session.unit_of_measure === 'kg' ? kgCollections : litreCollections;
    const collected = rows.filter(row => row.reading_id === reading.id).reduce((sum, row) => sum + Number(row.amount || 0), 0);
    return [{ session, reading, collected, remaining: Number(reading.expected_amount || 0) - collected }];
  }).filter(item => item.remaining > 0.009 && !salesSubmissions.some(sub => sub.reading_id === item.reading.id && ['pending','approved'].includes(sub.status)));
  const closingReading = liveSession?.closing_reading_id
    ? (liveSession.unit_of_measure === 'kg'
      ? kgReadings.find(r => r.id === liveSession.closing_reading_id)
      : litreReadings.find(r => r.id === liveSession.closing_reading_id))
    : null;
  const canSubmitClosing = liveSession?.status === 'active'
    || (liveSession?.status === 'closing_pending' && closingReading?.status === 'rejected');

  async function openCashierShift(event) {
    event.preventDefault();
    if (!stationId || !me?.user?.id || openingFloat === '' || Number(openingFloat) < 0) return;
    setBusy(true); setActionError(''); setNotice('');
    try {
      await apiRequest('/controls/cash-shifts/open', {
        token, method: 'POST',
        body: { stationId, cashierUserId: me.user.id, openingFloat: Number(openingFloat), idempotencyKey: crypto.randomUUID() }
      });
      setNotice('Your cashier shift is open. You can now select a pump and claim an available nozzle.');
      await onRefresh?.();
    } catch (e) {
      setActionError(e.message || 'Unable to open your cashier shift. Refresh to confirm whether the shift was created.');
    } finally { setBusy(false); }
  }

  async function claimNozzle(event) {
    event.preventDefault();
    if (!ownAttendance?.id) { setActionError('Check in before selecting a pump or claiming a nozzle.'); return; }
    if (!openShift?.id || !selectedNozzle || openingMeter === '') return;
    setBusy(true); setActionError(''); setNotice('');
    try {
      const result = await apiRequest('/operations/nozzle-sessions/claim', {
        token, method: 'POST',
        body: { stationId, cashShiftId: openShift.id, nozzleId, openingMeter: Number(openingMeter), notes }
      });
      setNotice('Nozzle reserved. Your opening meter reading has been submitted to the Branch Manager.');
      setOpeningMeter(''); setNotes(''); setNozzleId(''); setPumpId('');
      await Promise.all([loadSessions(), loadOutstandingIssues()]);
      await onRefresh?.();
    } catch (e) {
      setActionError(e.message || 'Unable to reserve this nozzle.');
    } finally { setBusy(false); }
  }

  async function checkout(event) {
    event.preventDefault();
    if (ownAttendance?.id) { setActionError('Check out from attendance before entering the closing meter reading.'); return; }
    if (!liveSession || liveSession.status !== 'active' || closingMeter === '') return;
    setBusy(true); setActionError(''); setNotice('');
    try {
      await apiRequest(`/operations/nozzle-sessions/${liveSession.id}/checkout`, {
        token, method: 'POST',
        body: { stationId, currentMeter: Number(closingMeter), notes }
      });
      setNotice('Closing meter submitted. Your nozzle remains reserved until the Branch Manager approves checkout.');
      setClosingMeter(''); setNotes('');
      await loadSessions();
      await onRefresh?.();
    } catch (e) {
      setActionError(e.message || 'Unable to submit your closing meter.');
    } finally { setBusy(false); }
  }


  async function clockAttendance(action) {
    if (!stationId || !token || busy) return;
    setBusy(true); setActionError(''); setNotice('');
    try {
      const result = await apiRequest(`/attendance/${action}`, { token, method: 'POST', body: { stationId } });
      setNotice(result?.message || (action === 'clock-in' ? 'Attendance check-in recorded.' : 'Attendance checkout recorded. You may now submit your closing meter reading.'));
      await loadOutstandingIssues();
      await onRefresh?.();
    } catch (e) { setActionError(e.message || 'Unable to update attendance.'); }
    finally { setBusy(false); }
  }

  async function recordCollection(event) {
    event.preventDefault();
    if (!stationId || !collection.readingId || !openShift?.id) return;
    const selected = collectableReadings.find(item => item.reading.id === collection.readingId);
    if (!selected) { setActionError('Choose one of your approved closing readings.'); return; }
    const cashAmount = Number(collection.cashAmount || 0);
    const posAmount = Number(collection.posAmount || 0);
    const bankTransferAmount = Number(collection.bankTransferAmount || 0);
    const otherAmount = Number(collection.otherAmount || 0);
    if (cashAmount > 0 && !collection.cashRecipientUserId) { setActionError('Select who receives the physical cash.'); return; }
    setBusy(true); setActionError(''); setNotice('');
    try {
      const result = await apiRequest('/operations/attendant-sales-submissions', {
        token, method: 'POST',
        body: { stationId, readingId: collection.readingId, unit: selected.session.unit_of_measure,
          cashAmount, posAmount, bankTransferAmount, otherAmount,
          cashRecipientUserId: cashAmount > 0 ? collection.cashRecipientUserId : null,
          notes: collection.notes, idempotencyKey: crypto.randomUUID() }
      });
      setNotice(`Sales report submitted to your Branch Manager for approval. Total submitted: ${formatMoney(result.total_collected)}. ${cashAmount > 0 ? 'The named cash recipient must separately confirm receipt.' : ''}`);
      setCollection({ readingId: '', cashAmount: '', posAmount: '', bankTransferAmount: '', otherAmount: '', cashRecipientUserId: '', notes: '' });
      await Promise.all([loadSalesSubmissions(), loadSessions(), loadOutstandingIssues(), onRefresh?.()]);
    } catch (e) { setActionError(e.message || 'Unable to submit your sales report.'); }
    finally { setBusy(false); }
  }

  const statusLabel = status => ({
    opening_pending: 'Opening awaiting approval',
    active: 'You are operating this nozzle',
    closing_pending: 'Checkout awaiting approval',
    completed: 'Checkout approved',
    opening_rejected: 'Opening rejected'
  }[status] || status);

  return <>
    <SectionHeader
      eyebrow="ATTENDANT WORKSPACE"
      title="My pump & nozzle"
      description="Choose your nozzle, submit your meter readings and track your sales."
      action={<button className="btn btn-outline" type="button" onClick={async () => { await Promise.all([loadSessions(), loadOutstandingIssues()]); await onRefresh?.(); }} disabled={refreshing || loadingSessions}>
        <RefreshCw size={16}/> {loadingSessions || refreshing ? 'Refreshing…' : 'Refresh'}
      </button>}
    />
    <section className="identity-summary-card">
      <div className="identity-summary-main">
        <span className="identity-summary-role">Attendant</span>
        <h2>{displayName}</h2>
        <p>{companyName}</p>
        <p className="identity-summary-location">{station?.name || 'Assigned station'}</p>
      </div>
      <div className="identity-summary-assignment">
        <span>Cashier shift</span>
        <strong>{openShift ? 'Open' : 'Not open'}</strong>
        {openShift && <small>Started {openShift.opened_at ? new Date(openShift.opened_at).toLocaleString() : 'for this work period'}</small>}
      </div>
    </section>

    {(error || actionError) && <Notice type="error">{actionError || error}</Notice>}
    {notice && <Notice type="success">{notice}</Notice>}

    <section className="content-card">
      <div className="card-heading"><Clock3/><div><h2>Attendance</h2><p>Check in before selecting a pump. Check out before entering the closing meter reading.</p></div></div>
      <div className="tabs-row">
        <span className={`status-badge ${ownAttendance ? 'status-approved' : 'status-pending'}`}>{ownAttendance ? `Checked in · ${new Date(ownAttendance.clock_in_at).toLocaleString()}` : 'Not checked in'}</span>
        <button type="button" className="btn btn-primary" disabled={busy || !!ownAttendance} onClick={() => clockAttendance('clock-in')}>Check in</button>
        <button type="button" className="btn btn-outline" disabled={busy || !ownAttendance || liveSession?.status === 'opening_pending'} onClick={() => clockAttendance('clock-out')}>Check out</button>
      </div>
      {!ownAttendance && <Notice type="info">You must check in before the pump and nozzle selector is enabled.</Notice>}
    </section>

    {(outstandingIssues.attendance?.length || outstandingIssues.nozzleSessions?.length || outstandingIssues.salesSubmissions?.length || outstandingIssues.cashHandovers?.length) > 0 && <section className="content-card">
      <div className="card-heading"><Activity/><div><h2>Outstanding shift issues</h2><p>Resolve these previous records before starting another shift. Manager exceptions cannot clear nozzle, sales or cash obligations.</p></div></div>
      {outstandingIssues.attendance?.map(row => <Notice key={`attendance-${row.id}`} type="warning">Previous attendance {row.approval_status === 'rejected' ? 'was rejected and requires correction' : 'is awaiting manager review'} · {new Date(row.clock_out_at).toLocaleString()} · {row.review_note || row.correction_note || 'Ask your Branch Manager to review it.'}</Notice>)}
      {outstandingIssues.nozzleSessions?.map(row => <Notice key={`nozzle-${row.id}`} type="warning">{row.pump_name||'Pump'} · {row.nozzle_name||`Nozzle ${row.nozzle_id.slice(0,8)}`} session is {row.status.replaceAll('_',' ')}. The nozzle remains reserved until the required meter review is completed.</Notice>)}
      {outstandingIssues.salesSubmissions?.map(row => <Notice key={`sales-${row.id}`} type="warning">Sales report {row.id.slice(0,8)} is {row.status}. Expected {formatMoney(row.expected_sales)} · submitted {formatMoney(row.total_collected)} · difference {formatMoney(row.sales_variance)}. Resolve with your Branch Manager.</Notice>)}
      {outstandingIssues.cashHandovers?.map(row => <Notice key={`cash-${row.id}`} type="warning">Cash handover {row.reference || row.id.slice(0,8)} to {row.to_name || 'the named recipient'} for {formatMoney(row.amount)} is {row.status.replaceAll('_',' ')}. Recipient confirmation or dispute resolution is required.</Notice>)}
    </section>}

    {liveSession ? <section className="content-card">
      <div className="card-heading"><Fuel/><div><h2>Your current nozzle</h2><p>{liveSession.status === 'opening_pending' ? 'Your opening reading is with the manager.' : liveSession.status === 'active' ? 'Your opening reading was approved. You may operate this nozzle.' : 'Your closing reading is with the manager. Do not leave this nozzle until checkout is approved.'}</p></div></div>
      <div className="snapshot-inline-grid">
        <div><b>{pumps.find(p => p.id === nozzles.find(n => n.id === liveSession.nozzle_id)?.pump_id)?.name || 'Pump'}</b><small>Pump</small></div>
        <div><b>{nozzles.find(n => n.id === liveSession.nozzle_id)?.name || 'Nozzle'}</b><small>Nozzle</small></div>
        <div><b>{liveSession.unit_of_measure === 'kg' ? 'Kilograms' : 'Litres'}</b><small>Meter unit</small></div>
        <div><b>{statusLabel(liveSession.status)}</b><small>Session status</small></div>
      </div>
      {canSubmitClosing && <form className="inline-form" onSubmit={checkout}>
        {closingReading?.status === 'rejected' && <Notice type="warning">The manager rejected your previous closing reading. Correct the meter entry and resubmit. Your nozzle is still reserved.</Notice>}
        <div><label>Closing meter reading ({liveSession.unit_of_measure === 'kg' ? 'kg' : 'litres'})</label><input required type="number" min="0" step="0.001" value={closingMeter} onChange={e => setClosingMeter(e.target.value)} placeholder="Enter the current totalizer reading"/></div>
        <div><label>Notes (optional)</label><input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Checkout note"/></div>
        <button className="btn btn-primary" disabled={busy || !openShift || !!ownAttendance}> {busy ? 'Submitting…' : closingReading?.status === 'rejected' ? 'Resubmit closing meter' : 'Submit closing meter'}</button>
      </form>}
      {liveSession.status === 'opening_pending' && <Notice type="info">Please wait for the Branch Manager to approve your opening meter before dispensing fuel.</Notice>}
      {liveSession.status === 'closing_pending' && closingReading?.status !== 'rejected' && <Notice type="warning">Your nozzle is still locked. The manager must approve your closing meter before another attendant can claim it.</Notice>}
    </section> : <section className="content-card">
      <div className="card-heading"><Fuel/><div><h2>Start operating</h2><p>Choose one available pump and one nozzle. A nozzle can belong to only one attendant at a time.</p></div></div>
      {!openShift ? <form className="inline-form" onSubmit={openCashierShift}>
        <Notice type="info">Before claiming a nozzle, open your own cashier shift. This records your starting cash float; it does not assign a pump or nozzle.</Notice>
        <div><label htmlFor="attendant-opening-float">Opening cash float ({getPreferredCurrency()})</label><input id="attendant-opening-float" required type="number" min="0" step="0.01" value={openingFloat} onChange={event => setOpeningFloat(event.target.value)} /></div>
        <button className="btn btn-primary" disabled={busy || !ownAttendance || openingFloat === '' || Number(openingFloat) < 0}>{busy ? 'Opening shift…' : 'Open my cashier shift'}</button>
      </form> : <>
        <div className="attendant-fuel-tabs" role="tablist" aria-label="Fuel type">
          {fuelSections.map(section => <button key={section.id} type="button" role="tab" aria-selected={fuelType === section.id} className={`btn ${fuelType === section.id ? 'btn-primary' : 'btn-outline'}`} disabled={!ownAttendance} onClick={() => { setFuelType(section.id); setPumpId(''); setNozzleId(''); setOpeningMeter(''); }}>
            {section.label}
          </button>)}
        </div>
        <p className="report-footnote">{fuelSections.find(section => section.id === fuelType)?.description}. Choose a pump with at least one free nozzle.</p>
        {!pumpsForFuel.length || !fuelNozzles.length ? <Notice type="info">No active {fuelSections.find(section => section.id === fuelType)?.label.toLowerCase()} pumps or nozzles are configured for this station. Ask your Branch Manager to check the fuel, pump and nozzle setup.</Notice> : <form className="inline-form" onSubmit={claimNozzle}>
          <div className="attendant-pump-select">
            <label htmlFor="attendant-pump-select">1. Select pump</label>
            <select id="attendant-pump-select" required disabled={!ownAttendance} value={pumpId} onChange={e => { setPumpId(e.target.value); setNozzleId(''); }}>
              <option value="">Choose a configured pump</option>
              {pumpsForFuel.map(p => {
                const pumpNozzles = fuelNozzles.filter(n => n.pump_id === p.id);
                const freeCount = pumpNozzles.filter(n => !sessions.some(s => s.nozzle_id === n.id && liveStatuses.has(s.status))).length;
                return <option key={p.id} value={p.id} disabled={pumpNozzles.length === 0 || freeCount === 0}>
                  {pumpLabel(p)} — {pumpNozzles.length === 0 ? `No ${fuelType} nozzles configured` : freeCount === 0 ? 'Fully occupied' : `${freeCount} of ${pumpNozzles.length} nozzles available`}
                </option>;
              })}
            </select>
            <small>Only pumps configured for {fuelSections.find(section => section.id === fuelType)?.label} are listed.</small>
          </div>
          <div className="attendant-nozzle-picker">
            <label htmlFor="attendant-nozzle-select">2. Select nozzle</label>
            {!pumpId ? <p className="attendant-selection-hint">Select a pump first to see its nozzles.</p> : !selectedPumpNozzles.length ? <Notice type="warning">{pumpLabel(pumps.find(p => p.id === pumpId))} has no {fuelType} nozzles configured. Please choose another pump.</Notice> : <select
              id="attendant-nozzle-select"
              required
              disabled={!ownAttendance}
              value={nozzleId}
              onChange={e => setNozzleId(e.target.value)}
            >
              <option value="">Choose an available nozzle</option>
              {selectedPumpNozzles.map((n, index) => {
                const occupied = sessions.some(s => s.nozzle_id === n.id && liveStatuses.has(s.status));
                const label = /^nozzle\s*[ab]$/i.test(String(n.name || '')) ? n.name : (selectedPumpNozzles.length <= 2 ? `Nozzle ${index === 0 ? 'A' : 'B'}` : n.name);
                return <option key={n.id} value={n.id} disabled={occupied}>
                  {label} — {occupied ? 'Occupied' : 'Available'}
                </option>;
              })}
            </select>}
            {selectedPumpFullyOccupied && <Notice type="warning">Both/all nozzles on {pumpLabel(pumps.find(p => p.id === pumpId))} are occupied. Please select another pump with an available nozzle.</Notice>}
          </div>
          {!pumpId && pumpsForFuel.every(p => fuelNozzles.filter(n => n.pump_id === p.id).every(n => sessions.some(s => s.nozzle_id === n.id && liveStatuses.has(s.status)))) && <Notice type="warning">No {fuelSections.find(section => section.id === fuelType)?.label.toLowerCase()} pump currently has an available nozzle. Please try another fuel section or try again when a nozzle is released.</Notice>}
          <div><label>Opening meter reading ({fuelType === 'gas' ? 'kg' : 'litres'})</label><input required disabled={!ownAttendance} type="number" min="0" step="0.001" value={openingMeter} onChange={e => setOpeningMeter(e.target.value)} placeholder={`Enter current totalizer reading in ${fuelType === 'gas' ? 'kg' : 'litres'}`}/></div>
          <div><label>Notes (optional)</label><input disabled={!ownAttendance} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Opening note"/></div>
          <button className="btn btn-primary" disabled={busy || !ownAttendance || !nozzleId || !availableForPump.some(n => n.id === nozzleId)}>{busy ? 'Submitting…' : 'Claim nozzle & submit opening'}</button>
        </form>}
      </>}
    </section>}

    <div className="stat-grid">
      <div className="stat-card"><span className="stat-label">Approved litres sold</span><strong>{number(salesSummary?.litres_sold ?? 0)} L</strong><small>Completed litre nozzle sessions</small></div>
      <div className="stat-card"><span className="stat-label">Approved LPG sold</span><strong>{number(salesSummary?.kg_sold ?? 0)} kg</strong><small>Completed kilogram nozzle sessions</small></div>
      <div className="stat-card"><span className="stat-label">Total expected sales</span><strong>{formatMoney(salesSummary?.expected_sales ?? completedTotals.sales)}</strong><small>From approved closing readings</small></div>
      <div className="stat-card"><span className="stat-label">Sales balance</span><strong>{formatMoney(salesSummary?.sales_balance ?? balance)}</strong><small>Expected sales less manager-approved collections · collected {formatMoney(salesSummary?.collected_sales ?? completedTotals.collected)} · awaiting approval {formatMoney(pendingSubmittedAmount)} · {pendingBalanceLabel}</small></div>
    </div>

    <section className="content-card">
      <div className="card-heading"><Activity/><div><h2>My nozzle history</h2><p>Only approved checkout readings count toward completed sales.</p></div></div>
      {mySessions.length ? <div className="record-list">{mySessions.slice(0,8).map(session => {
        const reading = session.unit_of_measure === 'kg' ? kgReadings.find(r => r.id === session.closing_reading_id) : litreReadings.find(r => r.id === session.closing_reading_id);
        const nozzle = nozzles.find(n => n.id === session.nozzle_id);
        const pump = pumps.find(p => p.id === nozzle?.pump_id);
        return <article className="record-row" key={session.id}>
          <span className="record-icon"><Fuel size={17}/></span>
          <div className="record-main"><b>{pump?.name || 'Pump'} · {nozzle?.name || 'Nozzle'}</b><small>{new Date(session.claimed_at).toLocaleString()} · {reading ? `${number(reading.kg_sold ?? reading.litres_sold)} ${session.unit_of_measure === 'kg' ? 'kg' : 'L'} · ${formatMoney(reading.expected_amount)}` : statusLabel(session.status)}</small></div>
          <span className={`status-badge ${session.status === 'completed' ? '' : 'status-pending'}`}>{statusLabel(session.status)}</span>
        </article>;
      })}</div> : <p className="loading-line">You have not claimed a nozzle yet.</p>}
    </section>
    <section className="content-card">
      <div className="card-heading"><Wallet/><div><h2>Submit sales collections</h2><p>Enter the amount received through each payment channel. HySmart calculates expected sales from the approved meter reading and sends your report to the manager.</p></div></div>
      {!openShift?.id ? <Notice type="info">Keep your cashier shift open until the Branch Manager has reviewed your sales report.</Notice> : !collectableReadings.length ? <p className="loading-line">There are no approved checkout balances available for a new sales submission.</p> : <form className="inline-form" onSubmit={recordCollection}>
        <div><label htmlFor="attendant-collection-reading">Approved nozzle checkout</label><select id="attendant-collection-reading" required value={collection.readingId} onChange={event => setCollection(current => ({ ...current, readingId: event.target.value }))}><option value="">Select your approved checkout</option>{collectableReadings.map(item => { const nozzle = nozzles.find(n => n.id === item.session.nozzle_id); const pump = pumps.find(p => p.id === nozzle?.pump_id); return <option key={item.reading.id} value={item.reading.id}>{pump?.name || 'Pump'} · {nozzle?.name || 'Nozzle'} · {number(item.reading.kg_sold ?? item.reading.litres_sold)} {item.session.unit_of_measure === 'kg' ? 'kg' : 'L'} · expected {formatMoney(item.reading.expected_amount)}</option>; })}</select></div>
        <div><label>Cash collected ({getPreferredCurrency()})</label><input type="number" min="0" step="0.01" value={collection.cashAmount} onChange={e => setCollection(v => ({ ...v, cashAmount: e.target.value }))}/></div>
        <div><label>POS collected ({getPreferredCurrency()})</label><input type="number" min="0" step="0.01" value={collection.posAmount} onChange={e => setCollection(v => ({ ...v, posAmount: e.target.value }))}/></div>
        <div><label>Bank transfer collected ({getPreferredCurrency()})</label><input type="number" min="0" step="0.01" value={collection.bankTransferAmount} onChange={e => setCollection(v => ({ ...v, bankTransferAmount: e.target.value }))}/></div>
        <div><label>Other collected ({getPreferredCurrency()})</label><input type="number" min="0" step="0.01" value={collection.otherAmount} onChange={e => setCollection(v => ({ ...v, otherAmount: e.target.value }))}/></div>
        {Number(collection.cashAmount) > 0 && <div><label>Who receives the physical cash?</label><select required value={collection.cashRecipientUserId} onChange={e => setCollection(v => ({ ...v, cashRecipientUserId: e.target.value }))}><option value="">Select authorized recipient</option>{cashRecipients.map(person => <option key={person.user_id} value={person.user_id}>{person.label}</option>)}</select><small className="report-footnote">The recipient must independently acknowledge or dispute the handover in Cash handovers.</small></div>}
        <div className="form-wide"><label>Notes (optional)</label><input maxLength="1000" value={collection.notes} onChange={e => setCollection(v => ({ ...v, notes: e.target.value }))} placeholder="Collection details or supporting reference"/></div>
        <div className="form-wide"><b>Total submitted: {formatMoney(Number(collection.cashAmount || 0) + Number(collection.posAmount || 0) + Number(collection.bankTransferAmount || 0) + Number(collection.otherAmount || 0))}</b></div>
        <button className="btn btn-primary" disabled={busy || !collection.readingId}>{busy ? 'Submitting…' : 'Submit sales report for manager approval'}</button>
      </form>}
      {salesSubmissions.length > 0 && <div className="table-wrap"><table className="data-table"><thead><tr><th>Submitted</th><th>Meter sales</th><th>Expected</th><th>Cash</th><th>POS</th><th>Bank transfer</th><th>Total collected</th><th>Difference</th><th>Cash recipient</th><th>Cash handover</th><th>Status</th></tr></thead><tbody>{salesSubmissions.slice(0,10).map(row => <tr key={row.id}><td>{new Date(row.submitted_at).toLocaleString()}</td><td>{number(row.expected_quantity)} {row.unit_of_measure === 'kg' ? 'kg' : 'L'}</td><td>{formatMoney(row.expected_sales)}</td><td>{formatMoney(row.cash_amount)}</td><td>{formatMoney(row.pos_amount)}</td><td>{formatMoney(row.bank_transfer_amount)}</td><td>{formatMoney(row.total_collected)}</td><td>{Number(row.sales_variance) < -0.009 ? `Short by ${formatMoney(Math.abs(Number(row.sales_variance)))}` : Number(row.sales_variance) > 0.009 ? `Over by ${formatMoney(Number(row.sales_variance))}` : 'Balanced'}</td><td>{row.cash_recipient_name || '—'}</td><td>{row.cash_handover_status ? row.cash_handover_status.replaceAll('_',' ') : '—'}</td><td><span className={`status-badge ${row.status === 'approved' ? 'status-approved' : row.status === 'rejected' ? 'status-pending' : ''}`}>{row.status}</span>{row.review_note && <small className="table-subline">{row.review_note}</small>}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="content-card">
      <div className="card-heading"><Wallet/><div><h2>Need help?</h2><p>Your Branch Manager reviews opening and closing readings. A rejected closing reading keeps the nozzle reserved until you submit a corrected checkout.</p></div></div>
      <p className="report-footnote"><Clock3 size={15}/> Cashier shift closing and nozzle checkout are separate processes. Completing this nozzle session does not close your cashier shift.</p>
    </section>
  </>;
}
