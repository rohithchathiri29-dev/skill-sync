package com.skillsync.model;

import jakarta.persistence.*;

@Entity
@Table(name = "summit_sessions")
public class SummitSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "speaker_name", nullable = false, length = 120)
    private String speakerName;

    @Column(name = "speaker_role", nullable = false, length = 160)
    private String speakerRole;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "date_label", nullable = false, length = 80)
    private String dateLabel;

    @Column(name = "time_label", nullable = false, length = 80)
    private String timeLabel;

    @Column(name = "venue_hall", nullable = false, length = 120)
    private String venueHall;

    @Column(nullable = false)
    private int capacity;

    @Column(name = "booked_seats", nullable = false)
    private int bookedSeats;

    public Long getId() { return id; }
    public Long getEventId() { return eventId; }
    public String getTitle() { return title; }
    public String getSpeakerName() { return speakerName; }
    public String getSpeakerRole() { return speakerRole; }
    public String getDescription() { return description; }
    public String getDateLabel() { return dateLabel; }
    public String getTimeLabel() { return timeLabel; }
    public String getVenueHall() { return venueHall; }
    public int getCapacity() { return capacity; }
    public int getBookedSeats() { return bookedSeats; }
    public void setBookedSeats(int bookedSeats) { this.bookedSeats = bookedSeats; }
    public void setEventId(Long eventId) { this.eventId = eventId; }
    public void setTitle(String title) { this.title = title; }
    public void setSpeakerName(String speakerName) { this.speakerName = speakerName; }
    public void setSpeakerRole(String speakerRole) { this.speakerRole = speakerRole; }
    public void setDescription(String description) { this.description = description; }
    public void setDateLabel(String dateLabel) { this.dateLabel = dateLabel; }
    public void setTimeLabel(String timeLabel) { this.timeLabel = timeLabel; }
    public void setVenueHall(String venueHall) { this.venueHall = venueHall; }
    public void setCapacity(int capacity) { this.capacity = capacity; }
}
