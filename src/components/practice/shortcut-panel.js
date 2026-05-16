export default function ShortcutPanel({
  captureAction,
  feedback,
  feedbackTone,
  onClose,
  onReset,
  onStartCapture,
  open,
  settings,
}) {
  if (!open) {
    return null;
  }

  const items = [
    { action: "reveal", label: "提示答案", code: settings.reveal, description: "显示当前题目的答案" },
    { action: "speak", label: "朗读内容", code: settings.speak, description: "朗读当前题目的英文内容" },
    { action: "saveWord", label: "保存单词", code: settings.saveWord, description: "把当前单词保存到单词本" },
  ];

  return (
    <div className="panel-overlay" onClick={onClose}>
      <aside className="modal-panel" onClick={(event) => event.stopPropagation()}>
        <div className="side-panel-header">
          <div>
            <div className="eyebrow">快捷键</div>
            <h3 className="section-title">键盘快捷键设置</h3>
            <p className="muted">点击某个快捷键项目后，再按下你想绑定的新按键。</p>
          </div>
          <button className="icon-close" type="button" onClick={onClose}>
            关
          </button>
        </div>

        <div className="shortcut-list">
          {items.map((item) => (
            <div className="shortcut-item" key={item.action}>
              <div>
                <strong>{item.label}</strong>
                <span className="muted">{item.description}</span>
              </div>
              <button
                className={`shortcut-key${captureAction === item.action ? " capturing" : ""}`}
                type="button"
                onClick={() => onStartCapture(item.action)}
              >
                {captureAction === item.action ? "请按键" : item.code}
              </button>
            </div>
          ))}
        </div>

        <div className={`panel-feedback${feedbackTone ? ` ${feedbackTone}` : ""}`}>{feedback}</div>

        <div className="btn-row">
          <button className="btn-secondary" type="button" onClick={onReset}>
            恢复默认
          </button>
          <button className="btn" type="button" onClick={onClose}>
            完成
          </button>
        </div>
      </aside>
    </div>
  );
}
