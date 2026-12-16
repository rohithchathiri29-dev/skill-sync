import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crown,
  MapPin,
  Search,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  getAllUnfinishedHackathonTeams,
  getHackathonDetails,
  getUserHackathonRegistration,
  joinHackathonTeam,
} from '../dev/hackathonStore';
import {
  getAllUnfinishedIdeathonTeams,
  getIdeathonDetails,
  getUserIdeathonRegistration,
  joinIdeathonTeam,
} from '../dev/ideathonStore';
import { SEEDED_PUBLIC_EVENTS } from '../dev/seedData';
import type { AuthUser, HackathonTeam, IdeathonTeam } from '../types/auth';
import { Navbar } from './Navbar';

interface ExploreTeamsPageProps {
  user: AuthUser;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

type TeamTrack = 'ALL' | 'HACKATHON' | 'IDEATHON' | 'RT_PROJECT';

interface TeamListing {
  id: string;
  name: string;
  track: Exclude<TeamTrack, 'ALL'>;
  eventOrProject: string;
  description: string;
  leadName: string;
  college: string;
  membersCount: number;
  maxMembers: number;
  openRoles: string[];
  techStack: string[];
  // Present for real live Hackathon or Ideathon teams
  liveTeamKind?: 'HACKATHON' | 'IDEATHON';
  hackathonTeamId?: string;
  hackathonEventId?: number;
  createdAtMs?: number;
  isUserMember?: boolean;
  isUserLeader?: boolean;
  needsMinMembers?: boolean;
}

const JOINED_TEAMS_STORAGE_KEY = 'skillsync_joined_teams_v1';

const SEEDED_TEAMS: TeamListing[] = [
  {
    id: 'team-neural-mesh',
    name: 'Neural Mesh Squad',
    track: 'HACKATHON',
    eventOrProject: 'Hack-A-Thon 2026',
    description:
      'Building a real-time collaborative study and code-review assistant with live WebSocket rooms and automated rubric feedback.',
    leadName: 'Aarav Sharma',
    college: 'SKILL-SYNC Dev College',
    membersCount: 3,
    maxMembers: 4,
    openRoles: ['Frontend React', 'UI/UX Designer'],
    techStack: ['Spring Boot', 'React', 'WebSockets', 'MySQL'],
  },
  {
    id: 'team-pulse-ledger',
    name: 'FinPulse Builders',
    track: 'HACKATHON',
    eventOrProject: 'FinTech Pulse Hackathon',
    description:
      'Designing a transparent campus micro-grant tracker and instant split-expense ledger with fraud alerts.',
    leadName: 'Priya Nair',
    college: 'NIT Surathkal',
    membersCount: 2,
    maxMembers: 4,
    openRoles: ['Java Backend', 'QA & Testing'],
    techStack: ['Java 17', 'Spring Security', 'PostgreSQL', 'Tailwind'],
  },
  {
    id: 'team-green-grid',
    name: 'EcoRoute Collective',
    track: 'IDEATHON',
    eventOrProject: 'GreenTech Ideathon',
    description:
      'Pitching a smart campus shuttle and solar microgrid optimizer that minimizes idle fleet emissions.',
    leadName: 'Rohan Kulkarni',
    college: 'IIIT Hyderabad',
    membersCount: 3,
    maxMembers: 5,
    openRoles: ['Data Analyst', 'Pitch Deck Lead'],
    techStack: ['Python', 'GIS Maps', 'Chart.js', 'REST API'],
  },
  {
    id: 'team-campus-transit',
    name: 'Campus Live Transit',
    track: 'RT_PROJECT',
    eventOrProject: 'RT Semester Build',
    description:
      'Shipping a live shuttle ETA and crowdedness indicator across campus stops with low-latency telemetry.',
    leadName: 'Sneha Iyer',
    college: 'RV College of Engineering',
    membersCount: 4,
    maxMembers: 5,
    openRoles: ['Mobile / PWA Dev'],
    techStack: ['Spring Boot 3', 'TypeScript', 'Redis', 'Docker'],
  },
  {
    id: 'team-sync-board',
    name: 'SyncBoard Labs',
    track: 'RT_PROJECT',
    eventOrProject: 'RT Collaborative Whiteboard',
    description:
      'Creating a multiplayer architecture diagramming canvas for hackathon teams to sketch ERDs and APIs together.',
    leadName: 'Karthik Menon',
    college: 'BITS Pilani',
    membersCount: 2,
    maxMembers: 4,
    openRoles: ['Full-Stack Dev', 'Canvas Engineer'],
    techStack: ['React', 'Canvas API', 'Spring WebSocket', 'MySQL'],
  },
  {
    id: 'team-med-bridge',
    name: 'MedBridge Innovators',
    track: 'IDEATHON',
    eventOrProject: 'HealthTech Ideathon 2026',
    description:
      'Designing a multilingual triage intake workflow for rural clinics with offline-first record sync.',
    leadName: 'Ananya Verma',
    college: 'VIT Vellore',
    membersCount: 3,
    maxMembers: 4,
    openRoles: ['Backend Architect'],
    techStack: ['Java', 'Spring Data JPA', 'PWA', 'Bootstrap 5'],
  },
];

function loadJoinedTeamIds(): string[] {
  try {
    const raw = window.localStorage.getItem(JOINED_TEAMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function mapHackathonTeamToListing(team: HackathonTeam, userEmail: string): TeamListing {
  const matchedEvent = SEEDED_PUBLIC_EVENTS.find((ev) => ev.id === team.eventId);
  const eventTitle = matchedEvent?.title ?? `Hackathon #${team.eventId}`;
  const details = matchedEvent ? getHackathonDetails(matchedEvent) : null;
  const openSpots = Math.max(0, 4 - team.members.length);
  const normalizedEmail = userEmail.trim().toLowerCase();
  const isUserMember = team.members.some((m) => m.email.toLowerCase() === normalizedEmail);
  const isUserLeader = team.members[0]?.email.toLowerCase() === normalizedEmail;
  const leaderCollege = team.members[0]?.collegeName || 'SKILL-SYNC Participant';
  const memberDepts = Array.from(
    new Set(team.members.map((m) => m.department).filter(Boolean))
  ).slice(0, 2);

  const description =
    team.members.length < 2
      ? `Newly formed squad needing at least 1 more member (2–4 members required) for ${eventTitle}. Share or enter Team ID ${team.teamId} to join.`
      : `Open hackathon squad with ${openSpots} ${openSpots === 1 ? 'spot' : 'spots'} remaining for ${eventTitle}. Enter Team ID ${team.teamId} or join directly.`;

  return {
    id: `hackathon-team-${team.eventId}-${team.teamId}`,
    name: team.teamName,
    track: 'HACKATHON',
    eventOrProject: eventTitle,
    description,
    leadName: team.leaderName,
    college: leaderCollege,
    membersCount: team.members.length,
    maxMembers: 4,
    openRoles:
      openSpots === 1
        ? ['1 Open Teammate Slot']
        : [`${openSpots} Open Teammate Slots`, ...memberDepts],
    techStack: details?.tracks ?? ['Full-Stack', 'Applied AI', 'Real-Time Web'],
    hackathonTeamId: team.teamId,
    hackathonEventId: team.eventId,
    liveTeamKind: 'HACKATHON',
    createdAtMs: new Date(team.createdAt).getTime(),
    isUserMember,
    isUserLeader,
    needsMinMembers: team.members.length < 2,
  };
}

function mapIdeathonTeamToListing(team: IdeathonTeam, userEmail: string): TeamListing {
  const matchedEvent = SEEDED_PUBLIC_EVENTS.find((ev) => ev.id === team.eventId);
  const eventTitle = matchedEvent?.title ?? `Ideathon #${team.eventId}`;
  const details = matchedEvent ? getIdeathonDetails(matchedEvent) : null;
  const openSpots = Math.max(0, 4 - team.members.length);
  const normalizedEmail = userEmail.trim().toLowerCase();
  const isUserMember = team.members.some((m) => m.email.toLowerCase() === normalizedEmail);
  const isUserLeader = team.members[0]?.email.toLowerCase() === normalizedEmail;
  const leaderCollege = team.members[0]?.collegeName || 'SKILL-SYNC Participant';
  const memberDepts = Array.from(
    new Set(team.members.map((m) => m.department).filter(Boolean))
  ).slice(0, 2);

  const description =
    team.members.length < 2
      ? `Newly formed ideathon team needing at least 1 more member (2–4 members required) for ${eventTitle}. Enter Team ID ${team.teamId} to join.`
      : `Open ideathon squad with ${openSpots} ${openSpots === 1 ? 'spot' : 'spots'} remaining for ${eventTitle}. Enter Team ID ${team.teamId} or join directly.`;

  return {
    id: `ideathon-team-${team.eventId}-${team.teamId}`,
    name: team.teamName,
    track: 'IDEATHON',
    eventOrProject: eventTitle,
    description,
    leadName: team.leaderName,
    college: leaderCollege,
    membersCount: team.members.length,
    maxMembers: 4,
    openRoles:
      openSpots === 1
        ? ['1 Open Teammate Slot']
        : [`${openSpots} Open Teammate Slots`, ...memberDepts],
    techStack: details ? [details.theme] : ['Product Framing', 'Concept Pitch'],
    liveTeamKind: 'IDEATHON',
    hackathonTeamId: team.teamId,
    hackathonEventId: team.eventId,
    createdAtMs: new Date(team.createdAt).getTime(),
    isUserMember,
    isUserLeader,
    needsMinMembers: team.members.length < 2,
  };
}

function getTrackMeta(track: Exclude<TeamTrack, 'ALL'>) {
  switch (track) {
    case 'HACKATHON':
      return {
        label: 'Hackathon Team',
        icon: Trophy,
        badgeClass: 'text-[#A5B4FC] border-[#4F46E5]/45 bg-[#4F46E5]/18',
        iconBoxClass: 'bg-[#4F46E5]/22 text-[#A5B4FC]',
      };
    case 'IDEATHON':
      return {
        label: 'Ideathon Team',
        icon: Sparkles,
        badgeClass: 'text-[#67E8F9] border-[#06B6D4]/45 bg-[#06B6D4]/15',
        iconBoxClass: 'bg-[#06B6D4]/20 text-[#67E8F9]',
      };
    case 'RT_PROJECT':
      return {
        label: 'RT Project Team',
        icon: Code2,
        badgeClass: 'text-[#FDE047] border-[#FACC15]/40 bg-[#FACC15]/12',
        iconBoxClass: 'bg-[#FACC15]/16 text-[#FACC15]',
      };
  }
}

export function ExploreTeamsPage({
  user,
  onNavigate,
  onLogout,
  onToast,
}: ExploreTeamsPageProps) {
  const [trackFilter, setTrackFilter] = useState<TeamTrack>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [joinedTeamIds, setJoinedTeamIds] = useState<string[]>(() => loadJoinedTeamIds());
  const [unfinishedHackathonTeams, setUnfinishedHackathonTeams] = useState<HackathonTeam[]>(() =>
    getAllUnfinishedHackathonTeams()
  );
  const [unfinishedIdeathonTeams, setUnfinishedIdeathonTeams] = useState<IdeathonTeam[]>(() =>
    getAllUnfinishedIdeathonTeams()
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const refreshLiveTeams = useCallback(() => {
    setUnfinishedHackathonTeams(getAllUnfinishedHackathonTeams());
    setUnfinishedIdeathonTeams(getAllUnfinishedIdeathonTeams());
  }, []);

  useEffect(() => {
    refreshLiveTeams();
    window.addEventListener('focus', refreshLiveTeams);
    window.addEventListener('storage', refreshLiveTeams);
    return () => {
      window.removeEventListener('focus', refreshLiveTeams);
      window.removeEventListener('storage', refreshLiveTeams);
    };
  }, [refreshLiveTeams]);

  const allOpenTeams = useMemo<TeamListing[]>(() => {
    const liveListings = [
      ...unfinishedHackathonTeams.map((t) => mapHackathonTeamToListing(t, user.email)),
      ...unfinishedIdeathonTeams.map((t) => mapIdeathonTeamToListing(t, user.email)),
    ].sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
    return [...liveListings, ...SEEDED_TEAMS];
  }, [unfinishedHackathonTeams, unfinishedIdeathonTeams, user.email]);

  const filteredTeams = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allOpenTeams.filter((team) => {
      const matchesTrack = trackFilter === 'ALL' || team.track === trackFilter;
      if (!matchesTrack) return false;
      if (!query) return true;
      return (
        team.name.toLowerCase().includes(query) ||
        team.eventOrProject.toLowerCase().includes(query) ||
        team.description.toLowerCase().includes(query) ||
        team.leadName.toLowerCase().includes(query) ||
        (team.hackathonTeamId && team.hackathonTeamId.toLowerCase().includes(query)) ||
        team.openRoles.some((role) => role.toLowerCase().includes(query)) ||
        team.techStack.some((tech) => tech.toLowerCase().includes(query))
      );
    });
  }, [allOpenTeams, trackFilter, searchQuery]);

  const handleCopyTeamId = async (teamId: string) => {
    try {
      await navigator.clipboard.writeText(teamId);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = teamId;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedCode(teamId);
    onToast('success', 'Team ID Copied', `Team ID ${teamId} copied to clipboard.`);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === teamId ? null : prev));
    }, 2000);
  };

