package com.netevo.spring.service;

import com.netevo.spring.dto.UserRequest;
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
    //get profile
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
    //update by id
    public UserResponse updateById(UUID id, UserRequest request){

        Optional<User> userOptional= userRepository.findById(id);
        if (userOptional.isPresent()) {
            User user = userOptional.get();

            user.setEmail(request.getUpdateEmail());
            user.setUsername(request.getUpdateUsername());
            try {

            } catch (Exception e) {
                throw new RuntimeException(e);
                // IO.println();
            }
            userRepository.save(user);

            return new UserResponse(
                    user.getEmail(),
                    user.getUsername(),
                    user.getId()
            );
        }
        else{
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "User not found"
            );
        }

    }
    //get my profile
    public UserResponse getMe(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "User not found"
                        )
                );

        return new UserResponse(
                user.getEmail(),
                user.getUsername(),
                user.getId()
        );
    }
}
