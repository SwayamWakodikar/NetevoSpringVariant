package com.netevo.spring.controller;

import com.netevo.spring.dto.RegisterRequest;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    @PostMapping("/register")
    public String register(@RequestBody RegisterRequest request){
        String email=request.getEmail();
        String username=request.getUsername();
        String password=request.getPassword();
        return email+" "+username+" "+password;
    }

}
