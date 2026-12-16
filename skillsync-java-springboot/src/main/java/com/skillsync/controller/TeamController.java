package com.skillsync.controller;

import com.skillsync.model.User;
import com.skillsync.service.AuthService;
import com.skillsync.service.EventWorkflowService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class TeamController {

    private final AuthService authService;
    private final EventWorkflowService workflowService;

    public TeamController(AuthService authService, EventWorkflowService workflowService) {
        this.authService = authService;
        this.workflowService = workflowService;
    }

    @GetMapping("/teams/unfinished")
    public List<Map<String, Object>> listUnfinishedTeams() {
        return workflowService.listUnfinishedTeams();
    }

    @PostMapping("/events/{eventId}/teams")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createTeam(
            @PathVariable Long eventId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody Map<String, String> body
    ) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return workflowService.createTeam(eventId, user, body.get("teamName"), body.get("skills"));
    }

    @GetMapping("/events/{eventId}/teams/{teamCode}")
    public Map<String, Object> lookupTeam(
            @PathVariable Long eventId,
            @PathVariable String teamCode,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        User optionalUser = authService.findOptionalAuthenticatedUser(authHeader);
        return workflowService.lookupTeamByCode(eventId, teamCode, optionalUser);
    }

    @PostMapping("/events/{eventId}/teams/{teamCode}/join")
    public Map<String, Object> joinTeam(
            @PathVariable Long eventId,
            @PathVariable String teamCode,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return workflowService.joinTeamByCode(eventId, teamCode, user);
    }

    @DeleteMapping("/events/{eventId}/teams/leave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leaveTeam(
            @PathVariable Long eventId,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        User user = authService.requireAuthenticatedUser(authHeader);
        workflowService.leaveTeam(eventId, user);
    }

    @GetMapping("/events/{eventId}/teams/{teamCode}/matches")
    public List<Map<String, Object>> getSkillMatchedPeople(
            @PathVariable Long eventId,
            @PathVariable String teamCode,
            @RequestParam(value = "q", required = false) String query,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        authService.requireAuthenticatedUser(authHeader);
        return workflowService.findSkillMatchedPeople(eventId, teamCode, query);
    }
}
