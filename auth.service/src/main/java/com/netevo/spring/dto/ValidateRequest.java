package com.netevo.spring.dto;

import jakarta.validation.constraints.NotBlank;

public class ValidateRequest {
    @NotBlank(message = "Token cannot be blank")
    private String token;

    public ValidateRequest() {
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }
}
