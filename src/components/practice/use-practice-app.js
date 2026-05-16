"use client";

import { useEffect, useRef, useState } from "react";
import {
  clearLocalAuth,
  getLocalAuth,
  getPracticeState,
  savePracticeState,
} from "@/lib/auth-storage";
import {
  BLOCKED_SHORTCUT_CODES,
  DEFAULT_SHORTCUT_SETTINGS,
  LISTENING_EXERCISES,
  SHORTCUT_LABEL_MAP,
} from "@/lib/practice-data";

function normalizeAnswerLetters(answer) {
  return String(answer || "").replace(/[^a-zA-Z]/g, "").toLowerCase();
}

function getListeningAnswerWords(answer) {
  return (String(answer || "").match(/[A-Za-z]+/g) || []).map((word) => word.toLowerCase());
}

function shuffleItems(items) {
  const cloned = [...items];
  for (let index = cloned.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [cloned[index], cloned[swapIndex]] = [cloned[swapIndex], cloned[index]];
  }
  return cloned;
}

function formatTimerDisplay(totalMs) {
  const totalSeconds = Math.max(0, Math.floor(totalMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function normalizeShortcutSettings(settings) {
  const source = settings && typeof settings === "object" ? settings : {};
  const normalized = {};

  for (const [action, fallback] of Object.entries(DEFAULT_SHORTCUT_SETTINGS)) {
    const rawValue = typeof source[action] === "string" ? source[action].trim() : "";
    normalized[action] = rawValue && !BLOCKED_SHORTCUT_CODES.has(rawValue) ? rawValue : fallback;
  }

  if (new Set(Object.values(normalized)).size !== Object.keys(normalized).length) {
    return { ...DEFAULT_SHORTCUT_SETTINGS };
  }

  return normalized;
}

function normalizeWordbook(wordbook) {
  if (!Array.isArray(wordbook)) {
    return [];
  }

  const seen = new Set();
  const normalized = [];

  for (const entry of wordbook) {
    if (!entry || typeof entry.word !== "string" || typeof entry.meaning !== "string") {
      continue;
    }

    const word = entry.word.trim();
    const meaning = entry.meaning.trim();
    if (!word || !meaning) {
      continue;
    }

    const key = word.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    normalized.push({
      word,
      meaning,
      source: entry.source === "current" ? "current" : "manual",
      createdAt: typeof entry.createdAt === "string" ? entry.createdAt : new Date().toISOString(),
    });
  }

  return normalized;
}

function buildDefaultProgress(collections) {
  const defaultLibraryId = collections[0]?.id || "";
  return {
    wordIndex: 0,
    wordLibraryId: defaultLibraryId,
    wordLibraryProgress: defaultLibraryId ? { [defaultLibraryId]: 0 } : {},
    listeningIndex: 0,
    lastMode: "word",
  };
}

function clampProgress(progress, collections) {
  const fallback = buildDefaultProgress(collections);
  const source = progress && typeof progress === "object" ? progress : {};
  const knownIds = new Set(collections.map((collection) => collection.id));
  const wordLibraryId = typeof source.wordLibraryId === "string" && knownIds.has(source.wordLibraryId)
    ? source.wordLibraryId
    : fallback.wordLibraryId;
  const wordLibraryProgress = {};

  for (const collection of collections) {
    const rawValue = source.wordLibraryProgress?.[collection.id];
    const safeValue = Number.isInteger(rawValue) && rawValue >= 0 ? rawValue : 0;
    wordLibraryProgress[collection.id] = collection.items.length ? safeValue % collection.items.length : 0;
  }

  return {
    wordIndex: wordLibraryId ? wordLibraryProgress[wordLibraryId] || 0 : 0,
    wordLibraryId,
    wordLibraryProgress,
    listeningIndex: LISTENING_EXERCISES.length
      ? (Number.isInteger(source.listeningIndex) && source.listeningIndex >= 0 ? source.listeningIndex : 0) % LISTENING_EXERCISES.length
      : 0,
    lastMode: source.lastMode === "listening" ? "listening" : "word",
  };
}

function getDefaultStatusMessage(mode) {
  if (mode === "listening") {
    return "先点击朗读按钮，再按顺序输入每个单词。";
  }

  if (mode === "review") {
    return "根据释义输入单词，并决定是否继续保留。";
  }

  return "请根据释义逐字母输入英文答案。";
}

function getShortcutActionForEvent(event, shortcutSettings) {
  const code = event.code || "";
  if (!code) {
    return "";
  }

  if (code === shortcutSettings.reveal) {
    return "reveal";
  }

  if (code === shortcutSettings.speak) {
    return "speak";
  }

  if (code === shortcutSettings.saveWord) {
    return "saveWord";
  }

  return "";
}

function createInitialState(collections) {
  return {
    currentUser: null,
    mode: "word",
    index: 0,
    typed: "",
    listeningTypedWords: [],
    listeningResults: [],
    selectedListeningWordIndex: null,
    listeningChecked: false,
    reviewQueue: [],
    reviewDecisionOpen: false,
    pendingReviewedEntry: null,
    hintUsed: false,
    awaitingManualAdvance: false,
    resultState: "",
    timerElapsedMs: 0,
    timerRunning: false,
    timerStartedAt: 0,
    wordbookOpen: false,
    shortcutPanelOpen: false,
    shortcutCaptureAction: "",
    progress: buildDefaultProgress(collections),
    wordbook: [],
    shortcutSettings: { ...DEFAULT_SHORTCUT_SETTINGS },
    statusMessage: getDefaultStatusMessage("word"),
    statusTone: "",
    wordbookFeedback: "",
    wordbookFeedbackTone: "",
    shortcutFeedback: "",
    shortcutFeedbackTone: "",
    wordbookDraftWord: "",
    wordbookDraftMeaning: "",
  };
}

export function usePracticeApp({ collections }) {
  const [state, setState] = useState(() => createInitialState(collections));
  const stateRef = useRef(state);
  const wordInputRef = useRef(null);
  const nextActionRef = useRef(null);
  const listeningInputRefs = useRef([]);
  const timerIntervalRef = useRef(null);
  const timerResumeTimeoutRef = useRef(null);
  const feedbackTimeoutRef = useRef(null);
  const autoSpeakTimeoutRef = useRef(null);
  const audioContextRef = useRef(null);

  function syncState(nextState) {
    stateRef.current = nextState;
    setState(nextState);
  }

  function persistSnapshot(snapshot) {
    const progress = clampProgress(snapshot.progress, collections);
    savePracticeState(snapshot.currentUser?.email, {
      progress: {
        ...progress,
        updatedAt: new Date().toISOString(),
      },
      wordbook: normalizeWordbook(snapshot.wordbook),
      shortcutSettings: normalizeShortcutSettings(snapshot.shortcutSettings),
    });
  }

  function applyState(updater, options = {}) {
    const current = stateRef.current;
    const nextState = typeof updater === "function" ? updater(current) : updater;
    syncState(nextState);

    if (options.persist) {
      persistSnapshot(nextState);
    }
  }

  function clearFeedbackTimeout() {
    if (feedbackTimeoutRef.current) {
      window.clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = null;
    }
  }

  function clearAutoSpeakTimeout() {
    if (autoSpeakTimeoutRef.current) {
      window.clearTimeout(autoSpeakTimeoutRef.current);
      autoSpeakTimeoutRef.current = null;
    }
  }

  function clearTimerResumeTimeout() {
    if (timerResumeTimeoutRef.current) {
      window.clearTimeout(timerResumeTimeoutRef.current);
      timerResumeTimeoutRef.current = null;
    }
  }

  function stopTimerTicker() {
    if (timerIntervalRef.current) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }

  function getActiveCollection(snapshot = stateRef.current) {
    return collections.find((collection) => collection.id === snapshot.progress.wordLibraryId) || collections[0] || null;
  }

  function getWordProgressIndex(snapshot = stateRef.current, libraryId = snapshot.progress.wordLibraryId) {
    return Number.isInteger(snapshot.progress.wordLibraryProgress?.[libraryId])
      ? snapshot.progress.wordLibraryProgress[libraryId]
      : 0;
  }

  function getCurrentExercises(snapshot = stateRef.current) {
    if (snapshot.mode === "listening") {
      return LISTENING_EXERCISES;
    }

    if (snapshot.mode === "review") {
      return snapshot.reviewQueue;
    }

    return getActiveCollection(snapshot)?.items || [];
  }

  function getCurrentItem(snapshot = stateRef.current) {
    return getCurrentExercises(snapshot)[snapshot.index] || null;
  }

  function getAllWordExercises() {
    return collections.flatMap((collection) => collection.items || []);
  }

  function focusInput(snapshot = stateRef.current) {
    window.setTimeout(() => {
      if (snapshot.awaitingManualAdvance) {
        nextActionRef.current?.focus();
        return;
      }

      if (snapshot.mode === "listening") {
        const emptyIndex = snapshot.listeningTypedWords.findIndex((word) => !String(word || "").trim());
        const targetIndex = emptyIndex >= 0 ? emptyIndex : 0;
        listeningInputRefs.current[targetIndex]?.focus();
        return;
      }

      wordInputRef.current?.focus();
    }, 0);
  }

  function resetTransientState(snapshot, overrides = {}) {
    return {
      ...snapshot,
      typed: "",
      listeningTypedWords: [],
      listeningResults: [],
      selectedListeningWordIndex: null,
      listeningChecked: false,
      hintUsed: false,
      awaitingManualAdvance: false,
      resultState: "",
      statusMessage: overrides.statusMessage ?? getDefaultStatusMessage(overrides.mode || snapshot.mode),
      statusTone: overrides.statusTone ?? "",
    };
  }

  function ensureAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContextClass();
    }

    if (audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume().catch(() => {});
    }

    return audioContextRef.current;
  }

  function playAnswerSound(type) {
    const audioContext = ensureAudioContext();
    if (!audioContext) {
      return;
    }

    const notes = type === "correct"
      ? [
        { freq: 660, start: 0, duration: 0.08, volume: 0.12, wave: "square" },
        { freq: 880, start: 0.09, duration: 0.09, volume: 0.12, wave: "square" },
        { freq: 1100, start: 0.19, duration: 0.12, volume: 0.1, wave: "triangle" },
      ]
      : [
        { freq: 440, start: 0, duration: 0.1, volume: 0.11, wave: "square" },
        { freq: 330, start: 0.08, duration: 0.1, volume: 0.1, wave: "square" },
        { freq: 220, start: 0.17, duration: 0.14, volume: 0.09, wave: "sawtooth" },
      ];

    const now = audioContext.currentTime;

    for (const note of notes) {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      const start = now + note.start;
      const end = start + note.duration;

      oscillator.type = note.wave;
      oscillator.frequency.setValueAtTime(note.freq, start);
      gainNode.gain.setValueAtTime(0.0001, start);
      gainNode.gain.exponentialRampToValueAtTime(note.volume, start + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, end);

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(end);
    }
  }

  function speakCurrentPrompt(options = {}) {
    if (!("speechSynthesis" in window)) {
      applyState((snapshot) => ({
        ...snapshot,
        statusMessage: "当前浏览器不支持语音朗读。",
        statusTone: "danger",
      }));
      return;
    }

    const { silentStatus = false, preventFocus = false } = options;
    const snapshot = stateRef.current;
    const item = getCurrentItem(snapshot);
    if (!item) {
      return;
    }

    const utterance = new SpeechSynthesisUtterance(item.answer);
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((voice) => /^en(-|_)/i.test(voice.lang) && /female|samantha|zira|aria|ava/i.test(voice.name))
      || voices.find((voice) => /^en(-|_)/i.test(voice.lang))
      || voices[0];

    if (preferred) {
      utterance.voice = preferred;
      utterance.lang = preferred.lang;
    } else {
      utterance.lang = "en-US";
    }

    utterance.rate = 0.94;
    utterance.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);

    if (!silentStatus) {
      applyState((draft) => ({
        ...draft,
        statusMessage: draft.mode === "listening" ? "正在朗读当前句子。" : "正在朗读当前答案。",
        statusTone: "",
      }));
    }

    if (!preventFocus) {
      focusInput(snapshot);
    }
  }

  function autoplayCurrentPrompt() {
    if (!("speechSynthesis" in window)) {
      return;
    }

    clearAutoSpeakTimeout();
    autoSpeakTimeoutRef.current = window.setTimeout(() => {
      autoSpeakTimeoutRef.current = null;
      speakCurrentPrompt({ silentStatus: true, preventFocus: true });
    }, 120);
  }

  function advanceToNext(options = {}) {
    clearFeedbackTimeout();
    const current = stateRef.current;
    const exercises = getCurrentExercises(current);
    const nextIndex = exercises.length ? (current.index + 1) % exercises.length : 0;
    const nextProgress = { ...current.progress };

    if (current.mode === "word") {
      nextProgress.wordLibraryProgress = {
        ...nextProgress.wordLibraryProgress,
        [nextProgress.wordLibraryId]: nextIndex,
      };
      nextProgress.wordIndex = nextIndex;
      nextProgress.lastMode = "word";
    } else if (current.mode === "listening") {
      nextProgress.listeningIndex = nextIndex;
      nextProgress.lastMode = "listening";
    }

    const nextState = resetTransientState(
      {
        ...current,
        index: nextIndex,
        progress: nextProgress,
      },
      {
        statusMessage: options.statusMessage ?? getDefaultStatusMessage(current.mode),
        statusTone: options.statusTone ?? "",
      }
    );

    applyState(nextState, { persist: current.mode === "word" || current.mode === "listening" });
    focusInput(nextState);
    autoplayCurrentPrompt();
  }

  function finishWordbookReview(message) {
    clearAutoSpeakTimeout();
    const current = stateRef.current;
    const wordIndex = getWordProgressIndex(current);
    const nextState = resetTransientState(
      {
        ...current,
        mode: "word",
        index: wordIndex,
        reviewQueue: [],
        reviewDecisionOpen: false,
        pendingReviewedEntry: null,
        progress: {
          ...current.progress,
          wordIndex,
          lastMode: "word",
        },
      },
      {
        statusMessage: message || "单词本复习已完成。",
        statusTone: "success",
        mode: "word",
      }
    );

    applyState(nextState, { persist: true });
    focusInput(nextState);
  }

  function applyReviewDecision(shouldKeep) {
    const current = stateRef.current;
    const reviewedEntry = current.pendingReviewedEntry;
    if (!reviewedEntry) {
      applyState({
        ...current,
        reviewDecisionOpen: false,
        pendingReviewedEntry: null,
      });
      return;
    }

    const nextWordbook = shouldKeep
      ? current.wordbook
      : current.wordbook.filter((entry) => entry.word.toLowerCase() !== reviewedEntry.answer.toLowerCase());

    if (current.index >= current.reviewQueue.length - 1) {
      applyState({
        ...current,
        wordbook: nextWordbook,
      }, { persist: true });
      finishWordbookReview("单词本复习已完成。");
      return;
    }

    const nextState = {
      ...current,
      wordbook: nextWordbook,
      index: current.index + 1,
      typed: "",
      hintUsed: false,
      awaitingManualAdvance: false,
      resultState: "",
      reviewDecisionOpen: false,
      pendingReviewedEntry: null,
      statusMessage: shouldKeep ? "已保留该单词，继续下一题。" : "已移除该单词，继续下一题。",
      statusTone: shouldKeep ? "success" : "",
    };

    applyState(nextState, { persist: true });
    focusInput(nextState);
    autoplayCurrentPrompt();
  }

  function startWordbookReview() {
    const current = stateRef.current;
    const availableEntries = normalizeWordbook(current.wordbook);
    if (!availableEntries.length) {
      applyState({
        ...current,
        wordbookFeedback: "单词本还是空的。",
        wordbookFeedbackTone: "danger",
        statusMessage: "请先保存一些单词，再开始复习。",
        statusTone: "danger",
      });
      return;
    }

    const reviewEntries = shuffleItems(availableEntries).slice(0, 25).map((entry) => ({
      prompt: entry.meaning,
      answer: entry.word,
      source: entry.source,
      createdAt: entry.createdAt,
    }));

    const nextState = {
      ...current,
      mode: "review",
      index: 0,
      typed: "",
      listeningTypedWords: [],
      listeningResults: [],
      selectedListeningWordIndex: null,
      listeningChecked: false,
      reviewQueue: reviewEntries,
      reviewDecisionOpen: false,
      pendingReviewedEntry: null,
      wordbookOpen: false,
      hintUsed: false,
      awaitingManualAdvance: false,
      resultState: "",
      statusMessage: `已开始单词本复习，本轮共 ${reviewEntries.length} 题。`,
      statusTone: "success",
    };

    clearAutoSpeakTimeout();
    applyState(nextState);
    focusInput(nextState);
    autoplayCurrentPrompt();
  }

  function evaluateWordAnswer(nextTyped) {
    const current = stateRef.current;
    const item = getCurrentItem(current);
    if (!item) {
      return;
    }

    const expected = normalizeAnswerLetters(item.answer);
    if (nextTyped.length < expected.length) {
      return;
    }

    if (nextTyped === expected) {
      playAnswerSound("correct");

      if (current.mode === "review") {
        if (current.hintUsed) {
          applyState({
            ...current,
            awaitingManualAdvance: true,
            resultState: "correct",
            statusMessage: "答案已显示，点击下一题继续。",
            statusTone: "success",
          });
          return;
        }

        applyState({
          ...current,
          resultState: "correct",
          reviewDecisionOpen: true,
          pendingReviewedEntry: item,
          statusMessage: "回答正确，请决定是否保留这个单词。",
          statusTone: "success",
        });
        return;
      }

      if (current.hintUsed) {
        applyState({
          ...current,
          awaitingManualAdvance: true,
          resultState: "correct",
          statusMessage: "答案已显示，点击下一题继续。",
          statusTone: "success",
        });
        return;
      }

      applyState({
        ...current,
        resultState: "correct",
        statusMessage: "回答正确，正在进入下一题。",
        statusTone: "success",
      });

      clearFeedbackTimeout();
      feedbackTimeoutRef.current = window.setTimeout(() => {
        advanceToNext();
      }, 650);
      return;
    }

    playAnswerSound("wrong");
    applyState({
      ...current,
      resultState: "wrong",
      statusMessage: "答案不正确，输入已清空，请再试一次。",
      statusTone: "danger",
    });

    clearFeedbackTimeout();
    feedbackTimeoutRef.current = window.setTimeout(() => {
      const snapshot = stateRef.current;
      const nextState = {
        ...snapshot,
        typed: "",
        resultState: "",
        statusMessage: "已重置输入，请重新作答。",
        statusTone: "",
      };
      applyState(nextState);
      focusInput(nextState);
    }, 780);
  }

  function evaluateListeningAnswer(nextSnapshot = stateRef.current) {
    const item = getCurrentItem(nextSnapshot);
    if (!item) {
      return;
    }

    const expectedWords = getListeningAnswerWords(item.answer);
    const typedWords = expectedWords.map((_, index) => String(nextSnapshot.listeningTypedWords[index] || "").trim().toLowerCase());
    if (typedWords.some((word) => !word)) {
      return;
    }

    const results = expectedWords.map((word, index) => typedWords[index] === word);

    if (results.every(Boolean)) {
      playAnswerSound("correct");

      if (nextSnapshot.hintUsed) {
        applyState({
          ...nextSnapshot,
          listeningResults: results,
          listeningChecked: true,
          awaitingManualAdvance: true,
          statusMessage: "答案已显示，点击下一题继续。",
          statusTone: "success",
        });
        return;
      }

      applyState({
        ...nextSnapshot,
        listeningResults: results,
        listeningChecked: true,
        statusMessage: "全部单词都正确，正在进入下一题。",
        statusTone: "success",
      });

      clearFeedbackTimeout();
      feedbackTimeoutRef.current = window.setTimeout(() => {
        advanceToNext({
          statusMessage: "继续按顺序输入剩余单词。",
        });
      }, 700);
      return;
    }

    playAnswerSound("wrong");
    applyState({
      ...nextSnapshot,
      listeningResults: results,
      listeningChecked: true,
      statusMessage: "已逐词检查，绿色表示正确，红色表示需要修改。",
      statusTone: "danger",
    });
  }

  function setMode(mode) {
    const current = stateRef.current;
    if (current.reviewDecisionOpen) {
      return;
    }

    if (mode === "review") {
      startWordbookReview();
      return;
    }

    const nextIndex = mode === "listening"
      ? current.progress.listeningIndex
      : getWordProgressIndex(current);
    const nextState = resetTransientState(
      {
        ...current,
        mode,
        index: nextIndex,
        reviewQueue: [],
        reviewDecisionOpen: false,
        pendingReviewedEntry: null,
        wordbookOpen: false,
        shortcutPanelOpen: false,
        progress: {
          ...current.progress,
          wordIndex: mode === "word" ? nextIndex : current.progress.wordIndex,
          lastMode: mode === "listening" ? "listening" : "word",
        },
      },
      {
        mode,
      }
    );

    clearAutoSpeakTimeout();
    clearFeedbackTimeout();
    applyState(nextState, { persist: true });
    focusInput(nextState);
    autoplayCurrentPrompt();
  }

  function switchWordLibrary(libraryId) {
    const current = stateRef.current;
    const nextCollection = collections.find((collection) => collection.id === libraryId);
    if (!nextCollection || current.mode !== "word" || current.progress.wordLibraryId === libraryId) {
      return;
    }

    const nextIndex = getWordProgressIndex(current, libraryId);
    const nextState = resetTransientState(
      {
        ...current,
        index: nextIndex,
        progress: {
          ...current.progress,
          wordLibraryId: libraryId,
          wordIndex: nextIndex,
          lastMode: "word",
        },
      },
      {
        statusMessage: `已切换到 ${nextCollection.label}。`,
        statusTone: "success",
      }
    );

    applyState(nextState, { persist: true });
    focusInput(nextState);
  }

  function resetCurrentLibraryProgress() {
    const current = stateRef.current;
    if (current.mode !== "word") {
      return;
    }

    const activeCollection = getActiveCollection(current);
    if (!activeCollection) {
      return;
    }

    if (getWordProgressIndex(current) === 0 && current.index === 0) {
      applyState({
        ...current,
        statusMessage: `${activeCollection.label} 已经在起始位置。`,
        statusTone: "",
      });
      return;
    }

    if (!window.confirm(`确认重置 ${activeCollection.label} 的学习进度吗？这不会影响其他词库。`)) {
      return;
    }

    const nextState = resetTransientState(
      {
        ...current,
        index: 0,
        progress: {
          ...current.progress,
          wordIndex: 0,
          lastMode: "word",
          wordLibraryProgress: {
            ...current.progress.wordLibraryProgress,
            [current.progress.wordLibraryId]: 0,
          },
        },
      },
      {
        statusMessage: `${activeCollection.label} 的进度已重置。`,
        statusTone: "success",
      }
    );

    applyState(nextState, { persist: true });
    focusInput(nextState);
  }

  function getMeaningForSelectedWord(word, snapshot = stateRef.current) {
    const normalizedWord = String(word || "").trim().toLowerCase();
    if (!normalizedWord) {
      return "";
    }

    const fromWordbook = snapshot.wordbook.find((entry) => entry.word.toLowerCase() === normalizedWord);
    if (fromWordbook?.meaning) {
      return fromWordbook.meaning.trim();
    }

    const matchedExercise = getAllWordExercises().find((entry) => (
      typeof entry.answer === "string" &&
      typeof entry.prompt === "string" &&
      entry.answer.trim().toLowerCase() === normalizedWord &&
      entry.prompt.trim()
    ));

    return matchedExercise ? matchedExercise.prompt.trim() : "";
  }

  function getCurrentWordbookEntry(snapshot = stateRef.current) {
    const item = getCurrentItem(snapshot);
    if (!item) {
      return null;
    }

    if (snapshot.mode === "word") {
      return {
        word: item.answer.trim(),
        meaning: item.prompt.trim(),
        source: "current",
        createdAt: new Date().toISOString(),
      };
    }

    if (snapshot.mode === "listening" && Number.isInteger(snapshot.selectedListeningWordIndex)) {
      const selectedWord = getListeningAnswerWords(item.answer)[snapshot.selectedListeningWordIndex];
      if (!selectedWord) {
        return null;
      }

      return {
        word: selectedWord,
        meaning: getMeaningForSelectedWord(selectedWord, snapshot),
        source: "current",
        createdAt: new Date().toISOString(),
      };
    }

    return null;
  }

  function saveWordbookEntry(entry) {
    const current = stateRef.current;
    const word = String(entry.word || "").trim();
    const meaning = String(entry.meaning || "").trim();

    if (!word || !meaning) {
      applyState({
        ...current,
      wordbookFeedback: "请输入单词和释义。",
        wordbookFeedbackTone: "danger",
      });
      return;
    }

    const key = word.toLowerCase();
    const existingIndex = current.wordbook.findIndex((item) => item.word.toLowerCase() === key);
    const normalizedEntry = {
      word,
      meaning,
      source: entry.source === "current" ? "current" : "manual",
      createdAt: existingIndex >= 0 && current.wordbook[existingIndex].createdAt
        ? current.wordbook[existingIndex].createdAt
        : (entry.createdAt || new Date().toISOString()),
    };
    const nextWordbook = [...current.wordbook];

    if (existingIndex >= 0) {
      nextWordbook.splice(existingIndex, 1, normalizedEntry);
    } else {
      nextWordbook.unshift(normalizedEntry);
    }

    const message = existingIndex >= 0
      ? `已更新单词本中的 ${word}。`
      : `已将 ${word} 保存到单词本。`;

    applyState({
      ...current,
      wordbook: nextWordbook,
      wordbookFeedback: message,
      wordbookFeedbackTone: "success",
      statusMessage: message,
      statusTone: "success",
      wordbookDraftWord: "",
      wordbookDraftMeaning: "",
    }, { persist: true });
  }

  function handleSaveCurrentWord() {
    const current = stateRef.current;
    const currentEntry = getCurrentWordbookEntry(current);
    if (!currentEntry) {
      applyState({
        ...current,
        statusMessage: current.mode === "listening"
          ? "请先在听力题中选中一个单词，再进行保存。"
          : "只有单词练习和听力练习中的内容可以保存。",
        statusTone: "danger",
      });
      return;
    }

    if (!currentEntry.meaning.trim()) {
      applyState({
        ...current,
        statusMessage: "没有找到这个听力单词对应的释义。",
        statusTone: "danger",
      });
      return;
    }

    saveWordbookEntry(currentEntry);
  }

  function prefillCurrentWord() {
    const current = stateRef.current;
    const currentEntry = getCurrentWordbookEntry(current);
    if (!currentEntry) {
      applyState({
        ...current,
        statusMessage: "当前没有可带入的单词。",
        statusTone: "danger",
      });
      return;
    }

    applyState({
      ...current,
      wordbookOpen: true,
      shortcutPanelOpen: false,
      wordbookDraftWord: currentEntry.word,
      wordbookDraftMeaning: currentEntry.meaning,
      wordbookFeedback: "已将当前单词带入表单。",
      wordbookFeedbackTone: "",
    });
  }

  function removeWordbookEntry(word) {
    const current = stateRef.current;
    const nextWordbook = current.wordbook.filter((entry) => entry.word.toLowerCase() !== word.toLowerCase());
    applyState({
      ...current,
      wordbook: nextWordbook,
      wordbookFeedback: `已从单词本移除 ${word}。`,
      wordbookFeedbackTone: "",
      statusMessage: `已从单词本移除 ${word}。`,
      statusTone: "",
    }, { persist: true });
  }

  function setWordbookOpen(open) {
    const current = stateRef.current;
    const nextState = {
      ...current,
      wordbookOpen: open,
      shortcutPanelOpen: open ? false : current.shortcutPanelOpen,
    };
    applyState(nextState);
    if (!open) {
      focusInput(nextState);
    }
  }

  function setShortcutPanelOpen(open) {
    const current = stateRef.current;
    const nextState = {
      ...current,
      shortcutPanelOpen: open,
      wordbookOpen: open ? false : current.wordbookOpen,
      shortcutCaptureAction: open ? current.shortcutCaptureAction : "",
      shortcutFeedback: open ? "点击某个快捷键项目后，再按下新的按键。" : "",
      shortcutFeedbackTone: "",
    };
    applyState(nextState);
    if (!open) {
      focusInput(nextState);
    }
  }

  function startShortcutCapture(action) {
    const current = stateRef.current;
    applyState({
      ...current,
      shortcutCaptureAction: action,
      shortcutFeedback: "请按下新的按键，按 Esc 可以取消。",
      shortcutFeedbackTone: "",
    });
  }

  function cancelShortcutCapture() {
    const current = stateRef.current;
    applyState({
      ...current,
      shortcutCaptureAction: "",
    });
  }

  function applyShortcutSetting(action, code) {
    if (!action || !code) {
      return false;
    }

    const current = stateRef.current;

    if (BLOCKED_SHORTCUT_CODES.has(code)) {
      applyState({
        ...current,
        shortcutFeedback: "这个按键不能单独使用，请换一个。",
        shortcutFeedbackTone: "danger",
      });
      return false;
    }

    const duplicateAction = Object.entries(current.shortcutSettings).find(([key, value]) => key !== action && value === code);
    if (duplicateAction) {
      applyState({
        ...current,
        shortcutFeedback: "这个按键已经被其他动作占用了。",
        shortcutFeedbackTone: "danger",
      });
      return false;
    }

    applyState({
      ...current,
      shortcutSettings: {
        ...current.shortcutSettings,
        [action]: code,
      },
      shortcutCaptureAction: "",
      shortcutFeedback: `快捷键已更新为 ${formatShortcutLabel(code)}。`,
      shortcutFeedbackTone: "success",
    }, { persist: true });
    return true;
  }

  function resetShortcutSettings() {
    const current = stateRef.current;
    applyState({
      ...current,
      shortcutSettings: { ...DEFAULT_SHORTCUT_SETTINGS },
      shortcutCaptureAction: "",
      shortcutFeedback: "已恢复默认快捷键。",
      shortcutFeedbackTone: "success",
    }, { persist: true });
  }

  function handleWordInputChange(value) {
    clearFeedbackTimeout();
    const current = stateRef.current;
    const expected = normalizeAnswerLetters(getCurrentItem(current)?.answer || "");
    const cleaned = String(value || "").replace(/[^a-zA-Z]/g, "").toLowerCase().slice(0, expected.length);
    const nextState = {
      ...current,
      typed: cleaned,
      resultState: "",
      statusMessage: getDefaultStatusMessage(current.mode),
      statusTone: "",
    };
    applyState(nextState);
    evaluateWordAnswer(cleaned);
  }

  function handleListeningWordChange(index, value) {
    clearFeedbackTimeout();
    const current = stateRef.current;
    const item = getCurrentItem(current);
    if (!item) {
      return;
    }

    const expectedWords = getListeningAnswerWords(item.answer);
    const expectedPart = expectedWords[index] || "";
    const cleaned = String(value || "").replace(/[^a-zA-Z]/g, "").toLowerCase().slice(0, expectedPart.length);
    const nextTypedWords = expectedWords.map((_, itemIndex) => current.listeningTypedWords[itemIndex] || "");
    nextTypedWords[index] = cleaned;

    const nextState = {
      ...current,
      listeningTypedWords: nextTypedWords,
      listeningResults: [],
      listeningChecked: false,
      selectedListeningWordIndex: index,
      statusMessage: getDefaultStatusMessage("listening"),
      statusTone: "",
    };

    applyState(nextState);

    const allFilled = nextTypedWords.length === expectedWords.length && nextTypedWords.every((word) => String(word).trim());
    if (allFilled) {
      evaluateListeningAnswer(nextState);
      return;
    }

    if (cleaned && cleaned.length >= expectedPart.length) {
      listeningInputRefs.current[index + 1]?.focus();
    }
  }

  function handleListeningWordKeyDown(index, event) {
    if (event.key === "Backspace" && !event.currentTarget.value && index > 0) {
      listeningInputRefs.current[index - 1]?.focus();
    }

    if (event.key === "Enter") {
      event.preventDefault();
      evaluateListeningAnswer();
    }
  }

  function revealCurrentAnswer() {
    clearFeedbackTimeout();
    const current = stateRef.current;
    const item = getCurrentItem(current);
    if (!item) {
      return;
    }

    if (current.mode === "listening") {
      const expectedWords = getListeningAnswerWords(item.answer);
      const nextState = {
        ...current,
        listeningTypedWords: expectedWords,
        listeningResults: expectedWords.map(() => true),
        listeningChecked: true,
        hintUsed: true,
        awaitingManualAdvance: true,
        statusMessage: "答案已显示，点击下一题继续。",
        statusTone: "success",
      };
      applyState(nextState);
      focusInput(nextState);
      return;
    }

    const nextState = {
      ...current,
      typed: normalizeAnswerLetters(item.answer),
      hintUsed: true,
      awaitingManualAdvance: true,
      resultState: "correct",
      statusMessage: "Answer revealed. Click next to continue.",
      statusTone: "success",
    };
    applyState(nextState);
    focusInput(nextState);
  }

  function moveToNextAfterHint() {
    const current = stateRef.current;
    if (!current.awaitingManualAdvance) {
      return;
    }

    if (current.mode === "review" && current.index >= current.reviewQueue.length - 1) {
      finishWordbookReview("单词本复习已完成。");
      return;
    }

    advanceToNext();
  }

  function startTimer() {
    clearTimerResumeTimeout();
    const current = stateRef.current;
    if (current.timerRunning) {
      return;
    }

    const nextState = {
      ...current,
      timerRunning: true,
      timerStartedAt: Date.now() - current.timerElapsedMs,
    };

    applyState(nextState);
    stopTimerTicker();
    timerIntervalRef.current = window.setInterval(() => {
      const snapshot = stateRef.current;
      if (!snapshot.timerRunning) {
        return;
      }

      applyState({
        ...snapshot,
        timerElapsedMs: Date.now() - snapshot.timerStartedAt,
      });
    }, 250);
  }

  function stopTimer() {
    clearTimerResumeTimeout();
    const current = stateRef.current;
    if (!current.timerRunning) {
      return;
    }

    stopTimerTicker();
    applyState({
      ...current,
      timerElapsedMs: Date.now() - current.timerStartedAt,
      timerRunning: false,
    });
  }

  function resetTimer() {
    clearTimerResumeTimeout();
    stopTimerTicker();
    const current = stateRef.current;
    applyState({
      ...current,
      timerRunning: false,
      timerElapsedMs: 0,
      timerStartedAt: 0,
    });
  }

  function handleTimerToggleClick() {
    if (stateRef.current.timerRunning) {
      stopTimer();
      return;
    }

    clearTimerResumeTimeout();
    timerResumeTimeoutRef.current = window.setTimeout(() => {
      timerResumeTimeoutRef.current = null;
      startTimer();
    }, 240);
  }

  function handleTimerToggleDoubleClick(event) {
    event.preventDefault();
    if (stateRef.current.timerRunning) {
      return;
    }

    clearTimerResumeTimeout();
    resetTimer();
  }

  function handleLogout() {
    clearAutoSpeakTimeout();
    clearFeedbackTimeout();
    stopTimerTicker();
    clearLocalAuth();
    syncState(createInitialState(collections));
  }

  function registerListeningInput(index, node) {
    listeningInputRefs.current[index] = node;
  }

  function formatShortcutLabel(code) {
    if (!code) {
      return "未设置";
    }

    if (SHORTCUT_LABEL_MAP[code]) {
      return SHORTCUT_LABEL_MAP[code];
    }

    if (/^Key[A-Z]$/.test(code)) {
      return code.slice(3);
    }

    if (/^Digit[0-9]$/.test(code)) {
      return code.slice(5);
    }

    return code;
  }

  useEffect(() => {
    const authUser = getLocalAuth();
    const practiceState = getPracticeState(authUser?.email || "");
    const progress = clampProgress(practiceState?.progress || buildDefaultProgress(collections), collections);
    const mode = progress.lastMode === "listening" ? "listening" : "word";
    const index = mode === "listening"
      ? progress.listeningIndex
      : (progress.wordLibraryProgress[progress.wordLibraryId] || 0);

    syncState({
      ...createInitialState(collections),
      currentUser: authUser ? { email: authUser.email, displayName: authUser.displayName } : null,
      mode,
      index,
      progress,
      wordbook: normalizeWordbook(practiceState?.wordbook || []),
      shortcutSettings: normalizeShortcutSettings(
        practiceState?.shortcutSettings || DEFAULT_SHORTCUT_SETTINGS
      ),
      statusMessage: getDefaultStatusMessage(mode),
    });
  }, [collections]);

  const keyboardActionsRef = useRef(null);

  keyboardActionsRef.current = {
    applyReviewDecision,
    applyShortcutSetting,
    applyState,
    cancelShortcutCapture,
    handleSaveCurrentWord,
    revealCurrentAnswer,
    setShortcutPanelOpen,
    setWordbookOpen,
    speakCurrentPrompt,
  };

  useEffect(() => {
    function handleKeyDown(event) {
      const actions = keyboardActionsRef.current;
      const snapshot = stateRef.current;

      if (snapshot.shortcutCaptureAction) {
        if (event.key === "Escape") {
          event.preventDefault();
          actions.cancelShortcutCapture();
          actions.applyState({
            ...stateRef.current,
            shortcutFeedback: "已取消快捷键设置。",
            shortcutFeedbackTone: "",
          });
          return;
        }

        if (event.code) {
          event.preventDefault();
          actions.applyShortcutSetting(snapshot.shortcutCaptureAction, event.code);
        }
        return;
      }

      if (snapshot.reviewDecisionOpen) {
        if (event.key === "Escape") {
          actions.applyReviewDecision(true);
        }
        return;
      }

      if (event.key === "Escape" && snapshot.shortcutPanelOpen) {
        actions.setShortcutPanelOpen(false);
        return;
      }

      if (event.key === "Escape" && snapshot.wordbookOpen) {
        actions.setWordbookOpen(false);
        return;
      }

      if (snapshot.wordbookOpen || snapshot.shortcutPanelOpen) {
        return;
      }

      const shortcutAction = getShortcutActionForEvent(event, snapshot.shortcutSettings);
      if (!shortcutAction) {
        return;
      }

      event.preventDefault();
      if (shortcutAction === "reveal") {
        actions.revealCurrentAnswer();
      } else if (shortcutAction === "speak") {
        actions.speakCurrentPrompt();
      } else if (shortcutAction === "saveWord") {
        actions.handleSaveCurrentWord();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      clearAutoSpeakTimeout();
      clearFeedbackTimeout();
      clearTimerResumeTimeout();
      stopTimerTicker();
    };
  }, []);

  const currentItem = getCurrentItem(state);
  const currentExercises = getCurrentExercises(state);
  const progressText = state.mode === "word"
    ? `单词 ${state.index + 1} / ${currentExercises.length || 0}`
    : state.mode === "review"
      ? `复习 ${state.index + 1} / ${currentExercises.length || 0}`
      : `听力 ${state.index + 1} / ${currentExercises.length || 0}`;

  return {
    canOpenLibrary: state.mode === "word",
    canSaveCurrentWord: state.mode === "word"
      || (state.mode === "listening" && Number.isInteger(state.selectedListeningWordIndex)),
    currentItem,
    currentUser: state.currentUser,
    currentWordbookEntry: getCurrentWordbookEntry(state),
    expectedAnswer: currentItem ? normalizeAnswerLetters(currentItem.answer) : "",
    formatShortcutLabel,
    handleListeningWordChange,
    handleListeningWordKeyDown,
    handleLogout,
    handleSaveCurrentWord,
    handleTimerToggleClick,
    handleTimerToggleDoubleClick,
    handleWordInputChange,
    hintText: getDefaultStatusMessage(state.mode),
    listeningExpectedWords: getListeningAnswerWords(currentItem?.answer || ""),
    moveToNextAfterHint,
    openShortcutPanel: () => setShortcutPanelOpen(true),
    openWordbook: () => setWordbookOpen(true),
    prefillCurrentWord,
    progressText,
    registerListeningInput,
    removeWordbookEntry,
    resetCurrentLibraryProgress,
    resetShortcutSettings,
    revealCurrentAnswer,
    saveWordbookEntry,
    selectedListeningWordIndex: state.selectedListeningWordIndex,
    setMode,
    setSelectedListeningWordIndex: (index) => applyState({
      ...stateRef.current,
      selectedListeningWordIndex: index,
    }),
    setShortcutPanelOpen,
    setWordbookDraftMeaning: (value) => applyState({
      ...stateRef.current,
      wordbookDraftMeaning: value,
    }),
    setWordbookDraftWord: (value) => applyState({
      ...stateRef.current,
      wordbookDraftWord: value,
    }),
    setWordbookOpen,
    shortcutCaptureAction: state.shortcutCaptureAction,
    shortcutFeedback: state.shortcutFeedback,
    shortcutFeedbackTone: state.shortcutFeedbackTone,
    shortcutPanelOpen: state.shortcutPanelOpen,
    shortcutSettings: state.shortcutSettings,
    speakCurrentPrompt,
    startShortcutCapture,
    startWordbookReview,
    state,
    statusMessage: state.statusMessage,
    statusTone: state.statusTone,
    switchWordLibrary,
    timerDisplay: formatTimerDisplay(state.timerElapsedMs),
    timerRunning: state.timerRunning,
    typed: state.typed,
    updateReviewDecision: applyReviewDecision,
    wordInputNextRef: nextActionRef,
    wordInputRef,
    wordLibraries: collections,
    wordbook: state.wordbook,
    wordbookCount: state.wordbook.length,
    wordbookDraftMeaning: state.wordbookDraftMeaning,
    wordbookDraftWord: state.wordbookDraftWord,
    wordbookFeedback: state.wordbookFeedback,
    wordbookFeedbackTone: state.wordbookFeedbackTone,
    wordbookOpen: state.wordbookOpen,
  };
}
