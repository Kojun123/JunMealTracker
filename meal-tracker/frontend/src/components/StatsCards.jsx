const number = value => Math.max(0, Math.round(Number(value) || 0));
const format = value => value.toLocaleString("ko-KR");

export default function StatsCards({ summary, user, itemsCount }) {
  const nutrients = [
    { name: "칼로리", value: number(summary?.totalCalories), target: number(user?.targetCalories), unit: "kcal", tone: "calories" },
    { name: "단백질", value: number(summary?.totalProtein), target: number(user?.targetProtein), unit: "g", tone: "protein" },
  ];
  return <div className="jm-stats">
    {nutrients.map(({ name, value, target, unit, tone }) => {
      const percent = target > 0 ? Math.round(value / target * 100) : 0;
      return <div className={`jm-nutrient jm-nutrient-${tone}`} key={name}>
        <div className="jm-nutrient-heading"><span>{name}</span><span>{target > 0 ? `${percent}%` : "목표 미설정"}</span></div>
        <div className="jm-nutrient-value"><strong>{format(value)}</strong><span>/ {format(target)} {unit}</span></div>
        <progress max={100} value={Math.min(100, percent)} aria-label={`${name} 목표 달성률`} />
        <p>{target > 0 ? <><strong>{format(Math.abs(target - value))} {unit}</strong>{value > target ? " 목표보다 더 섭취했어요" : " 목표까지 남았어요"}</> : "목표 설정에서 하루 기준을 정해보세요"}</p>
      </div>;
    })}
    <div className="jm-record-count"><span>기록한 음식</span><strong>{itemsCount}<small>개</small></strong></div>
  </div>;
}
