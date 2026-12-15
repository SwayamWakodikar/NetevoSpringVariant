package com.netevo.spring.workspace.service;

import com.netevo.spring.workspace.dto.WorkspaceRequest;
import com.netevo.spring.workspace.dto.WorkspaceResponse;
import com.netevo.spring.workspace.entity.Workspace;
import com.netevo.spring.workspace.repository.WorkspaceRepository;
import jakarta.validation.Valid;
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

    private WorkspaceResponse toResponse(Workspace w) {
        return new WorkspaceResponse(
                w.getId(),
                w.getName(),
                w.getOwnerId(),
                w.getCreatedAt()
        );
    }

    private Workspace findOwnedWorkspace(UUID userId, UUID id) {
        Workspace workspace = workspaceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workspace not found"));

        if (!workspace.getOwnerId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this workspace");
        }
        return workspace;
    }

    public List<WorkspaceResponse> listWorkspaces(UUID userId) {
        return workspaceRepository.findByOwnerId(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public WorkspaceResponse getWorkspace(UUID userId, UUID id) {
        return toResponse(findOwnedWorkspace(userId, id));
    }
    public WorkspaceResponse renameWorkspace(@Valid WorkspaceRequest request) {
        String rename=request.getWorkspaceName();

        throw new UnsupportedOperationException("Not implemented yet");

    }
    public void deleteWorkspace(UUID userId, UUID id) {
        // 404 if it doesn't exist, 403 if the caller isn't the owner
        Workspace workspace = findOwnedWorkspace(userId, id);
        workspaceRepository.delete(workspace);
    }
}
