package com.medichannel.service;

import com.medichannel.dto.ReportDtos;
import com.medichannel.entity.DoctorEntity;
import com.medichannel.repository.*;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Service
public class ManagerReportService {

    private final SessionRepository sessionRepository;
    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final FeedbackRepository feedbackRepository;

    public ManagerReportService(SessionRepository sessionRepository,
                                AppointmentRepository appointmentRepository,
                                DoctorRepository doctorRepository,
                                FeedbackRepository feedbackRepository) {
        this.sessionRepository = sessionRepository;
        this.appointmentRepository = appointmentRepository;
        this.doctorRepository = doctorRepository;
        this.feedbackRepository = feedbackRepository;
    }

    public ReportDtos.ManagerDashboardReport getDashboardReport() {
        LocalDate today = LocalDate.now();
        var todaySessions = sessionRepository.findBySessionDateOrderByStartTimeAsc(today);
        long totalSessionsToday = todaySessions.size();

        var allAppointments = appointmentRepository.findAll();

        long todayAppointments = allAppointments.stream()
                .filter(a -> a.getSession().getSessionDate().equals(today))
                .count();

        long physicalCount = allAppointments.stream()
                .filter(a -> a.getSession().getSessionDate().equals(today) && "PHYSICAL".equalsIgnoreCase(a.getSession().getSessionType()))
                .count();

        long onlineCount = allAppointments.stream()
                .filter(a -> a.getSession().getSessionDate().equals(today) && "ONLINE".equalsIgnoreCase(a.getSession().getSessionType()))
                .count();

        long noShows = allAppointments.stream()
                .filter(a -> "NO_SHOW".equalsIgnoreCase(a.getStatus()))
                .count();

        long finishedOrMissed = allAppointments.stream()
                .filter(a -> "COMPLETED".equalsIgnoreCase(a.getStatus()) || "NO_SHOW".equalsIgnoreCase(a.getStatus()))
                .count();

        double noShowRate = finishedOrMissed > 0 ? (double) noShows / finishedOrMissed * 100.0 : 0.0;

        BigDecimal totalRevenue = allAppointments.stream()
                .filter(a -> "PAID".equalsIgnoreCase(a.getPaymentStatus()))
                .map(a -> a.getSession().getFee())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<ReportDtos.DoctorPerformance> topDoctors = new ArrayList<>();
        List<DoctorEntity> doctors = doctorRepository.findAll();

        for (DoctorEntity doc : doctors) {
            long docPatients = allAppointments.stream()
                    .filter(a -> a.getSession().getDoctor().getId().equals(doc.getId()) && !"CANCELLED".equals(a.getStatus()))
                    .count();

            BigDecimal docRevenue = allAppointments.stream()
                    .filter(a -> a.getSession().getDoctor().getId().equals(doc.getId()) && "PAID".equalsIgnoreCase(a.getPaymentStatus()))
                    .map(a -> a.getSession().getFee())
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            Double avgRating = feedbackRepository.getAverageRatingForDoctor(doc.getId());

            topDoctors.add(new ReportDtos.DoctorPerformance(
                    doc.getId(),
                    doc.getFullName(),
                    doc.getSpecialisation().getName(),
                    docPatients,
                    docRevenue,
                    avgRating != null ? Math.round(avgRating * 10.0) / 10.0 : 5.0
            ));
        }

        return new ReportDtos.ManagerDashboardReport(
                totalSessionsToday,
                todayAppointments,
                physicalCount,
                onlineCount,
                Math.round(noShowRate * 10.0) / 10.0,
                totalRevenue,
                topDoctors
        );
    }
}

