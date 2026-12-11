import { Link } from "react-router-dom";
import Icon from "./DashboardIcon";

export default function DashboardHeader({ user, onOpenGoal, onLogout }) {
  const name = user?.email?.split("@")[0];
  return <header className="jm-header">
    <a className="jm-brand" href="#main-content" aria-label="Meal Tracker 대시보드 본문으로">
      <span className="jm-brand-mark"><Icon name="bowl" size={25} /></span>
      <span>Meal Tracker<span className="jm-brand-sub">매일의 식단을 가볍게</span></span>
    </a>
    <div className="jm-header-actions"><Link className="jm-button" to="/report">리포트</Link>
      <button className="jm-button jm-button-subtle" onClick={onOpenGoal} type="button"><Icon name="settings" size={17} /><span>목표 설정</span></button>
      {name && <span className="jm-user"><span className="jm-avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><span>{name} 님</span></span>}
      <button className="jm-icon-button jm-logout" onClick={onLogout} type="button" aria-label="로그아웃" title="로그아웃"><Icon name="logout" size={19} /></button>
    </div>
  </header>;
}
