import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, RefreshCw, Send, ShieldCheck, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';

const money = value => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(value || 0));
const when = value => value ? new Date(value).toLocaleString() : '—';
const requestedCapacity = request => { const match = String(request.requirements || '').match(/Requested licensed capacity:\s*(\d+)/i); return Math.max(6, Number(match?.[1] || request.branch_count || 6)); };

export default function EnterpriseAdminPanel({ token }) {
  const [data, setData] = useState({ requests: [], quotes: [], payments: [], maintenanceInvoices: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notes, setNotes] = useState({});
  const [quoteDrafts, setQuoteDrafts] = useState({});
  const [quoteErrors, setQuoteErrors] = useState({});

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError('');
    try { setData(await apiRequest('/creator/subscriptions/enterprise', { token })); }
    catch (e) { setError(e.message || 'Enterprise review queue could not load.'); }
    finally { setLoading(false); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  async function review(request, status) {
    const note = notes[request.id] || '';
    if (!note.trim()) { setError('A written rationale is required for every Enterprise request decision, including approval.'); return; }
    setBusy(request.id); setError(''); setNotice('');
    try {
      await apiRequest('/creator/subscriptions/enterprise/requests/review', { method: 'POST', token, body: { requestId: request.id, status, adminNote: note } });
      setNotice(`Request updated: ${status.replaceAll('_', ' ')}.`); await load();
    } catch (e) { setError(e.message || 'Request review failed.'); }
    finally { setBusy(''); }
  }

  async function sendQuote(request) {
    if (busy) return;

    const d = quoteDrafts[request.id] || {};
    const commercialOption = d.commercialOption || 'monthly';
    const branchLimit = Number(d.branchLimit || requestedCapacity(request));
    const defaultAmount = commercialOption === 'monthly' ? branchLimit * 25000 : commercialOption === 'five_year' ? branchLimit * 1500000 : 75000000;
    const amountNaira = Number(d.amountNaira || defaultAmount);
    const quoteReference = d.quoteReference?.trim() || `HS-ENT-${Date.now().toString(36).toUpperCase()}`;

    let expiresAt;
    try {
      expiresAt = d.expiresAt
        ? new Date(d.expiresAt).toISOString()
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    } catch {
      const message = 'Enter a valid quotation expiry date.';
      setQuoteErrors(v => ({ ...v, [request.id]: message }));
      setError(message);
      return;
    }

    let validationMessage = '';
    if (!Number.isSafeInteger(amountNaira) || amountNaira < 1) {
      validationMessage = 'Enter a valid total quotation amount in NGN.';
    } else if (!Number.isInteger(branchLimit) || branchLimit < 6 || branchLimit > 1000) {
      validationMessage = 'Enter the exact negotiated capacity (6 to 10,000 branches). Networks above 20 require a custom quotation.';
    } else if (!d.scope?.trim()) {
      validationMessage = 'Enter the included scope, services, onboarding and exclusions.';
    } else if ((d.acceptedPaymentMethods || ['paystack','bank_transfer','payment_proof']).includes('bank_transfer') && (!(d.paymentInstructions || '').trim() || (d.paymentInstructions || '').trim().length < 10 || /^(nil|nill|none|n\/a|na|tbd|to be confirmed)$/i.test((d.paymentInstructions || '').trim()))) {
      validationMessage = 'Enter complete bank instructions or remove bank transfer from the accepted payment methods.';
    } else if (!(d.acceptedPaymentMethods || ['paystack','bank_transfer','payment_proof']).length) {
      validationMessage = 'Select at least one payment method for this quotation.';
    } else if (!(d.renewalTerms || 'Manual monthly renewal; renewal is due before the current subscription period ends.').trim() || !(d.onboardingTerms || 'Onboarding scope to be agreed in this quotation.').trim() || !(d.supportTerms || 'Support scope and response arrangements as stated in this quotation.').trim()) {
      validationMessage = 'Complete renewal, onboarding and support terms so the customer knows exactly what is included.';
    }

    if (validationMessage) {
      setQuoteErrors(v => ({ ...v, [request.id]: validationMessage }));
      setError(validationMessage);
      return;
    }

    setQuoteErrors(v => ({ ...v, [request.id]: '' }));
    setBusy(request.id);
    setError('');
    setNotice('');

    try {
      await apiRequest('/creator/subscriptions/enterprise/quotes', {
        method: 'POST',
        token,
        body: {
          requestId: request.id,
          quoteReference,
          amountNaira,
          branchLimit,
          commercialOption,
          scope: d.scope.trim(),
          paymentInstructions: (d.paymentInstructions || 'Not applicable — Paystack only.').trim(),
          acceptedPaymentMethods: d.acceptedPaymentMethods || ['paystack','bank_transfer','payment_proof'],
          renewalTerms: d.renewalTerms || (commercialOption === 'monthly' ? 'Monthly renewal; renewal is due before the current subscription period ends.' : commercialOption === 'five_year' ? 'Five-year licence; no separate maintenance charge during the prepaid five-year term. Renewal terms to be agreed before expiry.' : 'Perpetual software licence. Annual company-wide maintenance of ₦1,500,000 is billed separately after the first year.'),
          onboardingTerms: d.onboardingTerms || 'Onboarding scope to be agreed in this quotation.',
          supportTerms: d.supportTerms || 'Support scope and response arrangements as stated in this quotation.',
          expiresAt
        }
      });

      setNotice('Enterprise quotation sent successfully. The customer can now review and respond in Billing.');
      await load();
    } catch (e) {
      const message = e.message || 'Quotation could not be sent. Please check your connection and try again.';
      setQuoteErrors(v => ({ ...v, [request.id]: message }));
      setError(message);
    } finally {
      setBusy('');
    }
  }

  async function verify(payment) {
    if (payment.payment_method !== 'paystack' && !(notes[`verify-${payment.id}`] || '').trim()) { setError('For bank transfer or uploaded proof, enter the independent bank reconciliation / evidence review note before verifying.'); return; }
    setBusy(payment.id); setError(''); setNotice('');
    try {
      await apiRequest('/creator/subscriptions/enterprise/payments/verify', { method: 'POST', token, body: { submissionId: payment.id, evidenceNote: notes[`verify-${payment.id}`] || undefined } });
      setNotice('Payment independently verified and recorded. Activate the accepted quotation in the next step.'); await load();
    } catch (e) { setError(e.message || 'Payment verification failed.'); }
    finally { setBusy(''); }
  }

  async function reject(payment) {
    const reason = (notes[`reject-${payment.id}`] || '').trim();
    if (!reason) { setError('A clear rejection reason is required.'); return; }
    setBusy(payment.id); setError(''); setNotice('');
    try { await apiRequest('/creator/subscriptions/enterprise/payments/reject', { method: 'POST', token, body: { submissionId: payment.id, reason } }); setNotice('Payment submission rejected with a recorded reason.'); await load(); }
    catch (e) { setError(e.message || 'Payment rejection failed.'); }
    finally { setBusy(''); }
  }

  async function activate(quote) {
    if (!window.confirm(`Activate Enterprise for ${quote.company_name} using accepted quote ${quote.quote_reference}? Ensure its linked payment has been verified.`)) return;
    setBusy(quote.id); setError(''); setNotice('');
    try { await apiRequest('/creator/subscriptions/enterprise/activate', { method: 'POST', token, body: { quoteId: quote.id } }); setNotice(`Enterprise subscription activated for ${quote.company_name}.`); await load(); }
    catch (e) { setError(e.message || 'Enterprise activation failed.'); }
    finally { setBusy(''); }
  }

  async function verifyMaintenance(invoice) {
    setBusy(invoice.id); setError(''); setNotice('');
    try { await apiRequest('/creator/subscriptions/enterprise/maintenance/verify', { method:'POST', token, body:{ invoiceId:invoice.id, reviewNote:notes[`maintenance-${invoice.id}`] || undefined } }); setNotice(`Annual maintenance verified for ${invoice.company_name}.`); await load(); }
    catch(e) { setError(e.message || 'Maintenance verification failed.'); }
    finally { setBusy(''); }
  }

  async function rejectMaintenance(invoice) {
    const reason=(notes[`maintenance-reject-${invoice.id}`] || '').trim();
    if(!reason) { setError('Enter a reason before rejecting a maintenance payment.'); return; }
    setBusy(invoice.id); setError(''); setNotice('');
    try { await apiRequest('/creator/subscriptions/enterprise/maintenance/reject', { method:'POST', token, body:{ invoiceId:invoice.id, reason } }); setNotice('Maintenance payment rejected with a recorded reason.'); await load(); }
    catch(e) { setError(e.message || 'Maintenance rejection failed.'); }
    finally { setBusy(''); }
  }

  async function evidence(payment) {
    setBusy(payment.id); setError('');
    try { const result = await apiRequest(`/creator/subscriptions/enterprise/payments/${payment.id}/evidence`, { token }); window.open(result.url, '_blank', 'noopener,noreferrer'); }
    catch (e) { setError(e.message || 'Evidence could not be opened.'); }
    finally { setBusy(''); }
  }

  const field = (value, onChange, placeholder, type = 'text') => <input type={type} value={value || ''} placeholder={placeholder} onChange={onChange} style={{ width: '100%', padding: 10, border: '1px solid #d5dbe5', borderRadius: 8, margin: '5px 0' }} />;
  const area = (value, onChange, placeholder) => <textarea value={value || ''} placeholder={placeholder} onChange={onChange} rows={2} style={{ width: '100%', padding: 10, border: '1px solid #d5dbe5', borderRadius: 8, margin: '5px 0' }} />;
  const panel = { background: '#fff', border: '1px solid #e1e6ee', borderRadius: 12, padding: 16, marginBottom: 14 };
  const button = { border: 0, borderRadius: 8, padding: '9px 12px', margin: '4px 6px 4px 0', cursor: 'pointer', background: '#173b70', color: '#fff' };

  return <section style={{ margin: '22px 0' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><div><span className="eyebrow">COMMERCIAL GOVERNANCE</span><h2>Enterprise subscriptions</h2><p className="muted">Consistent review, documented quotations, independently verified payments and controlled activation.</p></div><button className="btn btn-secondary" onClick={load}><RefreshCw size={15}/> Refresh queue</button></div>
    {error && <div className="notice notice-error" role="alert">{error}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}
    {loading ? <div style={panel}>Loading Enterprise records…</div> : <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, margin: '12px 0' }}>
        {[['Requests', data.requests.length], ['Quotations', data.quotes.length], ['Pending payments', data.payments.filter(x => x.status === 'pending').length], ['Verified payments', data.payments.filter(x => x.status === 'verified').length]].map(([label, value]) => <div key={label} style={panel}><small>{label}</small><h2>{value}</h2></div>)}
      </div>
      <h3>Enterprise requests</h3>
      {data.requests.length === 0 && <div style={panel}>No Enterprise requests have been submitted.</div>}
      {data.requests.map(request => <article key={request.id} style={panel}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><div><b>{request.company_name}</b><div><small>{request.branch_count} current branches · Submitted {when(request.created_at)}</small></div></div><strong>{request.status.replaceAll('_', ' ')}</strong></div>
        <p>{request.requirements || 'No additional deployment requirements provided.'}</p><p style={{ whiteSpace: 'pre-line' }}><small><b>Customer contact and negotiation preferences:</b>{'\n'}{request.customer_note || '—'}</small></p>{request.admin_note && <p><small>Previous review note: {request.admin_note}</small></p>}
        {['submitted','needs_information'].includes(request.status) && <>{area(notes[request.id], e => setNotes(v => ({ ...v, [request.id]: e.target.value })), 'Decision rationale (required for every decision)')}<button style={button} disabled={!!busy} onClick={() => review(request, 'approved_for_quote')}>Approve for quotation</button><button style={button} disabled={!!busy} onClick={() => review(request, 'needs_information')}>Request information</button><button style={{ ...button, background: '#9b2c2c' }} disabled={!!busy} onClick={() => review(request, 'rejected')}>Reject with reason</button></>}
        {request.status === 'approved_for_quote' && !data.quotes.some(q => q.request_id === request.id && (q.status === 'accepted' || (q.status === 'sent' && new Date(q.expires_at).getTime() > Date.now()))) && <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #e1e6ee' }}><b>Create and send quotation</b>{field(quoteDrafts[request.id]?.quoteReference, e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], quoteReference: e.target.value } })), 'Optional — generated automatically if blank')}<label style={{display:'block',fontWeight:600,marginTop:8}}>Enterprise licensing option<select value={quoteDrafts[request.id]?.commercialOption || 'monthly'} onChange={e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], commercialOption: e.target.value, amountNaira: '' } }))} style={{width:'100%',padding:10,border:'1px solid #d5dbe5',borderRadius:8,margin:'5px 0'}}><option value='monthly'>Monthly subscription — ₦25,000 per branch/month (6–20)</option><option value='five_year'>Five-year licence — ₦1,500,000 per branch (includes five years managed services)</option><option value='perpetual'>Perpetual licence — private quotation; ₦75,000,000 indicative + ₦1,500,000 annual company maintenance</option></select></label>{field(quoteDrafts[request.id]?.amountNaira, e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], amountNaira: e.target.value } })), 'Total quoted amount in NGN (auto-calculated if blank)', 'number')}{field(quoteDrafts[request.id]?.branchLimit ?? String(requestedCapacity(request)), e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], branchLimit: e.target.value } })), 'Exact contracted capacity (6+ branches; 20+ requires custom pricing)', 'number')}{area(quoteDrafts[request.id]?.scope, e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], scope: e.target.value } })), 'Included scope, service levels, onboarding and exclusions')}{<div style={{margin:'8px 0'}}><b>Accepted payment methods</b>{[['paystack','Paystack'],['bank_transfer','Bank transfer'],['payment_proof','Upload receipt / proof']].map(([value,label])=><label key={value} style={{display:'inline-flex',alignItems:'center',gap:6,margin:'6px 12px 6px 0'}}><input type='checkbox' checked={(quoteDrafts[request.id]?.acceptedPaymentMethods||['paystack','bank_transfer','payment_proof']).includes(value)} onChange={e=>setQuoteDrafts(v=>{const old=v[request.id]||{};const methods=old.acceptedPaymentMethods||['paystack','bank_transfer','payment_proof'];return {...v,[request.id]:{...old,acceptedPaymentMethods:e.target.checked?[...methods,value]:methods.filter(x=>x!==value)}}})}/>{label}</label>)}</div>}{area(quoteDrafts[request.id]?.paymentInstructions, e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], paymentInstructions: e.target.value } })), 'Bank name, account name, account number and transfer instructions (required only if bank transfer is selected)')}{area(quoteDrafts[request.id]?.renewalTerms || 'Manual monthly renewal; renewal is due before the current subscription period ends.', e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], renewalTerms: e.target.value } })), 'Renewal terms')}{area(quoteDrafts[request.id]?.onboardingTerms || 'Onboarding scope to be agreed in this quotation.', e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], onboardingTerms: e.target.value } })), 'Onboarding and deployment terms')}{area(quoteDrafts[request.id]?.supportTerms || 'Support scope and response arrangements as stated in this quotation.', e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], supportTerms: e.target.value } })), 'Support and maintenance terms')}{field(quoteDrafts[request.id]?.expiresAt, e => setQuoteDrafts(v => ({ ...v, [request.id]: { ...v[request.id], expiresAt: e.target.value } })), 'Optional — defaults to 7 days', 'datetime-local')}{quoteErrors[request.id] && <div className="notice notice-error" role="alert" style={{ marginTop: 8 }}>{quoteErrors[request.id]}</div>}
          <button
            type="button"
            style={{ ...button, opacity: busy === request.id ? 0.7 : 1 }}
            disabled={!!busy}
            aria-busy={busy === request.id}
            onClick={event => {
              event.preventDefault();
              event.stopPropagation();
              void sendQuote(request);
            }}
          >
            <Send size={14}/> {busy === request.id ? 'Sending quotation…' : 'Send quotation'}
          </button></div>}
      </article>)}
      <h3>Quotation discussion and negotiation</h3>
      {data.quotes.length === 0 && <div style={panel}>No quotations have been sent yet.</div>}
      {data.quotes.map(quote => <article key={quote.id} style={panel}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><b>{quote.company_name} · {quote.quote_reference}</b><strong>{quote.status.replaceAll('_', ' ')}</strong></div>
        <p>{money(quote.amount_naira)} · {quote.branch_limit} contracted branches · {(quote.commercial_option || 'monthly').replaceAll('_',' ')} · sent {when(quote.sent_at)}</p><p><small>Term: {quote.commercial_option==='five_year'?'60 months':quote.commercial_option==='perpetual'?'Perpetual':'Monthly'} · Managed services: {quote.managed_services_included?'Included':'Separate annual maintenance'} · {quote.commercial_option==='perpetual'?'Annual maintenance: ₦1,500,000 per company':''} · Payment methods: {(quote.accepted_payment_methods||['paystack','bank_transfer','payment_proof']).join(', ')} · Renewal: {quote.renewal_terms||'As agreed'}</small></p><p><small>Onboarding: {quote.onboarding_terms||'As agreed'} · Support: {quote.support_terms||'As agreed'}</small></p>
        {quote.response_note && <p><b>Customer negotiation / response:</b> {quote.response_note}</p>}
        {quote.status === 'revision_requested' && <p>The customer has requested changes. Review the note above, then return to the request card and send a revised quotation. The earlier quotation remains in the history.</p>}
        {quote.status === 'declined' && <p>The customer declined this quotation. Review the reason before deciding whether to discuss a new offer.</p>}
      </article>)}
      <h3>Payment submissions</h3>
      {data.payments.length === 0 && <div style={panel}>No Enterprise payment submissions yet.</div>}
      {data.payments.map(payment => <article key={payment.id} style={panel}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}><div><b>{payment.company_name}</b><div><small>{data.quotes.find(q => q.id === payment.quote_id)?.quote_reference || 'Enterprise quotation'} · {payment.payment_method.replaceAll('_', ' ')} · {money(payment.amount_naira)}</small></div><small>Submitted {when(payment.created_at)} · Claimed paid {when(payment.paid_at)}</small><div><small>Bank / Paystack reference: {payment.payment_reference || payment.paystack_reference || '—'}</small></div></div><strong>{payment.status}</strong></div>
        {payment.payment_method === 'payment_proof' && <button style={button} disabled={!!busy} onClick={() => evidence(payment)}><ExternalLink size={14}/> View secure evidence</button>}
        {payment.status === 'pending' && <>{payment.payment_method !== 'paystack' && area(notes[`verify-${payment.id}`], e => setNotes(v => ({ ...v, [`verify-${payment.id}`]: e.target.value })), 'Record independent bank reconciliation / evidence review details')}{area(notes[`reject-${payment.id}`], e => setNotes(v => ({ ...v, [`reject-${payment.id}`]: e.target.value })), 'Rejection reason (only if rejecting)')}<button style={button} disabled={!!busy} onClick={() => verify(payment)}><CheckCircle2 size={14}/> Verify payment</button><button style={{ ...button, background: '#9b2c2c' }} disabled={!!busy} onClick={() => reject(payment)}><XCircle size={14}/> Reject payment</button></>}
        {payment.rejection_reason && <p><small>Rejection reason: {payment.rejection_reason}</small></p>}
      </article>)}
      <h3>Perpetual licence annual maintenance</h3>
      {(data.maintenanceInvoices || []).length === 0 && <div style={panel}>No annual maintenance invoices are awaiting review.</div>}
      {(data.maintenanceInvoices || []).map(invoice => <article key={invoice.id} style={panel}><div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}><b>{invoice.company_name} · {invoice.invoice_reference}</b><strong>{invoice.status}</strong></div><p>{money(invoice.amount_naira)} · company-wide annual maintenance · due {when(invoice.due_at)}</p><p><small>Bank reference: {invoice.payment_reference || '—'} · submitted {when(invoice.paid_at)}</small></p>{invoice.review_note && <p><small>Previous review: {invoice.review_note}</small></p>}{invoice.status==='submitted' && <>{area(notes[`maintenance-${invoice.id}`],e=>setNotes(v=>({...v,[`maintenance-${invoice.id}`]:e.target.value})),'Optional bank reconciliation note')}{area(notes[`maintenance-reject-${invoice.id}`],e=>setNotes(v=>({...v,[`maintenance-reject-${invoice.id}`]:e.target.value})),'Rejection reason (required only if rejecting)')}<button style={button} disabled={!!busy} onClick={()=>verifyMaintenance(invoice)}><CheckCircle2 size={14}/> Verify maintenance payment</button><button style={{...button,background:'#9b2c2c'}} disabled={!!busy} onClick={()=>rejectMaintenance(invoice)}><XCircle size={14}/> Reject payment</button></>}</article>)}

      <h3>Activate accepted and paid quotations</h3>
      {data.quotes.filter(q => q.status === 'accepted').map(quote => { const payment = data.payments.find(p => p.quote_id === quote.id && p.status === 'verified'); const activation = (data.activations || []).find(a => a.quote_reference === quote.quote_reference); return <article key={quote.id} style={panel}><b>{quote.company_name} · {quote.quote_reference}</b><p>{money(quote.amount_naira)} · {quote.branch_limit} branches · {(quote.commercial_option || 'monthly').replaceAll('_',' ')} · expires {when(quote.expires_at)}</p><p><small>{activation ? `Activated ${when(activation.activated_at)} · paid through ${when(activation.current_period_end)}.` : payment ? 'A matching payment has been verified.' : 'Awaiting a verified payment submission.'}</small></p>{!activation && <button style={button} disabled={!!busy || !payment} onClick={() => activate(quote)}><ShieldCheck size={14}/> Activate Enterprise</button>}</article>; })}
    </>}
  </section>;
}
