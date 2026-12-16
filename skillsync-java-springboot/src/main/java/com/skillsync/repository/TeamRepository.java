package com.skillsync.repository;

import com.skillsync.model.Team;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeamRepository extends JpaRepository<Team, Long> {
    Optional<Team> findByEventIdAndTeamCodeIgnoreCase(Long eventId, String teamCode);
    boolean existsByTeamCodeIgnoreCase(String teamCode);
    boolean existsByEventIdAndTeamNameIgnoreCase(Long eventId, String teamName);
    List<Team> findByEventIdOrderByCreatedAtDesc(Long eventId);
    List<Team> findAllByOrderByCreatedAtDesc();
}
