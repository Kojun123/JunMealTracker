import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "./lib/apiFetch";

import AuthLayout from "./components/AuthLayout";
import PasswordField from "./components/PasswordField";

export default function Signup() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  const [showPw1, setShowPw1] = useState(false);
  const [showPw2, setShowPw2] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);

    const e1 = email.trim();
    if (!e1) return setErr("이메일을 입력하세요");
    if (!password) return setErr("비밀번호를 입력하세요");
    // if (password.length < 8) return setErr("비밀번호는 8자 이상이어야 합니다");
    if (password !== password2) return setErr("비밀번호가 일치하지 않습니다");

    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: e1, password }),
        credentials: "include",
      });
      console.log('res',res);
      if (res.status === 409) {
        setErr("이미 존재하는 이메일입니다");
        return;
      }

      if (!res.ok) {
        setErr("회원가입 실패");
        return;
      }

      navigate("/login", { replace: true });
    } catch (e2) {
      console.error(e2);
      setErr("네트워크 오류");
    } finally {
      setLoading(false);
    }
  };


  return (
    <AuthLayout signup>
      <form className="jm-auth-form" onSubmit={submit} aria-busy={loading}>
        <div className="jm-auth-field">
          <label htmlFor="auth-email">이메일</label>
          <input id="auth-email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} aria-describedby={err ? "auth-error" : undefined} />
        </div>
        <PasswordField id="auth-password" label="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} visible={showPw1} onToggle={() => setShowPw1((v) => !v)} autoComplete="new-password" placeholder="비밀번호를 입력해주세요" errorId={err ? "auth-error" : undefined} />
        <PasswordField id="auth-password-confirm" label="비밀번호 확인" value={password2} onChange={(e) => setPassword2(e.target.value)} visible={showPw2} onToggle={() => setShowPw2((v) => !v)} autoComplete="new-password" placeholder="비밀번호를 한 번 더 입력해주세요" errorId={err ? "auth-error" : undefined} />
        {err && <p className="jm-auth-error" id="auth-error" role="alert">{err}</p>}
        <button className="jm-auth-primary" type="submit" disabled={loading}>{loading ? "가입 중…" : "계정 만들기"}</button>
        
        <p className="jm-auth-switch">이미 계정이 있나요?<Link to="/login">로그인</Link></p>
      </form>
    </AuthLayout>
  );
}
