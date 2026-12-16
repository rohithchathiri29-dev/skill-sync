package com.skillsync.repository;

import com.skillsync.model.RegistrationAttempt;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RegistrationAttemptRepository extends JpaRepository<RegistrationAttempt, Long> {
    Optional<RegistrationAttempt> findByEventIdAndUserId(Long eventId, Long userId);
    List<RegistrationAttempt> findByUserId(Long userId);
}
