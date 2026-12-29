import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, RefreshCw, Send, ShieldCheck, MessageSquare } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import Notice from '../components/Notice';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../features/auth/AuthContext';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';

const statusLabels = {
  awaiting_manager_response: 'Awaiting manager response',
  response_submitted: 'Response submitted',
  clarification_required: 'Clarification required',
  resolved: 'Resolved',
  reopened: 'Reopened',
};

const dateLabel = value => value ? new Date(value).toLocaleString() : '—';

export default function ManagementQueriesPage() {
  const { session } = useAuth();
  const [searchParams] = useSearchParams();
  const token = session?.access_token;
  const [profile, setProfile] = useState(null);
  const [queries, setQueries] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [selectedBranch, setSelectedBranch] = useState(() => searchParams.get('stationId') || '');
  const [subject, setSubject] = useState(() => searchParams.get('subject') || '');
  const [requestDetails, setRequestDetails] = useState(() => searchParams.get('details') || '');
  const [creating, setCreating] = useState(false);
  const [responseMessage, setResponseMessage] = useState('');
  const [responseFiles, setResponseFiles] = useState([]);
  const [submittingResponse, setSubmittingResponse] = useState(false);
  const [leadershipMessage, setLeadershipMessage] = useState('');
  const [transitioning, setTransitioning] = useState(false);


  const isLeader = Boolean(profile?.companies?.some(company =>
    company.status === 'active' &&
    ['COMPANY_OWNER', 'COMPANY_DIRECTOR'].includes(String(company.role || '').toUpperCase())
  ));
  const isManager = Boolean(profile?.stationMemberships?.some(membership =>
    membership.status === 'active' &&
    String(membership.role || '').toUpperCase() === 'STATION_MANAGER'
  ));

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const me = await apiRequest('/me', { token });
      setProfile(me);

      const [queryRows, branchRows] = await Promise.all([
        apiRequest('/management-queries', { token }),
        me.companies?.some(company =>
          company.status === 'active' &&
          ['COMPANY_OWNER', 'COMPANY_DIRECTOR'].includes(String(company.role || '').toUpperCase())
        )
          ? apiRequest('/management-queries/branches', { token })
          : Promise.resolve([]),
      ]);

      setQueries(Array.isArray(queryRows) ? queryRows : queryRows?.data || []);
      setBranches(Array.isArray(branchRows) ? branchRows : branchRows?.data || []);
    } catch (e) {
      setError(e.message || 'Unable to load Management Queries.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  const openQuery = useCallback(async id => {
    if (!token || !id) return;
    setSelectedId(id);
    setDetailLoading(true);
    setError('');
    try {
      const result = await apiRequest(`/management-queries/${id}`, { token });
      setDetail(result?.data || result);
    } catch (e) {
      setDetail(null);
      setError(e.message || 'Unable to load this query.');
    } finally {
      setDetailLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (selectedId && !queries.some(query => query.id === selectedId)) {
      setSelectedId('');
      setDetail(null);
    }
  }, [queries, selectedId]);

  async function createQuery(event) {
    event.preventDefault();
    if (!token || !isLeader || !selectedBranch) return;
    setCreating(true);
    setError('');
    setMessage('');
    try {
      const created = await apiRequest('/management-queries', {
        token,
        method: 'POST',
        body: {
          stationId: selectedBranch,
          subject: subject.trim(),
          details: requestDetails.trim(),
        },
      });
      setSubject('');
      setRequestDetails('');
      setSelectedBranch('');
      setMessage('Management request sent to the assigned Branch Manager.');
      window.dispatchEvent(new Event('hysmart:notifications-refresh'));
      await load();
      if (created?.id) await openQuery(created.id);
    } catch (e) {
      setError(e.message || 'Unable to create the management request.');
    } finally {
      setCreating(false);
    }
  }

  async function submitManagerResponse(event) {
    event.preventDefault();
    if (!token || !isManager || !detail?.id) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (responseFiles.length > 5) {
      setError('You can attach a maximum of 5 evidence files.');
      return;
    }
    const invalidFile = responseFiles.find(file =>
      !allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024
    );
    if (invalidFile) {
      setError('Evidence must be PDF, JPEG or PNG, with each file no larger than 5 MB.');
      return;
    }
    if (responseFiles.length && !supabase) {
      setError('Evidence upload is unavailable because storage is not configured.');
      return;
    }

    setSubmittingResponse(true);
    setError('');
    setMessage('');
    try {
      const evidencePaths = [];
      for (const file of responseFiles) {
        const signed = await apiRequest(`/management-queries/${detail.id}/evidence-upload`, {
          token,
          method: 'POST',
          body: { fileName: file.name, contentType: file.type },
        });
        const uploaded = await supabase.storage.from(signed.bucket).uploadToSignedUrl(
          signed.path,
          signed.token,
          file,
          { contentType: file.type, upsert: false }
        );
        if (uploaded.error) throw uploaded.error;
        evidencePaths.push(signed.path);
      }

      await apiRequest(`/management-queries/${detail.id}/transition`, {
        token,
        method: 'POST',
        body: {
          action: 'manager_response',
          message: responseMessage.trim(),
          evidencePaths,
        },
      });

      setResponseMessage('');
      setResponseFiles([]);
      setMessage('Your response has been submitted to Company leadership.');
      window.dispatchEvent(new Event('hysmart:notifications-refresh'));
      await load();
      await openQuery(detail.id);
    } catch (e) {
      setError(e.message || 'Unable to submit the management response.');
    } finally {
      setSubmittingResponse(false);
    }
  }

  async function submitLeadershipAction(action) {
    if (!token || !isLeader || !detail?.id) return;
    if (!leadershipMessage.trim()) {
      setError('Enter a message or reason before submitting this decision.');
      return;
    }

    setTransitioning(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/management-queries/${detail.id}/transition`, {
        token,
        method: 'POST',
        body: { action, message: leadershipMessage.trim() },
      });
      setLeadershipMessage('');
      const successText = {
        clarification_requested: 'Clarification requested from the Branch Manager.',
        resolved: 'Management query marked as resolved.',
        reopened: 'Management query reopened and returned to the Branch Manager.',
      };
      setMessage(successText[action] || 'Management query updated.');
      window.dispatchEvent(new Event('hysmart:notifications-refresh'));
      await load();
      await openQuery(detail.id);
    } catch (e) {
      setError(e.message || 'Unable to update this management query.');
    } finally {
      setTransitioning(false);
    }
  }

  const refresh = async () => {
    await load();
    if (selectedId) await openQuery(selectedId);
  };

  if (!loading && profile && !isLeader && !isManager) {
    return <Notice type="error">Management Queries are available only to Company Owners, Company Directors and assigned Branch Managers.</Notice>;
  }

  return <>
    <SectionHeader
      eyebrow="MANAGEMENT CONTROL"
      title="Management Queries"
      description={isLeader
        ? 'Issue formal requests to branch managers and review responses across your company.'
        : 'Review and respond to formal management requests assigned to your branch.'}
      action={<button className="btn btn-outline" type="button" onClick={refresh} disabled={loading}>
        <RefreshCw size={15} className={loading ? 'spin' : ''}/>
        {loading ? 'Refreshing…' : 'Refresh'}
      </button>}
    />
    {error && <Notice type="error">{error}</Notice>}
    {message && <Notice type="success">{message}</Notice>}

    {isLeader && <section className="content-card">
      <div className="card-heading">
        <Send/>
        <div>
          <h2>Issue a management request</h2>
          <p>Send a formal request to the assigned Branch Manager. The manager is accountable for reviewing and responding.</p>
        </div>
      </div>
      <form className="form-grid" onSubmit={createQuery}>
        <label>
          Branch
          <select value={selectedBranch} onChange={event => setSelectedBranch(event.target.value)} required>
            <option value="">Select branch</option>
            {branches.map(branch => <option key={branch.id} value={branch.id} disabled={!branch.managerAssignmentReady}>
              {branch.name} — {branch.managerName || 'No assigned manager'}{branch.managerAssignmentReady ? '' : ' (manager assignment required)'}
            </option>)}
          </select>
        </label>
        <label>
          Request subject
          <input value={subject} onChange={event => setSubject(event.target.value)} minLength={3} maxLength={180} required placeholder="Enter the management request subject"/>
        </label>
        <label>
          Request details
          <textarea value={requestDetails} onChange={event => setRequestDetails(event.target.value)} minLength={3} maxLength={10000} rows={5} required placeholder="Explain what the Branch Manager must review, provide or clarify."/>
        </label>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={creating || !selectedBranch || !subject.trim() || !requestDetails.trim()}>
            <Send size={15}/>{creating ? 'Sending request…' : 'Send to Branch Manager'}
          </button>
        </div>
      </form>
    </section>}

    <section className="content-card">
      <div className="card-heading">
        <ClipboardList/>
        <div>
          <h2>{isLeader ? 'Company-wide management requests' : 'Requests assigned to your branch'}</h2>
          <p>{queries.length} {queries.length === 1 ? 'request' : 'requests'} in your permitted scope.</p>
        </div>
      </div>
      {loading && !queries.length
        ? <p className="loading-line">Loading management queries…</p>
        : !queries.length
          ? <EmptyState icon={ShieldCheck} title="No management queries" description="New requests and responses will appear here when submitted."/>
          : <div className="record-list">
            {queries.map(query => <article className="record-row" key={query.id}>
              <span className="record-icon"><MessageSquare size={18}/></span>
              <div className="record-main">
                <div className="alert-title-row">
                  <b>{query.subject}</b>
                  <span className={`status-badge ${query.status === 'resolved' ? 'status-success' : 'status-pending'}`}>
                    {statusLabels[query.status] || query.status}
                  </span>
                </div>
                <small>{query.branchName || 'Branch'} · Manager: {query.managerName || 'Not available'}</small>
                <small>Created {dateLabel(query.created_at)}</small>
                <div className="form-actions">
                  <button className="btn btn-outline" type="button" onClick={() => openQuery(query.id)}>
                    View request
                  </button>
                </div>
              </div>
            </article>)}
          </div>}
    </section>

    {detailLoading && <p className="loading-line">Loading request details…</p>}
    {detail && <section className="content-card">
      <div className="card-heading">
        <ClipboardList/>
        <div>
          <h2>{detail.subject}</h2>
          <p>{detail.branchName || 'Branch'} · {statusLabels[detail.status] || detail.status}</p>
        </div>
      </div>
      <p>{detail.details}</p>
      <p className="report-footnote">Created by {detail.creatorName || 'Company leadership'} · {dateLabel(detail.created_at)}</p>
      <p className="report-footnote">Assigned manager: {detail.managerName || 'Not available'}</p>

      {Array.isArray(detail.events) && detail.events.length > 0 && <div className="content-card">
        <div className="card-heading">
          <ClipboardList/>
          <div>
            <h3>Management query history</h3>
            <p>Chronological record of submissions and decisions.</p>
          </div>
        </div>
        <div className="record-list">
          {detail.events.map((item, index) => <article className="record-row" key={item.id || `${item.action}-${index}`}>
            <span className="record-icon"><MessageSquare size={17}/></span>
            <div className="record-main">
              <b>{String(item.action || 'Update').replaceAll('_', ' ')}</b>
              <small>{item.actorName || 'User'}{item.actorRole ? ` � ${item.actorRole}` : ''} � {dateLabel(item.created_at)}</small>
              {item.message && <p>{item.message}</p>}
              {Array.isArray(item.evidence) && item.evidence.length > 0 && <div className="form-actions">
                {item.evidence.map((file, fileIndex) => file.url
                  ? <a className="btn btn-outline" href={file.url} target="_blank" rel="noopener noreferrer" key={file.path || fileIndex}>
                      View evidence {fileIndex + 1}
                    </a>
                  : <small key={file.path || fileIndex}>Evidence file unavailable</small>)}
              </div>}
            </div>
          </article>)}
        </div>
      </div>}

      {isManager && ['awaiting_manager_response', 'clarification_required', 'reopened'].includes(detail.status) && <div className="content-card">
        <div className="card-heading">
          <Send/>
          <div>
            <h3>Submit your management response</h3>
            <p>Provide a written response to Company leadership. Attach supporting evidence where necessary.</p>
          </div>
        </div>
        <form className="form-grid" onSubmit={submitManagerResponse}>
          <label>
            Response
            <textarea
              value={responseMessage}
              onChange={event => setResponseMessage(event.target.value)}
              minLength={1}
              maxLength={10000}
              rows={5}
              required
              placeholder="Explain the action taken, findings, or information requested."
            />
          </label>
          <label>
            Supporting evidence (optional; maximum 5 files, 5 MB each)
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              multiple
              onChange={event => setResponseFiles(Array.from(event.target.files || []))}
            />
          </label>
          {responseFiles.length > 0 && <p className="report-footnote">
            Selected: {responseFiles.map(file => file.name).join(', ')}
          </p>}
          <div className="form-actions">
            <button className="btn btn-primary" type="submit" disabled={submittingResponse || !responseMessage.trim()}>
              <Send size={15}/>{submittingResponse ? 'Submitting response' : 'Submit response to leadership'}
            </button>
          </div>
        </form>
      </div>}

      {isLeader && ['response_submitted', 'resolved'].includes(detail.status) && <div className="content-card">
        <div className="card-heading">
          <ShieldCheck/>
          <div>
            <h3>Leadership review</h3>
            <p>{detail.status === 'resolved'
              ? 'Reopen this query if further action or clarification is required.'
              : 'Review the Branch Manager response and record your decision.'}</p>
          </div>
        </div>
        <label>
          Decision message / reason
          <textarea
            value={leadershipMessage}
            onChange={event => setLeadershipMessage(event.target.value)}
            minLength={1}
            maxLength={10000}
            rows={4}
            placeholder="Enter your review, clarification request, resolution note or reason for reopening."
          />
        </label>
        <div className="form-actions">
          {detail.status === 'response_submitted' && <>
            <button className="btn btn-outline" type="button" disabled={transitioning || !leadershipMessage.trim()} onClick={() => submitLeadershipAction('clarification_requested')}>
              Request clarification
            </button>
            <button className="btn btn-primary" type="button" disabled={transitioning || !leadershipMessage.trim()} onClick={() => submitLeadershipAction('resolved')}>
              Mark as resolved
            </button>
          </>}
          {detail.status === 'resolved' && <button className="btn btn-outline" type="button" disabled={transitioning || !leadershipMessage.trim()} onClick={() => submitLeadershipAction('reopened')}>
            Reopen query
          </button>}
          {transitioning && <small>Updating query
</small>}
        </div>
      </div>}
    </section>}
  </>;
}
