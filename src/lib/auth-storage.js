import { DEFAULT_SHORTCUT_SETTINGS } from "@/lib/practice-data";

const STORE_KEY = "english-daily-store";
const AUTH_KEY = "english-daily-auth";
const SESSION_KEY = "english-daily-session";
const ACCOUNTS_KEY = "english-daily-accounts";
const PROGRESS_KEY = "english-daily-next-progress";

function isBrowser() {
  return typeof window !== "undefined";
}

function getDefaultPracticeState() {
  return {
    progress: getDefaultProgress(),
    wordbook: [],
    shortcutSettings: { ...DEFAULT_SHORTCUT_SETTINGS },
    updatedAt: "",
  };
}

function getEmptyStore() {
  return {
    version: 2,
    rememberedUserEmail: "",
    sessionUserEmail: "",
    accounts: {},
    guestPractice: getDefaultPracticeState(),
  };
}

function readJson(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizeString(value) {
  return typeof value === "string" ? value : "";
}

function normalizeWordbook(wordbook) {
  if (!Array.isArray(wordbook)) {
    return [];
  }

  return wordbook
    .filter((entry) => entry && typeof entry.word === "string" && typeof entry.meaning === "string")
    .map((entry) => ({
      word: entry.word,
      meaning: entry.meaning,
      source: entry.source === "current" ? "current" : "manual",
      createdAt: normalizeString(entry.createdAt),
    }));
}

function normalizeShortcutSettings(settings) {
  if (!settings || typeof settings !== "object") {
    return { ...DEFAULT_SHORTCUT_SETTINGS };
  }

  return {
    ...DEFAULT_SHORTCUT_SETTINGS,
    ...settings,
  };
}

export function getDefaultProgress() {
  return {
    wordIndex: 0,
    wordLibraryId: "",
    wordLibraryProgress: {},
    listeningIndex: 0,
    lastMode: "word",
    updatedAt: "",
  };
}

function normalizeProgress(progress) {
  const source = progress && typeof progress === "object" ? progress : {};
  const progressMap =
    source.wordLibraryProgress && typeof source.wordLibraryProgress === "object"
      ? source.wordLibraryProgress
      : {};
  const normalizedMap = {};

  for (const [libraryId, index] of Object.entries(progressMap)) {
    normalizedMap[libraryId] = Number.isInteger(index) && index >= 0 ? index : 0;
  }

  return {
    wordIndex: Number.isInteger(source.wordIndex) && source.wordIndex >= 0 ? source.wordIndex : 0,
    wordLibraryId:
      typeof source.wordLibraryId === "string"
        ? source.wordLibraryId
        : typeof source.activeLibraryId === "string"
          ? source.activeLibraryId
          : "",
    wordLibraryProgress: normalizedMap,
    listeningIndex:
      Number.isInteger(source.listeningIndex) && source.listeningIndex >= 0 ? source.listeningIndex : 0,
    lastMode: source.lastMode === "listening" ? "listening" : "word",
    updatedAt: normalizeString(source.updatedAt),
  };
}

function normalizePracticeState(practice) {
  const source = practice && typeof practice === "object" ? practice : {};
  const fallbackProgress =
    source.progress && typeof source.progress === "object"
      ? source.progress
      : source;

  return {
    progress: normalizeProgress(fallbackProgress),
    wordbook: normalizeWordbook(source.wordbook),
    shortcutSettings: normalizeShortcutSettings(source.shortcutSettings),
    updatedAt: normalizeString(source.updatedAt),
  };
}

function normalizeAccount(account, fallbackEmail = "") {
  const source = account && typeof account === "object" ? account : {};
  const email = normalizeString(source.email || fallbackEmail).toLowerCase();
  const displayName = normalizeString(source.displayName) || (email ? email.split("@")[0] : "学习者");
  const practiceSource =
    source.practice && typeof source.practice === "object"
      ? source.practice
      : {
          progress: source.progress,
          wordbook: source.wordbook,
          shortcutSettings: source.shortcutSettings,
          updatedAt: source.updatedAt,
        };
  const practice = normalizePracticeState(practiceSource);

  return {
    email,
    displayName,
    password: normalizeString(source.password),
    practice,
    createdAt: normalizeString(source.createdAt),
    updatedAt: normalizeString(source.updatedAt || practice.updatedAt),
  };
}

function normalizeStore(store) {
  const source = store && typeof store === "object" ? store : {};
  const accountsSource = source.accounts && typeof source.accounts === "object" ? source.accounts : {};
  const accounts = {};

  for (const [key, value] of Object.entries(accountsSource)) {
    const normalized = normalizeAccount(value, key);
    if (normalized.email) {
      accounts[normalized.email] = normalized;
    }
  }

  return {
    version: 2,
    rememberedUserEmail: normalizeString(source.rememberedUserEmail).toLowerCase(),
    sessionUserEmail: normalizeString(source.sessionUserEmail).toLowerCase(),
    accounts,
    guestPractice: normalizePracticeState(source.guestPractice),
  };
}

function removeLegacyKeys() {
  try {
    window.localStorage.removeItem(AUTH_KEY);
    window.localStorage.removeItem(ACCOUNTS_KEY);
    window.localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }

  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }
}

