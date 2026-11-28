package com.medichannel.service;

import com.medichannel.dto.DoctorDtos;
import com.medichannel.entity.DoctorEntity;
import com.medichannel.entity.SpecialisationEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.DoctorRepository;
import com.medichannel.repository.FeedbackRepository;
import com.medichannel.repository.SpecialisationRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class DoctorService {

    private final DoctorRepository doctorRepository;
    private final SpecialisationRepository specialisationRepository;
    private final FeedbackRepository feedbackRepository;

    public DoctorService(DoctorRepository doctorRepository,
                         SpecialisationRepository specialisationRepository,
                         FeedbackRepository feedbackRepository) {
        this.doctorRepository = doctorRepository;
        this.specialisationRepository = specialisationRepository;
        this.feedbackRepository = feedbackRepository;
    }

    @Cacheable("specialisations")
    public List<SpecialisationEntity> getAllSpecialisations() {
        return specialisationRepository.findAll();
    }

    @Cacheable("doctors")
    public List<DoctorDtos.DoctorSummary> getAllDoctors() {
        return doctorRepository.findAll().stream()
                .map(this::mapToSummary)
                .toList();
    }

    @Cacheable(value = "doctors", key = "#id")
    public DoctorDtos.DoctorSummary getDoctorById(Long id) {
        DoctorEntity doctor = doctorRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Doctor not found with id: " + id));
        return mapToSummary(doctor);
    }

    @CacheEvict(value = {"doctors", "specialisations"}, allEntries = true)
    public void evictCaches() {
        // Automatically clears the cache upon doctor/specialisation modifications
    }

    private DoctorDtos.DoctorSummary mapToSummary(DoctorEntity d) {
        Double avgRating = feedbackRepository.getAverageRatingForDoctor(d.getId());
        return new DoctorDtos.DoctorSummary(
                d.getId(),
                d.getUser().getId(),
                d.getFullName(),
                d.getSlmcRegNumber(),
                d.getSpecialisation().getId(),
                d.getSpecialisation().getName(),
                d.getQualifications(),
                d.getFee(),
                d.getBio(),
                avgRating != null ? Math.round(avgRating * 10.0) / 10.0 : 5.0
        );
    }
}

