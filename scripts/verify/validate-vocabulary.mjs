import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const collectionsDir = path.join(projectRoot, "data", "vocabulary", "collections");
const schemaPath = path.join(projectRoot, "data", "vocabulary", "schema.json");

function fail(message) {
  console.error(`\n[validate:data] ${message}`);
  process.exit(1);
}

function assert(condition, message) {
  if (!condition) {
    fail(message);
  }
}

function validateCollectionItem(item, fileName, index, requiredKeys) {
  assert(item && typeof item === "object" && !Array.isArray(item), `${fileName} 第 ${index + 1} 项必须是对象。`);

  const keys = Object.keys(item).sort();
  const extraKeys = keys.filter((key) => !requiredKeys.has(key));
  assert(extraKeys.length === 0, `${fileName} 第 ${index + 1} 项包含未定义字段：${extraKeys.join(", ")}。`);

  for (const key of requiredKeys) {
    assert(typeof item[key] === "string", `${fileName} 第 ${index + 1} 项的 ${key} 必须是字符串。`);
    assert(item[key].trim().length > 0, `${fileName} 第 ${index + 1} 项的 ${key} 不能为空。`);
  }
}

function validateCollection(filePath, schema) {
  const fileName = path.basename(filePath);
  const content = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const requiredKeys = new Set(schema.items.required);

  assert(Array.isArray(content), `${fileName} 必须是数组。`);
  assert(content.length >= (schema.minItems || 1), `${fileName} 不能为空。`);

  const seenIds = new Set();
  content.forEach((item, index) => {
    validateCollectionItem(item, fileName, index, requiredKeys);

    const id = item.id.trim();
    assert(!seenIds.has(id), `${fileName} 中存在重复 id：${id}。`);
    seenIds.add(id);
  });

  console.log(`[validate:data] ${fileName} 校验通过，共 ${content.length} 条。`);
}

const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
const files = fs.readdirSync(collectionsDir).filter((fileName) => fileName.endsWith(".json"));

assert(files.length > 0, "data/vocabulary/collections 下没有可校验的 JSON 词库。");

for (const fileName of files) {
  validateCollection(path.join(collectionsDir, fileName), schema);
}

console.log("\n[validate:data] 所有词库文件校验完成。");
