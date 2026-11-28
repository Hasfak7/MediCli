package com.medichannel.service;

import com.medichannel.entity.AuditLogEntity;
import com.medichannel.entity.UserEntity;
import com.medichannel.repository.AuditLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void log(UserEntity user, String userRole, String action, String details, String ipAddress) {
        AuditLogEntity log = new AuditLogEntity();
        log.setUser(user);
        log.setUserRole(userRole);
        log.setAction(action);
        log.setDetails(details);
        log.setIpAddress(ipAddress != null ? ipAddress : "127.0.0.1");
        log.setTimestamp(OffsetDateTime.now());
        auditLogRepository.save(log);
    }
}

