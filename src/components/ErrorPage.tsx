import { ArrowLeft, ShieldAlert, ServerCrash, SearchX } from 'lucide-react';

interface ErrorPageProps {
  statusCode: 403 | 404 | 500;
  isAuthenticated: boolean;
  onNavigate: (path: string) => void;
}

const ERROR_COPY = {
  403: {
    title: 'Access Denied',
    message: 'You do not have permission to view this SKILL-SYNC resource.',
    icon: ShieldAlert,
  },
  404: {
    title: 'Page Not Found',
    message: 'The link you followed may be broken or the module has not been published yet.',
    icon: SearchX,
  },
  500: {
    title: 'Something Went Wrong',
    message: 'An unexpected server error interrupted your request. Please try again shortly.',
    icon: ServerCrash,
  },
};

export function ErrorPage({ statusCode, isAuthenticated, onNavigate }: ErrorPageProps) {
  const details = ERROR_COPY[statusCode];
  const Icon = details.icon;
  const targetPath = isAuthenticated ? '/dashboard' : '/login';
  const targetLabel = isAuthenticated ? 'Return to Dashboard' : 'Back to Login';

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <section className="ss-glass-card ss-fade-up w-full max-w-lg rounded-2xl p-8 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#4F46E5]/20 text-[#22D3EE]">
          <Icon className="h-8 w-8" aria-hidden="true" />
        </div>

        <p className="mt-6 text-5xl font-bold tracking-tight ss-wordmark-sync tabular-nums sm:text-6xl">
          {statusCode}
        </p>

        <h1 className="mt-3 text-2xl font-semibold text-white">{details.title}</h1>
        <p className="mt-2.5 text-sm leading-relaxed text-indigo-100/80">{details.message}</p>

        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => onNavigate(targetPath)}
            className="ss-btn-gradient inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{targetLabel}</span>
          </button>
        </div>
      </section>
    </main>
  );
}
