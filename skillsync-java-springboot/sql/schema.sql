-- ============================================================================
-- SKILL-SYNC MySQL 8.0 Database Schema & Seed Data
-- Run with: mysql -u root -p < sql/schema.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS skillsync_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE skillsync_db;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  organization VARCHAR(160) NOT NULL,
  department VARCHAR(140) DEFAULT 'Computer Science & Engineering',
  year_of_study VARCHAR(40) DEFAULT '3rd Year',
  role ENUM('STUDENT', 'ADMIN') NOT NULL DEFAULT 'STUDENT',
  skills VARCHAR(500) DEFAULT 'React,TypeScript,Java,Spring Boot',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Server-Side Sessions (Bearer Token Auth)
CREATE TABLE IF NOT EXISTS user_sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id BIGINT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Events Table (Hackathons, Ideathons, Summits)
CREATE TABLE IF NOT EXISTS events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  type ENUM('HACKATHON', 'IDEATHON', 'SUMMIT') NOT NULL,
  status ENUM('ONGOING', 'UPCOMING', 'PAST') NOT NULL,
  description TEXT NOT NULL,
  theme VARCHAR(255) NULL,
  location VARCHAR(180) NOT NULL,
  duration VARCHAR(60) NOT NULL DEFAULT '48 Hours',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  registration_deadline VARCHAR(80) NOT NULL,
  team_size_min INT NOT NULL DEFAULT 2,
  team_size_max INT NOT NULL DEFAULT 4,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Event Registrations (Hackathons, Ideathons & Summits)
CREATE TABLE IF NOT EXISTS event_registrations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  participant_id VARCHAR(40) NOT NULL UNIQUE,
  event_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  mobile_number VARCHAR(30) NOT NULL,
  organization_name VARCHAR(180) NOT NULL,
  department_or_designation VARCHAR(140) NOT NULL,
  year_of_study VARCHAR(40) NULL,
  participant_category VARCHAR(40) DEFAULT 'Student',
  team_mode ENUM('UNDECIDED', 'SOLO_LATER', 'IN_TEAM') NOT NULL DEFAULT 'UNDECIDED',
  registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_event_user_reg (event_id, user_id),
  CONSTRAINT fk_reg_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_reg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. Registration Attempt Counter (Enforces Maximum 3 Attempts Per Event)
CREATE TABLE IF NOT EXISTS registration_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  event_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  attempt_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attempt_event_user (event_id, user_id),
  CONSTRAINT fk_attempt_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_attempt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. Teams Table (Free Fire-Style 6-Character Shareable Team ID)
