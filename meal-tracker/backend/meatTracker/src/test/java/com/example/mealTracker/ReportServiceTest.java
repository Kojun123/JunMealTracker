package com.example.mealTracker;

import com.example.mealTracker.domain.MealTrackerUser;
import com.example.mealTracker.mapper.*;
import com.example.mealTracker.service.ReportService;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReportServiceTest {
    final ReportMapper mapper = mock(ReportMapper.class);
    final UserMapper users = mock(UserMapper.class);
    final ReportService service = new ReportService(mapper, users);

    // 연도가 바뀌는 주도 월요일부터 일요일까지 조회하는지 확인
    @Test void weekAcrossYears() {
        when(users.findByEmail("a")).thenReturn(new MealTrackerUser("a"));
        service.week("a", LocalDate.of(2027,1,3));
        var monday = LocalDate.of(2026,12,28);
        verify(mapper).meals("a", monday, monday.plusDays(7));
        verify(mapper).weights("a", monday, monday.plusDays(7));
    }

    // 윤년 2월의 조회 범위를 다음 달 1일 직전까지 설정하는지 확인
    @Test void leapMonth() {
        when(users.findByEmail("a")).thenReturn(new MealTrackerUser("a"));
        service.month("a", YearMonth.of(2024,2));
        var start = LocalDate.of(2024,2,1);
        verify(mapper).meals("a",start,start.plusMonths(1));
        verify(mapper).weights("a",start,start.plusMonths(1));
    }

    // 잘못된 체중값과 미래 날짜는 저장하지 않고 예외를 반환하는지 확인
    @Test void invalidMeasurements() {
        for (String kg : new String[]{"0","-1","1000","65.123"})
            assertThrows(ResponseStatusException.class,()->service.save("a",LocalDate.EPOCH,new BigDecimal(kg)));
        assertThrows(ResponseStatusException.class,()->service.save("a",LocalDate.MAX,BigDecimal.TEN));
        verifyNoInteractions(mapper);
    }

    //체중 저장, 삭제 시 사용자와 측정 날짜를 매퍼에 전달하는지 확인
    @Test void scopedWrites() {
        var kg = new BigDecimal("72.35");
        service.save("a",LocalDate.EPOCH,kg);
        service.delete("a",LocalDate.EPOCH);
        verify(mapper).save("a",LocalDate.EPOCH,kg);
        verify(mapper).delete("a",LocalDate.EPOCH);
    }
}
