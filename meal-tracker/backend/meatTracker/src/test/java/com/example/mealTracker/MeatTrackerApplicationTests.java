package com.example.mealTracker;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

// 키가 없어도 애플리케이션 구성을 검증
@SpringBootTest(properties = {
        "JWT_SECRET=test-only-placeholder-for-context-loading",
        "OPENAI_API_KEY=dummy"
})
class MeatTrackerApplicationTests {

    @Test
    void contextLoads() {
    }

}
