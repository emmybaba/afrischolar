import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  useRegisterWork, useListInstitutions, useSaveProfile, useListWorks, useGetAdmin, useReviewCitation,
  useListCollaborations, useRespondCollaboration,
  getListWorksQueryKey, getGetInsightsQueryKey, getListInstitutionsQueryKey, getListResearchersQueryKey,
  getGetProfileQueryKey, getGetAdminQueryKey, getGetWorkQueryKey, getListCollaborationsQueryKey, type WorkInputType,
} from '@workspace/api-client-react';
import { X, Check, Ban, ShieldAlert, Save, Send, Handshake, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { PageHead, WorkCard, ErrorState, Empty, useMyProfile, errMsg, errStatus, initials, TypeMark } from '@/components/shared';
import { StatusPill } from '@/pages/work-detail';
import { COLLAB_TYPES } from '@/pages/directory';

const inp = 'mt-1.5 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition';

function Field({ label, hint, err, children }: { label: string; hint?: string; err?: string; children: ReactNode }) {
  return <label className="block text-sm font-medium">{label}{children}{err ? <span className="mt-1 block text-xs text-destructive">{err}</span> : hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}</label>;
}

function TagInput({ value, onChange, testid }: { value: string[]; onChange: (v: string[]) => void; testid: string }) {
  const [t, setT] = useState('');
  const add = () => { const s = t.trim().replace(/,$/, ''); if (s && !value.includes(s)) onChange([...value, s]); setT(''); };
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-lg border bg-background p-2 focus-within:border-primary">
      {value.map(s => <span key={s} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs text-primary">{s}<button type="button" onClick={() => onChange(value.filter(x => x !== s))} aria-label={`Remove ${s}`}><X className="h-3 w-3" /></button></span>)}
      <input value={t} onChange={e => setT(e.target.value)} onBlur={add} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} placeholder="Type and press Enter" className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none" data-testid={testid} />
    </div>
  );
}

export function Register() {
  const { data: insts } = useListInstitutions();
  const m = useRegisterWork();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, nav] = useLocation();
  const [f, setF] = useState({ title: '', type: 'thesis' as WorkInputType, abstract: '', author: '', institutionName: '', institutionCountry: '', institutionCity: '', year: String(new Date().getFullYear()), doi: '', repositoryUrl: '', degree: '', journal: '' });
  const [subjects, setSubjects] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const { data: me } = useMyProfile();
  const seeded = useRef(false);
  useEffect(() => {
    if (me && !seeded.current) {
      const matchedInst = insts?.find(i => i.id === me.institutionId);
      if (me.institutionId && !insts) return;
      seeded.current = true;
      setF(p => ({
        ...p,
        author: p.author || me.name,
        institutionName: p.institutionName || matchedInst?.name || '',
        institutionCountry: p.institutionCountry || matchedInst?.country || '',
        institutionCity: p.institutionCity || matchedInst?.city || '',
      }));
    }
  }, [me, insts]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(p => ({ ...p, [k]: e.target.value }));
  const y = Number(f.year);
  const errs: Record<string, string> = {};
  if (f.title.trim().length < 5) errs.title = 'At least 5 characters';
  if (f.abstract.trim().length < 20) errs.abstract = 'At least 20 characters';
  if (f.author.trim().length < 2) errs.author = 'Required';
  if (f.institutionName.trim().length < 2) errs.institutionName = 'Enter an institution name';
  if (!Number.isInteger(y) || y < 1900 || y > 2027) errs.year = 'Between 1900 and 2027';
  if (!subjects.length) errs.subjects = 'Add at least one subject';
  const e = (k: string) => (tried ? errs[k] : undefined);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (Object.keys(errs).length) return;
    const opt = (s: string) => (s.trim() ? s.trim() : undefined);
    m.mutate({ data: { title: f.title.trim(), type: f.type, abstract: f.abstract.trim(), author: f.author.trim(), institutionName: f.institutionName.trim(), institutionCountry: opt(f.institutionCountry), institutionCity: opt(f.institutionCity), year: y, subjects, doi: opt(f.doi), repositoryUrl: opt(f.repositoryUrl), degree: f.type === 'thesis' ? opt(f.degree) : undefined, journal: f.type === 'journal' ? opt(f.journal) : undefined } }, {
      onSuccess: w => {
        [getListWorksQueryKey(), getGetInsightsQueryKey(), getListInstitutionsQueryKey(), getListResearchersQueryKey(), getGetAdminQueryKey()].forEach(k => qc.invalidateQueries({ queryKey: k }));
        toast({ title: 'Work registered', description: w.title });
        nav(`/works/${w.id}`);
      },
      onError: err => toast({ title: 'Registration failed', description: errMsg(err), variant: 'destructive' }),
    });
  };
  return (<>
    <PageHead eyebrow="Deposit metadata" title={<>Register a <em className="text-primary">work</em></>}>Describe your thesis or article so others can find and cite it. We store metadata and links — not the full text.</PageHead>
    <form onSubmit={submit} className="mx-auto grid max-w-7xl gap-8 px-4 md:px-8 lg:grid-cols-[1fr_18rem]" noValidate>
      <div className="space-y-6 rounded-2xl border bg-card p-6 md:p-8">
        <div className="flex gap-2">{(['thesis', 'journal'] as const).map(t => (
          <button type="button" key={t} onClick={() => setF(p => ({ ...p, type: t }))} data-testid={`button-type-${t}`} className={`flex-1 rounded-xl border-2 p-4 text-left transition-all ${f.type === t ? 'border-primary bg-primary/5' : 'hover:border-primary/40'}`}>
            <TypeMark type={t} /><div className="font-display mt-2 text-lg">{t === 'thesis' ? 'Thesis or dissertation' : 'Journal article'}</div></button>))}</div>
        <Field label="Title" err={e('title')}><input className={inp} value={f.title} onChange={set('title')} data-testid="input-title" /></Field>
        <Field label="Abstract" err={e('abstract')} hint={`${f.abstract.trim().length} characters`}><textarea rows={7} className={inp} value={f.abstract} onChange={set('abstract')} data-testid="input-abstract" /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Author" err={e('author')}><input className={inp} value={f.author} onChange={set('author')} data-testid="input-author" /></Field>
          <Field label="Year" err={e('year')}><input type="number" className={inp} value={f.year} onChange={set('year')} data-testid="input-year" /></Field>
          <Field label="Institution" err={e('institutionName')} hint="Type any university or research centre; new institutions are added to the catalogue automatically.">
            <input className={inp} list="institutions-list" value={f.institutionName} onChange={set('institutionName')} placeholder="e.g. University of Lagos" data-testid="input-institution" />
            <datalist id="institutions-list">{insts?.map(i => <option key={i.id} value={i.name} />)}</datalist>
          </Field>
          {f.type === 'thesis' ? <Field label="Degree" hint="e.g. PhD, MPhil, MSc"><input className={inp} value={f.degree} onChange={set('degree')} data-testid="input-degree" /></Field>
            : <Field label="Journal"><input className={inp} value={f.journal} onChange={set('journal')} data-testid="input-journal" /></Field>}
          <Field label="Institution country" hint="Optional, e.g. Nigeria"><input className={inp} value={f.institutionCountry} onChange={set('institutionCountry')} placeholder="e.g. Nigeria" data-testid="input-institution-country" /></Field>
          <Field label="Institution city" hint="Optional, e.g. Lagos"><input className={inp} value={f.institutionCity} onChange={set('institutionCity')} placeholder="e.g. Lagos" data-testid="input-institution-city" /></Field>
          <Field label="DOI" hint="Optional"><input className={inp} value={f.doi} onChange={set('doi')} placeholder="10.xxxx/…" data-testid="input-doi" /></Field>
          <Field label="Repository URL" hint="Optional"><input className={inp} value={f.repositoryUrl} onChange={set('repositoryUrl')} placeholder="https://" data-testid="input-repository" /></Field>
        </div>
        <Field label="Subjects" err={e('subjects')} hint="e.g. Climate adaptation, Agriculture"><TagInput value={subjects} onChange={setSubjects} testid="input-subjects" /></Field>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-24 self-start">
        <div className="rounded-2xl border bg-card p-5 text-sm">
          <div className="font-mono text-xs uppercase tracking-widest text-chart-3">Before you submit</div>
          <ul className="mt-3 space-y-2 text-muted-foreground"><li>Only register work you authored or have permission to describe.</li><li>Your record is linked to your signed-in profile.</li><li>Citation links are added separately and reviewed by a person.</li></ul>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={m.isPending} data-testid="button-register"><Send className="mr-2 h-4 w-4" />{m.isPending ? 'Registering…' : 'Register work'}</Button>
        {tried && Object.keys(errs).length > 0 && <p className="text-xs text-destructive">Fix {Object.keys(errs).length} field{Object.keys(errs).length > 1 ? 's' : ''} above.</p>}
      </aside>
    </form>
  </>);
}

