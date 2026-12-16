package com.skillsync.repository;

import com.skillsync.model.SummitSessionBooking;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SummitSessionBookingRepository extends JpaRepository<SummitSessionBooking, Long> {
    List<SummitSessionBooking> findByRegistrationId(Long registrationId);
    Optional<SummitSessionBooking> findBySessionIdAndRegistrationId(Long sessionId, Long registrationId);
    void deleteByRegistrationId(Long registrationId);
}
