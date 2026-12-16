package com.skillsync.controller;

import com.skillsync.model.*;
import com.skillsync.repository.*;
import com.skillsync.service.AuthService;
import com.skillsync.service.EventWorkflowService;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Every endpoint requires a session belonging to an ADMIN user. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AuthService auth;
    private final EventWorkflowService workflow;
    private final EventRepository events;
    private final EventRegistrationRepository registrations;
    private final SummitSessionRepository sessions;
    private final TeamMemberRepository members;
    private final TeamRepository teams;
    private final IdeathonIdeaRepository ideas;

    public AdminController(AuthService auth, EventWorkflowService workflow, EventRepository events,
            EventRegistrationRepository registrations, SummitSessionRepository sessions,
            TeamMemberRepository members, TeamRepository teams, IdeathonIdeaRepository ideas) {
        this.auth = auth;
        this.workflow = workflow;
        this.events = events;
        this.registrations = registrations;
        this.sessions = sessions;
        this.members = members;
        this.teams = teams;
        this.ideas = ideas;
    }

    @GetMapping("/events")
    public List<Map<String, Object>> list(@RequestHeader(value = "Authorization", required = false) String h) {
        requireAdmin(h);
        return events.findAll().stream().map(e -> {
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
            m.put("registrationCount", registrations.countByEventId(e.getId()));
            return m;
        }).toList();
    }

    @PostMapping("/events")
    public Map<String, Object> create(@RequestHeader(value = "Authorization", required = false) String h,
            @RequestBody Map<String, String> body) {
        requireAdmin(h);
        Event e = new Event();
        apply(e, body);
        return Map.of("id", events.save(e).getId());
    }

    @PutMapping("/events/{id}")
    public Map<String, Object> update(@RequestHeader(value = "Authorization", required = false) String h,
            @PathVariable Long id, @RequestBody Map<String, String> body) {
        requireAdmin(h);
        Event e = event(id);
        if (!e.getType().equalsIgnoreCase(body.getOrDefault("type", "")) && registrations.countByEventId(id) > 0) {
            throw bad("Type cannot change once people have registered.");
        }
        apply(e, body);
        events.save(e);
        return Map.of("id", id);
    }

    @DeleteMapping("/events/{id}")
    public Map<String, Object> delete(@RequestHeader(value = "Authorization", required = false) String h,
            @PathVariable Long id) {
        requireAdmin(h);
        events.delete(event(id)); // database cascades registrations, teams, ideas and sessions
        return Map.of("id", id);
    }

    @GetMapping("/events/{id}/registrations")
    public List<Map<String, Object>> registrationList(
            @RequestHeader(value = "Authorization", required = false) String h, @PathVariable Long id) {
        requireAdmin(h);
        return registrations.findByEventId(id).stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("participantId", r.getParticipantId());
            m.put("fullName", r.getFullName());
            m.put("email", r.getEmail());
            m.put("mobile", r.getMobileNumber());
            m.put("organization", r.getOrganizationName());
            m.put("department", r.getDepartmentOrDesignation());
            m.put("year", r.getYearOfStudy());
            m.put("registeredAt", r.getRegisteredAt().toString());
            Team team = members.findByEventIdAndUserId(id, r.getUserId())
                    .flatMap(t -> teams.findById(t.getTeamId())).orElse(null);
            m.put("team", team == null ? "" : team.getTeamName() + " (" + team.getTeamCode() + ")");
            m.put("idea", team == null ? "" : ideas.findByTeamId(team.getId())
                    .map(i -> i.getStatus() + ": " + i.getIdeaTitle()).orElse(""));
            return m;
        }).toList();
    }

    @DeleteMapping("/registrations/{id}")
    public Map<String, Object> removeRegistration(
            @RequestHeader(value = "Authorization", required = false) String h, @PathVariable Long id) {
        requireAdmin(h);
        workflow.adminRemoveRegistration(registrations.findById(id).orElseThrow(() -> notFound("Registration")));
        return Map.of("id", id);
    }

    @GetMapping("/events/{id}/sessions")
    public List<SummitSession> sessionList(@RequestHeader(value = "Authorization", required = false) String h,
            @PathVariable Long id) {
        requireAdmin(h);
        return sessions.findByEventIdOrderByIdAsc(id);
    }

    @PostMapping("/events/{id}/sessions")
    public SummitSession addSession(@RequestHeader(value = "Authorization", required = false) String h,
            @PathVariable Long id, @RequestBody Map<String, String> b) {
        requireAdmin(h);
        if (!"SUMMIT".equals(event(id).getType())) throw bad("Sessions are only for summits.");
        SummitSession s = new SummitSession();
        s.setEventId(id);
        s.setTitle(text(b, "title", 200));
        s.setSpeakerName(text(b, "speakerName", 120));
        s.setSpeakerRole(text(b, "speakerRole", 160));
        s.setDescription(text(b, "description", 4000));
        s.setDateLabel(text(b, "dateLabel", 80));
        s.setTimeLabel(text(b, "timeLabel", 80));
        s.setVenueHall(text(b, "venueHall", 120));
        try {
            s.setCapacity(Integer.parseInt(text(b, "capacity", 6)));
        } catch (NumberFormatException ex) {
            throw bad("Capacity must be a number.");
        }
        if (s.getCapacity() < 1) throw bad("Capacity must be at least 1.");
        return sessions.save(s);
    }

    @DeleteMapping("/sessions/{id}")
    @Transactional
    public Map<String, Object> deleteSession(@RequestHeader(value = "Authorization", required = false) String h,
            @PathVariable Long id) {
        requireAdmin(h);
        sessions.deleteById(id);
        return Map.of("id", id);
    }

    private void apply(Event e, Map<String, String> b) {
        String type = text(b, "type", 20).toUpperCase();
        String status = text(b, "status", 20).toUpperCase();
        if (!Set.of("HACKATHON", "IDEATHON", "SUMMIT").contains(type)) throw bad("Invalid type.");
        if (!Set.of("ONGOING", "UPCOMING", "PAST").contains(status)) throw bad("Invalid status.");
        LocalDate start;
        LocalDate end;
        try {
            start = LocalDate.parse(text(b, "startDate", 10));
            end = LocalDate.parse(text(b, "endDate", 10));
        } catch (java.time.format.DateTimeParseException ex) {
            throw bad("Dates must be YYYY-MM-DD.");
        }
        if (end.isBefore(start)) throw bad("End date is before start date.");
        e.setType(type);
        e.setStatus(status);
        e.setStartDate(start);
        e.setEndDate(end);
        e.setTitle(text(b, "title", 180));
        e.setDescription(text(b, "description", 4000));
        e.setTheme(text(b, "theme", 255));
        e.setLocation(text(b, "location", 180));
        e.setDuration(text(b, "duration", 60));
        e.setRegistrationDeadline(text(b, "registrationDeadline", 80));
        e.setTeamSizeMin("SUMMIT".equals(type) ? 1 : 2);
        e.setTeamSizeMax("SUMMIT".equals(type) ? 1 : 4);
    }

    private String text(Map<String, String> b, String key, int max) {
        String v = b.get(key) == null ? "" : b.get(key).trim();
        if (v.isEmpty() || v.length() > max) throw bad(key + " is required (max " + max + " characters).");
        return v;
    }

    private void requireAdmin(String header) {
        if (!"ADMIN".equals(auth.requireAuthenticatedUser(header).getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed.");
        }
    }

    private Event event(Long id) {
        return events.findById(id).orElseThrow(() -> notFound("Event"));
    }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String what) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, what + " not found.");
    }
}
