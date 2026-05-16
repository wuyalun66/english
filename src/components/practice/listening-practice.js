function getSentenceParts(answer) {
  return String(answer || "").match(/[A-Za-z]+|[^A-Za-z\s]+/g) || [];
}

export default function ListeningPractice({
  currentItem,
  hintText,
  listeningResults,
  listeningTypedWords,
  nextButtonRef,
  onNext,
  onOpenWordbook,
  onReveal,
  onSaveCurrentWord,
  onSpeak,
  onWordChange,
  onWordFocus,
  onWordKeyDown,
  readOnly,
  registerListeningInput,
  saveDisabled,
  selectedWordIndex,
}) {
  const sentenceParts = getSentenceParts(currentItem?.answer || "");
  let wordIndex = 0;

  return (
    <>
      <div className="practice-stage-copy">
        <div className="eyebrow">听力练习</div>
        <h2 className="section-title stage-title">{currentItem?.translation || "当前没有可练习的听力题。"}</h2>
        <p className="lede practice-lede">{hintText}</p>
      </div>

      <div className="listening-toolbar">
        <button className="audio-button" type="button" aria-label="朗读当前答案" onClick={onSpeak}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M14.47 3.12a1 1 0 0 1 1.53.85v16.06a1 1 0 0 1-1.53.85l-5.59-3.5H5a2 2 0 0 1-2-2V8.62a2 2 0 0 1 2-2h3.88l5.59-3.5ZM19 8.18a1 1 0 0 1 1.41 0 5.37 5.37 0 0 1 0 7.6 1 1 0 0 1-1.41-1.42 3.37 3.37 0 0 0 0-4.76 1 1 0 0 1 0-1.42Zm-2.6 2.12a1 1 0 0 1 1.41 0 2.4 2.4 0 0 1 0 3.4 1 1 0 1 1-1.4-1.41.4.4 0 0 0 0-.58 1 1 0 0 1 0-1.4Z" />
          </svg>
        </button>
      </div>

      <div className="answer-board listening-board" aria-live="polite">
        {sentenceParts.map((part, partIndex) => {
          if (!/^[A-Za-z]+$/.test(part)) {
            return (
              <span className="punctuation punctuation-dark" key={`punct-${partIndex}`}>
                {part}
              </span>
            );
          }

          const currentWordIndex = wordIndex;
          const value = listeningTypedWords[currentWordIndex] || "";
          const isCorrect = listeningResults[currentWordIndex] === true;
          const isWrong = listeningResults[currentWordIndex] === false;
          const isSelected = selectedWordIndex === currentWordIndex;
          wordIndex += 1;

          return (
            <input
              key={`word-${partIndex}`}
              ref={(node) => registerListeningInput(currentWordIndex, node)}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className={[
                "listening-input",
                isCorrect ? "correct" : "",
                isWrong ? "wrong" : "",
                isSelected ? "selected" : "",
              ].filter(Boolean).join(" ")}
              placeholder={part}
              readOnly={readOnly}
              spellCheck={false}
              style={{
                width: `clamp(${Math.max(part.length + 1.6, 5.5)}ch, ${Math.max(part.length * 0.52 + 3.2, 6)}rem, ${Math.max(part.length + 2.4, 8)}ch)`,
              }}
              type="text"
              value={value}
              onChange={(event) => onWordChange(currentWordIndex, event.target.value)}
              onClick={() => onWordFocus(currentWordIndex)}
              onFocus={() => onWordFocus(currentWordIndex)}
              onKeyDown={(event) => onWordKeyDown(currentWordIndex, event)}
            />
          );
        })}
      </div>

      <div className="practice-actions">
        <div className="btn-row">
          <button className="btn-secondary" disabled={readOnly} type="button" onClick={onReveal}>
            {readOnly ? "已提示" : "提示"}
          </button>
          <button ref={nextButtonRef} className="btn" disabled={!readOnly} type="button" onClick={onNext}>
            下一题
          </button>
        </div>

        <div className="btn-row">
          <button className="btn-secondary" disabled={saveDisabled} type="button" onClick={onSaveCurrentWord}>
            保存选中单词
          </button>
          <button className="btn-secondary" type="button" onClick={onOpenWordbook}>
            打开单词本
          </button>
        </div>
      </div>
    </>
  );
}
