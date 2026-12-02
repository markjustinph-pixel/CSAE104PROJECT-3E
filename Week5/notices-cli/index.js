import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataFile = join(dirname(fileURLToPath(import.meta.url)), "notices.json");
const usage = [
  "Usage:",
  '  npm start -- add "Notice title" "Notice message"',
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

async function addNotice(title, message) {
  if (!title || !message) {
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  const notices = await readNotices();
  const notice = {
    id: notices.length ? Math.max(...notices.map((item) => item.id)) + 1 : 1,
    title,
    message,
    createdAt: new Date().toISOString(),
  };
  notices.push(notice);
  await writeFile(dataFile, `${JSON.stringify(notices, null, 2)}\n`, "utf8");
  console.log(`Added notice ${notice.id}: ${notice.title}`);
}

async function listNotices() {
  const notices = await readNotices();
  if (notices.length === 0) {
    console.log("No notices yet.");
    return;
  }

  for (const notice of notices) {
    console.log(`${notice.id}. ${notice.title}\n   ${notice.message}`);
  }
}

const [command, ...args] = process.argv.slice(2);

if (command === "add") {
  const [title, ...messageParts] = args;
  await addNotice(title?.trim(), messageParts.join(" ").trim());
} else if (command === "list") {
  await listNotices();
} else if (command === "--help" || command === "help") {
  console.log(usage);
} else {
  console.error(usage);
  process.exitCode = 1;
}
