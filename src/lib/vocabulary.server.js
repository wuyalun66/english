import fs from "node:fs";
import path from "node:path";

const vocabularyFiles = [
  {
    id: "basic",
    label: "基础词库",
    description: "适合日常积累的核心英语词汇。",
    filename: "basic.json",
  },
  {
    id: "cet4",
    label: "CET4 词库",
    description: "大学英语四级词汇练习。",
    filename: "cet4.json",
  },
  {
    id: "cet6",
    label: "CET6 词库",
    description: "大学英语六级词汇练习。",
    filename: "cet6.json",
  },
];

let cachedCollections = null;

function loadVocabularyItems(filePath) {
  const source = fs.readFileSync(filePath, "utf8");
  const items = JSON.parse(source);

  return items.map((item, index) => ({
    id: typeof item.id === "string" ? item.id : `${path.parse(filePath).name}-${index + 1}`,
    prompt: String(item.prompt || ""),
    answer: String(item.answer || ""),
  }));
}

export function getVocabularyCollections() {
  if (cachedCollections) {
    return cachedCollections;
  }

  const baseDir = path.join(process.cwd(), "data", "vocabulary", "collections");

  cachedCollections = vocabularyFiles.map((entry) => {
    const items = loadVocabularyItems(path.join(baseDir, entry.filename));

    return {
      id: entry.id,
      label: entry.label,
      description: entry.description,
      count: items.length,
      items,
    };
  });

  return cachedCollections;
}
