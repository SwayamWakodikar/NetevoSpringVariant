package com.netevo.spring.workspace.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.security.core.userdetails.User;

import java.util.UUID;

public interface WorkspaceRepository extends JpaRepository<User, UUID> {

}