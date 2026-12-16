package com.skillsync.service;

import com.skillsync.model.*;
import com.skillsync.repository.*;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EventWorkflowService {

    public static final int MAX_REGISTRATION_ATTEMPTS = 3;
    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final EventRepository eventRepository;
    private final EventRegistrationRepository registrationRepository;
    private final RegistrationAttemptRepository attemptRepository;
    private final TeamRepository teamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final IdeathonIdeaRepository ideaRepository;
    private final SummitSessionRepository summitSessionRepository;
    private final SummitSessionBookingRepository summitBookingRepository;
    private final UserRepository userRepository;

    public EventWorkflowService(
            EventRepository eventRepository,
            EventRegistrationRepository registrationRepository,
            RegistrationAttemptRepository attemptRepository,
            TeamRepository teamRepository,
            TeamMemberRepository teamMemberRepository,
            IdeathonIdeaRepository ideaRepository,
            SummitSessionRepository summitSessionRepository,
            SummitSessionBookingRepository summitBookingRepository,
            UserRepository userRepository
    ) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.attemptRepository = attemptRepository;
        this.teamRepository = teamRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.ideaRepository = ideaRepository;
        this.summitSessionRepository = summitSessionRepository;
        this.summitBookingRepository = summitBookingRepository;
        this.userRepository = userRepository;
    }

    public List<Map<String, Object>> listEventsWithUserStatus(User currentUser, String typeFilter) {
        List<Event> events = (typeFilter != null && !typeFilter.isBlank())
                ? eventRepository.findByTypeIgnoreCaseOrderByStartDateAsc(typeFilter.trim())
                : eventRepository.findAll();

        Map<Long, EventRegistration> regByEvent = new HashMap<>();
        Map<Long, Integer> attemptsByEvent = new HashMap<>();

        if (currentUser != null) {
            for (EventRegistration r : registrationRepository.findByUserId(currentUser.getId())) {
                regByEvent.put(r.getEventId(), r);
            }
            for (RegistrationAttempt a : attemptRepository.findByUserId(currentUser.getId())) {
                attemptsByEvent.put(a.getEventId(), a.getAttemptCount());
            }
        }

        List<Map<String, Object>> output = new ArrayList<>();
        for (Event event : events) {
            EventRegistration reg = regByEvent.get(event.getId());
            int attemptsUsed = attemptsByEvent.getOrDefault(event.getId(), reg != null ? 1 : 0);

            Map<String, Object> item = toEventDto(event);
            item.put("registered", reg != null);
            item.put("participantId", reg != null ? reg.getParticipantId() : null);
            item.put("attemptsUsed", Math.min(attemptsUsed, MAX_REGISTRATION_ATTEMPTS));
            item.put("maxAttempts", MAX_REGISTRATION_ATTEMPTS);
            output.add(item);
        }
        return output;
    }

    public Map<String, Object> getEventDetail(Long eventId, User currentUser) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found."));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("event", toEventDto(event));

        EventRegistration reg = currentUser != null
                ? registrationRepository.findByEventIdAndUserId(eventId, currentUser.getId()).orElse(null)
                : null;
        int attemptsUsed = currentUser != null
                ? attemptRepository.findByEventIdAndUserId(eventId, currentUser.getId())
                        .map(RegistrationAttempt::getAttemptCount)
                        .orElse(reg != null ? 1 : 0)
                : 0;

        result.put("registration", reg != null ? toRegistrationDto(reg) : null);
        result.put("attemptsUsed", Math.min(attemptsUsed, MAX_REGISTRATION_ATTEMPTS));
        result.put("maxAttempts", MAX_REGISTRATION_ATTEMPTS);

        Team activeTeam = null;
        if (currentUser != null) {
            Optional<TeamMember> membership = teamMemberRepository.findByEventIdAndUserId(eventId, currentUser.getId());
            if (membership.isPresent()) {
                activeTeam = teamRepository.findById(membership.get().getTeamId()).orElse(null);
            }
        }
        result.put("activeTeam", activeTeam != null ? toTeamDto(activeTeam, currentUser) : null);

        if ("SUMMIT".equalsIgnoreCase(event.getType())) {
            Set<Long> bookedIds = reg != null
                    ? summitBookingRepository.findByRegistrationId(reg.getId()).stream()
                            .map(SummitSessionBooking::getSessionId)
                            .collect(Collectors.toSet())
                    : Collections.emptySet();
            List<Map<String, Object>> sessions = summitSessionRepository.findByEventIdOrderByIdAsc(eventId).stream()
                    .map(s -> toSummitSessionDto(s, bookedIds.contains(s.getId())))
                    .toList();
            result.put("summitSessions", sessions);
        }

        return result;
    }

    @Transactional
    public Map<String, Object> registerForEvent(
            Long eventId,
            User user,
            String fullName,
            String email,
            String mobileNumber,
            String organizationName,
            String departmentOrDesignation,
            String yearOfStudy,
            String participantCategory
    ) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found."));

        if ("PAST".equalsIgnoreCase(event.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Registration is closed for past events.");
        }

        Optional<EventRegistration> existingOpt = registrationRepository.findByEventIdAndUserId(eventId, user.getId());
        if (existingOpt.isPresent()) {
            return getEventDetail(eventId, user);
        }

        RegistrationAttempt attempt = attemptRepository.findByEventIdAndUserId(eventId, user.getId())
                .orElseGet(() -> {
                    RegistrationAttempt a = new RegistrationAttempt();
                    a.setEventId(eventId);
                    a.setUserId(user.getId());
                    a.setAttemptCount(0);
                    return a;
                });

        if (attempt.getAttemptCount() >= MAX_REGISTRATION_ATTEMPTS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Maximum registration attempts reached (3/3) for this event."
            );
        }

        validateRequired(fullName, "Full name is required.");
        validateRequired(email, "Email address is required.");
        validateRequired(mobileNumber, "Mobile / WhatsApp number is required.");
        validateRequired(organizationName, "College / Organization name is required.");
        validateRequired(departmentOrDesignation, "Department / Designation is required.");

        String prefix = switch (event.getType().toUpperCase()) {
            case "IDEATHON" -> "ID";
            case "SUMMIT" -> "SM";
            default -> "HK";
        };

        EventRegistration reg = new EventRegistration();
        reg.setParticipantId(generateUniqueParticipantId(prefix, eventId));
        reg.setEventId(eventId);
        reg.setUserId(user.getId());
        reg.setFullName(fullName.trim());
        reg.setEmail(email.trim().toLowerCase());
        reg.setMobileNumber(mobileNumber.trim());
        reg.setOrganizationName(organizationName.trim());
        reg.setDepartmentOrDesignation(departmentOrDesignation.trim());
        reg.setYearOfStudy(yearOfStudy != null && !yearOfStudy.isBlank() ? yearOfStudy.trim() : null);
        reg.setParticipantCategory(
                participantCategory != null && !participantCategory.isBlank()
                        ? participantCategory.trim()
                        : "Student"
        );
        reg.setTeamMode("UNDECIDED");
        registrationRepository.save(reg);

        attempt.setAttemptCount(attempt.getAttemptCount() + 1);
        attemptRepository.save(attempt);

        return getEventDetail(eventId, user);
    }

    /** Admin removal: works on past events too and resets the 3-attempt counter. */
    @Transactional
    public void adminRemoveRegistration(EventRegistration reg) {
        leaveTeamIfMember(reg.getEventId(), reg.getUserId());
        for (SummitSessionBooking booking : summitBookingRepository.findByRegistrationId(reg.getId())) {
            summitSessionRepository.findById(booking.getSessionId()).ifPresent(session -> {
                session.setBookedSeats(Math.max(0, session.getBookedSeats() - 1));
                summitSessionRepository.save(session);
            });
        }
        summitBookingRepository.deleteByRegistrationId(reg.getId());
        registrationRepository.delete(reg);
        attemptRepository.findByEventIdAndUserId(reg.getEventId(), reg.getUserId())
                .ifPresent(attemptRepository::delete);
    }

    @Transactional
    public Map<String, Object> deregisterFromEvent(Long eventId, User user) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found."));

        if ("PAST".equalsIgnoreCase(event.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Past events cannot be modified.");
        }

        EventRegistration reg = registrationRepository.findByEventIdAndUserId(eventId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "You are not registered for this event."));

        // 1. Leave any active team for this event
        leaveTeamIfMember(eventId, user.getId());

        // 2. Release booked summit seats if applicable
        List<SummitSessionBooking> bookings = summitBookingRepository.findByRegistrationId(reg.getId());
        for (SummitSessionBooking booking : bookings) {
            summitSessionRepository.findById(booking.getSessionId()).ifPresent(session -> {
                session.setBookedSeats(Math.max(0, session.getBookedSeats() - 1));
                summitSessionRepository.save(session);
            });
        }
        summitBookingRepository.deleteByRegistrationId(reg.getId());

        // 3. Delete active registration while preserving attempt count (max 3 attempts)
        registrationRepository.delete(reg);

        RegistrationAttempt attempt = attemptRepository.findByEventIdAndUserId(eventId, user.getId())
                .orElseGet(() -> {
                    RegistrationAttempt a = new RegistrationAttempt();
                    a.setEventId(eventId);
                    a.setUserId(user.getId());
                    a.setAttemptCount(1);
                    return a;
                });
        if (attempt.getAttemptCount() < 1) {
            attempt.setAttemptCount(1);
        }
        attemptRepository.save(attempt);

        return getEventDetail(eventId, user);
    }

    @Transactional
    public Map<String, Object> createTeam(Long eventId, User user, String rawTeamName, String skillsCsv) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found."));

        if ("SUMMIT".equalsIgnoreCase(event.getType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Summits do not support team creation.");
        }

        EventRegistration reg = registrationRepository.findByEventIdAndUserId(eventId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Register individually before creating a team."));

        if (teamMemberRepository.findByEventIdAndUserId(eventId, user.getId()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You already belong to a team for this event.");
        }

        String teamName = rawTeamName == null ? "" : rawTeamName.trim();
        if (teamName.length() < 2 || teamName.length() > 42) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Team name must be between 2 and 42 characters.");
        }
        if (teamRepository.existsByEventIdAndTeamNameIgnoreCase(eventId, teamName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A team with this name already exists in this event.");
        }

        Team team = new Team();
        team.setTeamCode(generateUniqueTeamCode());
        team.setEventId(eventId);
        team.setTeamName(teamName);
        team.setLeaderUserId(user.getId());
        team.setLeaderName(reg.getFullName());
        team.setSkills(skillsCsv != null && !skillsCsv.isBlank() ? skillsCsv.trim() : "React,Java,Spring Boot,MySQL");
        team.setMaxMembers(event.getTeamSizeMax());
        Team savedTeam = teamRepository.save(team);

        TeamMember leader = new TeamMember();
        leader.setTeamId(savedTeam.getId());
        leader.setEventId(eventId);
        leader.setUserId(user.getId());
        leader.setParticipantId(reg.getParticipantId());
        leader.setFullName(reg.getFullName());
        leader.setCollegeName(reg.getOrganizationName());
        leader.setDepartment(reg.getDepartmentOrDesignation());
        leader.setYearOfStudy(reg.getYearOfStudy() != null ? reg.getYearOfStudy() : "3rd Year");
        leader.setLeader(true);
        teamMemberRepository.save(leader);

        reg.setTeamMode("IN_TEAM");
        registrationRepository.save(reg);

        return toTeamDto(savedTeam, user);
    }

    public Map<String, Object> lookupTeamByCode(Long eventId, String teamCode, User currentUser) {
        Team team = teamRepository.findByEventIdAndTeamCodeIgnoreCase(eventId, teamCode.trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No team found with that Team ID."));
        return toTeamDto(team, currentUser);
    }

    @Transactional
    public Map<String, Object> joinTeamByCode(Long eventId, String teamCode, User user) {
        EventRegistration reg = registrationRepository.findByEventIdAndUserId(eventId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Register individually before joining a team."));

        if (teamMemberRepository.findByEventIdAndUserId(eventId, user.getId()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "One participant can belong to only one team per event.");
        }

        Team team = teamRepository.findByEventIdAndTeamCodeIgnoreCase(eventId, teamCode.trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team ID not found for this event."));

        long currentCount = teamMemberRepository.countByTeamId(team.getId());
        if (currentCount >= team.getMaxMembers()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This team is already full (4/4 members).");
        }

        TeamMember member = new TeamMember();
        member.setTeamId(team.getId());
        member.setEventId(eventId);
        member.setUserId(user.getId());
        member.setParticipantId(reg.getParticipantId());
        member.setFullName(reg.getFullName());
        member.setCollegeName(reg.getOrganizationName());
        member.setDepartment(reg.getDepartmentOrDesignation());
        member.setYearOfStudy(reg.getYearOfStudy() != null ? reg.getYearOfStudy() : "3rd Year");
        member.setLeader(false);
        teamMemberRepository.save(member);

        reg.setTeamMode("IN_TEAM");
        registrationRepository.save(reg);

        return toTeamDto(team, user);
    }

    @Transactional
    public void leaveTeam(Long eventId, User user) {
        leaveTeamIfMember(eventId, user.getId());
        registrationRepository.findByEventIdAndUserId(eventId, user.getId()).ifPresent(reg -> {
            reg.setTeamMode("UNDECIDED");
            registrationRepository.save(reg);
        });
    }

    public List<Map<String, Object>> listUnfinishedTeams() {
        Map<Long, Event> eventMap = eventRepository.findAll().stream()
                .collect(Collectors.toMap(Event::getId, e -> e));

        List<Map<String, Object>> result = new ArrayList<>();
        for (Team team : teamRepository.findAllByOrderByCreatedAtDesc()) {
            List<TeamMember> members = teamMemberRepository.findByTeamIdOrderByJoinedAtAsc(team.getId());
            if (members.isEmpty() || members.size() >= team.getMaxMembers()) {
                continue;
            }
            Event ev = eventMap.get(team.getEventId());
            Map<String, Object> item = toTeamDto(team, null);
            item.put("eventTitle", ev != null ? ev.getTitle() : "SKILL-SYNC Event");
            item.put("eventType", ev != null ? ev.getType() : "HACKATHON");
            result.add(item);
        }
        return result;
    }

    public List<Map<String, Object>> findSkillMatchedPeople(Long eventId, String teamCode, String query) {
        Team team = teamRepository.findByEventIdAndTeamCodeIgnoreCase(eventId, teamCode.trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found."));

        Set<Long> memberUserIds = teamMemberRepository.findByTeamIdOrderByJoinedAtAsc(team.getId()).stream()
                .map(TeamMember::getUserId)
                .collect(Collectors.toSet());

        Set<String> targetSkills = parseSkills(team.getSkills());
        String q = query == null ? "" : query.trim().toLowerCase();

        List<Map<String, Object>> candidates = new ArrayList<>();
        for (User candidate : userRepository.findAll()) {
            if (memberUserIds.contains(candidate.getId())) {
                continue;
            }
            List<String> personSkills = new ArrayList<>(parseSkillsOriginalCase(candidate.getSkills()));
            List<String> matched = personSkills.stream()
                    .filter(sk -> targetSkills.contains(sk.toLowerCase()))
                    .toList();
            List<String> other = personSkills.stream()
                    .filter(sk -> !targetSkills.contains(sk.toLowerCase()))
                    .toList();

            if (!q.isEmpty()) {
                String haystack = (candidate.getFullName() + " " + candidate.getOrganization() + " "
                        + candidate.getDepartment() + " " + candidate.getSkills()).toLowerCase();
                if (!haystack.contains(q)) {
                    continue;
                }
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", candidate.getId());
            row.put("fullName", candidate.getFullName());
            row.put("organization", candidate.getOrganization());
            row.put("department", candidate.getDepartment());
            row.put("yearOfStudy", candidate.getYearOfStudy());
            row.put("matchedSkills", matched);
            row.put("otherSkills", other);
            row.put("sharedCount", matched.size());
            candidates.add(row);
        }

        candidates.sort((a, b) -> Integer.compare((int) b.get("sharedCount"), (int) a.get("sharedCount")));
        return candidates;
    }

    @Transactional
    public Map<String, Object> saveIdeathonIdea(
            Long eventId,
            String teamCode,
            User user,
            Map<String, String> payload
    ) {
        Team team = teamRepository.findByEventIdAndTeamCodeIgnoreCase(eventId, teamCode.trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found."));

        if (!team.getLeaderUserId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the Team Leader can save or submit the idea.");
        }

        String status = "SUBMITTED".equalsIgnoreCase(payload.get("status")) ? "SUBMITTED" : "DRAFT";
        String ideaTitle = safeText(payload.get("ideaTitle"));
        String problem = safeText(payload.get("problemStatement"));
        String solution = safeText(payload.get("proposedSolution"));
        String innovation = safeText(payload.get("innovation"));
        String audience = safeText(payload.get("targetAudience"));
        String tech = safeText(payload.get("technologyRequired"));
        String impact = safeText(payload.get("expectedImpact"));
        String docName = safeText(payload.get("documentName"));

        if ("SUBMITTED".equals(status)) {
            if (ideaTitle.length() < 3 || problem.length() < 15 || solution.length() < 15
                    || innovation.length() < 10 || audience.length() < 3 || impact.length() < 10) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Complete all required idea fields before final submission."
                );
            }
        }

        IdeathonIdea idea = ideaRepository.findByTeamId(team.getId()).orElseGet(() -> {
            IdeathonIdea fresh = new IdeathonIdea();
            fresh.setTeamId(team.getId());
            fresh.setEventId(eventId);
            return fresh;
        });

        idea.setIdeaTitle(ideaTitle);
        idea.setProblemStatement(problem);
        idea.setProposedSolution(solution);
        idea.setInnovation(innovation);
        idea.setTargetAudience(audience);
        idea.setTechnologyRequired(tech);
        idea.setExpectedImpact(impact);
        idea.setDocumentName(docName.isEmpty() ? null : docName);
        idea.setStatus(status);
        idea.setUpdatedAt(Instant.now());
        if ("SUBMITTED".equals(status)) {
            idea.setSubmittedAt(Instant.now());
        }

        IdeathonIdea saved = ideaRepository.save(idea);
        return toIdeaDto(saved);
    }

    @Transactional
    public Map<String, Object> toggleSummitSession(Long eventId, Long sessionId, User user) {
        EventRegistration reg = registrationRepository.findByEventIdAndUserId(eventId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Register for the summit first."));

        SummitSession session = summitSessionRepository.findById(sessionId)
                .filter(s -> s.getEventId().equals(eventId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Summit session not found."));

        Optional<SummitSessionBooking> existing =
                summitBookingRepository.findBySessionIdAndRegistrationId(sessionId, reg.getId());

        boolean bookedNow;
        if (existing.isPresent()) {
            summitBookingRepository.delete(existing.get());
            session.setBookedSeats(Math.max(0, session.getBookedSeats() - 1));
            summitSessionRepository.save(session);
            bookedNow = false;
        } else {
            if (session.getBookedSeats() >= session.getCapacity()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This session is full. Overbooking is prevented.");
            }
            SummitSessionBooking booking = new SummitSessionBooking();
            booking.setSessionId(sessionId);
            booking.setRegistrationId(reg.getId());
            summitBookingRepository.save(booking);
            session.setBookedSeats(session.getBookedSeats() + 1);
            summitSessionRepository.save(session);
            bookedNow = true;
        }

        return toSummitSessionDto(session, bookedNow);
    }

    private void leaveTeamIfMember(Long eventId, Long userId) {
        Optional<TeamMember> memberOpt = teamMemberRepository.findByEventIdAndUserId(eventId, userId);
        if (memberOpt.isEmpty()) {
            return;
        }
        TeamMember leaving = memberOpt.get();
        Long teamId = leaving.getTeamId();
        teamMemberRepository.delete(leaving);

        List<TeamMember> remaining = teamMemberRepository.findByTeamIdOrderByJoinedAtAsc(teamId);
        if (remaining.isEmpty()) {
            teamRepository.deleteById(teamId);
        } else if (leaving.isLeader()) {
            TeamMember nextLeader = remaining.get(0);
            nextLeader.setLeader(true);
            teamMemberRepository.save(nextLeader);
            teamRepository.findById(teamId).ifPresent(t -> {
                t.setLeaderUserId(nextLeader.getUserId());
                t.setLeaderName(nextLeader.getFullName());
                teamRepository.save(t);
            });
        }
    }

    private String generateUniqueParticipantId(String prefix, Long eventId) {
        for (int i = 0; i < 30; i++) {
            String candidate = String.format("%s%02d-%04d%s", prefix, eventId, 1000 + RANDOM.nextInt(9000), randomCode(2));
            if (!registrationRepository.existsByParticipantId(candidate)) {
                return candidate;
            }
        }
        return prefix + eventId + "-" + randomCode(6);
    }

    private String generateUniqueTeamCode() {
        for (int i = 0; i < 40; i++) {
            String candidate = randomCode(6);
            if (!teamRepository.existsByTeamCodeIgnoreCase(candidate)) {
                return candidate;
            }
        }
        return randomCode(6);
    }

    private String randomCode(int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
        }
        return sb.toString();
    }

    private Set<String> parseSkills(String csv) {
        if (csv == null || csv.isBlank()) return Collections.emptySet();
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(String::toLowerCase)
                .collect(Collectors.toSet());
    }

    private List<String> parseSkillsOriginalCase(String csv) {
        if (csv == null || csv.isBlank()) return Collections.emptyList();
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .toList();
    }

    private void validateRequired(String val, String errorMsg) {
        if (val == null || val.trim().length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, errorMsg);
        }
    }

    private String safeText(String val) {
        return val == null ? "" : val.trim();
    }

    private Map<String, Object> toEventDto(Event e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("title", e.getTitle());
        m.put("type", e.getType());
        m.put("status", e.getStatus());
        m.put("description", e.getDescription());
        m.put("theme", e.getTheme());
        m.put("location", e.getLocation());
        m.put("duration", e.getDuration());
        m.put("startDate", e.getStartDate().toString());
        m.put("endDate", e.getEndDate().toString());
        m.put("registrationDeadline", e.getRegistrationDeadline());
        m.put("teamSizeMin", e.getTeamSizeMin());
        m.put("teamSizeMax", e.getTeamSizeMax());
        return m;
    }

    private Map<String, Object> toRegistrationDto(EventRegistration r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("participantId", r.getParticipantId());
        m.put("eventId", r.getEventId());
        m.put("fullName", r.getFullName());
        m.put("email", r.getEmail());
        m.put("mobileNumber", r.getMobileNumber());
        m.put("organizationName", r.getOrganizationName());
        m.put("departmentOrDesignation", r.getDepartmentOrDesignation());
        m.put("yearOfStudy", r.getYearOfStudy());
        m.put("participantCategory", r.getParticipantCategory());
        m.put("teamMode", r.getTeamMode());
        m.put("registeredAt", r.getRegisteredAt());
        return m;
    }

    private Map<String, Object> toTeamDto(Team team, User currentUser) {
        List<TeamMember> members = teamMemberRepository.findByTeamIdOrderByJoinedAtAsc(team.getId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", team.getId());
        m.put("teamCode", team.getTeamCode());
        m.put("eventId", team.getEventId());
        m.put("teamName", team.getTeamName());
        m.put("leaderName", team.getLeaderName());
        m.put("isCurrentUserLeader", currentUser != null && team.getLeaderUserId().equals(currentUser.getId()));
        m.put("skills", team.getSkills());
        m.put("maxMembers", team.getMaxMembers());
        m.put("memberCount", members.size());
        m.put("members", members.stream().map(mem -> Map.of(
                "participantId", mem.getParticipantId(),
                "fullName", mem.getFullName(),
                "collegeName", mem.getCollegeName(),
                "department", mem.getDepartment(),
                "yearOfStudy", mem.getYearOfStudy(),
                "isLeader", mem.isLeader()
        )).toList());
        m.put("idea", ideaRepository.findByTeamId(team.getId()).map(this::toIdeaDto).orElse(null));
        return m;
    }

    private Map<String, Object> toIdeaDto(IdeathonIdea idea) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ideaTitle", idea.getIdeaTitle());
        m.put("problemStatement", idea.getProblemStatement());
        m.put("proposedSolution", idea.getProposedSolution());
        m.put("innovation", idea.getInnovation());
        m.put("targetAudience", idea.getTargetAudience());
        m.put("technologyRequired", idea.getTechnologyRequired());
        m.put("expectedImpact", idea.getExpectedImpact());
        m.put("documentName", idea.getDocumentName());
        m.put("status", idea.getStatus());
        m.put("updatedAt", idea.getUpdatedAt());
        m.put("submittedAt", idea.getSubmittedAt());
        return m;
    }

    private Map<String, Object> toSummitSessionDto(SummitSession s, boolean selected) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("title", s.getTitle());
        m.put("speakerName", s.getSpeakerName());
        m.put("speakerRole", s.getSpeakerRole());
        m.put("description", s.getDescription());
        m.put("dateLabel", s.getDateLabel());
        m.put("timeLabel", s.getTimeLabel());
        m.put("venueHall", s.getVenueHall());
        m.put("capacity", s.getCapacity());
        m.put("bookedSeats", s.getBookedSeats());
        m.put("availableSeats", Math.max(0, s.getCapacity() - s.getBookedSeats()));
        m.put("selected", selected);
        return m;
    }
}