function writeStore(store) {
  if (!isBrowser()) {
    return false;
  }

  return writeJson(window.localStorage, STORE_KEY, normalizeStore(store));
}

function migrateLegacyStore() {
  const nextStore = getEmptyStore();
  const legacyAccounts = readJson(window.localStorage, ACCOUNTS_KEY) || {};

  for (const [email, account] of Object.entries(legacyAccounts)) {
    const normalized = normalizeAccount(account, email);
    if (normalized.email) {
      nextStore.accounts[normalized.email] = normalized;
    }
  }

  const rememberedUser = readJson(window.localStorage, AUTH_KEY);
  const sessionUser = readJson(window.sessionStorage, SESSION_KEY);
  const guestProgress = readJson(window.localStorage, PROGRESS_KEY);

  nextStore.rememberedUserEmail = normalizeString(rememberedUser?.email).toLowerCase();
  nextStore.sessionUserEmail = normalizeString(sessionUser?.email).toLowerCase();

  if (guestProgress) {
    nextStore.guestPractice = normalizePracticeState({ progress: guestProgress });
  }

  const activeUsers = [rememberedUser, sessionUser];
  for (const activeUser of activeUsers) {
    const email = normalizeString(activeUser?.email).toLowerCase();
    if (!email || nextStore.accounts[email]) {
      continue;
    }

    nextStore.accounts[email] = normalizeAccount({
      email,
      displayName: activeUser.displayName,
      password: "",
    });
  }

  writeStore(nextStore);
  removeLegacyKeys();
  return nextStore;
}

function readStore() {
  if (!isBrowser()) {
    return getEmptyStore();
  }

  const rawStore = readJson(window.localStorage, STORE_KEY);
  if (!rawStore) {
    return migrateLegacyStore();
  }

  const normalized = normalizeStore(rawStore);
  writeStore(normalized);
  return normalized;
}

function updateStore(updater) {
  const currentStore = readStore();
  const nextStore = normalizeStore(
    typeof updater === "function" ? updater(currentStore) : updater
  );

  writeStore(nextStore);
  return nextStore;
}

function getCurrentUserEmail(store) {
  return store.rememberedUserEmail || store.sessionUserEmail || "";
}

function getUserView(account, fallbackEmail = "") {
  if (!account && !fallbackEmail) {
    return null;
  }

  const email = account?.email || fallbackEmail;
  return {
    email,
    displayName: account?.displayName || email.split("@")[0] || "学习者",
  };
}

function mergePracticeState(previousPractice, nextPractice) {
  const previous = normalizePracticeState(previousPractice);
  const incoming = nextPractice && typeof nextPractice === "object" ? nextPractice : {};

  return normalizePracticeState({
    progress: incoming.progress ?? previous.progress,
    wordbook: incoming.wordbook ?? previous.wordbook,
    shortcutSettings: incoming.shortcutSettings ?? previous.shortcutSettings,
    updatedAt: incoming.updatedAt ?? previous.updatedAt ?? new Date().toISOString(),
  });
}

