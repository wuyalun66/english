"use client";

import { useRouter } from "next/navigation";
import LibrarySwitcher from "@/components/practice/library-switcher";
import ListeningPractice from "@/components/practice/listening-practice";
import ShortcutPanel from "@/components/practice/shortcut-panel";
import TimerPanel from "@/components/practice/timer-panel";
import WordPractice from "@/components/practice/word-practice";
import WordbookPanel from "@/components/practice/wordbook-panel";
import { usePracticeApp } from "@/components/practice/use-practice-app";

function ReviewDecisionDialog({ entry, open, onDecision }) {
  if (!open || !entry) {
    return null;
  }

  return (
    <div className="panel-overlay">
      <aside className="review-dialog">
        <div className="eyebrow">复习决定</div>
        <h3 className="section-title">这个单词要继续保留在单词本里吗？</h3>
        <p className="muted">
          {entry.answer}：{entry.prompt}
        </p>
        <div className="btn-row">
          <button className="btn-secondary" type="button" onClick={() => onDecision(true)}>
            保留
          </button>
          <button className="btn" type="button" onClick={() => onDecision(false)}>
            移除
          </button>
        </div>
      </aside>
    </div>
  );
}

export default function PracticeShell({ collections }) {
  const router = useRouter();
  const practice = usePracticeApp({ collections });

  function handleLogout() {
    practice.handleLogout();
    router.push("/login");
  }

  return (
    <div className={`practice-shell-root${practice.state.mode === "listening" ? " listening" : ""}`}>
      <section className="card practice-top-card">
        <div className="card-inner practice-topbar">
          <div className="practice-topbar-main">
            <div className="eyebrow">English Daily</div>
            <div className="mode-switcher" role="tablist" aria-label="练习模式">
              <button
                className={practice.state.mode === "word" ? "active" : ""}
                type="button"
                role="tab"
                aria-selected={practice.state.mode === "word"}
                onClick={() => practice.setMode("word")}
              >
                单词
              </button>
              <button
                className={practice.state.mode === "listening" ? "active" : ""}
                type="button"
                role="tab"
                aria-selected={practice.state.mode === "listening"}
                onClick={() => practice.setMode("listening")}
              >
                听力
              </button>
              <button
                className={practice.state.mode === "review" ? "active" : ""}
                type="button"
                role="tab"
                aria-selected={practice.state.mode === "review"}
                onClick={() => practice.setMode("review")}
              >
                复习
              </button>
            </div>
          </div>

          <div className="practice-topbar-side">
            <TimerPanel
              display={practice.timerDisplay}
              running={practice.timerRunning}
              onClick={practice.handleTimerToggleClick}
              onDoubleClick={practice.handleTimerToggleDoubleClick}
            />

            <div className="practice-meta">
              <div className="welcome-chip">
                {practice.currentUser?.displayName ? `你好，${practice.currentUser.displayName}` : "访客模式"}
              </div>
              <button className="practice-action" type="button" onClick={practice.openWordbook}>
                单词本
                <span className="wordbook-badge">{practice.wordbookCount}</span>
              </button>
              <button className="practice-action" type="button" onClick={practice.openShortcutPanel}>
                快捷键
              </button>
              <button className="practice-action" type="button" onClick={handleLogout}>
                退出登录
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="practice-main-grid">
        <LibrarySwitcher
          activeLibraryId={practice.state.progress.wordLibraryId}
          collections={practice.wordLibraries}
          disabled={!practice.canOpenLibrary}
          onSelect={practice.switchWordLibrary}
          progressMap={practice.state.progress.wordLibraryProgress}
        />

        <section className="card practice-stage-card">
          <div className="card-inner stack practice-stage-inner">
            <div className="progress-pill">{practice.progressText}</div>

            {practice.state.mode === "listening" ? (
              <ListeningPractice
                currentItem={practice.currentItem}
                hintText={practice.hintText}
                listeningResults={practice.state.listeningResults}
                listeningTypedWords={practice.state.listeningTypedWords}
                nextButtonRef={practice.wordInputNextRef}
                onNext={practice.moveToNextAfterHint}
                onOpenWordbook={practice.openWordbook}
                onReveal={practice.revealCurrentAnswer}
                onSaveCurrentWord={practice.handleSaveCurrentWord}
                onSpeak={practice.speakCurrentPrompt}
                onWordChange={practice.handleListeningWordChange}
                onWordFocus={practice.setSelectedListeningWordIndex}
                onWordKeyDown={practice.handleListeningWordKeyDown}
                readOnly={practice.state.awaitingManualAdvance}
                registerListeningInput={practice.registerListeningInput}
                saveDisabled={!practice.canSaveCurrentWord}
                selectedWordIndex={practice.selectedListeningWordIndex}
              />
            ) : (
              <WordPractice
                currentItem={practice.currentItem}
                expectedAnswer={practice.expectedAnswer}
                hintText={practice.hintText}
                inputRef={practice.wordInputRef}
                mode={practice.state.mode}
                nextButtonRef={practice.wordInputNextRef}
                onChange={practice.handleWordInputChange}
                onNext={practice.moveToNextAfterHint}
                onOpenWordbook={practice.openWordbook}
                onResetProgress={practice.resetCurrentLibraryProgress}
                onReveal={practice.revealCurrentAnswer}
                onSaveCurrentWord={practice.handleSaveCurrentWord}
                readOnly={practice.state.awaitingManualAdvance}
                resultState={practice.state.resultState}
                revealAnswer={practice.state.awaitingManualAdvance}
                saveWordDisabled={!practice.canSaveCurrentWord || practice.state.mode === "review"}
                typed={practice.typed}
              />
            )}

            <div className={`status-banner${practice.statusTone ? ` ${practice.statusTone}` : ""}`}>
              {practice.statusMessage}
            </div>
          </div>
        </section>
      </div>

      <WordbookPanel
        currentEntry={practice.currentWordbookEntry}
        feedback={practice.wordbookFeedback}
        feedbackTone={practice.wordbookFeedbackTone}
        meaning={practice.wordbookDraftMeaning}
        onClose={() => practice.setWordbookOpen(false)}
        onDraftMeaningChange={practice.setWordbookDraftMeaning}
        onDraftWordChange={practice.setWordbookDraftWord}
        onPrefillCurrentWord={practice.prefillCurrentWord}
        onRemoveWord={practice.removeWordbookEntry}
        onSaveDraft={() =>
          practice.saveWordbookEntry({
            word: practice.wordbookDraftWord,
            meaning: practice.wordbookDraftMeaning,
            source: "manual",
            createdAt: new Date().toISOString(),
          })
        }
        onStartReview={practice.startWordbookReview}
        open={practice.wordbookOpen}
        reviewDisabled={!practice.wordbook.length}
        word={practice.wordbookDraftWord}
        wordbook={practice.wordbook}
      />

      <ShortcutPanel
        captureAction={practice.shortcutCaptureAction}
        feedback={practice.shortcutFeedback}
        feedbackTone={practice.shortcutFeedbackTone}
        onClose={() => practice.setShortcutPanelOpen(false)}
        onReset={practice.resetShortcutSettings}
        onStartCapture={practice.startShortcutCapture}
        open={practice.shortcutPanelOpen}
        settings={{
          reveal: practice.formatShortcutLabel(practice.shortcutSettings.reveal),
          speak: practice.formatShortcutLabel(practice.shortcutSettings.speak),
          saveWord: practice.formatShortcutLabel(practice.shortcutSettings.saveWord),
        }}
      />

      <ReviewDecisionDialog
        entry={practice.state.pendingReviewedEntry}
        open={practice.state.reviewDecisionOpen}
        onDecision={practice.updateReviewDecision}
      />
    </div>
  );
}
