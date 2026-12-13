import { useState } from 'react';
import { Link, useParams } from 'wouter';
import { Show } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetWork, useListWorks, useRegisterCitation, getGetWorkQueryKey, getListWorksQueryKey, getGetInsightsQueryKey, getGetAdminQueryKey,
} from '@workspace/api-client-react';
import { ArrowLeft, ExternalLink, Quote, Building2, GraduationCap, Plus, Clock, CheckCircle2, XCircle, Link2, Handshake } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { DemoTag, SubjectChip, TypeMark, WorkCard, ErrorState, Empty, useMyProfile, errMsg, errStatus } from '@/components/shared';
import { CollaborationDialog } from '@/pages/directory';

const statusStyle = {
  pending: ['bg-accent/20 text-accent-foreground', Clock],
  verified: ['bg-chart-4/15 text-chart-4', CheckCircle2],
  rejected: ['bg-destructive/10 text-destructive', XCircle],
} as const;

export function StatusPill({ status }: { status: string }) {
  const [cls, I] = statusStyle[status as keyof typeof statusStyle] || statusStyle.pending;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${cls}`} data-testid={`status-${status}`}><I className="h-3 w-3" />{status}</span>;
}

export default function WorkDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = useGetWork(id);
  const { data: me } = useMyProfile();
  const [open, setOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);

  if (isLoading) return <div className="mx-auto max-w-7xl px-4 md:px-8 py-14 space-y-4"><Skeleton className="h-4 w-40" /><Skeleton className="h-14 w-3/4" /><Skeleton className="h-40 w-full" /></div>;
  if (isError || !data) return <div className="mx-auto max-w-3xl px-4 py-20">{errStatus(error) === 404 ? <Empty title="This work isn't in the catalogue"><Link href="/discover" className="text-primary underline">Back to discovery</Link></Empty> : <ErrorState onRetry={() => refetch()} />}</div>;
  const { work: w, citingWorks, relatedWorks, citations } = data;

  const meta: [string, React.ReactNode][] = [
    ['Author', w.researcherId ? <Link href={`/researchers/${w.researcherId}`} className="text-primary hover:underline" data-testid="link-author">{w.author}</Link> : w.author],
    ['Institution', <Link href={`/institutions/${w.institutionId}`} className="text-primary hover:underline" data-testid="link-institution">{w.institution}</Link>],
    ['Country', <Link href={`/discover?country=${encodeURIComponent(w.country)}`} className="hover:underline">{w.country}</Link>],
    ['Year', <span className="font-mono">{w.year}</span>],
    ...(w.degree ? [['Degree', w.degree] as [string, React.ReactNode]] : []),
    ...(w.journal ? [['Journal', <em>{w.journal}</em>] as [string, React.ReactNode]] : []),
    ...(w.doi ? [['DOI', <span className="font-mono text-xs break-all">{w.doi}</span>] as [string, React.ReactNode]] : []),
    ['Record status', <span className="font-mono text-xs uppercase">{w.status}</span>],
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-8 pt-8">
      <Link href="/discover" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary" data-testid="link-back"><ArrowLeft className="h-4 w-4" />Discover</Link>
      <div className="rise mt-6 grid gap-10 lg:grid-cols-[1fr_20rem]">
        <article>
          <div className="flex flex-wrap items-center gap-2"><TypeMark type={w.type} />{w.demo && <DemoTag />}</div>
          <h1 className="font-display mt-4 text-3xl md:text-5xl font-semibold leading-tight" data-testid="text-work-title">{w.title}</h1>
          <p className="mt-3 text-lg"><span className="font-medium">{w.author}</span> <span className="text-muted-foreground">· {w.institution}, {w.year}</span></p>
          <div className="mt-5 flex flex-wrap gap-2">{w.subjects.map(s => <SubjectChip key={s} s={s} />)}</div>
          <section className="mt-8 rounded-2xl border bg-card p-6 md:p-8">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-chart-3">Abstract</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-[17px]" data-testid="text-abstract">{w.abstract}</p>
          </section>

          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl">Cited by <span className="text-primary">{citingWorks.length}</span></h2>
                <p className="text-sm text-muted-foreground">Works with a verified citation to this one.</p>
              </div>
              <Show when="signed-in"><Button onClick={() => setOpen(true)} data-testid="button-propose-citation"><Plus className="mr-1 h-4 w-4" />Propose a citation</Button></Show>
              <Show when="signed-out"><Link href="/sign-in" className="text-sm text-primary underline" data-testid="link-signin-cite">Sign in to propose a citation</Link></Show>
            </div>
            <div className="mt-5 grid gap-4">
              {citingWorks.length ? citingWorks.map((c, i) => <WorkCard key={c.id} w={c} i={i} />) :
                <Empty title="No verified citing works yet">If you know a work that builds on this one, propose the link with evidence for review.</Empty>}
            </div>
          </section>

          {citations.length > 0 && (
            <section className="mt-12">
              <h2 className="font-display text-2xl">Citation ledger</h2>
              <p className="text-sm text-muted-foreground">Every proposed link involving this work and its review status.</p>
              <ul className="mt-4 divide-y rounded-xl border bg-card">
                {citations.map(c => (
                  <li key={c.id} className="p-4 text-sm" data-testid={`row-citation-${c.id}`}>
                    <div className="flex flex-wrap items-center gap-2"><StatusPill status={c.status} /><Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                      <Link href={`/works/${c.citingWorkId}`} className="font-medium hover:text-primary">{c.citingTitle}</Link>
                      <span className="text-muted-foreground">cites</span>
                      <Link href={`/works/${c.citedWorkId}`} className="font-medium hover:text-primary">{c.citedTitle}</Link></div>
                    <p className="mt-1.5 border-l-2 border-accent pl-3 text-muted-foreground italic">{c.evidence}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        <aside className="space-y-6 lg:sticky lg:top-24 self-start">
          <dl className="rounded-2xl border bg-card divide-y">
            {meta.map(([k, v]) => <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-2 px-5 py-3 text-sm"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <div className="rounded-2xl bg-primary p-5 text-primary-foreground adire-dots">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest opacity-80"><Quote className="h-3.5 w-3.5" />Verified citations</div>
            <div className="font-display text-5xl mt-1" data-testid="text-citation-count">{w.citationCount}</div>
          </div>
          {w.repositoryUrl && <a href={w.repositoryUrl} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border bg-card px-5 py-3 text-sm hover:border-primary" data-testid="link-repository">Repository record <ExternalLink className="h-4 w-4" /></a>}
          <div className="rounded-2xl border bg-card p-5 space-y-3 text-sm">
            <div className="font-mono text-xs uppercase tracking-widest text-chart-3">Explore connections</div>
            <Link href={`/institutions/${w.institutionId}`} className="flex items-center gap-2 hover:text-primary"><Building2 className="h-4 w-4" />More from {w.institution}</Link>
            {w.researcherId && (
              <div className="space-y-2">
                <Link href={`/researchers/${w.researcherId}`} className="flex items-center gap-2 hover:text-primary"><GraduationCap className="h-4 w-4" />{w.author}'s profile</Link>
                {me?.id !== w.researcherId && (
                  <>
                    <Show when="signed-in">
                      <button
                        type="button"
                        onClick={() => setCollabOpen(true)}
                        className="flex items-center gap-2 pl-6 text-xs font-medium text-primary hover:underline"
                        data-testid="button-work-request-collaboration"
                      >
                        <Handshake className="h-3.5 w-3.5" />Request for Collaboration
                      </button>
                    </Show>
                    <Show when="signed-out">
                      <Link
                        href="/sign-in"
                        className="flex items-center gap-2 pl-6 text-xs font-medium text-primary hover:underline"
                        data-testid="link-work-signin-collaborate"
                      >
                        <Handshake className="h-3.5 w-3.5" />Request for Collaboration
                      </Link>
                    </Show>
                  </>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {relatedWorks.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-3xl">Shares a subject</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">{relatedWorks.slice(0, 6).map((r, i) => <WorkCard key={r.id} w={r} i={i} />)}</div>
        </section>
      )}
      <CitationDialog open={open} onOpenChange={setOpen} citedId={w.id} />
      {w.researcherId && (
        <CollaborationDialog
          open={collabOpen}
          onOpenChange={setCollabOpen}
          scholarName={w.author}
          scholarInstitution={w.institution}
          recipientId={w.researcherId}
        />
      )}
    </div>
  );
}

function CitationDialog({ open, onOpenChange, citedId }: { open: boolean; onOpenChange: (o: boolean) => void; citedId: string }) {
  const { data: all } = useListWorks();
  const [citing, setCiting] = useState('');
  const [cited, setCited] = useState(citedId);
  const [evidence, setEvidence] = useState('');
  const qc = useQueryClient();
  const { toast } = useToast();
  const m = useRegisterCitation();
  const valid = citing && cited && citing !== cited && evidence.trim().length >= 10;
  const submit = () => m.mutate({ data: { citingWorkId: citing, citedWorkId: cited, evidence: evidence.trim() } }, {
    onSuccess: () => {
      [getGetWorkQueryKey(citing), getGetWorkQueryKey(cited), getListWorksQueryKey(), getGetInsightsQueryKey(), getGetAdminQueryKey()].forEach(k => qc.invalidateQueries({ queryKey: k }));
      toast({ title: 'Citation submitted for review', description: 'It stays pending until a reviewer verifies or rejects it.' });
      setEvidence(''); setCiting(''); onOpenChange(false);
    },
    onError: e => toast({ title: 'Could not submit citation', description: errMsg(e), variant: 'destructive' }),
  });
  const sel = 'mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="font-display text-2xl">Propose a citation link</DialogTitle>
          <DialogDescription>A reviewer checks your evidence manually. Links are not verified automatically.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <label className="block text-sm font-medium">Citing work (the one that references)
            <select className={sel} value={citing} onChange={e => setCiting(e.target.value)} data-testid="select-citing"><option value="">Choose a work…</option>{all?.filter(x => x.id !== cited).map(x => <option key={x.id} value={x.id}>{x.title} ({x.year})</option>)}</select></label>
          <label className="block text-sm font-medium">Cited work
            <select className={sel} value={cited} onChange={e => setCited(e.target.value)} data-testid="select-cited">{all?.map(x => <option key={x.id} value={x.id}>{x.title} ({x.year})</option>)}</select></label>
          <label className="block text-sm font-medium">Evidence
            <textarea value={evidence} onChange={e => setEvidence(e.target.value)} rows={4} placeholder="e.g. Reference list entry 14; chapter 2 adopts the soil-moisture index from this thesis." className="mt-1 w-full rounded-lg border bg-background p-3 text-sm" data-testid="input-evidence" />
            <span className={`text-xs ${evidence.trim().length >= 10 ? 'text-chart-4' : 'text-muted-foreground'}`}>{evidence.trim().length}/10 characters minimum</span></label>
          <Button className="w-full" disabled={!valid || m.isPending} onClick={submit} data-testid="button-submit-citation">{m.isPending ? 'Submitting…' : 'Submit for review'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
