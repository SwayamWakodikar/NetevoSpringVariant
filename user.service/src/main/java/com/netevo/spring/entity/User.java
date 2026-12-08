package com.netevo.spring.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

@Entity
@Table(name = "users")
public class User {
    //User Id
    @Id//@id declares that this is a primary key
    @GeneratedValue(strategy = GenerationType.UUID)//Generation type .identity shows that this is auto generated in DB
    private UUID id;//id could be a long datatype
    //email
    @Column(nullable = false,unique = true)
    private String email;
    @Column(nullable = false,unique = true)
    private String username;
    //timestap
    @Column(name = "created_at", updatable = false)
    private OffsetDateTime createdAt;
    //pass
    @Column(nullable = false)
    private String password;
    //for JPA
    public User(){
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
        }
    }

//Getters and Setters


    public void setEmail(String email) {
        this.email = email;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public String getEmail() {
        return email;
    }

    public String getUsername() {
        return username;
    }

    public String getPassword() {
        return password;
    }

    public UUID getId() {
        return id;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }
}