package com.skillsync.config;

import com.skillsync.model.User;
import com.skillsync.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class AdminAccountInitializer implements ApplicationRunner {
    private final UserRepository users;
    private final BCryptPasswordEncoder encoder;

    @Value("${skillsync.admin.email}")
    private String email;
    @Value("${skillsync.admin.password}")
    private String password;

    public AdminAccountInitializer(UserRepository users, BCryptPasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() || password.length() < 12) return;
        String clean = email.trim().toLowerCase();
        User admin = users.findByEmailIgnoreCase(clean).orElseGet(User::new);
        admin.setEmail(clean);
        admin.setFullName("Administrator");
        admin.setOrganization("SKILL-SYNC");
        admin.setRole("ADMIN");
        admin.setPasswordHash(encoder.encode(password));
        users.save(admin);
    }
}
