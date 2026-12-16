package com.skillsync.model;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "events")
public class Event {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 180)
    private String title;

    @Column(nullable = false, length = 20)
    private String type; // HACKATHON | IDEATHON | SUMMIT

    @Column(nullable = false, length = 20)
    private String status; // ONGOING | UPCOMING | PAST

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(length = 255)
    private String theme;

    @Column(nullable = false, length = 180)
    private String location;

    @Column(nullable = false, length = 60)
    private String duration;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "registration_deadline", nullable = false, length = 80)
    private String registrationDeadline;

    @Column(name = "team_size_min", nullable = false)
    private int teamSizeMin = 2;

    @Column(name = "team_size_max", nullable = false)
    private int teamSizeMax = 4;

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getType() { return type; }
    public String getStatus() { return status; }
    public String getDescription() { return description; }
    public String getTheme() { return theme; }
    public String getLocation() { return location; }
    public String getDuration() { return duration; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public String getRegistrationDeadline() { return registrationDeadline; }
    public int getTeamSizeMin() { return teamSizeMin; }
    public int getTeamSizeMax() { return teamSizeMax; }
    public void setTitle(String title) { this.title = title; }
    public void setType(String type) { this.type = type; }
    public void setStatus(String status) { this.status = status; }
    public void setDescription(String description) { this.description = description; }
    public void setTheme(String theme) { this.theme = theme; }
    public void setLocation(String location) { this.location = location; }
    public void setDuration(String duration) { this.duration = duration; }
    public void setRegistrationDeadline(String registrationDeadline) { this.registrationDeadline = registrationDeadline; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public void setTeamSizeMin(int teamSizeMin) { this.teamSizeMin = teamSizeMin; }
    public void setTeamSizeMax(int teamSizeMax) { this.teamSizeMax = teamSizeMax; }
}
