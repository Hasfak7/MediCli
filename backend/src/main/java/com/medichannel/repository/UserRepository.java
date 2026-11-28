package com.medichannel.repository;

import com.medichannel.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<UserEntity, Long> {
    Optional<UserEntity> findByEmailHash(String emailHash);
    boolean existsByEmailHash(String emailHash);
}

