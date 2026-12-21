package com.netevo.spring.project.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ProjectResponse(
        UUID id,
        UUID workspaceId,
        UUID createdBy,
        String name,
        String description,
        OffsetDateTime createdAt
) {
}
