import WordAnswerSlots from "@/components/practice/word-answer-slots";

export default function WordPractice({
  currentItem,
  expectedAnswer,
  hintText,
  inputRef,
  mode,
  nextButtonRef,
  onChange,
  onNext,
  onOpenWordbook,
  onResetProgress,
  onReveal,
  onSaveCurrentWord,
  readOnly,
  resultState,
  revealAnswer,
  saveWordDisabled,
  typed,
}) {
  return (
    <>
      <div className="practice-stage-copy">
        <div className="eyebrow">{mode === "review" ? "单词本复习" : "单词练习"}</div>
        <h2 className="section-title stage-title">{currentItem?.prompt || "当前没有可练习的词条。"}</h2>
        <p className="lede practice-lede">{hintText}</p>
      </div>

      <WordAnswerSlots
        answer={currentItem?.answer || ""}
        inputValue={typed}
        revealAnswer={revealAnswer}
        resultState={resultState}
      />

      <label className="field practice-field">
        <span className="muted">答案输入</span>
        <input
          ref={inputRef}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="practice-text-input"
          inputMode="text"
          maxLength={expectedAnswer.length}
          placeholder={readOnly ? "点击下一题继续" : "请在这里输入答案"}
          readOnly={readOnly}
          spellCheck={false}
          type="text"
          value={typed}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>

      <div className="practice-actions">
        <div className="btn-row">
          <button className="btn-secondary" disabled={readOnly} type="button" onClick={onReveal}>
            {readOnly ? "已提示" : "提示"}
          </button>
          <button className="btn-secondary" disabled={mode !== "word"} type="button" onClick={onResetProgress}>
            重置进度
          </button>
          <button ref={nextButtonRef} className="btn" disabled={!readOnly} type="button" onClick={onNext}>
            下一题
          </button>
        </div>

        <div className="btn-row">
          <button
            className="btn-secondary"
            disabled={saveWordDisabled}
            type="button"
            onClick={onSaveCurrentWord}
          >
            {mode === "review" ? "复习词已在单词本中" : "保存当前单词"}
          </button>
          <button className="btn-secondary" type="button" onClick={onOpenWordbook}>
            打开单词本
          </button>
        </div>
      </div>
    </>
  );
}