export function Profile() {
  const { data: p, isLoading, isError, refetch } = useMyProfile();
  const { data: insts } = useListInstitutions();
  const save = useSaveProfile();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [f, setF] = useState({ name: '', bio: '', institutionId: '', orcid: '' });
  const [subjects, setSubjects] = useState<string[]>([]);
  const initFor = useRef<string | null>(null);
  useEffect(() => { if (p && initFor.current !== p.id) { initFor.current = p.id; setF({ name: p.name || '', bio: p.bio || '', institutionId: p.institutionId || '', orcid: p.orcid || '' }); setSubjects(p.subjects || []); } }, [p]);
  const mine = useListWorks({ researcherId: p?.id }, { query: { enabled: !!p?.id, queryKey: getListWorksQueryKey({ researcherId: p?.id }) } });
  const valid = f.name.trim().length >= 2 && f.bio.length <= 2000 && !!f.institutionId;
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); if (!valid) return;
    save.mutate({ data: { name: f.name.trim(), bio: f.bio, institutionId: f.institutionId, subjects, orcid: f.orcid.trim() || undefined } }, {
      onSuccess: np => { qc.setQueryData(getGetProfileQueryKey(), np); [getListResearchersQueryKey(), getGetInsightsQueryKey()].forEach(k => qc.invalidateQueries({ queryKey: k })); toast({ title: 'Profile saved' }); },
      onError: err => toast({ title: 'Could not save profile', description: errMsg(err), variant: 'destructive' }),
    });
  };
  if (isLoading) return <div className="mx-auto max-w-4xl px-4 py-14 space-y-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-72 w-full" /></div>;
  if (isError) return <div className="mx-auto max-w-3xl px-4 py-20"><ErrorState onRetry={() => refetch()} /></div>;
  return (<>
    <PageHead eyebrow="Your profile" title={<span className="flex items-center gap-4"><span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-primary text-2xl text-primary-foreground">{initials(f.name || 'Me')}</span>{f.name || 'Set up your profile'}</span>}>
      <span className="inline-flex items-center gap-2">Role: <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-xs uppercase" data-testid="text-role">{p?.role}</span> — roles are assigned by the AfriScholar team, not self-selected.</span>
    </PageHead>
    <div className="mx-auto grid max-w-7xl gap-8 px-4 md:px-8 lg:grid-cols-[1fr_1fr]">
      <form onSubmit={submit} className="space-y-5 rounded-2xl border bg-card p-6 md:p-8 self-start">
        <Field label="Full name" err={f.name && f.name.trim().length < 2 ? 'At least 2 characters' : undefined}><input className={inp} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} data-testid="input-name" /></Field>
        <Field label="Institution"><select className={inp} value={f.institutionId} onChange={e => setF({ ...f, institutionId: e.target.value })} data-testid="select-profile-institution"><option value="">Choose…</option>{insts?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>
        <Field label="Bio" hint={`${f.bio.length}/2000`} err={f.bio.length > 2000 ? 'Too long' : undefined}><textarea rows={5} className={inp} value={f.bio} onChange={e => setF({ ...f, bio: e.target.value })} data-testid="input-bio" /></Field>
        <Field label="Research subjects"><TagInput value={subjects} onChange={setSubjects} testid="input-profile-subjects" /></Field>
        <Field label="ORCID iD" hint="Optional, e.g. 0000-0002-1825-0097"><input className={inp} value={f.orcid} onChange={e => setF({ ...f, orcid: e.target.value })} data-testid="input-orcid" /></Field>
        <Button type="submit" disabled={!valid || save.isPending} data-testid="button-save-profile"><Save className="mr-2 h-4 w-4" />{save.isPending ? 'Saving…' : 'Save profile'}</Button>
      </form>
      <section className="space-y-10">
        <div>
          <div className="flex items-end justify-between"><h2 className="font-display text-3xl">My works</h2><Link href="/register" className="text-sm text-primary" data-testid="link-register-more">Register a work →</Link></div>
          <div className="mt-5">{mine.isLoading ? <Skeleton className="h-40 w-full" /> : !mine.data?.length ? <Empty title="No works yet">Registered works linked to your account appear here.</Empty> : <div className="grid gap-4">{mine.data.map((w, i) => <WorkCard key={w.id} w={w} i={i} />)}</div>}</div>
        </div>
        <CollaborationsPanel />
      </section>
    </div>
  </>);
}

