import { useEffect, useState } from 'react';
import SectionHeader from '../components/SectionHeader';
import Notice from '../components/Notice';
import BranchDailyOperationsPanel from '../components/BranchDailyOperationsPanel';
import { useAuth } from '../features/auth/AuthContext';
import { apiRequest } from '../lib/api';

export default function BranchDailyOperationsPage(){
  const {session}=useAuth();
  const [branches,setBranches]=useState([]);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let alive=true;if(!session?.access_token){setBranches([]);setLoading(false);return()=>{alive=false;};}apiRequest('/stations',{token:session.access_token}).then(rows=>{if(alive)setBranches((Array.isArray(rows)?rows:rows?.stations||[]).map(s=>({stationId:s.id,branch:s.name,address:s.address,status:s.status})));}).catch(e=>{if(alive)setError(e.message||'Could not load assigned branches.');}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[session?.access_token]);
  return <><SectionHeader eyebrow="BRANCH OPERATIONS" title="Daily operations & tank intelligence" description="Inspect daily meter readings, tank balances, sales, cashier shifts, collections and reconciliation records for the branches you are authorised to manage."/>{error&&<Notice type="error">{error}</Notice>}{loading?<p className="loading-line">Loading authorised branches…</p>:branches.length?<BranchDailyOperationsPanel branches={branches}/>:<Notice type="warning">No branch is currently assigned to this account. Ask your company owner or director to check your branch assignment.</Notice>}</>;
}
