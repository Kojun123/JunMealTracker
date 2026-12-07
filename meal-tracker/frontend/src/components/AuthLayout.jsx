import Icon from "./DashboardIcon";
import "../Auth.css";

export default function AuthLayout({ signup = false, children }) {
  return (
    <div className="jm-auth">
      <div className="jm-auth-shell">
        <header className="jm-auth-brand">
          <span className="jm-auth-mark"><Icon name="bowl" size={27} /></span>
          <span>Meal Tracker<span className="jm-auth-tagline">매일의 식단을 가볍게</span></span>
        </header>
        <main className="jm-auth-main">
          <section className="jm-auth-intro" aria-labelledby="auth-intro-title">
            <h2 id="auth-intro-title">먹은 만큼 기록하고,<br /><span>나의 하루를 알아가요.</span></h2>
            <p>오늘 먹은 음식을 편하게 적어보세요.<br />칼로리와 단백질을 한눈에 모아볼 수 있어요.</p>
            <div className="jm-auth-example">
              <span className="jm-auth-example-label">이렇게 입력해보세요</span>
              <p>“점심에 닭가슴살 1개랑 계란 2개 먹었어”</p>
              <div className="jm-auth-example-bottom"><span><Icon name="bowl" size={16} />식단 기록</span><span>칼로리 <i /> 단백질</span></div>
            </div>
            <p className="jm-auth-intro-note">하루씩 쌓이는 나만의 식사 기록.</p>
          </section>
          <section className="jm-auth-form-panel" aria-labelledby="auth-title">
            <h1 id="auth-title">{signup ? "가볍게 시작해볼까요?" : "다시 만나서 반가워요"}</h1>
            <p className="jm-auth-description">{signup ? "계정을 만들고 첫 식단을 기록해보세요." : "로그인하고 오늘의 식단을 이어서 기록해보세요."}</p>
            {children}
          </section>
        </main>
        <footer className="jm-auth-footer"><span>Meal Tracker</span><span>매일의 작은 기록이 쌓이는 곳</span></footer>
      </div>
    </div>
  );
}
