package com.netevo.spring.dto;

import java.util.UUID;

public class UserRequest {
//    private UUID id;
//    private String email;
//    private String username;
    private String updateEmail;
    private String updateUsername;

    public void setUpdateEmail(String updateEmail) {
        this.updateEmail = updateEmail;
    }

    public void setUpdateUsername(String updateUsername) {
        this.updateUsername = updateUsername;
    }

    public String getUpdateEmail() {
        return updateEmail;
    }

    public String getUpdateUsername() {
        return updateUsername;
    }
    //
//    public void setId(UUID id) {
//        this.id = id;
//    }
//
//    public UUID getId() {
//        return id;
//    }
}
