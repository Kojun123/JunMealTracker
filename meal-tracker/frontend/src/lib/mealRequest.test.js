import test from "node:test";
import assert from "node:assert/strict";
import { buildMealRequest } from "./mealRequest.js";

const favorite = { source: "favorite", id: "a", name: "두유", qty: 2, calories: 120, protein: 8 };

test("즐겨찾기만 선택하면 AI 입력은 비우고 ID와 수량만 보낸다", () => {
  assert.deepEqual(buildMealRequest([favorite], "  "), {
    message: "", favorites: [{ id: "a", quantity: 2 }], preview: "두유 ×2",
  });
});

test("이름이 같아도 최근 음식과 직접 입력만 AI에 전달한다", () => {
  // 출처가 다르면 같은 이름의 음식도 각각 한 번씩 기록해야 한다.
  const recent = { ...favorite, source: "recent", id: "recent-a", qty: 1 };
  const result = buildMealRequest([recent, favorite], " 계란 ");
  assert.equal(result.message, "두유 ×1 (1개당 단백질 8g, 120kcal), 계란");
  assert.deepEqual(result.favorites, [{ id: "a", quantity: 2 }]);
});

test("일반 입력은 앞뒤 공백만 제거하고 빈 입력은 전송하지 않는다", () => {
  assert.equal(buildMealRequest([], " 밥 반 공기 ").message, "밥 반 공기");
  assert.equal(buildMealRequest([], "  ").preview, "");
});
