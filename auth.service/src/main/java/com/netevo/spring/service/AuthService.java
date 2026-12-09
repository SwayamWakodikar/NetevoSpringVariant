package com.netevo.spring.service;

import com.netevo.spring.dto.LoginRequest;
import com.netevo.spring.dto.LoginResponse;
import com.netevo.spring.dto.RegisterRequest;
import com.netevo.spring.dto.RegisterResponse;
import com.netevo.spring.dto.ValidateRequest;
import com.netevo.spring.entity.User;
import com.netevo.spring.exception.DuplicateResourceException;
import com.netevo.spring.exception.InvalidCredentialsException;
import com.netevo.spring.exception.InvalidTokenException;
import com.netevo.spring.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

//@Component
@Service
public class AuthService {
    private static final String INVALID_CREDENTIALS_MESSAGE = "Invalid credentials";
    private static final String INVALID_TOKEN_MESSAGE = "Invalid or expired token";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    boolean checkEmail(String email) {
        return userRepository.existsByEmail(email);
    }

    boolean checkUsername(String username) {
        return userRepository.existsByUsername(username);
    }

    // The Data type is Register Response because, this register function has to return Register Response to the frontend
    public RegisterResponse register(RegisterRequest registerRequest) {
        if (checkEmail(registerRequest.getEmail())) {
            throw new DuplicateResourceException("Email already exists");
        }
        if (checkUsername(registerRequest.getUsername())) {
            throw new DuplicateResourceException("Username already exists");
        }

        String hashedpass = passwordEncoder.encode(registerRequest.getPassword());

        // Creating entity to communicate with DB
        // this entity will store data as object values and userRepository will use this for operations in DB
        User user = new User();

        // setting values
        user.setEmail(registerRequest.getEmail());
        user.setUsername(registerRequest.getUsername());
        user.setPassword(hashedpass);

        // saving values in DB
        User savedUser = userRepository.save(user);

        // jwt token
        String jwttoken = jwtService.generateToken(savedUser.getId(), savedUser.getUsername());
        return new RegisterResponse(jwttoken);
    }

    // login function
    public LoginResponse login(LoginRequest loginRequest) {
        User user = userRepository.findByEmailOrUsername(
                        loginRequest.getIdentity(),
                        loginRequest.getIdentity()
                )
                .orElseThrow(() -> new InvalidCredentialsException(INVALID_CREDENTIALS_MESSAGE));

        if (!passwordEncoder.matches(loginRequest.getPassword(), user.getPassword())) {
            throw new InvalidCredentialsException(INVALID_CREDENTIALS_MESSAGE);
        }

        String jwtToken = jwtService.generateToken(user.getId(), user.getUsername());
        return new LoginResponse(jwtToken, "Bearer");
    }

    // validate
    public LoginResponse validate(ValidateRequest validateRequest) {
        try {
            Claims claims = jwtService.extractClaims(validateRequest.getToken());
            UUID userId = UUID.fromString(claims.getSubject());
            String username = claims.get("username", String.class);
            if (username == null || username.isBlank()) {
                throw new InvalidTokenException(INVALID_TOKEN_MESSAGE);
            }
            // Sliding expiration: generating a new token from the verified token's claims
            return new LoginResponse(jwtService.generateToken(userId, username), "Bearer");
        } catch (JwtException | IllegalArgumentException e) {
            throw new InvalidTokenException(INVALID_TOKEN_MESSAGE);
        }
    }
}
