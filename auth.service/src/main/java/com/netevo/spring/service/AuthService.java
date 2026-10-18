package com.netevo.spring.service;

import com.netevo.spring.dto.LoginRequest;
import com.netevo.spring.dto.LoginResponse;
import com.netevo.spring.dto.RegisterRequest;
import com.netevo.spring.dto.RegisterResponse;
import com.netevo.spring.entity.User;
import com.netevo.spring.repository.UserRepository;
//import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCrypt;
//import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
//import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;
//import org.springframework.web.bind.annotation.RequestBody;

import java.util.Optional;
//import io.jsonwebtoken.Jwts;
//@Component
@Service
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService){
        this.userRepository=userRepository;
        this.passwordEncoder=passwordEncoder;
        this.jwtService=jwtService;
    }
    boolean checkEmail(String email){
        return userRepository.existsByEmail(email);
    }
    boolean checkUsername(String username){
        return userRepository.existsByUsername(username);
    }


    //    //The Data type is Register Response because, this register function has to return Register Response to the frontend

    public RegisterResponse register(RegisterRequest registerRequest){
//        try {
//
//        }
        if(checkEmail(registerRequest.getEmail())||checkUsername(registerRequest.getUsername())){
            return new RegisterResponse("Email Duplicate found");
        }

        String hashedpass=passwordEncoder.encode(registerRequest.getPassword());
        User user=new User();
        user.setEmail(registerRequest.getEmail());
        user.setUsername(registerRequest.getUsername());
        user.setPassword(hashedpass);
        userRepository.save(user);

        //jwt token
        String jwttoken=jwtService.generateToken(registerRequest.getUsername());
        return new RegisterResponse(jwttoken);

    }

    //login function
    public LoginResponse login(LoginRequest loginRequest){

//        User user=new User();
//        user.
//        boolean passVerify= BCrypt.checkpw(loginRequest.getPassword(), user.getPassword());
        Optional<User> userOptional = userRepository.findByEmailOrUsername(
                //JSON will give two responses one of email and one of username
                //either
                //email
                loginRequest.getIdentity(),
                //or
                //username
                loginRequest.getIdentity()
        );

        if(userOptional.isPresent()){
            boolean passVerify= BCrypt.checkpw(loginRequest.getPassword(), userOptional.get().getPassword());
            if(passVerify){
                String jwtToken=jwtService.generateToken(userOptional.get().getUsername());
                return new LoginResponse(jwtToken,"Bearer");
            }
            else{
                return new LoginResponse("Wrong Password");
            }
        }
        else{
            return new LoginResponse("User does not exist", "No token generated");
        }

    }

    public LoginResponse validate(LoginRequest loginRequest){
        if(jwtService.validateToken(loginRequest.getToken())){
            //Sliding expiration:- generating a new token to reset the expiration time and improving security
            return new LoginResponse(jwtService.generateToken(loginRequest.getIdentity()),"Bearer");
        }
        else{

            return new LoginResponse("Token not Verified","Invalid");
        }
    }

}
