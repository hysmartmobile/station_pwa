import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Copy, Cpu, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import Notice from './Notice';
import { apiRequest } from '../lib/api';

const providers = [
  ['veeder_root', 'Veeder-Root'], ['opw', 'OPW SiteSentinel'],
  ['franklin_fueling', 'Franklin Fueling Systems'], ['incon', 'INCON'], ['other', 'Other / gateway'],
];
const fmt = (value, digits = 2) => value == null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });
const time = (value) => value ? new Date(value).toLocaleString() : 'Never';
const fresh = (value) => value && Date.now() - new Date(value).getTime() <= 15 * 60_000;

export default function AtgIntegrationPanel({ stationId, tanks = [], token }) {
  const [data, setData] = useState({ devices: [], readings: [], permissions: { canManage: false } });
  const [form, setForm] = useState({ tankId: '', provider: 'other', model: '', externalDeviceId: '', serialNumber: '' });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [newCredential, setNewCredential] = useState(null);

  const load = useCallback(async () => {
    if (!stationId || !token) return;
    setLoading(true);
    try { setData(await apiRequest(`/atg?stationId=${encodeURIComponent(stationId)}`, { token })); setError(''); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [stationId, token]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!stationId || !token) return undefined;
    // Jitter device-status polling across clients to avoid synchronized bursts.
    const timer = window.setInterval(load, 45_000 + Math.floor(Math.random() * 15_000));
    return () => window.clearInterval(timer);
  }, [stationId, token, load]);

  const tankById = useMemo(() => new Map(tanks.map(t => [t.id, t])), [tanks]);
  const latestByTank = useMemo(() => {
    const map = new Map();
    for (const reading of data.readings || []) if (!map.has(reading.tank_id)) map.set(reading.tank_id, reading);
    return map;
  }, [data.readings]);

  async function register(e) {
    e.preventDefault(); setBusy(true); setError(''); setNotice(''); setNewCredential(null);
    try {
      const result = await apiRequest('/atg', { token, method: 'POST', body: { stationId, ...form, adapterProtocol: 'hysmart_json_v1' } });
      setNewCredential(result); setNotice('Tank-gauge device registered. Copy its credential now; it cannot be displayed again.');
      setForm({ tankId: '', provider: 'other', model: '', externalDeviceId: '', serialNumber: '' }); await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function setStatus(device, status) {
    setError(''); setNotice('');
    try { await apiRequest(`/atg/${device.id}/status`, { token, method: 'PATCH', body: { stationId, status } }); setNotice(`Device ${status === 'active' ? 'enabled' : 'disabled'}.`); await load(); }
    catch (e) { setError(e.message); }
  }
  async function copy(value) {
    try { await navigator.clipboard.writeText(value); setNotice('Copied to clipboard.'); }
    catch { setNotice('Clipboard access is unavailable. Select and copy the credential manually.'); }
  }

  if (!stationId) return null;
  return <section className="content-card atg-integration-panel">
    <div className="card-heading"><Activity/><div><h2>Universal tank-gauge integration</h2><p>Connect compatible electronic gauges through a manufacturer adapter or site gateway. Device readings are telemetry and never silently alter stock, sales or accounting records.</p></div><button className="btn btn-outline" type="button" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {error && <Notice type="error">{error}</Notice>}{notice && <Notice type="success">{notice}</Notice>}
    {newCredential && <div className="notice notice-warning" role="status"><b>Save this device credential now — it is shown only once.</b><p>Send it securely to the site gateway administrator. Never place it in frontend code or a public repository.</p><label>Device credential</label><div className="inline-form"><input readOnly value={newCredential.deviceKey}/><button className="btn" type="button" onClick={() => copy(newCredential.deviceKey)}><Copy size={14}/> Copy key</button></div><label>Ingestion endpoint</label><input readOnly value={newCredential.ingestPath || '/api/integrations/atg/ingest'}/><label>Protocol</label><code>HySmart JSON v1 · HTTPS POST · Authorization: Bearer DEVICE_CREDENTIAL</code><button className="btn btn-outline" type="button" onClick={() => setNewCredential(null)}>I have saved the credential</button></div>}
    {data.permissions?.canManage && <form className="inline-form" onSubmit={register}>
      <div><label htmlFor="atg-tank">Tank</label><select id="atg-tank" required value={form.tankId} onChange={e => setForm(s => ({ ...s, tankId: e.target.value }))}><option value="">Select tank</option>{tanks.map(t => <option key={t.id} value={t.id}>{t.name} ({t.unit_of_measure || 'litre'})</option>)}</select></div>
      <div><label htmlFor="atg-provider">Manufacturer</label><select id="atg-provider" value={form.provider} onChange={e => setForm(s => ({ ...s, provider: e.target.value }))}>{providers.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></div>
      <div><label htmlFor="atg-model">Model</label><input id="atg-model" value={form.model} onChange={e => setForm(s => ({ ...s, model: e.target.value }))} placeholder="e.g. TLS-450PLUS" maxLength={100}/></div>
      <div><label htmlFor="atg-external-id">Gateway / device ID</label><input id="atg-external-id" required value={form.externalDeviceId} onChange={e => setForm(s => ({ ...s, externalDeviceId: e.target.value }))} placeholder="Unique device identifier" maxLength={120}/></div>
      <div><label htmlFor="atg-serial">Serial number (optional)</label><input id="atg-serial" value={form.serialNumber} onChange={e => setForm(s => ({ ...s, serialNumber: e.target.value }))} maxLength={120}/></div>
      <button className="btn btn-primary" disabled={busy || !tanks.length}>{busy ? 'Registering…' : 'Register gauge / gateway'}</button>
    </form>}
    <div className="stat-grid"><article className="stat-card"><div className="stat-top">Registered devices</div><strong>{data.devices?.length ?? '—'}</strong><p>Configured for this branch</p></article><article className="stat-card"><div className="stat-top">Recent readings</div><strong>{data.readings?.length ?? '—'}</strong><p>Latest 100 telemetry records</p></article><article className="stat-card"><div className="stat-top">Connected devices</div><strong>{(data.devices || []).filter(d => d.status === 'active' && fresh(d.last_seen_at)).length}</strong><p>Seen within 15 minutes</p></article></div>
    <h3>Tank gauge status</h3>
    {!tanks.length ? <p className="muted-text">Configure tanks before registering a gauge.</p> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Tank</th><th>Latest reported level</th><th>Water</th><th>Temperature</th><th>Reading time</th><th>Quality</th></tr></thead><tbody>{tanks.map(t => { const r = latestByTank.get(t.id); return <tr key={t.id}><td>{t.name}</td><td>{r ? `${fmt(r.tank_level_units)} ${r.unit_of_measure}` : 'No device reading'}</td><td>{r?.water_level_mm == null ? '—' : `${fmt(r.water_level_mm, 1)} mm`}</td><td>{r?.temperature_c == null ? '—' : `${fmt(r.temperature_c, 1)} °C`}</td><td>{time(r?.observed_at)}</td><td><span className="status-badge">{r ? r.quality : 'Not connected'}</span></td></tr>; })}</tbody></table></div>}
    <h3>Registered equipment</h3>
    {!data.devices?.length ? <p className="muted-text">No ATG devices registered yet.</p> : <div className="record-list">{data.devices.map(device => <div className="record-row" key={device.id}><span className="record-icon"><Cpu size={18}/></span><div className="record-main"><b>{providers.find(p => p[0] === device.provider)?.[1] || device.provider} · {device.model || 'Model not specified'}</b><small>{tankById.get(device.tank_id)?.name || 'Tank'} · ID: {device.external_device_id} · Last communication: {time(device.last_seen_at)}</small></div><span className="status-badge">{device.status === 'disabled' ? 'Disabled' : fresh(device.last_seen_at) ? <><Wifi size={13}/> Recent</> : <><WifiOff size={13}/> Stale / offline</>}</span>{data.permissions?.canManage && <><button className="btn btn-outline" type="button" onClick={() => setStatus(device, device.status === 'active' ? 'disabled' : 'active')}>{device.status === 'active' ? 'Disable' : 'Enable'}</button><button className="btn btn-outline" type="button" onClick={async () => { try { const result = await apiRequest(`/atg/${device.id}/rotate-key`, { token, method: 'POST', body: { stationId } }); setNewCredential({ ...result, ingestPath: '/api/integrations/atg/ingest' }); setNotice('Credential rotated. The previous key is no longer valid.'); } catch (e) { setError(e.message); } }}>Rotate key</button></>}</div>)}</div>}
    <details className="atg-protocol-help"><summary>Gateway protocol and integration requirements</summary><p>Each manufacturer's approved interface or a site gateway must translate its readings into this normalized JSON contract. Registration alone does not make a proprietary gauge compatible.</p><pre>{JSON.stringify({ message_id: 'unique-message-id-0001', external_device_id: 'SITE-GATEWAY-01', observed_at: '2026-12-03T19:00:00.000Z', tank_level_units: 18450.5, unit_of_measure: 'litre', level_mm: 1420, water_level_mm: 8, temperature_c: 27.4, ullage_units: 11549.5, quality: 'valid', status: 'normal' }, null, 2)}</pre><p>Send HTTPS POST requests to <code>/api/integrations/atg/ingest</code> with <code>Authorization: Bearer DEVICE_CREDENTIAL</code>. Use a unique message_id for each sample. Never send credentials from the browser or mobile app.</p><p>HySmart stores raw telemetry and timestamps, rejects tank/unit mismatches and duplicate messages, and flags old communications. It does not treat telemetry as a delivery, sale, stock adjustment or financial approval.</p></details>
    {loading && <p className="loading-line">Refreshing gauge telemetry…</p>}
  </section>;
}
