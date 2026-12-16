package com.skillsync.repository;

import com.skillsync.model.SummitSession;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SummitSessionRepository extends JpaRepository<SummitSession, Long> {
    List<SummitSession> findByEventIdOrderByIdAsc(Long eventId);
}
