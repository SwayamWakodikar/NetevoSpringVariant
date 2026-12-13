package com.netevo.spring.workspace.service;

import com.netevo.spring.workspace.dto.WorkspaceRequest;
import com.netevo.spring.workspace.dto.WorkspaceResponse;
import com.netevo.spring.workspace.entity.Workspace;
import com.netevo.spring.workspace.repository.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@Service
public class WorkspaceService {
    private final WorkspaceRepository workspaceRepository;
    public WorkspaceService(WorkspaceRepository workspaceRepository){
        this.workspaceRepository = workspaceRepository;
    }

    public WorkspaceResponse createWorkspace(UUID uuid, WorkspaceRequest request) {
        String name= request.getWorkspaceName().trim();
        if (workspaceRepository.existsByOwnerIdAndName(uuid, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Workspace name already exists");
        }
        Workspace workspace=new Workspace();
        workspace.setName(name);
        workspace.setOwnerId(uuid);
        workspace.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));

        Workspace saved= workspaceRepository.save(workspace);
        return new WorkspaceResponse(
                saved.getId(),
                saved.getName(),
                saved.getOwnerId(),
                saved.getCreatedAt()
        );    }

    public List<WorkspaceResponse> listWorkspaces(UUID userId) {
        throw new UnsupportedOperationException("Not implemented yet");
    }

    public WorkspaceResponse getWorkspace(UUID uuid, UUID id) {
        throw new UnsupportedOperationException("Not implemented yet");
    }


    public WorkspaceResponse renameWorkspace(UUID id) {
        throw new UnsupportedOperationException("Not implemented yet");
    }

    public WorkspaceResponse deleteWorkspace(UUID id) {
        throw new UnsupportedOperationException("Not implemented yet");
    }


}
