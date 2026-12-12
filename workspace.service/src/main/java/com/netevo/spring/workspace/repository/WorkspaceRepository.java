package com.netevo.spring.workspace.repository;

import com.netevo.spring.workspace.entity.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;


import java.util.UUID;

public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {

}