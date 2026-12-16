package com.skillsync.repository;

import com.skillsync.model.IdeathonIdea;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IdeathonIdeaRepository extends JpaRepository<IdeathonIdea, Long> {
    Optional<IdeathonIdea> findByTeamId(Long teamId);
}
