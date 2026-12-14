import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearch } from 'wouter';
import { Show, useAuth } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useListResearchers, useListInstitutions, useListWorks,
  useCreateCollaboration, getListCollaborationsQueryKey, type CollaborationType,
} from '@workspace/api-client-react';
import { Search, MapPin, ExternalLink, ArrowLeft, GraduationCap, Handshake, Send } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { PageHead, WorkCard, CardSkeletons, ErrorState, Empty, initials, Bars, useMyProfile, errMsg } from '@/components/shared';

export const COLLAB_TYPES: { value: CollaborationType; label: string }[] = [
  { value: 'joint_research', label: 'Joint research' },
  { value: 'co_authorship', label: 'Co-authorship' },
  { value: 'data_sharing', label: 'Data or methodology sharing' },
  { value: 'supervision', label: 'Supervision or mentorship' },
  { value: 'grant_proposal', label: 'Grant proposal' },
  { value: 'other', label: 'Other' },
];

function Filter({ v, set, ph }: { v: string; set: (s: string) => void; ph: string }) {
  return <div className="flex max-w-md items-center gap-2 rounded-lg border bg-card px-3 focus-within:border-primary"><Search className="h-4 w-4 text-muted-foreground" /><input value={v} onChange={e => set(e.target.value)} placeholder={ph} className="h-11 flex-1 bg-transparent outline-none text-sm" data-testid="input-filter" /></div>;
}
const Grid = ({ n = 6 }) => <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: n }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>;

export function Researchers() {
  const { data, isLoading, isError, refetch } = useListResearchers();
  const [f, setF] = useState('');
  const list = useMemo(() => (data || []).filter(r => (r.name + r.institution + r.subjects.join(' ')).toLowerCase().includes(f.toLowerCase())), [data, f]);
  return (<>
    <PageHead eyebrow="People" title="Researchers">Scholars with works in the catalogue, and the subjects they write about.</PageHead>
    <div className="mx-auto max-w-7xl px-4 md:px-8">
      <Filter v={f} set={setF} ph="Filter by name, institution or subject" />
      <div className="mt-6">{isLoading ? <Grid /> : isError ? <ErrorState onRetry={() => refetch()} /> : !list.length ? <Empty title="No researchers match" /> :
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((r, i) => (
          <div key={r.id} className="rise lift block rounded-xl border bg-card p-5" style={{ animationDelay: `${i * 40}ms` }} data-testid={`card-researcher-${r.id}`}>
            <Link href={`/researchers/${r.id}`} className="flex items-center gap-3 group">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary font-display text-lg text-primary-foreground">{initials(r.name)}</span>
              <div className="min-w-0"><div className="font-display text-lg truncate group-hover:text-primary transition-colors">{r.name}</div><div className="text-xs text-muted-foreground truncate">{r.institution}</div></div>
            </Link>
            <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{r.bio}</p>
            <div className="mt-4 flex items-center justify-between"><div className="flex flex-wrap gap-1">{r.subjects.slice(0, 2).map(s => <span key={s} className="rounded-full bg-secondary px-2 py-0.5 text-[11px]">{s}</span>)}</div><span className="font-mono text-xs text-primary">{r.workCount} works</span></div>
            <div className="mt-3 pt-3 border-t">
              <Link href={`/researchers/${r.id}?collaborate=1`} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline" data-testid={`link-dir-collaborate-${r.id}`}>
                <Handshake className="h-3.5 w-3.5" />Request for Collaboration
              </Link>
            </div>
          </div>))}</div>}</div>
    </div>
  </>);
}

