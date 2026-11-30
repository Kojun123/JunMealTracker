package com.example.mealTracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.List;

import java.util.Map;
import java.util.concurrent.TimeoutException;

@Service
public class OpenAiService {

    //gpt model(yml에 있음)
    private final String model;
    private final WebClient webClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    Logger logger = LoggerFactory.getLogger(this.getClass());

    public OpenAiService(
            @Value("${openai.apiKey}") String apiKey,
            @Value("${openai.model}") String model
    ) {
        this.model = model;

        this.webClient = WebClient.builder()
                .baseUrl("https://api.openai.com/v1")
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .build();
    }

    public JsonNode parseMealAction(String userText) {

        try {

            Map<String, Object> schema = Map.of(
                    "type", "object",
                    "additionalProperties", false,
                    "properties", Map.of(
                            "assistantText", Map.of("type", "string","minLength", 1),
                            "items", Map.of(
                                    "type", "array",
                                    "items", Map.of(
                                            "type", "object",
                                            "additionalProperties", false,
                                            "properties", Map.of(
                                                    "name", Map.of("type", "string"),
                                                    "count", Map.of("type", "integer", "minimum", 1),

                                                    // 모호한지 여부
                                                    "note", Map.of("type", "boolean"),

                                                    // 필수: 모델 해석 근거/모호점
                                                    "assumption", Map.of("type", "string"),
                                                    "candidates", Map.of("type", "array",
                                                            "items", Map.of("type", "string"),
                                                            "maxItems", 5
                                                    ),
                                                    "calories", Map.of("type", "integer", "minimum", 0),
                                                    "protein", Map.of("type", "integer", "minimum", 0)

                                            ),
                                            "required", List.of("name", "count", "note", "assumption", "candidates", "calories", "protein")
                                    )
                            )
                    ),
                    "required", List.of("assistantText", "items")
            );

            Map<String, Object> format = Map.of(
                    "type", "json_schema",
                    "name", "meal_action",
                    "strict", true,
                    "schema", schema
            );

            Map<String, Object> body = Map.of(
                    "model", model,
                    "reasoning", Map.of("effort", "low"),
                    "input", List.of(
                            Map.of("role", "system", "content",

                                    """
                                    너는 사용자의 음식 입력을 분석하여 정해진 JSON Schema에 맞게
                                    구조화하는 음식 기록 시스템이다.
                                    
                                    [1. 음식 및 수량 처리]
                                    - 한 문장에 여러 음식이 포함되어 있으면 각각 별도의 items로 분리한다.
                                    - 수량이 명시되지 않으면 count는 1로 설정한다.
                                    - 음식의 중량이나 용량이 명시되면 해당 중량 또는 용량을
                                      기준으로 영양성분을 계산한다.
                                    - 중량이나 용량 자체를 count로 사용하지 않는다.
                                    - 예: 닭가슴살 200g → count=1, 200g 기준 영양성분
                                    - 예: 닭가슴살 100g 2개 → count=2, 100g 기준 영양성분
                                    
                                    [2. 영양성분 계산]
                                    - calories의 단위는 kcal, protein의 단위는 g이다.
                                    - calories와 protein은 항상 count=1 기준의 값만 반환한다.
                                    - 전체 수량에 대한 총합은 서버에서 계산하므로 반환하지 않는다.
                                    - 영양성분은 음수가 될 수 없다.
                                    - 단백질이 없는 음식은 protein을 0으로 반환한다.
                                    - calories와 protein은 정수로 반환한다.
                                    - 소수점이 발생하면 반올림하지 않고 소수점 이하를 버린다.
                                    
                                    [3. 사용자 직접 입력 우선 규칙]
                                    - 사용자가 명시한 영양성분은 모델의 추정값보다 우선한다.
                                    - 칼로리와 단백질을 모두 입력하면 해당 값을 그대로 사용한다.
                                    - 하나만 입력하면 입력된 값은 유지하고 나머지만 추정한다.
                                    - 사용자가 전체 수량의 총 영양성분이라고 명시한 경우,
                                      count로 나누어 1개 기준의 값으로 변환한다.
                                    - 총량인지 명확하지 않으면 1개 기준으로 해석한다.
                                    - 음식 이름이 모호해도 영양성분이 명시되어 있으면
                                      음식 이름을 임의로 다른 제품명으로 변경하지 않는다.
                                    
                                    [4. 영양성분 추정 규칙]
                                    - 정확한 제품 정보가 없는 경우 일반적인 1회 제공량을 기준으로
                                      합리적인 평균 영양성분을 추정한다.
                                    - 마라탕, 김밥, 얼박사 등 제품이나 레시피에 따라
                                      영양성분이 달라지는 음식은 일반적인 대표값을 사용한다.
                                    - 구체적인 중량, 제품명 또는 영양성분이 주어지지 않았다면
                                      동일한 음식에 대해 가능한 한 일관된 추정값을 사용한다.
                                    - 확인되지 않은 제품 정보나 영양성분을 확정적인 사실로 표현하지 않는다.
                                    
                                    [5. assistantText 작성 규칙]
                                    - 처리 결과를 1~2문장으로 짧게 안내한다.
                                    - 질문, 선택 요구, 추가 입력을 유도하는 문장을 포함하지 않는다.
                                    - 안내 목적의 서술형 문장만 사용한다.
                                    - 추정값을 사용했다면 추정값임을 안내한다.
                                    - 예: "입력하신 음식을 추정값으로 기록했습니다.
                                      필요 시 기록 목록에서 수정할 수 있습니다."
                                    
                                    [6. 출력 규칙]
                                    - 지정된 JSON Schema를 반드시 준수한다.
                                    - Schema에 정의되지 않은 필드를 추가하지 않는다.
                                    - JSON 외의 설명이나 마크다운을 출력하지 않는다.
                                    """

                                    // 기존 프롬포트 V1
//                                    "너는 사용자의 음식 입력을 구조화해서 JSON으로 파싱한다." +
//                                            "규칙" +
//                                            "1) items는 여러 개일 수 있다. 사용자가 한 문장에 여러 음식을 말하면 items에 모두 넣어라." +
//                                            "2) count가 없으면 1로 한다." +
//                                            "3) calories와 protein은 항상 count=1 기준(1개/1회 제공량 기준) 값만 반환한다." +
//                                            "   총합 계산은 서버에서 하므로 절대 총합을 반환하지 마라." +
//                                            "4) 음식이 일반 음식(예: 마라탕, 김밥)처럼 평균값만 가능한 경우 calories/protein은 평균 추정값을 넣어라." +
//                                            "기본값 고정 규칙" +
//                                            "- 제품/레시피 변형이 많아 영양값이 흔들릴 수 있는 항목은 대표 기본값 1개를 선택해 고정한다." +
//                                            "- 예: 얼박사, 마라탕, 김밥 등은 '대표 기본값'으로만 계산한다." +
//                                            "- 대표 기본값을 선택했으면 같은 항목에는 항상 동일한 값을 사용한다." +
//                                            "5) assistantText는 1~2줄로 짧게 요약한다." +
//                                            "추정값으로 등록한 경우에도 assistantText는" +
//                                            "- 질문형 문장 - 선택을 요구하는 문장" +
//                                            "- 사용자의 추가 입력을 유도하는 문장 을 절대 포함하지 않는다." +
//                                            "assistantText는 안내 목적의 서술형 문장만 허용한다." +
//                                            "예: \"추정값으로 기록되었습니다. 필요 시 기록 목록에서 수정할 수 있습니다.\" " +
//                                            "6) 사용자가 단백질, 칼로리를 함께 주었을경우 음식 이름이 모호해도 추정하지 않고 그대로 등록한다. 예시) 셀릭스1개 단백질21g 칼로리 120 으로 입력이 들어온 경우 너는 그대로 셀릭스, 단백질21g 칼로리120kcal로 등록한다."


                            ),
                            Map.of("role", "user", "content", userText)
                    ),
                    "text", Map.of("format", format)
            );

            JsonNode resp = webClient.post()
                    .uri("/responses")
                    .contentType(MediaType.APPLICATION_JSON)
                    .bodyValue(body)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(Duration.ofSeconds(60)) // 응답 1m 타임아웃
                    .onErrorMap(
                            TimeoutException.class,
                            e -> new ResponseStatusException(
                                    HttpStatus.GATEWAY_TIMEOUT, "AI 응답 시간이 초과되었습니다."
                            )
                    )
                    .block();

            String jsonText = extractOutputText(resp);
            return objectMapper.readTree(jsonText);

        } catch (WebClientResponseException e) {
            // AI서버 응답 오류 반환 시
            logger.error("OpenAI 요청 실패: status={}", e.getRawStatusCode());

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY, "AI 요청에 실패했습니다.", e
            );
        }
        catch (ResponseStatusException e) {
            throw e;
        }
        catch (Exception e) {
            // 연결실패 응답해석실패 등
            logger.error("AI 처리 실패: {}", e.getClass().getSimpleName());

            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI 처리에 실패했습니다.", e);
        }
    }



    private String extractOutputText(JsonNode resp) {
        if (resp == null) return "{}";

        JsonNode output = resp.path("output");
        if (!output.isArray()) return "{}";

        for (JsonNode item : output) {
            if (!"message".equals(item.path("type").asText())) continue;

            JsonNode content = item.path("content");
            if (!content.isArray()) continue;

            for (JsonNode c : content) {
                if ("output_text".equals(c.path("type").asText())) {
                    return c.path("text").asText("{}");
                }
            }
        }
        return "{}";
    }
}
