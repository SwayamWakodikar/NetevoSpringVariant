package com.netevo.spring.workspace.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public class WorkspaceResponse {
    private UUID id;
    private String workspaceName;
    private UUID ownerId;
    private OffsetDateTime createdAt;
    public WorkspaceResponse(UUID id, String workspaceName, UUID ownerId, OffsetDateTime createdAt){
        this.id=id;
        this.createdAt=createdAt;
        this.ownerId=ownerId;
        this.workspaceName=workspaceName;
    }

    public void setWorkspaceName(String workspaceName) {
        this.workspaceName = workspaceName;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public void setOwnerId(UUID ownerId) {
        this.ownerId = ownerId;
    }

    public String getWorkspaceName() {
        return workspaceName;
    }

    public UUID getId() {
        return id;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public UUID getOwnerId() {
        return ownerId;
    }

}