CREATE TABLE IF NOT EXISTS teams (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  team_code VARCHAR(12) NOT NULL UNIQUE,
  event_id BIGINT NOT NULL,
  team_name VARCHAR(80) NOT NULL,
  leader_user_id BIGINT NOT NULL,
  leader_name VARCHAR(120) NOT NULL,
  skills VARCHAR(500) NOT NULL DEFAULT 'React,Java,Spring Boot,MySQL',
  max_members INT NOT NULL DEFAULT 4,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_team_name_per_event (event_id, team_name),
  CONSTRAINT fk_team_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_team_leader FOREIGN KEY (leader_user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 7. Team Members (2-4 Members Rule, 1 Team Per Event Per Participant)
CREATE TABLE IF NOT EXISTS team_members (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT NOT NULL,
  event_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  participant_id VARCHAR(40) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  college_name VARCHAR(180) NOT NULL,
  department VARCHAR(140) NOT NULL,
  year_of_study VARCHAR(40) NOT NULL,
  is_leader BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_one_team_per_user_event (event_id, user_id),
  CONSTRAINT fk_member_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_member_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_member_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 8. Ideathon Idea Submissions (Leader-Only Draft & Final Submission)
CREATE TABLE IF NOT EXISTS ideathon_ideas (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT NOT NULL UNIQUE,
  event_id BIGINT NOT NULL,
  idea_title VARCHAR(200) NOT NULL DEFAULT '',
  problem_statement TEXT NOT NULL,
  proposed_solution TEXT NOT NULL,
  innovation TEXT NOT NULL,
  target_audience VARCHAR(255) NOT NULL DEFAULT '',
  technology_required VARCHAR(255) NULL,
  expected_impact TEXT NOT NULL,
  document_name VARCHAR(255) NULL,
  status ENUM('DRAFT', 'SUBMITTED') NOT NULL DEFAULT 'DRAFT',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  submitted_at TIMESTAMP NULL,
  CONSTRAINT fk_idea_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_idea_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

-- 9. Summit Sessions (Capacity & Overbooking Protection)
CREATE TABLE IF NOT EXISTS summit_sessions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  event_id BIGINT NOT NULL,
  title VARCHAR(200) NOT NULL,
  speaker_name VARCHAR(120) NOT NULL,
  speaker_role VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  date_label VARCHAR(80) NOT NULL,
  time_label VARCHAR(80) NOT NULL,
  venue_hall VARCHAR(120) NOT NULL,
  capacity INT NOT NULL DEFAULT 80,
  booked_seats INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_session_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

-- 10. Summit Session Bookings
CREATE TABLE IF NOT EXISTS summit_session_bookings (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  session_id BIGINT NOT NULL,
  registration_id BIGINT NOT NULL,
  booked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_session_reg_booking (session_id, registration_id),
  CONSTRAINT fk_booking_session FOREIGN KEY (session_id) REFERENCES summit_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_reg FOREIGN KEY (registration_id) REFERENCES event_registrations(id) ON DELETE CASCADE
);

-- ============================================================================
-- Seed Events (Hackathons, Ideathons, Summits)
-- ============================================================================
INSERT INTO events (id, title, type, status, description, theme, location, duration, start_date, end_date, registration_deadline, team_size_min, team_size_max) VALUES
(1, 'Winter Real-Time Systems Hackathon', 'HACKATHON', 'ONGOING', 'Live 48-hour build marathon for WebSocket collaboration tools, low-latency telemetry dashboards, and edge computing apps.', 'Real-Time Systems & WebSockets', 'Tech Park Lab 4 & Virtual Arena', '48 Hours', '2026-12-14', '2026-12-16', 'Dec 15, 2026 · 11:59 PM IST', 2, 4),
(2, 'Spring Campus Hackathon 2027', 'HACKATHON', 'UPCOMING', 'Flagship inter-college coding championship with dedicated tracks in full-stack Java, developer security, and mobile web.', 'Full-Stack Java & Security', 'Central Engineering Complex, Pune', '48 Hours', '2027-01-22', '2027-01-24', 'Jan 19, 2027 · 11:59 PM IST', 2, 4),
(3, 'Campus HealthTech Ideathon', 'IDEATHON', 'ONGOING', 'Active problem-solving sprint crafting preventive health, smart triage, and student wellness concepts with clinician feedback.', 'Preventive Campus Healthcare & Smart Triage', 'Innovation Studio · Hybrid', '72 Hours', '2026-12-14', '2026-12-17', 'Dec 16, 2026 · 11:59 PM IST', 2, 4),
(4, 'NextGen EdTech Ideathon', 'IDEATHON', 'UPCOMING', 'Design adaptive peer-learning platforms, interactive study sandboxes, and accessible classroom tools in a 24-hour pitch sprint.', 'Adaptive Peer-Learning & Accessible Classrooms', 'Design Center · Chennai', '24 Hours', '2027-02-06', '2027-02-07', 'Feb 04, 2027 · 11:59 PM IST', 2, 4),
(5, 'Open Source Builders Summit 2026', 'SUMMIT', 'ONGOING', 'Live maintainer roundtables, first-PR workshops, and security engineering tracks streaming across student developer chapters.', 'Open Source Maintainers & Security', 'Global Live Stream · Main Stage', '2 Days', '2026-12-15', '2026-12-16', 'Dec 15, 2026 · 06:00 PM IST', 1, 1),
(6, 'Future Architects Tech Summit', 'SUMMIT', 'UPCOMING', 'Annual engineering summit exploring cloud-native Spring Boot, resilient databases, and career pathways for student leaders.', 'Cloud-Native Java & Scalable Databases', 'Grand Auditorium, Bengaluru', '2 Days', '2027-02-19', '2027-02-20', 'Feb 17, 2027 · 11:59 PM IST', 1, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- Seed Summit Sessions
INSERT INTO summit_sessions (id, event_id, title, speaker_name, speaker_role, description, date_label, time_label, venue_hall, capacity, booked_seats) VALUES
(1, 5, 'Shipping Your First Production Open-Source PR', 'Anirudh Menon', 'Principal Maintainer, CloudNative Guild', 'Walk through issue triage, reproducible test suites, and maintainer code review etiquette.', 'Dec 15, 2026', '10:30 AM – 11:45 AM', 'Main Auditorium · Hall A', 100, 62),
(2, 5, 'Supply-Chain Security for Student Dev Teams', 'Dr. Kavita Sundaram', 'Staff Security Architect, SentinelOS', 'Practical dependency auditing, signed releases, and secret hygiene in CI/CD pipelines.', 'Dec 15, 2026', '02:00 PM – 03:15 PM', 'Security Track · Hall B', 60, 58),
(3, 6, 'Cloud-Native Spring Boot 3 & MySQL Performance', 'Rajeshwar Rao', 'Distinguished Engineer, FinScale India', 'Deep dive into connection pooling, indexed schema design, and zero-downtime migrations.', 'Feb 19, 2027', '11:00 AM – 12:30 PM', 'Grand Auditorium · Stage 1', 120, 74),
(4, 6, 'Resilient Distributed Systems for Campus Builders', 'Nandini Verma', 'VP Engineering, GridMesh Systems', 'Patterns for idempotency, backpressure, and observable microservices in real projects.', 'Feb 20, 2027', '03:00 PM – 04:30 PM', 'Architecture Lab · Hall C', 50, 48)
ON DUPLICATE KEY UPDATE title = VALUES(title);
