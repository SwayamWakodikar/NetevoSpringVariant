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

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

//@Component
@Service
public class AuthService {
    private static final String INVALID_CREDENTIALS_MESSAGE = "Invalid credentials";
    private static final String INVALID_TOKEN_MESSAGE = "Invalid or expired token";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TokenRevocationService tokenRevocationService;

    AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            TokenRevocationService tokenRevocationService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.tokenRevocationService = tokenRevocationService;
    }

    boolean checkEmail(String email) {
        return userRepository.existsByEmailIgnoreCase(email);
    }

    boolean checkUsername(String username) {
        return userRepository.existsByUsernameIgnoreCase(username);
    }

    // The Data type is Register Response because, this register function has to return Register Response to the frontend
    public RegisterResponse register(RegisterRequest registerRequest) {
        String normalizedEmail = normalize(registerRequest.getEmail());
        String normalizedUsername = normalize(registerRequest.getUsername());

        if (checkEmail(normalizedEmail)) {
            throw new DuplicateResourceException("Email already exists");
        }
        if (checkUsername(normalizedUsername)) {
            throw new DuplicateResourceException("Username already exists");
        }

        String hashedpass = passwordEncoder.encode(registerRequest.getPassword());

        // Creating entity to communicate with DB
        // this entity will store data as object values and userRepository will use this for operations in DB
        User user = new User();

        // setting values
        user.setEmail(normalizedEmail);
        user.setUsername(normalizedUsername);
        user.setPassword(hashedpass);

        // saving values in DB
        User savedUser = userRepository.save(user);

        // jwt token
        String jwttoken = jwtService.generateToken(savedUser.getId(), savedUser.getUsername());
        return new RegisterResponse(jwttoken);
    }

    // login function
    public LoginResponse login(LoginRequest loginRequest) {
        String normalizedIdentity = normalize(loginRequest.getIdentity());
        User user = userRepository.findByEmailIgnoreCaseOrUsernameIgnoreCase(
                        normalizedIdentity,
                        normalizedIdentity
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
            if (tokenRevocationService.isRevoked(claims.getId())) {
                throw new InvalidTokenException(INVALID_TOKEN_MESSAGE);
            }
            UUID userId = UUID.fromString(claims.getSubject());
            String username = claims.get("username", String.class);
            if (username == null || username.isBlank()) {
                throw new InvalidTokenException(INVALID_TOKEN_MESSAGE);
            }

            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new InvalidTokenException(INVALID_TOKEN_MESSAGE));

            // Sliding expiration: generating a new token from the verified token's claims & active DB user
            return new LoginResponse(jwtService.generateToken(user.getId(), user.getUsername()), "Bearer");
        } catch (JwtException | IllegalArgumentException e) {
            throw new InvalidTokenException(INVALID_TOKEN_MESSAGE);
        }
    }

    public void logout(ValidateRequest validateRequest) {
        try {
            Claims claims = jwtService.extractClaims(validateRequest.getToken());
            UUID.fromString(claims.getSubject());
            Instant expiresAt = claims.getExpiration() != null
                    ? claims.getExpiration().toInstant()
                    : Instant.now().plusSeconds(3600);
            tokenRevocationService.revoke(claims.getId(), expiresAt);
        } catch (JwtException | IllegalArgumentException e) {
            throw new InvalidTokenException(INVALID_TOKEN_MESSAGE);
        }
    }

    private String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
