package com.medichannel.controller;

import com.medichannel.dto.ReportDtos;
import com.medichannel.entity.DoctorEntity;
import com.medichannel.entity.RoomEntity;
import com.medichannel.entity.SpecialisationEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.DoctorRepository;
import com.medichannel.repository.RoomRepository;
import com.medichannel.repository.SpecialisationRepository;
import com.medichannel.service.ManagerReportService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/manager")
@PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
public class ManagerController {

    private final ManagerReportService managerReportService;
    private final RoomRepository roomRepository;
    private final SpecialisationRepository specialisationRepository;
    private final DoctorRepository doctorRepository;

    public ManagerController(ManagerReportService managerReportService,
                             RoomRepository roomRepository,
                             SpecialisationRepository specialisationRepository,
                             DoctorRepository doctorRepository) {
        this.managerReportService = managerReportService;
        this.roomRepository = roomRepository;
        this.specialisationRepository = specialisationRepository;
        this.doctorRepository = doctorRepository;
    }

    @GetMapping("/reports")
    public ResponseEntity<ReportDtos.ManagerDashboardReport> getReports() {
        return ResponseEntity.ok(managerReportService.getDashboardReport());
    }

    @GetMapping("/rooms")
    public ResponseEntity<List<RoomEntity>> getRooms() {
        return ResponseEntity.ok(roomRepository.findAll());
    }

    @PostMapping("/rooms")
    public ResponseEntity<RoomEntity> createRoom(@RequestBody RoomEntity room) {
        room.setActive(true);
        return ResponseEntity.ok(roomRepository.save(room));
    }

    @PutMapping("/rooms/{id}")
    public ResponseEntity<RoomEntity> updateRoom(@PathVariable Long id, @RequestBody RoomEntity updated) {
        RoomEntity room = roomRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Room not found"));
        room.setRoomNumber(updated.getRoomNumber());
        room.setBuildingOrFloor(updated.getBuildingOrFloor());
        room.setActive(updated.isActive());
        return ResponseEntity.ok(roomRepository.save(room));
    }

    @PostMapping("/specialisations")
    public ResponseEntity<SpecialisationEntity> createSpecialisation(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String desc = body.getOrDefault("description", "");
        if (name == null || name.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Specialisation name is required");
        }
        SpecialisationEntity spec = new SpecialisationEntity();
        spec.setName(name.trim());
        spec.setDescription(desc.trim());
        return new ResponseEntity<>(specialisationRepository.save(spec), HttpStatus.CREATED);
    }

    @PutMapping("/doctors/{id}")
    public ResponseEntity<DoctorEntity> updateDoctorProfile(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        DoctorEntity doc = doctorRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found with id: " + id));

        if (body.containsKey("fullName") && body.get("fullName") != null) {
            doc.setFullName(body.get("fullName").toString().trim());
        }
        if (body.containsKey("qualifications") && body.get("qualifications") != null) {
            doc.setQualifications(body.get("qualifications").toString().trim());
        }
        if (body.containsKey("fee") && body.get("fee") != null) {
            doc.setFee(new BigDecimal(body.get("fee").toString()));
        }
        if (body.containsKey("bio")) {
            doc.setBio(body.get("bio") != null ? body.get("bio").toString().trim() : null);
        }
        if (body.containsKey("specialisationId") && body.get("specialisationId") != null) {
            Long specId = Long.parseLong(body.get("specialisationId").toString());
            specialisationRepository.findById(specId).ifPresent(doc::setSpecialisation);
        }

        return ResponseEntity.ok(doctorRepository.save(doc));
    }
}

