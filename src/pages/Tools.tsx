import { BriefcaseBusiness, CalendarPlus } from 'lucide-react';
import { navigate } from '../router';
import { PageHeader, Segmented } from '../components/ui';
import { DateMath } from './DateMath';
import { Work } from './Work';

export function Tools({ tab }: { tab: 'dates' | 'work' }) {
  return (
    <>
      <PageHeader title="Tools" subtitle={tab === 'dates' ? 'Add or subtract time from any date' : 'Work experience across all your jobs'} />
      <div className="mb-4 max-w-xl">
        <Segmented label="Tool" value={tab} onChange={(v) => navigate(`/tools/${v}`)} options={[
          { value: 'dates', label: 'Add/Sub date', icon: CalendarPlus },
          { value: 'work', label: 'Working data', icon: BriefcaseBusiness },
        ]} />
      </div>
      {tab === 'dates' ? <DateMath /> : <Work />}
    </>
  );
}
