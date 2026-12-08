package com.netevo.spring.controller;

import com.netevo.spring.dto.LoginRequest;
import com.netevo.spring.dto.LoginResponse;
import com.netevo.spring.dto.RegisterRequest;
import com.netevo.spring.dto.RegisterResponse;
import com.netevo.spring.dto.ValidateRequest;
import com.netevo.spring.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    //health-Check

    @GetMapping("/health")
    public String healthcheck(){
        return "In Good Condition";
    }

    //main function starts

    private final AuthService authService;

    //private final RegisterResponse registerResponse;
    //Controller injection of authorize ice in controller

    AuthController(AuthService authService){
        this.authService=authService;
//        this.jwtService=jwtService;
    }


    @PostMapping("/register")
    public RegisterResponse register(@Valid @RequestBody RegisterRequest request){
        return authService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request){
        return authService.login(request);
    }

    @PostMapping("/validate")
    public LoginResponse validate(@Valid @RequestBody ValidateRequest request){
        return authService.validate(request);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody ValidateRequest request) {
        authService.logout(request);
        return ResponseEntity.noContent().build();
    }
}
