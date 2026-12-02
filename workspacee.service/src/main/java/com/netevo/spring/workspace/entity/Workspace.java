package com.netevo.spring.workspace.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name="workspace")
public class Workspace {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID uuid;
    @Column(nullable = false, unique = true)
    private UUID owner_id;
    @Column(nullable = false, unique = true)
    private String name;
    @Column(name="createdAt")
    private OffsetDateTime createdAt;

}
