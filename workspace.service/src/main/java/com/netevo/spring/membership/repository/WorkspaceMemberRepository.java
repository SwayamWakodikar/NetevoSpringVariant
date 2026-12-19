package com.netevo.spring.membership.repository;

import com.netevo.spring.membership.entity.WorkspaceMember;
import com.netevo.spring.membership.entity.WorkspaceMemberId;
import com.netevo.spring.membership.enums.WorkspaceRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkspaceMemberRepository extends JpaRepository<WorkspaceMember, WorkspaceMemberId> {
    List<WorkspaceMember> findByIdWorkspaceId(UUID workspaceId);

    long countByIdWorkspaceIdAndRole(UUID workspaceId, WorkspaceRole role);

    void deleteByIdWorkspaceId(UUID workspaceId);
}
