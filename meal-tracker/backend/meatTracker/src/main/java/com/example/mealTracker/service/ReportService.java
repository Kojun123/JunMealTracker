package com.example.mealTracker.service;

import com.example.mealTracker.mapper.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.List;
import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class ReportService {
    private final ReportMapper reports;
    private final UserMapper users;

    public record PeriodReport(int calories, int protein, List<ReportMapper.Intake> meals,
                          List<ReportMapper.Weight> weights) {}

    public PeriodReport month(String email, YearMonth month) {
        return range(email, month.atDay(1), month.plusMonths(1).atDay(1));
    }

    public PeriodReport week(String email, LocalDate date) {
        LocalDate monday = date.with(DayOfWeek.MONDAY);
        return range(email, monday, monday.plusWeeks(1));
    }

    private PeriodReport range(String email, LocalDate start, LocalDate end) {
        var user = users.findByEmail(email);
        if (user == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return new PeriodReport(user.getTargetCalories(), user.getTargetProtein(),
                reports.meals(email, start, end), reports.weights(email, start, end));
    }

    public void save(String email, LocalDate date, BigDecimal kg) {
        if (date.isAfter(LocalDate.now(ZoneId.of("Asia/Seoul"))) || kg == null ||
                kg.signum() <= 0 || kg.compareTo(BigDecimal.valueOf(1000)) >= 0 ||
                kg.stripTrailingZeros().scale() > 2)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        reports.save(email, date, kg);
    }

    public void delete(String email, LocalDate date) {
        reports.delete(email, date);
    }
}