  const handleTeamAction = (team: TeamListing) => {
    // Live Hackathon or Ideathon team created via event registration flows
    if (team.hackathonTeamId && team.hackathonEventId && team.liveTeamKind) {
      if (team.isUserMember) {
        onNavigate(`/events/${team.hackathonEventId}/register`);
        return;
      }

      if (team.liveTeamKind === 'IDEATHON') {
        const existingReg = getUserIdeathonRegistration(team.hackathonEventId, user.email);
        if (!existingReg) {
          onToast(
            'info',
            'Complete Quick Registration First',
            `Register for ${team.eventOrProject} to join ${team.name} (Team ID: ${team.hackathonTeamId}).`
          );
          onNavigate(`/events/${team.hackathonEventId}/register?join=${team.hackathonTeamId}`);
          return;
        }

        if (existingReg.teamId && existingReg.teamId !== team.hackathonTeamId) {
          onToast(
            'info',
            'Already in a Team',
            `You are already in team ${existingReg.teamId} for ${team.eventOrProject}. Open your dashboard to switch teams.`
          );
          onNavigate(`/events/${team.hackathonEventId}/register`);
          return;
        }

        const result = joinIdeathonTeam(existingReg, team.hackathonTeamId);
        if (!result.ok) {
          onToast('error', 'Unable to Join Team', result.message);
          return;
        }

        refreshLiveTeams();
        onToast(
          'success',
          'Joined Ideathon Team',
          `You joined ${result.team.teamName} (${result.team.members.length}/4 members).`
        );
        return;
      }

      const existingReg = getUserHackathonRegistration(team.hackathonEventId, user.email);
      if (!existingReg) {
        onToast(
          'info',
          'Complete Quick Registration First',
          `Register for ${team.eventOrProject} to join ${team.name} (Team ID: ${team.hackathonTeamId}).`
        );
        onNavigate(`/events/${team.hackathonEventId}/register?join=${team.hackathonTeamId}`);
        return;
      }

      if (existingReg.teamId && existingReg.teamId !== team.hackathonTeamId) {
        onToast(
          'info',
          'Already in a Team',
          `You are already in team ${existingReg.teamId} for ${team.eventOrProject}. Open your lobby to switch teams.`
        );
        onNavigate(`/events/${team.hackathonEventId}/register`);
        return;
      }

      const result = joinHackathonTeam(existingReg, team.hackathonTeamId);
      if (!result.ok) {
        onToast('error', 'Unable to Join Team', result.message);
        return;
      }

      refreshLiveTeams();
      onToast(
        'success',
        'Joined Hackathon Team',
        `You joined ${result.team.teamName} (${result.team.members.length}/4 members).`
      );
      return;
    }

    // Standard seeded teams (Ideathons / RT Projects / Showcase)
    const alreadyJoined = joinedTeamIds.includes(team.id);
    const nextIds = alreadyJoined
      ? joinedTeamIds.filter((id) => id !== team.id)
      : [...joinedTeamIds, team.id];

    setJoinedTeamIds(nextIds);
    try {
      window.localStorage.setItem(JOINED_TEAMS_STORAGE_KEY, JSON.stringify(nextIds));
    } catch {
      // Ignore storage quota issues
    }

    if (alreadyJoined) {
      onToast('info', 'Request Withdrawn', `You left the join queue for ${team.name}.`);
    } else {
      onToast(
        'success',
        'Join Request Sent',
        `You requested to join ${team.name} (${team.eventOrProject}).`
      );
    }
  };

