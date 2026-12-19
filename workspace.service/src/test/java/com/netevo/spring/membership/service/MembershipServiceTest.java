package com.netevo.spring.membership.service;

import com.netevo.spring.membership.dto.AddMemberRequest;
import com.netevo.spring.membership.dto.MemberResponse;
import com.netevo.spring.membership.dto.UpdateMemberRoleRequest;
import com.netevo.spring.membership.entity.WorkspaceMember;
import com.netevo.spring.membership.entity.WorkspaceMemberId;
import com.netevo.spring.membership.enums.WorkspaceRole;
import com.netevo.spring.membership.repository.WorkspaceMemberRepository;
import com.netevo.spring.workspace.repository.WorkspaceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MembershipServiceTest {

    @Mock
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Mock
    private WorkspaceRepository workspaceRepository;

    @InjectMocks
    private MembershipService membershipService;

    private final UUID workspaceId = UUID.randomUUID();
    private final UUID ownerId = UUID.randomUUID();
    private final UUID adminId = UUID.randomUUID();
    private final UUID memberId = UUID.randomUUID();
    private final UUID otherUserId = UUID.randomUUID();

    private WorkspaceMember member(UUID userId, WorkspaceRole role) {
        WorkspaceMember wm = new WorkspaceMember(new WorkspaceMemberId(workspaceId, userId), role);
        wm.setJoinedAt(OffsetDateTime.now(ZoneOffset.UTC));
        return wm;
    }

    // --- requireRole ---

    @Test
    void requireRole_workspaceMissing_throws404() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.requireRole(workspaceId, memberId));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void requireRole_nonMember_throws403() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.requireRole(workspaceId, otherUserId));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void requireRole_disallowedRole_throws403() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, memberId)))
                .thenReturn(Optional.of(member(memberId, WorkspaceRole.MEMBER)));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.requireRole(workspaceId, memberId, WorkspaceRole.OWNER, WorkspaceRole.ADMIN));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void requireRole_allowedRole_returnsMember() {
        WorkspaceMember owner = member(ownerId, WorkspaceRole.OWNER);
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(owner));

        WorkspaceMember result = membershipService.requireRole(workspaceId, ownerId, WorkspaceRole.OWNER);

        assertEquals(owner, result);
    }

    // --- listMembers ---

    @Test
    void listMembers_anyMember_returnsMembers() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, memberId)))
                .thenReturn(Optional.of(member(memberId, WorkspaceRole.MEMBER)));
        when(workspaceMemberRepository.findByIdWorkspaceId(workspaceId))
                .thenReturn(List.of(member(ownerId, WorkspaceRole.OWNER), member(memberId, WorkspaceRole.MEMBER)));

        List<MemberResponse> result = membershipService.listMembers(memberId, workspaceId);

        assertEquals(2, result.size());
    }

    @Test
    void listMembers_nonMember_throws403() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.listMembers(otherUserId, workspaceId));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    // --- addMember ---

    @Test
    void addMember_ownerAddsDefaultMember_succeeds() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.existsById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(false);
        when(workspaceMemberRepository.saveAndFlush(any(WorkspaceMember.class)))
                .thenAnswer(inv -> {
                    WorkspaceMember saved = inv.getArgument(0);
                    saved.setJoinedAt(OffsetDateTime.now(ZoneOffset.UTC));
                    return saved;
                });

        MemberResponse response = membershipService.addMember(ownerId, workspaceId,
                new AddMemberRequest(otherUserId, null));

        assertEquals(workspaceId, response.workspaceId());
        assertEquals(otherUserId, response.userId());
        assertEquals(WorkspaceRole.MEMBER, response.role());
    }

    @Test
    void addMember_ownerAddsAdmin_succeeds() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.existsById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(false);
        when(workspaceMemberRepository.saveAndFlush(any(WorkspaceMember.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        MemberResponse response = membershipService.addMember(ownerId, workspaceId,
                new AddMemberRequest(otherUserId, WorkspaceRole.ADMIN));

        assertEquals(WorkspaceRole.ADMIN, response.role());
    }

    @Test
    void addMember_asOwner_throws400() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.addMember(ownerId, workspaceId,
                        new AddMemberRequest(otherUserId, WorkspaceRole.OWNER)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(workspaceMemberRepository, never()).saveAndFlush(any());
    }

    @Test
    void addMember_adminAddsAdmin_throws403() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, adminId)))
                .thenReturn(Optional.of(member(adminId, WorkspaceRole.ADMIN)));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.addMember(adminId, workspaceId,
                        new AddMemberRequest(otherUserId, WorkspaceRole.ADMIN)));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(workspaceMemberRepository, never()).saveAndFlush(any());
    }

    @Test
    void addMember_duplicate_throws409() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.existsById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.addMember(ownerId, workspaceId,
                        new AddMemberRequest(otherUserId, WorkspaceRole.MEMBER)));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(workspaceMemberRepository, never()).saveAndFlush(any());
    }

    @Test
    void addMember_nonExistentUser_throws404() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.existsById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(false);
        when(workspaceMemberRepository.saveAndFlush(any(WorkspaceMember.class)))
                .thenThrow(new DataIntegrityViolationException("FK violation"));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.addMember(ownerId, workspaceId,
                        new AddMemberRequest(otherUserId, WorkspaceRole.MEMBER)));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    // --- updateMemberRole ---

    @Test
    void updateMemberRole_ownerPromotesMember_succeeds() {
        WorkspaceMember target = member(memberId, WorkspaceRole.MEMBER);
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, memberId)))
                .thenReturn(Optional.of(target));
        when(workspaceMemberRepository.save(target)).thenReturn(target);

        MemberResponse response = membershipService.updateMemberRole(ownerId, workspaceId, memberId,
                new UpdateMemberRoleRequest(WorkspaceRole.ADMIN));

        assertEquals(WorkspaceRole.ADMIN, response.role());
    }

    @Test
    void updateMemberRole_nonOwner_throws403() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, adminId)))
                .thenReturn(Optional.of(member(adminId, WorkspaceRole.ADMIN)));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.updateMemberRole(adminId, workspaceId, memberId,
                        new UpdateMemberRoleRequest(WorkspaceRole.ADMIN)));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void updateMemberRole_targetMissing_throws404() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.updateMemberRole(ownerId, workspaceId, otherUserId,
                        new UpdateMemberRoleRequest(WorkspaceRole.ADMIN)));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void updateMemberRole_demoteLastOwner_throws409() {
        WorkspaceMember owner = member(ownerId, WorkspaceRole.OWNER);
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(owner));
        when(workspaceMemberRepository.countByIdWorkspaceIdAndRole(workspaceId, WorkspaceRole.OWNER))
                .thenReturn(1L);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.updateMemberRole(ownerId, workspaceId, ownerId,
                        new UpdateMemberRoleRequest(WorkspaceRole.ADMIN)));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(workspaceMemberRepository, never()).save(any());
    }

    // --- removeMember ---

    @Test
    void removeMember_memberLeavesSelf_succeeds() {
        WorkspaceMember self = member(memberId, WorkspaceRole.MEMBER);
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, memberId)))
                .thenReturn(Optional.of(self));

        membershipService.removeMember(memberId, workspaceId, memberId);

        verify(workspaceMemberRepository).delete(self);
    }

    @Test
    void removeMember_lastOwnerLeaves_throws409() {
        WorkspaceMember owner = member(ownerId, WorkspaceRole.OWNER);
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(owner));
        when(workspaceMemberRepository.countByIdWorkspaceIdAndRole(workspaceId, WorkspaceRole.OWNER))
                .thenReturn(1L);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.removeMember(ownerId, workspaceId, ownerId));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(workspaceMemberRepository, never()).delete(any());
    }

    @Test
    void removeMember_adminRemovesOwner_throws403() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, adminId)))
                .thenReturn(Optional.of(member(adminId, WorkspaceRole.ADMIN)));
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.removeMember(adminId, workspaceId, ownerId));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(workspaceMemberRepository, never()).delete(any());
    }

    @Test
    void removeMember_ownerRemovesMember_succeeds() {
        WorkspaceMember target = member(memberId, WorkspaceRole.MEMBER);
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, memberId)))
                .thenReturn(Optional.of(target));

        membershipService.removeMember(ownerId, workspaceId, memberId);

        verify(workspaceMemberRepository).delete(target);
    }

    @Test
    void removeMember_targetMissing_throws404() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, ownerId)))
                .thenReturn(Optional.of(member(ownerId, WorkspaceRole.OWNER)));
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, otherUserId)))
                .thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.removeMember(ownerId, workspaceId, otherUserId));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void removeMember_memberRemovesOther_throws403() {
        when(workspaceRepository.existsById(workspaceId)).thenReturn(true);
        when(workspaceMemberRepository.findById(new WorkspaceMemberId(workspaceId, memberId)))
                .thenReturn(Optional.of(member(memberId, WorkspaceRole.MEMBER)));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> membershipService.removeMember(memberId, workspaceId, otherUserId));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }
}
