package com.netevo.spring.dto;

import jakarta.validation.constraints.NotBlank;
import org.jspecify.annotations.NonNull;

public class LoginRequest {
    @NotBlank
    private String identity;//could be email or username;
    @NotBlank
    private String password;

    public LoginRequest(){

    }

    public @NotBlank String getIdentity() {
        return identity;
    }

    public void setIdentity(@NotBlank String identity) {
        this.identity = identity;
    }

    public @NotBlank String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }
}
