package com.skillsync.service;

import com.skillsync.model.User;
import com.skillsync.model.UserSession;
import com.skillsync.repository.UserRepository;
import com.skillsync.repository.UserSessionRepository;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final UserSessionRepository sessionRepository;
    private final BCryptPasswordEncoder passwordEncoder;

    public AuthService(
            UserRepository userRepository,
            UserSessionRepository sessionRepository,
            BCryptPasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Map<String, Object> register(
            String fullName,
            String email,
            String password,
            String organization,
            String department,
            String yearOfStudy,
            String skills
    ) {
        String cleanName = trimOrEmpty(fullName);
        String cleanEmail = trimOrEmpty(email).toLowerCase();
        String cleanOrg = trimOrEmpty(organization);

        if (cleanName.length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Full name must be at least 2 characters.");
        }
        if (!EMAIL_PATTERN.matcher(cleanEmail).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid email address.");
        }
        if (password == null || password.length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least 8 characters.");
        }
        if (cleanOrg.length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "College or organization is required.");
        }
        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        User user = new User();
        user.setFullName(cleanName);
        user.setEmail(cleanEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setOrganization(cleanOrg);
        if (department != null && !department.isBlank()) {
            user.setDepartment(department.trim());
        }
        if (yearOfStudy != null && !yearOfStudy.isBlank()) {
            user.setYearOfStudy(yearOfStudy.trim());
        }
        if (skills != null && !skills.isBlank()) {
            user.setSkills(skills.trim());
        }
        user.setRole("STUDENT");

        User saved = userRepository.save(user);
        String token = createSession(saved.getId());
        return Map.of("token", token, "user", toUserDto(saved));
    }

    @Transactional
    public Map<String, Object> login(String email, String password) {
        String cleanEmail = trimOrEmpty(email).toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(cleanEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (password == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        String token = createSession(user.getId());
        return Map.of("token", token, "user", toUserDto(user));
    }

    @Transactional
    public void logout(String authHeader) {
        String token = extractBearerToken(authHeader);
        if (token != null) {
            sessionRepository.deleteById(token);
        }
    }

    public User requireAuthenticatedUser(String authHeader) {
        String token = extractBearerToken(authHeader);
        if (token == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in required.");
        }
        UserSession session = sessionRepository.findById(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired session."));

        if (session.getExpiresAt().isBefore(Instant.now())) {
            sessionRepository.deleteById(token);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again.");
        }

        return userRepository.findById(session.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
    }

    public User findOptionalAuthenticatedUser(String authHeader) {
        String token = extractBearerToken(authHeader);
        if (token == null) {
            return null;
        }
        return sessionRepository.findById(token)
                .filter(s -> s.getExpiresAt().isAfter(Instant.now()))
                .flatMap(s -> userRepository.findById(s.getUserId()))
                .orElse(null);
    }

    public Map<String, Object> toUserDto(User user) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", user.getId());
        dto.put("fullName", user.getFullName());
        dto.put("email", user.getEmail());
        dto.put("organization", user.getOrganization());
        dto.put("department", user.getDepartment());
        dto.put("yearOfStudy", user.getYearOfStudy());
        dto.put("role", user.getRole());
        dto.put("skills", user.getSkills());
        dto.put("createdAt", user.getCreatedAt());
        return dto;
    }

    private String createSession(Long userId) {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        UserSession session = new UserSession();
        session.setToken(token);
        session.setUserId(userId);
        session.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));
        sessionRepository.save(session);
        return token;
    }

    private String extractBearerToken(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return null;
        }
        String token = authHeader.substring(7).trim();
        return token.isEmpty() ? null : token;
    }

    private String trimOrEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}
