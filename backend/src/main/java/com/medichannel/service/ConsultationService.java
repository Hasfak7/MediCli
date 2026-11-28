package com.medichannel.service;

import com.medichannel.dto.ConsultationDtos;
import com.medichannel.entity.AppointmentEntity;
import com.medichannel.entity.ConsultationEntity;
import com.medichannel.entity.DoctorEntity;
import com.medichannel.entity.UserEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.AppointmentRepository;
import com.medichannel.repository.ConsultationRepository;
import com.medichannel.repository.DoctorRepository;
import com.medichannel.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;

@Service
public class ConsultationService {

    private final ConsultationRepository consultationRepository;
    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final UserRepository userRepository;
    private final AppointmentService appointmentService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    public ConsultationService(ConsultationRepository consultationRepository,
                               AppointmentRepository appointmentRepository,
                               DoctorRepository doctorRepository,
                               UserRepository userRepository,
                               AppointmentService appointmentService,
                               NotificationService notificationService,
                               AuditLogService auditLogService) {
        this.consultationRepository = consultationRepository;
        this.appointmentRepository = appointmentRepository;
        this.doctorRepository = doctorRepository;
        this.userRepository = userRepository;
        this.appointmentService = appointmentService;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public ConsultationDtos.ConsultationResponse startConsultation(Long appointmentId, Long doctorUserId, String ip) {
        DoctorEntity doctor = doctorRepository.findByUserId(doctorUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Only doctor can start consultation"));

        AppointmentEntity appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found"));

        if (!appointment.getSession().getDoctor().getId().equals(doctor.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not assigned to this appointment session");
        }

        // Update appointment status to IN_CONSULTATION
        appointmentService.updateAppointmentStatus(appointmentId, "IN_CONSULTATION");

        // Create or get consultation record
        ConsultationEntity consultation = consultationRepository.findByAppointmentId(appointmentId)
                .orElseGet(() -> {
                    ConsultationEntity c = new ConsultationEntity();
                    c.setAppointment(appointment);
                    c.setDoctor(doctor);
                    c.setPatient(appointment.getPatient());
                    c.setStartedAt(OffsetDateTime.now());
                    c.setStatus("IN_PROGRESS");
                    return consultationRepository.save(c);
                });

        auditLogService.log(doctor.getUser(), "DOCTOR", "CONSULTATION_STARTED", "Consultation initiated for appt #" + appointment.getAppointmentNumber(), ip);

        // Notify patient online consultation has started
        notificationService.sendNotification(
                appointment.getPatient().getUser(),
                "Consultation Started",
                "Dr. " + doctor.getFullName() + " has opened your consultation room.",
                "CONSULTATION_STARTED",
                appointmentId
        );

        return mapToResponse(consultation);
    }

    @Transactional(readOnly = true)
    public ConsultationDtos.ConsultationResponse getConsultation(Long consultationId, Long requestingUserId, String ip) {
        ConsultationEntity c = consultationRepository.findById(consultationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Consultation record not found"));

        UserEntity requestingUser = userRepository.findById(requestingUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));

        // Privacy rule check: Medical data is visible ONLY to the patient and the treating doctor.
        // ADMIN and MANAGER must never be able to read consultation notes or medical data.
        Long doctorUserId = (c.getDoctor() != null && c.getDoctor().getUser() != null) ? c.getDoctor().getUser().getId() : null;
        Long patientUserId = (c.getPatient() != null && c.getPatient().getUser() != null) ? c.getPatient().getUser().getId() : null;
        boolean isTreatingDoctor = requestingUserId != null && requestingUserId.equals(doctorUserId);
        boolean isPatient = requestingUserId != null && requestingUserId.equals(patientUserId);

        if (!isTreatingDoctor && !isPatient) {
            auditLogService.log(requestingUser, requestingUser.getRole(), "CONSULTATION_ACCESS_BLOCKED", "Unauthorized attempt to view consultation #" + consultationId, ip);
            throw new ApiException(HttpStatus.FORBIDDEN, "Privacy Rule: Medical data is only accessible to the treating doctor and the patient");
        }

        auditLogService.log(requestingUser, requestingUser.getRole(), "CONSULTATION_ACCESSED", "Accessed consultation record #" + consultationId, ip);
        return mapToResponse(c);
    }

    @Transactional
    public ConsultationDtos.ConsultationResponse endConsultation(Long consultationId, Long doctorUserId, ConsultationDtos.EndConsultationRequest req, String ip) {
        ConsultationEntity c = consultationRepository.findById(consultationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Consultation record not found"));

        if (!c.getDoctor().getUser().getId().equals(doctorUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only treating doctor can complete consultation");
        }

        c.setDiagnosis(req.diagnosis());
        c.setAdvice(req.advice());
        c.setPrescription(req.prescription());
        c.setEndedAt(OffsetDateTime.now());
        c.setStatus("COMPLETED");

        ConsultationEntity saved = consultationRepository.save(c);

        // Mark appointment as COMPLETED
        appointmentService.updateAppointmentStatus(c.getAppointment().getId(), "COMPLETED");

        auditLogService.log(c.getDoctor().getUser(), "DOCTOR", "CONSULTATION_COMPLETED", "Consultation ended for appt #" + c.getAppointment().getAppointmentNumber(), ip);

        return mapToResponse(saved);
    }

    @Transactional(readOnly = true)
    public ConsultationDtos.ConsultationResponse getByAppointmentId(Long appointmentId, Long userId, String ip) {
        ConsultationEntity c = consultationRepository.findByAppointmentId(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Consultation not found for appointment " + appointmentId));
        return getConsultation(c.getId(), userId, ip);
    }

    private ConsultationDtos.ConsultationResponse mapToResponse(ConsultationEntity c) {
        return new ConsultationDtos.ConsultationResponse(
                c.getId(),
                c.getAppointment().getId(),
                c.getAppointment().getBookingReference(),
                c.getDoctor().getId(),
                c.getDoctor().getFullName(),
                c.getPatient().getId(),
                c.getPatient().getFullName(),
                c.getStartedAt(),
                c.getEndedAt(),
                c.getDiagnosis(),
                c.getAdvice(),
                c.getPrescription(),
                c.getStatus()
        );
    }
}

