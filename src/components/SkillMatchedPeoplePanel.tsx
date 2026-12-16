import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Search,
  Send,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AVAILABLE_SKILLS_BY_CATEGORY,
  getInvitedCandidateIds,
  getRankedCandidatesForTeam,
  getTeamSkills,
  saveTeamSkills,
  type SkillMatchedCandidate,
  toggleInviteCandidate,
} from '../dev/skillMatchStore';
import type { PublicEventType } from '../types/auth';

interface SkillMatchedPeoplePanelProps {
  eventId: number;
  eventTitle: string;
  eventType: PublicEventType;
  teamId: string;
  teamName: string;
  memberEmails: string[];
  memberParticipantIds: string[];
  memberCount: number;
  maxMembers: number;
  userDepartment?: string;
  canAddMembers: boolean;
  onAddMember: (candidate: SkillMatchedCandidate) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SkillMatchedPeoplePanel({
  eventId,
  eventTitle,
  eventType,
  teamId,
  teamName,
  memberEmails,
  memberParticipantIds,
  memberCount,
  maxMembers,
  userDepartment,
  canAddMembers,
  onAddMember,
  onToast,
}: SkillMatchedPeoplePanelProps) {
  const skillPool = useMemo(() => AVAILABLE_SKILLS_BY_CATEGORY[eventType], [eventType]);

  const [teamSkills, setTeamSkills] = useState<string[]>(() =>
    getTeamSkills(eventId, teamId, eventType, userDepartment)
  );
  const [invitedIds, setInvitedIds] = useState<string[]>(() =>
    getInvitedCandidateIds(eventId, teamId)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSkillFilter, setActiveSkillFilter] = useState<string | null>(null);
  const [editingSkills, setEditingSkills] = useState(false);

  useEffect(() => {
    setTeamSkills(getTeamSkills(eventId, teamId, eventType, userDepartment));
    setInvitedIds(getInvitedCandidateIds(eventId, teamId));
    setSearchQuery('');
    setActiveSkillFilter(null);
    setEditingSkills(false);
  }, [eventId, teamId, eventType, userDepartment]);

  const candidates = useMemo(
    () =>
      getRankedCandidatesForTeam({
        eventId,
        eventType,
        selectedSkills: teamSkills,
        excludeEmails: memberEmails,
        excludeParticipantIds: memberParticipantIds,
        searchQuery,
        activeSkillFilter,
      }),
    [
      eventId,
      eventType,
      teamSkills,
      memberEmails,
      memberParticipantIds,
      searchQuery,
      activeSkillFilter,
    ]
  );

  const openSlots = Math.max(0, maxMembers - memberCount);

  const handleToggleTeamSkill = (skill: string) => {
    const exists = teamSkills.includes(skill);
    if (exists && teamSkills.length <= 1) {
      onToast(
        'info',
        'At Least One Skill Required',
        'Keep at least one skill selected so we can match relevant teammates.'
      );
      return;
    }
    const next = exists ? teamSkills.filter((s) => s !== skill) : [...teamSkills, skill];
    const saved = saveTeamSkills(eventId, teamId, next);
    setTeamSkills(saved);
    if (activeSkillFilter && !saved.includes(activeSkillFilter)) {
      setActiveSkillFilter(null);
    }
  };

  const handleInviteClick = async (candidate: SkillMatchedCandidate) => {
    const { invitedIds: updatedIds, isNowInvited } = toggleInviteCandidate(
      eventId,
      teamId,
      candidate.participantId
    );
    setInvitedIds(updatedIds);

    if (isNowInvited) {
      const inviteText = `Hi ${candidate.fullName}, join our team "${teamName}" for ${eventTitle} on SKILL-SYNC! Use Team ID: ${teamId}`;
      try {
        await navigator.clipboard.writeText(inviteText);
      } catch {
        // Ignore clipboard unavailability in restricted environments
      }
      onToast(
        'success',
        'Invite Sent & Copied',
        `Invited ${candidate.fullName} with Team ID ${teamId}. Invite message copied to clipboard.`
      );
    } else {
      onToast('info', 'Invite Cancelled', `Removed pending invite for ${candidate.fullName}.`);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setActiveSkillFilter(null);
  };

  return (
    <aside
      aria-labelledby="relevant-people-heading"
      className="ss-glass-card ss-panel-enter flex flex-col rounded-2xl p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-semibold text-[#38BDF8]">Same-Skill Teammates</p>
          <h3
            id="relevant-people-heading"
            className="mt-1 text-lg font-bold tracking-tight text-white"
          >
            Explore Relevant People
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
            <span className="font-semibold text-[#E2E8F0] tabular-nums">{candidates.length}</span>{' '}
            {candidates.length === 1 ? 'participant' : 'participants'} looking for a team in{' '}
            {eventType === 'HACKATHON' ? 'hackathons' : 'ideathons'} with overlapping skills.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingSkills((prev) => !prev)}
          aria-expanded={editingSkills}
          className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
            editingSkills
              ? 'border-[#38BDF8] bg-[#0EA5E9]/20 text-white'
              : 'border-white/15 bg-white/[0.05] text-[#CBD5E1] hover:border-white/30 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{editingSkills ? 'Done' : 'Edit Skills'}</span>
        </button>
      </div>

      {/* Editable Team Skills Selector (Expandable) */}
      {editingSkills && (
        <div className="mt-4 border-b border-white/10 pb-4">
          <p className="text-xs font-semibold text-white">
            Select Your Team&apos;s Skills ({teamSkills.length} active)
          </p>
          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
            Toggle skills below to find participants with the exact same stack.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {skillPool.map((skill) => {
              const selected = teamSkills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => handleToggleTeamSkill(skill)}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    selected
                      ? 'border-[#38BDF8]/70 bg-[#0EA5E9]/20 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[#94A3B8] hover:border-white/25 hover:text-[#E2E8F0]'
                  }`}
                >
                  {selected && <Check className="h-3 w-3 text-[#38BDF8] shrink-0" aria-hidden="true" />}
                  <span>{skill}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Filter Tabs by Team Skill */}
      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter people by skill">
          <button
            type="button"
            onClick={() => setActiveSkillFilter(null)}
            className={`inline-flex min-h-[32px] items-center rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              activeSkillFilter === null
                ? 'bg-[#0EA5E9] text-white'
                : 'bg-white/[0.05] text-[#CBD5E1] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            All Matches
          </button>
          {teamSkills.map((skill) => {
            const active = activeSkillFilter === skill;
            return (
              <button
                key={skill}
                type="button"
                onClick={() => setActiveSkillFilter(active ? null : skill)}
                className={`inline-flex min-h-[32px] items-center rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                  active
                    ? 'bg-[#0EA5E9] text-white'
                    : 'bg-white/[0.05] text-[#CBD5E1] hover:bg-white/[0.1] hover:text-white'
                }`}
              >
                {skill}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by skill, name, role, or college..."
            aria-label="Search relevant people by skill, name, role, or college"
            className="ss-input-field min-h-[42px] w-full rounded-xl pl-9 pr-9 py-2 text-xs text-white placeholder:text-[#64748B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear people search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#94A3B8] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Matched People List (Clean Hairline Rows, No Nested Cards) */}
      <div className="mt-4 max-h-[540px] divide-y divide-white/10 overflow-y-auto pr-1">
        {candidates.length === 0 ? (
          <div className="py-10 text-center">
            <Users className="mx-auto h-7 w-7 text-[#64748B]" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-semibold text-white">No matching participants found</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Try clearing your search or adding more skills under Edit Skills.
            </p>
            {(searchQuery || activeSkillFilter) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex min-h-[38px] items-center rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/10 transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          candidates.map((person) => {
            const isInvited = invitedIds.includes(person.participantId);
            const sharedCount = person.matchedSkills.length;

            return (
              <div key={person.participantId} className="py-4 first:pt-1 last:pb-1">
                {/* Top Identity + Shared Skills Count */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#0B0A2A]/90 text-xs font-bold text-[#38BDF8]"
                    >
                      {getInitials(person.fullName)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{person.fullName}</p>
                      <p className="truncate text-xs text-[#CBD5E1]">{person.roleTitle}</p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 text-xs font-semibold tabular-nums whitespace-nowrap ${
                      sharedCount >= 3
                        ? 'text-emerald-400'
                        : sharedCount >= 1
                          ? 'text-[#38BDF8]'
                          : 'text-[#94A3B8]'
                    }`}
                  >
                    {sharedCount} {sharedCount === 1 ? 'shared skill' : 'shared skills'}
                  </span>
                </div>

                {/* Unboxed Metadata Line */}
                <p className="mt-2 text-xs text-[#94A3B8]">
                  {person.collegeName}
                  <span className="mx-1.5 text-white/25" aria-hidden="true">
                    ·
                  </span>
                  {person.yearOfStudy}
                  <span className="mx-1.5 text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <span className="tabular-nums">{person.pastHackathons} events</span>
                </p>

                {/* Skills Breakdown (Unboxed Text with Typographic Separators) */}
                <p className="mt-1.5 text-xs leading-relaxed">
                  <span className="text-[#94A3B8]">Skills: </span>
                  {person.matchedSkills.map((sk, idx) => (
                    <span key={`m-${sk}`}>
                      {idx > 0 && (
                        <span className="mx-1.5 text-white/25" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <span className="font-semibold text-[#38BDF8]">{sk}</span>
                    </span>
                  ))}
                  {person.otherSkills.map((sk, idx) => (
                    <span key={`o-${sk}`}>
                      {(person.matchedSkills.length > 0 || idx > 0) && (
                        <span className="mx-1.5 text-white/25" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <span className="text-[#94A3B8]">{sk}</span>
                    </span>
                  ))}
                </p>

                <p className="mt-1 text-[11px] text-[#94A3B8]">{person.availabilityNote}</p>

                {/* Functional Actions */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleInviteClick(person)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                      isInvited
                        ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : 'border-[#38BDF8]/40 bg-[#0EA5E9]/15 text-[#E0F2FE] hover:bg-[#0EA5E9]/30 hover:text-white'
                    }`}
                  >
                    {isInvited ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Invited</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Invite with ID</span>
                      </>
                    )}
                  </button>

                  {canAddMembers && openSlots > 0 ? (
                    <button
                      type="button"
                      onClick={() => onAddMember(person)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#38BDF8] hover:bg-white/12 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <UserPlus className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      <span>Add to Team</span>
                    </button>
                  ) : openSlots === 0 ? (
                    <span className="text-[11px] font-medium text-[#94A3B8] tabular-nums">
                      Squad full ({memberCount}/{maxMembers})
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
