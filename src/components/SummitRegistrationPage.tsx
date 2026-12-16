import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Download,
  Lock,
  MapPin,
  Mic,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  getEventAttemptCount,
  hasReachedRegistrationLimit,
  MAX_REGISTRATION_ATTEMPTS,
} from '../dev/eventAttemptStore';
import { STUDY_YEAR_OPTIONS } from '../dev/hackathonStore';
import { buildDevDashboardDTO, DEV_MODE } from '../dev/seedData';
import {
  deregisterFromSummit,
  getSummitDetails,
  getSummitSessions,
  getUserSummitRegistration,
  registerForSummit,
  SUMMIT_CATEGORY_OPTIONS,
  toggleSummitSessionBooking,
} from '../dev/summitStore';
import type {
  AuthUser,
  PublicEventItem,
  StudyYear,
  SummitParticipantCategory,
  SummitRegistration,
  SummitSession,
} from '../types/auth';
import { Navbar } from './Navbar';

interface SummitRegistrationPageProps {
  event: PublicEventItem;
  user: AuthUser;
  autoFocusRegister?: boolean;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

interface SummitFormErrors {
  fullName?: string;
  email?: string;
  mobileNumber?: string;
  organizationName?: string;
  departmentOrDesignation?: string;
  participantCategory?: string;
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
      return { label: 'Ongoing · Live Summit', className: 'text-emerald-400' };
    case 'PAST':
      return { label: 'Completed · Registration Closed', className: 'text-[#94A3B8]' };
  }
}

/**
 * Generates a deterministic 9x9 QR-style geometric matrix from a registration ID
 * for the Digital Entry Pass (purely local, zero external requests).
 */
function buildPassMatrix(seedText: string): boolean[][] {
  const size = 9;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // Corner finder markers
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (isCorner) {
        const localR = r < 3 ? r : r - (size - 3);
        const localC = c < 3 ? c : c - (size - 3);
        grid[r][c] = !(localR === 1 && localC === 1);
      } else {
        hash = Math.imul(hash ^ (r * 31 + c * 17), 2654435761);
        grid[r][c] = ((hash >>> 12) & 1) === 1;
      }
    }
  }
  return grid;
}

/**
 * Renders and downloads a high-resolution PNG Digital Entry Pass via HTML5 Canvas.
 */
