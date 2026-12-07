export default function PasswordField({ id, label, value, onChange, visible, onToggle, autoComplete, placeholder, errorId }) {
  return (
    <div className="jm-auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="jm-auth-password">
        <input id={id} name={id} type={visible ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} aria-describedby={errorId} />
        <button type="button" onClick={onToggle} aria-label={`${label} ${visible ? "숨기기" : "보기"}`} aria-pressed={visible}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {visible ? <><path d="m3 3 18 18M10.6 10.6A2 2 0 0 0 13.4 13.4M9.8 5.3A10 10 0 0 1 12 5c5 0 9 7 9 7a18 18 0 0 1-4.3 4.7M6.2 6.2A20 20 0 0 0 3 12s4 7 9 7a10 10 0 0 0 3-.5" /></> : <><path d="M3 12s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7Z" /><circle cx="12" cy="12" r="3" /></>}
          </svg>
        </button>
      </div>
    </div>
  );
}
