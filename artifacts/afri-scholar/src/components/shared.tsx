import { type ReactNode, useState } from 'react';
import { Link, Redirect, useLocation } from 'wouter';
import { Show, useAuth, useClerk } from '@clerk/react';
import { useGetProfile, getGetProfileQueryKey, type Work } from '@workspace/api-client-react';
import { BookOpen, FlaskConical, Quote, Menu, X, LogOut, AlertTriangle, RotateCcw, ArrowUpRight, Handshake } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <img src={`${basePath}/logo.svg`} alt="" className="h-8 w-8" />
      <span className="font-display text-xl font-semibold">Afri<span className="italic text-primary">Scholar</span></span>
    </span>
  );
}

export function useMyProfile() {
  const { isSignedIn } = useAuth();
  return useGetProfile({ query: { enabled: !!isSignedIn, queryKey: getGetProfileQueryKey(), retry: false } });
}

const NAV = [
  ['/discover', 'Discover'],
  ['/researchers', 'Researchers'],
  ['/institutions', 'Institutions'],
  ['/insights', 'Insights'],
  ['/register', 'Register a work'],
  ['/manuscript-studio', 'Manuscript Studio'],
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const [open, setOpen] = useState(false);
  const { signOut } = useClerk();
  const { data: profile } = useMyProfile();
  const links: ReadonlyArray<readonly [string, string]> = [...NAV, ...(profile?.role === 'admin' ? ([['/admin', 'Review desk']] as const) : [])];
  const active = (h: string) => loc === h || loc.startsWith(h + '/');
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <div className="adire-band h-1.5" />
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 md:px-8">
          <Link href="/" data-testid="link-home"><Logo /></Link>
          <nav className="hidden lg:flex items-center gap-1">
            {links.map(([h, l]) => (
              <Link key={h} href={h} data-testid={`link-nav-${h.slice(1)}`}
                className={`relative rounded-md px-3 py-2 text-sm font-medium transition-colors ${active(h) ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
                {l}
                <span className={`absolute inset-x-3 -bottom-[13px] h-0.5 origin-left bg-accent transition-transform duration-300 ${active(h) ? 'scale-x-100' : 'scale-x-0'}`} />
              </Link>
            ))}
          </nav>
          <div className="ml-auto hidden lg:flex items-center gap-2">
            <Show when="signed-in">
              <Link href="/profile" data-testid="link-profile" className="flex items-center gap-2 rounded-full border px-2 py-1 pr-3 text-sm hover:bg-secondary transition-colors">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials(profile?.name || 'Me')}</span>
                {profile?.name?.split(' ')[0] || 'My profile'}
              </Link>
              <Button variant="ghost" size="icon" onClick={() => signOut({ redirectUrl: basePath || '/' })} data-testid="button-signout" aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>
            </Show>
            <Show when="signed-out">
              <Link href="/sign-in" className="px-3 py-2 text-sm font-medium" data-testid="link-signin">Sign in</Link>
              <Link href="/sign-up" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90" data-testid="link-signup">Join</Link>
            </Show>
          </div>
          <button className="ml-auto lg:hidden p-2" onClick={() => setOpen(!open)} data-testid="button-menu" aria-label="Menu">{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="lg:hidden border-t px-4 py-3 grid gap-1 bg-background">
            {links.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className={`rounded-md px-3 py-2 ${active(h) ? 'bg-secondary text-primary' : ''}`}>{l}</Link>)}
            <Show when="signed-in">
              <Link href="/profile" onClick={() => setOpen(false)} className="rounded-md px-3 py-2">My profile</Link>
              <button className="text-left rounded-md px-3 py-2" onClick={() => signOut({ redirectUrl: basePath || '/' })}>Sign out</button>
            </Show>
            <Show when="signed-out">
              <Link href="/sign-in" onClick={() => setOpen(false)} className="rounded-md px-3 py-2">Sign in</Link>
              <Link href="/sign-up" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-primary font-medium">Create account</Link>
            </Show>
          </div>
        )}
      </header>
      <main className="flex-1">{children}</main>
      <Footer links={links} />
    </div>
  );
}

export function Footer({ links }: { links: ReadonlyArray<readonly [string, string]> }) {
  return (
    <footer className="mt-24 border-t bg-sidebar">
      <div className="mx-auto max-w-7xl px-4 md:px-8 py-10 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="max-w-md">
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">A discovery home for African scholars and the scholarship they inspire.</p>
          <p className="mt-5 font-mono text-xs text-muted-foreground">Citations are reviewed by people, one at a time.</p>
        </div>
        <Show when="signed-in">
          <nav aria-label="Footer navigation" className="md:justify-self-end md:w-full md:max-w-2xl">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">AfriScholar navigation</h2>
            <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-3">
              {links.map(([href, label]) => (
                <Link key={href} href={href} data-testid={`link-footer-${href.slice(1)}`} className="text-sm text-muted-foreground transition-colors hover:text-primary hover:underline">{label}</Link>
              ))}
              <Link href="/profile" data-testid="link-footer-profile" className="text-sm text-muted-foreground transition-colors hover:text-primary hover:underline">My profile</Link>
            </div>
          </nav>
        </Show>
      </div>
    </footer>
  );
}

export function DemoTag({ className = '' }: { className?: string }) {
  return (
    <span data-testid="badge-demo" className={`inline-flex items-center gap-1 rounded-full border border-dashed border-chart-3/60 bg-chart-3/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-chart-3 ${className}`}>
      <FlaskConical className="h-3 w-3" /> Demonstration dataset
    </span>
  );
}

export function DemoNotice() {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-dashed border-chart-3/50 bg-chart-3/5 px-4 py-3 text-sm">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-chart-3" />
      <p><span className="font-semibold">Demonstration dataset.</span> <span className="text-muted-foreground">Records marked this way are illustrative examples created to show how AfriScholar connects work — they are not real, verified scholarship.</span></p>
    </div>
  );
}

export function PageHead({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="rise mx-auto max-w-7xl px-4 md:px-8 pt-10 md:pt-14 pb-6">
      <div className="font-mono text-xs uppercase tracking-[0.2em] text-chart-3">{eyebrow}</div>
      <h1 className="font-display mt-2 text-4xl md:text-6xl font-semibold leading-[1.02]">{title}</h1>
      {children && <div className="mt-4 max-w-2xl text-muted-foreground">{children}</div>}
    </div>
  );
}

export function SubjectChip({ s, active }: { s: string; active?: boolean }) {
  return (
    <Link href={`/discover?subject=${encodeURIComponent(s)}`} data-testid={`link-subject-${s}`}
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs transition-colors ${active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary hover:text-primary'}`}>
      {s}
    </Link>
  );
}

export function TypeMark({ type }: { type: string }) {
  const thesis = type === 'thesis';
  return (
    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${thesis ? 'bg-primary/10 text-primary' : 'bg-accent/20 text-accent-foreground'}`}>
      {thesis ? <BookOpen className="h-3 w-3" /> : <Quote className="h-3 w-3" />}{type}
    </span>
  );
}

export function WorkCard({ w, i = 0, hideCollaborate = false }: { w: Work; i?: number; hideCollaborate?: boolean }) {
  return (
    <div data-testid={`card-work-${w.id}`} style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}
      className="rise lift group relative block rounded-xl border bg-card p-5 overflow-hidden">
      <span className="absolute left-0 top-0 h-full w-1 bg-primary scale-y-0 origin-top transition-transform duration-300 group-hover:scale-y-100" />
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <TypeMark type={w.type} />
        <span className="font-mono">{w.year}</span>
        <span>·</span><span>{w.country}</span>
        {w.demo && <DemoTag className="ml-auto" />}
      </div>
      <h3 className="font-display mt-3 text-xl leading-snug">
        <Link href={`/works/${w.id}`} className="group-hover:text-primary transition-colors">{w.title}</Link>
      </h3>
      <p className="mt-1 text-sm">
        {w.researcherId ? (
          <Link href={`/researchers/${w.researcherId}`} className="font-medium hover:text-primary hover:underline">{w.author}</Link>
        ) : (
          <span className="font-medium">{w.author}</span>
        )}
        <span className="text-muted-foreground"> — {w.institution}</span>
      </p>
      {w.researcherId && !hideCollaborate && (
        <div className="mt-1">
          <Link
            href={`/researchers/${w.researcherId}?collaborate=1`}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            data-testid={`link-work-collaborate-${w.id}`}
          >
            <Handshake className="h-3.5 w-3.5" />Request for Collaboration
          </Link>
        </div>
      )}
      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{w.abstract}</p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">{w.subjects.slice(0, 3).map(s => <span key={s} className="rounded-full bg-secondary px-2 py-0.5 text-[11px]">{s}</span>)}</div>
        <Link href={`/works/${w.id}`} className="flex shrink-0 items-center gap-1 font-mono text-xs text-primary hover:underline">
          <Quote className="h-3 w-3" />{w.citationCount} cited by <ArrowUpRight className="h-3 w-3 opacity-0 -translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0" />
        </Link>
      </div>
    </div>
  );
}

export function CardSkeletons({ n = 4 }: { n?: number }) {
  return <div className="grid gap-4">{Array.from({ length: n }).map((_, i) => (
    <div key={i} className="rounded-xl border bg-card p-5 space-y-3"><Skeleton className="h-3 w-40" /><Skeleton className="h-6 w-3/4" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-10 w-full" /></div>
  ))}</div>;
}

export function ErrorState({ onRetry, msg = 'We could not load this right now.' }: { onRetry?: () => void; msg?: string }) {
  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center">
      <AlertTriangle className="mx-auto h-6 w-6 text-destructive" />
      <p className="mt-3 font-medium">{msg}</p>
      {onRetry && <Button variant="outline" className="mt-4" onClick={onRetry} data-testid="button-retry"><RotateCcw className="mr-2 h-4 w-4" />Try again</Button>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-dashed bg-card/60 p-10 text-center">
      <div className="mx-auto mb-4 h-14 w-14 rounded-full border-2 border-dashed border-primary/40 grid place-items-center"><span className="h-3 w-3 rounded-full bg-accent" /></div>
      <p className="font-display text-xl">{title}</p>
      {children && <div className="mt-2 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function Bars({ data, color = 'bg-primary', testid }: { data: { label: string; count: number }[]; color?: string; testid?: string }) {
  const max = Math.max(1, ...data.map(d => d.count));
  return (
    <div className="space-y-2" data-testid={testid}>
      {data.map((d, i) => (
        <div key={d.label} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm">
          <span className="truncate" title={d.label}>{d.label}</span>
          <div className="h-2.5 rounded-full bg-muted overflow-hidden">
            <div className={`h-full rounded-full ${color} origin-left`} style={{ width: `${(d.count / max) * 100}%`, animation: `rise .8s ${i * 40}ms both` }} />
          </div>
          <span className="text-right font-mono text-xs">{d.count}</span>
        </div>
      ))}
    </div>
  );
}

export function initials(n: string) {
  return n.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join('');
}

export function RequireAuth({ children }: { children: ReactNode }) {
  return (<>
    <Show when="signed-in">{children}</Show>
    <Show when="signed-out"><Redirect to="/sign-in" /></Show>
  </>);
}

export function errStatus(e: unknown): number | undefined {
  return (e as { status?: number } | null)?.status;
}
export function errMsg(e: unknown): string {
  const d = (e as { data?: { error?: string; message?: string } } | null)?.data;
  return d?.error || d?.message || (e as Error)?.message || 'Something went wrong';
}
