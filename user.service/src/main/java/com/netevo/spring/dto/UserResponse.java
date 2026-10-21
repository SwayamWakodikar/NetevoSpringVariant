package com.netevo.spring.dto;

import java.util.UUID;

public class UserResponse {
    private UUID id;
    private String email;
    private String username;
    private String response;
    public UserResponse(String email, String username, UUID id) {
        this.email=email;
        this.username=username;
        this.id=id;
    }
    public UserResponse(String response){
        this.response=response;
    }
    public void setId(UUID id) {
        this.id = id;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public UUID getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

}
