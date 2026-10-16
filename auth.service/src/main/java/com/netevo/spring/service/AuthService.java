package com.netevo.spring.service;

import com.netevo.spring.dto.RegisterRequest;
import com.netevo.spring.dto.RegisterResponse;
import com.netevo.spring.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RequestBody;

@Component
@Service
public class AuthService {
    private String email;
    private String username;
    private String password;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder){
        this.userRepository=userRepository;
        this.passwordEncoder=passwordEncoder;
    }
    boolean checkEmail(String email){
        return userRepository.existsByEmail(email);
    }

//    //The Data type is Register Response because, this register fucntion has to return Register Repsonse to the frontend

    RegisterResponse register(@RequestBody RegisterRequest registerRequest){
        if(checkEmail(registerRequest.getEmail())){
            return new RegisterResponse("Email Duplicate found");
        }
        registerRequest.setEmail(email);
//        String hashedPassword=passwordEnco;
        return new RegisterResponse("");

    }

}
