import { EVAL_ROUTES } from '@app/constants/routes';
import { labZh } from '@app/labLocale';
import {
  ArrowUpRight,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  FlaskConical,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router';
import type { EvalSummary } from '@promptfoo/types';

const t = (zh: string, en: string) => (labZh ? zh : en);
export type Scope = 'all' | 'review' | 'passed' | 'empty';
export function group(run: EvalSummary): Scope {
  if (!run.numTests || !Number.isFinite(run.passRate)) {
    return 'empty';
  }
  return run.passRate === 100 ? 'passed' : 'review';
}
function percentage(n: number) {
  if (n > 99.99 && n < 100) {
    return '>99.99%';
  }
  if (n > 0 && n < 0.01) {
    return '<0.01%';
  }
  return (
    new Intl.NumberFormat(labZh ? 'zh-CN' : 'en', { maximumFractionDigits: 2 }).format(n) + '%'
  );
}
export function RunRate({ run }: { run: EvalSummary }) {
  const state = group(run);
  if (state === 'empty') {
    return <span>{t('暂无结果', 'No results')}</span>;
  }
  return (
    <span className="bp-rate" data-state={state}>
      <span className="bp-meter" aria-hidden="true">
        <meter value={run.passRate} min="0" max="100" />
      </span>
      <span>{percentage(run.passRate)}</span>
    </span>
  );
}
function Spotlight({ run }: { run: EvalSummary }) {
  const review = group(run) === 'review';
  const Icon = review ? CircleAlert : CircleCheck;
  const label = review
    ? t('最近需复查的评估', 'Latest run below 100%')
    : t('最近通过的评估', 'Latest fully passed run');
  return (
    <section className="bp-focus" data-review={review} aria-label={label}>
      <svg aria-hidden="true" viewBox="0 0 1000 180" preserveAspectRatio="none" className="bp-wave">
        {Array.from({ length: 28 }, (_, i) => (
          <path
            key={String(i * 3)}
            d={`M 260 ${205 + i * 3} C 520 ${170 - i * 5} 540 ${-50 + i * 8} 728 ${94 + i * 3} S 905 ${207 - i * 10} 1030 ${58 - i * 4}`}
          />
        ))}
      </svg>
      <div className="bp-focus-copy">
        <p className="bp-kicker">
          <Icon size={16} aria-hidden="true" />
          {label}
        </p>
        <h2>{run.description || run.evalId}</h2>
        <div className="bp-note">
          <span>
            <CalendarDays size={14} aria-hidden="true" />
            {new Date(run.createdAt).toLocaleString(labZh ? 'zh-CN' : 'en', {
              dateStyle: 'medium',
              timeStyle: 'medium',
            })}
          </span>
          <span>
            <FlaskConical size={14} aria-hidden="true" />
            {run.numTests} {t('条用例', 'tests')}
          </span>
        </div>
        <Link to={EVAL_ROUTES.DETAIL(run.evalId)}>
          {t('查看评估结果', 'View results')}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <div className="bp-ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="54" />
          <circle
            cx="60"
            cy="60"
            r="54"
            pathLength="100"
            strokeOpacity={run.passRate === 0 ? 0 : 1}
            strokeDasharray={`${Math.max(0, Math.min(100, run.passRate))} 100`}
            transform="rotate(-90 60 60)"
          />
        </svg>
        <strong>{percentage(run.passRate)}</strong>
        <span>{t('通过率', 'Pass rate')}</span>
      </div>
    </section>
  );
}
const scopes: [Scope, string][] = [
  ['all', t('全部', 'All')],
  ['review', t('需复查', 'Review')],
  ['passed', t('全部通过', 'Passed')],
  ['empty', t('暂无结果', 'No results')],
];
interface Props {
  runs: EvalSummary[];
  scope: Scope;
  onScope: (scope: Scope) => void;
  onRefresh: () => void;
  loading: boolean;
  error: string | null;
}
export function RunSummary({ runs, scope, onScope, onRefresh, loading, error }: Props) {
  const counts = { all: runs.length, review: 0, passed: 0, empty: 0 };
  let focus: EvalSummary | undefined;
  for (const run of runs) {
    const state = group(run);
    counts[state]++;
    if (state === 'empty') {
      continue;
    }
    if (
      !focus ||
      (state === 'review' && group(focus) !== 'review') ||
      (state === group(focus) && run.createdAt > focus.createdAt)
    ) {
      focus = run;
    }
  }
  return (
    <>
      {focus && !error && <Spotlight run={focus} />}
      <div className="bp-scopes">
        <h2>{t('评估列表', 'Evaluations')}</h2>
        <div role="group" aria-label={t('按运行结果筛选', 'Filter by run status')}>
          {scopes.map(
            ([id, label]) =>
              (id !== 'empty' || counts.empty > 0 || scope === id) && (
                <button
                  key={id}
                  type="button"
                  disabled={loading || Boolean(error)}
                  aria-pressed={scope === id}
                  onClick={() => onScope(id)}
                >
                  {label}
                  <span>{loading || error ? '—' : counts[id]}</span>
                </button>
              ),
          )}
        </div>
        <button
          className="bp-refresh"
          type="button"
          aria-label={t('刷新列表', 'Refresh list')}
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw aria-hidden="true" size={15} />
          {error ? t('重试', 'Retry') : t('刷新', 'Refresh')}
        </button>
      </div>
    </>
  );
}
