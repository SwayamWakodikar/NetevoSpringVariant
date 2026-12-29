package com.netevo.spring.task.controller;

import com.netevo.spring.task.dto.CreateTaskRequest;
import com.netevo.spring.task.dto.TaskResponse;
import com.netevo.spring.task.dto.UpdateTaskRequest;
import com.netevo.spring.task.dto.UpdateTaskStatusRequest;
import com.netevo.spring.task.enums.TaskStatus;
import com.netevo.spring.task.service.TaskService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/workspace/{workspaceId}/projects/{projectId}/tasks")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse createTask(Authentication authentication,
                                   @PathVariable("workspaceId") UUID workspaceId,
                                   @PathVariable("projectId") UUID projectId,
                                   @Valid @RequestBody CreateTaskRequest request) {
        return taskService.createTask(extractUserId(authentication), workspaceId, projectId, request);
    }

    @GetMapping
    public List<TaskResponse> listTasks(Authentication authentication,
                                        @PathVariable("workspaceId") UUID workspaceId,
                                        @PathVariable("projectId") UUID projectId,
                                        @RequestParam(name = "status", required = false) TaskStatus status,
                                        @RequestParam(name = "assignedTo", required = false) UUID assignedTo) {
        return taskService.listTasks(extractUserId(authentication), workspaceId, projectId, status, assignedTo);
    }

    @GetMapping("/{taskId}")
    public TaskResponse getTask(Authentication authentication,
                                @PathVariable("workspaceId") UUID workspaceId,
                                @PathVariable("projectId") UUID projectId,
                                @PathVariable("taskId") UUID taskId) {
        return taskService.getTask(extractUserId(authentication), workspaceId, projectId, taskId);
    }

    @PutMapping("/{taskId}")
    public TaskResponse updateTask(Authentication authentication,
                                   @PathVariable("workspaceId") UUID workspaceId,
                                   @PathVariable("projectId") UUID projectId,
                                   @PathVariable("taskId") UUID taskId,
                                   @Valid @RequestBody UpdateTaskRequest request) {
        return taskService.updateTask(extractUserId(authentication), workspaceId, projectId, taskId, request);
    }

    @PatchMapping("/{taskId}/status")
    public TaskResponse updateTaskStatus(Authentication authentication,
                                         @PathVariable("workspaceId") UUID workspaceId,
                                         @PathVariable("projectId") UUID projectId,
                                         @PathVariable("taskId") UUID taskId,
                                         @Valid @RequestBody UpdateTaskStatusRequest request) {
        return taskService.updateTaskStatus(extractUserId(authentication), workspaceId, projectId, taskId, request);
    }

    @DeleteMapping("/{taskId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTask(Authentication authentication,
                           @PathVariable("workspaceId") UUID workspaceId,
                           @PathVariable("projectId") UUID projectId,
                           @PathVariable("taskId") UUID taskId) {
        taskService.deleteTask(extractUserId(authentication), workspaceId, projectId, taskId);
    }

    private UUID extractUserId(Authentication authentication) {
        Object principal = authentication.getPrincipal();
        if (principal instanceof UUID uuid) {
            return uuid;
        }
        return UUID.fromString(authentication.getName());
    }
}
