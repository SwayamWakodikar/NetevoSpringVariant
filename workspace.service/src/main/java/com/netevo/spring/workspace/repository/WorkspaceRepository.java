package com.netevo.spring.workspace.repository;

import com.netevo.spring.workspace.entity.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {
    boolean existsByOwnerIdAndName(UUID ownerId, String name);
    List<Workspace> findByOwnerId(UUID ownerId);

    @Query("""
            SELECT w FROM Workspace w
            JOIN WorkspaceMember m ON m.id.workspaceId = w.id
            WHERE m.id.userId = :userId
            """)
    List<Workspace> findAllByMemberUserId(@Param("userId") UUID userId);
}