package com.medichannel.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class ReportDtos {

    public record ManagerDashboardReport(
            long totalSessionsToday,
            long totalAppointmentsToday,
            long physicalAppointmentsToday,
            long onlineAppointmentsToday,
            double noShowRatePercentage,
            BigDecimal totalRevenue,
            List<DoctorPerformance> topDoctors
    ) {}

    public record DoctorPerformance(
            Long doctorId,
            String doctorName,
            String specialisation,
            long totalPatients,
            BigDecimal revenueGenerated,
            Double averageRating
    ) {}
}

