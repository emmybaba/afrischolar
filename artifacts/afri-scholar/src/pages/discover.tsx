import { useEffect, useMemo, useState } from 'react';
import { useSearch, useLocation } from 'wouter';
import { useListWorks, useListInstitutions, useGetInsights, type ListWorksParams } from '@workspace/api-client-react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { PageHead, WorkCard, CardSkeletons, ErrorState, Empty, DemoNotice } from '@/components/shared';

const sel = 'h-10 w-full rounded-lg border bg-card px-3 text-sm outline-none focus:border-primary transition-colors';

export default function Discover() {
  const search = useSearch();
  const [, nav] = useLocation();
  const init = useMemo(() => new URLSearchParams(search), [search]);
  const [q, setQ] = useState(init.get('q') || '');
  const [debQ, setDebQ] = useState(q);
  const [type, setType] = useState(init.get('type') || '');
  const [subject, setSubject] = useState(init.get('subject') || '');
  const [institutionId, setInst] = useState(init.get('institutionId') || '');
  const [country, setCountry] = useState(init.get('country') || '');
  const [sort, setSort] = useState(init.get('sort') || 'recent');

  useEffect(() => { setSubject(init.get('subject') || ''); setQ(init.get('q') || ''); setDebQ(init.get('q') || ''); }, [init]);
  useEffect(() => { const t = setTimeout(() => setDebQ(q), 300); return () => clearTimeout(t); }, [q]);

  const params: ListWorksParams = {};
  if (debQ.trim()) params.q = debQ.trim();
  if (type) params.type = type;
  if (subject) params.subject = subject;
  if (institutionId) params.institutionId = institutionId;
  if (country) params.country = country;
  if (sort) params.sort = sort;

  const { data: works, isLoading, isError, refetch, isFetching } = useListWorks(params);
  const { data: insts } = useListInstitutions();
  const { data: ins } = useGetInsights();
  const active = [type, subject, institutionId, country].filter(Boolean).length;
  const clear = () => { setType(''); setSubject(''); setInst(''); setCountry(''); setQ(''); nav('/discover'); };

  return (
    <>
      <PageHead eyebrow="Discover" title={<>Search the <em className="text-primary">record</em></>}>
        Theses and journal articles, filterable by subject, institution and country. Results come straight from the catalogue.
      </PageHead>
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <DemoNotice />
        <div className="mt-6 grid gap-8 lg:grid-cols-[17rem_1fr]">
          <aside className="space-y-4 lg:sticky lg:top-24 self-start rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between text-sm font-semibold"><span className="flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" />Filters</span>
              {active > 0 && <button onClick={clear} className="text-xs text-primary" data-testid="button-clear-filters">Clear ({active})</button>}</div>
            <label className="block text-xs text-muted-foreground">Type
              <select className={sel} value={type} onChange={e => setType(e.target.value)} data-testid="select-type"><option value="">All types</option><option value="thesis">Thesis</option><option value="journal">Journal article</option></select></label>
            <label className="block text-xs text-muted-foreground">Subject
              <select className={sel} value={subject} onChange={e => setSubject(e.target.value)} data-testid="select-subject"><option value="">All subjects</option>{ins?.subjects.map(s => <option key={s.label} value={s.label}>{s.label} ({s.count})</option>)}{subject && !ins?.subjects.some(s => s.label === subject) && <option value={subject}>{subject}</option>}</select></label>
            <label className="block text-xs text-muted-foreground">Institution
              <select className={sel} value={institutionId} onChange={e => setInst(e.target.value)} data-testid="select-institution"><option value="">All institutions</option>{insts?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
            <label className="block text-xs text-muted-foreground">Country
              <select className={sel} value={country} onChange={e => setCountry(e.target.value)} data-testid="select-country"><option value="">All countries</option>{ins?.countryCounts.map(c => <option key={c.label} value={c.label}>{c.label}</option>)}</select></label>
            <label className="block text-xs text-muted-foreground">Sort by
              <select className={sel} value={sort} onChange={e => setSort(e.target.value)} data-testid="select-sort"><option value="recent">Most recent</option><option value="cited">Most cited</option><option value="title">Title A–Z</option></select></label>
          </aside>
          <section>
            <div className="flex items-center gap-3 rounded-xl border-2 border-primary/15 bg-card px-4 focus-within:border-primary transition-colors">
              <Search className="h-5 w-5 text-muted-foreground" />
              <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Title, author, abstract, subject…" className="h-14 flex-1 bg-transparent text-lg outline-none" data-testid="input-search" />
              {q && <button onClick={() => setQ('')} aria-label="Clear search" data-testid="button-clear-search"><X className="h-4 w-4" /></button>}
            </div>
            <div className="mt-4 mb-4 flex items-center justify-between text-sm text-muted-foreground">
              <span data-testid="text-result-count">{isLoading ? 'Searching…' : `${works?.length ?? 0} ${works?.length === 1 ? 'work' : 'works'}`}{debQ && <> for <span className="text-foreground font-medium">“{debQ}”</span></>}</span>
              {isFetching && !isLoading && <span className="font-mono text-xs animate-pulse">updating</span>}
            </div>
            {isLoading ? <CardSkeletons /> : isError ? <ErrorState onRetry={() => refetch()} /> :
              !works?.length ? <Empty title="Nothing matches yet">Try a broader term like “climate” or clear a filter. <button onClick={clear} className="text-primary underline">Reset search</button></Empty> :
              <div className="grid gap-4">{works.map((w, i) => <WorkCard key={w.id} w={w} i={i} />)}</div>}
          </section>
        </div>
      </div>
    </>
  );
}
