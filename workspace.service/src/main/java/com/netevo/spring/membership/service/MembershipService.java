package com.netevo.spring.membership.service;

import com.netevo.spring.membership.dto.AddMemberRequest;
import com.netevo.spring.membership.dto.MemberResponse;
import com.netevo.spring.membership.dto.UpdateMemberRoleRequest;
import com.netevo.spring.membership.entity.WorkspaceMember;
import com.netevo.spring.membership.entity.WorkspaceMemberId;
import com.netevo.spring.membership.enums.WorkspaceRole;
import com.netevo.spring.membership.repository.WorkspaceMemberRepository;
import com.netevo.spring.workspace.repository.WorkspaceRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
public class MembershipService {

    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final WorkspaceRepository workspaceRepository;

    // Depends only on repositories to avoid circular dependencies with WorkspaceService.
    public MembershipService(WorkspaceMemberRepository workspaceMemberRepository,
                             WorkspaceRepository workspaceRepository) {
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.workspaceRepository = workspaceRepository;
    }

    /**
     * Verifies workspace existence (404), membership (403), and optional role allow-list (403).
     * Passing no allowed roles permits any member of the workspace.
     */
    public WorkspaceMember requireRole(UUID workspaceId, UUID userId, WorkspaceRole... allowed) {
        if (!workspaceRepository.existsById(workspaceId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Workspace not found");
        }

        WorkspaceMember member = workspaceMemberRepository
                .findById(new WorkspaceMemberId(workspaceId, userId))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "You are not a member of this workspace"));

        if (allowed != null && allowed.length > 0 && !Arrays.asList(allowed).contains(member.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You do not have permission to perform this action");
        }

        return member;
    }

    public List<MemberResponse> listMembers(UUID callerId, UUID workspaceId) {
        requireRole(workspaceId, callerId);
        return workspaceMemberRepository.findByIdWorkspaceId(workspaceId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public MemberResponse addMember(UUID callerId, UUID workspaceId, AddMemberRequest request) {
        WorkspaceMember caller = requireRole(workspaceId, callerId, WorkspaceRole.OWNER, WorkspaceRole.ADMIN);

        WorkspaceRole targetRole = request.role() != null ? request.role() : WorkspaceRole.MEMBER;
        if (targetRole == WorkspaceRole.OWNER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot add a member directly as OWNER");
        }
        if (caller.getRole() == WorkspaceRole.ADMIN && targetRole == WorkspaceRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only workspace OWNER can add an ADMIN");
        }

        WorkspaceMemberId memberId = new WorkspaceMemberId(workspaceId, request.userId());
        if (workspaceMemberRepository.existsById(memberId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "User is already a member of this workspace");
        }

        WorkspaceMember member = new WorkspaceMember(memberId, targetRole);
        try {
            // Flush immediately so the FK violation against users.id is caught here instead of at commit time.
            WorkspaceMember saved = workspaceMemberRepository.saveAndFlush(member);
            return toResponse(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
    }

    public MemberResponse updateMemberRole(UUID callerId,
                                           UUID workspaceId,
                                           UUID targetUserId,
                                           UpdateMemberRoleRequest request) {
        requireRole(workspaceId, callerId, WorkspaceRole.OWNER);

        WorkspaceMember target = workspaceMemberRepository
                .findById(new WorkspaceMemberId(workspaceId, targetUserId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found"));

        WorkspaceRole newRole = request.role();
        if (target.getRole() == WorkspaceRole.OWNER
                && newRole != WorkspaceRole.OWNER
                && workspaceMemberRepository.countByIdWorkspaceIdAndRole(workspaceId, WorkspaceRole.OWNER) <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot demote the last remaining OWNER");
        }

        target.setRole(newRole);
        WorkspaceMember saved = workspaceMemberRepository.save(target);
        return toResponse(saved);
    }

    public void removeMember(UUID callerId, UUID workspaceId, UUID targetUserId) {
        WorkspaceMember caller = requireRole(workspaceId, callerId);

        // Self-removal means leaving the workspace; allowed for any member except the last OWNER.
        if (targetUserId.equals(callerId)) {
            if (caller.getRole() == WorkspaceRole.OWNER
                    && workspaceMemberRepository.countByIdWorkspaceIdAndRole(workspaceId, WorkspaceRole.OWNER) <= 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "The last remaining OWNER cannot leave");
            }
            workspaceMemberRepository.delete(caller);
            return;
        }

        if (caller.getRole() != WorkspaceRole.OWNER && caller.getRole() != WorkspaceRole.ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You do not have permission to remove other members");
        }

        WorkspaceMember target = workspaceMemberRepository
                .findById(new WorkspaceMemberId(workspaceId, targetUserId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found"));

        if (caller.getRole() == WorkspaceRole.ADMIN && target.getRole() == WorkspaceRole.OWNER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "ADMIN cannot remove an OWNER");
        }

        workspaceMemberRepository.delete(target);
    }

    public void addOwnerMember(UUID workspaceId, UUID ownerId) {
        WorkspaceMember owner = new WorkspaceMember(new WorkspaceMemberId(workspaceId, ownerId), WorkspaceRole.OWNER);
        workspaceMemberRepository.save(owner);
    }

    public void deleteAllMembers(UUID workspaceId) {
        workspaceMemberRepository.deleteByIdWorkspaceId(workspaceId);
    }

    public boolean isMember(UUID workspaceId, UUID userId) {
        return workspaceMemberRepository.existsById(new WorkspaceMemberId(workspaceId, userId));
    }

    private MemberResponse toResponse(WorkspaceMember member) {
        return new MemberResponse(
                member.getId().getWorkspaceId(),
                member.getId().getUserId(),
                member.getRole(),
                member.getJoinedAt()
        );
    }
}
