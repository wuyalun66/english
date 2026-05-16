import listeningExercises from "@data/practice/listening-exercises.json";

export const LISTENING_EXERCISES = listeningExercises;

export const DEFAULT_SHORTCUT_SETTINGS = {
  reveal: "Tab",
  speak: "Space",
  saveWord: "Enter",
};

export const SHORTCUT_LABEL_MAP = {
  Tab: "Tab",
  Space: "Space",
  Enter: "Enter",
  Escape: "Esc",
  Backspace: "Backspace",
  Delete: "Delete",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};

export const BLOCKED_SHORTCUT_CODES = new Set([
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
  "CapsLock",
]);
