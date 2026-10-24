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
    //get user data by Id
    @GetMapping("/{id}")
    public UserResponse getbyId(@PathVariable("id") UUID id){
        return (userService.getId(id));
    }
    @PutMapping("/{id}")
    public UserResponse updateById(@PathVariable("id") UUID id, @Valid @RequestBody UserRequest userRequest){
        return userService.updateById(id, userRequest);
    }
    @GetMapping("/me")
    public UserResponse getMe(Authentication authentication){
        UUID id= UUID.fromString(authentication.getName());
        return userService.getMe(id);
    }




}
