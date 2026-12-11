import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, ChevronDown, ChevronRight, CircleHelp, X, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';

const ROLE_PATHS = {
  owner: [
    { path: '/stations', target: 'branch-create', title: 'Create your first branch', action: 'Open Stations & branches', instruction: 'Choose “Add branch”. Enter the real branch name and full address, then save. Use a separate branch record for each physical station.', next: 'After saving, configure the fuel products and equipment for this branch.', why: 'Every sale, shift, stock record and report must belong to the correct branch.' },
    { path: '/inventory', target: 'inventory-branch', title: 'Set up fuel products and stock', action: 'Open Fuel inventory', instruction: 'Select the correct branch. Add each fuel product using the correct unit (litres or kilograms for LPG). Then enter real tank and stock details. Do not create sample equipment records.', next: 'Continue to pumps, nozzles and operational controls after products and tanks exist.', why: 'Correct product units and equipment links prevent inaccurate meter and stock records.' },
    { path: '/controls', target: 'controls-branch', title: 'Connect pumps, tanks and nozzles', action: 'Open Tank & cash controls', instruction: 'Select the branch and create or review pumps and nozzles. Confirm each nozzle is linked to the correct pump, tank and fuel product. Review the available opening-meter and approval controls.', next: 'Invite the people who will operate and supervise this branch.', why: 'Valid equipment relationships are required before the station can safely record sales.' },
    { path: '/team', target: 'team-invite', title: 'Invite your team', action: 'Open People & invites', instruction: 'Invite each person using their correct email and assign only the role and branch they need. Give managers manager access and attendants attendant access. Never share one login among staff.', next: 'Ask each invited user to accept the invitation and sign in with their own account.', why: 'Individual accounts preserve branch access boundaries and an accountable activity history.' },
    { path: '/governance', title: 'Review controls and approvals', action: 'Open Audit & disputes', instruction: 'Review the available approval, audit and dispute controls. Make sure staff understand that actual meter readings and money received must be recorded accurately; variances must be investigated, not hidden.', next: 'Have the manager and assigned attendants complete their first shift setup.', why: 'Approval and audit controls help protect financial and operational records.' },
    { path: '/attendance', target: 'attendance-branch', title: 'Prepare the first shift', action: 'Open Attendance', instruction: 'Select the correct branch and follow the attendance and shift-opening process shown to your role. The assigned team must submit actual opening meter readings for approval where required.', next: 'Confirm opening readings are approved before treating the branch as ready for official sales.', why: 'A branch record alone does not mean the equipment and shift are ready for official transactions.' },
    { path: '/sales', target: 'sales-branch', title: 'Review the first sales and reconciliation', action: 'Open Sales & reconciliation', instruction: 'After an authorised shift is open and readings are approved, record real collections and review reconciliation. Check the payment method, amount and shift before submitting.', next: 'Review branch reports to monitor performance and exceptions.', why: 'Reconciliation helps compare recorded sales with money actually received.' },
    { path: '/reports', target: 'reports-run', title: 'Monitor company performance', action: 'Open Financial reports', instruction: 'Choose the appropriate period and branch scope. Review sales, collections, expenses and variances. Compare branches using the available reports.', next: 'Your initial setup path is complete. Return here whenever you add a branch or onboard new staff.', why: 'Routine review helps directors identify unusual results early.' },
  ],
  manager: [
    { path: '/attendance', target: 'attendance-branch', title: 'Check your assigned branch and shift', action: 'Open Attendance', instruction: 'Confirm the selected branch is the one assigned to you. Follow the on-screen attendance and shift steps. Do not open or approve records for another branch.', next: 'Check equipment readiness and outstanding approvals.', why: 'A correct branch and shift context keeps daily records properly assigned.' },
    { path: '/inventory', target: 'inventory-branch', title: 'Check fuel and equipment readiness', action: 'Open Fuel inventory', instruction: 'Review the active fuel products, tanks, pumps and nozzles for your branch. Report missing or incorrectly linked equipment to the company owner; do not create duplicate records.', next: 'Review meter approvals and controls before sales begin.', why: 'Accurate equipment setup is essential for trustworthy sales and stock records.' },
    { path: '/controls', target: 'controls-branch', title: 'Review meter readings and controls', action: 'Open Tank & cash controls', instruction: 'Check opening readings and pending approvals for the active shift. Verify the actual meter total and correct unit. Escalate discrepancies rather than guessing.', next: 'Support attendants with their sales and collection workflow.', why: 'Approved readings provide the basis for accountable sales recording.' },
    { path: '/sales', target: 'sales-branch', title: 'Supervise sales and collections', action: 'Open Sales & reconciliation', instruction: 'Review recorded sales and collections for your branch. Check amounts, payment methods and shift assignment. Investigate differences before closing or handing over.', next: 'Review alerts and resolve or escalate outstanding issues.', why: 'Frequent checks reduce end-of-day reconciliation surprises.' },
    { path: '/alerts', title: 'Resolve operational alerts', action: 'Open Operational alerts', instruction: 'Open each relevant alert, read the full details and follow the permitted action. Escalate matters that require company-owner approval.', next: 'Use this guide again when training a new team member.', why: 'Timely attention keeps branch operations visible and controlled.' },
  ],
  attendant: [
    { path: '/attendance', target: 'attendance-branch', title: 'Start with your attendance', action: 'Open My attendance', instruction: 'Select your assigned branch if prompted, then follow the attendance action available to your account. Confirm the shift shown is yours.', next: 'Check your assigned pump and opening meter instructions.', why: 'Your records must be linked to your own authorised shift.' },
    { path: '/sales', target: 'sales-branch', title: 'Enter your actual meter reading', action: 'Open Sales & reconciliation', instruction: 'Choose the assigned open shift, pump and nozzle. Read the actual cumulative meter display and enter it in the correct unit. Never estimate or invent a reading.', next: 'Submit the reading and wait for the required approval before recording eligible collections.', why: 'Accurate meter readings protect sales calculations and shift accountability.' },
    { path: '/sales', target: 'sales-branch', title: 'Record money actually received', action: 'Continue in Sales & reconciliation', instruction: 'Choose the eligible approved reading and record only the money actually received. Check amount and payment method before submitting. Do not repeatedly resubmit if the result is unclear; check the transaction first.', next: 'Review the saved result and tell your manager about any mismatch.', why: 'Collections must match real payments and the correct open shift.' },
    { path: '/accountability', title: 'Complete handover records', action: 'Open Money handovers', instruction: 'When your role and workflow require a handover, record the actual amount and recipient details shown. Confirm the details before submitting.', next: 'Ask your manager to resolve any discrepancy or blocked action.', why: 'Clear handovers make responsibility for cash and shift records traceable.' },
  ],
  general: [
    { path: '/', title: 'Understand your workspace', action: 'Open Overview', instruction: 'Review the dashboard and use only the modules available to your account. Your access is controlled by your company role and branch assignment.', next: 'Open the User guide for instructions matched to your role.', why: 'The workspace only exposes actions your account is authorised to perform.' },
    { path: '/user-guide', title: 'Read your role-specific guide', action: 'Open User guide', instruction: 'Follow the workflow that matches your assigned role. If a page or action is unavailable, ask your company owner or branch manager to review your access.', next: 'Use the Help assistant whenever you need a reminder.', why: 'Role-specific instructions help prevent mistakes and unauthorised actions.' },
  ],
};

