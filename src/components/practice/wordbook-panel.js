import { useEffect, useRef } from "react";

function formatWordbookDate(isoText) {
  const date = new Date(isoText);
  if (Number.isNaN(date.getTime())) {
    return "已保存";
  }

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function WordbookPanel({
  currentEntry,
  feedback,
  feedbackTone,
  onClose,
  onDraftMeaningChange,
  onDraftWordChange,
  onPrefillCurrentWord,
  onRemoveWord,
  onSaveDraft,
  onStartReview,
  open,
  reviewDisabled,
  word,
  wordbook,
  meaning,
}) {
  const wordInputRef = useRef(null);

  useEffect(() => {
    if (open) {
      wordInputRef.current?.focus();
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div className="panel-overlay" onClick={onClose}>
      <aside className="side-panel" onClick={(event) => event.stopPropagation()}>
        <div className="side-panel-header">
          <div>
            <div className="eyebrow">单词本</div>
            <h3 className="section-title">已保存单词</h3>
            <p className="muted">可以手动添加单词，也可以先带入当前练习内容再保存。</p>
          </div>
          <button className="icon-close" type="button" onClick={onClose}>
            关
          </button>
        </div>

        <div className="stack">
          <label className="field">
            <span>单词</span>
            <input ref={wordInputRef} type="text" value={word} onChange={(event) => onDraftWordChange(event.target.value)} />
          </label>
          <label className="field">
            <span>释义</span>
            <textarea className="panel-textarea" rows="3" value={meaning} onChange={(event) => onDraftMeaningChange(event.target.value)} />
          </label>

          <div className="btn-row">
            <button className="btn-secondary" type="button" onClick={onPrefillCurrentWord}>
              {currentEntry ? "带入当前单词" : "当前没有可带入的单词"}
            </button>
            <button className="btn" type="button" onClick={onSaveDraft}>
              保存到单词本
            </button>
          </div>

          <button className="btn-secondary" disabled={reviewDisabled} type="button" onClick={onStartReview}>
            {reviewDisabled ? "单词本还是空的" : "开始单词本复习"}
          </button>

          <div className={`panel-feedback${feedbackTone ? ` ${feedbackTone}` : ""}`}>{feedback}</div>

          <div className="panel-list">
            {!wordbook.length ? (
              <p className="muted">还没有保存任何单词。</p>
            ) : (
              wordbook.map((entry) => (
                <article className="wordbook-item-card" key={entry.word.toLowerCase()}>
                  <div className="wordbook-item-top">
                    <div>
                      <strong>{entry.word}</strong>
                      <span>{entry.meaning}</span>
                    </div>
                    <button className="mini-action" type="button" onClick={() => onRemoveWord(entry.word)}>
                      移除
                    </button>
                  </div>
                  <div className="wordbook-item-meta">
                    {entry.source === "current" ? "来自练习" : "手动添加"} · {formatWordbookDate(entry.createdAt)}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
