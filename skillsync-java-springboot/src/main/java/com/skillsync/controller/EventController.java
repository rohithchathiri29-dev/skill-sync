package com.skillsync.controller;

import com.skillsync.model.User;
import com.skillsync.service.AuthService;
import com.skillsync.service.EventWorkflowService;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final AuthService authService;
    private final EventWorkflowService workflowService;

    public EventController(AuthService authService, EventWorkflowService workflowService) {
        this.authService = authService;
        this.workflowService = workflowService;
    }

    @GetMapping
    public List<Map<String, Object>> listEvents(
            @RequestParam(value = "type", required = false) String type,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        User optionalUser = authService.findOptionalAuthenticatedUser(authHeader);
        return workflowService.listEventsWithUserStatus(optionalUser, type);
    }

    @GetMapping("/{eventId}")
    public Map<String, Object> getEventDetail(
            @PathVariable Long eventId,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        User optionalUser = authService.findOptionalAuthenticatedUser(authHeader);
        return workflowService.getEventDetail(eventId, optionalUser);
    }

    @PostMapping("/{eventId}/register")
    public Map<String, Object> registerForEvent(
            @PathVariable Long eventId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody Map<String, String> body
    ) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return workflowService.registerForEvent(
                eventId,
                user,
                body.get("fullName"),
                body.get("email"),
                body.get("mobileNumber"),
                body.get("organizationName"),
                body.get("departmentOrDesignation"),
                body.get("yearOfStudy"),
                body.get("participantCategory")
        );
    }

    @DeleteMapping("/{eventId}/register")
    public Map<String, Object> deregisterFromEvent(
            @PathVariable Long eventId,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return workflowService.deregisterFromEvent(eventId, user);
    }
}