export function saveLocalAuth(user, remember) {
  if (!isBrowser() || !user?.email) {
    return;
  }

  const email = user.email.toLowerCase();

  updateStore((store) => ({
    ...store,
    rememberedUserEmail: remember ? email : "",
    sessionUserEmail: email,
  }));
}

export function getAccounts() {
  return readStore().accounts;
}

export function saveAccounts(accounts) {
  updateStore((store) => ({
    ...store,
    accounts,
  }));
}

export function getAccount(email) {
  if (!email) {
    return null;
  }

  return readStore().accounts[email.toLowerCase()] || null;
}

export function saveAccount(user, password, updates = {}) {
  if (!user?.email) {
    return null;
  }

  const email = user.email.toLowerCase();
  const nextStore = updateStore((store) => {
    const previous = store.accounts[email] || normalizeAccount({ email, displayName: user.displayName });
    const practice = mergePracticeState(previous.practice, updates.practice);
    const timestamp = new Date().toISOString();

    return {
      ...store,
      accounts: {
        ...store.accounts,
        [email]: normalizeAccount({
          ...previous,
          email,
          displayName: user.displayName || previous.displayName,
          password: password || previous.password || "",
          practice,
          createdAt: previous.createdAt || timestamp,
          updatedAt: timestamp,
        }),
      },
    };
  });

  return nextStore.accounts[email] || null;
}

export function getPracticeState(email = "") {
  const store = readStore();
  const normalizedEmail = normalizeString(email).toLowerCase();

  if (!normalizedEmail) {
    return normalizePracticeState(store.guestPractice);
  }

  return normalizePracticeState(store.accounts[normalizedEmail]?.practice);
}

export function savePracticeState(email, practiceState) {
  const timestamp = new Date().toISOString();
  const normalizedEmail = normalizeString(email).toLowerCase();

  if (!normalizedEmail) {
    updateStore((store) => ({
      ...store,
      guestPractice: mergePracticeState(store.guestPractice, {
        ...practiceState,
        updatedAt: timestamp,
      }),
    }));
    return;
  }

  updateStore((store) => {
    const previous = store.accounts[normalizedEmail] || normalizeAccount({ email: normalizedEmail });
    const practice = mergePracticeState(previous.practice, {
      ...practiceState,
      updatedAt: timestamp,
    });

    return {
      ...store,
      accounts: {
        ...store.accounts,
        [normalizedEmail]: normalizeAccount({
          ...previous,
          email: normalizedEmail,
          practice,
          createdAt: previous.createdAt || timestamp,
          updatedAt: timestamp,
        }),
      },
    };
  });
}

export function authenticateLocal(email, password) {
  if (!email || !password) {
    return { ok: false, message: "请输入邮箱和密码。" };
  }

  if (!email.includes("@")) {
    return { ok: false, message: "请输入有效的邮箱地址。" };
  }

  if (password.length < 4) {
    return { ok: false, message: "密码至少需要 4 个字符。" };
  }

  const normalizedEmail = email.toLowerCase();
  const existingAccount = getAccount(normalizedEmail);

  if (existingAccount && existingAccount.password !== password) {
    return {
      ok: false,
      message: "这个本地账号的密码不正确。",
    };
  }

  return {
    ok: true,
    user: {
      email: normalizedEmail,
      displayName: existingAccount?.displayName || normalizedEmail.split("@")[0].trim() || "学习者",
    },
  };
}

export function continueLocalLogin(user, password, remember) {
  saveAccount(user, password);
  saveLocalAuth(user, remember);
}

export function getLocalAuth() {
  if (!isBrowser()) {
    return null;
  }

  const store = readStore();
  const email = getCurrentUserEmail(store);
  if (!email) {
    return null;
  }

  return getUserView(store.accounts[email], email);
}

export function clearLocalAuth() {
  if (!isBrowser()) {
    return;
  }

  updateStore((store) => ({
    ...store,
    rememberedUserEmail: "",
    sessionUserEmail: "",
  }));
}
