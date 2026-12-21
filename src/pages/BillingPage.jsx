import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, CreditCard, ShieldCheck, Building2, Clock3, Sparkles, Building, Send, X, Headset } from 'lucide-react';
import Brand from '../components/Brand';
import Notice from '../components/Notice';
import { useAuth } from '../features/auth/AuthContext';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';

const PLAN_COPY = {
  starter: {
    subtitle: 'For one filling station branch.',
    rule: '1 branch · Owner + branch team',
    features: ['Daily station operations', 'Manager and attendant invitations', 'Shift, sales and stock records', 'Branch-level audit trail'],
  },
  multi: {
    subtitle: 'For owners overseeing several locations.',
    rule: 'Up to 5 branches · One company view',
    features: ['Everything in Starter', 'Manage up to five branches', 'Company-wide visibility and review', 'Compare branch activity and accountability'],
  },
  enterprise: {
    subtitle: 'For fuel retailers operating six or more branches.',
    rule: '6+ branches · Configured for your network',
    features: ['Everything in Multi-Branch', 'Agreed branch capacity for your company', 'Existing company, branch and staff invitation workflow', 'Centralised company-wide oversight using supported reports', 'Deployment planning, onboarding and agreed support'],
  },
};

export default function BillingPage() {
  const { session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiry, setInquiry] = useState({ currentBranches: '', requiredBranches: '', contactName: '', contactPhone: '', preferredContact: 'email', budgetRange: '', deploymentNeeds: '', supportNeeds: '' });
  const [ticketReference, setTicketReference] = useState('');
  const [enterpriseData, setEnterpriseData] = useState({ requests: [], quotes: [], payments: [], maintenanceInvoices: [] });
  const [paymentDraft, setPaymentDraft] = useState({});
  const [paymentFiles, setPaymentFiles] = useState({});

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest('/billing/status', { token: session.access_token });
      setStatus(result);
      if (result.billingManagedByGroup) setEnterpriseData({ requests: [], quotes: [], payments: [], maintenanceInvoices: [] });
      else { try { setEnterpriseData(await apiRequest('/billing/enterprise', { token: session.access_token })); } catch (enterpriseError) { if (enterpriseError.status !== 404) throw enterpriseError; } }
      setInquiry((current) => ({
        ...current,
        currentBranches: current.currentBranches === '' ? String(result.branchCount ?? 0) : current.currentBranches,
        requiredBranches: current.requiredBranches || String(Math.max(6, (result.branchCount ?? 0) + 1)),
      }));
    } catch (e) {
      setError(e.message || 'Subscription details could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  // Keep the billing screen current when the global workspace monitor detects
  // a confirmed payment, renewal, plan change or admin approval.
  useEffect(() => {
    const refresh = () => { load(); };
    window.addEventListener('hysmart:billing-updated', refresh);
    return () => window.removeEventListener('hysmart:billing-updated', refresh);
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const reference = params.get('reference');
    if (!reference || params.get('enterprise_reference') || !session) return undefined;
    let alive = true;
    setBusy('verify');
    setNotice('Confirming payment securely with Paystack…');
    apiRequest('/billing/verify', { method: 'POST', token: session.access_token, body: { reference } })
      .then((result) => {
        if (!alive) return;
        setNotice(result.message || 'Subscription activated successfully.');
        setError('');
        navigate('/billing', { replace: true });
        return load();
      })
      .catch((e) => {
        if (alive) { setError(e.message); setNotice(''); }
      })
      .finally(() => { if (alive) setBusy(''); });
    return () => { alive = false; };
  }, [location.search, session, navigate, load]);

  useEffect(() => {
    const reference = new URLSearchParams(location.search).get('enterprise_reference');
    if (!reference || !session) return undefined;
    let alive = true;
    setNotice('Checking the Paystack transaction status securely…');
    apiRequest('/billing/enterprise/payments/paystack-return', { method: 'POST', token: session.access_token, body: { reference } })
      .then(async result => {
        if (!alive) return;
        setNotice(result.message || (result.status === 'awaiting_creator_verification' ? 'Paystack confirms the transaction. HySmart still needs to verify it before activation.' : 'Paystack payment status updated.'));
        setEnterpriseData(await apiRequest('/billing/enterprise', { token: session.access_token }));
      })
      .catch(e => { if (alive) setError(e.message || 'Could not confirm the Enterprise payment status.'); })
      .finally(() => { if (alive) navigate('/billing', { replace: true }); });
    return () => { alive = false; };
  }, [location.search, session, navigate]);

  async function checkout(plan) {
    setBusy(plan); setError(''); setNotice('');
    try {
      const result = await apiRequest('/billing/checkout', { method: 'POST', token: session.access_token, body: { plan } });
      if (!result.authorizationUrl) throw new Error('The payment provider did not return a checkout link. Please contact HySmart support.');
      window.location.assign(result.authorizationUrl);
    } catch (e) { setError(e.message); setBusy(''); }
  }

  async function submitEnterpriseInquiry(event) {
    event.preventDefault();
    const required = Number(inquiry.requiredBranches);
    const current = Number(inquiry.currentBranches);
    if (!Number.isInteger(required) || required < 6 || !Number.isInteger(current) || current < 0 || !inquiry.contactName.trim() || !inquiry.contactPhone.trim()) { setError('Enter your current branch count (zero is allowed), required capacity of at least six, contact name and phone number.'); return; }
    setBusy('enterprise'); setError(''); setNotice('');
    try {
      const result = await apiRequest('/billing/enterprise/requests', { method: 'POST', token: session.access_token, body: { branchCount: current, requirements: [`Requested licensed capacity: ${required} branches.`, `Indicative monthly budget: ${inquiry.budgetRange.trim() || 'Open to discussion'}.`, inquiry.deploymentNeeds.trim(), inquiry.supportNeeds.trim()].filter(Boolean).join('\n\n'), customerNote: [`Primary contact: ${inquiry.contactName.trim()}`, `Contact phone/WhatsApp: ${inquiry.contactPhone.trim()}`, `Signed-in email: ${session.user?.email || 'Not available'}`, `Preferred contact: ${inquiry.preferredContact}`, 'Commercial discussion: Customer is requesting a discussion and may negotiate the quotation before acceptance.'].join('\n') } });
      setTicketReference(result.requestId?.slice(0, 8).toUpperCase() || 'SUBMITTED');
      setNotice('Your Enterprise request has been submitted for a consistent eligibility and commercial review. You will see its status here.');
      setInquiryOpen(false);
      setEnterpriseData(await apiRequest('/billing/enterprise', { token: session.access_token }));
    } catch (e) { setError(e.message || 'Your Enterprise request could not be submitted.'); }
    finally { setBusy(''); }
  }

  async function respondToQuote(quote, response) {
    const note = paymentDraft[quote.id]?.note || '';
    if (response !== 'accepted' && !note.trim()) { setError('Please explain why you are requesting a revision or declining this quotation.'); return; }
    setBusy(quote.id); setError(''); setNotice('');
    try {
      await apiRequest('/billing/enterprise/quotes/respond', { method: 'POST', token: session.access_token, body: { quoteId: quote.id, response, note } });
      setNotice(`Quotation ${response.replaceAll('_', ' ')}.`);
      setEnterpriseData(await apiRequest('/billing/enterprise', { token: session.access_token }));
    } catch (e) { setError(e.message || 'Quotation response could not be saved.'); }
    finally { setBusy(''); }
  }

  async function payEnterpriseQuote(quote, method) {
    setBusy(quote.id); setError(''); setNotice('');
    try {
      if (method === 'paystack') {
        const result = await apiRequest('/billing/enterprise/payments/paystack-checkout', { method: 'POST', token: session.access_token, body: { quoteId: quote.id } });
        window.location.assign(result.authorizationUrl); return;
      }
      const draft = paymentDraft[quote.id] || {};
      const amountNaira = Number(draft.amountNaira || quote.amount_naira);
      const paidAt = draft.paidAt ? new Date(draft.paidAt).toISOString() : new Date().toISOString();
      if (method === 'bank_transfer' && !draft.reference?.trim()) throw new Error('Enter the bank transaction reference.');
      let proofPath;
      if (method === 'payment_proof') {
        const file = paymentFiles[quote.id];
        if (!file) throw new Error('Select your transfer receipt or payment evidence first.');
        if (file.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','application/pdf'].includes(file.type)) throw new Error('Evidence must be a JPG, PNG or PDF file no larger than 5 MB.');
        const signed = await apiRequest('/billing/enterprise/evidence-upload', { method: 'POST', token: session.access_token, body: { quoteId: quote.id, fileName: file.name, contentType: file.type } });
        if (!supabase) throw new Error('Secure file upload is not configured. Contact HySmart support.');
        const uploaded = await supabase.storage.from(signed.bucket).uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type, upsert: false });
        if (uploaded.error) throw uploaded.error;
        proofPath = signed.path;
      }
      const result = await apiRequest('/billing/enterprise/payments/submit', { method: 'POST', token: session.access_token, body: { quoteId: quote.id, paymentMethod: method, amountNaira, paymentReference: draft.reference || undefined, paidAt, proofPath } });
      setNotice(`Payment details submitted (${result.status || 'pending'}). Access is activated only after HySmart independently verifies the payment.`);
      setEnterpriseData(await apiRequest('/billing/enterprise', { token: session.access_token }));
    } catch (e) { setError(e.message || 'Enterprise payment submission failed.'); }
    finally { setBusy(''); }
  }

  const active = !!status?.paidActive;
  const activePlan = status?.subscription?.plan || '';
  const activePlanName = status?.billingManagedByGroup ? 'Group Enterprise' : activePlan === 'enterprise' ? 'Enterprise' : activePlan === 'multi' ? 'Multi-Branch' : 'Starter';
  const plans = status?.plans?.length ? status.plans : [
    { id: 'starter', name: 'Starter', amountNaira: 30000, branchLimit: 1 },
    { id: 'multi', name: 'Multi-Branch', amountNaira: 120000, branchLimit: 5 },
    { id: 'enterprise', name: 'Enterprise', amountNaira: null, branchLimit: null, quoteRequired: true },
  ];

  return <main className="simple-page billing-page"><Brand/><div className="billing-wrap">
    <button className="back-button" onClick={() => navigate(-1)}><ArrowLeft size={16}/> Back to workspace</button>
    <div className="billing-heading"><span className="eyebrow">SIMPLE, TRANSPARENT PRICING</span><h1>Choose the control your station needs.</h1><p className="muted">One place to oversee your branches, people, shifts, fuel records and accountability.</p></div>
    {error && <Notice type="error">{error}</Notice>}
    {notice && <Notice type="success">{notice}{ticketReference && <> Request reference: <b>{ticketReference}</b>.</>}</Notice>}
    {ticketReference && <div className="enterprise-ticket-followup"><span>Your request is recorded in your support history.</span><button className="btn btn-secondary" onClick={() => navigate('/support')}>View support tickets</button></div>}
    {loading ? <div className="content-card">Loading subscription details…</div> : status && <div className="subscription-summary"><div className="summary-icon"><Clock3 size={19}/></div><div><b>{status.billingManagedByGroup ? (active ? 'Group Enterprise subscription active' : 'Group Enterprise subscription inactive') : active ? `${activePlanName} plan active` : status.trialActive ? 'Your 7-day trial is available' : 'A paid plan is required to create branches'}</b><p>{status.billingManagedByGroup ? `${status.groupEnterprise?.groupName || 'Your petroleum group'} manages this company. This company has an agreed allocation of ${status.groupEnterprise?.companyStationLimit || 0} stations; the group capacity is ${status.groupEnterprise?.companyLimit || 0} companies / ${status.groupEnterprise?.totalStationLimit || 0} stations. ${active ? `Access until ${status.groupEnterprise?.currentPeriodEnd ? new Date(status.groupEnterprise.currentPeriodEnd).toLocaleDateString() : 'the end of the billing period'}.` : 'Contact your Group Owner/Director or HySmart Platform Admin to restore the group subscription.'}` : active ? (status.subscription?.perpetual_licence ? `${status.branchCount} of ${status.branchLimit} branches in use · perpetual software licence · annual maintenance ${status.subscription?.annual_maintenance_status || 'not due'}${status.subscription?.annual_maintenance_due_at ? ` · next due ${new Date(status.subscription.annual_maintenance_due_at).toLocaleDateString()}` : ''}.` : `${status.branchCount} of ${status.branchLimit} branches in use · access until ${status.subscription?.current_period_end ? new Date(status.subscription.current_period_end).toLocaleDateString() : 'the end of your billing period'}.`) : status.trialActive ? `Your full workspace trial ends ${new Date(status.trialEndsAt).toLocaleDateString()}. Branch setup and operational features remain available until then.` : 'Your trial has ended or your account is outside its trial window. Choose a plan to restore operational access.'}</p></div><span className={`status-badge ${active ? '' : 'status-pending'}`}>{active ? 'Active' : status.trialActive ? 'Trial' : 'Upgrade required'}</span></div>}
    {!status?.billingManagedByGroup && <div className="pricing-grid">
      {plans.map((plan) => {
        const id = plan.id;
        const copy = PLAN_COPY[id] || PLAN_COPY.starter;
        const current = active && activePlan === id;
        const quoteRequired = id === 'enterprise' || plan.quoteRequired;
        const amount = Number(plan.amountNaira);
        return <article key={id} className={`pricing-card ${id === 'multi' ? 'pricing-featured' : ''} ${id === 'enterprise' ? 'pricing-enterprise' : ''} ${current ? 'pricing-current' : ''}`}>
          <div className="pricing-top"><span className="plan-icon">{id === 'starter' ? <Building2 size={20}/> : id === 'multi' ? <Sparkles size={20}/> : <Building size={20}/>}</span>{current ? <span className="current-plan">CURRENT PLAN</span> : id === 'multi' ? <span className="popular-label">GROWING STATIONS</span> : null}</div>
          <h2>{plan.name}</h2><p className="plan-subtitle">{copy.subtitle}</p>
          <div className="plan-price">{quoteRequired ? 'Custom quote' : `₦${amount.toLocaleString('en-NG')}`} <small>{id === 'enterprise' ? 'licence terms vary' : '/ month'}</small></div>
          <div className="plan-rule">{id === 'enterprise' ? 'For companies operating 6+ filling stations, including larger networks under negotiated capacity. Your accepted quotation sets the exact branch limit.' : `${plan.branchLimit} ${plan.branchLimit === 1 ? 'branch' : 'branches'}${id === 'multi' ? ' · One company view' : ' · Owner + branch team'}`}</div>
          <ul>{copy.features.map((feature) => <li key={feature}><Check/> {feature}</li>)}</ul>
          {quoteRequired
            ? <button className="btn btn-primary btn-wide" disabled={loading || !status || !!busy} onClick={() => { setError(''); setInquiryOpen(true); }}>{current ? 'Discuss Enterprise terms' : 'Talk to HySmart & get an Enterprise quote'}</button>
            : <button className="btn btn-primary btn-wide" disabled={loading || !!busy || current} onClick={() => checkout(id)}>{busy === id ? 'Opening secure checkout…' : current ? 'Current plan' : `Choose ${plan.name}`}</button>}
        </article>;
      })}
    </div>}
    {!status?.billingManagedByGroup && <section className="content-card" style={{ marginTop: 22 }}>
      <div className="section-heading"><div><span className="eyebrow">YOUR ENTERPRISE JOURNEY</span><h2>One simple process: discuss, agree, pay, activate</h2><p className="muted">1. Send your requirements. 2. Discuss and negotiate price or terms with HySmart. 3. Accept the final quotation. 4. Pay by Paystack or bank transfer and submit evidence. 5. HySmart verifies payment and activates your subscription.</p></div><button className="btn btn-secondary" onClick={load}>Refresh status</button></div>
      {enterpriseData.requests.map(request => <article key={request.id} className="content-card" style={{ margin: '12px 0' }}><b>Request · {request.status.replaceAll('_',' ')}</b><p>Submitted {new Date(request.created_at).toLocaleString()} · {request.branch_count} current branches</p>{request.admin_note && <p><b>HySmart review:</b> {request.admin_note}</p>}{request.status === 'needs_information' && <><textarea rows={2} placeholder="Provide the additional information requested by HySmart." value={paymentDraft[`request-${request.id}`]?.note || ''} onChange={e => setPaymentDraft(v => ({ ...v, [`request-${request.id}`]: { note: e.target.value } }))}/><button className="btn btn-primary" disabled={!!busy} onClick={async () => { setBusy(request.id); try { await apiRequest('/billing/enterprise/requests/respond', { method: 'POST', token: session.access_token, body: { requestId: request.id, customerNote: paymentDraft[`request-${request.id}`]?.note } }); setEnterpriseData(await apiRequest('/billing/enterprise', { token: session.access_token })); setNotice('Additional information submitted.'); } catch (e) { setError(e.message); } finally { setBusy(''); } }}>Submit requested information</button></>}</article>)}
      {enterpriseData.quotes.map(quote => <article key={quote.id} className="content-card" style={{ margin: '12px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}><div><b>Quotation {quote.quote_reference}</b><p>{`₦${Number(quote.amount_naira).toLocaleString('en-NG')} · ${quote.commercial_option === 'five_year' ? 'five-year prepaid licence' : quote.commercial_option === 'perpetual' ? 'perpetual licence' : 'monthly subscription'} · exact capacity: ${quote.branch_limit} branches`}</p></div><span className="status-badge">{quote.status}</span></div>
        <p>{quote.scope}</p><p><b>Licence:</b> {quote.commercial_option === 'five_year' ? 'Five years (60 months), paid upfront' : quote.commercial_option === 'perpetual' ? 'Perpetual software licence' : 'Monthly subscription'}</p>{quote.commercial_option === 'five_year' && <p><b>Managed services:</b> Included for the full five-year prepaid term. No separate maintenance charge during that term.</p>}{quote.commercial_option === 'perpetual' && <p><b>Annual maintenance:</b> ₦{Number(quote.annual_maintenance_naira || 1500000).toLocaleString('en-NG')} per company per year, billed separately. This perpetual option is a private quotation.</p>}<p><b>Renewal:</b> {quote.renewal_terms || 'Manual monthly renewal'}</p><p><b>Deployment and onboarding:</b> {quote.onboarding_terms || 'As agreed'}</p><p><b>Support:</b> {quote.support_terms || 'As agreed'}</p><p><b>Accepted payment methods:</b> {(quote.accepted_payment_methods || ['paystack','bank_transfer','payment_proof']).map(x=>x==='payment_proof'?'Receipt upload':x==='bank_transfer'?'Bank transfer':'Paystack').join(' · ')}</p>{(quote.accepted_payment_methods || ['paystack','bank_transfer','payment_proof']).includes('bank_transfer') && <p><b>Bank transfer instructions:</b> {quote.payment_instructions}</p>}<p><small>Valid until {new Date(quote.expires_at).toLocaleString()}</small></p>
        {quote.status === 'sent' && new Date(quote.expires_at).getTime() > Date.now() && <><textarea rows={2} placeholder="Explain a requested revision or reason for declining (required for those choices)." value={paymentDraft[quote.id]?.note || ''} onChange={e => setPaymentDraft(v => ({ ...v, [quote.id]: { ...v[quote.id], note: e.target.value } }))}/><div className="enterprise-inquiry-actions"><button className="btn btn-primary" disabled={!!busy} onClick={() => respondToQuote(quote, 'accepted')}>Accept quotation</button><button className="btn btn-secondary" disabled={!!busy} onClick={() => respondToQuote(quote, 'revision_requested')}>Discuss / negotiate price or terms</button><button className="btn btn-secondary" disabled={!!busy} onClick={() => respondToQuote(quote, 'declined')}>Decline</button></div></>}
        {quote.status === 'revision_requested' && <p><b>Your requested changes:</b> {quote.response_note || 'HySmart will review your requested changes and send an updated quotation.'}</p>}
        {quote.status === 'accepted' && enterpriseData.payments.some(payment => payment.quote_id === quote.id && payment.status === 'pending') && <Notice type="info">A payment submission is already pending. You do not need to submit another payment. HySmart will review it and update the status here.{enterpriseData.payments.some(payment => payment.quote_id === quote.id && payment.payment_method === 'paystack' && payment.status === 'pending' && payment.paystack_authorization_url) && <> You can resume the secure Paystack checkout from the payment record below.</>}</Notice>}{quote.status === 'accepted' && enterpriseData.payments.some(payment => payment.quote_id === quote.id && payment.status === 'verified') && <Notice type="success">Your payment has been verified. HySmart is completing the separate subscription activation step.</Notice>}{quote.status === 'accepted' && !enterpriseData.payments.some(payment => payment.quote_id === quote.id && ['pending','verified'].includes(payment.status)) && new Date(quote.expires_at).getTime() <= Date.now() && <Notice type="warning">This quotation has expired. Contact HySmart to request a revised quotation before making payment.</Notice>}{quote.status === 'accepted' && !enterpriseData.payments.some(payment => payment.quote_id === quote.id && ['pending','verified'].includes(payment.status)) && new Date(quote.expires_at).getTime() > Date.now() && <div className="enterprise-payment-panel" style={{ marginTop: 12 }}><b>Pay this accepted quotation</b><p>Exact amount due: ₦{Number(quote.amount_naira).toLocaleString('en-NG')}</p><div className="enterprise-inquiry-grid"><label>Payment date / time<input type="datetime-local" value={paymentDraft[quote.id]?.paidAt || new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0,16)} onChange={e => setPaymentDraft(v => ({ ...v, [quote.id]: { ...v[quote.id], paidAt: e.target.value } }))}/></label><label>Bank transfer reference<input value={paymentDraft[quote.id]?.reference || ''} onChange={e => setPaymentDraft(v => ({ ...v, [quote.id]: { ...v[quote.id], reference: e.target.value } }))} placeholder="Bank transaction reference"/></label></div><div className="enterprise-inquiry-actions">{(quote.accepted_payment_methods || ['paystack','bank_transfer','payment_proof']).includes('paystack') && <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => payEnterpriseQuote(quote, 'paystack')}>{busy===quote.id?'Opening Paystack…':'Pay securely with Paystack'}</button>}{(quote.accepted_payment_methods || ['paystack','bank_transfer','payment_proof']).includes('bank_transfer') && <button type="button" className="btn btn-secondary" disabled={!!busy || !quote.payment_instructions?.trim() || /^(nil|nill|none|n\/a|na|tbd|to be confirmed)$/i.test(quote.payment_instructions.trim())} onClick={() => payEnterpriseQuote(quote, 'bank_transfer')}>{busy===quote.id?'Submitting…':'Submit bank transfer details'}</button>}</div>{(quote.accepted_payment_methods || ['paystack','bank_transfer','payment_proof']).includes('payment_proof') && <><label>Upload transfer receipt / payment proof (JPG, PNG or PDF, max 5 MB)<input disabled={!!busy} type="file" accept="image/jpeg,image/png,application/pdf" onChange={e => setPaymentFiles(v => ({ ...v, [quote.id]: e.target.files?.[0] || null }))}/></label><button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => payEnterpriseQuote(quote, 'payment_proof')}>{busy===quote.id?'Uploading & submitting…':'Upload and submit payment proof'}</button></>}<p className="muted">Submitting evidence does not itself confirm payment. Your subscription is activated only after independent verification.</p></div>}
      </article>)}
      {enterpriseData.payments.map(payment => <article key={payment.id} className="content-card" style={{ margin: '10px 0' }}><b>Payment submission · {payment.status}</b><p>{payment.payment_method.replaceAll('_',' ')} · ₦{Number(payment.amount_naira).toLocaleString('en-NG')} · {new Date(payment.created_at).toLocaleString()}</p>{payment.rejection_reason && <p><b>Review note:</b> {payment.rejection_reason}</p>}{payment.status === 'pending' && payment.payment_method === 'paystack' && payment.paystack_authorization_url && <a className="btn btn-secondary" href={payment.paystack_authorization_url} target="_blank" rel="noreferrer">Resume secure Paystack checkout</a>}</article>)}
      {enterpriseData.maintenanceInvoices?.length > 0 && <><h3>Perpetual licence annual maintenance</h3><p className="muted">Annual maintenance is a flat ₦1,500,000 per company, not per branch. The invoice is issued seven days before its due date. Payment is independently verified by HySmart.</p>{enterpriseData.maintenanceInvoices.map(invoice => <article key={invoice.id} className="content-card" style={{margin:'10px 0'}}><b>{invoice.invoice_reference} · {invoice.status.replaceAll('_',' ')}</b><p>₦{Number(invoice.amount_naira).toLocaleString('en-NG')} · Due {new Date(invoice.due_at).toLocaleDateString()} · Service period {new Date(invoice.service_period_start).toLocaleDateString()} – {new Date(invoice.service_period_end).toLocaleDateString()}</p>{invoice.review_note && <p><b>Review note:</b> {invoice.review_note}</p>}{['due','rejected'].includes(invoice.status) && <div className="enterprise-payment-panel"><label>Bank transfer reference<input value={paymentDraft[`maintenance-${invoice.id}`]?.reference || ''} onChange={e=>setPaymentDraft(v=>({...v,[`maintenance-${invoice.id}`]:{...v[`maintenance-${invoice.id}`],reference:e.target.value}}))} placeholder="Bank transaction reference"/></label><button className="btn btn-primary" disabled={!!busy || !(paymentDraft[`maintenance-${invoice.id}`]?.reference || '').trim()} onClick={async()=>{setBusy(invoice.id);setError('');try{await apiRequest('/billing/enterprise/maintenance/payments/submit',{method:'POST',token:session.access_token,body:{invoiceId:invoice.id,paymentReference:paymentDraft[`maintenance-${invoice.id}`].reference,paidAt:new Date().toISOString()}});setEnterpriseData(await apiRequest('/billing/enterprise',{token:session.access_token}));setNotice('Annual maintenance payment submitted for independent verification.');}catch(e){setError(e.message||'Maintenance payment submission failed.');}finally{setBusy('');}}}>Submit maintenance payment</button></div>}</article>)}</>}
      {!enterpriseData.requests.length && !enterpriseData.quotes.length && !enterpriseData.payments.length && <p className="muted">No Enterprise request has been submitted yet. Select “Talk to HySmart & get an Enterprise quote” above to start your discussion.</p>}
    </section>}
    {status?.billingManagedByGroup && <div className="content-card group-managed-billing-note"><b>Standalone billing is disabled for this linked company.</b><p>Group Enterprise controls the company's station entitlement. Company Owner/Director and branch operating roles remain unchanged.</p><button className="btn btn-primary" onClick={()=>navigate('/group-enterprise')}>Open Group Enterprise workspace</button></div>}
    {inquiryOpen && <div className="enterprise-inquiry-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setInquiryOpen(false); }}>
      <section className="enterprise-inquiry-dialog" role="dialog" aria-modal="true" aria-labelledby="enterprise-inquiry-title">
        <button className="enterprise-inquiry-close" type="button" aria-label="Close quotation form" disabled={!!busy} onClick={() => setInquiryOpen(false)}><X size={19}/></button>
        <div className="enterprise-inquiry-heading"><span className="plan-icon"><Building size={20}/></span><div><span className="eyebrow">CORPORATE DEPLOYMENT</span><h2 id="enterprise-inquiry-title">Request an Enterprise quotation</h2><p>Tell us about your station network. HySmart will review the requirements before proposing pricing and implementation scope.</p></div></div>
        <form onSubmit={submitEnterpriseInquiry} className="enterprise-inquiry-form">
          <div className="enterprise-inquiry-grid">
            <label>Current number of branches (enter 0 if you are setting up)<input type="number" min="0" max="1000" required value={inquiry.currentBranches} onChange={(e) => setInquiry((v) => ({ ...v, currentBranches: e.target.value }))}/></label>
            <label>Number of branches you want to license (6+)<input type="number" min="6" max="1000" required value={inquiry.requiredBranches} onChange={(e) => setInquiry((v) => ({ ...v, requiredBranches: e.target.value }))}/></label>
          </div>
          <div className="enterprise-inquiry-grid">
            <label>Your name / decision-maker<input required maxLength={120} value={inquiry.contactName} onChange={(e) => setInquiry((v) => ({ ...v, contactName: e.target.value }))} placeholder="Full name"/></label>
            <label>Phone / WhatsApp number<input required type="tel" maxLength={40} value={inquiry.contactPhone} onChange={(e) => setInquiry((v) => ({ ...v, contactPhone: e.target.value }))} placeholder="+234…"/></label>
          </div>
          <div className="enterprise-inquiry-grid">
            <label>Preferred way to contact you<select value={inquiry.preferredContact} onChange={(e) => setInquiry((v) => ({ ...v, preferredContact: e.target.value }))}><option value="email">Email</option><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option></select></label>
            <label>Indicative monthly budget (optional)<input maxLength={120} value={inquiry.budgetRange} onChange={(e) => setInquiry((v) => ({ ...v, budgetRange: e.target.value }))} placeholder="Open to discussion"/></label>
          </div>
          <label>Deployment or configuration requirements<textarea rows={3} maxLength={1800} value={inquiry.deploymentNeeds} onChange={(e) => setInquiry((v) => ({ ...v, deploymentNeeds: e.target.value }))} placeholder="For example: head-office oversight, branch structure, existing workflows or required configuration."/></label>
          <label>Training and support requirements<textarea rows={2} maxLength={1200} value={inquiry.supportNeeds} onChange={(e) => setInquiry((v) => ({ ...v, supportNeeds: e.target.value }))} placeholder="Tell us about staff onboarding, training and support expectations."/></label>
          <div className="enterprise-inquiry-disclosure"><ShieldCheck size={17}/><span>The existing Owner/Director → Branch Manager → Attendant workflow remains the foundation. Enterprise configuration is scoped around your company; new features and integrations are assessed and quoted separately. Submitting this request starts a discussion only. You can negotiate the scope, price and payment terms before accepting any quotation; there is no payment commitment at this stage.</span></div>
          <div className="enterprise-inquiry-actions"><button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => setInquiryOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={!!busy || loading}><Send size={16}/>{busy === 'enterprise' ? 'Submitting request…' : 'Submit quotation request'}</button></div>
        </form>
      </section>
    </div>}
    <div className="billing-footnote"><ShieldCheck size={17}/><span>Payments for Starter and Multi-Branch are verified by HySmart's server with Paystack. This is a manual monthly payment, not automatic recurring billing. Renew before the paid-through date to avoid interruption. A plan change takes effect immediately; unused time is not prorated.</span></div>
    <div className="billing-footnote"><CreditCard size={17}/><span>Enterprise subscriptions are quoted individually. The agreed monthly price, branch capacity, implementation scope and payment terms must be confirmed before activation. Enterprise is not available through public fixed-price checkout.</span></div>
    <div className="billing-footnote"><Headset size={17}/><span>For help with an existing subscription or quotation request, use Support & FAQs. Never send passwords, payment-card details or API credentials in a support message.</span></div>
  </div></main>;
}
