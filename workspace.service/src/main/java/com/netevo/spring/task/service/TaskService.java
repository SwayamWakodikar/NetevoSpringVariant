package com.netevo.spring.task.service;

import com.netevo.spring.membership.entity.WorkspaceMember;
import com.netevo.spring.membership.enums.WorkspaceRole;
import com.netevo.spring.membership.service.MembershipService;
import com.netevo.spring.project.repository.ProjectRepository;
import com.netevo.spring.task.dto.CreateTaskRequest;
import com.netevo.spring.task.dto.TaskResponse;
import com.netevo.spring.task.dto.UpdateTaskRequest;
import com.netevo.spring.task.dto.UpdateTaskStatusRequest;
import com.netevo.spring.task.entity.Task;
import com.netevo.spring.task.enums.TaskPriority;
import com.netevo.spring.task.enums.TaskStatus;
import com.netevo.spring.task.repository.TaskRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@Service
public class TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final MembershipService membershipService;

    public TaskService(TaskRepository taskRepository,
                       ProjectRepository projectRepository,
                       MembershipService membershipService) {
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.membershipService = membershipService;
    }

    @Transactional
    public TaskResponse createTask(UUID userId, UUID workspaceId, UUID projectId, CreateTaskRequest request) {
        membershipService.requireRole(workspaceId, userId);
        verifyProjectInWorkspace(projectId, workspaceId);
        validateAssignee(workspaceId, request.assignedTo());

        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        Task task = new Task();
        task.setProjectId(projectId);
        task.setCreatedBy(userId);
        task.setAssignedTo(request.assignedTo());
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setStatus(TaskStatus.TODO);
        task.setPriority(request.priority() != null ? request.priority() : TaskPriority.MEDIUM);
        task.setDueDate(request.dueDate());
        task.setCreatedAt(now);
        task.setUpdatedAt(now);

        Task saved = taskRepository.save(task);
        return toResponse(saved);
    }

    public List<TaskResponse> listTasks(UUID userId,
                                        UUID workspaceId,
                                        UUID projectId,
                                        TaskStatus status,
                                        UUID assignedTo) {
        membershipService.requireRole(workspaceId, userId);
        verifyProjectInWorkspace(projectId, workspaceId);

        List<Task> tasks;
        if (status != null && assignedTo != null) {
            tasks = taskRepository.findByProjectIdAndStatusAndAssignedTo(projectId, status, assignedTo);
        } else if (status != null) {
            tasks = taskRepository.findByProjectIdAndStatus(projectId, status);
        } else if (assignedTo != null) {
            tasks = taskRepository.findByProjectIdAndAssignedTo(projectId, assignedTo);
        } else {
            tasks = taskRepository.findByProjectId(projectId);
        }

        return tasks.stream()
                .map(this::toResponse)
                .toList();
    }

    public TaskResponse getTask(UUID userId, UUID workspaceId, UUID projectId, UUID taskId) {
        membershipService.requireRole(workspaceId, userId);
        verifyProjectInWorkspace(projectId, workspaceId);
        Task task = findTaskOrThrow(taskId, projectId);
        return toResponse(task);
    }

    @Transactional
    public TaskResponse updateTask(UUID userId,
                                   UUID workspaceId,
                                   UUID projectId,
                                   UUID taskId,
                                   UpdateTaskRequest request) {
        membershipService.requireRole(workspaceId, userId);
        verifyProjectInWorkspace(projectId, workspaceId);
        Task task = findTaskOrThrow(taskId, projectId);

        if (request.title() != null) {
            String trimmedTitle = request.title().trim();
            if (trimmedTitle.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Task title cannot be blank");
            }
            task.setTitle(trimmedTitle);
        }
        if (request.description() != null) {
            task.setDescription(request.description());
        }
        if (request.priority() != null) {
            task.setPriority(request.priority());
        }
        if (request.status() != null && !request.status().equals(task.getStatus())) {
            requireAssignee(task, userId);
            task.setStatus(request.status());
        }
        if (request.dueDate() != null) {
            task.setDueDate(request.dueDate());
        }
        if (request.assignedTo() != null) {
            validateAssignee(workspaceId, request.assignedTo());
            task.setAssignedTo(request.assignedTo());
        }

        task.setUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        Task saved = taskRepository.save(task);
        return toResponse(saved);
    }

    @Transactional
    public TaskResponse updateTaskStatus(UUID userId,
                                         UUID workspaceId,
                                         UUID projectId,
                                         UUID taskId,
                                         UpdateTaskStatusRequest request) {
        membershipService.requireRole(workspaceId, userId);
        verifyProjectInWorkspace(projectId, workspaceId);
        Task task = findTaskOrThrow(taskId, projectId);
        requireAssignee(task, userId);

        task.setStatus(request.status());
        task.setUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        Task saved = taskRepository.save(task);
        return toResponse(saved);
    }

    @Transactional
    public void deleteTask(UUID userId, UUID workspaceId, UUID projectId, UUID taskId) {
        WorkspaceMember caller = membershipService.requireRole(workspaceId, userId);
        verifyProjectInWorkspace(projectId, workspaceId);
        Task task = findTaskOrThrow(taskId, projectId);

        boolean canDelete = caller.getRole() == WorkspaceRole.OWNER
                || caller.getRole() == WorkspaceRole.ADMIN
                || task.getCreatedBy().equals(userId);
        if (!canDelete) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You do not have permission to delete this task");
        }

        taskRepository.delete(task);
    }

    private void verifyProjectInWorkspace(UUID projectId, UUID workspaceId) {
        projectRepository.findByIdAndWorkspaceId(projectId, workspaceId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private Task findTaskOrThrow(UUID taskId, UUID projectId) {
        return taskRepository.findByIdAndProjectId(taskId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found"));
    }

    private void validateAssignee(UUID workspaceId, UUID assignedTo) {
        if (assignedTo != null && !membershipService.isMember(workspaceId, assignedTo)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Assignee must be a member of this workspace");
        }
    }

    private void requireAssignee(Task task, UUID userId) {
        if (task.getAssignedTo() == null || !task.getAssignedTo().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the assigned member can update this task's status");
        }
    }

    private TaskResponse toResponse(Task task) {
        return new TaskResponse(
                task.getId(),
                task.getProjectId(),
                task.getAssignedTo(),
                task.getCreatedBy(),
                task.getTitle(),
                task.getDescription(),
                task.getStatus(),
                task.getPriority(),
                task.getDueDate(),
                task.getCreatedAt(),
                task.getUpdatedAt()
        );
    }
}
