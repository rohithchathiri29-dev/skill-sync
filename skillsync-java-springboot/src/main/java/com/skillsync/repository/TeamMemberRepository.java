package com.skillsync.repository;

import com.skillsync.model.TeamMember;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeamMemberRepository extends JpaRepository<TeamMember, Long> {
    List<TeamMember> findByTeamIdOrderByJoinedAtAsc(Long teamId);
    Optional<TeamMember> findByEventIdAndUserId(Long eventId, Long userId);
    long countByTeamId(Long teamId);
}
