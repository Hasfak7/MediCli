package com.medichannel.repository;

import com.medichannel.entity.AppointmentEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AppointmentRepository extends JpaRepository<AppointmentEntity, Long> {

    Optional<AppointmentEntity> findByBookingReference(String bookingReference);

    List<AppointmentEntity> findByPatientIdOrderByCreatedAtDesc(Long patientId);

    List<AppointmentEntity> findBySessionIdOrderByAppointmentNumberAsc(Long sessionId);

    @Query("SELECT COUNT(a) FROM AppointmentEntity a WHERE a.session.id = :sessionId AND a.status != 'CANCELLED'")
    long countActiveAppointmentsInSession(@Param("sessionId") Long sessionId);

    @Query("SELECT COALESCE(MAX(a.appointmentNumber), 0) FROM AppointmentEntity a WHERE a.session.id = :sessionId")
    int findMaxAppointmentNumber(@Param("sessionId") Long sessionId);

    @Query("SELECT a FROM AppointmentEntity a WHERE a.session.id = :sessionId AND a.patient.id = :patientId AND a.status != 'CANCELLED'")
    Optional<AppointmentEntity> findActiveAppointmentInSession(@Param("sessionId") Long sessionId, @Param("patientId") Long patientId);
}

