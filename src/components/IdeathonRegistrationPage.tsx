import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  Crown,
  Edit3,
  FileText,
  Lightbulb,
  Lock,
  LogOut,
  Save,
  Search,
  Send,
  Share2,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  getEventAttemptCount,
  hasReachedRegistrationLimit,
  MAX_REGISTRATION_ATTEMPTS,
} from '../dev/eventAttemptStore';
import { STUDY_YEAR_OPTIONS } from '../dev/hackathonStore';
import {
  addMatchedMemberToIdeathonTeam,
  createIdeathonTeam,
  deregisterFromIdeathon,
  findIdeathonTeamByCode,
  getIdeathonDetails,
  getIdeathonTeamById,
  getSampleOpenIdeathonTeams,
  getUserIdeathonRegistration,
  joinIdeathonTeam,
  leaveIdeathonTeam,
  registerForIdeathon,
  saveIdeathonIdeaSubmission,
  updateIdeathonParticipantTeamState,
} from '../dev/ideathonStore';
import {
  AVAILABLE_SKILLS_BY_CATEGORY,
  inferDefaultSkillsForEvent,
  saveTeamSkills,
  type SkillMatchedCandidate,
} from '../dev/skillMatchStore';
import { buildDevDashboardDTO, DEV_MODE } from '../dev/seedData';
import type {
  AuthUser,
  IdeathonIdeaDocument,
  IdeathonRegistration,
  IdeathonTeam,
  PublicEventItem,
  StudyYear,
} from '../types/auth';
import { Navbar } from './Navbar';
import { SkillMatchedPeoplePanel } from './SkillMatchedPeoplePanel';

interface IdeathonRegistrationPageProps {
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

interface IdeaFormErrors {
  ideaTitle?: string;
  problemStatement?: string;
  proposedSolution?: string;
  innovation?: string;
  targetAudience?: string;
  expectedImpact?: string;
  document?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function getStatusMeta(status: PublicEventItem['status']) {
  switch (status) {
    case 'UPCOMING':
      return { label: 'Upcoming · Registration Open', className: 'text-[#38BDF8]' };
    case 'ONGOING':
      return { label: 'Ongoing · Active Sprint', className: 'text-emerald-400' };
    case 'PAST':
      return { label: 'Completed · Registration Closed', className: 'text-[#94A3B8]' };
  }
}

export function IdeathonRegistrationPage({
  event,
  user,
  autoFocusRegister = false,
  onNavigate,
  onLogout,
  onToast,
}: IdeathonRegistrationPageProps) {
  const details = useMemo(() => getIdeathonDetails(event), [event]);
  const notifications = useMemo(
    () => (DEV_MODE ? buildDevDashboardDTO(user).notifications : []),
    [user]
  );

  const [registration, setRegistration] = useState<IdeathonRegistration | null>(() =>
    getUserIdeathonRegistration(event.id, user.email)
  );
  const [activeTeam, setActiveTeam] = useState<IdeathonTeam | null>(() => {
    const existing = getUserIdeathonRegistration(event.id, user.email);
    return existing?.teamId ? getIdeathonTeamById(event.id, existing.teamId) : null;
  });

  // Step 1: Individual Registration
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

  // Step 2: Free Fire-style Team Formation
  const [teamNameInput, setTeamNameInput] = useState('');
  const [selectedTeamSkills, setSelectedTeamSkills] = useState<string[]>(() =>
    inferDefaultSkillsForEvent(event.id, 'IDEATHON', registration?.department)
  );
  const [createTeamError, setCreateTeamError] = useState<string | null>(null);

  const [joinCodeInput, setJoinCodeInput] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('join');
    return param ? param.trim().toUpperCase() : '';
  });
  const [joinLookupError, setJoinLookupError] = useState<string | null>(null);
  const [previewTeam, setPreviewTeam] = useState<IdeathonTeam | null>(() => {
    const param = new URLSearchParams(window.location.search).get('join');
    return param ? findIdeathonTeamByCode(event.id, param) : null;
  });

  // Step 3: Idea Submission Form state (synced with activeTeam.ideaSubmission)
  const [ideaTitle, setIdeaTitle] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [innovation, setInnovation] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [technologyRequired, setTechnologyRequired] = useState('');
  const [expectedImpact, setExpectedImpact] = useState('');
  const [ideaDocument, setIdeaDocument] = useState<IdeathonIdeaDocument | null>(null);
  const [ideaErrors, setIdeaErrors] = useState<IdeaFormErrors>({});
  const [editingSubmittedIdea, setEditingSubmittedIdea] = useState(false);

  const [copiedTarget, setCopiedTarget] = useState<'participant' | 'team' | 'invite' | null>(null);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [attemptsUsed, setAttemptsUsed] = useState<number>(() =>
    getEventAttemptCount(event.id, user.email, Boolean(getUserIdeathonRegistration(event.id, user.email)))
  );

  const registrationSectionRef = useRef<HTMLElement | null>(null);
  const ideaSectionRef = useRef<HTMLElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync registration & team when switching events
  useEffect(() => {
    const existing = getUserIdeathonRegistration(event.id, user.email);
    const loadedTeam = existing?.teamId ? getIdeathonTeamById(event.id, existing.teamId) : null;
    const joinParam =
      new URLSearchParams(window.location.search).get('join')?.trim().toUpperCase() ?? '';

    setRegistration(existing);
    setActiveTeam(loadedTeam);
    setAttemptsUsed(getEventAttemptCount(event.id, user.email, Boolean(existing)));
    setFullName(existing?.fullName ?? user.fullName);
    setEmail(existing?.email ?? user.email);
    setMobileNumber(existing?.mobileNumber ?? '');
    setCollegeName(existing?.collegeName ?? user.organization ?? '');
    setDepartment(existing?.department ?? '');
    setYearOfStudy(existing?.yearOfStudy ?? '3rd Year');
    setFormErrors({});
    setTeamNameInput('');
    setSelectedTeamSkills(inferDefaultSkillsForEvent(event.id, 'IDEATHON', existing?.department));
    setCreateTeamError(null);
    setJoinCodeInput(joinParam);
    setJoinLookupError(null);
    setPreviewTeam(joinParam ? findIdeathonTeamByCode(event.id, joinParam) : null);
    setConfirmingLeave(false);
  }, [event.id, user.email, user.fullName, user.organization]);

