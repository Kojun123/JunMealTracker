import MonthPicker from "./components/MonthPicker";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { apiFetch } from "./lib/apiFetch";
import "./Report.css";

const fmt = n => n.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
const nutrients = [["calories","칼로리","kcal"],["protein","단백질","g"]];
const percent = (value, goal) => goal > 0 ? fmt(value * 100 / goal) + "%" : "목표 미설정";
const day = date => Number(date.slice(-2));

const shortDate = d => dayjs(d).format("M/D");

function Trend({ weights, rows, select }) {
  if (!weights.length) return <p>체중을 기록하면 날짜별 변화가 여기에 표시돼요.</p>;
  const values = weights.map(w => w.kg);
  const low = Math.min(...values) - 0.5, high = Math.max(...values) + 0.5;
  const delta = +(values.at(-1) - values[0]).toFixed(2);
  const points = weights.map(w => ({
    ...w, x: 5 + 90 * rows.indexOf(w.date)/(rows.length-1), y: 90 - 80*(w.kg-low)/(high-low)
  }));
  return <>
    <strong className="rp-number">{fmt(values.at(-1))} kg</strong>
    <p>{shortDate(weights.at(-1).date)} 측정 · {values.length < 2 ? "두 번 이상 기록하면 변화를 볼 수 있어요" :
      shortDate(weights[0].date)+" 대비 "+(delta>0?"+":"")+fmt(delta)+" kg"}</p>
    <div className="rp-line">{[high,(high+low)/2,low].map((v,i)=><small key={i} className="rp-tick" style={{top:(10+i*40)+"%"}}>{fmt(v)}</small>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points.map(p=>p.x+","+p.y).join(" ")} fill="none" stroke="#99caff" strokeWidth="3" vectorEffect="non-scaling-stroke"/>
      </svg>
      {points.map(p=><button key={p.date} style={{left:p.x+"%",top:p.y+"%"}} title={p.date+" · "+p.kg+" kg"} aria-label={p.date+" "+p.kg+" kg"} onClick={()=>select(p.date)}/>)}
    </div>
    <div className="rp-axis"><span>{shortDate(rows[0])}</span><span>{shortDate(rows.at(-1))}</span></div>
    <details><summary>측정 기록 {weights.length}일 보기</summary>{weights.map(w=><button className="jm-button" key={w.date} onClick={()=>select(w.date)}>{shortDate(w.date)} · {w.kg} kg</button>)}</details>
  </>;
}

function Period({ weekly, start, today, busy, setBusy, anchor, setAnchor }) {
  const first = dayjs(start);
  const days = weekly ? 7 : first.daysInMonth();
  const rows = Array.from({length:days}, (_,i)=>first.add(i,"day").format("YYYY-MM-DD"));
  const initial = anchor;
  const url = weekly ? "/api/report/week?date="+start : "/api/report?month="+start.slice(0,7);
  const [data,setData] = useState(null);
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  const [date,setDate] = useState(initial);
  const [kg,setKg] = useState("");
  const [notice,setNotice] = useState("");
  useEffect(()=>{
    let active=true;
    apiFetch(url).then(res=>{
      if(!res.ok) throw Error();
      return res.json();
    }).then(result=>{
      if(!active) return;
      setData(result);
      setKg(String(result.weights.find(w=>w.date===initial)?.kg??""));
    }).catch(()=>{if(active)setError(true)});
    return ()=>{active=false};
  },[url,initial,retry]);
  if(error)return <div role="alert">리포트를 불러오지 못했어요. <button className="jm-button" onClick={()=>{setError(false);setRetry(retry+1)}}>다시 시도</button></div>;
  if(!data)return <p role="status">기록을 불러오고 있어요…</p>;

  const meals=new Map(data.meals.map(m=>[m.date,m]));
  const selected=meals.get(date);
  const existing=data.weights.find(w=>w.date===date);
  const height=(m,k)=>m && data[k]>0 ? m[k]*100/data[k] : 0;
  const max=Math.max(125,...data.meals.flatMap(m=>nutrients.map(([k])=>height(m,k))));
  function select(d){
    if(busy)return;
    setDate(d);setNotice("");
    setKg(String(data.weights.find(w=>w.date===d)?.kg??""));
  }
  async function save(remove){
    if(busy || (remove && !window.confirm(date+" 체중 기록을 삭제할까요?")))return;
    setBusy(true);setNotice("");
    try{
      const res=await apiFetch("/api/report/weight/"+date,remove?{method:"DELETE"}:{
        method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({kg:Number(kg)})
      });
      if(!res.ok)throw Error();
      const weights=data.weights.filter(w=>w.date!==date);
      if(!remove)weights.push({date,kg:Number(kg)});
      setData({...data,weights:weights.sort((a,b)=>a.date.localeCompare(b.date))});
      if(remove)setKg("");
      setNotice(remove?"체중 기록을 삭제했어요.":"체중을 저장했어요.");
    }catch{setNotice("처리 결과를 확인하지 못했어요. 연결 상태를 확인해 주세요.")}
    finally{setBusy(false)}
  }
  return <>
    <section className="rp-summary">
      <div>식단 기록<strong>{meals.size}일</strong><small>전체 {days}일 중</small></div>
      {nutrients.map(([k,label,unit])=>{
        const avg=data.meals.reduce((sum,m)=>sum+m[k],0)/meals.size;
        return <div key={k} className={k}>{label} 평균 달성률<strong>{meals.size?percent(avg,data[k]):"—"}</strong>
          <small>하루 평균 {meals.size?fmt(avg):"—"} / 목표 {fmt(data[k])} {unit}</small></div>
      })}
    </section>
    <section className="rp-panel">
      <h2>일별 목표 달성률</h2>
      <p>현재 목표를 기준으로 비교해요. 식단을 기록한 날만 평균에 포함하며 100%를 넘은 양도 표시해요.</p>
      <div className="rp-key"><span>칼로리</span><span>단백질</span> · 날짜를 선택하면 상세 기록이 보여요.</div>
      <div className="rp-scroll"><div className={weekly?"rp-bars rp-week":"rp-bars"}>
        <div className="rp-goal" style={{bottom:10000/max+"%"}}>100%</div>
        {rows.map((d,i)=><button key={d} aria-label={d+" 기록 보기"} aria-pressed={date===d} onClick={()=>select(d)}>
          {nutrients.map(([k])=><i key={k} className={k} style={{height:height(meals.get(d),k)*100/max+"%"}}/>)}
          <small>{weekly ? <>{"월화수목금토일"[i]}<br/>{shortDate(d)}</> : day(d)}</small>
        </button>)}
      </div></div>
      <div className="rp-detail"><b>{dayjs(date).format("M월 D일")}</b>{selected?nutrients.map(([k,label,u])=><span key={k}>{label} {fmt(selected[k])} {u} · {percent(selected[k],data[k])}</span>):"식단 기록이 없어요."}</div>
    </section>
    <div className="rp-grid">
      <section className="rp-panel"><h2>체중 변화 <small>(kg)</small></h2><Trend weights={data.weights} rows={rows} select={select}/></section>
      <form className="rp-panel" onSubmit={e=>{e.preventDefault();save(false)}}>
        <h2>체중 기록</h2>
        <fieldset disabled={busy}>
          <span>측정일</span><MonthPicker daily value={date} max={today} disabled={busy} onChange={d=>rows.includes(d)?select(d):setAnchor(d)}/>
          <label>체중 (kg)<input type="number" inputMode="decimal" min="0.01" max="999.99" step="0.01" required placeholder="예: 72.5" value={kg} onChange={e=>setKg(e.target.value)}/></label>
          {date>today?<p>오늘까지의 체중만 기록할 수 있어요.</p>:<button className="jm-button jm-button-primary">{busy?"처리 중…":existing?"체중 수정":"체중 저장"}</button>}
          {existing&&<button type="button" className="jm-button jm-button-subtle" onClick={()=>save(true)}>삭제</button>}
        </fieldset>
        <p role="status">{notice}</p>
      </form>
    </div>
  </>;
}

export default function Report(){
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul"}).format(new Date());
  const [weekly,setWeekly]=useState(false);
  const [anchor,setAnchor]=useState(today);
  const [busy,setBusy]=useState(false);
  const date=dayjs(anchor);
  const first=weekly ? date.subtract((date.day()+6)%7,"day") : date.startOf("month");
  const start=first.format("YYYY-MM-DD");
  const unit=weekly?"week":"month";
  const move=n=>{
    const next=first.add(n,unit);
    const current=weekly ? today>=next.format("YYYY-MM-DD") && today<next.add(7,"day").format("YYYY-MM-DD")
                         : today.startsWith(next.format("YYYY-MM"));
    setAnchor(current?today:next.format("YYYY-MM-DD"));
  };
  return <main className="jm-app rp"><div className="jm-shell">
    <Link className="rp-back" to="/">← 식단으로 돌아가기</Link>
    <div className="jm-page-heading">
      <h1>리포트</h1>
      <div className="rp-period" role="group" aria-label="조회 단위">
        <button disabled={busy} aria-pressed={weekly} onClick={()=>setWeekly(true)}>주간</button>
        <button disabled={busy} aria-pressed={!weekly} onClick={()=>setWeekly(false)}>월간</button>
      </div>
      <div className="jm-date-controls">
        <button className="jm-icon-button" disabled={busy || start<="1000-01-01"} aria-label={weekly?"이전 주":"이전 달"} onClick={()=>move(-1)}>‹</button>
        {weekly ? <MonthPicker daily weekly value={anchor} max={today} disabled={busy} onChange={setAnchor}/>
          : <MonthPicker value={anchor.slice(0,7)} max={today.slice(0,7)} disabled={busy}
              onChange={m=>setAnchor(today.startsWith(m)?today:m+"-01")}/>}
        <button className="jm-icon-button" disabled={busy || first.add(1,unit).format("YYYY-MM-DD")>today} aria-label={weekly?"다음 주":"다음 달"} onClick={()=>move(1)}>›</button>
      </div>
    </div>
    <Period key={unit+anchor} {...{weekly,start,today,busy,setBusy,anchor,setAnchor}}/>
  </div></main>;
}
