package com.medichannel.repository;

import com.medichannel.entity.FeedbackEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FeedbackRepository extends JpaRepository<FeedbackEntity, Long> {
    Optional<FeedbackEntity> findByAppointmentId(Long appointmentId);
    List<FeedbackEntity> findByDoctorIdAndStatusOrderByCreatedAtDesc(Long doctorId, String status);
    List<FeedbackEntity> findByStatusOrderByCreatedAtDesc(String status);

    @Query("SELECT AVG(f.rating) FROM FeedbackEntity f WHERE f.doctor.id = :doctorId AND f.status = 'APPROVED'")
    Double getAverageRatingForDoctor(@Param("doctorId") Long doctorId);
}