function safeRead(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; }
}

export default function SmartCoach({ userId, role = 'general' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const steps = ROLE_PATHS[role] || ROLE_PATHS.general;
  const storageKey = `hysmart-smart-coach:${userId || 'user'}:${role}`;
  const [progress, setProgress] = useState(() => safeRead(storageKey));
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [coachIssue, setCoachIssue] = useState(null);
  const [spotlightActive, setSpotlightActive] = useState(false);

  useEffect(() => { setProgress(safeRead(storageKey)); }, [storageKey]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(progress)); } catch { /* Device storage is optional. */ }
  }, [progress, storageKey]);
  useEffect(() => {
    if (!userId) return;
    const firstSeenKey = `${storageKey}:seen`;
    try {
      if (!localStorage.getItem(firstSeenKey)) {
        setOpen(true);
        localStorage.setItem(firstSeenKey, '1');
      }
    } catch { setOpen(true); }
  }, [storageKey, userId]);

  useEffect(() => {
    const handleInvalid = (event) => {
      const field = event.target;
      if (!field || !field.validationMessage) return;
      const label = field.labels?.[0]?.innerText?.trim() || field.getAttribute('aria-label') || field.name || field.id || 'this field';
      setCoachIssue({ field, label, message: field.validationMessage });
      setOpen(true);
    };
    document.addEventListener('invalid', handleInvalid, true);
    return () => {
      document.removeEventListener('invalid', handleInvalid, true);
    };
  }, []);

  const completed = Array.isArray(progress.completed) ? progress.completed : [];
  const currentIndex = useMemo(() => {
    const routeIndex = steps.findIndex((step) => step.path === location.pathname);
    if (routeIndex >= 0 && !completed.includes(routeIndex)) return routeIndex;
    const firstPending = steps.findIndex((_, index) => !completed.includes(index));
    return firstPending >= 0 ? firstPending : Math.max(0, steps.length - 1);
  }, [steps, location.pathname, completed]);
  const current = steps[currentIndex];
  const isCurrentRoute = current?.path === location.pathname;
  const allComplete = completed.length >= steps.length;

  useEffect(() => {
    document.querySelectorAll('[data-coach-highlight]').forEach((node) => node.removeAttribute('data-coach-highlight'));
    if (!spotlightActive || !isCurrentRoute || !current?.target) return undefined;
    const target = document.querySelector(`[data-coach-target="${current.target}"]`);
    if (!target) return undefined;
    target.setAttribute('data-coach-highlight', 'true');
    target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    return () => target.removeAttribute('data-coach-highlight');
  }, [spotlightActive, isCurrentRoute, current?.target, location.pathname]);

  function markComplete() {
    setSpotlightActive(false);
    setProgress((value) => ({ ...value, completed: [...new Set([...(Array.isArray(value.completed) ? value.completed : []), currentIndex])] }));
  }
  function reset() { setProgress({ completed: [] }); setShowAll(false); }
  function goNext() {
    const nextIndex = steps.findIndex((_, index) => index > currentIndex && !completed.includes(index));
    const target = nextIndex >= 0 ? nextIndex : steps.findIndex((_, index) => !completed.includes(index));
    if (target >= 0) navigate(steps[target].path);
    else navigate('/');
  }

  return (
    <>
      {!open && <button type="button" className="smart-coach-launcher" onClick={() => setOpen(true)} aria-label="Open HySmart setup assistant"><Bot size={20}/><span>Help me</span></button>}
      {open && <section className="smart-coach-panel" aria-label="HySmart guided assistant">
        <header className="smart-coach-header"><span className="smart-coach-avatar"><Sparkles size={18}/></span><div><b>HySmart Smart Coach</b><small>{role === 'owner' ? 'Company owner guide' : role === 'manager' ? 'Branch manager guide' : role === 'attendant' ? 'Attendant guide' : 'Workspace guide'}</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Minimise assistant"><X size={17}/></button></header>
        <div className="smart-coach-progress"><div><span>{completed.length} of {steps.length} steps completed</span><b>{Math.round((completed.length / steps.length) * 100)}%</b></div><span className="smart-coach-progress-track"><i style={{ width: `${(completed.length / steps.length) * 100}%` }}/></span></div>
        {coachIssue && <div className="smart-coach-validation" role="alert"><b>Let's resolve this together</b><span><strong>{coachIssue.label}:</strong> {coachIssue.message}</span>{coachIssue.requestId && <small>Support reference: {coachIssue.requestId}</small>}{coachIssue.field && <button type="button" onClick={() => { coachIssue.field?.focus?.(); setCoachIssue(null); }}>Focus the field</button>}<button type="button" aria-label="Dismiss validation guidance" onClick={() => setCoachIssue(null)}>Dismiss</button></div>}
        {allComplete ? <div className="smart-coach-body"><span className="smart-coach-success"><CheckCircle2 size={20}/> Guided journey completed</span><h3>You’re ready to keep operating.</h3><p>Continue using the workspace checklist and role-specific user guide whenever you add a branch, change responsibilities or need a refresher.</p><button className="smart-coach-secondary" onClick={reset}><RotateCcw size={15}/> Restart guide</button></div> : <div className="smart-coach-body"><span className="smart-coach-kicker">{isCurrentRoute ? 'YOU ARE ON THE RIGHT PAGE' : 'YOUR NEXT TASK'}</span><h3>{current.title}</h3><p className="smart-coach-instruction">{current.instruction}</p><div className="smart-coach-tip"><b>Why this matters</b><span>{current.why}</span></div><div className="smart-coach-next"><b>What happens next</b><span>{current.next}</span></div>
          {!isCurrentRoute ? <button type="button" className="btn btn-primary smart-coach-primary" onClick={() => { setSpotlightActive(false); navigate(current.path); }}>{current.action}<ChevronRight size={16}/></button> : <><button type="button" className="btn btn-primary smart-coach-primary" onClick={() => setSpotlightActive((value) => !value)}>{spotlightActive ? 'Hide on-screen highlight' : 'Show me where to start'}<ChevronRight size={16}/></button><button type="button" className="smart-coach-secondary" onClick={markComplete}><CheckCircle2 size={16}/> I’ve completed this step</button><button type="button" className="smart-coach-secondary" onClick={goNext}>Go to the next step <ChevronRight size={15}/></button></>}
        </div>}
        <button type="button" className="smart-coach-all-toggle" onClick={() => setShowAll((value) => !value)}><CircleHelp size={15}/>{showAll ? 'Hide journey' : 'See the full journey'}<ChevronDown size={15}/></button>
        {showAll && <ol className="smart-coach-journey">{steps.map((step, index) => <li key={`${step.path}-${index}`} className={completed.includes(index) ? 'is-complete' : index === currentIndex ? 'is-current' : ''}><span>{completed.includes(index) ? <CheckCircle2 size={15}/> : `${index + 1}.`}</span><button type="button" onClick={() => { setSpotlightActive(false); navigate(step.path); }}>{step.title}</button></li>)}</ol>}
        <footer className="smart-coach-footer">Guidance is based on your assigned role and existing workflows. It never submits records or changes permissions for you.</footer>
      </section>}
    </>
  );
}
