import path from "node:path";
import { spawn } from "node:child_process";

const port = Number(process.env.SMOKE_PORT || 3200);
const host = "127.0.0.1";
const baseUrl = `http://${host}:${port}`;
const nextCli = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, timeoutMs = 30000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.status >= 200) {
        return;
      }
    } catch {
      // Keep waiting until the server is ready.
    }

    await delay(500);
  }

  throw new Error(`等待服务启动超时：${url}`);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function fetchText(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();
  return { response, text };
}

async function run() {
  const server = spawn(
    process.execPath,
    [nextCli, "start", "-p", String(port), "-H", host],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  let stdout = "";
  let stderr = "";

  server.stdout.on("data", (chunk) => {
    stdout += chunk.toString();
  });

  server.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  try {
    await waitForServer(`${baseUrl}/login`);

    const rootResult = await fetchText(`${baseUrl}/`, { redirect: "manual" });
    assert(
      rootResult.response.status === 307 || rootResult.response.status === 308,
      `根路由应跳转到 /login，实际状态码为 ${rootResult.response.status}。`
    );
    assert(
      rootResult.response.headers.get("location") === "/login",
      `根路由跳转目标应为 /login，实际为 ${rootResult.response.headers.get("location")}。`
    );

    const loginResult = await fetchText(`${baseUrl}/login`);
    assert(loginResult.response.status === 200, `/login 应返回 200，实际为 ${loginResult.response.status}。`);
    assert(loginResult.text.includes("登录你的学习空间"), "/login 页面缺少中文登录文案。");

    const practiceResult = await fetchText(`${baseUrl}/practice`);
    assert(practiceResult.response.status === 200, `/practice 应返回 200，实际为 ${practiceResult.response.status}。`);
    assert(practiceResult.text.includes("单词本"), "/practice 页面缺少单词本文案。");
    assert(practiceResult.text.includes("切换词库"), "/practice 页面缺少词库切换文案。");

    console.log("[smoke] 路由与核心页面检查通过。");
  } finally {
    server.kill("SIGTERM");
    await delay(500);
    if (!server.killed) {
      server.kill("SIGKILL");
    }
  }

  if (stderr.trim()) {
    console.log("[smoke] Server stderr:");
    console.log(stderr.trim());
  }

  if (stdout.trim()) {
    console.log("[smoke] Server stdout:");
    console.log(stdout.trim());
  }
}

run().catch((error) => {
  console.error(`\n[smoke] ${error.message}`);
  process.exit(1);
});
