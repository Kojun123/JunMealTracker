import { useMemo, useRef, useState } from "react";
import { buildMealRequest } from "../lib/mealRequest";
import Icon from "./DashboardIcon";

const Token = ({ token, onRemove }) => <span className="jm-token">
  <span>{token.name}</span><span className="jm-token-qty">×{token.qty}</span>
  <button type="button" onClick={onRemove} aria-label={`${token.name} 선택 취소`}><Icon name="close" size={14} /></button>
</span>;
const Chip = ({ label, onClick }) => <button type="button" onClick={onClick} className="jm-chip" title={label}><Icon name="plus" size={14} /><span>{label}</span></button>;

export default function Composer({
  input,
  setInput,
  onSend,
  loading,
  disabled = false,
  recentItems = [],
  favorites = [],
  onOpenFavoritesSheet,
}) {
  // 수량 토큰
  const [tokens, setTokens] = useState([]); // [{ name, qty }]
  const textRef = useRef(null);
  const sendingRef = useRef(false);

  const addToken = (token, source) => {

    const n = (token.name ?? "").trim();
    if (!n) return;

    setTokens((prev) => {
      const idx = prev.findIndex((t) => t.source === source && t.id === token.id);
      if (idx >= 0) {
        const next = prev.slice();
        next[idx] = { ...next[idx], qty: (next[idx].qty ?? 1) + 1 };
        return next;
      }
      return [{...token, source, qty:1}, ...prev];
    });

    requestAnimationFrame(() => textRef.current?.focus?.());
  };

  const removeToken = (token) => {
    setTokens((prev) => prev.filter((t) => t.id !== token.id || t.source !== token.source));
    requestAnimationFrame(() => textRef.current?.focus?.());
  };

  const decLastToken = () => {
    setTokens((prev) => {
      if (prev.length === 0) return prev;
      const lastIdx = prev.length - 1;
      const last = prev[lastIdx];

      if (last.qty > 1) {
        const next = prev.slice();
        next[lastIdx] = { ...last, qty: last.qty - 1 };
        return next;
      }
      return prev.slice(0, -1);
    });
  };


  const request = useMemo(() => buildMealRequest(tokens, input), [tokens, input]);

  const handleSend = async () => {
    if (!request.preview || loading || sendingRef.current) return;
    sendingRef.current = true;
    try {
      if (await onSend(request)) {
        setTokens([]);
        setInput("");
      }
    } finally {
      sendingRef.current = false;
    }
  };

  return <div className="jm-composer">
    <fieldset disabled={loading || disabled}>
      <label htmlFor="meal-message" className="jm-composer-label">무엇을 드셨나요?</label>
      <p id="meal-input-help" className="jm-composer-description">먹은 음식과 수량을 편하게 적어주세요.</p>
      <div className={`jm-entry ${loading ? "is-loading" : ""}`}>
        <div className="jm-entry-field">
          {tokens.length > 0 && <div className="jm-tokens">{tokens.map(t => <Token key={t.source + "-" + t.id} token={t} onRemove={() => removeToken(t)} />)}</div>}
          <input id="meal-message" ref={textRef} value={input} aria-describedby="meal-input-help meal-input-error"
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.isComposing || e.nativeEvent.isComposing) return;
              if (e.key === "Backspace" && !(input ?? "").length && tokens.length) { e.preventDefault(); decLastToken(); }
              if (e.key === "Enter") { e.preventDefault(); handleSend(); }
            }}
            placeholder={tokens.length ? "" : "예: 계란 2개, 닭가슴살 1개"}
             />
        </div>
        <button onClick={handleSend} disabled={loading || !request.preview} type="button" className="jm-button jm-button-primary jm-send">
          {loading ? <span className="jm-spinner" aria-hidden="true" /> : <Icon name="arrow" size={19} />}<span>{loading ? "기록하는 중" : "기록하기"}</span>
        </button>
      </div>
      <div className="jm-entry-hint"><span><Icon name="spark" size={14} />{request.favorites.length ? "자주 먹는 것은 저장된 영양값으로 기록해요" : "AI가 계산한 영양값은 실제와 다를 수 있어요"}</span><span className="jm-enter-hint">Enter로 기록</span></div>
      <div className="jm-shortcuts">
        {recentItems.length > 0 && <div className="jm-shortcut-row"><span className="jm-shortcut-label">최근 먹은 것</span><div className="jm-chips">{recentItems.map(item => <Chip key={item.id} label={item.name} onClick={() => addToken(item, "recent")} />)}</div></div>}
        <div className="jm-shortcut-row"><span className="jm-shortcut-label">자주 먹는 것</span><div className="jm-chips">{favorites.map(item => <Chip key={`fav-${item.id}`} label={item.name} onClick={() => addToken(item, "favorite")} />)}<button type="button" className="jm-chip jm-chip-add" onClick={onOpenFavoritesSheet}><Icon name="plus" size={14} />추가</button></div><button type="button" className="jm-text-button" onClick={onOpenFavoritesSheet}>관리</button></div>
      </div>
    </fieldset>
  </div>;
}
