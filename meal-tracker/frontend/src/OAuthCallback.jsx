import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { restoreSession } from "./lib/apiFetch";

export default function OAuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    restoreSession().then(ok => {
      if (!active) return;
      if (ok) navigate("/", { replace: true });
      else setError("로그인을 완료하지 못했어요. 다시 로그인해 주세요.");
    }).catch(() => {
      if (active) setError("연결에 문제가 생겼어요. 잠시 후 다시 로그인해 주세요.");
    });
    return () => { active = false; };
  }, [navigate]);

  return <main className="grid min-h-dvh place-items-center bg-slate-950 px-4 text-center text-slate-100">
    <div>
      <p role={error ? "alert" : "status"}>{error || "로그인 상태를 확인하고 있어요."}</p>
      {error && <Link className="mt-4 inline-block underline" to="/login" replace>로그인 화면으로 돌아가기</Link>}
    </div>
  </main>;
}