  // Sync Idea Submission form whenever activeTeam changes
  useEffect(() => {
    const sub = activeTeam?.ideaSubmission ?? null;
    setIdeaTitle(sub?.ideaTitle ?? '');
    setProblemStatement(sub?.problemStatement ?? '');
    setProposedSolution(sub?.proposedSolution ?? '');
    setInnovation(sub?.innovation ?? '');
    setTargetAudience(sub?.targetAudience ?? '');
    setTechnologyRequired(sub?.technologyRequired ?? '');
    setExpectedImpact(sub?.expectedImpact ?? '');
    setIdeaDocument(sub?.document ?? null);
    setIdeaErrors({});
    setEditingSubmittedIdea(false);
  }, [activeTeam?.teamId, activeTeam?.ideaSubmission?.updatedAt]);

  const sampleOpenTeams = useMemo(() => {
    const allOpen = getSampleOpenIdeathonTeams(event.id);
    if (!activeTeam) return allOpen;
    return allOpen.filter((t) => t.teamId !== activeTeam.teamId);
  }, [event.id, activeTeam]);

  const isTeamLeader = Boolean(
    registration && activeTeam && activeTeam.leaderParticipantId === registration.participantId
  );

  const ideaStatus = activeTeam?.ideaSubmission?.status ?? 'NOT_STARTED';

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
      errors.yearOfStudy = 'Please select your year of study.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    const created = registerForIdeathon({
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
      'Ideathon Registration Confirmed',
      `Participant ID ${created.participantId} generated (Attempt ${nextAttempts}/${MAX_REGISTRATION_ATTEMPTS}).`
    );
  };

  const handleDeregister = () => {
    if (!registration || event.status === 'PAST') return;
    const { attemptsUsed: used } = deregisterFromIdeathon(event.id, user.email);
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

    const result = createIdeathonTeam(registration, teamNameInput);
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
      `You are now Team Leader of "${result.team.teamName}" (ID: ${result.team.teamId}). Explore relevant teammates on the right.`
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
    const result = addMatchedMemberToIdeathonTeam(event.id, activeTeam.teamId, {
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
      setJoinLookupError('Enter a valid 6-character Team ID.');
      setPreviewTeam(null);
      return;
    }

    const found = findIdeathonTeamByCode(event.id, cleaned);
    if (!found) {
      setJoinLookupError(
        `No ideathon team found with ID "${cleaned}". Check the code with your friend.`
      );
      setPreviewTeam(null);
      return;
    }

    setJoinLookupError(null);
    setPreviewTeam(found);
  };

  const handleConfirmJoinTeam = () => {
    if (!registration || !previewTeam) return;

    const result = joinIdeathonTeam(registration, previewTeam.teamId);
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
      'Joined Ideathon Team',
      `You joined ${result.team.teamName} (${result.team.members.length}/4 members).`
    );
  };

  const handleSkipTeamForNow = () => {
    if (!registration) return;
    const updated = updateIdeathonParticipantTeamState(event.id, user.email, 'SOLO_LATER', null);
    if (updated) {
      setRegistration(updated);
      setActiveTeam(null);
      setPreviewTeam(null);
      onToast(
        'info',
        'Individual Registration Saved',
        'Your Participant ID is saved. Form or join a team anytime before the deadline.'
      );
    }
  };

  const handleReopenTeamOptions = () => {
    if (!registration) return;
    const updated = updateIdeathonParticipantTeamState(event.id, user.email, 'UNDECIDED', null);
    if (updated) {
      setRegistration(updated);
    }
  };

  const handleLeaveTeam = () => {
    if (!registration) return;
    const oldName = activeTeam?.teamName ?? 'your team';
    const updated = leaveIdeathonTeam(registration);
    setRegistration(updated);
    setActiveTeam(null);
    setConfirmingLeave(false);
    onToast(
      'info',
      'Left Team',
      `You left ${oldName}. You can create a new squad or join another team.`
    );
  };

  const handlePdfUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setIdeaErrors((prev) => ({
        ...prev,
        document: 'Only PDF files (.pdf) are supported for presentation uploads.',
      }));
      e.target.value = '';
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setIdeaErrors((prev) => ({
        ...prev,
        document: 'PDF file must be 10 MB or smaller.',
      }));
      e.target.value = '';
      return;
    }

    setIdeaErrors((prev) => ({ ...prev, document: undefined }));
    setIdeaDocument({
      fileName: file.name,
      fileSizeBytes: file.size,
      uploadedAt: new Date().toISOString(),
    });
    onToast('success', 'PDF Attached', `${file.name} (${formatFileSize(file.size)}) attached.`);
  };

  const handleSaveDraft = () => {
    if (!registration || !activeTeam || !isTeamLeader) return;

    const hasAnyContent = Boolean(
      ideaTitle.trim() ||
        problemStatement.trim() ||
        proposedSolution.trim() ||
        innovation.trim() ||
        targetAudience.trim() ||
        technologyRequired.trim() ||
        expectedImpact.trim() ||
        ideaDocument
    );

    if (!hasAnyContent) {
      setIdeaErrors({ ideaTitle: 'Enter at least an Idea Title or notes before saving a draft.' });
      return;
    }

    setIdeaErrors({});
    const result = saveIdeathonIdeaSubmission(
      event.id,
      activeTeam.teamId,
      registration.participantId,
      {
        ideaTitle,
        problemStatement,
        proposedSolution,
        innovation,
        targetAudience,
        technologyRequired,
        expectedImpact,
        document: ideaDocument,
        status: 'DRAFT',
      }
    );

    if (!result.ok) {
      onToast('error', 'Draft Save Failed', result.message);
      return;
    }

    setActiveTeam(result.team);
    setEditingSubmittedIdea(false);
    onToast(
      'info',
      'Idea Draft Saved',
      'Your draft has been saved. You can keep editing anytime before the submission deadline.'
    );
  };

  const handleSubmitFinalIdea = (e: FormEvent) => {
    e.preventDefault();
    if (!registration || !activeTeam || !isTeamLeader) return;

    const errors: IdeaFormErrors = {};
    if (ideaTitle.trim().length < 3) {
      errors.ideaTitle = 'Enter a clear Idea Title (at least 3 characters).';
    }
    if (problemStatement.trim().length < 15) {
      errors.problemStatement = 'Describe the Problem Statement in at least 15 characters.';
    }
    if (proposedSolution.trim().length < 15) {
      errors.proposedSolution = 'Explain your Proposed Solution in at least 15 characters.';
    }
    if (innovation.trim().length < 10) {
      errors.innovation = 'Share what makes your idea unique or innovative.';
    }
    if (targetAudience.trim().length < 5) {
      errors.targetAudience = 'Specify who will benefit from your solution.';
    }
    if (expectedImpact.trim().length < 10) {
      errors.expectedImpact = 'Describe the expected positive impact of your idea.';
    }

    if (Object.keys(errors).length > 0) {
      setIdeaErrors(errors);
      return;
    }

    setIdeaErrors({});
    const result = saveIdeathonIdeaSubmission(
      event.id,
      activeTeam.teamId,
      registration.participantId,
      {
        ideaTitle,
        problemStatement,
        proposedSolution,
        innovation,
        targetAudience,
        technologyRequired,
        expectedImpact,
        document: ideaDocument,
        status: 'SUBMITTED',
      }
    );

    if (!result.ok) {
      onToast('error', 'Submission Failed', result.message);
      return;
    }

    setActiveTeam(result.team);
    setEditingSubmittedIdea(false);
    onToast(
      'success',
      'Final Idea Submitted',
      `"${ideaTitle.trim()}" has been submitted for ${activeTeam.teamName}. You can still edit before the deadline.`
    );
  };

  const statusMeta = getStatusMeta(event.status);
  const isPast = event.status === 'PAST';
  const availableSlots = activeTeam ? Math.max(0, details.teamSizeMax - activeTeam.members.length) : 0;
  const limitReached = !registration && attemptsUsed >= MAX_REGISTRATION_ATTEMPTS;
  const remainingAttempts = Math.max(0, MAX_REGISTRATION_ATTEMPTS - attemptsUsed);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        user={user}
        currentPath="/ideathons"
        notifications={notifications}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Back & Breadcrumb Row */}
        <div className="ss-fade-up flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/ideathons')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-[#CBD5E1] hover:border-white/25 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Ideathons</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <span>Ideathons</span>
            <span aria-hidden="true">/</span>
            <span className="max-w-[260px] truncate text-[#E2E8F0]">{event.title}</span>
          </div>
        </div>

        {/* =================================================================
            1. ATTRACTIVE IDEATHON LANDING HERO
           ================================================================= */}
        <section
          aria-labelledby="ideathon-hero-title"
          className="ss-hero-command ss-fade-up p-6 sm:p-8 lg:p-10"
        >
          <div className="pointer-events-none absolute inset-0 ss-hero-dots opacity-50" />

          <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              {/* Custom Ideathon Logo Emblem */}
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
                  <circle
                    cx="32"
                    cy="32"
                    r="24"
                    stroke="rgba(255,255,255,0.35)"
                    strokeWidth="2"
                  />
                  <path
                    d="M32 10V15M32 49V54M10 32H15M49 32H54"
                    stroke="rgba(255,255,255,0.6)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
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
                  <span className="text-[#CBD5E1] tabular-nums">{details.duration}</span>
                  <span className="text-white/30" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#CBD5E1] tabular-nums">
                    Team Size: {details.teamSizeMin}–{details.teamSizeMax} Members
                  </span>
                </div>

                <h1
                  id="ideathon-hero-title"
                  className="mt-2.5 text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] sm:text-4xl"
                >
                  {event.title}
                </h1>

                <p className="mt-2.5 text-sm font-semibold text-[#38BDF8]">
                  Theme: {details.theme}
                </p>

                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1] sm:text-[15px]">
                  {details.objective}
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
            PRIZES, REWARDS & EVENT GUIDELINES
           ================================================================= */}
        <section
          aria-labelledby="ideathon-prizes-heading"
          className="ss-fade-up grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2"
        >
          {/* Left: Prizes & Benefits */}
          <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="ideathon-prizes-heading"
                  className="text-lg font-bold tracking-tight text-white"
                >
                  Prizes, Rewards &amp; Benefits
                </h2>
                <Award className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
              </div>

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

            <div className="mt-6 border-t border-white/10 pt-5">
              <p className="text-xs font-semibold text-[#94A3B8]">Participant Benefits</p>
              <ul className="mt-3 space-y-2">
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
          </div>

          {/* Right: Event Guidelines */}
          <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold tracking-tight text-white">Event Guidelines</h2>
                <Lightbulb className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Review team eligibility and idea submission rules before registering.
              </p>

              <ol className="mt-5 space-y-3.5">
                {details.guidelines.map((rule, index) => (
                  <li key={rule} className="flex items-start gap-3 text-sm text-[#E2E8F0]">
                    <span className="mt-0.5 font-mono text-xs font-bold text-[#38BDF8] tabular-nums">
                      0{index + 1}.
                    </span>
                    <span className="leading-relaxed">{rule}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4 text-xs text-[#94A3B8]">
              Idea Submission Deadline:{' '}
              <span className="font-semibold text-white tabular-nums">
                {details.submissionDeadline}
              </span>
            </div>
          </div>
        </section>

        {/* =================================================================
            2. REGISTRATION · 3. TEAM FORMATION · 4. TEAM DASHBOARD · 5. IDEA FORM
           ================================================================= */}
        <section
          ref={registrationSectionRef}
          id="ideathon-registration-section"
          aria-labelledby="ideathon-flow-heading"
          className="ss-fade-up scroll-mt-24 space-y-6"
        >
          {/* Step Progress Header */}
          <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end">
            <div>
              <h2
                id="ideathon-flow-heading"
                className="text-2xl font-bold tracking-tight text-white"
              >
                {!registration
                  ? 'Ideathon Participant Registration'
                  : activeTeam
                    ? 'Team Dashboard & Idea Submission'
                    : 'Participant Pass & Team Formation'}
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                {!registration
                  ? 'Fill in your essential details to generate your unique Participant ID.'
                  : activeTeam
                    ? 'Track your squad roster, share your Team ID, and submit your team’s idea before the deadline.'
                    : 'Create a new squad to become Team Leader, join a friend’s team by ID, or register solo and join later.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold whitespace-nowrap">
              <span className={registration ? 'text-emerald-400' : 'text-[#38BDF8]'}>
                01. Register {registration ? '✓' : ''}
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
                02. Team {activeTeam ? '✓' : ''}
              </span>
              <span className="text-white/25" aria-hidden="true">
                /
              </span>
              <span
                className={
                  ideaStatus === 'SUBMITTED'
                    ? 'text-emerald-400'
                    : activeTeam
                      ? 'text-[#38BDF8]'
                      : 'text-[#64748B]'
                }
              >
                03. Idea {ideaStatus === 'SUBMITTED' ? '✓' : ''}
              </span>
            </div>
          </div>

          {isPast && !registration ? (
            <div className="ss-glass-card rounded-2xl p-8 text-center">
              <p className="text-base font-semibold text-white">
                This ideathon has already concluded.
              </p>
              <p className="mt-1.5 text-sm text-[#94A3B8]">
                Registration and idea submissions are closed for past events. Explore upcoming ideathons to participate.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/ideathons')}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0EA5E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0284C7] transition-colors"
              >
                <span>Browse Open Ideathons</span>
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
                onClick={() => onNavigate('/ideathons')}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                <span>Explore Other Ideathons</span>
              </button>
            </div>
          ) : !registration ? (
            /* ---------------------------------------------------------------
               STEP 2: SIMPLE PARTICIPANT REGISTRATION
               --------------------------------------------------------------- */
            <form
              onSubmit={handleRegistrationSubmit}
              noValidate
              className="ss-glass-card rounded-2xl p-6 sm:p-8"
            >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="id-full-name"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Full Name <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    ref={firstInputRef}
                    id="id-full-name"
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

                <div>
                  <label
                    htmlFor="id-email"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Email Address <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="id-email"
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

                <div>
                  <label
                    htmlFor="id-mobile"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Mobile / WhatsApp Number <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    ref={mobileInputRef}
                    id="id-mobile"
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

                <div>
                  <label
                    htmlFor="id-college"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    College Name <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="id-college"
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => {
                      setCollegeName(e.target.value);
                      if (formErrors.collegeName)
                        setFormErrors((p) => ({ ...p, collegeName: undefined }));
                    }}
                    placeholder="e.g., Indian Institute of Information Technology"
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.collegeName ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.collegeName && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.collegeName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="id-department"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Department / Branch <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    id="id-department"
                    type="text"
                    required
                    value={department}
                    onChange={(e) => {
                      setDepartment(e.target.value);
                      if (formErrors.department)
                        setFormErrors((p) => ({ ...p, department: undefined }));
                    }}
                    placeholder="e.g., Computer Science & Design"
                    className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                      formErrors.department ? 'ss-input-error' : ''
                    }`}
                  />
                  {formErrors.department && (
                    <p className="mt-1.5 text-xs text-red-400">{formErrors.department}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="id-year"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    Year of Study <span className="text-[#38BDF8]">*</span>
                  </label>
                  <select
                    id="id-year"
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
                  After submitting, you&apos;ll immediately receive your unique{' '}
                  <strong className="text-white">Participant ID</strong> and unlock team creation or
                  joining.
                </p>

                <button
                  type="submit"
                  className="ss-btn-gradient inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                >
                  <span>Submit &amp; Generate Participant ID</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Unique Participant ID Bar */}
              <div className="ss-glass-card ss-panel-enter flex flex-col justify-between gap-5 rounded-2xl p-6 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-emerald-400">
                    Individual Registration Confirmed
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-white">{registration.fullName}</h3>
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
                    <p className="text-[11px] font-medium text-[#94A3B8]">Unique Participant ID</p>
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
                  4. TEAM DASHBOARD + 5. IDEA SUBMISSION FORM (When In Team)
                 ============================================================ */}
              {activeTeam && registration.teamMode === 'IN_TEAM' ? (
                <>
                  {/* TEAM DASHBOARD (Left) + EXPLORE RELEVANT PEOPLE (Right) */}
                  <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    <div className="ss-glass-card ss-panel-enter rounded-2xl p-6 sm:p-8 lg:col-span-7">
                      <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-6 xl:flex-row xl:items-center">
                        <div>
                          <p className="text-xs font-semibold text-[#38BDF8]">Team Dashboard</p>
                          <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white">
                            {activeTeam.teamName}
                          </h3>
                          <p className="mt-1 text-xs text-[#CBD5E1]">
                            Team Leader:{' '}
                            <span className="font-semibold text-[#FACC15]">
                              {activeTeam.leaderName}
                            </span>
                            {isTeamLeader && (
                              <span className="ml-1.5 text-emerald-400">(You)</span>
                            )}
                          </p>
                        </div>

                        {/* Copy & Share Team ID */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="rounded-xl border border-[#38BDF8]/40 bg-[#0B0A2A]/90 px-5 py-3">
                            <p className="text-[11px] font-medium text-[#94A3B8]">
                              Unique Team ID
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
                                  `Team ID ${activeTeam.teamId} copied! Share with your teammates.`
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
                                  `Join my ideathon team "${activeTeam.teamName}" for ${event.title} on SKILL-SYNC! Register and enter Team ID: ${activeTeam.teamId}`,
                                  'invite',
                                  'Shareable invite message copied!'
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
                                  <span>Share Team ID</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Team Dashboard Status Row */}
                      <dl className="mt-6 grid grid-cols-1 gap-4 border-b border-white/10 pb-6 sm:grid-cols-2">
                        <div>
                          <dt className="text-xs font-medium text-[#94A3B8]">
                            Team Registration Status
                          </dt>
                          <dd
                            className={`mt-1 text-sm font-semibold ${
                              activeTeam.members.length >= details.teamSizeMin
                                ? 'text-emerald-400'
                                : 'text-[#FACC15]'
                            }`}
                          >
                            {activeTeam.members.length >= details.teamSizeMin
                              ? 'Confirmed (2–4 Members Met)'
                              : `Pending · Need ${details.teamSizeMin - activeTeam.members.length} more`}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-xs font-medium text-[#94A3B8]">
                            Idea Submission Status
                          </dt>
                          <dd
                            className={`mt-1 text-sm font-semibold ${
                              ideaStatus === 'SUBMITTED'
                                ? 'text-emerald-400'
                                : ideaStatus === 'DRAFT'
                                  ? 'text-[#FACC15]'
                                  : 'text-[#CBD5E1]'
                            }`}
                          >
                            {ideaStatus === 'SUBMITTED'
                              ? 'Final Idea Submitted'
                              : ideaStatus === 'DRAFT'
                                ? 'Draft Saved'
                                : 'Not Started'}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-xs font-medium text-[#94A3B8]">Squad Capacity</dt>
                          <dd className="mt-1 text-sm font-semibold text-white tabular-nums">
                            {activeTeam.members.length} / {details.teamSizeMax} Members
                          </dd>
                        </div>

                        <div>
                          <dt className="text-xs font-medium text-[#94A3B8]">Available Team Slots</dt>
                          <dd className="mt-1 text-sm font-semibold text-[#38BDF8] tabular-nums">
                            {availableSlots === 0
                              ? 'Team Full (0 slots left)'
                              : `${availableSlots} ${availableSlots === 1 ? 'Slot' : 'Slots'} Available`}
                          </dd>
                        </div>
                      </dl>

                      {/* All Team Members & Available Slots Grid */}
                      <div className="mt-6">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-semibold text-white">
                            Team Members &amp; Available Slots
                          </h4>
                          <button
                            type="button"
                            onClick={() =>
                              ideaSectionRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              })
                            }
                            className="text-xs font-semibold text-[#38BDF8] hover:text-[#7DD3FC]"
                          >
                            Jump to Idea Submission ↓
                          </button>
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
                                        <span>
                                          {member.isLeader ? 'Team Leader' : `Member ${slotIndex + 1}`}
                                        </span>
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
                                key={`id-open-slot-${slotIndex}`}
                                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center"
                              >
                                <UserPlus className="h-5 w-5 text-[#64748B]" aria-hidden="true" />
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

                      {/* Leave Team / Return Footer */}
                      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                        <button
                          type="button"
                          onClick={() => onNavigate('/dashboard')}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10 transition-colors whitespace-nowrap"
                        >
                          <span>Return to Dashboard</span>
                        </button>

                        {!confirmingLeave ? (
                          <button
                            type="button"
                            onClick={() => setConfirmingLeave(true)}
                            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/20 hover:text-white transition-colors whitespace-nowrap"
                          >
                            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Leave Team</span>
                          </button>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-red-200">
                              Leave {activeTeam.teamName}?
                            </span>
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
                        eventType="IDEATHON"
                        teamId={activeTeam.teamId}
                        teamName={activeTeam.teamName}
                        memberEmails={activeTeam.members.map((m) => m.email)}
                        memberParticipantIds={activeTeam.members.map((m) => m.participantId)}
                        memberCount={activeTeam.members.length}
                        maxMembers={details.teamSizeMax}
                        userDepartment={registration.department}
                        canAddMembers={isTeamLeader}
                        onAddMember={handleAddMatchedMember}
                        onToast={onToast}
                      />
                    </div>
                  </div>

                  {/* ==========================================================
                      5. IDEA SUBMISSION FORM (Team Leader Only + Draft/Edit)
                     ========================================================== */}
                  <section
                    ref={ideaSectionRef}
                    id="idea-submission-section"
                    aria-labelledby="idea-submission-heading"
                    className="ss-glass-card ss-panel-enter scroll-mt-24 rounded-2xl p-6 sm:p-8"
                  >
                    <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-semibold text-[#38BDF8]">
                          Idea Submission Form
                        </p>
                        <h3
                          id="idea-submission-heading"
                          className="mt-1 text-xl font-bold text-white"
                        >
                          Submit Your Team&apos;s Idea
                        </h3>
                        <p className="mt-1 text-xs text-[#94A3B8]">
                          Save drafts anytime and edit your entry before{' '}
                          <span className="font-semibold text-white tabular-nums">
                            {details.submissionDeadline}
                          </span>
                          .
                        </p>
                      </div>

                      <div className="text-xs sm:text-right">
                        <p
                          className={`font-semibold ${
                            ideaStatus === 'SUBMITTED'
                              ? 'text-emerald-400'
                              : ideaStatus === 'DRAFT'
                                ? 'text-[#FACC15]'
                                : 'text-[#94A3B8]'
                          }`}
                        >
                          {ideaStatus === 'SUBMITTED'
                            ? 'Final Idea Submitted'
                            : ideaStatus === 'DRAFT'
                              ? 'Draft Saved'
                              : 'No Draft Saved Yet'}
                        </p>
                        {activeTeam.ideaSubmission?.updatedAt && (
                          <p className="mt-0.5 text-[11px] text-[#94A3B8] tabular-nums">
                            Updated {formatTimestamp(activeTeam.ideaSubmission.updatedAt)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Non-Leader Read-Only View */}
                    {!isTeamLeader ? (
                      <div className="mt-6 space-y-5">
                        <div className="flex items-start gap-3 rounded-xl border border-[#FACC15]/30 bg-[#0B0A2A]/75 p-4">
                          <Lock
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="text-xs font-semibold text-[#FACC15]">
                              Leader-Only Submission Access
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                              Only Team Leader{' '}
                              <strong className="text-white">{activeTeam.leaderName}</strong> can
                              edit drafts or submit the final idea for{' '}
                              <strong className="text-white">{activeTeam.teamName}</strong>. You
                              can view your team&apos;s latest progress below.
                            </p>
                          </div>
                        </div>

                        {activeTeam.ideaSubmission ? (
                          <dl className="grid grid-cols-1 gap-5 rounded-xl border border-white/10 bg-[#0B0A2A]/55 p-5 md:grid-cols-2">
                            <div className="md:col-span-2">
                              <dt className="text-xs font-medium text-[#94A3B8]">Idea Title</dt>
                              <dd className="mt-1 text-base font-bold text-white">
                                {activeTeam.ideaSubmission.ideaTitle || 'Untitled Draft'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs font-medium text-[#94A3B8]">
                                Problem Statement
                              </dt>
                              <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                                {activeTeam.ideaSubmission.problemStatement || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs font-medium text-[#94A3B8]">
                                Proposed Solution
                              </dt>
                              <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                                {activeTeam.ideaSubmission.proposedSolution || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs font-medium text-[#94A3B8]">Innovation</dt>
                              <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                                {activeTeam.ideaSubmission.innovation || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs font-medium text-[#94A3B8]">
                                Target Audience
                              </dt>
                              <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                                {activeTeam.ideaSubmission.targetAudience || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs font-medium text-[#94A3B8]">
                                Technology / Resources Required
                              </dt>
                              <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                                {activeTeam.ideaSubmission.technologyRequired || 'Not specified'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs font-medium text-[#94A3B8]">
                                Expected Impact
                              </dt>
                              <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                                {activeTeam.ideaSubmission.expectedImpact || '—'}
                              </dd>
                            </div>
                            {activeTeam.ideaSubmission.document && (
                              <div className="md:col-span-2 border-t border-white/10 pt-4">
                                <dt className="text-xs font-medium text-[#94A3B8]">
                                  Supporting PDF Document
                                </dt>
                                <dd className="mt-1.5 inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span>{activeTeam.ideaSubmission.document.fileName}</span>
                                  <span className="text-[#94A3B8] tabular-nums">
                                    ({formatFileSize(activeTeam.ideaSubmission.document.fileSizeBytes)})
                                  </span>
                                </dd>
                              </div>
                            )}
                          </dl>
                        ) : (
                          <div className="rounded-xl border border-white/10 bg-[#0B0A2A]/50 p-6 text-center">
                            <p className="text-sm font-semibold text-white">
                              Your Team Leader hasn&apos;t started an idea draft yet.
                            </p>
                            <p className="mt-1 text-xs text-[#94A3B8]">
                              Once {activeTeam.leaderName} saves a draft or submits the final idea,
                              it will appear here automatically.
                            </p>
                          </div>
                        )}
                      </div>
                    ) : ideaStatus === 'SUBMITTED' && !editingSubmittedIdea && activeTeam.ideaSubmission ? (
                      /* Submitted Summary View for Team Leader (with Edit Before Deadline option) */
                      <div className="mt-6 space-y-5">
                        <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-5 sm:flex-row sm:items-center">
                          <div>
                            <p className="text-xs font-semibold text-emerald-300">
                              Submission Recorded · {activeTeam.teamName}
                            </p>
                            <h4 className="mt-1 text-lg font-bold text-white">
                              {activeTeam.ideaSubmission.ideaTitle}
                            </h4>
                            <p className="mt-1 text-xs text-[#CBD5E1]">
                              Submitted{' '}
                              {activeTeam.ideaSubmission.submittedAt
                                ? formatTimestamp(activeTeam.ideaSubmission.submittedAt)
                                : 'just now'}
                              {activeTeam.members.length < details.teamSizeMin && (
                                <span className="ml-2 text-[#FACC15]">
                                  · Reminder: Invite at least 1 more member (2–4 members required)
                                </span>
                              )}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setEditingSubmittedIdea(true)}
                            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/15 transition-colors whitespace-nowrap"
                          >
                            <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Edit Idea Before Deadline</span>
                          </button>
                        </div>

                        <dl className="grid grid-cols-1 gap-5 rounded-xl border border-white/10 bg-[#0B0A2A]/55 p-5 md:grid-cols-2">
                          <div>
                            <dt className="text-xs font-medium text-[#94A3B8]">Problem Statement</dt>
                            <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                              {activeTeam.ideaSubmission.problemStatement}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-[#94A3B8]">Proposed Solution</dt>
                            <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                              {activeTeam.ideaSubmission.proposedSolution}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-[#94A3B8]">Innovation</dt>
                            <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                              {activeTeam.ideaSubmission.innovation}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-[#94A3B8]">Target Audience</dt>
                            <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                              {activeTeam.ideaSubmission.targetAudience}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-[#94A3B8]">
                              Technology / Resources Required
                            </dt>
                            <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                              {activeTeam.ideaSubmission.technologyRequired || 'Not specified'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-[#94A3B8]">Expected Impact</dt>
                            <dd className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">
                              {activeTeam.ideaSubmission.expectedImpact}
                            </dd>
                          </div>
                          {activeTeam.ideaSubmission.document && (
                            <div className="md:col-span-2 border-t border-white/10 pt-4">
                              <dt className="text-xs font-medium text-[#94A3B8]">
                                Presentation / Supporting Document (PDF)
                              </dt>
                              <dd className="mt-1.5 inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>{activeTeam.ideaSubmission.document.fileName}</span>
                                <span className="text-[#94A3B8] tabular-nums">
                                  ({formatFileSize(activeTeam.ideaSubmission.document.fileSizeBytes)})
                                </span>
                              </dd>
                            </div>
                          )}
                        </dl>
                      </div>
                    ) : (
                      /* Interactive Idea Submission Form (Team Leader) */
                      <form onSubmit={handleSubmitFinalIdea} noValidate className="mt-6 space-y-5">
                        {activeTeam.members.length < details.teamSizeMin && (
                          <div className="rounded-xl border border-[#FACC15]/30 bg-[#0B0A2A]/75 px-4 py-3 text-xs text-[#FDE68A]">
                            Tip: Your squad currently has {activeTeam.members.length}/4 members. You
                            can draft and prepare your idea right now—remember to share Team ID{' '}
                            <span className="font-mono font-bold text-white">
                              {activeTeam.teamId}
                            </span>{' '}
                            so at least 2 members are on the roster before evaluation.
                          </div>
                        )}

                        {/* 1. Idea Title */}
                        <div>
                          <label
                            htmlFor="idea-title"
                            className="block text-xs font-semibold text-[#E2E8F0]"
                          >
                            Idea Title <span className="text-[#38BDF8]">*</span>
                          </label>
                          <input
                            id="idea-title"
                            type="text"
                            value={ideaTitle}
                            onChange={(e) => {
                              setIdeaTitle(e.target.value);
                              if (ideaErrors.ideaTitle)
                                setIdeaErrors((p) => ({ ...p, ideaTitle: undefined }));
                            }}
                            placeholder="Name of your proposed idea"
                            className={`ss-input-field mt-1.5 min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] ${
                              ideaErrors.ideaTitle ? 'ss-input-error' : ''
                            }`}
                          />
                          {ideaErrors.ideaTitle && (
                            <p className="mt-1.5 text-xs text-red-400">{ideaErrors.ideaTitle}</p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                          {/* 2. Problem Statement */}
                          <div>
                            <label
                              htmlFor="idea-problem"
                              className="block text-xs font-semibold text-[#E2E8F0]"
                            >
                              Problem Statement <span className="text-[#38BDF8]">*</span>
                            </label>
                            <textarea
                              id="idea-problem"
                              rows={4}
                              value={problemStatement}
                              onChange={(e) => {
                                setProblemStatement(e.target.value);
                                if (ideaErrors.problemStatement)
                                  setIdeaErrors((p) => ({ ...p, problemStatement: undefined }));
                              }}
                              placeholder="What problem are you trying to solve?"
                              className={`ss-input-field mt-1.5 w-full rounded-xl px-4 py-3 text-sm text-white placeholder:text-[#64748B] ${
                                ideaErrors.problemStatement ? 'ss-input-error' : ''
                              }`}
                            />
                            {ideaErrors.problemStatement && (
                              <p className="mt-1.5 text-xs text-red-400">
                                {ideaErrors.problemStatement}
                              </p>
                            )}
                          </div>

                          {/* 3. Proposed Solution */}
                          <div>
                            <label
                              htmlFor="idea-solution"
                              className="block text-xs font-semibold text-[#E2E8F0]"
                            >
                              Proposed Solution <span className="text-[#38BDF8]">*</span>
                            </label>
                            <textarea
                              id="idea-solution"
                              rows={4}
                              value={proposedSolution}
                              onChange={(e) => {
                                setProposedSolution(e.target.value);
                                if (ideaErrors.proposedSolution)
                                  setIdeaErrors((p) => ({ ...p, proposedSolution: undefined }));
                              }}
                              placeholder="How will your idea solve the problem?"
                              className={`ss-input-field mt-1.5 w-full rounded-xl px-4 py-3 text-sm text-white placeholder:text-[#64748B] ${
                                ideaErrors.proposedSolution ? 'ss-input-error' : ''
                              }`}
                            />
                            {ideaErrors.proposedSolution && (
                              <p className="mt-1.5 text-xs text-red-400">
                                {ideaErrors.proposedSolution}
                              </p>
                            )}
                          </div>

                          {/* 4. Innovation */}
                          <div>
                            <label
                              htmlFor="idea-innovation"
                              className="block text-xs font-semibold text-[#E2E8F0]"
                            >
                              Innovation <span className="text-[#38BDF8]">*</span>
                            </label>
                            <textarea
                              id="idea-innovation"
                              rows={3}
                              value={innovation}
                              onChange={(e) => {
                                setInnovation(e.target.value);
                                if (ideaErrors.innovation)
                                  setIdeaErrors((p) => ({ ...p, innovation: undefined }));
                              }}
                              placeholder="What makes your idea different or unique?"
                              className={`ss-input-field mt-1.5 w-full rounded-xl px-4 py-3 text-sm text-white placeholder:text-[#64748B] ${
                                ideaErrors.innovation ? 'ss-input-error' : ''
                              }`}
                            />
                            {ideaErrors.innovation && (
                              <p className="mt-1.5 text-xs text-red-400">{ideaErrors.innovation}</p>
                            )}
                          </div>

                          {/* 5. Target Audience */}
                          <div>
                            <label
                              htmlFor="idea-audience"
                              className="block text-xs font-semibold text-[#E2E8F0]"
                            >
                              Target Audience <span className="text-[#38BDF8]">*</span>
                            </label>
                            <textarea
                              id="idea-audience"
                              rows={3}
                              value={targetAudience}
                              onChange={(e) => {
                                setTargetAudience(e.target.value);
                                if (ideaErrors.targetAudience)
                                  setIdeaErrors((p) => ({ ...p, targetAudience: undefined }));
                              }}
                              placeholder="Who will benefit from this solution?"
                              className={`ss-input-field mt-1.5 w-full rounded-xl px-4 py-3 text-sm text-white placeholder:text-[#64748B] ${
                                ideaErrors.targetAudience ? 'ss-input-error' : ''
                              }`}
                            />
                            {ideaErrors.targetAudience && (
                              <p className="mt-1.5 text-xs text-red-400">
                                {ideaErrors.targetAudience}
                              </p>
                            )}
                          </div>

                          {/* 6. Technology / Resources Required (Optional) */}
                          <div>
                            <label
                              htmlFor="idea-tech"
                              className="block text-xs font-semibold text-[#E2E8F0]"
                            >
                              Technology / Resources Required{' '}
                              <span className="font-normal text-[#94A3B8]">(Optional)</span>
                            </label>
                            <textarea
                              id="idea-tech"
                              rows={3}
                              value={technologyRequired}
                              onChange={(e) => setTechnologyRequired(e.target.value)}
                              placeholder="e.g., React, Spring Boot, AI APIs, IoT sensors, campus lab support..."
                              className="ss-input-field mt-1.5 w-full rounded-xl px-4 py-3 text-sm text-white placeholder:text-[#64748B]"
                            />
                          </div>

                          {/* 7. Expected Impact */}
                          <div>
                            <label
                              htmlFor="idea-impact"
                              className="block text-xs font-semibold text-[#E2E8F0]"
                            >
                              Expected Impact <span className="text-[#38BDF8]">*</span>
                            </label>
                            <textarea
                              id="idea-impact"
                              rows={3}
                              value={expectedImpact}
                              onChange={(e) => {
                                setExpectedImpact(e.target.value);
                                if (ideaErrors.expectedImpact)
                                  setIdeaErrors((p) => ({ ...p, expectedImpact: undefined }));
                              }}
                              placeholder="What positive impact will your idea create?"
                              className={`ss-input-field mt-1.5 w-full rounded-xl px-4 py-3 text-sm text-white placeholder:text-[#64748B] ${
                                ideaErrors.expectedImpact ? 'ss-input-error' : ''
                              }`}
                            />
                            {ideaErrors.expectedImpact && (
                              <p className="mt-1.5 text-xs text-red-400">
                                {ideaErrors.expectedImpact}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* 8. Optional PDF Upload */}
                        <div>
                          <label
                            htmlFor="idea-pdf-upload"
                            className="block text-xs font-semibold text-[#E2E8F0]"
                          >
                            Presentation / Supporting Document{' '}
                            <span className="font-normal text-[#94A3B8]">
                              (Optional PDF upload · max 10 MB)
                            </span>
                          </label>

                          <input
                            ref={fileInputRef}
                            id="idea-pdf-upload"
                            type="file"
                            accept=".pdf,application/pdf"
                            onChange={handlePdfUpload}
                            className="sr-only"
                          />

                          {ideaDocument ? (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#38BDF8]/35 bg-[#0B0A2A]/75 px-4 py-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <FileText
                                  className="h-5 w-5 shrink-0 text-[#38BDF8]"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-white">
                                    {ideaDocument.fileName}
                                  </p>
                                  <p className="text-[11px] text-[#94A3B8] tabular-nums">
                                    {formatFileSize(ideaDocument.fileSizeBytes)} · Attached{' '}
                                    {formatTimestamp(ideaDocument.uploadedAt)}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="inline-flex min-h-[36px] items-center rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white hover:border-[#38BDF8] transition-colors whitespace-nowrap"
                                >
                                  Replace PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIdeaDocument(null);
                                    if (fileInputRef.current) fileInputRef.current.value = '';
                                  }}
                                  aria-label="Remove attached PDF"
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/20 hover:text-white transition-colors whitespace-nowrap"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="mt-2 flex min-h-[68px] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/20 bg-[#0B0A2A]/50 px-4 py-4 text-center hover:border-[#38BDF8]/60 hover:bg-[#0B0A2A]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors"
                            >
                              <Upload className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                              <span className="text-xs font-semibold text-white">
                                Click to upload pitch deck or supporting PDF
                              </span>
                              <span className="text-[11px] text-[#94A3B8]">
                                PDF format only · Optional
                              </span>
                            </button>
                          )}

                          {ideaErrors.document && (
                            <p className="mt-1.5 text-xs text-red-400">{ideaErrors.document}</p>
                          )}
                        </div>

                        {/* Save Draft + Submit Final Idea Controls */}
                        <div className="flex flex-col items-stretch justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={handleSaveDraft}
                              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                            >
                              <Save className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                              <span>Save as Draft</span>
                            </button>

                            {editingSubmittedIdea && (
                              <button
                                type="button"
                                onClick={() => setEditingSubmittedIdea(false)}
                                className="inline-flex min-h-[46px] items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap"
                              >
                                Cancel Edit
                              </button>
                            )}
                          </div>

                          <button
                            type="submit"
                            className="ss-btn-gradient inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
                          >
                            <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {ideaStatus === 'SUBMITTED'
                                ? 'Update Final Idea'
                                : 'Submit Final Idea'}
                            </span>
                          </button>
                        </div>
                      </form>
                    )}
                  </section>
                </>
              ) : registration.teamMode === 'SOLO_LATER' ? (
                /* ----------------------------------------------------------
                   INDIVIDUAL / JOIN TEAM LATER STATE
                   ---------------------------------------------------------- */
                <div className="ss-glass-card ss-panel-enter flex flex-col justify-between gap-6 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8">
                  <div className="max-w-xl">
                    <p className="text-xs font-semibold text-[#38BDF8]">
                      Individual Registration Active
                    </p>
                    <h3 className="mt-1.5 text-xl font-bold text-white">
                      You&apos;re registered individually — join or create a team later
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]/85">
                      Your Participant ID (
                      <span className="font-mono font-semibold text-white">
                        {registration.participantId}
                      </span>
                      ) is locked in. Form or join a 2–4 member team before{' '}
                      <span className="font-semibold text-white tabular-nums">
                        {details.registrationDeadline}
                      </span>{' '}
                      to unlock the Team Dashboard and Idea Submission form.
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
                   3. TEAM FORMATION – FREE FIRE STYLE (Create / Join / Later)
                   ---------------------------------------------------------- */
                <div className="space-y-5">
                  <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
                    {/* Create a Team */}
                    <form
                      onSubmit={handleCreateTeam}
                      noValidate
                      className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#38BDF8]">Option A</p>
                        <h3 className="mt-1 text-xl font-bold text-white">Create a Team</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8] sm:text-[13px]">
                          Enter a team name to auto-generate a unique 6-character Team ID. You
                          become the <strong className="text-white">Team Leader</strong>{' '}
                          automatically and unlock the Idea Submission Form.
                        </p>

                        <div className="mt-5">
                          <label
                            htmlFor="id-team-name"
                            className="block text-xs font-semibold text-[#E2E8F0]"
                          >
                            Team Name <span className="text-[#38BDF8]">*</span>
                          </label>
                          <input
                            id="id-team-name"
                            type="text"
                            value={teamNameInput}
                            onChange={(e) => {
                              setTeamNameInput(e.target.value);
                              if (createTeamError) setCreateTeamError(null);
                            }}
                            placeholder="e.g., VisionCraft Innovators"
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
                            {AVAILABLE_SKILLS_BY_CATEGORY.IDEATHON.slice(0, 10).map((skill) => {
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

                    {/* Join a Team */}
                    <div className="ss-glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-7">
                      <div>
                        <p className="text-xs font-semibold text-emerald-400">Option B</p>
                        <h3 className="mt-1 text-xl font-bold text-white">Join a Team</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8] sm:text-[13px]">
                          Enter the 6-character Team ID shared by a friend to validate the squad,
                          preview Team Name and Team Leader, and join in one click.
                        </p>

                        <form onSubmit={handleLookupTeam} noValidate className="mt-5">
                          <label
                            htmlFor="id-join-team-id"
                            className="block text-xs font-semibold text-[#E2E8F0]"
                          >
                            Team ID <span className="text-emerald-400">*</span>
                          </label>
                          <div className="mt-1.5 flex gap-2.5">
                            <input
                              id="id-join-team-id"
                              type="text"
                              value={joinCodeInput}
                              onChange={(e) => {
                                setJoinCodeInput(e.target.value.toUpperCase());
                                if (joinLookupError) setJoinLookupError(null);
                                if (previewTeam) setPreviewTeam(null);
                              }}
                              placeholder="e.g., ED6M4K"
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
                              <span>Validate ID</span>
                            </button>
                          </div>

                          {joinLookupError && (
                            <p className="mt-1.5 text-xs text-red-400">{joinLookupError}</p>
                          )}
                        </form>

                        {/* Quick-fill sample Team IDs */}
                        {sampleOpenTeams.length > 0 && !previewTeam && (
                          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                            <span>Open teams for this ideathon:</span>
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

                        {/* Validated Team Preview + One-Click Confirmation */}
                        {previewTeam && (
                          <div className="ss-panel-enter mt-5 rounded-xl border border-emerald-400/35 bg-[#0B0A2A]/85 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-semibold text-emerald-400">
                                  Team Validated · ID {previewTeam.teamId}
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
                                  <span>Confirm &amp; Join {previewTeam.teamName}</span>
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
                          Rules: 2–4 members per team · One team per participant · Only Team Leader
                          can submit the final idea.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Individual Registration & Join Later Option */}
                  <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-4 sm:flex-row sm:items-center">
                    <p className="text-xs leading-relaxed text-[#CBD5E1]/90 sm:text-[13px]">
                      Don&apos;t have a team yet? Your individual Participant ID (
                      <span className="font-mono font-semibold text-white">
                        {registration.participantId}
                      </span>
                      ) is active—you can form or join a team later.
                    </p>
                    <button
                      type="button"
                      onClick={handleSkipTeamForNow}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition-colors whitespace-nowrap"
                    >
                      Register Individually &amp; Join a Team Later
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
