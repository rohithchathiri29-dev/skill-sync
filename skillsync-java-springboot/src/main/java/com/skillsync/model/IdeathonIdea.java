package com.skillsync.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "ideathon_ideas")
public class IdeathonIdea {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_id", nullable = false, unique = true)
    private Long teamId;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(name = "idea_title", nullable = false, length = 200)
    private String ideaTitle = "";

    @Column(name = "problem_statement", nullable = false, columnDefinition = "TEXT")
    private String problemStatement = "";

    @Column(name = "proposed_solution", nullable = false, columnDefinition = "TEXT")
    private String proposedSolution = "";

    @Column(nullable = false, columnDefinition = "TEXT")
    private String innovation = "";

    @Column(name = "target_audience", nullable = false, length = 255)
    private String targetAudience = "";

    @Column(name = "technology_required", length = 255)
    private String technologyRequired = "";

    @Column(name = "expected_impact", nullable = false, columnDefinition = "TEXT")
    private String expectedImpact = "";

    @Column(name = "document_name", length = 255)
    private String documentName;

    @Column(nullable = false, length = 20)
    private String status = "DRAFT"; // DRAFT | SUBMITTED

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Column(name = "submitted_at")
    private Instant submittedAt;

    public Long getId() { return id; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public Long getEventId() { return eventId; }
    public void setEventId(Long eventId) { this.eventId = eventId; }
    public String getIdeaTitle() { return ideaTitle; }
    public void setIdeaTitle(String ideaTitle) { this.ideaTitle = ideaTitle; }
    public String getProblemStatement() { return problemStatement; }
    public void setProblemStatement(String problemStatement) { this.problemStatement = problemStatement; }
    public String getProposedSolution() { return proposedSolution; }
    public void setProposedSolution(String proposedSolution) { this.proposedSolution = proposedSolution; }
    public String getInnovation() { return innovation; }
    public void setInnovation(String innovation) { this.innovation = innovation; }
    public String getTargetAudience() { return targetAudience; }
    public void setTargetAudience(String targetAudience) { this.targetAudience = targetAudience; }
    public String getTechnologyRequired() { return technologyRequired; }
    public void setTechnologyRequired(String technologyRequired) { this.technologyRequired = technologyRequired; }
    public String getExpectedImpact() { return expectedImpact; }
    public void setExpectedImpact(String expectedImpact) { this.expectedImpact = expectedImpact; }
    public String getDocumentName() { return documentName; }
    public void setDocumentName(String documentName) { this.documentName = documentName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
}
