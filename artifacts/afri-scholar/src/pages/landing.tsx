import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useListWorks, useGetInsights } from '@workspace/api-client-react';
import { Search, ArrowRight, BookOpen, Network, ShieldCheck, Building2 } from 'lucide-react';
import { Logo, DemoTag, WorkCard, CardSkeletons, basePath, Footer } from '@/components/shared';

export default function Landing() {
  const [q, setQ] = useState('');
  const [, nav] = useLocation();
  const { data: works, isLoading } = useListWorks({ sort: 'cited' });
  const { data: ins } = useGetInsights();
  const go = (term: string) => nav(`/discover?q=${encodeURIComponent(term)}`);
  return (
    <div className="min-h-[100dvh]">
      <div className="adire-band h-1.5" />
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 md:px-8 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/discover" className="hidden sm:block px-3 py-2 text-sm" data-testid="link-browse">Browse</Link>
          <Link href="/sign-in" className="px-3 py-2 text-sm font-medium" data-testid="link-signin">Sign in</Link>
          <Link href="/sign-up" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" data-testid="link-signup">Join</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 md:px-8 pt-8 md:pt-16 lg:grid-cols-[1.25fr_1fr] items-center">
        <div>
          <div className="rise"><DemoTag /></div>
          <h1 className="rise font-display mt-5 text-4xl md:text-6xl font-semibold leading-[1.05]" style={{ animationDelay: '80ms' }}>
            Your scholastic productivity is a <em className="text-primary">visibility</em> the global audience is waiting for.
          </h1>
          <p className="rise mt-6 max-w-xl text-lg text-muted-foreground" style={{ animationDelay: '160ms' }}>
            AfriScholar gives African theses a findable home and traces the journal articles and later theses that build on them — subject by subject, institution by institution.
          </p>
          <form onSubmit={e => { e.preventDefault(); go(q); }} className="rise mt-8 flex max-w-xl items-center gap-2 rounded-full border-2 border-primary/20 bg-card p-1.5 pl-5 focus-within:border-primary transition-colors" style={{ animationDelay: '240ms' }}>
            <Search className="h-5 w-5 text-muted-foreground" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search theses — try climate or agriculture" className="flex-1 bg-transparent py-2 outline-none" data-testid="input-hero-search" />
            <button className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90" data-testid="button-hero-search">Search</button>
          </form>
          <div className="rise mt-4 flex flex-wrap gap-2 text-sm" style={{ animationDelay: '300ms' }}>
            <span className="text-muted-foreground">Try:</span>
            {['climate', 'agriculture', 'water', 'public health'].map(t => (
              <button key={t} onClick={() => go(t)} className="rounded-full border px-3 py-0.5 hover:border-primary hover:text-primary transition-colors" data-testid={`button-try-${t}`}>{t}</button>
            ))}
          </div>
        </div>
        <div className="rise relative" style={{ animationDelay: '200ms' }}>
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] rounded-tl-[6rem] border-4 border-card shadow-2xl">
            <img src={`${basePath}/adire.jpg`} alt="Indigo resist-dyed textile" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-primary/70 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 rounded-xl bg-card/95 p-4 backdrop-blur">
              <div className="font-mono text-[10px] uppercase tracking-widest text-chart-3">Like adire cloth</div>
              <p className="font-display mt-1 text-lg leading-snug">Each pattern is resisted, dyed, and connected — so is a body of scholarship.</p>
            </div>
          </div>
        </div>
      </section>

      {ins && (
        <section className="mx-auto mt-20 max-w-7xl px-4 md:px-8">
          <div className="grid grid-cols-2 md:grid-cols-5 divide-x divide-y md:divide-y-0 rounded-2xl border bg-card">
            {[['Works', ins.works], ['Theses', ins.theses], ['Researchers', ins.researchers], ['Institutions', ins.institutions], ['Countries', ins.countries]].map(([l, v]) => (
              <div key={l} className="p-5"><div className="font-display text-4xl text-primary">{v}</div><div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{l} in demo set</div></div>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto mt-24 max-w-7xl px-4 md:px-8 grid gap-10 md:grid-cols-[1fr_2fr]">
        <div>
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-chart-3">How it works</div>
          <h2 className="font-display mt-2 text-4xl font-semibold">From deposit to dialogue.</h2>
        </div>
        <ol className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2">
          {[
            [BookOpen, 'Register', 'Researchers describe a thesis or article — abstract, degree, subjects, DOI or repository link.'],
            [Network, 'Connect', 'Anyone signed in can propose that one work cites another, with evidence for the link.'],
            [ShieldCheck, 'Review', 'A human reviewer marks each proposed citation verified or rejected. Nothing is auto-verified.'],
            [Building2, 'Discover', 'Follow subjects and institutions outward to find who built on whose work.'],
          ].map(([Icon, t, d], i) => {
            const I = Icon as typeof BookOpen;
            return (
              <li key={t as string} className="bg-card p-6">
                <div className="flex items-center gap-3"><span className="font-mono text-xs text-muted-foreground">0{i + 1}</span><I className="h-5 w-5 text-primary" /></div>
                <h3 className="font-display mt-3 text-2xl">{t as string}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mx-auto mt-24 max-w-7xl px-4 md:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.2em] text-chart-3">Most connected</div>
            <h2 className="font-display mt-2 text-4xl font-semibold">Works others build on</h2>
          </div>
          <Link href="/discover" className="flex items-center gap-1 text-sm font-medium text-primary" data-testid="link-all-works">All works <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {isLoading ? <CardSkeletons n={2} /> : (works || []).slice(0, 4).map((w, i) => <WorkCard key={w.id} w={w} i={i} />)}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-7xl px-4 md:px-8">
        <div className="adire-dots relative overflow-hidden rounded-3xl bg-primary px-8 py-14 text-primary-foreground md:px-14">
          <h2 className="font-display max-w-2xl text-4xl md:text-5xl font-semibold">Your research took dedicated time and effort. Let it be found.</h2>
          <p className="mt-4 max-w-xl opacity-80">Create an account, set up your researcher profile, and register your work's metadata in a few minutes.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/sign-up" className="rounded-full bg-accent px-6 py-3 font-medium text-accent-foreground hover:opacity-90" data-testid="link-cta-signup">Create an account</Link>
            <Link href="/insights" className="rounded-full border border-primary-foreground/40 px-6 py-3 font-medium hover:bg-primary-foreground/10" data-testid="link-cta-insights">See the insights</Link>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
