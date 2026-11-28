package com.medichannel.repository;

import com.medichannel.entity.SpecialisationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface SpecialisationRepository extends JpaRepository<SpecialisationEntity, Long> {
    Optional<SpecialisationEntity> findByNameIgnoreCase(String name);
}

