import { Link } from 'wouter';
import { useGetInsights } from '@workspace/api-client-react';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHead, Bars, ErrorState, DemoNotice } from '@/components/shared';

export default function Insights() {
  const { data, isLoading, isError, refetch } = useGetInsights();
  return (<>
    <PageHead eyebrow="Bibliometrics" title={<>The shape of the <em className="text-primary">catalogue</em></>}>Counts drawn live from registered records and verified citations only.</PageHead>
    <div className="mx-auto max-w-7xl px-4 md:px-8 space-y-8">
      {data?.demo && <DemoNotice />}
      {isLoading ? <div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div> : isError || !data ? <ErrorState onRetry={() => refetch()} /> : (<>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px overflow-hidden rounded-2xl border bg-border">
          {([['Works', data.works], ['Theses', data.theses], ['Journal articles', data.journals], ['Verified citations', data.citations], ['Researchers', data.researchers], ['Institutions', data.institutions], ['Countries', data.countries], ['Thesis share', data.works ? `${((data.theses / data.works) * 100).toFixed(1)}%` : '—']] as const).map(([l, v], i) => (
            <div key={l} className="rise bg-card p-5" style={{ animationDelay: `${i * 40}ms` }} data-testid={`stat-${l}`}><div className="font-display text-4xl text-primary">{v}</div><div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{l}</div></div>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-card p-6"><h2 className="font-display text-2xl">Subjects</h2><p className="mb-5 text-sm text-muted-foreground">Works tagged per subject.</p><Bars data={data.subjects.slice(0, 12)} testid="chart-subjects" /></div>
          <div className="rounded-2xl border bg-card p-6"><h2 className="font-display text-2xl">Countries</h2><p className="mb-5 text-sm text-muted-foreground">Works by institution country.</p><Bars data={data.countryCounts} color="bg-chart-3" testid="chart-countries" />
            <div className="mt-4 flex flex-wrap gap-2">{data.countryCounts.map(c => <Link key={c.label} href={`/discover?country=${encodeURIComponent(c.label)}`} className="text-xs text-primary hover:underline">{c.label} →</Link>)}</div></div>
        </div>
        <div className="rounded-2xl border bg-card p-6">
          <h2 className="font-display text-2xl">Works by year</h2><p className="mb-6 text-sm text-muted-foreground">Year of completion or publication.</p>
          <div className="flex h-48 items-end gap-1.5" data-testid="chart-years">
            {(() => { const max = Math.max(1, ...data.years.map(y => y.count)); return [...data.years].sort((a, b) => a.label.localeCompare(b.label)).map((y, i) => (
              <div key={y.label} className="group flex flex-1 flex-col items-center gap-1 h-full justify-end">
                <span className="font-mono text-[10px] opacity-0 group-hover:opacity-100 transition-opacity">{y.count}</span>
                <div className="w-full rounded-t bg-accent group-hover:bg-primary transition-colors origin-bottom" style={{ height: `${(y.count / max) * 100}%`, animation: `rise .7s ${i * 30}ms both` }} />
                <span className="font-mono text-[10px] text-muted-foreground -rotate-45 origin-top-left translate-x-2 whitespace-nowrap">{y.label}</span>
              </div>)); })()}
          </div>
        </div>
      </>)}
    </div>
  </>);
}
