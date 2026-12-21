import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock3, CreditCard, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

const DAY_MS = 24 * 60 * 60 * 1000;
const dateLabel = value => value ? new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

function remaining(dueAt, now) {
  if (!dueAt || !Number.isFinite(new Date(dueAt).getTime())) return { label: 'Renewal date not recorded', tone: 'neutral' };
  const delta = new Date(dueAt).getTime() - now;
  if (delta > 0) {
    const days = Math.ceil(delta / DAY_MS);
    return { label: `${days} ${days === 1 ? 'day' : 'days'} remaining`, tone: days <= 7 ? 'warning' : 'good' };
  }
  const days = Math.floor(Math.max(0, -delta) / DAY_MS);
  return { label: days === 0 ? 'Due today' : `${days} ${days === 1 ? 'day' : 'days'} overdue`, tone: days === 0 ? 'warning' : 'danger' };
}

export default function SubscriptionCountdownCard({ countdown, subscription, billingManagedByGroup = false }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (!countdown) return null;

  const perpetual = countdown.kind === 'perpetual_maintenance';
  const trial = countdown.kind === 'trial';
  const primary = remaining(countdown.dueAt, now);
  const maintenance = countdown.maintenance;
  const maintenanceCountdown = maintenance ? remaining(maintenance.dueAt, now) : null;
  const pendingVerification = maintenance?.paymentStatus === 'pending_verification';
  const isOverdue = primary.tone === 'danger' || (maintenanceCountdown?.tone === 'danger' && !pendingVerification);
  const isDueSoon = primary.tone === 'warning' || (maintenanceCountdown?.tone === 'warning' && !pendingVerification);
  const stateTone = isOverdue ? 'danger' : isDueSoon ? 'warning' : primary.tone === 'neutral' && !perpetual ? 'neutral' : 'good';
  const title = perpetual ? 'Perpetual software licence' : countdown.label;
  const dueDescription = perpetual
    ? 'Your software licence does not expire. Only annual maintenance requires renewal.'
    : trial ? 'Your trial access ends on the date shown below.'
      : billingManagedByGroup ? 'Your company access follows the Group Enterprise renewal date.'
        : 'Your next subscription or prepaid licence renewal date is shown below.';
  const daysText = perpetual ? 'NO LICENCE EXPIRY' : trial && primary.tone === 'danger' ? `Trial ended ${primary.label.replace(' overdue', ' ago')}` : primary.label;

  return <section className={`subscription-countdown-card subscription-countdown-${stateTone}`} aria-label="Subscription and licence countdown">
    <div className="subscription-countdown-top">
      <span className="subscription-countdown-icon">{perpetual ? <ShieldCheck size={20}/> : trial ? <Clock3 size={20}/> : <CalendarClock size={20}/>}</span>
      <div className="subscription-countdown-heading">
        <span className="subscription-countdown-eyebrow">SUBSCRIPTION &amp; LICENCE</span>
        <h2>{title}</h2>
        <p>{dueDescription}</p>
      </div>
      <span className={`subscription-countdown-state subscription-countdown-state-${stateTone}`}>{trial ? (isOverdue ? 'Trial ended' : 'Trial active') : isOverdue ? 'Payment overdue' : isDueSoon ? 'Renewal approaching' : perpetual ? 'Perpetual' : primary.tone === 'neutral' ? 'Date unavailable' : 'Active'}</span>
    </div>

    <div className="subscription-countdown-main">
      <div className="subscription-countdown-number" aria-live="polite">{daysText}</div>
      <div className="subscription-countdown-date">
        <small>{perpetual ? 'SOFTWARE LICENCE' : trial ? 'TRIAL ENDS' : 'RENEWAL / EXPIRY DATE'}</small>
        <strong>{perpetual ? 'No expiry date' : dateLabel(countdown.dueAt) || 'Not recorded'}</strong>
      </div>
    </div>

    {perpetual && maintenance && <div className={`subscription-maintenance-countdown ${pendingVerification ? 'is-pending' : maintenanceCountdown?.tone || 'neutral'}`}>
      <div className="subscription-maintenance-copy">
        <b>Annual maintenance renewal</b>
        <span>{pendingVerification ? 'Payment submitted and awaiting independent verification.' : maintenanceCountdown?.label}</span>
        <small>{maintenance.dueAt ? `Due ${dateLabel(maintenance.dueAt)}` : 'The annual maintenance due date has not been recorded.'}{maintenance.amountNaira ? ` · ₦${Number(maintenance.amountNaira).toLocaleString('en-NG')}` : ''}</small>
      </div>
      {pendingVerification ? <span className="subscription-maintenance-status">Verification pending</span> : <CreditCard size={19}/>}
    </div>}

    {countdown.kind === 'none' && <p className="subscription-countdown-note">No active subscription or trial end date is recorded for this company. The countdown will appear when the authoritative billing record is available; no expiry date has been assumed.</p>}
    {!perpetual && countdown.kind !== 'none' && countdown.state === 'due' && <p className="subscription-countdown-note">Your renewal date has arrived. Please complete payment and allow independent verification. Essential station operations remain available under the applicable billing policy.</p>}
    {perpetual && !maintenance && <p className="subscription-countdown-note">The perpetual licence is active. Annual maintenance renewal details are not currently available in the billing record; contact HySmart support to confirm the next due date.</p>}

    <div className="subscription-countdown-footer">
      <span>{countdown.kind === 'none' ? 'Billing record unavailable' : subscription?.plan === 'enterprise' ? `${Number(subscription.branch_limit || 0).toLocaleString('en-NG')} contracted branches` : billingManagedByGroup ? 'Group-managed billing' : subscription?.plan ? `${subscription.plan === 'multi' ? 'Multi-Branch' : 'Starter'} plan` : 'Trial access'}</span>
      <Link to="/billing">View billing &amp; payment details <span aria-hidden="true">→</span></Link>
    </div>
  </section>;
}
