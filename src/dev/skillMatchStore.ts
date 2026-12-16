import type { PublicEventType, StudyYear } from '../types/auth';

export interface SkillMatchedCandidate {
  participantId: string;
  fullName: string;
  email: string;
  collegeName: string;
  department: string;
  yearOfStudy: StudyYear;
  roleTitle: string;
  skills: string[];
  availabilityNote: string;
  pastHackathons: number;
  eventScope: PublicEventType | 'BOTH';
  preferredEventIds?: number[];
}

export interface RankedCandidate extends SkillMatchedCandidate {
  matchedSkills: string[];
  otherSkills: string[];
}

const TEAM_SKILLS_STORAGE_KEY = 'skillsync_team_skills_v1';
const TEAM_INVITES_STORAGE_KEY = 'skillsync_team_sent_invites_v1';

export const AVAILABLE_SKILLS_BY_CATEGORY: Record<PublicEventType, string[]> = {
  HACKATHON: [
    'React',
    'TypeScript',
    'Node.js',
    'WebSockets',
    'Python',
    'Java',
    'Spring Boot',
    'PostgreSQL',
    'Docker',
    'Kubernetes',
    'Applied AI',
    'Cybersecurity',
    'UI/UX Design',
    'Mobile Web',
    'Distributed Systems',
  ],
  IDEATHON: [
    'Product Strategy',
    'UI/UX Design',
    'Figma',
    'React',
    'Applied AI',
    'Data Analytics',
    'Pitch & Research',
    'Healthcare Systems',
    'EdTech',
    'FinTech',
    'Sustainability',
    'Python',
    'System Architecture',
  ],
  SUMMIT: [
    'System Design',
    'Cloud Architecture',
    'Applied AI',
    'Security',
    'Open Source',
  ],
};

const EVENT_DEFAULT_SKILLS: Record<number, string[]> = {
  // Hackathons
  7: ['React', 'TypeScript', 'WebSockets', 'Node.js', 'Distributed Systems'],
  10: ['Java', 'Spring Boot', 'React', 'Cybersecurity', 'Mobile Web'],
  1: ['Python', 'Applied AI', 'React', 'TypeScript', 'Node.js'],
  2: ['Docker', 'Kubernetes', 'Distributed Systems', 'Node.js', 'PostgreSQL'],
  // Ideathons
  8: ['Product Strategy', 'UI/UX Design', 'Healthcare Systems', 'Applied AI', 'React'],
  11: ['EdTech', 'UI/UX Design', 'Figma', 'React', 'Product Strategy'],
  3: ['FinTech', 'Product Strategy', 'Data Analytics', 'UI/UX Design', 'Pitch & Research'],
  4: ['Sustainability', 'Product Strategy', 'Data Analytics', 'System Architecture', 'Figma'],
};

