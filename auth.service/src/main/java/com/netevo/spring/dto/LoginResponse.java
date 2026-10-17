package com.netevo.spring.dto;

//import java.security.Key;

public class LoginResponse {
    String token;
    String token_type;
    String response;
    boolean valid;
    public LoginResponse(String token, String token_type){
        this.token=token;
        this.token_type=token_type;
    }
    public LoginResponse(){
    }
    public LoginResponse(String response){
        this.response=response;
    }
    public LoginResponse(boolean valid, String token ){
        this.valid=valid;
        this.token=token;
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
