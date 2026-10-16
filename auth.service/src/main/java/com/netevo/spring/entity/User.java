package com.netevo.spring.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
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
    @Column(name="created-at")
    private OffsetDateTime createdAt;
    //pass
    @Column(nullable = false)
    private String password;
    //for JPA
    public User(){

    }

//    @Column
}