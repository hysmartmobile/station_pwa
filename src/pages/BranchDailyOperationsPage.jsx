import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SectionHeader from '../components/SectionHeader';
import Notice from '../components/Notice';
import BranchDailyOperationsPanel from '../components/BranchDailyOperationsPanel';
import { useAuth } from '../features/auth/AuthContext';
import { apiRequest } from '../lib/api';

export default function BranchDailyOperationsPage(){
  const {session}=useAuth();
  const [branches,setBranches]=useState([]);
  const [isOwner,setIsOwner]=useState(false);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let alive=true;if(!session?.access_token){setBranches([]);setLoading(false);return()=>{alive=false;};}apiRequest('/stations',{token:session.access_token}).then(async rows=>{if(!alive)return;setBranches((Array.isArray(rows)?rows:rows?.stations||[]).map(s=>({stationId:s.id,branch:s.name,address:s.address,status:s.status})));const profile=await apiRequest('/me',{token:session.access_token}).catch(()=>null);if(alive)setIsOwner((profile?.companies||[]).some(company=>company.status==='active'&&['COMPANY_OWNER','COMPANY_ADMIN','COMPANY_DIRECTOR'].includes(company.role)));}).catch(e=>{if(alive)setError(e.message||'Could not load authorised branches.');}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[session?.access_token]);
  return <><SectionHeader eyebrow="BRANCH OPERATIONS" title="Daily operations & tank intelligence" description="Inspect daily meter readings, tank balances, sales, cashier shifts, collections and reconciliation records for the branches you are authorised to manage."/>{error&&<Notice type="error">{error}</Notice>}{isOwner&&<section className="content-card owner-daily-review-links"><div className="card-heading"><h2>Company leadership review</h2><p>This statement is for monitoring branch performance. It does not approve submissions or replace the formal review registers.</p></div><div className="tabs-row"><Link className="btn btn-primary" to="/tank-accountability">Review delivery-gauge approvals</Link><Link className="btn btn-outline" to="/inventory">Review fuel prices & stock records</Link><Link className="btn btn-outline" to="/payroll">Review payroll & expenses</Link><Link className="btn btn-outline" to="/governance">Review reversals & disputes</Link></div></section>}{loading?<p className="loading-line">Loading authorised branches…</p>:branches.length?<BranchDailyOperationsPanel branches={branches}/>:<Notice type="warning">No branch is currently assigned to this account. Ask your company owner or director to check your branch assignment.</Notice>}</>;
}
