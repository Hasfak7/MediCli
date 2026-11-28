package com.medichannel.repository;

import com.medichannel.entity.PatientEntity;
import com.medichannel.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PatientRepository extends JpaRepository<PatientEntity, Long> {
    Optional<PatientEntity> findByUser(UserEntity user);
    Optional<PatientEntity> findByUserId(Long userId);
    Optional<PatientEntity> findByNicHash(String nicHash);
    boolean existsByNicHash(String nicHash);
}