export function ResearcherDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const search = useSearch();
  const { isSignedIn } = useAuth();
  const { data: rs, isLoading, isError, refetch } = useListResearchers();
  const works = useListWorks({ researcherId: id });
  const { data: me } = useMyProfile();
  const [collabOpen, setCollabOpen] = useState(false);
  const r = rs?.find(x => x.id === id);
  const isSelf = me?.id === r?.id;

  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get('collaborate') === '1' && isSignedIn && r && !isSelf) {
      setCollabOpen(true);
    }
  }, [search, isSignedIn, r, isSelf]);

  if (isLoading) return <div className="mx-auto max-w-7xl px-4 md:px-8 py-14"><Skeleton className="h-32 w-full rounded-2xl" /></div>;
  if (isError) return <div className="mx-auto max-w-3xl px-4 py-20"><ErrorState onRetry={() => refetch()} /></div>;
  if (!r) return <div className="mx-auto max-w-3xl px-4 py-20"><Empty title="Researcher not found"><Link href="/researchers" className="text-primary underline">All researchers</Link></Empty></div>;
  const cites = (works.data || []).reduce((a, w) => a + w.citationCount, 0);
  return (
    <div className="mx-auto max-w-7xl px-4 md:px-8 pt-8">
      <Link href="/researchers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" />Researchers</Link>
      <div className="rise mt-6 grid gap-8 md:grid-cols-[auto_1fr] items-start">
        <span className="grid h-28 w-28 place-items-center rounded-[2rem] rounded-tl-[3.5rem] bg-primary font-display text-4xl text-primary-foreground adire-dots">{initials(r.name)}</span>
        <div>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl md:text-5xl font-semibold" data-testid="text-researcher-name">{r.name}</h1>
              <Link href={`/institutions/${r.institutionId}`} className="mt-1 inline-flex items-center gap-1 text-primary hover:underline"><GraduationCap className="h-4 w-4" />{r.institution}</Link>
            </div>
            {!isSelf && (
              <div className="pt-1">
                <Show when="signed-in">
                  <Button onClick={() => setCollabOpen(true)} data-testid="button-request-collaboration">
                    <Handshake className="mr-2 h-4 w-4" />Request for Collaboration
                  </Button>
                </Show>
                <Show when="signed-out">
                  <Link href="/sign-in" data-testid="link-signin-collaborate">
                    <Button>
                      <Handshake className="mr-2 h-4 w-4" />Request for Collaboration
                    </Button>
                  </Link>
                </Show>
              </div>
            )}
          </div>
          <p className="mt-4 max-w-2xl text-muted-foreground">{r.bio}</p>
          <div className="mt-4 flex flex-wrap gap-2">{r.subjects.map(s => <Link key={s} href={`/discover?subject=${encodeURIComponent(s)}`} className="rounded-full border bg-card px-2.5 py-0.5 text-xs hover:border-primary">{s}</Link>)}</div>
          <div className="mt-6 flex gap-8 font-mono text-sm"><div><span className="font-display text-3xl text-primary">{works.data?.length ?? r.workCount}</span> works</div><div><span className="font-display text-3xl text-primary">{cites}</span> verified citations</div></div>
        </div>
      </div>
      <h2 className="font-display mt-14 text-3xl">Works</h2>
      <div className="mt-5">{works.isLoading ? <CardSkeletons n={2} /> : !works.data?.length ? <Empty title="No works registered yet" /> : <div className="grid gap-4 md:grid-cols-2">{works.data.map((w, i) => <WorkCard key={w.id} w={w} i={i} hideCollaborate />)}</div>}</div>
      <CollaborationDialog open={collabOpen} onOpenChange={setCollabOpen} scholarName={r.name} scholarInstitution={r.institution} recipientId={r.id} />
    </div>
  );
}

