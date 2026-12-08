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
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class JwtService {
    private static final String DEFAULT_ROLE = "ROLE_USER";

    private final String jwtSecret;
    private final String privateKeyBase64;
    private final String publicKeyBase64;

    @Autowired
    public JwtService(
            @Value("${jwt.secret:}") String jwtSecret,
            @Value("${jwt.private-key:}") String privateKeyBase64,
            @Value("${jwt.public-key:}") String publicKeyBase64
    ) {
        this.jwtSecret = jwtSecret;
        this.privateKeyBase64 = privateKeyBase64;
        this.publicKeyBase64 = publicKeyBase64;
    }

    public String generateToken(UUID userId, String username) {
        return generateToken(userId, username, DEFAULT_ROLE);
    }

    public String generateToken(UUID userId, String username, String role) {
        Map<String, Object> claims = new HashMap<>();
        claims.put("username", username);
        claims.put("role", (role != null && !role.isBlank()) ? role : DEFAULT_ROLE);

        var builder = Jwts.builder()
                .claims()
                .add(claims)
                .id(UUID.randomUUID().toString())
                .subject(userId.toString())
                .issuedAt(new Date(System.currentTimeMillis()))
                .expiration(new Date(System.currentTimeMillis() + (60 * 60 * 1000)))
                .and();

        if (isAsymmetricConfigured()) {
            return builder.signWith(getPrivateKey(), Jwts.SIG.RS256).compact();
        }
        return builder.signWith(getSecretKey()).compact();
    }

    public Claims extractClaims(String token) {
        if (isAsymmetricConfigured()) {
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

    public boolean validateToken(String token) {
        try {
            Claims claims = extractClaims(token);
            UUID.fromString(claims.getSubject());
            String username = claims.get("username", String.class);
            return username != null && !username.isBlank();
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    private boolean isAsymmetricConfigured() {
        return privateKeyBase64 != null && !privateKeyBase64.isBlank()
                && publicKeyBase64 != null && !publicKeyBase64.isBlank();
    }

    private SecretKey getSecretKey() {
        if (jwtSecret == null || jwtSecret.isBlank()) {
            throw new IllegalStateException("JWT secret or RSA key pair must be configured");
        }
        byte[] keyBytes = Decoders.BASE64.decode(jwtSecret);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    private PrivateKey getPrivateKey() {
        try {
            byte[] keyBytes = decodePemOrBase64(privateKeyBase64);
            return KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(keyBytes));
        } catch (Exception e) {
            throw new IllegalStateException("Invalid RSA private key", e);
        }
    }

    private PublicKey getPublicKey() {
        try {
            byte[] keyBytes = decodePemOrBase64(publicKeyBase64);
            return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(keyBytes));
        } catch (Exception e) {
            throw new IllegalStateException("Invalid RSA public key", e);
        }
    }

    private byte[] decodePemOrBase64(String raw) {
        String cleaned = raw
                .replaceAll("-----BEGIN [A-Z ]+-----", "")
                .replaceAll("-----END [A-Z ]+-----", "")
                .replaceAll("\\s+", "");
        return Base64.getDecoder().decode(cleaned);
    }
}
