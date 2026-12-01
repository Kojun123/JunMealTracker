import { useMemo, useRef, useState } from "react";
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
  recentItems = [],
  favorites = [],
  onOpenFavoritesSheet,
}) {
  // 수량 토큰
  const [tokens, setTokens] = useState([]); // [{ name, qty }]
  const textRef = useRef(null);
  const sendingRef = useRef(false);

  const addToken = (token) => {
    const n = (token.name ?? "").trim();
    if (!n) return;

    setTokens((prev) => {
      const idx = prev.findIndex((t) => t.name === n);      
      if (idx >= 0) {
        const next = prev.slice();
        next[idx] = { ...next[idx], qty: (next[idx].qty ?? 1) + 1 };
        return next;
      }      
      return [{...token, qty:1}, ...prev];
    });

    requestAnimationFrame(() => textRef.current?.focus?.());
  };

  const removeTokenById = (id) => {
    setTokens((prev) => prev.filter((t) => t.id !== id));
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

  
  const combinedText = useMemo(() => {
    const t = (input ?? "").trim();

    const tokenText = tokens
      .slice()
      .reverse()
      .map((x) => (`${x.name} x${x.qty} (단백질 : ${x.protein}g) (${x.calories}kcal)`))
      .join(", ");

    if (!tokenText) return t;
    if (!t) return tokenText;
    return `${tokenText}, ${t}`;
  }, [tokens, input]);

  const handleSend = async () => {
    const text = combinedText.trim();

    if (!text || loading || sendingRef.current) return;
    sendingRef.current = true; // 전송 시작 : 잠금

    try{
      const started = await onSend(text);

      if (started) {
        setTokens([]);
        setInput("");
      }
    } finally{
      sendingRef.current = false; // 전송 종료 : 잠금 해제
    }   
    
    
  };


  return <div className="jm-composer">
    <fieldset disabled={loading}>
      <label htmlFor="meal-message" className="jm-composer-label">무엇을 드셨나요?</label>
      <p id="meal-input-help" className="jm-composer-description">먹은 음식과 수량을 편하게 적어주세요.</p>
      <div className={`jm-entry ${loading ? "is-loading" : ""}`}>
        <div className="jm-entry-field">
          {tokens.length > 0 && <div className="jm-tokens">{tokens.map(t => <Token key={t.id ?? t.name} token={t} onRemove={() => removeTokenById(t.id)} />)}</div>}
          <input id="meal-message" ref={textRef} value={input} aria-describedby="meal-input-help meal-input-error"
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.isComposing || e.nativeEvent.isComposing) return;
              if (e.key === "Backspace" && !(input ?? "").length && tokens.length) { e.preventDefault(); decLastToken(); }
              if (e.key === "Enter") { e.preventDefault(); handleSend(); }
            }}
            // placeholder={tokens.length ? "" : "예: 계란 2개, 닭가슴살 1개"}
             />
        </div>
        <button onClick={handleSend} disabled={loading || !combinedText.trim()} type="button" className="jm-button jm-button-primary jm-send">
          {loading ? <span className="jm-spinner" aria-hidden="true" /> : <Icon name="arrow" size={19} />}<span>{loading ? "기록하는 중" : "기록하기"}</span>
        </button>
      </div>
      <div className="jm-entry-hint"><span><Icon name="spark" size={14} />AI가 음식과 영양 정보를 정리해요</span><span className="jm-enter-hint">Enter로 기록</span></div>
      <div className="jm-shortcuts">
        {recentItems.length > 0 && <div className="jm-shortcut-row"><span className="jm-shortcut-label">최근 먹은 것</span><div className="jm-chips">{recentItems.map(item => <Chip key={item.id} label={item.name} onClick={() => addToken(item)} />)}</div></div>}
        <div className="jm-shortcut-row"><span className="jm-shortcut-label">자주 먹는 것</span><div className="jm-chips">{favorites.map(item => <Chip key={`fav-${item.id}`} label={item.name} onClick={() => addToken(item)} />)}<button type="button" className="jm-chip jm-chip-add" onClick={onOpenFavoritesSheet}><Icon name="plus" size={14} />추가</button></div><button type="button" className="jm-text-button" onClick={onOpenFavoritesSheet}>관리</button></div>
      </div>
    </fieldset>
  </div>;
}
