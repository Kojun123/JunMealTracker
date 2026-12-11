package com.example.mealTracker.controller;

import com.example.mealTracker.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;
import java.security.Principal;
import java.time.*;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/report")
@RequiredArgsConstructor
public class ReportController {
    private final ReportService service;
    public record Measurement(BigDecimal kg) {}

    @GetMapping
    public ReportService.PeriodReport month(Principal user,
            @RequestParam @DateTimeFormat(pattern="uuuu-MM") YearMonth month) {
        return service.month(user.getName(), month);
    }

    @GetMapping("/week")
    public ReportService.PeriodReport week(Principal user, @RequestParam LocalDate date) {
        return service.week(user.getName(), date);
    }

    @PutMapping("/weight/{date}")
    public void save(Principal user, @PathVariable LocalDate date, @RequestBody Measurement body) {
        service.save(user.getName(), date, body.kg());
    }

    @DeleteMapping("/weight/{date}")
    public void delete(Principal user, @PathVariable LocalDate date) {
        service.delete(user.getName(), date);
    }
}
