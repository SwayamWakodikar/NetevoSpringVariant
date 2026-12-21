package com.netevo.spring.project.service;

import com.netevo.spring.membership.enums.WorkspaceRole;
import com.netevo.spring.membership.service.MembershipService;
import com.netevo.spring.project.dto.ProjectRequest;
import com.netevo.spring.project.dto.ProjectResponse;
import com.netevo.spring.project.entity.Project;
import com.netevo.spring.project.repository.ProjectRepository;
import com.netevo.spring.task.repository.TaskRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final MembershipService membershipService;
    private final TaskRepository taskRepository;

    public ProjectService(ProjectRepository projectRepository,
                          MembershipService membershipService,
                          TaskRepository taskRepository) {
        this.projectRepository = projectRepository;
        this.membershipService = membershipService;
        this.taskRepository = taskRepository;
    }

    @Transactional
    public ProjectResponse createProject(UUID userId, UUID workspaceId, ProjectRequest request) {
        membershipService.requireRole(workspaceId, userId, WorkspaceRole.OWNER, WorkspaceRole.ADMIN);
        String name = request.name().trim();
        if (projectRepository.existsByWorkspaceIdAndName(workspaceId, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Project name already exists");
        }
        Project project = new Project();
        project.setWorkspaceId(workspaceId);
        project.setCreatedBy(userId);
        project.setName(name);
        project.setDescription(request.description());
        Project saved = projectRepository.save(project);
        return toResponse(saved);
    }

    public List<ProjectResponse> listProjects(UUID userId, UUID workspaceId) {
        membershipService.requireRole(workspaceId, userId);
        return projectRepository.findByWorkspaceId(workspaceId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public ProjectResponse getProject(UUID userId, UUID workspaceId, UUID projectId) {
        membershipService.requireRole(workspaceId, userId);
        Project project = findProjectOrThrow(projectId, workspaceId);
        return toResponse(project);
    }

    @Transactional
    public ProjectResponse updateProject(UUID userId, UUID workspaceId, UUID projectId, ProjectRequest request) {
        membershipService.requireRole(workspaceId, userId, WorkspaceRole.OWNER, WorkspaceRole.ADMIN);
        Project project = findProjectOrThrow(projectId, workspaceId);
        String newName = request.name().trim();
        boolean nameChanged = !newName.equals(project.getName());
        if (nameChanged && projectRepository.existsByWorkspaceIdAndName(workspaceId, newName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Project name already exists");
        }
        if (!nameChanged && Objects.equals(request.description(), project.getDescription())) {
            return toResponse(project);
        }
        project.setName(newName);
        project.setDescription(request.description());
        Project saved = projectRepository.save(project);
        return toResponse(saved);
    }

    @Transactional
    public void deleteProject(UUID userId, UUID workspaceId, UUID projectId) {
        membershipService.requireRole(workspaceId, userId, WorkspaceRole.OWNER, WorkspaceRole.ADMIN);
        Project project = findProjectOrThrow(projectId, workspaceId);
        taskRepository.deleteByProjectId(project.getId());
        projectRepository.delete(project);
    }

    private Project findProjectOrThrow(UUID projectId, UUID workspaceId) {
        return projectRepository.findByIdAndWorkspaceId(projectId, workspaceId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private ProjectResponse toResponse(Project p) {
        return new ProjectResponse(
                p.getId(),
                p.getWorkspaceId(),
                p.getCreatedBy(),
                p.getName(),
                p.getDescription(),
                p.getCreatedAt()
        );
    }
}
