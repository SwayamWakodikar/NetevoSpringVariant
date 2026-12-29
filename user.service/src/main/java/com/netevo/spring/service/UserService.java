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

    UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    // get profile by id
    public UserResponse getId(UUID id) {
        return toUserResponse(findUserById(id));
    }

    // get profile by username
    public UserResponse getByUsername(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "User not found"
                        )
                );
        return toUserResponse(user);
    }

    // update current user's profile
    public UserResponse updateMe(UUID userId, UserRequest request) {
        User user = findUserById(userId);

        Optional<User> emailUser = userRepository.findByEmail(request.getUpdateEmail());
        if (emailUser.isPresent() && !emailUser.get().getId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email already exists"
            );
        }

        Optional<User> usernameUser = userRepository.findByUsername(request.getUpdateUsername());
        if (usernameUser.isPresent() && !usernameUser.get().getId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username already exists"
            );
        }

        user.setEmail(request.getUpdateEmail());
        user.setUsername(request.getUpdateUsername());
        userRepository.save(user);

        return toUserResponse(user);
    }

    // get my profile
    public UserResponse getMe(UUID userId) {
        return toUserResponse(findUserById(userId));
    }

    private User findUserById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "User not found"
                        )
                );
    }

    private UserResponse toUserResponse(User user) {
        return new UserResponse(
                user.getEmail(),
                user.getUsername(),
                user.getId()
        );
    }
}