function downloadSummitEntryPassPng(
  event: PublicEventItem,
  registration: SummitRegistration,
  reservedSessionsCount: number,
  logoCode: string
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1040;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep navy background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bgGrad.addColorStop(0, '#0B0A2A');
  bgGrad.addColorStop(0.55, '#14123A');
  bgGrad.addColorStop(1, '#0F1B3D');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer subtle border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Top accent strip
  const topGrad = ctx.createLinearGradient(20, 20, canvas.width - 20, 20);
  topGrad.addColorStop(0, '#4F46E5');
  topGrad.addColorStop(0.5, '#0EA5E9');
  topGrad.addColorStop(1, '#06B6D4');
  ctx.fillStyle = topGrad;
  ctx.fillRect(20, 20, canvas.width - 40, 8);

  // Left logo box
  ctx.fillStyle = '#0EA5E9';
  ctx.fillRect(56, 62, 68, 68);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px Poppins, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(logoCode, 90, 97);

  // Brand & Event Title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 15px Poppins, sans-serif';
  ctx.fillText('SKILL-SYNC · OFFICIAL DIGITAL ENTRY PASS', 146, 84);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px Poppins, sans-serif';
  ctx.fillText(event.title.slice(0, 44), 146, 122);

  // Horizontal divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(56, 158);
  ctx.lineTo(730, 158);
  ctx.stroke();

  // Attendee Info
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 14px Poppins, sans-serif';
  ctx.fillText('ATTENDEE NAME', 56, 196);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px Poppins, sans-serif';
  ctx.fillText(registration.fullName, 56, 232);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 16px Poppins, sans-serif';
  const roleLine = [
    registration.participantCategory,
    registration.departmentOrDesignation,
    registration.yearOfStudy,
  ]
    .filter(Boolean)
    .join(' · ');
  ctx.fillText(roleLine.slice(0, 58), 56, 264);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 15px Poppins, sans-serif';
  ctx.fillText(registration.organizationName.slice(0, 58), 56, 290);

  // Event Details Grid
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 13px Poppins, sans-serif';
  ctx.fillText('EVENT DATE', 56, 356);
  ctx.fillText('VENUE', 330, 356);
  ctx.fillText('RESERVED SESSIONS', 56, 434);
  ctx.fillText('EMAIL', 330, 434);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 17px Poppins, sans-serif';
  ctx.fillText(formatDateRange(event.startDate, event.endDate), 56, 384);
  ctx.fillText(event.location.slice(0, 34), 330, 384);
  ctx.fillText(
    reservedSessionsCount === 0
      ? 'General Summit Access'
      : `${reservedSessionsCount} ${reservedSessionsCount === 1 ? 'Session' : 'Sessions'} Reserved`,
    56,
    462
  );
  ctx.fillText(registration.email.slice(0, 34), 330, 462);

  // Dashed ticket tear line on right
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(760, 48);
  ctx.lineTo(760, canvas.height - 48);
  ctx.stroke();
  ctx.restore();

  // Right stub: QR matrix + Registration ID
  const matrix = buildPassMatrix(registration.registrationId);
  const qrSize = 171;
  const cell = qrSize / 9;
  const qrX = 814;
  const qrY = 128;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
  ctx.fillStyle = '#0B0A2A';
  matrix.forEach((row, r) => {
    row.forEach((filled, c) => {
      if (filled) {
        ctx.fillRect(qrX + c * cell, qrY + r * cell, cell - 0.5, cell - 0.5);
      }
    });
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 13px Poppins, sans-serif';
  ctx.fillText('REGISTRATION ID', 899, 344);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(registration.registrationId, 899, 382);

  ctx.fillStyle = '#10B981';
  ctx.font = '600 14px Poppins, sans-serif';
  ctx.fillText('VERIFIED ENTRY PASS', 899, 424);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `SKILL-SYNC-Summit-Pass-${registration.registrationId}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function SummitRegistrationPage({
  event,
  user,
  autoFocusRegister = false,
  onNavigate,
  onLogout,
  onToast,
}: SummitRegistrationPageProps) {
  const details = useMemo(() => getSummitDetails(event), [event]);
  const notifications = useMemo(
    () => (DEV_MODE ? buildDevDashboardDTO(user).notifications : []),
    [user]
  );

  const [registration, setRegistration] = useState<SummitRegistration | null>(() =>
    getUserSummitRegistration(event.id, user.email)
  );
  const [sessions, setSessions] = useState<SummitSession[]>(() => getSummitSessions(event.id));

  // Attendee Registration Form State
  const [fullName, setFullName] = useState(registration?.fullName ?? user.fullName);
  const [email, setEmail] = useState(registration?.email ?? user.email);
  const [mobileNumber, setMobileNumber] = useState(registration?.mobileNumber ?? '');
  const [participantCategory, setParticipantCategory] = useState<SummitParticipantCategory>(
    registration?.participantCategory ?? 'Student'
  );
  const [organizationName, setOrganizationName] = useState(
    registration?.organizationName ?? user.organization ?? ''
  );
  const [departmentOrDesignation, setDepartmentOrDesignation] = useState(
    registration?.departmentOrDesignation ?? ''
  );
  const [yearOfStudy, setYearOfStudy] = useState<StudyYear>(
    registration?.yearOfStudy ?? '3rd Year'
  );
  const [formErrors, setFormErrors] = useState<SummitFormErrors>({});

  const [copiedId, setCopiedId] = useState(false);
  const [attemptsUsed, setAttemptsUsed] = useState<number>(() =>
    getEventAttemptCount(event.id, user.email, Boolean(getUserSummitRegistration(event.id, user.email)))
  );

  const registrationSectionRef = useRef<HTMLElement | null>(null);
  const sessionsSectionRef = useRef<HTMLElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const existing = getUserSummitRegistration(event.id, user.email);
    setRegistration(existing);
    setSessions(getSummitSessions(event.id));
    setAttemptsUsed(getEventAttemptCount(event.id, user.email, Boolean(existing)));
    setFullName(existing?.fullName ?? user.fullName);
    setEmail(existing?.email ?? user.email);
    setMobileNumber(existing?.mobileNumber ?? '');
    setParticipantCategory(existing?.participantCategory ?? 'Student');
    setOrganizationName(existing?.organizationName ?? user.organization ?? '');
    setDepartmentOrDesignation(existing?.departmentOrDesignation ?? '');
    setYearOfStudy(existing?.yearOfStudy ?? '3rd Year');
    setFormErrors({});
  }, [event.id, user.email, user.fullName, user.organization]);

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

  const handleCopyRegistrationId = async (regId: string) => {
    try {
      await navigator.clipboard.writeText(regId);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = regId;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(true);
    onToast('success', 'Copied', `Summit Registration ID ${regId} copied to clipboard.`);
    window.setTimeout(() => setCopiedId(false), 2200);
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

    const errors: SummitFormErrors = {};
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
    if (organizationName.trim().length < 2) {
      errors.organizationName = 'Please enter your college or organization name.';
    }
    if (departmentOrDesignation.trim().length < 2) {
      errors.departmentOrDesignation =
        participantCategory === 'Student'
          ? 'Please enter your department or branch.'
          : 'Please enter your department or designation.';
    }
    if (participantCategory === 'Student' && !STUDY_YEAR_OPTIONS.includes(yearOfStudy)) {
      errors.yearOfStudy = 'Please select your year of study.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    const created = registerForSummit({
      eventId: event.id,
      userEmail: user.email,
      fullName,
      email,
      mobileNumber,
      organizationName,
      departmentOrDesignation,
      participantCategory,
      yearOfStudy: participantCategory === 'Student' ? yearOfStudy : null,
    });

    const nextAttempts = getEventAttemptCount(event.id, user.email, true);
    setRegistration(created);
    setSessions(getSummitSessions(event.id));
    setAttemptsUsed(nextAttempts);
    onToast(
      'success',
      'Summit Registration Confirmed',
      `Registration ID ${created.registrationId} generated (Attempt ${nextAttempts}/${MAX_REGISTRATION_ATTEMPTS}).`
    );
  };

  const handleDeregister = () => {
    if (!registration || event.status === 'PAST') return;
    const { attemptsUsed: used } = deregisterFromSummit(event.id, user.email);
    setRegistration(null);
    setSessions(getSummitSessions(event.id));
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

  const handleToggleSession = (session: SummitSession) => {
    if (event.status === 'PAST') {
      onToast('info', 'Summit Completed', 'Session registration is closed for completed summits.');
      return;
    }

    if (!registration) {
      onToast(
        'info',
        'Complete Attendee Registration First',
        'Submit your attendee details above to reserve seats in summit sessions.'
      );
      scrollToRegistration(true);
      return;
    }

    const result = toggleSummitSessionBooking(event.id, user.email, session.id);
    if (!result.ok) {
      onToast('error', 'Session Full', result.message);
      return;
    }

    setRegistration(result.registration);
    setSessions(result.sessions);

    if (result.action === 'BOOKED') {
      onToast('success', 'Session Seat Reserved', `You reserved a seat for "${session.title}".`);
    } else {
      onToast('info', 'Seat Released', `Your seat for "${session.title}" has been released.`);
    }
  };

  const handleDownloadPass = () => {
    if (!registration) return;
    downloadSummitEntryPassPng(
      event,
      registration,
      registration.selectedSessionIds.length,
      details.logoCode
    );
    onToast(
      'success',
      'Digital Pass Saved',
      `Downloaded SKILL-SYNC-Summit-Pass-${registration.registrationId}.png`
    );
  };

  const passMatrix = useMemo(
    () => (registration ? buildPassMatrix(registration.registrationId) : null),
    [registration]
  );

  const reservedSessions = useMemo(() => {
    if (!registration) return [];
    return sessions.filter((s) => registration.selectedSessionIds.includes(s.id));
  }, [registration, sessions]);

  const statusMeta = getStatusMeta(event.status);
  const isPast = event.status === 'PAST';
  const limitReached = !registration && attemptsUsed >= MAX_REGISTRATION_ATTEMPTS;
  const remainingAttempts = Math.max(0, MAX_REGISTRATION_ATTEMPTS - attemptsUsed);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        user={user}
        currentPath="/summits"
        notifications={notifications}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Back & Breadcrumb Row */}
        <div className="ss-fade-up flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/summits')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-[#CBD5E1] hover:border-white/25 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Summits</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <span>Summits</span>
            <span aria-hidden="true">/</span>
            <span className="max-w-[260px] truncate text-[#E2E8F0]">{event.title}</span>
          </div>
        </div>

        {/* =================================================================
            1. ATTRACTIVE SUMMIT LANDING HERO
           ================================================================= */}
        <section
          aria-labelledby="summit-hero-title"
          className="ss-hero-command ss-fade-up p-6 sm:p-8 lg:p-10"
        >
          <div className="pointer-events-none absolute inset-0 ss-hero-dots opacity-50" />

          <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              {/* Custom Summit Logo Emblem */}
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
                  <polygon
                    points="32,7 56,21 56,43 32,57 8,43 8,21"
                    stroke="rgba(255,255,255,0.4)"
                    strokeWidth="2"
                  />
                  <text
                    x="32"
                    y="38"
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
                  <span className="text-[#CBD5E1] tabular-nums">
                    {details.speakers.length} Guest Speakers
                  </span>
                  <span className="text-white/30" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#CBD5E1] tabular-nums">
                    {sessions.length} Curated Sessions
                  </span>
                </div>

                <h1
                  id="summit-hero-title"
                  className="mt-2.5 text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] sm:text-4xl"
                >
                  {event.title}
                </h1>

                <p className="mt-2.5 text-sm font-semibold text-[#38BDF8]">
                  Theme: {details.theme}
                </p>

                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1] sm:text-[15px]">
                  {details.purpose}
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
                    ID: <span className="font-mono font-semibold">{registration.registrationId}</span>{' '}
                    · Attempt {attemptsUsed}/{MAX_REGISTRATION_ATTEMPTS}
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

          {/* 4-Column Key Facts Strip */}
          <dl className="relative z-10 mt-8 grid grid-cols-1 gap-5 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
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
              <dt className="text-xs font-medium text-[#94A3B8]">Registration Deadline</dt>
              <dd className="mt-1 text-sm font-semibold text-[#FACC15] tabular-nums">
                {details.registrationDeadline}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-[#94A3B8]">Attendee Access</dt>
              <dd className="mt-1 text-sm font-semibold text-[#38BDF8]">
                Individual Entry Pass · Open to All
              </dd>
            </div>
          </dl>
        </section>

        {/* =================================================================
            GUEST SPEAKERS & PROFILES
           ================================================================= */}
        <section aria-labelledby="speakers-heading" className="ss-fade-up space-y-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 id="speakers-heading" className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                Guest Speakers &amp; Profiles
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
                Learn directly from industry architects, maintainers, and engineering leaders.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                sessionsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="text-xs font-semibold text-[#38BDF8] hover:text-[#7DD3FC] self-start sm:self-auto"
            >
              Explore All Sessions ↓
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {details.speakers.map((speaker) => (
              <article
                key={speaker.id}
                className="ss-glass-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-sm font-bold text-white"
                    >
                      {speaker.initials}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-white">{speaker.name}</h3>
                      <p className="truncate text-xs font-medium text-[#38BDF8]">{speaker.role}</p>
                      <p className="truncate text-xs text-[#94A3B8]">{speaker.organization}</p>
                    </div>
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-[#CBD5E1]/90 sm:text-[13px]">
                    {speaker.bio}
                  </p>
                </div>

                <div className="mt-5 border-t border-white/10 pt-3.5">
                  <p className="text-[11px] font-medium text-[#94A3B8]">Featured Talk</p>
                  <p className="mt-1 text-xs font-semibold text-white">{speaker.featuredTopic}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* =================================================================
            EVENT SCHEDULE + BENEFITS / CERTIFICATES & NETWORKING
           ================================================================= */}
        <section
          aria-labelledby="schedule-heading"
          className="ss-fade-up grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
        >
          {/* Event Schedule (7 columns) */}
          <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7 lg:col-span-7">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 id="schedule-heading" className="text-lg font-bold tracking-tight text-white">
                  Event Schedule
                </h2>
                <CalendarDays className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Keynotes, interactive clinics, and networking blocks across the summit.
              </p>

              <div className="mt-5 divide-y divide-white/10">
                {details.schedule.map((slot) => (
                  <div key={slot.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#38BDF8] tabular-nums">
                        {slot.dayLabel} · {slot.timeRange}
                      </span>
                      <span className="text-[#94A3B8]">{slot.venueHall}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white">{slot.title}</p>
                    {slot.speaker && (
                      <p className="mt-0.5 text-xs text-[#CBD5E1]/80">Speaker: {slot.speaker}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4">
              <p className="text-xs font-medium text-[#94A3B8]">Topics Covered</p>
              <p className="mt-1.5 text-xs font-semibold text-[#CBD5E1]">
                {details.topics.join(' · ')}
              </p>
            </div>
          </div>

          {/* Benefits + Certificates & Networking (5 columns) */}
          <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold tracking-tight text-white">
                  Participation Benefits
                </h2>
                <Award className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
              </div>

              <ul className="mt-4 space-y-2.5">
                {details.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-xs text-[#E2E8F0] sm:text-[13px]">
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Certificates &amp; Networking Opportunities
                </h3>
                <Users className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              </div>

              <ul className="mt-3 space-y-2.5">
                {details.certificatesAndNetworking.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs text-[#CBD5E1] sm:text-[13px]">
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38BDF8]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* =================================================================
            2. SIMPLE ATTENDEE REGISTRATION & DIGITAL ENTRY PASS
           ================================================================= */}
        <section
          ref={registrationSectionRef}
          id="summit-registration-section"
          aria-labelledby="summit-registration-heading"
          className="ss-fade-up scroll-mt-24 space-y-6"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end">
            <div>
              <h2
                id="summit-registration-heading"
                className="text-2xl font-bold tracking-tight text-white"
              >
                {registration ? 'Registration Confirmation & Digital Entry Pass' : 'Attendee Registration'}
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                {registration
                  ? 'Save or download your official Digital Entry Pass, then reserve your seats in summit sessions below.'
                  : 'Complete your essential attendee details to receive your unique Summit Registration ID and Digital Entry Pass.'}
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold whitespace-nowrap">
              <span className={registration ? 'text-emerald-400' : 'text-[#38BDF8]'}>
                01. Attendee Details {registration ? '✓' : ''}
              </span>
              <span className="text-white/25" aria-hidden="true">
                /
              </span>
              <span
                className={
                  reservedSessions.length > 0
                    ? 'text-emerald-400'
                    : registration
                      ? 'text-[#38BDF8]'
                      : 'text-[#64748B]'
                }
              >
                02. Session Selection {reservedSessions.length > 0 ? `(${reservedSessions.length})` : ''}
              </span>
            </div>
          </div>

          {isPast && !registration ? (
            <div className="ss-glass-card rounded-2xl p-8 text-center">
              <p className="text-base font-semibold text-white">
                This summit has already concluded.
              </p>
              <p className="mt-1.5 text-sm text-[#94A3B8]">
                Attendee registration and session seat reservations are closed for past summits.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/summits')}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0284C7] transition-colors"
              >
                <span>Browse Open Summits</span>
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
                {event.title}. Re-registration is no longer permitted for this summit.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/summits')}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                <span>Explore Other Summits</span>
              </button>
            </div>
          ) : !registration ? (
            /* Attendee Registration Form */
            <form
              onSubmit={handleRegistrationSubmit}
              noValidate
              className="ss-glass-card rounded-2xl p-6 sm:p-8"
            >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {/* 1. Full Name */}
                <div>
                  <label
                    htmlFor="sm-full-name"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Full Name <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    ref={firstInputRef}
                    id="sm-full-name"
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
                    htmlFor="sm-email"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Email Address <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="sm-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formErrors.email) setFormErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="you@organization.com"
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
                    htmlFor="sm-mobile"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Mobile / WhatsApp Number <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    ref={mobileInputRef}
                    id="sm-mobile"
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

                {/* 4. Participant Category */}
                <div>
                  <label
                    htmlFor="sm-category"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Participant Category <span className="text-[#38BDF8]">*</span>
                  </label>
                  <select
                    id="sm-category"
                    required
                    value={participantCategory}
                    onChange={(e) =>
                      setParticipantCategory(e.target.value as SummitParticipantCategory)
                    }
                    className="ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white"
                  >
                    {SUMMIT_CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat} className="bg-[#0B0A2A] text-white">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 5. College / Organization Name */}
                <div>
                  <label
                    htmlFor="sm-org"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    College / Organization Name <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="sm-org"
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => {
                      setOrganizationName(e.target.value);
                      if (formErrors.organizationName)
                        setFormErrors((p) => ({ ...p, organizationName: undefined }));
                    }}
                    placeholder={
                      participantCategory === 'Student' || participantCategory === 'Faculty'
                        ? 'e.g., SKILL-SYNC Institute of Technology'
                        : 'e.g., CloudScale Systems Pvt. Ltd.'
                    }
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.organizationName ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.organizationName && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.organizationName}</p>
                  )}
                </div>

                {/* 6. Department / Designation */}
                <div>
                  <label
                    htmlFor="sm-dept"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Department / Designation <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="sm-dept"
                    type="text"
                    required
                    value={departmentOrDesignation}
                    onChange={(e) => {
                      setDepartmentOrDesignation(e.target.value);
                      if (formErrors.departmentOrDesignation)
                        setFormErrors((p) => ({ ...p, departmentOrDesignation: undefined }));
                    }}
                    placeholder={
                      participantCategory === 'Student'
                        ? 'e.g., Computer Science & Engineering'
                        : participantCategory === 'Faculty'
                          ? 'e.g., Assistant Professor, CSE'
                          : 'e.g., Senior Backend Engineer'
                    }
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.departmentOrDesignation ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.departmentOrDesignation && (
                    <p className="mt-1.5 text-xs text-red-400">
                      {formErrors.departmentOrDesignation}
                    </p>
                  )}
                </div>

                {/* 7. Year of Study (For Students) */}
                {participantCategory === 'Student' && (
                  <div className="md:col-span-2">
                    <label
                      htmlFor="sm-year"
                      className="block text-xs font-semibold text-[#E2E8F0]"
                    >
                      Year of Study <span className="text-[#38BDF8]">*</span>
                    </label>
                    <select
                      id="sm-year"
                      required
                      value={yearOfStudy}
                      onChange={(e) => {
                        setYearOfStudy(e.target.value as StudyYear);
                        if (formErrors.yearOfStudy)
                          setFormErrors((p) => ({ ...p, yearOfStudy: undefined }));
                      }}
                      className={`ss-input-field mt-1.5 min-h-[46px] w-full max-w-md rounded-xl px-4 py-2.5 text-sm text-white ${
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
                )}
              </div>

              <div className="mt-7 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  Submitting generates your unique{' '}
                  <strong className="text-white">Summit Registration ID</strong> and downloadable{' '}
                  <strong className="text-white">Digital Entry Pass</strong> instantly.
                </p>

                <button
                  type="submit"
                  className="ss-btn-gradient inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                >
                  <span>Complete Registration &amp; Get Entry Pass</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </form>
          ) : (
            /* Registration Confirmation + Downloadable Digital Entry Pass */
            <div className="ss-glass-card ss-panel-enter overflow-hidden rounded-2xl">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#4F46E5] via-[#0EA5E9] to-[#06B6D4]" />

              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Pass Details (8 cols) */}
                <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-8">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-400">
                        Registration Confirmed · Official Digital Entry Pass
                      </span>
                      <span className="text-xs font-semibold text-[#38BDF8]">
                        {registration.participantCategory}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white">
                      {registration.fullName}
                    </h3>
                    <p className="mt-1 text-xs text-[#CBD5E1] sm:text-sm">
                      {registration.organizationName} · {registration.departmentOrDesignation}
                      {registration.yearOfStudy ? ` · ${registration.yearOfStudy}` : ''}
                    </p>

                    <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-medium text-[#94A3B8]">Summit Event</dt>
                        <dd className="mt-1 text-sm font-semibold text-white">{event.title}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#94A3B8]">Date</dt>
                        <dd className="mt-1 text-sm font-semibold text-white tabular-nums">
                          {formatDateRange(event.startDate, event.endDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#94A3B8]">Venue</dt>
                        <dd className="mt-1 text-sm font-semibold text-white">{event.location}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#94A3B8]">Reserved Sessions</dt>
                        <dd className="mt-1 text-sm font-semibold text-[#38BDF8] tabular-nums">
                          {reservedSessions.length === 0
                            ? 'General Summit Access (select sessions below)'
                            : `${reservedSessions.length} ${reservedSessions.length === 1 ? 'Session' : 'Sessions'} Reserved`}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Pass Action Buttons */}
                  <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
                    <button
                      type="button"
                      onClick={handleDownloadPass}
                      className="ss-btn-gradient inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                    >
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Download Entry Pass (PNG)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyRegistrationId(registration.registrationId)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                    >
                      {copiedId ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                          <span>Copied ID</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                          <span>Copy Registration ID</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        sessionsSectionRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        })
                      }
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap"
                    >
                      Choose Sessions ↓
                    </button>
                  </div>
                </div>

                {/* Right Pass Stub with QR Code + Registration ID (4 cols) */}
                <div className="flex flex-col items-center justify-center border-t border-dashed border-white/18 bg-[#0B0A2A]/75 p-6 text-center lg:col-span-4 lg:border-t-0 lg:border-l">
                  {passMatrix && (
                    <div className="rounded-xl bg-white p-3 shadow-md">
                      <svg
                        viewBox="0 0 90 90"
                        className="h-32 w-32"
                        role="img"
                        aria-label={`Digital entry pass scan code for ${registration.registrationId}`}
                      >
                        {passMatrix.map((row, r) =>
                          row.map(
                            (filled, c) =>
                              filled && (
                                <rect
                                  key={`${r}-${c}`}
                                  x={c * 10}
                                  y={r * 10}
                                  width={10}
                                  height={10}
                                  fill="#0B0A2A"
                                />
                              )
                          )
                        )}
                      </svg>
                    </div>
                  )}

                  <p className="mt-4 text-[11px] font-medium text-[#94A3B8]">
                    Summit Registration ID
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-extrabold tracking-widest text-[#38BDF8] tabular-nums">
                    {registration.registrationId}
                  </p>
                  <p className="mt-1.5 text-[11px] font-semibold text-emerald-400">
                    Present pass at venue check-in
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* =================================================================
            3. SUMMIT SESSION SELECTION (Capacity-Aware & Overbooking Protected)
           ================================================================= */}
        <section
          ref={sessionsSectionRef}
          id="summit-sessions-section"
          aria-labelledby="summit-sessions-heading"
          className="ss-fade-up scroll-mt-24 space-y-6"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end">
            <div>
              <h2
                id="summit-sessions-heading"
                className="text-2xl font-bold tracking-tight text-white"
              >
                Summit Session Selection
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Select the talks, clinics, and workshops you want to attend. Live seat counts
                automatically prevent overbooking.
              </p>
            </div>

            {registration && (
              <p className="text-xs font-semibold text-[#38BDF8] tabular-nums whitespace-nowrap">
                {reservedSessions.length} of {sessions.length} sessions selected
              </p>
            )}
          </div>

          {/* Selected Sessions Quick Itinerary Bar */}
          {registration && reservedSessions.length > 0 && (
            <div className="ss-glass-card ss-panel-enter rounded-2xl p-5">
              <p className="text-xs font-semibold text-emerald-400">
                Your Reserved Summit Sessions ({reservedSessions.length})
              </p>
              <div className="mt-3 divide-y divide-white/10">
                {reservedSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="flex flex-col justify-between gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{sess.title}</p>
                      <p className="text-xs text-[#94A3B8] tabular-nums">
                        {sess.dateLabel} · {sess.timeLabel} · {sess.venueHall}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleSession(sess)}
                      className="self-start text-xs font-semibold text-red-300 hover:text-red-200 sm:self-auto whitespace-nowrap"
                    >
                      Release Seat
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sessions Grid */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {sessions.map((session) => {
              const availableSeats = Math.max(0, session.capacity - session.bookedSeats);
              const isFull = availableSeats === 0;
              const isFillingFast = !isFull && availableSeats <= 5;
              const isBooked = Boolean(registration?.selectedSessionIds.includes(session.id));
              const fillPercent = Math.min(
                100,
                Math.round((session.bookedSeats / Math.max(1, session.capacity)) * 100)
              );

              return (
                <article
                  key={session.id}
                  className="ss-feature-card flex flex-col justify-between rounded-2xl p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold text-[#38BDF8]">{session.topic}</span>
                      <span
                        className={`font-semibold tabular-nums whitespace-nowrap ${
                          isBooked
                            ? 'text-emerald-400'
                            : isFull
                              ? 'text-red-400'
                              : isFillingFast
                                ? 'text-[#FACC15]'
                                : 'text-[#CBD5E1]'
                        }`}
                      >
                        {isBooked
                          ? 'Seat Reserved'
                          : isFull
                            ? 'Full · 0 seats left'
                            : isFillingFast
                              ? `Filling Fast · ${availableSeats} left`
                              : `${availableSeats} seats available`}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-lg font-bold leading-snug text-white">
                      {session.title}
                    </h3>

                    <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#E2E8F0]">
                      <Mic className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
                      <span>
                        {session.speakerName}{' '}
                        <span className="text-[#94A3B8]">· {session.speakerRole}</span>
                      </span>
                    </p>

                    <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]/85 sm:text-[13px]">
                      {session.description}
                    </p>

                    {/* Date, Time & Venue/Hall */}
                    <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3.5 text-xs text-[#CBD5E1]">
                      <p className="flex items-center gap-2 tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
                        <span>
                          {session.dateLabel} · {session.timeLabel}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0 text-[#FACC15]"
                          aria-hidden="true"
                        />
                        <span>{session.venueHall}</span>
                      </p>
                    </div>
                  </div>

                  {/* Seat Capacity Bar + Reserve / Cancel Button */}
                  <div className="mt-5 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#94A3B8]">Seat Availability</span>
                      <span className="font-semibold text-white tabular-nums">
                        {availableSeats} / {session.capacity} seats open
                      </span>
                    </div>

                    <div
                      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                      role="progressbar"
                      aria-valuenow={session.bookedSeats}
                      aria-valuemin={0}
                      aria-valuemax={session.capacity}
                      aria-label={`${session.bookedSeats} of ${session.capacity} seats booked`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isFull
                            ? 'bg-red-500'
                            : isFillingFast
                              ? 'bg-[#FACC15]'
                              : 'bg-[#0EA5E9]'
                        }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isPast || (isFull && !isBooked)}
                      onClick={() => handleToggleSession(session)}
                      className={`mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap ${
                        isPast
                          ? 'cursor-not-allowed border border-white/10 bg-white/[0.04] text-[#94A3B8]'
                          : isBooked
                            ? 'border border-emerald-400/45 bg-emerald-600/30 text-emerald-200 hover:bg-emerald-600/45 hover:text-white'
                            : isFull
                              ? 'cursor-not-allowed border border-red-400/25 bg-red-500/10 text-red-300'
                              : 'bg-[#0EA5E9] text-white hover:bg-[#0284C7]'
                      }`}
                    >
                      {isPast ? (
                        <span>Session Concluded</span>
                      ) : isBooked ? (
                        <>
                          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Seat Reserved · Click to Cancel</span>
                        </>
                      ) : isFull ? (
                        <span>Session Full (0 Seats Left)</span>
                      ) : !registration ? (
                        <span>Register Above to Reserve Seat</span>
                      ) : (
                        <span>Reserve Seat ({availableSeats} left)</span>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
