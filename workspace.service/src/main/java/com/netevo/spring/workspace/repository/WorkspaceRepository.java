package com.netevo.spring.workspace.repository;

import com.netevo.spring.workspace.entity.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;


import java.util.List;
import java.util.UUID;

public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {
    boolean existsByOwnerIdAndName(UUID ownerId, String name);
    List<Workspace> findByOwnerId(UUID ownerId);
}