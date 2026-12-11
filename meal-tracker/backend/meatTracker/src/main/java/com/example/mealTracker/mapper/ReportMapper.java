package com.example.mealTracker.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.List;

@Mapper
public interface ReportMapper {
    record Intake(LocalDate date, double calories, double protein) {}
    record Weight(LocalDate date, BigDecimal kg) {}

    List<Intake> meals(@Param("email") String email,
                       @Param("start") LocalDate start,
                       @Param("end") LocalDate end);

    List<Weight> weights(@Param("email") String email,
                         @Param("start") LocalDate start,
                         @Param("end") LocalDate end);

    void save(@Param("email") String email,
              @Param("date") LocalDate date,
              @Param("kg") BigDecimal kg);

    void delete(@Param("email") String email,
                @Param("date") LocalDate date);
}
