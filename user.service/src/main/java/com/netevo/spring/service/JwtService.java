package com.netevo.spring.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.UUID;

@Service
public class JwtService {
    private static final String DEFAULT_ROLE = "ROLE_USER";

    private final String jwtSecret;
    private final String publicKeyBase64;

    @Autowired
    public JwtService(
            @Value("${jwt.secret:}") String jwtSecret,
            @Value("${jwt.public-key:}") String publicKeyBase64
    ) {
        this.jwtSecret = jwtSecret;
        this.publicKeyBase64 = publicKeyBase64;
    }

    public boolean validateToken(String token) {
        try {
            Claims claims = extractClaims(token);
            UUID.fromString(claims.getSubject());
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public UUID extractUserId(String token) {
        return UUID.fromString(extractClaims(token).getSubject());
    }

    public String extractUsername(String token) {
        return extractClaims(token).get("username", String.class);
    }

    public String extractRole(String token) {
        String role = extractClaims(token).get("role", String.class);
        return (role != null && !role.isBlank()) ? role : DEFAULT_ROLE;
    }

    private Claims extractClaims(String token) {
        if (publicKeyBase64 != null && !publicKeyBase64.isBlank()) {
            return Jwts.parser()
                    .verifyWith(getPublicKey())
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        }
        return Jwts.parser()
                .verifyWith(getSecretKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private SecretKey getSecretKey() {
        if (jwtSecret == null || jwtSecret.isBlank()) {
            throw new IllegalStateException("JWT secret or public key must be configured");
        }
        byte[] keyBytes = Decoders.BASE64.decode(jwtSecret);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    private PublicKey getPublicKey() {
        try {
            String cleaned = publicKeyBase64
                    .replaceAll("-----BEGIN [A-Z ]+-----", "")
                    .replaceAll("-----END [A-Z ]+-----", "")
                    .replaceAll("\\s+", "");
            byte[] keyBytes = Base64.getDecoder().decode(cleaned);
            return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(keyBytes));
        } catch (Exception e) {
            throw new IllegalStateException("Invalid RSA public key", e);
        }
    }
}
