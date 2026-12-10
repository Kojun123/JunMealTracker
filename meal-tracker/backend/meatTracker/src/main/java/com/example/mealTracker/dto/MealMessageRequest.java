package com.example.mealTracker.dto;

import java.time.LocalDate;
import java.util.List;

public record MealMessageRequest(String message, LocalDate date, List<FavoriteSelectionRequest> favorites) {}

