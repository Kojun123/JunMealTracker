import { useMemo, useState, useRef, useEffect } from "react";
import { BottomSheet } from "./BottomSheet";
import { apiFetch } from "../lib/apiFetch";

function toNumberOrNull(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return n;
}

function Row({ item, onDelete, disabled, deleting }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-slate-100">
          {item.name}
        </div>

        <div className="mt-1 flex gap-2 text-xs text-slate-400">
          <span>칼로리:  {item.calories ?? "-"}  kcal</span>
          <span>단백질:  {item.protein ?? "-"} g</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDelete(item.id)}
        disabled={disabled}
        className="shrink-0 rounded-xl px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-400/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {deleting ? "삭제 중..." : "삭제"}
      </button>

    </div>
  );
}

export default function FavoriteBottomSheet({ open, onClose, favorites, setFavorites, reloadFavorites }) {
  const [name, setName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");  

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const savingRef = useRef(false);

  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    if (open) {
      setError("");
      setSuccessMessage("");
    }
  }, [open]);

  const handleIntegerChange = (value, setter) => {
    
    if (!/^\d*$/.test(value)) {
      setError("칼로리와 단백질은 0 이상의 정수로 입력해주세요.");
      setSuccessMessage("");
      return;
    }

    setError("");
    setter(value);
  };

  const canAdd = useMemo(() => name.trim().length > 0, [name]);

  const addFavorite = async () => {
    if (!canAdd || savingRef.current) return;

    const validNutrition = [calories, protein].every((value) => {
    if (value === "") return true;

    return /^\d+$/.test(value)
      && Number.isSafeInteger(Number(value));
    });

    if (!validNutrition) {
      setError("칼로리와 단백질은 0 이상의 정수로 입력해주세요.");
      setSuccessMessage("");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");
    setSuccessMessage("");

    try{
      const item = {
        id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()),
        name: name.trim(),
        calories: calories.trim() ? toNumberOrNull(calories) : null,
        protein: protein.trim() ? toNumberOrNull(protein) : null,
      };

      const res = await apiFetch("/api/meal/favorite", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(item),
      });

      if(!res.ok) {
        setError("저장에 실패했습니다. 잠시 후 다시 시도해주세요.");
        return;
      }

      //서버 저장이 성공한 경우 입력창 초기화
      setName("");
      setCalories("");
      setProtein("");

      setSuccessMessage("즐겨찾기에 추가되었어요.");

      // 즐겨찾기 리스트 조회
      try {
        await reloadFavorites();
      } catch(error) {
        // 즐겨찾기 리스트 조회 실패시
        setError("저장은 성공했지만 목록을 불러오지 못했어요");
      }
    } catch(error) {
      console.error(error);
      setError("연결에 문제가 생겼습니다, 연결 상태를 확인해주세요.");      
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const deleteFavorite = async (id) => {
    if (savingRef.current) return;

    savingRef.current = true;
    setDeletingId(id);
    setError("");
    setSuccessMessage("");

    try {
      const res = await apiFetch("/api/meal/favorite", {
        method: "DELETE",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({id}),
      })

      if(!res.ok) {
        setError("삭제에 실패했습니다, 잠시 후 다시 시도해주세요.");
        return;
      }

      // 서버 삭제 성공시 화면 목록에서도 제거
      setFavorites((prev) => prev.filter((item) => item.id !== id));
      setSuccessMessage("즐겨찾기에서 삭제되었어요.");

    } catch(error) {
      console.error(error);
      setError("연결 상태를 확인해주세요.")
    } finally {
      savingRef.current = false;
      setDeletingId(null);
    }
    
  };
  

  return (
    <BottomSheet open={open} title="자주 먹는 것" onClose={onClose}>
      
      <div className="space-y-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={saving}
          placeholder="음식 이름  ex) xx 닭가슴살"
          className={[
            "h-11 w-full rounded-2xl px-4 text-sm outline-none",
            "border border-white/10 bg-white/5 text-slate-100",
            "placeholder:text-slate-400",
            "focus:border-sky-300/60 focus:ring-4 focus:ring-sky-400/15",
          ].join(" ")}
        />

        <div className="grid grid-cols-2 gap-2">
          <input
            value={calories}
            onChange={(e) => handleIntegerChange(e.target.value, setCalories)}
            inputMode="numeric"
            disabled={saving}
            placeholder="칼로리"
            className={[
              "h-11 w-full rounded-2xl px-4 text-sm outline-none",
              "border border-white/10 bg-white/5 text-slate-100",
              "placeholder:text-slate-400",
              "focus:border-sky-300/60 focus:ring-4 focus:ring-sky-400/15",
            ].join(" ")}
          />
          <input
            value={protein}
            onChange={(e) => handleIntegerChange(e.target.value, setCalories)}
            inputMode="numeric"
            disabled={saving}
            placeholder="단백질"
            className={[
              "h-11 w-full rounded-2xl px-4 text-sm outline-none",
              "border border-white/10 bg-white/5 text-slate-100",
              "placeholder:text-slate-400",
              "focus:border-sky-300/60 focus:ring-4 focus:ring-sky-400/15",
            ].join(" ")}
          />
        </div>

        <button
          type="button"
          onClick={addFavorite}
          disabled={!canAdd || saving || deletingId !== null}
          className={[
            "h-11 w-full rounded-2xl text-sm font-semibold transition",
            "border border-white/10",
            canAdd && !saving && deletingId === null
            ? "bg-white/5 text-slate-100 hover:bg-white/10"
            : "cursor-not-allowed bg-white/10 text-slate-500"
          ].join(" ")}
        >
          {saving ? "저장 중..." : "추가"}
        </button>

          {error && (
          <p className="mt-2 text-sm text-rose-400" role="alert">
            {error}
          </p>
        )}

        {successMessage && !error && (
          <p className="mt-2 text-sm text-emerald-400" role="status">
            {successMessage}
          </p>
        )}
      </div>
      
      <div className="mt-4">
        <div className="mb-2 text-xs font-semibold text-slate-200">등록된 목록</div>

        <div className="max-h-[40vh] overflow-y-auto space-y-2 pr-1">
          {(favorites ?? []).length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-slate-400">
              아직 등록된 게 없어요.
            </div>
          ) : (
            (favorites ?? []).map((x) => (
               <Row
                key={x.id}
                item={x}
                onDelete={deleteFavorite}
                disabled={saving || deletingId !== null}
                deleting={deletingId === x.id}
              />
            ))
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
