package com.netevo.spring.dto;

import jakarta.validation.constraints.NotBlank;

public class RegisterResponse {
    @NotBlank
    private String identityResponse;

    @NotBlank
    private String hashedResponse;

    public void setHashedResponse(String hashedResponse) {
        this.hashedResponse = hashedResponse;
    }

    public void setIdentityResponse(String identityResponse) {
        this.identityResponse = identityResponse;
    }
}
