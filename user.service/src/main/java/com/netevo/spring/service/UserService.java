package com.netevo.spring.service;

import com.netevo.spring.dto.UserResponse;
import com.netevo.spring.entity.User;
import com.netevo.spring.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

@Service
public class UserService {
    private final UserRepository userRepository;
    UserService(UserRepository userRepository){
        this.userRepository=userRepository;
    }
    public UserResponse getId(UUID id){
        Optional<User> userOptional=userRepository.findById(id);
        if(userOptional.isPresent()){
            String email=userOptional.get().getEmail();
            String username=userOptional.get().getUsername();
            return new UserResponse(email,username,id);
        }
        else{
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "User not found"
            );
        }
    }
}
