package com.netevo.spring.dto;

import jakarta.validation.constraints.NotBlank;

public class RegisterResponse {
    String response;
    public RegisterResponse(String response){
        this.response=response;
    }
    @NotBlank
    private String email;

    @NotBlank
    private String username;


}
