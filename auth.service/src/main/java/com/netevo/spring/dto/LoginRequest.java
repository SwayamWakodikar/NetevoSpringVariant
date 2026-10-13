package com.netevo.spring.dto;

import org.jspecify.annotations.NonNull;

public class LoginRequest {
    @NonNull
    private String Identity;//could be email or username;
    @NonNull
    private String password;

    public LoginRequest(){

    }

    public @NonNull String getIdentity() {
        return Identity;
    }

    public void setIdentity(@NonNull String identity) {
        Identity = identity;
    }

    public @NonNull String getPassword() {
        return password;
    }

    public void setPassword(@NonNull String password) {
        this.password = password;
    }
}
