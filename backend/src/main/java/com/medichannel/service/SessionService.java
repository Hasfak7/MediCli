package com.medichannel.service;

import com.medichannel.dto.SessionDtos;
import com.medichannel.entity.AppointmentEntity;
import com.medichannel.entity.DoctorEntity;
import com.medichannel.entity.RoomEntity;
import com.medichannel.entity.SessionEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.AppointmentRepository;
import com.medichannel.repository.DoctorRepository;
import com.medichannel.repository.RoomRepository;
import com.medichannel.repository.SessionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class SessionService {

    private final SessionRepository sessionRepository;
    private final DoctorRepository doctorRepository;
    private final RoomRepository roomRepository;
    private final AppointmentRepository appointmentRepository;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AuditLogService auditLogService;
    private final com.medichannel.repository.UserRepository userRepository;

    public SessionService(SessionRepository sessionRepository,
                          DoctorRepository doctorRepository,
                          RoomRepository roomRepository,
                          AppointmentRepository appointmentRepository,
                          NotificationService notificationService,
                          SimpMessagingTemplate messagingTemplate,
                          AuditLogService auditLogService,
                          com.medichannel.repository.UserRepository userRepository) {
        this.sessionRepository = sessionRepository;
        this.doctorRepository = doctorRepository;
        this.roomRepository = roomRepository;
        this.appointmentRepository = appointmentRepository;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
        this.auditLogService = auditLogService;
        this.userRepository = userRepository;
    }

    public List<SessionDtos.SessionResponse> getUpcomingSessions() {
        return sessionRepository.findUpcomingAvailableSessions().stream()
                .map(this::mapToResponse)
                .toList();
    }

    public List<SessionDtos.SessionResponse> getDoctorSessions(Long doctorId) {
        return sessionRepository.findByDoctorIdOrderBySessionDateDescStartTimeDesc(doctorId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    public SessionDtos.SessionResponse getSessionById(Long id) {
        SessionEntity session = sessionRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found with id: " + id));
        return mapToResponse(session);
    }

    @Transactional
    public SessionDtos.SessionResponse createSession(SessionDtos.CreateSessionRequest req) {
        // BR-01: Time validity
        if (!req.startTime().isBefore(req.endTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Start time must be before end time");
        }

        // BR-01: Physical requires room, Online must NOT have room
        RoomEntity room = null;
        if ("PHYSICAL".equalsIgnoreCase(req.sessionType())) {
            if (req.roomId() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Physical sessions require a room");
            }
            room = roomRepository.findById(req.roomId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Room not found with id: " + req.roomId()));
        } else if ("ONLINE".equalsIgnoreCase(req.sessionType())) {
            if (req.roomId() != null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Online sessions do not use a physical room");
            }
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid session type. Must be PHYSICAL or ONLINE");
        }

        DoctorEntity doctor = doctorRepository.findById(req.doctorId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found with id: " + req.doctorId()));

        // BR-02: Overlapping doctor check
        List<SessionEntity> doctorOverlaps = sessionRepository.findDoctorOverlappingSessions(
                doctor.getId(), req.sessionDate(), req.startTime(), req.endTime(), null
        );
        if (!doctorOverlaps.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Doctor already has an overlapping session during this time");
        }

        // BR-02: Overlapping room check
        if (room != null) {
            List<SessionEntity> roomOverlaps = sessionRepository.findRoomOverlappingSessions(
                    room.getId(), req.sessionDate(), req.startTime(), req.endTime(), null
            );
            if (!roomOverlaps.isEmpty()) {
                throw new ApiException(HttpStatus.CONFLICT, "Room " + room.getRoomNumber() + " is already occupied during this time");
            }
        }

        SessionEntity session = new SessionEntity();
        session.setDoctor(doctor);
        session.setRoom(room);
        session.setSessionDate(req.sessionDate());
        session.setStartTime(req.startTime());
        session.setEndTime(req.endTime());
        session.setSessionType(req.sessionType().toUpperCase());
        session.setMaxPatients(req.maxPatients());
        session.setMinutesPerPatient(req.minutesPerPatient());
        session.setFee(req.fee());
        session.setStatus("OPEN");
        session.setDelayMinutes(0);
        session.setCurrentServingNumber(0);

        SessionEntity saved = sessionRepository.save(session);
        return mapToResponse(saved);
    }

    @Transactional
    public SessionDtos.SessionResponse delaySession(Long sessionId, int delayMinutes) {
        SessionEntity session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found"));

        session.setDelayMinutes(session.getDelayMinutes() + delayMinutes);
        SessionEntity updated = sessionRepository.save(session);

        // Recalculate estimated times and notify affected patients (BR-06, RT-04)
        List<AppointmentEntity> appointments = appointmentRepository.findBySessionIdOrderByAppointmentNumberAsc(sessionId);
        for (AppointmentEntity app : appointments) {
            if (!"COMPLETED".equals(app.getStatus()) && !"CANCELLED".equals(app.getStatus())) {
                app.setEstimatedTime(app.getEstimatedTime().plusMinutes(delayMinutes));
                appointmentRepository.save(app);
                notificationService.sendNotification(
                        app.getPatient().getUser(),
                        "Session Delay Notice",
                        "Your session with Dr. " + session.getDoctor().getFullName() + " has been delayed by " + delayMinutes + " minutes.",
                        "DELAYED",
                        app.getId()
                );
            }
        }

        // RT-02 Live broadcast
        broadcastSessionUpdate(updated);
        return mapToResponse(updated);
    }

    @Transactional
    public void cancelSession(Long sessionId, Long actorUserId, String ip) {
        SessionEntity session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found"));

        session.setStatus("CANCELLED");
        sessionRepository.save(session);

        List<AppointmentEntity> appointments = appointmentRepository.findBySessionIdOrderByAppointmentNumberAsc(sessionId);
        for (AppointmentEntity app : appointments) {
            if (!"CANCELLED".equals(app.getStatus())) {
                app.setStatus("CANCELLED");
                appointmentRepository.save(app);
                notificationService.sendNotification(
                        app.getPatient().getUser(),
                        "Session Cancelled",
                        "The session scheduled on " + session.getSessionDate() + " with Dr. " + session.getDoctor().getFullName() + " has been cancelled.",
                        "CANCELLED",
                        app.getId()
                );
            }
        }

        if (actorUserId != null) {
            userRepository.findById(actorUserId).ifPresent(actor ->
                    auditLogService.log(actor, actor.getRole(), "SESSION_CANCELLED", "Cancelled clinic session ID " + sessionId + " for Dr. " + session.getDoctor().getFullName(), ip != null ? ip : "127.0.0.1")
            );
        }

        broadcastSessionUpdate(session);
    }

    @Transactional
    public SessionDtos.SessionResponse updateSession(Long id, SessionDtos.CreateSessionRequest req) {
        SessionEntity session = sessionRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!req.startTime().isBefore(req.endTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Start time must be before end time");
        }

        RoomEntity room = null;
        if ("PHYSICAL".equalsIgnoreCase(req.sessionType())) {
            if (req.roomId() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Physical sessions require a room");
            }
            room = roomRepository.findById(req.roomId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Room not found with id: " + req.roomId()));
        }

        DoctorEntity doctor = doctorRepository.findById(req.doctorId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found with id: " + req.doctorId()));

        session.setDoctor(doctor);
        session.setRoom(room);
        session.setSessionDate(req.sessionDate());
        session.setStartTime(req.startTime());
        session.setEndTime(req.endTime());
        session.setSessionType(req.sessionType().toUpperCase());
        session.setMaxPatients(req.maxPatients());
        session.setMinutesPerPatient(req.minutesPerPatient());
        session.setFee(req.fee());

        SessionEntity saved = sessionRepository.save(session);
        broadcastSessionUpdate(saved);
        return mapToResponse(saved);
    }

    public void broadcastSessionUpdate(SessionEntity session) {
        try {
            SessionDtos.SessionResponse resp = mapToResponse(session);
            messagingTemplate.convertAndSend("/topic/sessions", resp);
            messagingTemplate.convertAndSend("/topic/sessions/" + session.getId(), resp);
        } catch (Exception ignored) {}
    }

    public SessionDtos.SessionResponse mapToResponse(SessionEntity s) {
        long booked = appointmentRepository.countActiveAppointmentsInSession(s.getId());
        int available = Math.max(0, s.getMaxPatients() - (int) booked);
        return new SessionDtos.SessionResponse(
                s.getId(),
                s.getDoctor().getId(),
                s.getDoctor().getFullName(),
                s.getDoctor().getSpecialisation().getName(),
                s.getRoom() != null ? s.getRoom().getId() : null,
                s.getRoom() != null ? s.getRoom().getRoomNumber() : "Online Room",
                s.getSessionDate(),
                s.getStartTime(),
                s.getEndTime(),
                s.getSessionType(),
                s.getMaxPatients(),
                s.getMinutesPerPatient(),
                s.getFee(),
                s.getStatus(),
                s.getDelayMinutes(),
                s.getCurrentServingNumber(),
                (int) booked,
                available
        );
    }
}

