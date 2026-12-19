package com.netevo.spring.membership.dto;

import com.netevo.spring.membership.enums.WorkspaceRole;
import jakarta.validation.constraints.NotNull;

public record UpdateMemberRoleRequest(
        @NotNull(message = "Role is required")
        WorkspaceRole role
) {
}
