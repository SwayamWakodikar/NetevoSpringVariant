package com.netevo.spring.repository;

import com.netevo.spring.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;
@Repository
public interface UserRepository extends JpaRepository<User, UUID>
{
        boolean existsByEmail(String email);
        boolean existsByUsername(String username);

        Optional<User> findByEmailOrUsername(String email, String username);
        
}
