package com.netevo.spring.membership.entity;

import com.netevo.spring.membership.enums.WorkspaceRole;
import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "workspace_members")
public class WorkspaceMember {

    @EmbeddedId
    private WorkspaceMemberId id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private WorkspaceRole role = WorkspaceRole.MEMBER;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private OffsetDateTime joinedAt;

    public WorkspaceMember() {
    }

    public WorkspaceMember(WorkspaceMemberId id, WorkspaceRole role) {
        this.id = id;
        this.role = role != null ? role : WorkspaceRole.MEMBER;
    }

    public WorkspaceMemberId getId() {
        return id;
    }

    public void setId(WorkspaceMemberId id) {
        this.id = id;
    }

    public WorkspaceRole getRole() {
        return role;
    }

    public void setRole(WorkspaceRole role) {
        this.role = role;
    }

    public OffsetDateTime getJoinedAt() {
        return joinedAt;
    }

    public void setJoinedAt(OffsetDateTime joinedAt) {
        this.joinedAt = joinedAt;
    }

    @PrePersist
    void onCreate() {
        if (this.role == null) {
            this.role = WorkspaceRole.MEMBER;
        }
        if (this.joinedAt == null) {
            this.joinedAt = OffsetDateTime.now(ZoneOffset.UTC);
        }
    }
}