package com.medichannel.controller;

import com.medichannel.dto.DoctorDtos;
import com.medichannel.entity.SpecialisationEntity;
import com.medichannel.service.DoctorService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api")
public class DoctorController {

    private final DoctorService doctorService;

    public DoctorController(DoctorService doctorService) {
        this.doctorService = doctorService;
    }

    @GetMapping("/specialisations")
    public ResponseEntity<List<SpecialisationEntity>> getSpecialisations() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
                .body(doctorService.getAllSpecialisations());
    }

    @GetMapping("/doctors")
    public ResponseEntity<List<DoctorDtos.DoctorSummary>> getDoctors() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
                .body(doctorService.getAllDoctors());
    }

    @GetMapping("/doctors/{id}")
    public ResponseEntity<DoctorDtos.DoctorSummary> getDoctorById(@PathVariable Long id) {
        return ResponseEntity.ok(doctorService.getDoctorById(id));
    }
}

