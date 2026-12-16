import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  Crown,
  Lock,
  LogOut,
  Search,
  Share2,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  getEventAttemptCount,
  hasReachedRegistrationLimit,
  MAX_REGISTRATION_ATTEMPTS,
} from '../dev/eventAttemptStore';
import {
  addMatchedMemberToHackathonTeam,
  createHackathonTeam,
  deregisterFromHackathon,
  findHackathonTeamByCode,
  getHackathonDetails,
  getSampleOpenTeams,
  getTeamById,
  getUserHackathonRegistration,
  joinHackathonTeam,
  leaveHackathonTeam,
  registerForHackathon,
  STUDY_YEAR_OPTIONS,
  updateParticipantTeamState,
} from '../dev/hackathonStore';
import {
  AVAILABLE_SKILLS_BY_CATEGORY,
  inferDefaultSkillsForEvent,
  saveTeamSkills,
  type SkillMatchedCandidate,
} from '../dev/skillMatchStore';
import { buildDevDashboardDTO, DEV_MODE } from '../dev/seedData';
import type {
  AuthUser,
  HackathonRegistration,
  HackathonTeam,
  PublicEventItem,
  StudyYear,
} from '../types/auth';
import { Navbar } from './Navbar';
import { SkillMatchedPeoplePanel } from './SkillMatchedPeoplePanel';

interface HackathonRegistrationPageProps {
  event: PublicEventItem;
  user: AuthUser;
  autoFocusRegister?: boolean;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

interface RegistrationFormErrors {
  fullName?: string;
  email?: string;
  mobileNumber?: string;
  collegeName?: string;
  department?: string;
  yearOfStudy?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formatDateRange(startIso: string, endIso: string): string {
  const parse = (iso: string) => {
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  };
  const start = parse(startIso);
  const end = parse(endIso);
  if (!start || !end) return `${startIso} – ${endIso}`;

  const sameMonth =
    start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  const startStr = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const endStr = sameMonth
    ? end.toLocaleDateString('en-US', { day: 'numeric', year: 'numeric' })
    : end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return `${startStr} – ${endStr}`;
}

function getStatusMeta(status: PublicEventItem['status']) {
  switch (status) {
    case 'UPCOMING':
      return { label: 'Upcoming · Registration Open', className: 'text-[#38BDF8]' };
    case 'ONGOING':
      return { label: 'Ongoing · Live Sprint', className: 'text-emerald-400' };
    case 'PAST':
      return { label: 'Completed · Registration Closed', className: 'text-[#94A3B8]' };
  }
}

export function HackathonRegistrationPage({
  event,
  user,
  autoFocusRegister = false,
  onNavigate,
  onLogout,
  onToast,
}: HackathonRegistrationPageProps) {
  const details = useMemo(() => getHackathonDetails(event), [event]);
  const notifications = useMemo(
    () => (DEV_MODE ? buildDevDashboardDTO(user).notifications : []),
    [user]
  );

  const [registration, setRegistration] = useState<HackathonRegistration | null>(() =>
    getUserHackathonRegistration(event.id, user.email)
  );
  const [activeTeam, setActiveTeam] = useState<HackathonTeam | null>(() => {
    const existing = getUserHackathonRegistration(event.id, user.email);
    return existing?.teamId ? getTeamById(event.id, existing.teamId) : null;
  });

  // Step 1: Individual Registration Form state
  const [fullName, setFullName] = useState(registration?.fullName ?? user.fullName);
  const [email, setEmail] = useState(registration?.email ?? user.email);
  const [mobileNumber, setMobileNumber] = useState(registration?.mobileNumber ?? '');
  const [collegeName, setCollegeName] = useState(
    registration?.collegeName ?? user.organization ?? ''
  );
  const [department, setDepartment] = useState(registration?.department ?? '');
  const [yearOfStudy, setYearOfStudy] = useState<StudyYear>(
    registration?.yearOfStudy ?? '3rd Year'
  );
  const [formErrors, setFormErrors] = useState<RegistrationFormErrors>({});

  // Step 2: Free Fire-style Team Formation state
  const [teamNameInput, setTeamNameInput] = useState('');
  const [selectedTeamSkills, setSelectedTeamSkills] = useState<string[]>(() =>
    inferDefaultSkillsForEvent(event.id, 'HACKATHON', registration?.department)
  );
  const [createTeamError, setCreateTeamError] = useState<string | null>(null);

  const [joinCodeInput, setJoinCodeInput] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('join');
    return param ? param.trim().toUpperCase() : '';
  });
  const [joinLookupError, setJoinLookupError] = useState<string | null>(null);
  const [previewTeam, setPreviewTeam] = useState<HackathonTeam | null>(() => {
    const param = new URLSearchParams(window.location.search).get('join');
    return param ? findHackathonTeamByCode(event.id, param) : null;
  });

  const [copiedTarget, setCopiedTarget] = useState<'participant' | 'team' | 'invite' | null>(null);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [attemptsUsed, setAttemptsUsed] = useState<number>(() =>
    getEventAttemptCount(event.id, user.email, Boolean(getUserHackathonRegistration(event.id, user.email)))
  );

