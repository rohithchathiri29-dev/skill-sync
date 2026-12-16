package com.skillsync.repository;

import com.skillsync.model.Event;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EventRepository extends JpaRepository<Event, Long> {
    List<Event> findByTypeIgnoreCaseOrderByStartDateAsc(String type);
}
