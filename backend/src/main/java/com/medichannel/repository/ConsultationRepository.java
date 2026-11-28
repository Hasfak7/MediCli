package com.medichannel.repository;

import com.medichannel.entity.ConsultationEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ConsultationRepository extends JpaRepository<ConsultationEntity, Long> {

    @EntityGraph(attributePaths = {"doctor", "doctor.user", "patient", "patient.user", "appointment"})
    Optional<ConsultationEntity> findByAppointmentId(Long appointmentId);

    @Override
    @EntityGraph(attributePaths = {"doctor", "doctor.user", "patient", "patient.user", "appointment"})
    Optional<ConsultationEntity> findById(Long id);

    List<ConsultationEntity> findByDoctorIdOrderByStartedAtDesc(Long doctorId);
    List<ConsultationEntity> findByPatientIdOrderByStartedAtDesc(Long patientId);
}