  const registrationSectionRef = useRef<HTMLElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync state if event.id changes
  useEffect(() => {
    const existing = getUserHackathonRegistration(event.id, user.email);
    const joinParam = new URLSearchParams(window.location.search).get('join')?.trim().toUpperCase() ?? '';
    setRegistration(existing);
    setActiveTeam(existing?.teamId ? getTeamById(event.id, existing.teamId) : null);
    setAttemptsUsed(getEventAttemptCount(event.id, user.email, Boolean(existing)));
    setFullName(existing?.fullName ?? user.fullName);
    setEmail(existing?.email ?? user.email);
    setMobileNumber(existing?.mobileNumber ?? '');
    setCollegeName(existing?.collegeName ?? user.organization ?? '');
    setDepartment(existing?.department ?? '');
    setYearOfStudy(existing?.yearOfStudy ?? '3rd Year');
    setFormErrors({});
    setTeamNameInput('');
    setSelectedTeamSkills(inferDefaultSkillsForEvent(event.id, 'HACKATHON', existing?.department));
    setCreateTeamError(null);
    setJoinCodeInput(joinParam);
    setJoinLookupError(null);
    setPreviewTeam(joinParam ? findHackathonTeamByCode(event.id, joinParam) : null);
    setConfirmingLeave(false);
  }, [event.id, user.email, user.fullName, user.organization]);

  const sampleOpenTeams = useMemo(() => {
    // Re-compute whenever activeTeam or registration changes
    const allOpen = getSampleOpenTeams(event.id);
    if (!activeTeam) return allOpen;
    return allOpen.filter((t) => t.teamId !== activeTeam.teamId);
  }, [event.id, activeTeam]);

