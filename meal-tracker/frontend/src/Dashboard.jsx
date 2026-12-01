import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs"; //날짜 포맷
import EditItemModal from "./components/EditItemModal";
import GoalSettingModal from "./components/GoalSettingModal";
import DashboardHeader from "./components/DashboardHeader";
import StatsCards from "./components/StatsCards";
import Composer from "./components/Composer";
import FavoriteBottomSheet from "./components/FavoriteBottomSheet";
import Swal from "sweetalert2";
import DatePopover from "./components/DatePopover";
import { apiFetch, setAccessToken } from "./lib/apiFetch";
import Icon from "./components/DashboardIcon";
import "./Dashboard.css";


function Dashboard() {

const navigate = useNavigate();

// data
const [user, setUser] = useState(null);
const [summary, setSummary] = useState(null);
const [items, setItems] = useState([]);

const [dashboardLoading, setDashboardLoading] = useState(true);
const [dashboardError, setDashboardError] = useState("");
const dashboardRequestRef = useRef(0);

// chat/ui
const [input, setInput] = useState("");
const [logs, setLogs] = useState([]);
const [loading, setLoading] = useState(false);
const [deletingItemId, setDeletingItemId] = useState(null);
const deletingItemRef  = useRef(null);

//editModal
const [editOpen, setEditOpen] = useState(false);
const [editItem, setEditItem] = useState(null);

const [goalOpen, setGoalOpen] = useState(false);
const [targetCalories, setTargetCalories] = useState(2000);
const [targetProtein, setTargetProtein] = useState(150);

//toast알림
const [toast, setToast] = useState(null);
const [inputError, setInputError] = useState("");

//datepicker
const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));

const [favSheetOpen, setFavSheetOpen] = useState(false);

const [favorites, setFavorites] = useState([]);

const loadFavorites = async () => {
  const res = await apiFetch("/api/meal/favorite", {
    method: "GET",
    credentials: "include"
  });

  if (res.status === 401){
    navigate("/login");
    throw new Error("Unauthorized");    
  }

  if (!res.ok) {
    throw new Error("즐겨찾기 목록 조회 실패");
  }

  const data = await res.json();
  const list = Array.isArray(data) ? data : data?.items;

  if (!Array.isArray(list)) {
    throw new Error("즐겨찾기 목록 형식 오류");
  }

  setFavorites(list);

};

const recentItems = (items ?? [])
  .slice()
  .sort((a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0))
  .filter((item) => item.name)
  .filter((item, index, arr) =>
    arr.findIndex((other) => other.name === item.name) === index
  )
  .slice(0, 8)
  .map((item) => {
    const count = Number(item.count) || 1;

    return {
      id: `recent-${item.id}`,
      name: item.name,
      calories: Number(item.calories) / count,
      protein: Number(item.protein) / count,
    };
  });



//=======================useEffect=======================
useEffect(() => {
  (async () => {
    const user = await apiFetch("/api/auth/me", {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type" : "application/json" }
    });

    if (user.status === 401) {
      navigate("/login");
      return;
    }
    
    const data = await user.json();
    setUser(data);
    
  })();
}, []);

useEffect(() => {
  if (!user) return;
  setTargetCalories(user.targetCalories ?? 2000);
  setTargetProtein(user.targetProtein ?? 150);

  loadFavorites().catch((error) => {
    console.error("즐겨찾기 목록 조회 실패:", error);
    showToast("error", "즐겨찾기 목록 조회에 실패했어요, 새로고침 후 다시 시도해주세요.");
  });
}, [user]);

useEffect(() => {
  loadDashBoard(selectedDate).catch((error) => {
    console.error("식단 조회 실패:", error);
    showToast("error", "식단 조회에 실패했어요, 잠시 후 다시 시도해주세요.");
});
}, [selectedDate]);

//=======================useEffect=======================

const showToast = (type, message) => {
    setToast({type, message});
    setTimeout(() => setToast(null), 2500)
}

