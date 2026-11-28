package com.medichannel.repository;

import com.medichannel.entity.DoctorEntity;
import com.medichannel.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DoctorRepository extends JpaRepository<DoctorEntity, Long> {
    Optional<DoctorEntity> findByUser(UserEntity user);
    Optional<DoctorEntity> findByUserId(Long userId);
    Optional<DoctorEntity> findBySlmcRegNumber(String slmcRegNumber);
    List<DoctorEntity> findBySpecialisationId(Long specialisationId);
}