export function CollaborationDialog({
  open, onOpenChange, scholarName, scholarInstitution, recipientId,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; scholarName: string; scholarInstitution: string; recipientId: string;
}) {
  const [collaborationType, setCollaborationType] = useState<CollaborationType>('joint_research');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const qc = useQueryClient();
  const { toast } = useToast();
  const m = useCreateCollaboration();

  const emailOk = !contactEmail.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim());
  const valid = topic.trim().length >= 5 && message.trim().length >= 20 && emailOk;

  const submit = () =>
    m.mutate(
      {
        data: {
          recipientId,
          collaborationType,
          topic: topic.trim(),
          message: message.trim(),
          contactEmail: contactEmail.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListCollaborationsQueryKey() });
          toast({
            title: 'Collaboration request sent',
            description: `Your proposal to ${scholarName} has been recorded. Track its status in your profile.`,
          });
          setTopic('');
          setMessage('');
          setContactEmail('');
          setCollaborationType('joint_research');
          onOpenChange(false);
        },
        onError: e => toast({ title: 'Could not send request', description: errMsg(e), variant: 'destructive' }),
      },
    );

  const inp = 'mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Request for Collaboration</DialogTitle>
          <DialogDescription>
            Propose a research collaboration with <span className="font-medium text-foreground">{scholarName}</span>
            {scholarInstitution ? ` (${scholarInstitution})` : ''}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <label className="block text-sm font-medium">
            Collaboration type
            <select
              className={inp}
              value={collaborationType}
              onChange={e => setCollaborationType(e.target.value as CollaborationType)}
              data-testid="select-collaboration-type"
            >
              {COLLAB_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Proposed topic
            <input
              className={inp}
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g. Cross-regional smallholder irrigation adaptation study"
              data-testid="input-collaboration-topic"
            />
            <span className={`text-xs ${topic.trim().length >= 5 ? 'text-chart-4' : 'text-muted-foreground'}`}>
              {topic.trim().length}/5 characters minimum
            </span>
          </label>
          <label className="block text-sm font-medium">
            Proposal &amp; how you would like to collaborate
            <textarea
              rows={4}
              className={inp}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Share your research background, the shared goals of the collaboration, and suggested next steps."
              data-testid="input-collaboration-message"
            />
            <span className={`text-xs ${message.trim().length >= 20 ? 'text-chart-4' : 'text-muted-foreground'}`}>
              {message.trim().length}/20 characters minimum
            </span>
          </label>
          <label className="block text-sm font-medium">
            Preferred contact email <span className="font-normal text-muted-foreground">(optional)</span>
            <input
              type="email"
              className={inp}
              value={contactEmail}
              onChange={e => setContactEmail(e.target.value)}
              placeholder="Defaults to your account email"
              data-testid="input-collaboration-email"
            />
            {!emailOk && <span className="text-xs text-destructive">Enter a valid email address</span>}
          </label>
          <Button className="w-full" disabled={!valid || m.isPending} onClick={submit} data-testid="button-submit-collaboration">
            <Send className="mr-2 h-4 w-4" />{m.isPending ? 'Sending…' : 'Send collaboration request'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Institutions() {
  const { data, isLoading, isError, refetch } = useListInstitutions();
  const [f, setF] = useState('');
  const list = useMemo(() => (data || []).filter(r => (r.name + r.country + r.city).toLowerCase().includes(f.toLowerCase())), [data, f]);
  return (<>
    <PageHead eyebrow="Places" title="Institutions">Universities and research centres whose work is held in the catalogue.</PageHead>
    <div className="mx-auto max-w-7xl px-4 md:px-8">
      <Filter v={f} set={setF} ph="Filter by name, city or country" />
      <div className="mt-6">{isLoading ? <Grid /> : isError ? <ErrorState onRetry={() => refetch()} /> : !list.length ? <Empty title="No institutions match" /> :
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((r, i) => (
          <Link key={r.id} href={`/institutions/${r.id}`} className="rise lift group block overflow-hidden rounded-xl border bg-card" style={{ animationDelay: `${i * 40}ms` }} data-testid={`card-institution-${r.id}`}>
            <div className="adire-band h-1.5 opacity-60 group-hover:opacity-100 transition-opacity" />
            <div className="p-5"><div className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{[r.city, r.country].filter(Boolean).join(', ')}</div>
              <div className="font-display mt-2 text-xl leading-snug">{r.name}</div>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
              <div className="mt-4 font-mono text-xs text-primary">{r.workCount} works</div></div>
          </Link>))}</div>}</div>
    </div>
  </>);
}

export function InstitutionDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: is, isLoading, isError, refetch } = useListInstitutions();
  const works = useListWorks({ institutionId: id });
  const { data: rs } = useListResearchers();
  const inst = is?.find(x => x.id === id);
  const people = (rs || []).filter(r => r.institutionId === id);
  const subjects = useMemo(() => {
    const m = new Map<string, number>();
    (works.data || []).forEach(w => w.subjects.forEach(s => m.set(s, (m.get(s) || 0) + 1)));
    return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  }, [works.data]);
  if (isLoading) return <div className="mx-auto max-w-7xl px-4 md:px-8 py-14"><Skeleton className="h-40 w-full rounded-2xl" /></div>;
  if (isError) return <div className="mx-auto max-w-3xl px-4 py-20"><ErrorState onRetry={() => refetch()} /></div>;
  if (!inst) return <div className="mx-auto max-w-3xl px-4 py-20"><Empty title="Institution not found"><Link href="/institutions" className="text-primary underline">All institutions</Link></Empty></div>;
  return (
    <div className="mx-auto max-w-7xl px-4 md:px-8 pt-8">
      <Link href="/institutions" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" />Institutions</Link>
      <div className="rise adire-dots mt-6 rounded-3xl bg-primary p-8 md:p-12 text-primary-foreground">
        <div className="flex items-center gap-1 text-sm opacity-80"><MapPin className="h-4 w-4" />{[inst.city, inst.country].filter(Boolean).join(', ')}</div>
        <h1 className="font-display mt-2 text-4xl md:text-6xl font-semibold" data-testid="text-institution-name">{inst.name}</h1>
        <p className="mt-4 max-w-2xl opacity-85">{inst.description}</p>
        {inst.website && <a href={inst.website} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-1 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground" data-testid="link-website">Website <ExternalLink className="h-3.5 w-3.5" /></a>}
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem]">
        <section><h2 className="font-display text-3xl">Works <span className="text-muted-foreground text-xl">({works.data?.length ?? 0})</span></h2>
          <div className="mt-5">{works.isLoading ? <CardSkeletons n={2} /> : !works.data?.length ? <Empty title="No works registered yet" /> : <div className="grid gap-4">{works.data.map((w, i) => <WorkCard key={w.id} w={w} i={i} />)}</div>}</div></section>
        <aside className="space-y-6">
          <div className="rounded-2xl border bg-card p-5"><div className="font-mono text-xs uppercase tracking-widest text-chart-3 mb-4">Subjects here</div>{subjects.length ? <Bars data={subjects} /> : <p className="text-sm text-muted-foreground">None yet.</p>}</div>
          <div className="rounded-2xl border bg-card p-5"><div className="font-mono text-xs uppercase tracking-widest text-chart-3 mb-3">Researchers</div>
            {people.length ? <ul className="space-y-3">{people.map(p => (
              <li key={p.id} className="space-y-1">
                <Link href={`/researchers/${p.id}`} className="flex items-center gap-2 text-sm hover:text-primary"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-xs">{initials(p.name)}</span>{p.name}</Link>
                <Link href={`/researchers/${p.id}?collaborate=1`} className="ml-9 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" data-testid={`link-inst-collaborate-${p.id}`}>
                  <Handshake className="h-3 w-3" />Request for Collaboration
                </Link>
              </li>
            ))}</ul> : <p className="text-sm text-muted-foreground">No profiles linked yet.</p>}</div>
        </aside>
      </div>
    </div>
  );
}
