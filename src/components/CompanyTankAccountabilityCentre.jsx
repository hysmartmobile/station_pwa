import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import Notice from './Notice';

const number = value => value == null ? 'Not recorded' : Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
const dateTime = value => value ? new Date(value).toLocaleString() : 'Not recorded';
const unit = value => value === 'kg' ? 'kg' : 'L';
const money = (value, currency = 'NGN') => value == null ? 'Cost unavailable' : Number(value).toLocaleString(undefined, { style: 'currency', currency, maximumFractionDigits: 2 });

export default function CompanyTankAccountabilityCentre({ token, compact = false }) {
  const [data, setData] = useState(null);
  const [managerQueries, setManagerQueries] = useState([]);
  const [queryError, setQueryError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const result = await apiRequest('/companies/tank-accountability', { token });
      // The API client unwraps { data }, but a stale/misrouted backend can still
      // return an empty body or null. Never commit an invalid payload to state:
      // the render path below relies on a real report object.
      if (!result || typeof result !== 'object' || Array.isArray(result)) {
        const invalidResponse = new Error('The tank accountability service returned an empty or invalid report. Please retry. If this continues, the backend deployment may be out of date.');
        invalidResponse.code = 'INVALID_TANK_ACCOUNTABILITY_RESPONSE';
        throw invalidResponse;
      }
      setData(result);
      setError('');
      try {
        const queryResult = await apiRequest('/management-queries', { token });
        setManagerQueries(Array.isArray(queryResult) ? queryResult : queryResult?.data || []);
        setQueryError('');
      } catch (queryFailure) {
        setQueryError(queryFailure.message || 'Formal manager queries could not be loaded.');
      }
    } catch (e) {
      const message = e?.status === 404
        ? 'The tank accountability API endpoint is not available on the connected backend. Deploy the matching HySmart Station backend version, then retry. Your existing report data has been retained if available.'
        : (e.message || 'Tank accountability could not be loaded.');
      setError(message);
    } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!token) return undefined;
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [token, load]);

  const branches = data?.branches || [];
  const tanks = useMemo(() => branches.flatMap(branch => (branch.tanks || []).map(tank => ({ ...tank, branchName: branch.name, branchId: branch.id }))), [branches]);
  const pendingReviews = useMemo(() => (data?.pendingDeliveryReviews || []).map(review => ({ ...review, branchId: review.station_id, branchName: review.branchName || 'Branch', tankName: review.tankName || 'Tank' })), [data]);
  const unresolvedQueries = useMemo(() => managerQueries.filter(query => query.status !== 'resolved'), [managerQueries]);
  const totals = data?.totals || {};
  const currency = data?.currency || 'NGN';
  const sold = tanks.reduce((acc, tank) => { const key = tank.unitOfMeasure === 'kg' ? 'kg' : 'litres'; acc[key] += Number(tank.soldTodayUnits || 0); return acc; }, { litres: 0, kg: 0 });
  const received = tanks.reduce((acc, tank) => { const key = tank.unitOfMeasure === 'kg' ? 'kg' : 'litres'; acc[key] += Number(tank.receivedTodayUnits || 0); return acc; }, { litres: 0, kg: 0 });
  const periodTotals = tanks.reduce((acc, tank) => { const key = tank.unitOfMeasure === 'kg' ? 'kg' : 'litres'; acc.weekUnits[key] += Number(tank.soldWeekUnits || 0); acc.monthUnits[key] += Number(tank.soldMonthUnits || 0); acc.todayAmount += Number(tank.salesTodayAmount || 0); acc.weekAmount += Number(tank.salesWeekAmount || 0); acc.monthAmount += Number(tank.salesMonthAmount || 0); if (tank.remainingStockCost != null) acc.valuedStock += Number(tank.remainingStockCost); else acc.unvaluedTanks += 1; return acc; }, { weekUnits: { litres: 0, kg: 0 }, monthUnits: { litres: 0, kg: 0 }, todayAmount: 0, weekAmount: 0, monthAmount: 0, valuedStock: 0, unvaluedTanks: 0 });

  async function submitGaugeReview(branchId, reviewId, approve) {
    const note = String(notes[reviewId] || '').trim();
    if (note.length < 5) { setError('Enter a review explanation of at least five characters before approving or rejecting a delivery gauge.'); return; }
    setBusyId(reviewId); setError(''); setNotice('');
    try {
      await apiRequest(`/operations/deliveries/gauge-reviews/${reviewId}/review`, {
        token, method: 'POST', body: { stationId: branchId, approve, note },
      });
      setNotice(approve ? 'Delivery gauge approved. The approved quantity can now enter official stock calculations.' : 'Delivery gauge rejected. The delivery remains excluded from official stock until corrected and resubmitted.');
      setNotes(current => ({ ...current, [reviewId]: '' }));
      await load();
    } catch (e) { setError(e.message || 'The delivery gauge review could not be completed.'); }
    finally { setBusyId(''); }
  }

  return <section className={`content-card company-tank-accountability${compact ? ' company-tank-accountability-compact' : ''}`} id="company-tank-accountability">
    <div className="card-heading">
      <Activity />
      <div><h2>Company Tank & Fuel Accountability Centre</h2><p>Company-wide visibility of each branch tank, deliveries, approved sales, remaining stock, physical checks, ATG telemetry and decisions requiring leadership review.</p></div>
      <button className="btn btn-outline" type="button" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button>
    </div>
    {error && <Notice type="error">{error}</Notice>}
    {notice && <Notice type="success">{notice}</Notice>}
    {loading && !data ? <p className="loading-line">Loading company tank records and pending decisions…</p> : error && !data ? <div className="empty-state tank-accountability-load-error" role="alert"><p>{error}</p><button className="btn btn-outline" type="button" onClick={load} disabled={loading}><RefreshCw size={15}/> Retry loading report</button></div> : data ? <>
      <div className="owner-approval-counts tank-accountability-counts">
        <div><b>{number(totals.tanks || 0)}</b><small>Active tanks</small></div>
        <div><b>{number(pendingReviews.length)}</b><small>Delivery gauges awaiting decision</small></div>
        <div><b>{number(totals.varianceTanks || 0)}</b><small>Book / physical variances</small></div>
        <div><b>{number(totals.missingPhysicalChecks || 0)}</b><small>No physical check recorded</small></div>
        <div><b>{number(totals.staleAtgReadings || 0)}</b><small>Stale ATG readings</small></div>
        <div><b>{number(unresolvedQueries.length)}</b><small>Open manager queries</small></div>
      </div>
      <div className="tank-accountability-totals">
        <div><small>Fuel received today</small><b>{number(received.litres)} L</b><span>LPG: {number(received.kg)} kg</span></div>
        <div><small>Approved fuel sold today</small><b>{number(sold.litres)} L</b><span>LPG: {number(sold.kg)} kg · expected value {money(periodTotals.todayAmount, currency)}</span></div>
        <div><small>Approved meter sales this week</small><b>{number(periodTotals.weekUnits.litres)} L</b><span>LPG: {number(periodTotals.weekUnits.kg)} kg · expected value {money(periodTotals.weekAmount, currency)}</span></div>
        <div><small>Approved meter sales this month</small><b>{number(periodTotals.monthUnits.litres)} L</b><span>LPG: {number(periodTotals.monthUnits.kg)} kg · expected value {money(periodTotals.monthAmount, currency)}</span></div>
        <div><small>Estimated value of remaining stock</small><b>{periodTotals.unvaluedTanks ? `Partial: ${money(periodTotals.valuedStock, currency)}` : money(periodTotals.valuedStock, currency)}</b><span>{periodTotals.unvaluedTanks ? `${periodTotals.unvaluedTanks} tank(s) lack a complete opening-cost basis` : 'Weighted-average recorded acquisition cost'}</span></div>
        <div><small>Branch coverage</small><b>{number(branches.length)}</b><span>Branches included in this company view</span></div>
      </div>

      <section className="tank-gauge-review-queue" aria-labelledby="tank-gauge-review-heading">
        <div className="tank-accountability-subheading"><div><h3 id="tank-gauge-review-heading">Pending delivery-gauge decisions</h3><p>Review the expected stock, measured stock and variance. A written reason is required for approval and rejection.</p></div><span className="status-badge status-pending">{pendingReviews.length} pending</span></div>
        {pendingReviews.length ? pendingReviews.map(review => <article className="tank-gauge-review" key={review.id}>
          <div className="tank-gauge-review-heading"><ShieldAlert size={18}/><div><b>{review.branchName} · {review.tankName}</b><small>{review.unit_of_measure === 'kg' ? 'LPG / kg' : 'Fuel / litres'} · submitted by {review.submittedByName || 'Manager'} · {dateTime(review.submitted_at)}</small></div><span className="status-badge status-pending">Pending</span></div>
          <div className="tank-gauge-review-values"><span>Expected after delivery <b>{number(review.expected_stock_units)} {unit(review.unit_of_measure)}</b></span><span>Manager physical measurement <b>{number(review.measured_stock_units)} {unit(review.unit_of_measure)}</b></span><span>Difference <b>{number(review.variance_units)} {unit(review.unit_of_measure)}</b></span><span>Estimated difference value <b>{money(review.varianceValue, currency)}</b></span><span>Delivered quantity <b>{number(review.deliveredQuantityUnits)} {unit(review.unit_of_measure)}</b></span><span>Unit acquisition cost <b>{money(review.unitCostPerUnit, currency)}</b></span><span>Measurement method <b>{review.measurement_method || 'Not specified'}</b></span><span>Supplier / reference <b>{review.supplierName || 'Not recorded'} · {review.deliveryReference || 'No reference'}</b></span></div>
          <p>{review.submission_notes || 'No manager explanation was supplied.'}</p>
          <p className="report-footnote">A positive difference means the measured quantity is above the calculated quantity; a negative difference means it is below. This is a stock variance, not a conclusion about misconduct. Review supporting evidence and timing before deciding.</p>
          <label htmlFor={`gauge-review-note-${review.id}`}>Mandatory review reason</label>
          <textarea id={`gauge-review-note-${review.id}`} rows="2" maxLength="1000" value={notes[review.id] || ''} onChange={event => setNotes(current => ({ ...current, [review.id]: event.target.value }))} placeholder="Explain the evidence checked and why you are approving or rejecting this gauge." />
          <div className="tank-gauge-review-actions"><button className="btn btn-primary" type="button" disabled={busyId === review.id || String(notes[review.id] || '').trim().length < 5} onClick={() => submitGaugeReview(review.branchId, review.id, true)}><CheckCircle2 size={15}/> Approve gauge</button><button className="btn btn-outline" type="button" disabled={busyId === review.id || String(notes[review.id] || '').trim().length < 5} onClick={() => submitGaugeReview(review.branchId, review.id, false)}><AlertTriangle size={15}/> Reject with reason</button></div>
        </article>) : <p className="loading-line">No pending delivery-gauge decisions. New submissions requiring leadership review will appear here.</p>}
      </section>

      <section className="tank-manager-query-summary">
        <div className="tank-accountability-subheading"><div><h3>Branch accountability queries</h3><p>Track manager explanations, clarification requests and unresolved issues across the company.</p></div><Link className="text-btn" to="/management-queries">Open query register →</Link></div>
        {queryError ? <Notice type="warning">{queryError} Open the formal query register to retry.</Notice> : unresolvedQueries.length ? <div className="record-list">{unresolvedQueries.slice(0, 6).map(query => <div className="record-item" key={query.id}><div><b>{query.branchName || 'Branch'} · {query.subject || 'Management query'}</b><small>{query.managerName ? `Assigned manager: ${query.managerName} · ` : ''}Opened {dateTime(query.created_at)} · Updated {dateTime(query.updated_at || query.created_at)}</small></div><span className="status-badge status-pending">{String(query.status || 'open').replaceAll('_', ' ')}</span></div>)}</div> : <p className="loading-line">No unresolved formal manager queries. New queries and manager responses will appear here.</p>}
      </section>

      <section className="tank-accountability-branch-list">
        <div className="tank-accountability-subheading"><div><h3>Branch-by-branch tank position</h3><p>Book stock and physical measurements are separate values. Weekly/monthly sales use approved meter records only. Remaining-stock valuation is indicative weighted-average acquisition cost, not audited profit. ATG telemetry does not silently change accounting stock.</p></div></div>
        {!branches.length ? <p className="loading-line">No branches were returned for this company. Check the active company membership and branch configuration.</p> : branches.map(branch => <section className="tank-accountability-branch" key={branch.id}>
          <div className="tank-accountability-branch-heading"><div><h3>{branch.name}</h3><small>{branch.address || 'Branch address not recorded'} · {branch.status}</small></div><Link className="text-btn" to={`/management-queries?stationId=${encodeURIComponent(branch.id)}&subject=${encodeURIComponent(`Tank accountability review: ${branch.name}`)}&details=${encodeURIComponent(`Please confirm the current stock position and submit supporting physical gauge evidence for this branch. Explain any missing readings, variances or ATG issues and provide a correction where required.`)}`}>Query branch manager <Send size={13}/></Link></div>
          {!branch.tanks?.length ? <p className="muted-text">No active tanks configured for this branch. This is a configuration exception that needs follow-up.</p> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Tank / product</th><th>Configured opening stock</th><th>Book stock</th><th>Received today</th><th>Sold today</th><th>Sold this week</th><th>Sold this month</th><th>Expected sales value (week / month)</th><th>Estimated remaining stock cost</th><th>Physical gauge</th><th>ATG reading</th><th>Difference</th><th>Status / action</th></tr></thead><tbody>
            {branch.tanks.map(tank => <tr key={tank.id}>
              <td><b>{tank.name}</b><small className="table-subline">{tank.productName || 'Product not linked'} · {unit(tank.unitOfMeasure)}{tank.capacityUnits == null ? '' : ` · Capacity ${number(tank.capacityUnits)}`}</small></td>
              <td>{number(tank.openingStockUnits)} {tank.openingStockUnits == null ? '' : unit(tank.unitOfMeasure)}</td>
              <td><b>{number(tank.bookStockUnits)} {tank.bookStockUnits == null ? '' : unit(tank.unitOfMeasure)}</b></td>
              <td>{number(tank.receivedTodayUnits)} {unit(tank.unitOfMeasure)}<small className="table-subline">Recorded deliveries today</small><small className="table-subline">{tank.latestDelivery ? `Latest: ${tank.latestDelivery.supplier_name || 'Supplier not recorded'} · ${dateTime(tank.latestDelivery.delivered_at)}` : 'No delivery recorded'}</small></td>
              <td>{number(tank.soldTodayUnits)} {unit(tank.unitOfMeasure)}<small className="table-subline">Approved meter sales</small></td>
              <td>{number(tank.soldWeekUnits)} {unit(tank.unitOfMeasure)}</td>
              <td>{number(tank.soldMonthUnits)} {unit(tank.unitOfMeasure)}</td>
              <td>{money(tank.salesWeekAmount, currency)}<small className="table-subline">Month: {money(tank.salesMonthAmount, currency)}</small></td>
              <td>{money(tank.remainingStockCost, currency)}<small className="table-subline">{tank.weightedUnitCost == null ? 'Missing cost basis' : `${money(tank.weightedUnitCost, currency)} per ${unit(tank.unitOfMeasure)}`}</small></td>
              <td>{tank.physicalCheck ? <><b>{number(tank.physicalCheck.measuredStockUnits)} {unit(tank.unitOfMeasure)}</b><small className="table-subline">{dateTime(tank.physicalCheck.measuredAt)} · {tank.physicalCheck.measurementMethod} · {tank.physicalCheck.source === 'delivery_gauge' ? `Delivery gauge (${tank.physicalCheck.reviewStatus})${tank.physicalCheck.reviewedAt ? ` · reviewed ${dateTime(tank.physicalCheck.reviewedAt)}` : ''}` : 'Physical check'}</small></> : <span className="status-badge status-pending">No physical check</span>}</td>
              <td>{tank.atgReading ? <><b>{number(tank.atgReading.tankLevelUnits)} {unit(tank.unitOfMeasure)}</b><small className="table-subline">{dateTime(tank.atgReading.observedAt)} · {tank.atgReading.quality} · {tank.atgReading.isFresh ? 'Recent' : 'Stale'}{tank.atgReading.waterLevelMm == null ? '' : ` · Water ${number(tank.atgReading.waterLevelMm)} mm`}</small></> : <span className="muted-text">No ATG reading</span>}</td>
              <td>{tank.physicalVarianceUnits == null ? 'Not comparable' : <><b>{tank.physicalVarianceUnits > 0 ? 'Measured surplus ' : tank.physicalVarianceUnits < 0 ? 'Measured shortage ' : 'Balanced '}{number(tank.physicalVarianceUnits)} {unit(tank.unitOfMeasure)}</b><small className="table-subline">Estimated value: {money(tank.physicalVarianceValue, currency)} · measured minus book at check time</small></>}</td>
              <td><span className={`status-badge ${tank.stockStatus === 'visible' ? '' : 'status-pending'}`}>{tank.stockStatus === 'variance' ? 'Variance' : tank.stockStatus === 'atg_stale' ? 'ATG stale' : tank.stockStatus === 'measurement_missing' ? 'Physical check missing' : 'Visible'}</span>{tank.stockStatus !== 'visible' && <small className="table-subline"><Link to={`/management-queries?stationId=${encodeURIComponent(branch.id)}&subject=${encodeURIComponent(`Tank accountability: ${tank.name}`)}&details=${encodeURIComponent(`Please investigate ${tank.name} (${unit(tank.unitOfMeasure)}) at ${branch.name}. Book stock at measurement: ${number(tank.physicalBookStockUnits)}. Current book stock: ${number(tank.bookStockUnits)}. Physical gauge: ${number(tank.physicalCheck?.measuredStockUnits)}. ATG: ${number(tank.atgReading?.tankLevelUnits)}. Difference: ${number(tank.physicalVarianceUnits)}. Please provide the current physical measurement, supporting evidence and explanation for any discrepancy.`)}`}>Query manager →</Link></small>}</td>
            </tr>)}
          </tbody></table></div>}
        </section>)}
      </section>
      <p className="report-footnote">Received today means recorded delivery quantities; pending delivery-gauge quantities remain excluded from official book stock. Updated {dateTime(data.generatedAt)}. Book stock uses approved deliveries, approved meter sales and stock movements. Physical checks and ATG telemetry are separate measurements; neither silently changes accounting stock. A missing measurement is never presented as zero.</p>
      <div className="tank-accountability-links"><Link to="/management-queries">Open formal manager queries →</Link><Link to="/inventory">Open delivery and inventory records →</Link><Link to="/reports">Open company financial reports →</Link></div>
    </> : null}
  </section>;
}
