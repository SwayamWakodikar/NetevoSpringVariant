package com.netevo.spring.repository;

import com.netevo.spring.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
        boolean existsByemail(String email);
        boolean existsByUsername(String username);
}
