package com.skillsync.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "teams")
public class Team {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_code", nullable = false, unique = true, length = 12)
    private String teamCode;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(name = "team_name", nullable = false, length = 80)
    private String teamName;

    @Column(name = "leader_user_id", nullable = false)
    private Long leaderUserId;

    @Column(name = "leader_name", nullable = false, length = 120)
    private String leaderName;

    @Column(nullable = false, length = 500)
    private String skills = "React,Java,Spring Boot,MySQL";

    @Column(name = "max_members", nullable = false)
    private int maxMembers = 4;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getTeamCode() { return teamCode; }
    public void setTeamCode(String teamCode) { this.teamCode = teamCode; }
    public Long getEventId() { return eventId; }
    public void setEventId(Long eventId) { this.eventId = eventId; }
    public String getTeamName() { return teamName; }
    public void setTeamName(String teamName) { this.teamName = teamName; }
    public Long getLeaderUserId() { return leaderUserId; }
    public void setLeaderUserId(Long leaderUserId) { this.leaderUserId = leaderUserId; }
    public String getLeaderName() { return leaderName; }
    public void setLeaderName(String leaderName) { this.leaderName = leaderName; }
    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }
    public int getMaxMembers() { return maxMembers; }
    public void setMaxMembers(int maxMembers) { this.maxMembers = maxMembers; }
    public Instant getCreatedAt() { return createdAt; }
}
