package com.netevo.spring.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProjectRequest(
        @NotBlank(message = "Project name cannot be blank")
        @Size(max = 100, message = "Project name must be at most 100 characters")
        String name,
        @Size(max = 500, message = "Project description must be at most 500 characters")
        String description
) {
}
