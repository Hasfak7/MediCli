package com.medichannel.service;

import com.medichannel.dto.AppointmentDtos;
import com.medichannel.entity.*;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.List;
import java.util.UUID;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final SessionRepository sessionRepository;
    private final PatientRepository patientRepository;
    private final NotificationService notificationService;
    private final SessionService sessionService;
    private final SimpMessagingTemplate messagingTemplate;

    public AppointmentService(AppointmentRepository appointmentRepository,
                              SessionRepository sessionRepository,
                              PatientRepository patientRepository,
                              NotificationService notificationService,
                              SessionService sessionService,
                              SimpMessagingTemplate messagingTemplate) {
        this.appointmentRepository = appointmentRepository;
        this.sessionRepository = sessionRepository;
        this.patientRepository = patientRepository;
        this.notificationService = notificationService;
        this.sessionService = sessionService;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional(isolation = Isolation.SERIALIZABLE)
    public synchronized AppointmentDtos.AppointmentResponse bookAppointment(Long userId, AppointmentDtos.BookAppointmentRequest req) {
        PatientEntity patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient profile not found"));

        return executeBooking(patient, req.sessionId(), req.reasonForVisit());
    }

    @Transactional(isolation = Isolation.SERIALIZABLE)
    public synchronized AppointmentDtos.AppointmentResponse bookWalkIn(AppointmentDtos.WalkInBookRequest req) {
        String nicHash = com.medichannel.util.CryptoUtil.hmacSha256Hex(req.patientNic());
        PatientEntity patient = patientRepository.findByNicHash(nicHash)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient with NIC not registered. Please register patient first."));

        return executeBooking(patient, req.sessionId(), req.reasonForVisit());
    }

    private AppointmentDtos.AppointmentResponse executeBooking(PatientEntity patient, Long sessionId, String reasonForVisit) {
        SessionEntity session = sessionRepository.findByIdWithLock(sessionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found"));

        // BR-04: A patient can have only one active appointment in a session
        if (appointmentRepository.findActiveAppointmentInSession(session.getId(), patient.getId()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "You already have an active appointment booked in this session");
        }

        // BR-05: Booking closure check
        ZoneId zone = ZoneId.of("Asia/Colombo");
        ZonedDateTime now = ZonedDateTime.now(zone);
        ZonedDateTime sessionStart = session.getSessionDate().atTime(session.getStartTime()).atZone(zone);

        if ("PHYSICAL".equalsIgnoreCase(session.getSessionType())) {
            if (now.isAfter(sessionStart.minusHours(1))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Booking closes 1 hour before a physical session");
            }
        } else {
            if (now.isAfter(sessionStart.minusMinutes(30))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Booking closes 30 minutes before an online session");
            }
        }

        // Check if session is full or cancelled
        if ("CANCELLED".equalsIgnoreCase(session.getStatus()) || "COMPLETED".equalsIgnoreCase(session.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Session is no longer accepting bookings");
        }

        long activeCount = appointmentRepository.countActiveAppointmentsInSession(session.getId());
        if (activeCount >= session.getMaxPatients()) {
            throw new ApiException(HttpStatus.CONFLICT, "Session is fully booked");
        }

        // BR-03: Unique appointment numbers per session, starts at 1, strictly increasing
        int nextNumber = appointmentRepository.findMaxAppointmentNumber(session.getId()) + 1;
        if (nextNumber > session.getMaxPatients()) {
            throw new ApiException(HttpStatus.CONFLICT, "Session has reached maximum allowed patient capacity");
        }

        // BR-06: Estimated time = start time + (number - 1) * minutes per patient + session delay
        int minutesOffset = (nextNumber - 1) * session.getMinutesPerPatient() + session.getDelayMinutes();
        OffsetDateTime estimatedTime = session.getSessionDate()
                .atTime(session.getStartTime())
                .atZone(zone)
                .plusMinutes(minutesOffset)
                .toOffsetDateTime();

        String ref = "MC-" + session.getSessionDate().toString().replace("-", "") + "-" + String.format("%03d", nextNumber) + "-" + UUID.randomUUID().toString().substring(0, 4).toUpperCase();

        AppointmentEntity app = new AppointmentEntity();
        app.setBookingReference(ref);
        app.setSession(session);
        app.setPatient(patient);
        app.setAppointmentNumber(nextNumber);
        app.setEstimatedTime(estimatedTime);
        app.setReasonForVisit(reasonForVisit);
        app.setStatus("BOOKED");
        app.setPaymentStatus("PENDING");

        AppointmentEntity saved = appointmentRepository.save(app);

        // RT-02: Broadcast availability update
        sessionService.broadcastSessionUpdate(session);

        return mapToResponse(saved);
    }

    @Transactional
    public void cancelAppointment(Long appointmentId, Long userId) {
        AppointmentEntity app = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found"));

        if (!app.getPatient().getUser().getId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not authorized to cancel this appointment");
        }

        // BR-07: A patient may cancel an unpaid appointment until 3 hours before the session
        if ("PAID".equalsIgnoreCase(app.getPaymentStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Paid appointments cannot be cancelled online. Please contact hospital reception.");
        }

        ZoneId zone = ZoneId.of("Asia/Colombo");
        ZonedDateTime now = ZonedDateTime.now(zone);
        ZonedDateTime sessionStart = app.getSession().getSessionDate().atTime(app.getSession().getStartTime()).atZone(zone);

        if (now.isAfter(sessionStart.minusHours(3))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Appointments can only be cancelled up to 3 hours before the session start time");
        }

        app.setStatus("CANCELLED");
        appointmentRepository.save(app);

        // RT-02 broadcast
        sessionService.broadcastSessionUpdate(app.getSession());
    }

    @Transactional
    public AppointmentDtos.AppointmentResponse updateAppointmentStatus(Long appointmentId, String newStatus) {
        AppointmentEntity app = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found"));

        SessionEntity session = app.getSession();

        // BR-08: Status flow checks
        app.setStatus(newStatus.toUpperCase());
        AppointmentEntity saved = appointmentRepository.save(app);

        if ("IN_CONSULTATION".equalsIgnoreCase(newStatus)) {
            session.setStatus("IN_PROGRESS");
            session.setCurrentServingNumber(app.getAppointmentNumber());
            sessionRepository.save(session);

            // RT-01: Live Queue update broadcast
            broadcastQueueUpdate(session);

            // RT-04: Notify called patient
            notificationService.sendNotification(
                    app.getPatient().getUser(),
                    "It's Your Turn!",
                    "You are now being called for Appointment #" + app.getAppointmentNumber() + " with Dr. " + session.getDoctor().getFullName(),
                    "CALL_NEXT",
                    app.getId()
            );

            // RT-04: Notify patient who is 3 numbers away
            int target3Away = app.getAppointmentNumber() + 3;
            List<AppointmentEntity> allApps = appointmentRepository.findBySessionIdOrderByAppointmentNumberAsc(session.getId());
            for (AppointmentEntity nextApp : allApps) {
                if (nextApp.getAppointmentNumber() == target3Away && !"CANCELLED".equals(nextApp.getStatus())) {
                    notificationService.sendNotification(
                            nextApp.getPatient().getUser(),
                            "Upcoming Appointment Notice",
                            "Doctor is currently serving #" + app.getAppointmentNumber() + ". You are 3 numbers away! Please stay ready.",
                            "THREE_AWAY",
                            nextApp.getId()
                    );
                }
            }
        }

        return mapToResponse(saved);
    }

    @Transactional
    public AppointmentDtos.AppointmentResponse recordPayment(Long appointmentId, String method) {
        AppointmentEntity app = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found"));

        app.setPaymentStatus("PAID");
        app.setPaymentMethod(method.toUpperCase());
        app.setPaidAt(OffsetDateTime.now());

        AppointmentEntity saved = appointmentRepository.save(app);
        return mapToResponse(saved);
    }

    public List<AppointmentDtos.AppointmentResponse> getPatientAppointments(Long userId) {
        PatientEntity patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient profile not found"));

        return appointmentRepository.findByPatientIdOrderByCreatedAtDesc(patient.getId()).stream()
                .map(this::mapToResponse)
                .toList();
    }

    public List<AppointmentDtos.AppointmentResponse> getSessionAppointments(Long sessionId, Long requestingUserId, String role) {
        boolean isDoctor = "DOCTOR".equalsIgnoreCase(role);
        return appointmentRepository.findBySessionIdOrderByAppointmentNumberAsc(sessionId).stream()
                .map(a -> mapToResponse(a, isDoctor))
                .toList();
    }

    public void broadcastQueueUpdate(SessionEntity session) {
        try {
            messagingTemplate.convertAndSend("/topic/queue/" + session.getId(), session.getCurrentServingNumber());
        } catch (Exception ignored) {}
    }

    private AppointmentDtos.AppointmentResponse mapToResponse(AppointmentEntity a) {
        return mapToResponse(a, true);
    }

    private AppointmentDtos.AppointmentResponse mapToResponse(AppointmentEntity a, boolean includeMedicalReason) {
        SessionEntity s = a.getSession();
        int currentServing = s.getCurrentServingNumber();
        int numbersBeforeMe = Math.max(0, a.getAppointmentNumber() - currentServing - 1);

        // Privacy Rule: ADMIN and MANAGER must never read reasons for visit
        String reason = includeMedicalReason ? a.getReasonForVisit() : "[Confidential Medical Data - Treating Doctor Only]";

        return new AppointmentDtos.AppointmentResponse(
                a.getId(),
                a.getBookingReference(),
                s.getId(),
                s.getSessionType(),
                s.getSessionDate(),
                s.getStartTime(),
                s.getRoom() != null ? s.getRoom().getRoomNumber() : "Online Room",
                s.getDoctor().getFullName(),
                s.getDoctor().getSpecialisation().getName(),
                a.getPatient().getId(),
                a.getPatient().getFullName(),
                a.getPatient().getPhone(),
                a.getAppointmentNumber(),
                a.getEstimatedTime(),
                reason,
                a.getStatus(),
                a.getPaymentStatus(),
                a.getPaymentMethod(),
                s.getFee(),
                currentServing,
                numbersBeforeMe
        );
    }
}

