import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch, setAccessToken } from "./lib/apiFetch";

import AuthLayout from "./components/AuthLayout";
import PasswordField from "./components/PasswordField";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);

    if (!email.trim()) {
      setErr("이메일을 입력해주세요.");
      return;
    }

    if (!password) {
      setErr("비밀번호를 입력해주세요.");
      return;
    }

    setLoading(true);

    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      });

      // 로그인 오류 검증
      if (res.status === 429) {
        setErr("로그인 시도가 너무 많아요. 잠시 후 다시 시도해주세요.");
        return;
      }

      if (res.status === 401) {
        setErr("이메일 또는 비밀번호를 확인해주세요.");
        return;
      }

      if (!res.ok) {
        setErr("로그인 중 오류가 발생했어요. 잠시 후 다시 시도해주세요.");
        return;
      }

      const data = await res.json();

      if (!data.accessToken) {
        setErr("로그인 응답을 확인할 수 없습니다.");
        return;
      }
      setAccessToken(data.accessToken);
      navigate("/");
    } catch (e2) {
      console.error(e2);
      setErr("로그인 실패");
    } finally {
      setLoading(false);
    }
  };

  const googleLogin = () => {
    window.location.href =
      "/api/oauth2/authorization/google";
  };


  return (
    <AuthLayout>
      <form className="jm-auth-form" onSubmit={submit} aria-busy={loading}>
        <div className="jm-auth-field">
          <label htmlFor="auth-email">이메일</label>
          <input id="auth-email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} aria-describedby={err ? "auth-error" : undefined} />
        </div>
        <PasswordField id="auth-password" label="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} visible={showPw} onToggle={() => setShowPw((v) => !v)} autoComplete="current-password" placeholder="비밀번호를 입력해주세요" errorId={err ? "auth-error" : undefined} />
        
        {err && <p className="jm-auth-error" id="auth-error" role="alert">{err}</p>}
        <button className="jm-auth-primary" type="submit" disabled={loading}>{loading ? "로그인 중…" : "로그인"}</button>
        <div className="jm-auth-divider">또는</div>
        <button className="jm-auth-google" type="button" onClick={googleLogin} disabled={loading}>
          <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="" width="18" height="18" />Google로 로그인
        </button>
        <p className="jm-auth-switch">아직 계정이 없나요?<Link to="/signup">회원가입</Link></p>
      </form>
    </AuthLayout>
  );
}
