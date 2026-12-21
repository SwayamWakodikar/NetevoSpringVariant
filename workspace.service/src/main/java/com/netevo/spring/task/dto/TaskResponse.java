package com.netevo.spring.task.dto;

import com.netevo.spring.task.enums.TaskPriority;
import com.netevo.spring.task.enums.TaskStatus;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record TaskResponse(
        UUID id,
        UUID projectId,
        UUID assignedTo,
        UUID createdBy,
        String title,
        String description,
        TaskStatus status,
        TaskPriority priority,
        LocalDate dueDate,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
}
