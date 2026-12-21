package com.netevo.spring.workspace.controller;

import com.netevo.spring.workspace.dto.WorkspaceRequest;
import com.netevo.spring.workspace.dto.WorkspaceResponse;
import com.netevo.spring.workspace.service.WorkspaceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
//utils
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/workspace")
public class WorkspaceController {
    @GetMapping("/health")
    public String health(){
        return "Working";
    }
    WorkspaceService workspaceService;
    WorkspaceController(WorkspaceService workspaceService){
        this.workspaceService=workspaceService;
    }

    //workspaceResponse return type because the frontend will need response, and workspaceRequest because the @RequestBody deserializes the JSON
    @PostMapping
    public WorkspaceResponse createWorkspace(Authentication authentication, @Valid @RequestBody WorkspaceRequest request){
        return workspaceService.createWorkspace(extractUserId(authentication),request);
    }
    @GetMapping
    public List<WorkspaceResponse> listWorkspace(Authentication authentication) {
        UUID userId = extractUserId(authentication);
        return workspaceService.listWorkspaces(userId);
    }

    @GetMapping("{id}")
    public WorkspaceResponse getWorkspace(Authentication authentication,@PathVariable("id") UUID id){
        return workspaceService.getWorkspace(extractUserId(authentication),id);
    }

    @PutMapping("{id}")
    public WorkspaceResponse renameWorkspace(Authentication authentication,
                                             @PathVariable("id") UUID id,
                                             @Valid @RequestBody WorkspaceRequest request){
        return workspaceService.renameWorkspace(extractUserId(authentication), id, request);
    }

    @DeleteMapping("{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteWorkspace(Authentication authentication, @PathVariable("id") UUID id){
        workspaceService.deleteWorkspace(extractUserId(authentication), id);
    }










    //external fucntions used
    private UUID extractUserId(Authentication authentication) {
        Object principal = authentication.getPrincipal();
        if (principal instanceof UUID uuid) {
            return uuid;
        }
        return UUID.fromString(authentication.getName());
    }
}
