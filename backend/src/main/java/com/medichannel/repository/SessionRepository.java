package com.medichannel.repository;

import com.medichannel.entity.SessionEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface SessionRepository extends JpaRepository<SessionEntity, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM SessionEntity s WHERE s.id = :id")
    Optional<SessionEntity> findByIdWithLock(@Param("id") Long id);

    List<SessionEntity> findByDoctorIdAndSessionDate(Long doctorId, LocalDate sessionDate);

    List<SessionEntity> findBySessionDateOrderByStartTimeAsc(LocalDate sessionDate);

    List<SessionEntity> findByDoctorIdOrderBySessionDateDescStartTimeDesc(Long doctorId);

    // Overlapping session checks (BR-02)
    @Query("SELECT s FROM SessionEntity s WHERE s.doctor.id = :doctorId AND s.sessionDate = :date " +
           "AND s.status != 'CANCELLED' " +
           "AND (:excludeId IS NULL OR s.id != :excludeId) " +
           "AND (s.startTime < :endTime AND s.endTime > :startTime)")
    List<SessionEntity> findDoctorOverlappingSessions(
            @Param("doctorId") Long doctorId,
            @Param("date") LocalDate date,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime,
            @Param("excludeId") Long excludeId
    );

    @Query("SELECT s FROM SessionEntity s WHERE s.room.id = :roomId AND s.sessionDate = :date " +
           "AND s.status != 'CANCELLED' " +
           "AND (:excludeId IS NULL OR s.id != :excludeId) " +
           "AND (s.startTime < :endTime AND s.endTime > :startTime)")
    List<SessionEntity> findRoomOverlappingSessions(
            @Param("roomId") Long roomId,
            @Param("date") LocalDate date,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime,
            @Param("excludeId") Long excludeId
    );

    @Query("SELECT s FROM SessionEntity s WHERE s.sessionDate >= CURRENT_DATE AND s.status != 'CANCELLED' ORDER BY s.sessionDate ASC, s.startTime ASC")
    List<SessionEntity> findUpcomingAvailableSessions();
}

