package com.netevo.spring.membership.dto;

import com.netevo.spring.membership.enums.WorkspaceRole;

import java.time.OffsetDateTime;
import java.util.UUID;

public record MemberResponse(
        UUID workspaceId,
        UUID userId,
        WorkspaceRole role,
        OffsetDateTime joinedAt
) {
}