  const scrollToRegistration = (focusForm = false) => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    registrationSectionRef.current?.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    });
    if (focusForm && !registration) {
      window.setTimeout(() => {
        if (!mobileNumber.trim() && mobileInputRef.current) {
          mobileInputRef.current.focus();
        } else {
          firstInputRef.current?.focus();
        }
      }, prefersReduced ? 40 : 360);
    }
  };

  useEffect(() => {
    if (autoFocusRegister && event.status !== 'PAST') {
      const timer = window.setTimeout(() => {
        scrollToRegistration(!registration);
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [autoFocusRegister, event.id, event.status]);

  const copyToClipboard = async (
    text: string,
    target: 'participant' | 'team' | 'invite',
    successMessage: string
  ) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedTarget(target);
    onToast('success', 'Copied to Clipboard', successMessage);
    window.setTimeout(() => {
      setCopiedTarget((prev) => (prev === target ? null : prev));
    }, 2200);
  };

  const handleRegistrationSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (event.status === 'PAST') return;

    if (!registration && hasReachedRegistrationLimit(event.id, user.email, false)) {
      onToast(
        'error',
        'Maximum Attempts Reached',
        `You have already used all ${MAX_REGISTRATION_ATTEMPTS} registration attempts for ${event.title}.`
      );
      return;
    }

    const errors: RegistrationFormErrors = {};
    if (fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name.';
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    const digitsOnly = mobileNumber.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      errors.mobileNumber = 'Enter a valid 10–15 digit Mobile / WhatsApp number.';
    }
    if (collegeName.trim().length < 2) {
      errors.collegeName = 'Please enter your college or institution name.';
    }
    if (department.trim().length < 2) {
      errors.department = 'Please enter your department or branch.';
    }
    if (!STUDY_YEAR_OPTIONS.includes(yearOfStudy)) {
      errors.yearOfStudy = 'Please select your current year of study.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    const created = registerForHackathon({
      eventId: event.id,
      userEmail: user.email,
      fullName,
      email,
      mobileNumber,
      collegeName,
      department,
      yearOfStudy,
    });

    const nextAttempts = getEventAttemptCount(event.id, user.email, true);
    setRegistration(created);
    setAttemptsUsed(nextAttempts);
    onToast(
      'success',
      'Registration Confirmed',
      `Participant ID ${created.participantId} generated (Attempt ${nextAttempts}/${MAX_REGISTRATION_ATTEMPTS}).`
    );
  };

  const handleDeregister = () => {
    if (!registration || event.status === 'PAST') return;
    const { attemptsUsed: used } = deregisterFromHackathon(event.id, user.email);
    setRegistration(null);
    setActiveTeam(null);
    setPreviewTeam(null);
    setConfirmingLeave(false);
    setAttemptsUsed(used);
    const remaining = Math.max(0, MAX_REGISTRATION_ATTEMPTS - used);
    onToast(
      'info',
      'Registration Cancelled',
      remaining === 0
        ? `You deregistered from ${event.title}. All ${MAX_REGISTRATION_ATTEMPTS} registration attempts have been used.`
        : `You deregistered from ${event.title}. ${remaining} of ${MAX_REGISTRATION_ATTEMPTS} registration ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`
    );
  };

  const handleCreateTeam = (e: FormEvent) => {
    e.preventDefault();
    if (!registration) return;

    const result = createHackathonTeam(registration, teamNameInput);
    if (!result.ok) {
      setCreateTeamError(result.message);
      return;
    }

    if (selectedTeamSkills.length > 0) {
      saveTeamSkills(event.id, result.team.teamId, selectedTeamSkills);
    }

    setCreateTeamError(null);
    setTeamNameInput('');
    setPreviewTeam(null);
    setRegistration(result.registration);
    setActiveTeam(result.team);
    onToast(
      'success',
      'Team Created',
      `Team "${result.team.teamName}" is live! Explore skill-matched people on the right or share ID ${result.team.teamId}.`
    );
  };

  const handleToggleCreateSkill = (skill: string) => {
    setSelectedTeamSkills((prev) => {
      if (prev.includes(skill)) {
        return prev.length <= 1 ? prev : prev.filter((s) => s !== skill);
      }
      return [...prev, skill];
    });
  };

  const handleAddMatchedMember = (candidate: SkillMatchedCandidate) => {
    if (!activeTeam) return;
    const result = addMatchedMemberToHackathonTeam(event.id, activeTeam.teamId, {
      participantId: candidate.participantId,
      fullName: candidate.fullName,
      email: candidate.email,
      collegeName: candidate.collegeName,
      department: candidate.department,
      yearOfStudy: candidate.yearOfStudy,
    });
    if (!result.ok) {
      onToast('error', 'Could Not Add Member', result.message);
      return;
    }
    setActiveTeam(result.team);
    onToast(
      'success',
      'Teammate Added to Squad',
      `${candidate.fullName} joined ${result.team.teamName} (${result.team.members.length}/${details.teamSizeMax} members).`
    );
  };

  const handleLookupTeam = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (cleaned.length < 4) {
      setJoinLookupError('Enter a valid Team ID (example: HB7X92).');
      setPreviewTeam(null);
      return;
    }

    const found = findHackathonTeamByCode(event.id, cleaned);
    if (!found) {
      setJoinLookupError(
        `No team found for ID "${cleaned}" in this hackathon. Verify the code with your Team Leader.`
      );
      setPreviewTeam(null);
      return;
    }

    setJoinLookupError(null);
    setPreviewTeam(found);
  };

  const handleConfirmJoinTeam = () => {
    if (!registration || !previewTeam) return;

    const result = joinHackathonTeam(registration, previewTeam.teamId);
    if (!result.ok) {
      setJoinLookupError(result.message);
      return;
    }

    setJoinLookupError(null);
    setJoinCodeInput('');
    setPreviewTeam(null);
    setRegistration(result.registration);
    setActiveTeam(result.team);
    onToast(
      'success',
      'Joined Team Successfully',
      `You joined ${result.team.teamName} (${result.team.members.length}/4 members).`
    );
  };

  const handleSkipTeamForNow = () => {
    if (!registration) return;
    const updated = updateParticipantTeamState(event.id, user.email, 'SOLO_LATER', null);
    if (updated) {
      setRegistration(updated);
      setActiveTeam(null);
      setPreviewTeam(null);
      onToast(
        'info',
        'Individual Registration Saved',
        'You can return here anytime before the deadline to create or join a team.'
      );
    }
  };

  const handleReopenTeamOptions = () => {
    if (!registration) return;
    const updated = updateParticipantTeamState(event.id, user.email, 'UNDECIDED', null);
    if (updated) {
      setRegistration(updated);
    }
  };

  const handleLeaveTeam = () => {
    if (!registration) return;
    const oldTeamName = activeTeam?.teamName ?? 'your team';
    const updated = leaveHackathonTeam(registration);
    setRegistration(updated);
    setActiveTeam(null);
    setConfirmingLeave(false);
    onToast(
      'info',
      'Left Team',
      `You left ${oldTeamName}. You can create a new team or join another squad anytime.`
    );
  };

  const statusMeta = getStatusMeta(event.status);
  const isPast = event.status === 'PAST';
  const limitReached = !registration && attemptsUsed >= MAX_REGISTRATION_ATTEMPTS;
  const remainingAttempts = Math.max(0, MAX_REGISTRATION_ATTEMPTS - attemptsUsed);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        user={user}
        currentPath="/hackathons"
        notifications={notifications}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Clean Back & Breadcrumb Row */}
        <div className="ss-fade-up flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/hackathons')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-[#CBD5E1] hover:border-white/25 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Hackathons</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <span>Hackathons</span>
            <span aria-hidden="true">/</span>
            <span className="max-w-[260px] truncate text-[#E2E8F0]">{event.title}</span>
          </div>
        </div>

        {/* =================================================================
            1. ATTRACTIVE HACKATHON LANDING HERO
           ================================================================= */}
        <section
          aria-labelledby="hackathon-hero-title"
          className="ss-hero-command ss-fade-up p-6 sm:p-8 lg:p-10"
        >
          <div className="pointer-events-none absolute inset-0 ss-hero-dots opacity-50" />

          <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              {/* Custom Hackathon Logo Emblem */}
              <div
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 shadow-lg sm:h-20 sm:w-20"
                style={{
                  background: `linear-gradient(135deg, ${details.accentFrom}, ${details.accentTo})`,
                }}
              >
                <svg
                  viewBox="0 0 64 64"
                  className="h-12 w-12 sm:h-14 sm:w-14"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect
                    x="6"
                    y="6"
                    width="52"
                    height="52"
                    rx="14"
                    stroke="rgba(255,255,255,0.35)"
                    strokeWidth="2"
                  />
                  <path
                    d="M20 24L13 32L20 40M44 24L51 32L44 40"
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="32"
                    y="37"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="16"
                    fontWeight="800"
                    fontFamily="Poppins, sans-serif"
                  >
                    {details.logoCode}
                  </text>
                </svg>
              </div>

              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className={statusMeta.className}>{statusMeta.label}</span>
                  <span className="text-white/30" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#CBD5E1] tabular-nums">{details.duration}</span>
                  <span className="text-white/30" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#CBD5E1] tabular-nums">
                    Team Size: {details.teamSizeMin}–{details.teamSizeMax} Members
                  </span>
                </div>

                <h1
                  id="hackathon-hero-title"
                  className="mt-2.5 text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] sm:text-4xl"
                >
                  {event.title}
                </h1>

                <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1] sm:text-[15px]">
                  {event.description}
                </p>
              </div>
            </div>

            {/* Prominent Primary CTA */}
            <div className="flex shrink-0 flex-col items-stretch gap-2.5 sm:items-end">
              {isPast ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-7 py-3 text-sm font-semibold text-[#94A3B8] whitespace-nowrap"
                >
                  Registration Closed
                </button>
              ) : registration ? (
                <>
                  <button
                    type="button"
                    onClick={handleDeregister}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-red-400/55 bg-red-500/20 px-7 py-3 text-sm font-bold text-red-100 hover:bg-red-500/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 transition-colors whitespace-nowrap"
                  >
                    <UserMinus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Deregister</span>
                  </button>
                  <p className="text-xs text-emerald-300 tabular-nums sm:text-right">
                    ID: <span className="font-mono font-semibold">{registration.participantId}</span> ·
                    Attempt {attemptsUsed}/{MAX_REGISTRATION_ATTEMPTS}
                  </p>
                </>
              ) : limitReached ? (
                <>
                  <button
                    type="button"
                    disabled
                    className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-7 py-3 text-sm font-semibold text-[#94A3B8] whitespace-nowrap"
                  >
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Max Attempts Reached (3/3)</span>
                  </button>
                  <p className="text-xs text-red-300 sm:text-right">
                    All {MAX_REGISTRATION_ATTEMPTS} registration attempts used
                  </p>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToRegistration(true)}
                    className="ss-hero-btn-primary inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl px-8 py-3 text-sm font-bold text-white shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                  >
                    <span>Register Now</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                  <p className="text-xs text-[#94A3B8] tabular-nums sm:text-right">
                    Attempts: {attemptsUsed}/{MAX_REGISTRATION_ATTEMPTS} · {remainingAttempts} left
                  </p>
                </>
              )}
            </div>
          </div>

          {/* 5-Column Essential Metadata Strip */}
          <dl className="relative z-10 mt-8 grid grid-cols-1 gap-5 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <dt className="text-xs font-medium text-[#94A3B8]">Event Date</dt>
              <dd className="mt-1 text-sm font-semibold text-white tabular-nums">
                {formatDateRange(event.startDate, event.endDate)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#94A3B8]">Venue</dt>
              <dd className="mt-1 text-sm font-semibold text-white">{event.location}</dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#94A3B8]">Duration</dt>
              <dd className="mt-1 text-sm font-semibold text-white tabular-nums">
                {details.duration}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#94A3B8]">Registration Deadline</dt>
              <dd className="mt-1 text-sm font-semibold text-[#FACC15] tabular-nums">
                {details.registrationDeadline}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#94A3B8]">Team Size</dt>
              <dd className="mt-1 text-sm font-semibold text-[#38BDF8] tabular-nums">
                {details.teamSizeMin}–{details.teamSizeMax} Members
              </dd>
            </div>
          </dl>
        </section>

        {/* =================================================================
            PRIZES & PARTICIPANT BENEFITS (Balanced 2-Column Overview)
           ================================================================= */}
        <section
          aria-labelledby="prizes-benefits-heading"
          className="ss-fade-up grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2"
        >
          {/* Left: Prizes */}
          <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="prizes-benefits-heading"
                  className="text-lg font-bold tracking-tight text-white"
                >
                  Prizes & Recognition
                </h2>
                <Award className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Top teams receive cash awards, SKILL-SYNC leaderboard XP, and partner mentorship.
              </p>

              <div className="mt-5 divide-y divide-white/10">
                {details.prizes.map((tier, idx) => (
                  <div
                    key={tier.place}
                    className="flex flex-col justify-between gap-1 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div>
                      <p
                        className={`text-xs font-semibold ${
                          idx === 0
                            ? 'text-[#FACC15]'
                            : idx === 1
                              ? 'text-[#38BDF8]'
                              : 'text-indigo-300'
                        }`}
                      >
                        {tier.place}
                      </p>
                      <p className="mt-0.5 text-xs text-[#CBD5E1]/85">{tier.perks}</p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-white tabular-nums sm:text-base">
                      {tier.reward}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Benefits & Tracks */}
          <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white">
                Participant Benefits
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Every registered participant unlocks resources, verified credentials, and team matching.
              </p>

              <ul className="mt-5 space-y-3">
                {details.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3 text-sm text-[#E2E8F0]">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4">
              <p className="text-xs font-medium text-[#94A3B8]">Challenge Tracks</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#CBD5E1]">
                {details.tracks.map((track, i) => (
                  <span key={track} className="inline-flex items-center gap-2">
                    {i > 0 && (
                      <span className="text-white/30" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span>{track}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            2. SIMPLE REGISTRATION & 3. FREE FIRE-STYLE TEAM FORMATION
           ================================================================= */}
        <section
          ref={registrationSectionRef}
          id="hackathon-registration-section"
          aria-labelledby="registration-flow-heading"
          className="ss-fade-up scroll-mt-24 space-y-6"
        >
          {/* Step Progress Header */}
          <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end">
            <div>
              <h2
                id="registration-flow-heading"
                className="text-2xl font-bold tracking-tight text-white"
              >
                {registration
                  ? 'Participant Pass & Team Formation'
                  : 'Hackathon Registration'}
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                {registration
                  ? 'Form your 2–4 member squad using a shareable Team ID, or continue individually and join a team later.'
                  : 'Complete your essential participant details to receive your unique Participant ID.'}
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold whitespace-nowrap">
              <span className={registration ? 'text-emerald-400' : 'text-[#38BDF8]'}>
                01. Individual Details {registration ? '✓' : ''}
              </span>
              <span className="text-white/25" aria-hidden="true">
                /
              </span>
              <span
                className={
                  activeTeam
                    ? 'text-emerald-400'
                    : registration
                      ? 'text-[#38BDF8]'
                      : 'text-[#64748B]'
                }
              >
                02. Team Formation {activeTeam ? '✓' : ''}
              </span>
            </div>
          </div>

          {isPast && !registration ? (
            <div className="ss-glass-card rounded-2xl p-8 text-center">
              <p className="text-base font-semibold text-white">
                This hackathon has already concluded.
              </p>
              <p className="mt-1.5 text-sm text-[#94A3B8]">
                Registration and team formation are closed for past events. Browse open hackathons to participate.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/hackathons')}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0284C7] transition-colors"
              >
                <span>Browse Open Hackathons</span>
              </button>
            </div>
          ) : limitReached ? (
            <div className="ss-glass-card rounded-2xl p-8 text-center">
              <Lock className="mx-auto h-8 w-8 text-red-400" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-white">
                Maximum Registration Attempts Reached ({MAX_REGISTRATION_ATTEMPTS}/{MAX_REGISTRATION_ATTEMPTS})
              </p>
              <p className="mt-1.5 text-sm text-[#94A3B8]">
                You have already registered and deregistered {MAX_REGISTRATION_ATTEMPTS} times for{' '}
                {event.title}. Re-registration is no longer permitted for this event.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/hackathons')}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                <span>Explore Other Hackathons</span>
              </button>
            </div>
          ) : !registration ? (
            /* ---------------------------------------------------------------
               STEP 1: SIMPLE REGISTRATION FORM (Essential Fields Only)
               --------------------------------------------------------------- */
            <form
              onSubmit={handleRegistrationSubmit}
              noValidate
              className="ss-glass-card rounded-2xl p-6 sm:p-8"
            >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {/* 1. Full Name */}
                <div>
                  <label
                    htmlFor="hk-full-name"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Full Name <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    ref={firstInputRef}
                    id="hk-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (formErrors.fullName) setFormErrors((p) => ({ ...p, fullName: undefined }));
                    }}
                    placeholder="Enter your full name"
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.fullName ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.fullName && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.fullName}</p>
                  )}
                </div>

                {/* 2. Email Address */}
                <div>
                  <label
                    htmlFor="hk-email"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Email Address <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="hk-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formErrors.email) setFormErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="you@college.edu"
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.email ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.email && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.email}</p>
                  )}
                </div>

                {/* 3. Mobile / WhatsApp Number */}
                <div>
                  <label
                    htmlFor="hk-mobile"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Mobile / WhatsApp Number <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    ref={mobileInputRef}
                    id="hk-mobile"
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => {
                      setMobileNumber(e.target.value);
                      if (formErrors.mobileNumber)
                        setFormErrors((p) => ({ ...p, mobileNumber: undefined }));
                    }}
                    placeholder="+91 98765 43210"
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white tabular-nums placeholder:text-[#64748B] ${
                      formErrors.mobileNumber ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.mobileNumber && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.mobileNumber}</p>
                  )}
                </div>

                {/* 4. College Name */}
                <div>
                  <label
                    htmlFor="hk-college"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    College Name <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="hk-college"
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => {
                      setCollegeName(e.target.value);
                      if (formErrors.collegeName)
                        setFormErrors((p) => ({ ...p, collegeName: undefined }));
                    }}
                    placeholder="e.g., National Institute of Technology"
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.collegeName ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.collegeName && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.collegeName}</p>
                  )}
                </div>

                {/* 5. Department / Branch */}
                <div>
                  <label
                    htmlFor="hk-department"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Department / Branch <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="hk-department"
                    type="text"
                    required
                    value={department}
                    onChange={(e) => {
                      setDepartment(e.target.value);
                      if (formErrors.department)
                        setFormErrors((p) => ({ ...p, department: undefined }));
                    }}
                    placeholder="e.g., Computer Science & Engineering"
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.department ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.department && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.department}</p>
                  )}
                </div>

                {/* 6. Year of Study */}
                <div>
                  <label
                    htmlFor="hk-year"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Year of Study <span className="text-[#38BDF8]">*</span>
                  </label>
                  <select
                    id="hk-year"
                    required
                    value={yearOfStudy}
                    onChange={(e) => {
                      setYearOfStudy(e.target.value as StudyYear);
                      if (formErrors.yearOfStudy)
                        setFormErrors((p) => ({ ...p, yearOfStudy: undefined }));
                    }}
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white ${
                      formErrors.yearOfStudy ? 'ss-input-error' : ''
                    }`}
                  >
                    {STUDY_YEAR_OPTIONS.map((yr) => (
                      <option key={yr} value={yr} className="bg-[#0B0A2A] text-white">
                        {yr}
                      </option>
                    ))}
                  </select>
                  {formErrors.yearOfStudy && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.yearOfStudy}</p>
                  )}
                </div>
              </div>

              <div className="mt-7 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  Submitting generates your unique <strong className="text-white">Participant ID</strong>{' '}
                  immediately. You can form a 2–4 member team or register solo on the next step.
                </p>

                <button
                  type="submit"
                  className="ss-btn-gradient inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                >
                  <span>Submit & Generate Participant ID</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </form>
          ) : (
            /* ---------------------------------------------------------------
               REGISTERED PARTICIPANT ID + FREE FIRE-STYLE TEAM FORMATION
               --------------------------------------------------------------- */
            <div className="space-y-6">
              {/* Unique Participant ID Confirmation Bar */}
              <div className="ss-glass-card ss-panel-enter flex flex-col justify-between gap-5 rounded-2xl p-6 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-emerald-400">
                    Individual Registration Confirmed
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-white">
                    {registration.fullName}
                  </h3>
                  <p className="mt-1 text-xs text-[#CBD5E1]/85">
                    {registration.collegeName}
                    <span className="mx-1.5 text-white/30" aria-hidden="true">
                      ·
                    </span>
                    {registration.department}
                    <span className="mx-1.5 text-white/30" aria-hidden="true">
                      ·
                    </span>
                    {registration.yearOfStudy}
                    <span className="mx-1.5 text-white/30" aria-hidden="true">
                      ·
                    </span>
                    <span className="tabular-nums">{registration.mobileNumber}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-xl border border-white/12 bg-[#0B0A2A]/75 px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#94A3B8]">
                      Unique Participant ID
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-bold tracking-wider text-[#38BDF8] tabular-nums">
                      {registration.participantId}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(
                        registration.participantId,
                        'participant',
                        `Participant ID ${registration.participantId} copied.`
                      )
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                  >
                    {copiedTarget === 'participant' ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* ============================================================
                  TEAM FORMATION STATE MACHINE
                 ============================================================ */}
              {activeTeam && registration.teamMode === 'IN_TEAM' ? (
                /* ----------------------------------------------------------
                   ACTIVE TEAM LOBBY (Left) + EXPLORE RELEVANT PEOPLE (Right)
                   ---------------------------------------------------------- */
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                  <div className="ss-glass-card ss-panel-enter rounded-2xl p-6 sm:p-8 lg:col-span-7">
                    <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-6 xl:flex-row xl:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <span
                            className={
                              activeTeam.members.length >= details.teamSizeMin
                                ? 'text-emerald-400'
                                : 'text-[#FACC15]'
                            }
                          >
                            {activeTeam.members.length >= details.teamSizeMin
                              ? 'Team Ready for Hackathon'
                              : `Need ${details.teamSizeMin - activeTeam.members.length} more member to meet ${details.teamSizeMin}–${details.teamSizeMax} team rule`}
                          </span>
                          <span className="text-white/30" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#CBD5E1] tabular-nums">
                            {activeTeam.members.length} / {details.teamSizeMax} Members
                          </span>
                        </div>

                        <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
                          {activeTeam.teamName}
                        </h3>

                        <p className="mt-1 text-xs text-[#94A3B8]">
                          Team Leader:{' '}
                          <span className="font-semibold text-[#FACC15]">
                            {activeTeam.leaderName}
                          </span>
                        </p>
                      </div>

                      {/* Prominent Shareable Team ID Box */}
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="rounded-xl border border-[#38BDF8]/40 bg-[#0B0A2A]/90 px-5 py-3">
                          <p className="text-[11px] font-medium text-[#94A3B8]">
                            Team ID · Share with friends
                          </p>
                          <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.2em] text-white tabular-nums">
                            {activeTeam.teamId}
                          </p>
                        </div>

                        <div className="flex flex-row gap-2 sm:flex-col">
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                activeTeam.teamId,
                                'team',
                                `Team ID ${activeTeam.teamId} copied! Share it with your teammates.`
                              )
                            }
                            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                          >
                            {copiedTarget === 'team' ? (
                              <>
                                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>Copied ID</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>Copy Team ID</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                `Join my team "${activeTeam.teamName}" for ${event.title} on SKILL-SYNC! Register and enter Team ID: ${activeTeam.teamId}`,
                                'invite',
                                'Invite message copied! Paste it in WhatsApp or Discord.'
                              )
                            }
                            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                          >
                            {copiedTarget === 'invite' ? (
                              <>
                                <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                                <span>Invite Copied</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="h-4 w-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                                <span>Copy Invite</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 4-Slot Squad Grid */}
                    <div className="mt-6">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-white">
                          Squad Roster (2–4 Members)
                        </h4>
                        <span className="text-xs text-[#94A3B8] tabular-nums">
                          {details.teamSizeMax - activeTeam.members.length} open{' '}
                          {details.teamSizeMax - activeTeam.members.length === 1 ? 'slot' : 'slots'}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {[0, 1, 2, 3].map((slotIndex) => {
                          const member = activeTeam.members[slotIndex];
                          if (member) {
                            const isCurrentUser =
                              member.participantId === registration.participantId;
                            return (
                              <div
                                key={member.participantId}
                                className="flex flex-col justify-between rounded-xl border border-white/14 bg-[#0B0A2A]/70 p-4"
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span
                                      className={`inline-flex items-center gap-1 font-semibold ${
                                        member.isLeader ? 'text-[#FACC15]' : 'text-[#38BDF8]'
                                      }`}
                                    >
                                      {member.isLeader && (
                                        <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                      )}
                                      <span>{member.isLeader ? 'Team Leader' : `Member ${slotIndex + 1}`}</span>
                                    </span>
                                    {isCurrentUser && (
                                      <span className="text-[11px] font-semibold text-emerald-400">
                                        You
                                      </span>
                                    )}
                                  </div>

                                  <p className="mt-2.5 text-sm font-bold text-white">
                                    {member.fullName}
                                  </p>
                                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                                    {member.department} · {member.yearOfStudy}
                                  </p>
                                  <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                                    {member.collegeName}
                                  </p>
                                </div>

                                <p className="mt-3 border-t border-white/10 pt-2.5 font-mono text-[11px] text-[#CBD5E1] tabular-nums">
                                  ID: {member.participantId}
                                </p>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={`open-slot-${slotIndex}`}
                              className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center"
                            >
                              <UserPlus
                                className="h-5 w-5 text-[#64748B]"
                                aria-hidden="true"
                              />
                              <p className="mt-2 text-xs font-semibold text-[#CBD5E1]">
                                Slot {slotIndex + 1} · Open
                              </p>
                              <p className="mt-1 text-[11px] text-[#94A3B8]">
                                Invite from right panel or share{' '}
                                <span className="font-mono font-semibold text-white">
                                  {activeTeam.teamId}
                                </span>
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Lobby Footer Controls */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                      <button
                        type="button"
                        onClick={() => onNavigate('/dashboard')}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                      >
                        <span>Return to Dashboard</span>
                      </button>

                      {!confirmingLeave ? (
                        <button
                          type="button"
                          onClick={() => setConfirmingLeave(true)}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 transition-colors whitespace-nowrap"
                        >
                          <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Leave Team</span>
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-red-200">Leave {activeTeam.teamName}?</span>
                          <button
                            type="button"
                            onClick={handleLeaveTeam}
                            className="inline-flex min-h-[38px] items-center rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500 transition-colors whitespace-nowrap"
                          >
                            Confirm Leave
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingLeave(false)}
                            className="inline-flex min-h-[38px] items-center rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Side: Explore Relevant People with Same Skills */}
                  <div className="lg:col-span-5">
                    <SkillMatchedPeoplePanel
                      eventId={event.id}
                      eventTitle={event.title}
                      eventType="HACKATHON"
                      teamId={activeTeam.teamId}
                      teamName={activeTeam.teamName}
                      memberEmails={activeTeam.members.map((m) => m.email)}
                      memberParticipantIds={activeTeam.members.map((m) => m.participantId)}
                      memberCount={activeTeam.members.length}
                      maxMembers={details.teamSizeMax}
                      userDepartment={registration.department}
                      canAddMembers={activeTeam.leaderParticipantId === registration.participantId}
                      onAddMember={handleAddMatchedMember}
                      onToast={onToast}
                    />
                  </div>
                </div>
              ) : registration.teamMode === 'SOLO_LATER' ? (
                /* ----------------------------------------------------------
                   INDIVIDUAL / FORM TEAM LATER CONFIRMATION STATE
                   ---------------------------------------------------------- */
                <div className="ss-glass-card ss-panel-enter flex flex-col justify-between gap-6 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8">
                  <div className="max-w-xl">
                    <p className="text-xs font-semibold text-[#38BDF8]">
                      Individual Registration Active
                    </p>
                    <h3 className="mt-1.5 text-xl font-bold text-white">
                      You&apos;re registered solo — form or join a team anytime
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]/85">
                      Your seat and Participant ID (<span className="font-mono font-semibold text-white">{registration.participantId}</span>) are saved. Whenever you and your friends are ready (2–4 members), come back here before{' '}
                      <span className="font-semibold text-white tabular-nums">
                        {details.registrationDeadline}
                      </span>{' '}
                      to create a Team ID or join an existing squad.
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleReopenTeamOptions}
                      className="ss-btn-gradient inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                    >
                      <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Create or Join a Team Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('/dashboard')}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                    >
                      Back to Dashboard
                    </button>
                  </div>
                </div>
              ) : (
                /* ----------------------------------------------------------
                   OPTION A (CREATE A TEAM) & OPTION B (JOIN A TEAM)
                   ---------------------------------------------------------- */
                <div className="space-y-5">
                  <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
                    {/* Option A: Create a Team */}
                    <form
                      onSubmit={handleCreateTeam}
                      noValidate
                      className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#38BDF8]">Option A</p>
                        <h3 className="mt-1 text-xl font-bold text-white">Create a Team</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8] sm:text-[13px]">
                          Pick a team name to generate a unique 6-character Team ID (like{' '}
                          <span className="font-mono text-[#E2E8F0]">HB7X92</span>). You are
                          automatically set as Team Leader and can invite up to 3 teammates.
                        </p>

                        <div className="mt-5">
                          <label
                            htmlFor="hk-team-name"
                            className="block text-xs font-semibold text-[#E2E8F0]"
                          >
                            Team Name <span className="text-[#38BDF8]">*</span>
                          </label>
                          <input
                            id="hk-team-name"
                            type="text"
                            value={teamNameInput}
                            onChange={(e) => {
                              setTeamNameInput(e.target.value);
                              if (createTeamError) setCreateTeamError(null);
                            }}
                            placeholder="e.g., Quantum Builders"
                            maxLength={42}
                            className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                              createTeamError ? 'ss-input-error' : ''
                            }`}
                          />
                          {createTeamError && (
                            <p className="mt-1.5 text-xs text-red-400">{createTeamError}</p>
                          )}
                        </div>

                        <div className="mt-5">
                          <p className="text-xs font-semibold text-[#E2E8F0]">
                            Your Team Skills{' '}
                            <span className="font-normal text-[#94A3B8]">
                              (used to match relevant people on the right after creation)
                            </span>
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {AVAILABLE_SKILLS_BY_CATEGORY.HACKATHON.slice(0, 10).map((skill) => {
                              const active = selectedTeamSkills.includes(skill);
                              return (
                                <button
                                  key={skill}
                                  type="button"
                                  onClick={() => handleToggleCreateSkill(skill)}
                                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                                    active
                                      ? 'border-[#38BDF8]/70 bg-[#0EA5E9]/20 text-white'
                                      : 'border-white/10 bg-white/[0.03] text-[#94A3B8] hover:border-white/25 hover:text-[#E2E8F0]'
                                  }`}
                                >
                                  {active && (
                                    <Check className="h-3 w-3 text-[#38BDF8] shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{skill}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="mt-6 border-t border-white/10 pt-5">
                        <button
                          type="submit"
                          className="ss-btn-gradient inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                        >
                          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Create Team</span>
                        </button>
                      </div>
                    </form>

                    {/* Option B: Join a Team */}
                    <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7">
                      <div>
                        <p className="text-xs font-semibold text-emerald-400">Option B</p>
                        <h3 className="mt-1 text-xl font-bold text-white">Join a Team</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8] sm:text-[13px]">
                          Have a Team ID from a friend? Enter it below to verify the Team Name and
                          Team Leader, then confirm joining in one click.
                        </p>

                        <form onSubmit={handleLookupTeam} noValidate className="mt-5">
                          <label
                            htmlFor="hk-join-team-id"
                            className="block text-xs font-semibold text-[#E2E8F0]"
                          >
                            Team ID <span className="text-emerald-400">*</span>
                          </label>
                          <div className="mt-1.5 flex gap-2.5">
                            <input
                              id="hk-join-team-id"
                              type="text"
                              value={joinCodeInput}
                              onChange={(e) => {
                                setJoinCodeInput(e.target.value.toUpperCase());
                                if (joinLookupError) setJoinLookupError(null);
                                if (previewTeam) setPreviewTeam(null);
                              }}
                              placeholder="e.g., HB7X92"
                              maxLength={10}
                              className={`ss-input-field min-h-[46px] flex-1 rounded-xl px-4 py-2.5 font-mono text-sm font-semibold tracking-widest text-white uppercase placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:normal-case placeholder:text-[#64748B] ${
                                joinLookupError ? 'ss-input-error' : ''
                              }`}
                            />
                            <button
                              type="submit"
                              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0284C7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                            >
                              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Join Team</span>
                            </button>
                          </div>

                          {joinLookupError && (
                            <p className="mt-1.5 text-xs text-red-400">{joinLookupError}</p>
                          )}
                        </form>

                        {/* Quick-fill sample Team IDs for immediate testing */}
                        {sampleOpenTeams.length > 0 && !previewTeam && (
                          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                            <span>Open squads for this event:</span>
                            {sampleOpenTeams.slice(0, 2).map((t, idx) => (
                              <span key={t.teamId} className="inline-flex items-center gap-2">
                                {idx > 0 && (
                                  <span className="text-white/25" aria-hidden="true">
                                    ·
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setJoinCodeInput(t.teamId);
                                    setJoinLookupError(null);
                                    setPreviewTeam(t);
                                  }}
                                  className="font-mono font-semibold text-[#38BDF8] underline decoration-[#38BDF8]/40 underline-offset-2 hover:text-[#7DD3FC]"
                                >
                                  {t.teamId}
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Preview Found Team & One-Click Confirm */}
                        {previewTeam && (
                          <div className="ss-panel-enter mt-5 rounded-xl border border-emerald-400/35 bg-[#0B0A2A]/85 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-semibold text-emerald-400">
                                  Team Found · ID {previewTeam.teamId}
                                </p>
                                <p className="mt-1 text-base font-bold text-white">
                                  {previewTeam.teamName}
                                </p>
                                <p className="mt-0.5 text-xs text-[#CBD5E1]">
                                  Team Leader:{' '}
                                  <span className="font-semibold text-[#FACC15]">
                                    {previewTeam.leaderName}
                                  </span>
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-[#CBD5E1] tabular-nums whitespace-nowrap">
                                {previewTeam.members.length} / {details.teamSizeMax} Members
                              </span>
                            </div>

                            <p className="mt-2.5 text-xs text-[#94A3B8]">
                              Current members:{' '}
                              {previewTeam.members.map((m) => m.fullName).join(', ')}
                            </p>

                            <div className="mt-4 flex flex-wrap items-center gap-2.5">
                              {previewTeam.members.length >= details.teamSizeMax ? (
                                <p className="text-xs font-semibold text-red-400">
                                  This team is full (4 / 4 members).
                                </p>
                              ) : (
                                <button
                                  type="button"
                                  onClick={handleConfirmJoinTeam}
                                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition-colors whitespace-nowrap"
                                >
                                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span>Confirm & Join {previewTeam.teamName}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setPreviewTeam(null)}
                                className="inline-flex min-h-[42px] items-center rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {!previewTeam && (
                        <div className="mt-6 border-t border-white/10 pt-5 text-xs text-[#94A3B8]">
                          Teams allow <span className="font-semibold text-white">2–4 members</span>.
                          The team creator is automatically assigned as Team Leader.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Option to Register Individually & Form Team Later */}
                  <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-4 sm:flex-row sm:items-center">
                    <p className="text-xs leading-relaxed text-[#CBD5E1]/90 sm:text-[13px]">
                      Don&apos;t have a team yet? You&apos;re already registered individually with ID{' '}
                      <span className="font-mono font-semibold text-white">
                        {registration.participantId}
                      </span>{' '}
                      and can create or join a team later.
                    </p>
                    <button
                      type="button"
                      onClick={handleSkipTeamForNow}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                    >
                      Register Individually & Form Team Later
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