const loadDashBoard = async (date) => {
  if (!date) date = dayjs().format("YYYY-MM-DD");

  const requestId = ++dashboardRequestRef.current;

  setDashboardLoading(true);
  setDashboardError("");

  // 이전 날짜 데이터 제거
  setSummary(null);
  setItems([]);
  setLogs([]);

  try {
    const res = await apiFetch(`/api/meal/today?date=${date}`, {
      credentials: "include",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    });
  
  
  // 더 최근 요청이 있을 경우, 이 결과 무시
  if (requestId !== dashboardRequestRef.current) return;

    if(res.status === 401) {
      navigate("/login");
      return;
    }

    if (!res.ok) {
      throw new Error("식단 조회 실패");
    }

    const data = await res.json();

    if (requestId !== dashboardRequestRef.current) return;

    handleServerResponse(data);
} catch (error) {
   if (requestId !== dashboardRequestRef.current) return;

   setDashboardError("해당 날짜의 식단을 불러오지 못했어요. 다시 시도해주세요.");
   throw error;
} finally {
    if (requestId === dashboardRequestRef.current) {
      setDashboardLoading(false);
    }
  }
};

  const sendText = async (text) => {
    const trimmed = (text ?? "").trim();
    if (!trimmed || loading) return false;

   setLoading(true);

    const userMsgId = crypto.randomUUID();
    const gptMsgId = crypto.randomUUID();
    const now = new Date().toISOString();

    setLogs(prev => [      
      { id: userMsgId, role: "USER", log: trimmed, createdAt: now, pending: false},
      ...prev
    ]);

    setLogs(prev => [
      {id: gptMsgId, role: "GPT", log: "", createdAt: now, pending: true},
      ...prev
    ])
  
    try {
    const res = await apiFetch("/api/meal/item", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
         message: trimmed,
         date: selectedDate
         }),
    });

    // 요청 횟수 제한 안내
    if (res.status === 429) {
      const message = "요청이 너무 많아요, 잠시 후 다시 시도해주세요.";

      setInputError(message);

      setLogs((prev) => 
        prev.map((log) =>
          log.id === gptMsgId ? {...log, log:message, pending:false} : log
        )
      );
      return false;
    }

    // 응답 시간 초과 안내
    if (res.status === 504) {
      const message = "AI 응답이 지연되고 있어요, 잠시 후 다시 시도해주세요.";

      setInputError(message);

      setLogs((prev) => 
        prev.map((log) => 
          log.id === gptMsgId ? {...log, log:message, pending:false} : log
        )
      );
      return false;
    }    

    // AI 서버 문제 안내
    if (res.status === 502) {
      const message = 'AI 서버에 문제가 발생했어요, 잠시 후 다시 시도해주세요.';

      setInputError(message);

      setLogs((prev) => 
        prev.map((log) => 
          log.id === gptMsgId ? {...log, log: message, pending:false } : log));

      return false;
    }

    if (!res.ok) throw new Error("서버 응답 오류");   

    const data = await res.json();

    handleServerResponse(data);

    const gptText = data.assistantText ?? "기록 완료";
    const gptAt = data.createdAt ?? new Date().toISOString();

    setLogs((prev) =>
      prev.map((log) =>
        log.id === gptMsgId
          ? { ...log, log: gptText, createdAt: gptAt, pending: false }
          : log
      )
    );
    return true;
    } catch (e) {
      console.error(e);
      setLogs((prev) =>
      prev.map((log) =>
        log.id === gptMsgId
          ? { ...log, log: "오류가 발생했어요. 다시 시도해주세요.", pending: false }
          : log
      )
    );
      showToast("error", "메시지 전송에 실패했어요.");
      return false;
    } finally {
      setLoading(false);
    }
  

  };
  
 const send = async(textArg) => {
  const text = (textArg ?? input).trim();

  if (!text || loading) return false;

  if (text.length > 200) {
    setInputError("식단 입력은 200자 이내로 작성해주세요.");
    return false;
  }

  setInputError("");
  return await sendText(text);  
};

  //아이템 삭제
  const onDelete = async (item) => {
    if (deletingItemRef.current) return; // 이미 삭제 중이면 무시

    deletingItemRef.current = true;

    try{
      const result = await Swal.fire({
        title: '정말로 삭제하시겠어요?',
        text: "이 작업은 되돌릴 수 없어요.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: 'rgb(250, 102, 102)',
        cancelButtonColor: '#3085d6',
        confirmButtonText: '삭제',
        cancelButtonText: '취소'
    });
  

    if(!result.isConfirmed) return;
    setDeletingItemId(item.id);

    let res;
    
    try{
      res = await apiFetch(`/api/meal/item/${item.id}`, {
        method: "DELETE",
        credentials: "include",
      });
    } catch (error) {
      console.error("삭제 요청 실패:", error);
      showToast("error", "삭제에 실패했어요.");
      return;
    }

    if (res.status === 401) {
      navigate("/login");
      return;
    }  

    if (!res.ok) {
      showToast("error", "삭제에 실패했어요.");
      return;
    }

    // 삭제 성공 시
    try {
      await loadDashBoard(selectedDate);
      showToast("success", "삭제되었어요.");
    } catch (error) {
      console.error("삭제 후 대시보드 로드 실패:", error);
      showToast("error", "삭제 후 데이터 로드에 실패했어요.");
    }
  } finally {
    setDeletingItemId(null);
    deletingItemRef.current = false;
    }
  };

  const saveGoal = async() => {
    const cal = Number(targetCalories);
    const protein = Number(targetProtein);

    if (!Number.isSafeInteger(cal) || cal <= 0) {
      showToast("error", "목표 칼로리는 1 이상의 정수로 입력해주세요.");
      return;
    }

    if (!Number.isSafeInteger(protein) || protein <= 0) {
      showToast("error", "목표 단백질은 1 이상의 정수로 입력해주세요.");
      return;
    }

      const res = await apiFetch("/api/auth/target", {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ targetCalories: cal, targetProtein: protein }),
  });

  if (!res.ok) {
    showToast("error", "저장에 실패했어요.");
    return;
  }

    const updated = await res.json().catch(() => null);

  if(updated) {
     setUser(updated);     
  }
  
  else {
    setUser((prev) => (prev ? { ...prev, targetCalories: cal, targetProtein: protein } : prev));
  }

  showToast("success", "목표가 설정되었어요");
  setGoalOpen(false);
  }


  function handleServerResponse(res) {    
    setSummary(res.todaySummary);
    setItems(res.items ?? []);
    setLogs(res.chatLog ?? []);
  }

  const submitEdit = async() => {
    if (!editItem) return;
    
    const name = (editItem.name ?? "").trim();
    const count = Number(editItem.count);
    const calories = Number(editItem.calories);
    const protein = Number(editItem.protein);

    if (!name) {
      showToast("error", "음식명을 입력해주세요.");
      return;
    }
    if (!Number.isFinite(count) || count <= 0) {
      showToast("error", "수량을 올바르게 입력해주세요.");
      return;
    }
    if (!Number.isFinite(calories) || calories < 0) {
      showToast("error", "칼로리를 올바르게 입력해주세요.");
      return;
    }
    if (!Number.isFinite(protein) || protein < 0) {
      showToast("error", "단백질을 올바르게 입력해주세요.");
      return;
    }

    const res = await apiFetch(`/api/meal/item/${editItem.id}`, {
      method: "PUT",
      credentials: "include",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({name, count, calories, protein}),
    });

    if (!res.ok) {
      showToast("error", "변경에 실패했어요.");
      return;
    }

    const data = await res.json().catch(() => null);

    // 수정 요청은 이미 성공했으므로 모달은 닫음
    setEditOpen(false);
    setEditItem(null);

    try{
       if(data) {
        handleServerResponse(data);
      } else {
        await loadDashBoard(selectedDate);
      }      

      showToast("success", "변경사항이 반영되었어요.");
    } catch (error) {
      console.error("수정 후 대시보드 로드 실패:", error);
      showToast("error", "변경 후 데이터 로드에 실패했어요.");
    }
    
  }


  const selectedDay = dayjs(selectedDate);
  const isToday = selectedDate === dayjs().format("YYYY-MM-DD");
  const openEdit = item => {
    setEditItem({ ...item });
    setEditOpen(true);
  };
  const itemActions = item => <div className="jm-row-actions">
    <button type="button" onClick={() => openEdit(item)} className="jm-icon-button" aria-label={`${item.name} 수정`} title="수정"><Icon name="edit" size={17} /></button>
    <button type="button" onClick={() => onDelete(item)} disabled={deletingItemId !== null} className="jm-icon-button jm-delete" aria-label={`${item.name} 삭제`} title="삭제">{deletingItemId === item.id ? <span className="jm-spinner" /> : <Icon name="trash" size={17} />}</button>
  </div>;

  return <div className="jm-app">
    <a href="#meal-message" className="jm-skip-link">식단 입력으로 바로가기</a>
    {toast && <div className={`jm-toast jm-toast-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}><Icon name={toast.type === "success" ? "check" : "chat"} size={18} />{toast.message}</div>}
    <EditItemModal open={editOpen} item={editItem} setItem={setEditItem} onClose={() => { setEditOpen(false); setEditItem(null); }} onSubmit={submitEdit} />
    <GoalSettingModal key={goalOpen ? "goal-open" : "goal-closed"} open={goalOpen} targetCalories={targetCalories} setTargetCalories={setTargetCalories} targetProtein={targetProtein} setTargetProtein={setTargetProtein} onClose={() => setGoalOpen(false)} onSave={saveGoal} />
    <FavoriteBottomSheet open={favSheetOpen} onClose={() => setFavSheetOpen(false)} favorites={favorites} setFavorites={setFavorites} reloadFavorites={loadFavorites} />
    <div className="jm-shell">
      <DashboardHeader user={user} onOpenGoal={() => setGoalOpen(true)} onLogout={async () => { await apiFetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {}); setAccessToken(null); navigate("/login"); }} />
      <main id="main-content">
        <div className="jm-page-heading"><div><h1>{isToday ? "오늘의 식단" : `${selectedDay.format("M월 D일")}의 식단`}</h1><p>먹은 거 대충 던지면 기록해주는 앱</p></div><DatePopover selectedDate={selectedDate} setSelectedDate={setSelectedDate} /></div>
        <div className="jm-workspace">
          <section className="jm-meals-panel" aria-labelledby="meals-title"><div className="jm-section-heading"><h2 id="meals-title">기록한 음식<span className="jm-count-badge">{items.length}</span></h2><span>{selectedDay.format("M월 D일")}의 기록</span></div>
            {dashboardLoading ? <div className="jm-state" role="status"><span className="jm-spinner" />식단을 불러오는 중이에요…</div> : dashboardError ? <div className="jm-state jm-state-error"><p role="alert">{dashboardError}</p><button type="button" className="jm-button" onClick={() => loadDashBoard(selectedDate).catch(error => console.error("식단 재조회 실패:", error))}>다시 시도</button></div> : !items.length ? <div className="jm-empty"><Icon name="bowl" size={34} /><h3>아직 기록한 음식이 없어요</h3><p>아래 입력창에 먹은 음식을 적어 첫 기록을 남겨보세요.</p><button className="jm-text-button" type="button" onClick={() => document.getElementById("meal-message")?.focus()}>식단 입력하기<Icon name="arrow" size={16} /></button></div> : <>
              <div className="jm-desktop-meals"><table><thead><tr><th scope="col">음식</th><th scope="col">수량</th><th scope="col" className="jm-numeric">칼로리</th><th scope="col" className="jm-numeric">단백질</th><th scope="col">시간</th><th scope="col"><span className="jm-sr-only">수정 및 삭제</span></th></tr></thead><tbody>{items.map(item => <tr key={item.id}><th scope="row">{item.name}</th><td>{item.count}개</td><td className="jm-numeric">{Math.round(item.calories).toLocaleString("ko-KR")}<span className="jm-unit"> kcal</span></td><td className="jm-numeric">{Math.round(item.protein).toLocaleString("ko-KR")}<span className="jm-unit"> g</span></td><td className="jm-time">{item.createdAt ? dayjs(item.createdAt).format("HH:mm") : "—"}</td><td>{itemActions(item)}</td></tr>)}</tbody></table></div>
              <div className="jm-mobile-meals">{items.map(item => <article key={item.id} className="jm-mobile-meal"><div className="jm-mobile-meal-top"><h3>{item.name}</h3>{itemActions(item)}</div><div className="jm-mobile-meal-info"><span>{item.count}개</span><span>{Math.round(item.calories)} kcal</span><span>{Math.round(item.protein)} g</span><time>{item.createdAt ? dayjs(item.createdAt).format("HH:mm") : "—"}</time></div></article>)}</div>
            </>}
          </section>
          <section className="jm-input-panel" aria-label="식단 기록">
            <Composer input={input} setInput={setInput} onSend={send} loading={loading} recentItems={recentItems} favorites={favorites} onOpenFavoritesSheet={() => setFavSheetOpen(true)} />
            <div id="meal-input-error" className={inputError ? "jm-input-error" : ""} role={inputError ? "alert" : undefined}>{inputError}</div>
          </section>
          <section className="jm-logs-panel" aria-labelledby="logs-title"><div className="jm-section-heading"><h2 id="logs-title"><Icon name="chat" size={19} />대화 로그</h2><span>{logs.length}개의 메시지</span></div>
            {!logs.length ? <p className="jm-log-empty">식단을 기록하면 AI와 나눈 대화가 여기에 보여요.</p> : <div className="jm-logs" aria-live="polite" aria-relevant="additions text">{logs.map((log, index) => <article className={`jm-message ${log.role === "USER" ? "jm-message-user" : ""}`} key={log.id ?? index}><div className="jm-message-avatar" aria-hidden="true">{log.role === "USER" ? "나" : <Icon name="spark" size={17} />}</div><div className="jm-message-body"><div className="jm-message-meta"><strong>{log.role === "USER" ? "나" : "Meal AI"}</strong>{log.createdAt && <time>{dayjs(log.createdAt).format("HH:mm")}</time>}</div><p>{log.pending ? <span className="jm-pending"><span className="jm-spinner" />음식과 영양 정보를 정리하고 있어요…</span> : log.log}</p></div></article>)}</div>}
          </section>
          <aside className="jm-summary-panel" aria-labelledby="nutrition-title"><div className="jm-section-heading"><h2 id="nutrition-title">하루 영양 현황</h2><span>{selectedDay.format("M월 D일")} 기준</span></div>
            {dashboardLoading ? <p className="jm-state" role="status">식단을 불러오는 중이에요…</p> : dashboardError ? <p className="jm-state">식단 조회 후 섭취량을 확인할 수 있어요.</p> : <StatsCards summary={summary} user={user} itemsCount={items.length} />}
            <button type="button" className="jm-summary-goal" onClick={() => setGoalOpen(true)}>나의 하루 목표 설정<Icon name="arrow" size={16} /></button>
          </aside>
        </div>
      </main>
      <footer className="jm-footer"><span>Meal Tracker</span><span>한 끼씩, 나를 위한 기록.</span></footer>
    </div>
  </div>;
}
export default Dashboard;