const CANDIDATE_DIRECTORY: SkillMatchedCandidate[] = [
  {
    participantId: 'SS-PL-8412A',
    fullName: 'Karthik Reddy',
    email: 'karthik.reddy@skillsync.edu',
    collegeName: 'IIIT Hyderabad',
    department: 'Computer Science & Engineering',
    yearOfStudy: '3rd Year',
    roleTitle: 'Full-Stack & Real-Time Engineer',
    skills: ['React', 'TypeScript', 'WebSockets', 'Node.js', 'PostgreSQL'],
    availabilityNote: 'Looking for a 48-hour build squad',
    pastHackathons: 5,
    eventScope: 'BOTH',
    preferredEventIds: [7, 10, 1],
  },
  {
    participantId: 'SS-PL-7291B',
    fullName: 'Sanya Malhotra',
    email: 'sanya.m@skillsync.edu',
    collegeName: 'NIT Surathkal',
    department: 'Artificial Intelligence & Data Science',
    yearOfStudy: '3rd Year',
    roleTitle: 'Applied AI & Python Developer',
    skills: ['Python', 'Applied AI', 'Data Analytics', 'React', 'Node.js'],
    availabilityNote: 'Ready to build ML pipelines & APIs',
    pastHackathons: 4,
    eventScope: 'BOTH',
    preferredEventIds: [7, 1, 8, 11],
  },
  {
    participantId: 'SS-PL-6530C',
    fullName: 'Devansh Kulkarni',
    email: 'devansh.k@skillsync.edu',
    collegeName: 'COEP Pune',
    department: 'Computer Engineering',
    yearOfStudy: '4th Year',
    roleTitle: 'Backend & Java Systems Architect',
    skills: ['Java', 'Spring Boot', 'PostgreSQL', 'Distributed Systems', 'Docker'],
    availabilityNote: 'Open to join backend-heavy teams',
    pastHackathons: 6,
    eventScope: 'HACKATHON',
    preferredEventIds: [10, 7, 2],
  },
  {
    participantId: 'SS-PL-5198D',
    fullName: 'Ishita Banerjee',
    email: 'ishita.b@skillsync.edu',
    collegeName: 'IIT Madras',
    department: 'Computer Science & Design',
    yearOfStudy: '3rd Year',
    roleTitle: 'Product Designer & Frontend Dev',
    skills: ['UI/UX Design', 'Figma', 'React', 'TypeScript', 'Product Strategy'],
    availabilityNote: 'Fast prototyping & live UI engineering',
    pastHackathons: 5,
    eventScope: 'BOTH',
    preferredEventIds: [7, 10, 8, 11],
  },
  {
    participantId: 'SS-PL-4821E',
    fullName: 'Arjun Subramanian',
    email: 'arjun.s@skillsync.edu',
    collegeName: 'NIT Trichy',
    department: 'Information Technology',
    yearOfStudy: '4th Year',
    roleTitle: 'Security & Cloud Engineer',
    skills: ['Cybersecurity', 'Docker', 'Kubernetes', 'Java', 'Node.js'],
    availabilityNote: 'Focus on auth hardening & cloud deploy',
    pastHackathons: 7,
    eventScope: 'HACKATHON',
    preferredEventIds: [10, 2, 7],
  },
  {
    participantId: 'SS-PL-3904F',
    fullName: 'Tanvi Deshmukh',
    email: 'tanvi.d@skillsync.edu',
    collegeName: 'BITS Pilani',
    department: 'Electronics & Computer Science',
    yearOfStudy: '2nd Year',
    roleTitle: 'Mobile Web & Frontend Builder',
    skills: ['React', 'Mobile Web', 'TypeScript', 'UI/UX Design', 'WebSockets'],
    availabilityNote: 'Available full weekend, responsive UI specialist',
    pastHackathons: 3,
    eventScope: 'BOTH',
    preferredEventIds: [10, 7, 11],
  },
  {
    participantId: 'SS-PL-9127G',
    fullName: 'Pranav Iyer',
    email: 'pranav.iyer@skillsync.edu',
    collegeName: 'VIT Vellore',
    department: 'Software Engineering',
    yearOfStudy: '3rd Year',
    roleTitle: 'Distributed Systems & DevOps',
    skills: ['Distributed Systems', 'WebSockets', 'Docker', 'Kubernetes', 'PostgreSQL'],
    availabilityNote: 'Loves telemetry & low-latency systems',
    pastHackathons: 4,
    eventScope: 'HACKATHON',
    preferredEventIds: [7, 2, 10],
  },
  {
    participantId: 'SS-PL-2745H',
    fullName: 'Riya Chatterjee',
    email: 'riya.c@skillsync.edu',
    collegeName: 'IIIT Bangalore',
    department: 'Data Science & Product',
    yearOfStudy: 'Postgraduate',
    roleTitle: 'Product Strategist & Pitch Lead',
    skills: ['Product Strategy', 'Pitch & Research', 'Healthcare Systems', 'EdTech', 'Figma'],
    availabilityNote: 'Strong at problem framing & pitch decks',
    pastHackathons: 6,
    eventScope: 'IDEATHON',
    preferredEventIds: [8, 11, 3, 4],
  },
  {
    participantId: 'SS-PL-6109J',
    fullName: 'Nikhil Varma',
    email: 'nikhil.v@skillsync.edu',
    collegeName: 'RV College of Engineering',
    department: 'Computer Science & Engineering',
    yearOfStudy: '3rd Year',
    roleTitle: 'Full-Stack Java & React Developer',
    skills: ['Java', 'Spring Boot', 'React', 'Mobile Web', 'Cybersecurity'],
    availabilityNote: 'Experienced in inter-college hackathons',
    pastHackathons: 5,
    eventScope: 'HACKATHON',
    preferredEventIds: [10, 7, 1],
  },
  {
    participantId: 'SS-PL-5382K',
    fullName: 'Aditi Joshi',
    email: 'aditi.joshi@skillsync.edu',
    collegeName: 'IIIT Delhi',
    department: 'Human-Centered Design',
    yearOfStudy: '3rd Year',
    roleTitle: 'UX Researcher & HealthTech Builder',
    skills: ['UI/UX Design', 'Healthcare Systems', 'Figma', 'Pitch & Research', 'Product Strategy'],
    availabilityNote: 'Passionate about clinical & campus UX',
    pastHackathons: 4,
    eventScope: 'BOTH',
    preferredEventIds: [8, 11, 4],
  },
  {
    participantId: 'SS-PL-7741L',
    fullName: 'Harshvardhan Nair',
    email: 'harsh.nair@skillsync.edu',
    collegeName: 'IIT Bombay',
    department: 'Computer Science & Engineering',
    yearOfStudy: '4th Year',
    roleTitle: 'Systems & AI Infrastructure Dev',
    skills: ['Python', 'Applied AI', 'Distributed Systems', 'TypeScript', 'System Architecture'],
    availabilityNote: 'Looking for an ambitious finalist squad',
    pastHackathons: 8,
    eventScope: 'BOTH',
    preferredEventIds: [7, 1, 8, 11],
  },
  {
    participantId: 'SS-PL-8834M',
    fullName: 'Shreya Menon',
    email: 'shreya.menon@skillsync.edu',
    collegeName: 'PSG College of Technology',
    department: 'Information Science',
    yearOfStudy: '2nd Year',
    roleTitle: 'Data & Sustainability Analyst',
    skills: ['Data Analytics', 'Sustainability', 'FinTech', 'Python', 'Pitch & Research'],
    availabilityNote: 'Open to ideathon & data-driven tracks',
    pastHackathons: 3,
    eventScope: 'IDEATHON',
    preferredEventIds: [4, 3, 8, 11],
  },
  {
    participantId: 'SS-PL-4418N',
    fullName: 'Vikrant Choudhary',
    email: 'vikrant.c@skillsync.edu',
    collegeName: 'DTU Delhi',
    department: 'Software Engineering',
    yearOfStudy: '3rd Year',
    roleTitle: 'Node.js & Realtime API Builder',
    skills: ['Node.js', 'WebSockets', 'TypeScript', 'PostgreSQL', 'Cybersecurity'],
    availabilityNote: 'Fast API & socket architecture builder',
    pastHackathons: 5,
    eventScope: 'HACKATHON',
    preferredEventIds: [7, 10, 1],
  },
  {
    participantId: 'SS-PL-3159P',
    fullName: 'Meghna Kapoor',
    email: 'meghna.k@skillsync.edu',
    collegeName: 'NIT Warangal',
    department: 'Computer Science & Engineering',
    yearOfStudy: '3rd Year',
    roleTitle: 'EdTech & Full-Stack Prototyper',
    skills: ['EdTech', 'React', 'UI/UX Design', 'Applied AI', 'System Architecture'],
    availabilityNote: 'Ready for rapid prototypes & live demos',
    pastHackathons: 4,
    eventScope: 'BOTH',
    preferredEventIds: [11, 8, 10, 7],
  },
];

