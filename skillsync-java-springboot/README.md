# SKILL-SYNC — HTML/CSS + Bootstrap + Java Spring Boot + MySQL Edition

This folder contains the complete standalone **HTML5 + CSS3 + Bootstrap 5** frontend, **Java 17 + Spring Boot 3.4** backend, and **MySQL 8** SQL database schema so you can run the full Java + SQL stack locally on your machine.

## Included Features
- **Authentication**: Register, Login, and Logout using BCrypt password hashing and server-validated Bearer tokens stored in MySQL (`users`, `user_sessions`).
- **Hackathons, Ideathons & Summits**: Separate event detail and registration workflows with auto-generated unique Participant / Registration IDs.
- **Deregister + Max 3 Attempts**: Registered users see a **Deregister** button; cancellations clean up team membership or summit seats while tracking attempts in `registration_attempts` (locked after 3/3 attempts).
- **Free Fire-Style Team Formation**: Create a team to get a unique 6-character Team ID, join a team by ID (2–4 members, 1 team per event), and browse unfinished squads in **Explore Teams**.
- **Right-Side Skill-Matched People Explorer**: After creating/joining a team, explore relevant participants with overlapping skills on the right side, customize team skills, and add matching teammates directly into open slots.
- **Ideathon Idea Submission**: Leader-only form supporting Draft saves and Final submission (`ideathon_ideas`).
- **Summit Digital Entry Pass & Session Selection**: Instant digital entry pass plus capacity-checked session booking that prevents overbooking (`summit_sessions`, `summit_session_bookings`).

## Prerequisites
- **Java 17+** (`java -version`)
- **Apache Maven 3.9+** (`mvn -version`)
- **MySQL 8.0+** running locally on port `3306`

## Step-by-Step Local Setup

### 1. Create & Seed the MySQL Database
```bash
mysql -u root -p < sql/schema.sql
```

### 2. Configure Database Environment Variables
Set your MySQL credentials in your terminal before starting Spring Boot:

**Windows (PowerShell):**
```powershell
$env:DB_URL="jdbc:mysql://localhost:3306/skillsync_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
```

**macOS / Linux:**
```bash
export DB_URL="jdbc:mysql://localhost:3306/skillsync_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
export DB_USERNAME="root"
export DB_PASSWORD="your_mysql_password"
```

### 3. Run the Spring Boot Server
From inside the `skillsync-java-springboot` folder:
```bash
mvn spring-boot:run
```

### 4. Open the HTML/CSS/Bootstrap Frontend
Spring Boot automatically serves `src/main/resources/static/index.html`.
Open your browser to:
```
http://localhost:8080
```

## Admin Dashboard
Set `ADMIN_PASSWORD` (12+ characters) before starting, then sign in on the normal login form. The email is in `application.properties`
(`ADMIN_EMAIL` overrides it). The account is created or reset at each startup.
