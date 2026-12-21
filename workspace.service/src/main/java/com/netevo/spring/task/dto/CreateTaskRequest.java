package com.netevo.spring.task.dto;

import com.netevo.spring.task.enums.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record CreateTaskRequest(
        @NotBlank(message = "Task title cannot be blank")
        @Size(max = 200, message = "Task title must be at most 200 characters")
        String title,
        @Size(max = 2000, message = "Task description must be at most 2000 characters")
        String description,
        TaskPriority priority,
        LocalDate dueDate,
        UUID assignedTo
) {
}
