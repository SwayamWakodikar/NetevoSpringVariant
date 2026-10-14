package com.netevo.spring.dto;

import org.jspecify.annotations.NonNull;

public class LoginRequest {
    @NonNull
    private String identity;//could be email or username;
    @NonNull
    private String password;

    public LoginRequest(){

    }

    public @NonNull String getIdentity() {
        return identity;
    }

    public void setIdentity(@NonNull String identity) {
        this.identity = identity;
    }

    public @NonNull String getPassword() {
        return password;
    }

    public void setPassword(@NonNull String password) {
        this.password = password;
    }
}
