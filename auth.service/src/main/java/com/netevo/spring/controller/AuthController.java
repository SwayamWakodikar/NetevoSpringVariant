package com.netevo.spring.controller;

import com.netevo.spring.dto.LoginRequest;
import com.netevo.spring.dto.LoginResponse;
import com.netevo.spring.dto.RegisterRequest;
import com.netevo.spring.dto.RegisterResponse;
import com.netevo.spring.service.AuthService;
//import org.springframework.stereotype.Component;
import com.netevo.spring.service.JwtService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    //health-Check
    @GetMapping("/health")
    public String helthcheck(){
        return "In Good Condition";
    }
    //main fucntion starts
    private final AuthService authService;
//    private final RegisterResponse registerResponse;
    //Controller injection of authorise ice in controller
private final JwtService jwtService;
    AuthController(AuthService authService, JwtService jwtService){
        this.authService=authService;
        this.jwtService=jwtService;
    }


    @PostMapping("/register")
    public RegisterResponse register(@RequestBody RegisterRequest request){
        return authService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@RequestBody LoginRequest request){
        return authService.login(request);
    }

    @PostMapping("/validate")
        public LoginResponse validate(@RequestBody LoginRequest request){

            return new LoginResponse("jwtService.validateToken(request.getIdentity())");

        }


}
