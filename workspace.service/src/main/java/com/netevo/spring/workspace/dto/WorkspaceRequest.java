package com.netevo.spring.workspace.dto;

import jakarta.validation.constraints.NotBlank;

public class WorkspaceRequest {
    @NotBlank(message = "Workspace name cannot be blank")
    private String workspaceName;

    public void setWorkspaceName(String workspaceName) {
        this.workspaceName = workspaceName;
    }

    public String getWorkspaceName() {
        return workspaceName;
    }
}

