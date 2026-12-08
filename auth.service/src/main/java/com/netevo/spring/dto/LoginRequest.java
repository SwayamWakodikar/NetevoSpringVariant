package com.netevo.spring.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class LoginRequest {
    @NotBlank(message = "Identity cannot be blank")
    @Size(max = 254, message = "Identity must not exceed 254 characters")
    private String identity; // could be email or username

    @NotBlank(message = "Password cannot be blank")
    @Size(max = 72, message = "Password must not exceed 72 characters")
    private String password;

    public LoginRequest() {
    }

    public String getIdentity() {
        return identity;
    }

    public void setIdentity(String identity) {
        this.identity = identity;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }
}
