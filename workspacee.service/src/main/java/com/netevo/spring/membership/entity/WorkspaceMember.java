package com.netevo.spring.membership.entity;

import com.netevo.spring.membership.enums.WorkspaceRole;
import jakarta.persistence.*;

import java.time.OffsetDateTime;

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

    @PrePersist
    void onCreate() {
        if (this.role == null) {
            this.role = WorkspaceRole.MEMBER;
        }
        if (this.joinedAt == null) {
            this.joinedAt = OffsetDateTime.now();
        }
    }
}