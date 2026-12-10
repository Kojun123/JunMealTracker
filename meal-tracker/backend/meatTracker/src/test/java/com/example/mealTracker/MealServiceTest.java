package com.example.mealTracker;

import com.example.mealTracker.domain.*;
import com.example.mealTracker.dto.*;
import com.example.mealTracker.mapper.*;
import com.example.mealTracker.service.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class MealServiceTest {
    private final MealItemMapper meals = mock(MealItemMapper.class);
    private final MealLogMapper logs = mock(MealLogMapper.class);
    private final OpenAiService ai = mock(OpenAiService.class);
    private final AiRateLimitService limit = mock(AiRateLimitService.class);
    private final UserMapper users = mock(UserMapper.class);
    private final MealService service = new MealService(ai, meals, logs, users, limit);
    private final LocalDate date = LocalDate.of(2026, 11, 27);
    private final List<FavoriteSelectionRequest> selected = List.of(new FavoriteSelectionRequest("f", 2));

    private void prepareFavorite() {
        // 한 개 기준 영양값을 등록하고 실제 DB와 외부 API는 호출하지 않는다.
        when(users.findByEmail("u")).thenReturn(new MealTrackerUser("u"));
        when(meals.findFavoriteById("u", "f")).thenReturn(
                MealFavorite.builder().name("두유").calories(120).protein(8).build());
    }

    @Test void favoritesSkipAiAndMultiplyOnce() {
        prepareFavorite();
        service.handle(new MealMessageRequest("", date, selected), "u");
        verifyNoInteractions(ai, limit);
        verify(meals).insertItem(argThat(i -> i.getCount() == 2 && i.getCalories() == 240
                && i.getProtein() == 16 && date.equals(i.getMealDate()) && "u".equals(i.getUserId())));
        verify(logs, times(2)).insertMealLog(any());
    }

    @Test void mixedInputCombinesBothSources() throws Exception {
        prepareFavorite();
        when(ai.parseMealAction("계란")).thenReturn(new ObjectMapper().readTree("""
                {"items":[{"name":"계란","count":2,"calories":70,"protein":6}]}
                """));
        var result = service.handle(new MealMessageRequest("계란", date, selected), "u");
        verify(limit).checkLimit("u");
        verify(meals, times(2)).insertItem(any());
        assertTrue(result.assistantText().contains("380kcal · 단백질 28g"));
    }

    @Test void missingOrForeignFavoriteIsRejected() {
        // 다른 계정의 항목도 조회 결과가 없을 때와 동일하게 처리한다.
        var ex = assertThrows(ResponseStatusException.class, () ->
                service.handle(new MealMessageRequest("계란", date, selected), "other"));
        assertEquals(404, ex.getStatusCode().value());
        verify(meals).findFavoriteById("other", "f");
        verifyNoInteractions(ai, logs);
        verify(meals, never()).insertItem(any());
    }

    @Test void invalidAiResultDoesNotPartiallySave() throws Exception {
        prepareFavorite();
        when(ai.parseMealAction("계란")).thenReturn(new ObjectMapper().readTree("""
                {"items":[{"name":"계란","count":1}]}
                """));
        var ex = assertThrows(ResponseStatusException.class, () ->
                service.handle(new MealMessageRequest("계란", date, selected), "u"));
        assertEquals(502, ex.getStatusCode().value());
        verify(meals, never()).insertItem(any());
        verifyNoInteractions(logs);
    }

    @Test void noFoodKeepsFavoriteAndSupportsLegacyRequests() throws Exception {
        prepareFavorite();
        when(ai.parseMealAction("안녕")).thenReturn(new ObjectMapper().readTree("{\"items\":[]}"));
        assertTrue(service.handle(new MealMessageRequest("안녕", date, selected), "u")
                .assistantText().contains("즐겨찾기만"));
        assertTrue(service.handle(new MealMessageRequest("안녕", date, null), "u")
                .assistantText().contains("기록할 음식을 찾지 못했어요"));
        verify(meals).insertItem(any());
    }

    @Test void missingNutritionIsDifferentFromExplicitZero() {
        // 빈 칸을 실제 0g으로 저장하면 이후 모든 즐겨찾기 기록이 부정확해진다.
        var request = new FavoriteMealRequest("f", "차", 0, 0);
        request.setUserId("u");
        request.setProtein(null);
        var ex = assertThrows(ResponseStatusException.class, () -> service.insertFavoriteMeal(request));
        assertEquals(400, ex.getStatusCode().value());
        verifyNoInteractions(meals);
        request.setProtein(0);
        when(meals.insertFavorites(any())).thenReturn(1);
        service.insertFavoriteMeal(request);
        verify(meals).insertFavorites(argThat(i -> i.getProtein() == 0));
    }

    @Test void deletingFavoriteRequiresOnlyItsIdAndOwner() {
        var request = new FavoriteMealRequest();
        request.setId("f");
        request.setUserId("u");
        when(meals.deleteFavorites(any())).thenReturn(1);
        service.deleteFavoriteMeal(request);
        verify(meals).deleteFavorites(argThat(i -> "f".equals(i.getId()) && "u".equals(i.getUserId())));
    }
}
