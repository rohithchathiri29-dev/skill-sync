package com.skillsync.controller;

import com.skillsync.model.User;
import com.skillsync.service.AuthService;
import com.skillsync.service.EventWorkflowService;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ideathons")
public class IdeathonController {

    private final AuthService authService;
    private final EventWorkflowService workflowService;

    public IdeathonController(AuthService authService, EventWorkflowService workflowService) {
        this.authService = authService;
        this.workflowService = workflowService;
    }

    @PutMapping("/{eventId}/teams/{teamCode}/idea")
    public Map<String, Object> saveOrSubmitIdea(
            @PathVariable Long eventId,
            @PathVariable String teamCode,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody Map<String, String> body
    ) {
        User user = authService.requireAuthenticatedUser(authHeader);
        return workflowService.saveIdeathonIdea(eventId, teamCode, user, body);
    }
}
