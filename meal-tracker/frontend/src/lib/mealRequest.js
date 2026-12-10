// 즐겨찾기의 영양값은 서버가 로그인한 사용자의 등록 정보에서 조회한다.
export function buildMealRequest(tokens, input) {
  const favorites = [];
  const parts = [];
  const labels = [];
  for (const token of [...tokens].reverse()) {
    const label = token.name + " ×" + token.qty;
    if (token.source === "favorite") {
      favorites.push({ id: token.id, quantity: token.qty });
      labels.push(label);
    } else {
      parts.push(label + " (1개당 단백질 " + token.protein + "g, " + token.calories + "kcal)");
    }
  }
  if (input.trim()) parts.push(input.trim());
  const message = parts.join(", ");
  return { message, favorites, preview: [...labels, ...parts].join(", ") };
}
