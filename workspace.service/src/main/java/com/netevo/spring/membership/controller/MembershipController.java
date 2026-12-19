package com.netevo.spring.membership.controller;

import com.netevo.spring.membership.dto.AddMemberRequest;
import com.netevo.spring.membership.dto.MemberResponse;
import com.netevo.spring.membership.dto.UpdateMemberRoleRequest;
import com.netevo.spring.membership.service.MembershipService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/workspace/{workspaceId}/members")
public class MembershipController {

    private final MembershipService membershipService;

    public MembershipController(MembershipService membershipService) {
        this.membershipService = membershipService;
    }

    @GetMapping
    public List<MemberResponse> listMembers(Authentication authentication,
                                            @PathVariable("workspaceId") UUID workspaceId) {
        return membershipService.listMembers(extractUserId(authentication), workspaceId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MemberResponse addMember(Authentication authentication,
                                    @PathVariable("workspaceId") UUID workspaceId,
                                    @Valid @RequestBody AddMemberRequest request) {
        return membershipService.addMember(extractUserId(authentication), workspaceId, request);
    }

    @PatchMapping("/{userId}")
    public MemberResponse updateMemberRole(Authentication authentication,
                                           @PathVariable("workspaceId") UUID workspaceId,
                                           @PathVariable("userId") UUID userId,
                                           @Valid @RequestBody UpdateMemberRoleRequest request) {
        return membershipService.updateMemberRole(extractUserId(authentication), workspaceId, userId, request);
    }

    @DeleteMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(Authentication authentication,
                             @PathVariable("workspaceId") UUID workspaceId,
                             @PathVariable("userId") UUID userId) {
        membershipService.removeMember(extractUserId(authentication), workspaceId, userId);
    }

    private UUID extractUserId(Authentication authentication) {
        Object principal = authentication.getPrincipal();
        if (principal instanceof UUID uuid) {
            return uuid;
        }
        return UUID.fromString(authentication.getName());
    }
}
