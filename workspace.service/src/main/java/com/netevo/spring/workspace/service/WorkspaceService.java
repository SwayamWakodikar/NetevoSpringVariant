package com.netevo.spring.workspace.service;

import com.netevo.spring.membership.enums.WorkspaceRole;
import com.netevo.spring.membership.service.MembershipService;
import com.netevo.spring.project.entity.Project;
import com.netevo.spring.project.repository.ProjectRepository;
import com.netevo.spring.task.repository.TaskRepository;
import com.netevo.spring.workspace.dto.WorkspaceRequest;
import com.netevo.spring.workspace.dto.WorkspaceResponse;
import com.netevo.spring.workspace.entity.Workspace;
import com.netevo.spring.workspace.repository.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@Service
public class WorkspaceService {
    private final WorkspaceRepository workspaceRepository;
    private final MembershipService membershipService;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;

    public WorkspaceService(WorkspaceRepository workspaceRepository,
                            MembershipService membershipService,
                            ProjectRepository projectRepository,
                            TaskRepository taskRepository) {
        this.workspaceRepository = workspaceRepository;
        this.membershipService = membershipService;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
    }

    @Transactional
    public WorkspaceResponse createWorkspace(UUID uuid, WorkspaceRequest request) {
        String name= request.getWorkspaceName().trim();
        if (workspaceRepository.existsByOwnerIdAndName(uuid, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Workspace name already exists");
        }
        Workspace workspace=new Workspace();
        workspace.setName(name);
        workspace.setOwnerId(uuid);
        workspace.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));

        Workspace saved = workspaceRepository.save(workspace);
        // Save the creator as OWNER in the same transaction so both rows succeed or roll back together.
        membershipService.addOwnerMember(saved.getId(), uuid);
        return toResponse(saved);
    }

    private WorkspaceResponse toResponse(Workspace w) {
        return new WorkspaceResponse(
                w.getId(),
                w.getName(),
                w.getOwnerId(),
                w.getCreatedAt()
        );
    }

    public List<WorkspaceResponse> listWorkspaces(UUID userId) {
        return workspaceRepository.findAllByMemberUserId(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public WorkspaceResponse getWorkspace(UUID userId, UUID id) {
        membershipService.requireRole(id, userId);
        Workspace workspace = workspaceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workspace not found"));
        return toResponse(workspace);
    }
    @Transactional
    public WorkspaceResponse renameWorkspace(UUID userId, UUID id, WorkspaceRequest request) {
        membershipService.requireRole(id, userId, WorkspaceRole.OWNER, WorkspaceRole.ADMIN);
        Workspace workspace = workspaceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workspace not found"));
        String newName = request.getWorkspaceName().trim();
        if (newName.equals(workspace.getName())) {
            return toResponse(workspace);
        }
        if (workspaceRepository.existsByOwnerIdAndName(workspace.getOwnerId(), newName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Workspace name already exists");
        }
        workspace.setName(newName);
        Workspace saved = workspaceRepository.save(workspace);
        return toResponse(saved);
    }
    @Transactional
    public void deleteWorkspace(UUID userId, UUID id) {
        // 404 if it doesn't exist, 403 if the caller isn't an OWNER
        membershipService.requireRole(id, userId, WorkspaceRole.OWNER);
        // Delete in FK-safe order: tasks -> projects -> members -> workspace.
        List<Project> projects = projectRepository.findByWorkspaceId(id);
        for (Project project : projects) {
            taskRepository.deleteByProjectId(project.getId());
        }
        projectRepository.deleteAll(projects);
        membershipService.deleteAllMembers(id);
        workspaceRepository.deleteById(id);
    }
}
