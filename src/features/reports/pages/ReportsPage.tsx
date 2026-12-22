import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LoadingState } from '../../../core/ui';

const DashboardPage = lazy(() => import('../../dashboard/pages/DashboardPage'));
const FinancePage = lazy(() => import('../../finance/pages/FinancePage'));

export type ReportPeriod = 'today' | 'this_week' | 'this_month' | 'overall';
export interface ReportPageProps {
  /** Hisobotlar sahifasida: sarlavha o'rnida Statistika/Moliya tablari */
  title?: React.ReactNode;
  /** Davr ikkala tabda bir xil qoladi (URL'da) */
  period?: ReportPeriod;
  onPeriod?: (p: ReportPeriod) => void;
}

type Tab = 'stats' | 'finance';
const PERIODS: ReportPeriod[] = ['today', 'this_week', 'this_month', 'overall'];

/**
 * «Hisobotlar»: Statistika va Moliya bitta sarlavhada (tab ustida tab bo'lmasin — audit 9).
 * Tab `?tab=`, davr `?p=` da saqlanadi: tab almashsa ham davr o'zgarmaydi, havola bilan ulashsa bo'ladi.
 */
const ReportsPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'finance' ? 'finance' : 'stats';
  const rawP = params.get('p') as ReportPeriod | null;
  const period: ReportPeriod = rawP && PERIODS.includes(rawP) ? rawP : 'today';

  const go = (next: { tab?: Tab; p?: ReportPeriod }) => {
    const t = next.tab ?? tab;
    const p = next.p ?? period;
    const q: Record<string, string> = {};
    if (t === 'finance') q.tab = t;
    if (p !== 'today') q.p = p;
    setParams(q, { replace: true });
  };

  const title = (
    <span role="tablist" aria-label="Hisobotlar" className="inline-flex items-baseline gap-5">
      {([
        ['stats', 'Statistika'],
        ['finance', 'Moliya'],
      ] as const).map(([k, label]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={tab === k}
          onClick={() => go({ tab: k })}
          className={`cursor-pointer border-b-[3px] pb-0.5 transition ${
            tab === k ? 'border-brand text-ink' : 'border-transparent text-subtle hover:text-muted'
          }`}
        >
          {label}
        </button>
      ))}
    </span>
  );

  const props = { title, period, onPeriod: (p: ReportPeriod) => go({ p }) };
  return (
    <Suspense fallback={<LoadingState className="min-h-[40vh]" />}>
      {tab === 'finance' ? <FinancePage {...props} /> : <DashboardPage {...props} />}
    </Suspense>
  );
};

export default ReportsPage;
