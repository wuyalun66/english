export default function TimerPanel({
  display,
  running,
  onClick,
  onDoubleClick,
}) {
  return (
    <div className="timer-panel" aria-label="练习计时器">
      <div className="timer-copy">
        <span className="timer-label">计时器</span>
        <strong className="timer-display">{display}</strong>
      </div>
      <button
        className={`timer-button${running ? " running" : ""}`}
        type="button"
        aria-label={running ? "暂停计时" : "开始计时"}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
      />
    </div>
  );
}
