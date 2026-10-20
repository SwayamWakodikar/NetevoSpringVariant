package com.netevo.spring.dto;

import java.util.UUID;

public class UserRequest {
    private UUID id;

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getId() {
        return id;
    }
}
