package com.netevo.spring.dto;

public class LoginResponse {
    private String token;
    private String token_type;

    public LoginResponse() {
    }

    public LoginResponse(String token, String token_type) {
        this.token = token;
        this.token_type = token_type;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getToken_type() {
        return token_type;
    }

    public void setToken_type(String token_type) {
        this.token_type = token_type;
    }
}