function teamSkillKey(eventId: number, teamId: string): string {
  return `${eventId}::${teamId.trim().toUpperCase()}`;
}

function readTeamSkillsMap(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(TEAM_SKILLS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function writeTeamSkillsMap(map: Record<string, string[]>): void {
  try {
    window.localStorage.setItem(TEAM_SKILLS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function readInvitesMap(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(TEAM_INVITES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function writeInvitesMap(map: Record<string, string[]>): void {
  try {
    window.localStorage.setItem(TEAM_INVITES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function inferDefaultSkillsForEvent(
  eventId: number,
  eventType: PublicEventType,
  department?: string
): string[] {
  const base = EVENT_DEFAULT_SKILLS[eventId]
    ? [...EVENT_DEFAULT_SKILLS[eventId]]
    : AVAILABLE_SKILLS_BY_CATEGORY[eventType].slice(0, 4);

  const dept = (department ?? '').toLowerCase();
  const extras: string[] = [];

  if (dept.includes('ai') || dept.includes('data') || dept.includes('machine')) {
    extras.push('Applied AI', 'Python');
  }
  if (dept.includes('design') || dept.includes('hci') || dept.includes('ui')) {
    extras.push('UI/UX Design', 'Figma');
  }
  if (dept.includes('cyber') || dept.includes('security')) {
    extras.push('Cybersecurity');
  }
  if (dept.includes('computer') || dept.includes('software') || dept.includes('it')) {
    extras.push('React', 'TypeScript');
  }

  const merged = Array.from(new Set([...extras, ...base]));
  const allowed = new Set(AVAILABLE_SKILLS_BY_CATEGORY[eventType]);
  const filtered = merged.filter((s) => allowed.has(s));
  return (filtered.length > 0 ? filtered : base).slice(0, 4);
}

export function getTeamSkills(
  eventId: number,
  teamId: string,
  eventType: PublicEventType,
  department?: string
): string[] {
  const map = readTeamSkillsMap();
  const key = teamSkillKey(eventId, teamId);
  if (Array.isArray(map[key]) && map[key].length > 0) {
    return map[key];
  }
  return inferDefaultSkillsForEvent(eventId, eventType, department);
}

export function saveTeamSkills(eventId: number, teamId: string, skills: string[]): string[] {
  const cleaned = Array.from(new Set(skills.map((s) => s.trim()).filter(Boolean)));
  const map = readTeamSkillsMap();
  map[teamSkillKey(eventId, teamId)] = cleaned;
  writeTeamSkillsMap(map);
  return cleaned;
}

export function getInvitedCandidateIds(eventId: number, teamId: string): string[] {
  const map = readInvitesMap();
  const list = map[teamSkillKey(eventId, teamId)];
  return Array.isArray(list) ? list : [];
}

export function toggleInviteCandidate(
  eventId: number,
  teamId: string,
  participantId: string
): { invitedIds: string[]; isNowInvited: boolean } {
  const map = readInvitesMap();
  const key = teamSkillKey(eventId, teamId);
  const current = Array.isArray(map[key]) ? map[key] : [];
  const exists = current.includes(participantId);
  const next = exists
    ? current.filter((id) => id !== participantId)
    : [...current, participantId];
  map[key] = next;
  writeInvitesMap(map);
  return { invitedIds: next, isNowInvited: !exists };
}

export function getRankedCandidatesForTeam(params: {
  eventId: number;
  eventType: PublicEventType;
  selectedSkills: string[];
  excludeEmails: string[];
  excludeParticipantIds: string[];
  searchQuery?: string;
  activeSkillFilter?: string | null;
}): RankedCandidate[] {
  const excludedEmailSet = new Set(params.excludeEmails.map((e) => e.trim().toLowerCase()));
  const excludedIdSet = new Set(params.excludeParticipantIds.map((id) => id.trim().toUpperCase()));
  const targetSkillSet = new Set(params.selectedSkills.map((s) => s.toLowerCase()));
  const query = (params.searchQuery ?? '').trim().toLowerCase();
  const filterSkillLower = params.activeSkillFilter?.toLowerCase() ?? null;

  const eligible = CANDIDATE_DIRECTORY.filter((person) => {
    if (excludedEmailSet.has(person.email.toLowerCase())) return false;
    if (excludedIdSet.has(person.participantId.toUpperCase())) return false;
    if (person.eventScope !== 'BOTH' && person.eventScope !== params.eventType) return false;
    return true;
  });

  const ranked: RankedCandidate[] = eligible
    .map((person) => {
      const matchedSkills = person.skills.filter((sk) => targetSkillSet.has(sk.toLowerCase()));
      const otherSkills = person.skills.filter((sk) => !targetSkillSet.has(sk.toLowerCase()));
      return {
        ...person,
        matchedSkills,
        otherSkills,
      };
    })
    .filter((person) => {
      if (filterSkillLower) {
        const hasSkill = person.skills.some((sk) => sk.toLowerCase() === filterSkillLower);
        if (!hasSkill) return false;
      }
      if (query) {
        const haystack = [
          person.fullName,
          person.roleTitle,
          person.collegeName,
          person.department,
          ...person.skills,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      // Primary: highest number of shared skills with team
      if (b.matchedSkills.length !== a.matchedSkills.length) {
        return b.matchedSkills.length - a.matchedSkills.length;
      }
      // Secondary: prefers this specific event
      const aPreferred = a.preferredEventIds?.includes(params.eventId) ? 1 : 0;
      const bPreferred = b.preferredEventIds?.includes(params.eventId) ? 1 : 0;
      if (bPreferred !== aPreferred) return bPreferred - aPreferred;
      // Tertiary: past hackathon experience
      return b.pastHackathons - a.pastHackathons;
    });

  return ranked;
}
