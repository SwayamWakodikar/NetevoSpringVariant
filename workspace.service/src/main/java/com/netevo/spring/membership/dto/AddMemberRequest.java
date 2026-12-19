package com.netevo.spring.membership.dto;

import com.netevo.spring.membership.enums.WorkspaceRole;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record AddMemberRequest(
        @NotNull(message = "User ID is required")
        UUID userId,
        WorkspaceRole role
) {
}
