package com.example.mealTracker.service;

import com.example.mealTracker.domain.*;
import com.example.mealTracker.dto.*;
import com.example.mealTracker.mapper.MealItemMapper;
import com.example.mealTracker.mapper.MealLogMapper;
import com.example.mealTracker.mapper.UserMapper;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MealService {

    private final OpenAiService openAiService;
    private final MealItemMapper mealItemMapper;
    private final MealLogMapper mealLogMapper;
    private final UserMapper userMapper;
    private final AiRateLimitService aiRateLimitService;

    public List<MealItem> findItemsBySessionId(String userId, LocalDate date) {
        return mealItemMapper.findItemsByUser(userId, date);
    }


    @Transactional
    public MealMessageResponse handle(MealMessageRequest vo, String userId) {
        String msg = vo.message() == null ? "" : vo.message().trim();
        LocalDate mealDate = vo.date();

        if (mealDate == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "식단 날짜값이 비어있습니다.");
        }

        if (msg.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "식단 입력은 200자 이내로 입력해주세요.");
        }

        List<MealItem> items = buildFavoriteItems(vo.favorites(), userId, mealDate);
        boolean hasFavorites = !items.isEmpty();
        if (!hasFavorites && msg.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "기록할 음식을 입력해주세요.");
        }

        List<String> descriptions = new ArrayList<>();
        for (MealItem item : items) {
            descriptions.add(item.getName() + " ×" + item.getCount());
        }
        if (!msg.isBlank()) descriptions.add(msg);
        String userText = String.join(", ", descriptions);
        if (userText.codePointCount(0, userText.length()) > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "한 번에 기록할 음식이 너무 많아요.");
        }

        String reply = "즐겨찾기에 저장한 영양값으로 기록했어요.";
        if (!msg.isBlank()) {
            aiRateLimitService.checkLimit(userId);
            JsonNode action = openAiService.parseMealAction(msg);
            if (action == null || !action.path("items").isArray()) throw invalidAiResponse();
            JsonNode foods = action.path("items");
            if (foods.isEmpty()) {
                reply = hasFavorites ? "추가 입력에서 음식을 찾지 못해 즐겨찾기만 기록했어요."
                        : "입력에서 기록할 음식을 찾지 못했어요.";
            } else {
                for (JsonNode food : foods) {
                    String name = food.path("name").textValue();
                    if (name == null || name.isBlank()) throw invalidAiResponse();
                    int count = readInteger(food.path("count"), 1);
                    double calories = readInteger(food.path("calories"), 0);
                    double protein = readInteger(food.path("protein"), 0);
                    items.add(new MealItem(name.trim(), count, calories * count, protein * count, userId, mealDate));
                }
                String explanation = action.path("assistantText").asText("").trim();
                reply = (hasFavorites ? reply + "\n" : "")
                        + (explanation.isEmpty() ? "식단을 기록했어요." : explanation)
                        + "\nAI가 계산한 영양값은 실제와 다를 수 있어요.";
            }
        }

        // 모든 항목의 검증이 끝난 뒤 식단과 대화 로그를 함께 저장한다.
        insertLog(new MealLogRequest(userId, userText, Role.USER), mealDate);
        double calories = 0;
        double protein = 0;
        for (MealItem item : items) {
            mealItemMapper.insertItem(item);
            calories += item.getCalories();
            protein += item.getProtein();
        }
        String totals = items.isEmpty() ? "" : "\n이번 기록 합계 " + Math.round(calories)
                + "kcal · 단백질 " + Math.round(protein) + "g";
        // meal_log.log는 500자다. 합계는 남기고 긴 설명만 줄인다.
        int limit = 500 - totals.length();
        if (reply.codePointCount(0, reply.length()) > limit) {
            reply = reply.substring(0, reply.offsetByCodePoints(0, limit - 1)) + "…";
        }
        reply += totals;
        insertLog(new MealLogRequest(userId, reply, Role.GPT), mealDate);
        return buildResponse(reply, userId, mealDate);
    }

    private int readInteger(JsonNode value, int minimum) {
        if (!value.isIntegralNumber() || !value.canConvertToInt() || value.intValue() < minimum) {
            throw invalidAiResponse();
        }
        return value.intValue();
    }

    private ResponseStatusException invalidAiResponse() {
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI 응답을 처리하지 못했습니다.");
    }

    private List<MealItem> buildFavoriteItems(
             List<FavoriteSelectionRequest> selections,
             String userId,
             LocalDate mealDate
    ) {
        List<MealItem> items = new ArrayList<>();

        if (selections == null || selections.isEmpty()) {
            return items;
        }

        // 이름과 수량을 포함한 대화 로그가 500자를 넘는 요청은 조회 전에 거른다.
        if (selections.size() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "한 번에 기록할 음식이 너무 많아요.");
        }

        for (FavoriteSelectionRequest selection : selections) {
            // 즐겨찾기 id or 수량이 비었을경우
            if (selection == null || selection.id() == null || selection.id().isBlank() || selection.quantity() == null || selection.quantity() <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "즐겨찾기 ID와 수량을 확인해주세요.");
            }

            MealFavorite favorite = mealItemMapper.findFavoriteById(userId, selection.id());

            if (favorite == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "선택한 즐겨찾기를 찾을 수 없습니다.");
            }

            int quantity = selection.quantity();

            double calories = (double) favorite.getCalories() * quantity;
            double protein = (double) favorite.getProtein() * quantity;

            items.add(new MealItem(
                    favorite.getName(),
                    quantity,
                    calories,
                    protein,
                    userId,
                    mealDate
            ));
        }
        return items;
    }

    public void insertLog(MealLogRequest vo, LocalDate mealDate) {
        MealLog log = new MealLog(
                vo.getEmail(),
                vo.getLog(),
                vo.getRole(),
                mealDate
        );

        mealLogMapper.insertMealLog(log);
    }

    public MealMessageResponse buildResponse(String assistantText, String userId, LocalDate mealDate) {
        TodaySummary summary = calcSummary(userId, mealDate);

        return MealMessageResponse.normal(
                assistantText + "\n" + remainText(summary),
                summary,
                List.copyOf(mealItemMapper.findItemsByUser(userId, mealDate)),
                List.copyOf(mealLogMapper.getChatLogs(userId, mealDate))
        );
    }

    // 오늘의 칼로리 계산
    public TodaySummary calcSummary(String userId, LocalDate date) {
        double totalCal = 0;
        double totalPro = 0;

        if (date == null) date = LocalDate.now(ZoneId.of("Asia/Seoul"));

        for (MealItem it : mealItemMapper.findItemsByUser(userId, date)) {
            totalCal += it.getCalories();
            totalPro += it.getProtein();
        }

        MealTrackerUser user = userMapper.findByEmail(userId);
        return new TodaySummary(totalCal, totalPro, user.getTargetCalories(), user.getTargetProtein());
    }

    //남은 단백질/칼로리 제공
    private String remainText(TodaySummary s) {
        double remainPro = Math.max(0, s.getTargetProtein() - s.getTotalProtein());
        double remainCal = Math.max(0, s.getTargetCalories() - s.getTotalCalories());

        return "\n" +
                "남은 단백질 " + Math.round(remainPro) + "g"
                + "\n" +
                "남은 칼로리 " + Math.round(remainCal) + "kcal"
                ;
    }

    public TodayResponse getToday(String userId, LocalDate date) {
        if (userId == null) {
            return TodayResponse.empty();
        }

        TodaySummary summary = calcSummary(userId, date);
        List<MealItem> items = findItemsBySessionId(userId, date);
        List<MealLogResponse> chatLog = mealLogMapper.getChatLogs(userId, date);

        return TodayResponse.of(summary, items, chatLog);
    }

    public void deleteItem(String userId, Long itemId) {
        int deleted = mealItemMapper.deleteItem(userId, itemId);
        if (deleted == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    public void updateItem(UpdateItemRequest vo) {
        if (vo.getName() == null || vo.getName().isBlank() || vo.getCount() <= 0
                || !Double.isFinite(vo.getCalories()) || vo.getCalories() < 0
                || !Double.isFinite(vo.getProtein()) || vo.getProtein() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "음식명과 수량, 영양값을 확인해주세요.");
        }
        vo.setName(vo.getName().trim());
        MealItem item = vo.toEntity();
        int updated = mealItemMapper.updateItem(item);

        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    public List<FavoriteMealResponse> getFavoriteMeals(String userId) {
        return mealItemMapper.findFavoritesByUser(userId);
    }

    public void insertFavoriteMeal(FavoriteMealRequest vo) {
        if (vo.getId() == null || vo.getId().isBlank() || vo.getName() == null || vo.getName().isBlank()
                || vo.getCalories() == null || vo.getCalories() < 0
                || vo.getProtein() == null || vo.getProtein() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "음식명과 1회분 영양값을 확인해주세요.");
        }
        vo.setName(vo.getName().trim());
        MealFavorite item = vo.toEntity();
        int i = mealItemMapper.insertFavorites(item);

        if (i == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    public void deleteFavoriteMeal(FavoriteMealRequest vo) {
        // 삭제 요청에는 영양 정보가 없으므로 소유자와 ID만 사용한다.
        MealFavorite item = MealFavorite.builder().id(vo.getId()).userId(vo.getUserId()).build();
        int i = mealItemMapper.deleteFavorites(item);

        if (i == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

}