const collabTypeLabel = Object.fromEntries(COLLAB_TYPES.map(t => [t.value, t.label]));
const collabStatusCls: Record<string, string> = {
  pending: 'bg-accent/20 text-accent-foreground',
  accepted: 'bg-chart-4/15 text-chart-4',
  declined: 'bg-destructive/10 text-destructive',
};

function CollaborationsPanel() {
  const { data, isLoading, isError, refetch } = useListCollaborations();
  const respond = useRespondCollaboration();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<'incoming' | 'outgoing'>('incoming');

  const act = (id: string, status: 'accepted' | 'declined') =>
    respond.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListCollaborationsQueryKey() });
          toast({ title: status === 'accepted' ? 'Collaboration accepted' : 'Collaboration declined' });
        },
        onError: err => toast({ title: 'Could not update request', description: errMsg(err), variant: 'destructive' }),
      },
    );

  const incoming = data?.incoming ?? [];
  const outgoing = data?.outgoing ?? [];
  const list = tab === 'incoming' ? incoming : outgoing;

  return (
    <div data-testid="section-collaborations">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-3xl flex items-center gap-2"><Handshake className="h-6 w-6 text-primary" />Collaboration requests</h2>
        <div className="flex gap-1 rounded-full border bg-card p-1">
          {(['incoming', 'outgoing'] as const).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              data-testid={`tab-collab-${t}`}
              className={`rounded-full px-3 py-1 text-xs capitalize transition-colors ${tab === t ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'}`}
            >
              {t === 'incoming' ? `Incoming (${incoming.length})` : `Sent (${outgoing.length})`}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5">
        {isLoading ? (
          <Skeleton className="h-36 w-full" />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : !list.length ? (
          <Empty title={tab === 'incoming' ? 'No incoming requests yet' : 'No sent requests yet'}>
            {tab === 'incoming'
              ? 'Collaboration proposals from other researchers will appear here.'
              : 'Visit any scholar profile to send a Request for Collaboration.'}
          </Empty>
        ) : (
          <div className="space-y-3">
            {list.map(c => (
              <div key={c.id} className="rounded-xl border bg-card p-5 text-sm" data-testid={`card-collab-${c.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${collabStatusCls[c.status] || collabStatusCls.pending}`}>
                      {c.status}
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                      {collabTypeLabel[c.collaborationType] || c.collaborationType}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="font-display mt-2.5 text-lg">{c.topic}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {tab === 'incoming' ? (
                    <>
                      From <span className="font-medium text-foreground">{c.requesterName}</span>
                      {c.requesterInstitution ? ` · ${c.requesterInstitution}` : ''}
                      {c.requesterEmail && (
                        <a href={`mailto:${c.requesterEmail}`} className="ml-2 inline-flex items-center gap-1 text-primary hover:underline">
                          <Mail className="h-3 w-3" />{c.requesterEmail}
                        </a>
                      )}
                    </>
                  ) : (
                    <>
                      To <Link href={`/researchers/${c.recipientId}`} className="font-medium text-primary hover:underline">{c.recipientName}</Link>
                      {c.recipientInstitution ? ` · ${c.recipientInstitution}` : ''}
                    </>
                  )}
                </div>
                <p className="mt-3 whitespace-pre-line border-l-2 border-accent pl-3 text-muted-foreground">{c.message}</p>
                {tab === 'incoming' && c.status === 'pending' && (
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" onClick={() => act(c.id, 'accepted')} disabled={respond.isPending} data-testid={`button-accept-collab-${c.id}`}>
                      <Check className="mr-1 h-4 w-4" />Accept
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => act(c.id, 'declined')} disabled={respond.isPending} data-testid={`button-decline-collab-${c.id}`}>
                      <Ban className="mr-1 h-4 w-4" />Decline
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Admin() {
  const { data, isLoading, isError, error, refetch } = useGetAdmin({ query: { retry: false, queryKey: getGetAdminQueryKey() } });
  const review = useReviewCitation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<'pending' | 'verified' | 'rejected' | 'all'>('pending');
  if (isLoading) return <div className="mx-auto max-w-7xl px-4 py-14"><Skeleton className="h-64 w-full" /></div>;
  if (isError) {
    const s = errStatus(error);
    if (s === 403 || s === 401) return <div className="mx-auto max-w-xl px-4 py-24 text-center"><ShieldAlert className="mx-auto h-10 w-10 text-chart-3" /><h1 className="font-display mt-4 text-4xl">Reviewers only</h1><p className="mt-3 text-muted-foreground" data-testid="text-forbidden">The review desk is limited to accounts the AfriScholar team has granted the admin role. Admin access can't be requested from your profile.</p><Link href="/discover" className="mt-6 inline-block text-primary underline">Back to discovery</Link></div>;
    return <div className="mx-auto max-w-3xl px-4 py-20"><ErrorState onRetry={() => refetch()} /></div>;
  }
  if (!data) return null;
  const act = (id: string, status: 'verified' | 'rejected', c: { citingWorkId: string; citedWorkId: string }) => review.mutate({ id, data: { status } }, {
    onSuccess: () => {
      [getGetAdminQueryKey(), getListWorksQueryKey(), getGetInsightsQueryKey(), getGetWorkQueryKey(c.citingWorkId), getGetWorkQueryKey(c.citedWorkId)].forEach(k => qc.invalidateQueries({ queryKey: k }));
      toast({ title: status === 'verified' ? 'Citation verified' : 'Citation rejected' });
    },
    onError: err => toast({ title: 'Review failed', description: errMsg(err), variant: 'destructive' }),
  });
  const list = data.citations.filter(c => tab === 'all' || c.status === tab);
  const count = (s: string) => data.citations.filter(c => c.status === s).length;
  return (<>
    <PageHead eyebrow="Review desk" title={<>Citation <em className="text-primary">review</em></>}>Each proposed link is checked against its evidence by hand. <span className="font-semibold text-foreground" data-testid="text-pending-count">{data.pendingCount} pending.</span></PageHead>
    <div className="mx-auto max-w-7xl px-4 md:px-8 grid gap-10 lg:grid-cols-[1fr_22rem]">
      <section>
        <div className="flex flex-wrap gap-1 rounded-full border bg-card p-1 w-fit">{(['pending', 'verified', 'rejected', 'all'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} data-testid={`tab-${t}`} className={`rounded-full px-4 py-1.5 text-sm capitalize transition-colors ${tab === t ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'}`}>{t} <span className="font-mono text-xs opacity-70">{t === 'all' ? data.citations.length : count(t)}</span></button>))}</div>
        <div className="mt-5 space-y-3">{!list.length ? <Empty title={tab === 'pending' ? 'Queue is clear' : 'Nothing here'}>No {tab === 'all' ? '' : tab} citations.</Empty> : list.map(c => (
          <div key={c.id} className="rise rounded-xl border bg-card p-5" data-testid={`card-review-${c.id}`}>
            <div className="flex items-center justify-between gap-2"><StatusPill status={c.status} /><span className="font-mono text-[10px] text-muted-foreground">{c.id}</span></div>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_1fr] items-center text-sm">
              <Link href={`/works/${c.citingWorkId}`} className="rounded-lg bg-secondary/60 p-3 hover:bg-secondary"><div className="font-mono text-[10px] uppercase text-muted-foreground">Citing</div>{c.citingTitle}</Link>
              <span className="text-center font-mono text-xs text-chart-3">cites →</span>
              <Link href={`/works/${c.citedWorkId}`} className="rounded-lg bg-secondary/60 p-3 hover:bg-secondary"><div className="font-mono text-[10px] uppercase text-muted-foreground">Cited</div>{c.citedTitle}</Link>
            </div>
            <p className="mt-3 border-l-2 border-accent pl-3 text-sm italic text-muted-foreground">{c.evidence}</p>
            {c.status === 'pending' && <div className="mt-4 flex gap-2">
              <Button size="sm" onClick={() => act(c.id, 'verified', c)} disabled={review.isPending} data-testid={`button-verify-${c.id}`}><Check className="mr-1 h-4 w-4" />Verify</Button>
              <Button size="sm" variant="outline" onClick={() => act(c.id, 'rejected', c)} disabled={review.isPending} data-testid={`button-reject-${c.id}`}><Ban className="mr-1 h-4 w-4" />Reject</Button></div>}
          </div>))}</div>
      </section>
      <aside className="space-y-4">
        <div className="rounded-2xl border bg-card p-5"><div className="font-mono text-xs uppercase tracking-widest text-chart-3">Metadata overview</div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">{[['Works', data.works.length], ['Theses', data.works.filter(w => w.type === 'thesis').length], ['Demo', data.works.filter(w => w.demo).length]].map(([l, v]) => <div key={l} className="rounded-lg bg-secondary/60 p-2"><div className="font-display text-2xl text-primary">{v}</div><div className="text-[10px] uppercase text-muted-foreground">{l}</div></div>)}</div></div>
        <div className="rounded-2xl border bg-card divide-y max-h-[32rem] overflow-auto">{data.works.map(w => (
          <Link key={w.id} href={`/works/${w.id}`} className="block p-3 text-sm hover:bg-secondary/50" data-testid={`row-admin-work-${w.id}`}>
            <div className="flex items-center gap-2"><TypeMark type={w.type} /><span className="font-mono text-[10px] uppercase text-muted-foreground">{w.status}</span></div>
            <div className="mt-1 line-clamp-1">{w.title}</div><div className="text-xs text-muted-foreground">{w.author} · {w.year}</div></Link>))}</div>
      </aside>
    </div>
  </>);
}
