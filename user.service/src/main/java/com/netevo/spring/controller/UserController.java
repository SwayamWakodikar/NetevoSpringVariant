package com.netevo.spring.controller;

//import com.netevo.spring.dto.UserRequest;
import com.netevo.spring.dto.UserRequest;
import com.netevo.spring.dto.UserResponse;
import com.netevo.spring.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
//import org.springframework.security.core.authentication;

import java.util.UUID;

@RestController
@RequestMapping("/api/user")
public class UserController {
    UserService userService;
    UserController(UserService userService){
        this.userService=userService;
    }
    //health-check
    @GetMapping("/health")
    public String health(){
        return "Good Health";
    }
    //get user data by username
    @GetMapping("/by-username/{username}")
    public UserResponse getByUsername(@PathVariable("username") String username){
        return userService.getByUsername(username);
    }
    //get user data by Id
    @GetMapping("/{id}")
    public UserResponse getbyId(@PathVariable("id") UUID id){
        return (userService.getId(id));
    }
    @PutMapping("/me")
    public UserResponse updateMe(Authentication authentication, @Valid @RequestBody UserRequest userRequest) {
        return userService.updateMe(extractUserId(authentication), userRequest);
    }

    @GetMapping("/me")
    public UserResponse getMe(Authentication authentication) {
        return userService.getMe(extractUserId(authentication));
    }

    private UUID extractUserId(Authentication authentication) {
        Object principal = authentication.getPrincipal();
        if (principal instanceof UUID uuid) {
            return uuid;
            }
        return UUID.fromString(authentication.getName());
    }
}
