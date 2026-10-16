package com.netevo.spring.controller;

import com.netevo.spring.dto.RegisterRequest;
import com.netevo.spring.service.AuthService;
import org.springframework.stereotype.Component;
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
    //Controller injection of authorise ice in controller
    AuthController(AuthService authService){
        this.authService=authService;
    }
    @PostMapping("/register")
    public String register(@RequestBody RegisterRequest request){

        return "";
    }

}
