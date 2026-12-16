import { ArrowRight, Users } from 'lucide-react';
import type { DashboardDTO } from '../types/auth';

interface DashboardHeroProps {
  data: DashboardDTO;
  onNavigate: (path: string) => void;
}

export function DashboardHero({ data, onNavigate }: DashboardHeroProps) {
  return (
    <section aria-labelledby="dashboard-hero-heading" className="ss-fade-up w-full pt-4 pb-2 sm:pt-6">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wide text-[#38BDF8] sm:text-sm">
          Welcome to SKILL-SYNC
        </p>

        <h1
          id="dashboard-hero-heading"
          className="mt-2.5 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[46px] lg:leading-[1.12]"
        >
          {data.greeting}
        </h1>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
          Track your event attendance, grow your XP across hackathons and summits, and sync with
          teammates on real-time projects.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('#events')}
            className="group inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0284C7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A2A] transition-colors whitespace-nowrap"
          >
            <span>Explore Events</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/teams')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-white hover:border-white/30 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A2A] transition-colors whitespace-nowrap"
          >
            <Users className="h-4 w-4 text-indigo-200" aria-hidden="true" />
            <span>Explore teams</span>
          </button>
        </div>
      </div>
    </section>
  );
}
