package com.netevo.spring.workspace.service;

import com.netevo.spring.workspace.dto.WorkspaceRequest;
import com.netevo.spring.workspace.dto.WorkspaceResponse;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class WorkspaceService {
    public WorkspaceService(){

    }

    public WorkspaceResponse createWorkspace(UUID uuid, WorkspaceRequest request) {

    }

    public List<WorkspaceResponse> listWorkspaces(UUID userId) {
    }

    public WorkspaceResponse getWorkspace(UUID uuid, UUID id) {
    }

    public WorkspaceResponse renameWorkspace(UUID id) {
    }

    public WorkspaceResponse deleteWorkspace(UUID id) {
    }


}
