import { useState } from "react";
import { createPortal } from "react-dom";
import dayjs from "dayjs";
import Icon from "./DashboardIcon";
import useDialogFocus from "./useDialogFocus";

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
export default function DatePopover({ selectedDate, setSelectedDate }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => dayjs(selectedDate).startOf("month"));
  const panel = useDialogFocus(open, () => setOpen(false));
  const selected = dayjs(selectedDate);
  const start = month.startOf("month").subtract(month.startOf("month").day(), "day");
  const selectDate = date => { setSelectedDate(date.format("YYYY-MM-DD")); setOpen(false); };
  return <div className="jm-date-controls">
    <button className="jm-icon-button jm-previous" type="button" aria-label="이전 날짜" onClick={() => setSelectedDate(selected.subtract(1, "day").format("YYYY-MM-DD"))}><Icon name="chevron" size={16} /></button>
    <button className="jm-date-button" type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => { setMonth(selected.startOf("month")); setOpen(true); }}><Icon name="calendar" size={17} /><span>{selected.format("YYYY.MM.DD")} <span className="jm-date-weekday">({weekdays[selected.day()]})</span></span></button>
    <button className="jm-icon-button" type="button" aria-label="다음 날짜" onClick={() => setSelectedDate(selected.add(1, "day").format("YYYY-MM-DD"))}><Icon name="chevron" size={16} /></button>
    {open && createPortal(<div className="jm-modal-overlay" onMouseDown={() => setOpen(false)}>
      <div ref={panel} className="jm-dialog jm-calendar" role="dialog" aria-modal="true" aria-labelledby="calendar-title" onMouseDown={e => e.stopPropagation()}>
        <div className="jm-calendar-header"><h2 id="calendar-title">{month.format("YYYY년 M월")}</h2><div className="jm-inline"><button type="button" className="jm-icon-button jm-previous" aria-label="이전 달" onClick={() => setMonth(month.subtract(1, "month"))}><Icon name="chevron" /></button><button type="button" className="jm-icon-button" aria-label="다음 달" onClick={() => setMonth(month.add(1, "month"))}><Icon name="chevron" /></button><button type="button" className="jm-icon-button" aria-label="달력 닫기" onClick={() => setOpen(false)}><Icon name="close" /></button></div></div>
        <div className="jm-calendar-grid">{weekdays.map(day => <span className="jm-calendar-weekday" key={day}>{day}</span>)}{Array.from({ length: 42 }, (_, index) => {
          const date = start.add(index, "day"), active = date.format("YYYY-MM-DD") === selectedDate, today = date.isSame(dayjs(), "day");
          return <button type="button" key={date.format("YYYY-MM-DD")} aria-label={date.format("YYYY년 M월 D일")} aria-pressed={active} aria-current={today ? "date" : undefined} className={["jm-calendar-day", active ? "is-selected" : "", date.month() !== month.month() ? "is-outside" : ""].join(" ")} onClick={() => selectDate(date)}>{date.date()}</button>;
        })}</div>
        <button className="jm-button jm-calendar-today" type="button" onClick={() => selectDate(dayjs())}>오늘로 이동</button>
      </div>
    </div>, document.body)}
  </div>;
}
