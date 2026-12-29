import { useAuth } from '../features/auth/AuthContext';
import SectionHeader from '../components/SectionHeader';
import CompanyTankAccountabilityCentre from '../components/CompanyTankAccountabilityCentre';

export default function CompanyTankAccountabilityPage() {
  const { session } = useAuth();
  return <>
    <SectionHeader eyebrow="COMPANY OVERSIGHT" title="Tank & fuel accountability" description="Review every branch tank, fuel received, approved sales, remaining book stock, physical gauge evidence, ATG readings and pending delivery decisions." />
    <CompanyTankAccountabilityCentre token={session?.access_token} />
  </>;
}