  const trackTabs: Array<{ value: TeamTrack; label: string }> = [
    { value: 'ALL', label: 'All Teams' },
    { value: 'HACKATHON', label: 'Hackathons' },
    { value: 'IDEATHON', label: 'Ideathons' },
    { value: 'RT_PROJECT', label: 'RT Projects' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        user={user}
        currentPath="/rt-team"
        notifications={[]}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header Banner */}
        <section className="ss-glass-card ss-fade-up rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#FACC15]">
                Explore Teams
              </p>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Find &amp; Join Active SKILL-SYNC Teams
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-indigo-100/80">
                Browse open squads looking for teammates across hackathons, ideathons, and real-time
                projects. Newly created unfinished hackathon groups automatically appear here until
                all 4 slots are filled.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 self-start rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-indigo-100 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap sm:self-center"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </button>
          </div>
        </section>

        {/* Filter & Search Bar */}
        <section aria-label="Filter teams" className="ss-fade-up">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Filter teams by track"
              className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-white/12 bg-[#0B0A2A]/65 p-1.5 backdrop-blur-md"
            >
              {trackTabs.map((tab) => {
                const active = trackFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTrackFilter(tab.value)}
                    className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] sm:text-[13px] ${
                      active
                        ? 'bg-gradient-to-r from-[#4F46E5] to-[#06B6D4] text-white shadow-sm'
                        : 'text-indigo-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-indigo-200/60"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by team, Team ID, role, or stack..."
                aria-label="Search teams"
                className="ss-input-field w-full rounded-xl py-2.5 pr-4 pl-10 text-xs text-white placeholder:text-indigo-200/50 sm:text-sm"
              />
            </div>
          </div>

          <p className="mt-4 text-xs font-medium text-indigo-200/75 tabular-nums">
            Showing {filteredTeams.length} of {allOpenTeams.length} open teams
          </p>

          {/* Teams Grid */}
          {filteredTeams.length === 0 ? (
            <div className="ss-glass-card mt-6 rounded-2xl p-10 text-center">
              <Users className="mx-auto h-10 w-10 text-[#22D3EE]/80" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-semibold text-white">No matching teams found</h2>
              <p className="mt-2 text-sm text-indigo-200/75">
                Try clearing your search query or switching to All Teams.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTrackFilter('ALL');
                  setSearchQuery('');
                }}
                className="mt-5 inline-flex min-h-[40px] items-center rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:border-[#06B6D4] hover:bg-white/15 transition-colors"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredTeams.map((team) => {
                const trackMeta = getTrackMeta(team.track);
                const TrackIcon = trackMeta.icon;
                const isLiveHackathonTeam = Boolean(team.hackathonTeamId);
                const isSeedJoined = !isLiveHackathonTeam && joinedTeamIds.includes(team.id);
                const displayedMembers = isLiveHackathonTeam
                  ? team.membersCount
                  : Math.min(team.maxMembers, team.membersCount + (isSeedJoined ? 1 : 0));
                const openSeats = Math.max(0, team.maxMembers - displayedMembers);

                return (
                  <article
                    key={team.id}
                    className="ss-feature-card flex flex-col justify-between rounded-2xl p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${trackMeta.iconBoxClass}`}
                          >
                            <TrackIcon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="text-xs font-semibold text-[#CBD5E1]">
                            {trackMeta.label}
                            {team.isUserLeader && (
                              <span className="ml-1.5 text-[#FACC15]">· Your Squad</span>
                            )}
                          </span>
                        </div>

                        <span
                          className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                            team.needsMinMembers ? 'text-[#FACC15]' : 'text-[#38BDF8]'
                          }`}
                        >
                          {displayedMembers}/{team.maxMembers} members
                        </span>
                      </div>

                      <h2 className="mt-4 text-lg font-semibold text-white">{team.name}</h2>
                      <p className="mt-0.5 text-xs font-medium text-[#22D3EE]">
                        {team.eventOrProject}
                      </p>

                      {/* Shareable Team ID bar for live Hackathon teams */}
                      {team.hackathonTeamId && (
                        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#38BDF8]/30 bg-[#0B0A2A]/75 px-3 py-2">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-[#94A3B8]">Team ID:</span>
                            <span className="font-mono font-bold tracking-wider text-white tabular-nums">
                              {team.hackathonTeamId}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyTeamId(team.hackathonTeamId!)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#38BDF8] hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
                          >
                            {copiedCode === team.hackathonTeamId ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      <p className="mt-3 text-xs leading-relaxed text-indigo-100/80 sm:text-[13px]">
                        {team.description}
                      </p>

                      {/* Open Roles / Need */}
                      <div className="mt-4">
                        <p className="text-xs font-medium text-[#94A3B8]">Looking for</p>
                        <p className="mt-1 text-xs font-semibold text-[#CBD5E1]">
                          {team.openRoles.join(' · ')}
                        </p>
                      </div>

                      {/* Stack / Tracks */}
                      <p className="mt-2.5 text-xs text-[#94A3B8]">
                        {team.techStack.join(' · ')}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-white/10 pt-4">
                      <div className="flex items-center justify-between gap-2 text-xs text-indigo-200/80">
                        <span className="inline-flex items-center gap-1 truncate">
                          {team.hackathonTeamId && (
                            <Crown className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" aria-hidden="true" />
                          )}
                          <span className="truncate">Lead: {team.leadName}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 truncate text-[11px] text-indigo-200/70">
                          <MapPin className="h-3 w-3 shrink-0 text-[#FACC15]" aria-hidden="true" />
                          <span className="truncate">{team.college}</span>
                        </span>
                      </div>

                      {isLiveHackathonTeam && team.isUserMember ? (
                        <button
                          type="button"
                          onClick={() => handleTeamAction(team)}
                          className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-600/25 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/35 hover:text-white transition-colors"
                        >
                          <span>Open Your Team Lobby</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTeamAction(team)}
                          className={`mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                            isSeedJoined
                              ? 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20'
                              : 'ss-btn-gradient text-white'
                          }`}
                        >
                          {isSeedJoined ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              <span>Requested to Join</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-4 w-4" aria-hidden="true" />
                              <span>
                                {isLiveHackathonTeam ? 'Join Team' : 'Request to Join'} ({openSeats}{' '}
                                {openSeats === 1 ? 'spot' : 'spots'} left)
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
