import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataFile = join(dirname(fileURLToPath(import.meta.url)), "..", "notices.json");
const categories = new Set(["academic", "administrative", "events", "urgent"]);
const usage = [
  "Usage:",
  '  npm start -- add "Notice title" "Notice message" [category] [author]',
  "  npm start -- list",
].join("\n");

async function readNotices() {
  try {
    const contents = await readFile(dataFile, "utf8");
    const notices = JSON.parse(contents);
    if (!Array.isArray(notices)) {
      throw new TypeError("The notices data file must contain a JSON array.");
    }
    return notices;
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function addNotice(title, message, category = "academic", author = "Campus Notice") {
  if (!title || !message) {
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  const normalizedCategory = categories.has(category?.toLowerCase())
    ? category.toLowerCase()
    : "academic";

  const notices = await readNotices();
  const numericIds = notices.map((item) => Number(item.id)).filter(Number.isFinite);
  const notice = {
    id: numericIds.length ? Math.max(...numericIds) + 1 : 1,
    category: normalizedCategory,
    title,
    message,
    author: author || "Campus Notice",
    createdAt: new Date().toISOString(),
  };
  notices.push(notice);
  await writeFile(dataFile, `${JSON.stringify(notices, null, 2)}\n`, "utf8");
  console.log(`Added notice ${notice.id} [${notice.category}]: ${notice.title}`);
}

async function listNotices() {
  const notices = await readNotices();
  if (notices.length === 0) {
    console.log("No notices yet.");
    return;
  }

  for (const notice of notices) {
    const body =
      notice.message ??
      (Array.isArray(notice.paragraphs) ? notice.paragraphs.join(" ") : "");
    const tag = notice.category ? ` [${notice.category}]` : "";
    console.log(`${notice.id}.${tag} ${notice.title}\n   ${body}`);
  }
}

const [command, ...args] = process.argv.slice(2);

if (command === "add") {
  const [title, message, category, ...authorParts] = args;
  await addNotice(
    title?.trim(),
    message?.trim(),
    category?.trim(),
    authorParts.join(" ").trim() || undefined
  );
} else if (command === "list") {
  await listNotices();
} else if (command === "--help" || command === "help") {
  console.log(usage);
} else {
  console.error(usage);
  process.exitCode = 1;
}
