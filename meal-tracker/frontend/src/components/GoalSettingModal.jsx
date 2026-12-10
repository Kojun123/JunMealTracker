import { useState } from "react";
import Icon from "./DashboardIcon";
import useDialogFocus from "./useDialogFocus";

export default function GoalSettingModal({ open, saving, targetCalories, setTargetCalories, targetProtein, setTargetProtein, onClose, onSave }) {
  const [inputError, setInputError] = useState("");
  const panel = useDialogFocus(open, onClose);
  const handleIntegerChange = (value, setter) => {
    if (!/^\d*$/.test(value)) { setInputError("목표값은 소수점 없이 정수로 입력해주세요."); return; }
    setInputError(""); setter(value);
  };
  if (!open) return null;
  return <div className="jm-modal-overlay" onMouseDown={onClose}><div ref={panel} className="jm-dialog" role="dialog" aria-modal="true" aria-labelledby="goal-title" aria-describedby="goal-description" onMouseDown={e => e.stopPropagation()}>
    <div className="jm-dialog-heading"><div><h2 id="goal-title">나의 하루 목표</h2><p id="goal-description">내 생활에 맞는 칼로리와 단백질 기준을 정해보세요.</p></div><button disabled={saving} type="button" className="jm-icon-button" onClick={onClose} aria-label="닫기"><Icon name="close" /></button></div>
    <div className="jm-dialog-fields"><div className="jm-field"><label htmlFor="goal-calories">목표 칼로리<span>kcal / 하루</span></label><input disabled={saving} id="goal-calories" type="number" min="1" inputMode="numeric" value={targetCalories} onChange={e => handleIntegerChange(e.target.value, setTargetCalories)} aria-describedby={inputError ? "goal-error" : undefined} placeholder="예: 2000" /></div><div className="jm-field"><label htmlFor="goal-protein">목표 단백질<span>g / 하루</span></label><input disabled={saving} id="goal-protein" type="number" min="1" inputMode="numeric" value={targetProtein} onChange={e => handleIntegerChange(e.target.value, setTargetProtein)} aria-describedby={inputError ? "goal-error" : undefined} placeholder="예: 150" /></div></div>
    {inputError && <p id="goal-error" className="jm-field-error" role="alert">{inputError}</p>}
    <div className="jm-dialog-actions"><button disabled={saving} type="button" className="jm-button" onClick={onClose}>취소</button><button disabled={saving} type="button" className="jm-button jm-button-primary" onClick={onSave}>{saving ? "저장 중…" : "목표 저장"}</button></div>
  </div></div>;
}
