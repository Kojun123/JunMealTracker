import { useRef, useState } from "react";
import dayjs from "dayjs";
import Icon from "./DashboardIcon";

function weekStart(date) {
  const d = dayjs(date);
  return d.subtract((d.day() + 6) % 7, "day");
}

function weekLabel(date) {
  const start = weekStart(date);
  const end = start.add(6, "day");
  return start.format("YYYY. M. D") + " – " + end.format(start.year() === end.year() ? "M. D" : "YYYY. M. D");
}

export default function MonthPicker({ value, max, disabled, onChange, daily = false, weekly = false }) {
  const dialog = useRef(null);
  const [view, setView] = useState("month");
  const [draft, setDraft] = useState(value);
  const [cursor, setCursor] = useState(value.slice(0, 7));
  const [block, setBlock] = useState(2000);
  const first = dayjs(cursor + "-01");
  const year = first.year();
  const years = view === "year";
  const days = view === "day";
  const latest = max.slice(0, 7);
  const valid = daily
    ? /^\d{4}-\d{2}-\d{2}$/.test(draft) && draft >= "1000-01-01" && draft <= max && dayjs(draft).format("YYYY-MM-DD") === draft
    : draft <= latest;

  const monday = weekly && valid ? weekStart(draft).format("YYYY-MM-DD") : null;
  const sunday = monday && dayjs(monday).add(6,"day").format("YYYY-MM-DD");

  function open() {
    const initial = value > max ? max : value;
    setDraft(initial);
    setCursor(initial.slice(0, 7));
    setView(daily ? "day" : "month");
    dialog.current.showModal();
  }

  function changeMonth(next) {
    setCursor(next);
    if (!daily) setDraft(next);
    else {
      const base = dayjs(next + "-01");
      const day = Math.min(Number(draft.slice(8)) || 1, base.daysInMonth());
      const date = base.date(day).format("YYYY-MM-DD");
      setDraft(date > max ? max : date);
    }
  }

  function move(step) {
    if (years) return setBlock(block + step * 20);
    const next = first.add(step, days ? "month" : "year").format("YYYY-MM");
    changeMonth(next > latest ? latest : next);
  }

  function apply() {
    if (years) return setView("month");
    if (daily && !days) return setView("day");
    if (!valid) return;
    dialog.current.close();
    onChange(draft);
  }

  const title = years ? block + " – " + (block + 19) : first.format(days ? "YYYY년 M월" : "YYYY년");
  const unit = years ? "20년" : days ? "달" : "해";
  return <>
    <button type="button" className={daily && !weekly ? "rp-measure-date" : "rp-picker-trigger"}
      disabled={disabled} aria-haspopup="dialog" onClick={open}>
      {weekly ? weekLabel(value) : daily ? value : dayjs(value+"-01").format("YYYY년 M월")}
      {daily && !weekly && <Icon name="calendar" size={17}/>}
    </button>
    <dialog ref={dialog} className="rp-picker" aria-label={weekly ? "조회할 주 선택" : daily ? "측정일 선택" : "리포트 연월 선택"}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="rp-picker-body">
        {daily && <>
          <div className="rp-picker-head"><b>{weekly ? "조회할 주 선택" : "측정일 선택"}</b>
            <button type="button" aria-label="닫기" onClick={()=>dialog.current.close()}>×</button>
          </div>
          <input aria-label={weekly ? "조회 날짜 직접 입력" : "측정일 직접 입력"} placeholder="YYYY-MM-DD" maxLength={10} value={draft}
            aria-invalid={!valid} onKeyDown={e=>{
              if(e.key==="Enter"){ e.preventDefault(); if(valid && days) apply(); }
            }}
            onChange={e=>{
              const next=e.target.value;
              setDraft(next);
              setView("day");
              if(next >= "1000-01-01" && next <= max && dayjs(next).format("YYYY-MM-DD")===next)
                setCursor(next.slice(0,7));
            }}/>
          {!valid && <p role="alert">오늘까지의 날짜를 YYYY-MM-DD 형식으로 입력해 주세요.</p>}
        </>}
        <div className="rp-picker-nav">
          <button type="button" aria-label={"이전 "+unit} disabled={years ? block<=1000 : days ? cursor<="1000-01" : year<=1000} onClick={()=>move(-1)}>‹</button>
          <button type="button" onClick={()=>{
            setBlock(Math.floor(year/20)*20);
            setView(days || years ? "month" : "year");
          }}>{title}</button>
          <button type="button" aria-label={"다음 "+unit} disabled={years ? block+20>Number(max.slice(0,4)) : days ? cursor>=latest : year>=Number(max.slice(0,4))} onClick={()=>move(1)}>›</button>
        </div>
        {days ? <>
          <div className="rp-weekdays">{Array.from("월화수목금토일",d=><span key={d}>{d}</span>)}</div>
          <div className="rp-days">
            {Array.from({length:first.daysInMonth()},(_,i)=>{
              const date=first.date(i+1).format("YYYY-MM-DD");
              return <button type="button" key={date} className={monday && date>=monday && date<=sunday ? "rp-in-week" : undefined} aria-label={date} aria-pressed={date===draft}
                aria-current={date===max?"date":undefined} disabled={date>max}
                style={i===0?{gridColumn:(first.day()+6)%7+1}:undefined}
                onClick={()=>setDraft(date)}>{i+1}</button>;
            })}
          </div>
        </> : <>
          <div className="rp-picker-label">{years?"연도 선택":"월 선택"}</div>
          <div className={years?"rp-options years":"rp-options"}>
            {Array.from({length:years?20:12},(_,i)=>{
              const n=years?block+i:i+1;
              const next=years?n+cursor.slice(4):year+"-"+String(n).padStart(2,"0");
              return <button type="button" key={view+n} disabled={years?n>Number(max.slice(0,4)):next>latest}
                aria-pressed={years?n===year:next===cursor}
                onClick={()=>{
                  changeMonth(next>latest?latest:next);
                  if(years)setView("month");
                  else if(daily)setView("day");
                }}>{years?n:n+"월"}</button>;
            })}
          </div>
        </>}
        {weekly && days && valid && <p className="rp-week-preview" role="status">{weekLabel(draft)}</p>}
        <div className="rp-picker-actions">
          <button type="button" className="jm-button" onClick={()=>dialog.current.close()}>취소</button>
          <button type="button" className="jm-button jm-button-primary" disabled={!valid && days} onClick={apply}>
            {years?"월 선택":daily&&!days?"일 선택":"가기"}
          </button>
        </div>
      </div>
    </dialog>
  </>;
}
