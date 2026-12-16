package com.skillsync.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "event_registrations")
public class EventRegistration {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "participant_id", nullable = false, unique = true, length = 40)
    private String participantId;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(nullable = false, length = 160)
    private String email;

    @Column(name = "mobile_number", nullable = false, length = 30)
    private String mobileNumber;

    @Column(name = "organization_name", nullable = false, length = 180)
    private String organizationName;

    @Column(name = "department_or_designation", nullable = false, length = 140)
    private String departmentOrDesignation;

    @Column(name = "year_of_study", length = 40)
    private String yearOfStudy;

    @Column(name = "participant_category", length = 40)
    private String participantCategory = "Student";

    @Column(name = "team_mode", nullable = false, length = 20)
    private String teamMode = "UNDECIDED";

    @Column(name = "registered_at", nullable = false, updatable = false)
    private Instant registeredAt = Instant.now();

    public Long getId() { return id; }
    public String getParticipantId() { return participantId; }
    public void setParticipantId(String participantId) { this.participantId = participantId; }
    public Long getEventId() { return eventId; }
    public void setEventId(Long eventId) { this.eventId = eventId; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getMobileNumber() { return mobileNumber; }
    public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }
    public String getOrganizationName() { return organizationName; }
    public void setOrganizationName(String organizationName) { this.organizationName = organizationName; }
    public String getDepartmentOrDesignation() { return departmentOrDesignation; }
    public void setDepartmentOrDesignation(String departmentOrDesignation) { this.departmentOrDesignation = departmentOrDesignation; }
    public String getYearOfStudy() { return yearOfStudy; }
    public void setYearOfStudy(String yearOfStudy) { this.yearOfStudy = yearOfStudy; }
    public String getParticipantCategory() { return participantCategory; }
    public void setParticipantCategory(String participantCategory) { this.participantCategory = participantCategory; }
    public String getTeamMode() { return teamMode; }
    public void setTeamMode(String teamMode) { this.teamMode = teamMode; }
    public Instant getRegisteredAt() { return registeredAt; }
}
