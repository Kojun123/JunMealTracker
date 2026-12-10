import Icon from "./DashboardIcon";
import useDialogFocus from "./useDialogFocus";

export default function EditItemModal({ open, saving, item, setItem, onClose, onSubmit }) {
  const panel = useDialogFocus(open, onClose);
  if (!open) return null;
  const update = patch => setItem(prev => ({ ...(prev ?? {}), ...patch }));
  return <div className="jm-modal-overlay" onMouseDown={onClose}><div ref={panel} className="jm-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-title" aria-describedby="edit-description" onMouseDown={e => e.stopPropagation()}>
    <div className="jm-dialog-heading"><div><h2 id="edit-title">식단 기록 수정</h2><p id="edit-description">음식과 영양 정보를 직접 조정할 수 있어요.</p></div><button disabled={saving} type="button" className="jm-icon-button" onClick={onClose} aria-label="닫기"><Icon name="close" /></button></div>
    <div className="jm-dialog-fields"><div className="jm-field"><label htmlFor="edit-name">음식명</label><input disabled={saving} id="edit-name" value={item?.name ?? ""} onChange={e => update({ name: e.target.value })} /></div><div className="jm-field"><label htmlFor="edit-count">수량<span>개</span></label><input disabled={saving} id="edit-count" type="number" min="1" value={item?.count ?? 1} onChange={e => update({ count: e.target.value })} /></div><div className="jm-field-pair"><div className="jm-field"><label htmlFor="edit-calories">칼로리<span>kcal</span></label><input disabled={saving} id="edit-calories" type="number" min="0" value={item?.calories ?? 0} onChange={e => update({ calories: e.target.value })} aria-describedby="edit-total-note" /></div><div className="jm-field"><label htmlFor="edit-protein">단백질<span>g</span></label><input disabled={saving} id="edit-protein" type="number" min="0" value={item?.protein ?? 0} onChange={e => update({ protein: e.target.value })} aria-describedby="edit-total-note" /></div></div></div>
    <p className="jm-dialog-note" id="edit-total-note">칼로리와 단백질은 수량이 반영된 총합으로 입력해주세요.</p><div className="jm-dialog-actions"><button disabled={saving} type="button" className="jm-button" onClick={onClose}>취소</button><button disabled={saving} type="button" className="jm-button jm-button-primary" onClick={onSubmit}>{saving ? "저장 중…" : "변경 저장"}</button></div>
  </div></div>;
}
