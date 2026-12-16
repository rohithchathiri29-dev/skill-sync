package com.skillsync.controller;

import com.skillsync.model.User;
import com.skillsync.service.AuthService;
import com.skillsync.service.EventWorkflowService;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/summits")
public class SummitController {

    private final AuthService authService;
    private final EventWorkflowService workflowService;

    public SummitController(AuthService authService, EventWorkflowService workflowService) {
        this.authService = authService;
        this.workflowService = workflowService;
    }

    @PostMapping("/{eventId}/sessions/{sessionId}/toggle")
    public Map<String, Object> toggleSession(
            @PathVariable Long eventId,
            @PathVariable Long sessionId,
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return workflowService.toggleSummitSession(eventId, sessionId, user);
    }
}
