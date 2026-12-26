import { useEffect, useRef, type ReactNode } from 'react';
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Route, Switch, Redirect, Link, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Landing from '@/pages/landing';
import Discover from '@/pages/discover';
import WorkDetail from '@/pages/work-detail';
import Insights from '@/pages/insights';
import { Researchers, ResearcherDetail, Institutions, InstitutionDetail } from '@/pages/directory';
import { Register, Profile, Admin } from '@/pages/account';
import ManuscriptStudio from '@/pages/manuscript-studio';
import { Shell, RequireAuth, Logo, DemoTag } from '@/components/shared';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } } });

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: 'hsl(222 58% 30%)',
    colorForeground: 'hsl(222 40% 13%)',
    colorMutedForeground: 'hsl(222 14% 38%)',
    colorDanger: 'hsl(8 66% 46%)',
    colorBackground: 'hsl(40 45% 98%)',
    colorInput: 'hsl(40 38% 95%)',
    colorInputForeground: 'hsl(222 40% 13%)',
    colorNeutral: 'hsl(222 40% 13%)',
    fontFamily: "'Bricolage Grotesque', sans-serif",
    borderRadius: '0.6rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[hsl(40_45%_98%)] rounded-2xl w-[440px] max-w-full overflow-hidden border border-[hsl(36_22%_82%)] shadow-[0_30px_60px_-30px_hsl(222_58%_30%/0.45)]',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: "font-['Fraunces'] text-2xl text-[hsl(222_40%_13%)]",
    headerSubtitle: 'text-[hsl(222_14%_38%)]',
    socialButtonsBlockButtonText: 'text-[hsl(222_40%_13%)] font-medium',
    formFieldLabel: 'text-[hsl(222_40%_13%)] font-medium',
    footerActionLink: 'text-[hsl(222_58%_30%)] font-semibold hover:underline',
    footerActionText: 'text-[hsl(222_14%_38%)]',
    dividerText: 'text-[hsl(222_14%_38%)]',
    identityPreviewEditButton: 'text-[hsl(222_58%_30%)]',
    formFieldSuccessText: 'text-[hsl(168_38%_30%)]',
    alertText: 'text-[hsl(222_40%_13%)]',
    logoBox: 'h-12 justify-center',
    logoImage: 'h-12 w-12',
    socialButtonsBlockButton: 'border border-[hsl(36_22%_80%)] bg-[hsl(40_45%_98%)] hover:bg-[hsl(38_50%_90%)]',
    formButtonPrimary: 'bg-[hsl(222_58%_30%)] text-[hsl(40_45%_96%)] rounded-full',
    formFieldInput: 'bg-[hsl(40_38%_95%)] border border-[hsl(36_22%_78%)] text-[hsl(222_40%_13%)]',
    footerAction: 'bg-transparent',
    dividerLine: 'bg-[hsl(36_22%_82%)]',
    alert: 'bg-[hsl(38_70%_92%)] border border-[hsl(38_60%_75%)]',
    otpCodeFieldInput: 'border border-[hsl(36_22%_78%)] text-[hsl(222_40%_13%)]',
    formFieldRow: 'mb-1',
    main: 'gap-5',
  },
};

function AuthFrame({ children, quote }: { children: ReactNode; quote: string }) {
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden lg:block overflow-hidden">
        <img src={`${basePath}/adire.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(222_58%_18%)] via-[hsl(222_58%_25%/0.5)] to-transparent" />
        <div className="absolute bottom-0 p-12 text-[hsl(40_45%_96%)]">
          <DemoTag className="!text-[hsl(38_82%_70%)] !border-[hsl(38_82%_70%)]" />
          <p className="font-display mt-4 max-w-md text-4xl leading-tight">{quote}</p>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center gap-6 px-4 py-10">
        <Link href="/"><Logo /></Link>
        {children}
      </div>
    </div>
  );
}

function SignInPage() {
  return <AuthFrame quote="Welcome back to the shelf that talks back."><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></AuthFrame>;
}

function SignUpPage() {
  return <AuthFrame quote="Years of fieldwork deserve more than a dusty shelf."><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></AuthFrame>;
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);
  return null;
}

function HomeRedirect() {
  return (<>
    <Show when="signed-in"><Redirect to="/discover" /></Show>
    <Show when="signed-out"><Landing /></Show>
  </>);
}

const inShell = (C: () => ReactNode, auth = false) => () => <Shell>{auth ? <RequireAuth><C /></RequireAuth> : <C />}</Shell>;
const NotFoundPage = inShell(NotFound);
const P = {
  Discover: inShell(Discover), WorkDetail: inShell(WorkDetail), Researchers: inShell(Researchers), ResearcherDetail: inShell(ResearcherDetail),
  Institutions: inShell(Institutions), InstitutionDetail: inShell(InstitutionDetail), Insights: inShell(Insights),
  Register: inShell(Register, true), Profile: inShell(Profile, true), Admin: inShell(Admin, true),
  ManuscriptStudio: inShell(ManuscriptStudio, true),
};

function Router() {
  const [location] = useLocation();
  return (
    <ErrorBoundary resetKey={location}>
      <Switch>
        <Route path="/" component={HomeRedirect} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/discover" component={P.Discover} />
        <Route path="/works/:id" component={P.WorkDetail} />
        <Route path="/researchers" component={P.Researchers} />
        <Route path="/researchers/:id" component={P.ResearcherDetail} />
        <Route path="/institutions" component={P.Institutions} />
        <Route path="/institutions/:id" component={P.InstitutionDetail} />
        <Route path="/insights" component={P.Insights} />
        <Route path="/register" component={P.Register} />
        <Route path="/profile" component={P.Profile} />
        <Route path="/admin" component={P.Admin} />
        <Route path="/manuscript-studio" component={P.ManuscriptStudio} />
        <Route component={NotFoundPage} />
      </Switch>
    </ErrorBoundary>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: 'Welcome back to AfriScholar', subtitle: 'Sign in to register works and propose citations' } },
        signUp: { start: { title: 'Join AfriScholar', subtitle: 'Make your thesis findable and connected' } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
