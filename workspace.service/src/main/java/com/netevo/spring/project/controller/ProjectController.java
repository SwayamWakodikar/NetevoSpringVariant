package com.netevo.spring.project.controller;

import com.netevo.spring.project.dto.ProjectRequest;
import com.netevo.spring.project.dto.ProjectResponse;
import com.netevo.spring.project.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/workspace/{workspaceId}/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse createProject(Authentication authentication,
                                         @PathVariable("workspaceId") UUID workspaceId,
                                         @Valid @RequestBody ProjectRequest request) {
        return projectService.createProject(extractUserId(authentication), workspaceId, request);
    }

    @GetMapping
    public List<ProjectResponse> listProjects(Authentication authentication,
                                              @PathVariable("workspaceId") UUID workspaceId) {
        return projectService.listProjects(extractUserId(authentication), workspaceId);
    }

    @GetMapping("/{projectId}")
    public ProjectResponse getProject(Authentication authentication,
                                      @PathVariable("workspaceId") UUID workspaceId,
                                      @PathVariable("projectId") UUID projectId) {
        return projectService.getProject(extractUserId(authentication), workspaceId, projectId);
    }

    @PutMapping("/{projectId}")
    public ProjectResponse updateProject(Authentication authentication,
                                         @PathVariable("workspaceId") UUID workspaceId,
                                         @PathVariable("projectId") UUID projectId,
                                         @Valid @RequestBody ProjectRequest request) {
        return projectService.updateProject(extractUserId(authentication), workspaceId, projectId, request);
    }

    @DeleteMapping("/{projectId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProject(Authentication authentication,
                              @PathVariable("workspaceId") UUID workspaceId,
                              @PathVariable("projectId") UUID projectId) {
        projectService.deleteProject(extractUserId(authentication), workspaceId, projectId);
    }

    private UUID extractUserId(Authentication authentication) {
        Object principal = authentication.getPrincipal();
        if (principal instanceof UUID uuid) {
            return uuid;
        }
        return UUID.fromString(authentication.getName());
    }
}
