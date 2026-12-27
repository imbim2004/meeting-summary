// Проверяет сервер целиком: вместо Claude поднимается локальная заглушка,
// а приложение обращается к ней через ANTHROPIC_BASE_URL. Ключ не нужен.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { after, before, test } from "node:test";

const PORT = 4311;
let reply, requests, claude, app;

const message = (value, stop_reason = "end_turn") => ({
  status: 200,
  body: {
    id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-6",
    content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }],
    stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
  },
});
const apiError = (status, type) => ({ status, body: { type: "error", error: { type, message: "secret detail" } } });
const send = (body) =>
  fetch(`http://localhost:${PORT}/api/summary`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

before(async () => {
  claude = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk)).on("end", () => {
      requests.push(JSON.parse(raw));
      res.writeHead(reply.status, { "Content-Type": "application/json", "retry-after-ms": "1" });
      res.end(JSON.stringify(reply.body));
    });
  });
  await new Promise((done) => claude.listen(0, done));
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", PORT], {
    env: { ...process.env, ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://localhost:${claude.address().port}` },
  });
  await new Promise((done, fail) => {
    app.stdout.on("data", (line) => String(line).includes("Ready") && done());
    app.on("exit", () => fail(new Error("next start не поднялся, сначала npm run build")));
  });
});
after(() => { app.kill(); claude.close(); });

test("возвращает резюме и задачи, передаёт модели текст и схему", async () => {
  requests = [];
  const expected = { summary: "Выпуск в пятницу.", tasks: [{ title: "Подготовить макет", assignee: "Аня", due: null }] };
  reply = message(expected);
  const response = await send({ text: "  Аня подготовит макет  " });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), expected);
  assert.match(requests[0].messages[0].content, /Аня подготовит макет/);
  assert.equal(requests[0].output_config.format.type, "json_schema");
});

test("пустой и испорченный запрос не доходит до модели", async () => {
  requests = [];
  for (const body of [{ text: "  \n " }, {}, { text: 5 }, "не json"]) assert.equal((await send(body)).status, 400);
  assert.equal((await send({ text: "а".repeat(200_001) })).status, 413);
  assert.equal(requests.length, 0);
});

test("ошибки модели превращаются в понятный ответ без подробностей", async () => {
  requests = [];
  const cases = [
    [apiError(429, "rate_limit_error"), 429],
    [apiError(401, "authentication_error"), 502],
    [apiError(529, "overloaded_error"), 502],
    [message('{"summary":"обор', "max_tokens"), 502],
    [message({ summary: "нет", tasks: [] }, "refusal"), 502],
  ];
  for (const [answer, status] of cases) {
    reply = answer;
    const response = await send({ text: "встреча" });
    const { error } = await response.json();
    assert.equal(response.status, status);
    assert.match(error, /овторите/);
    assert.doesNotMatch(error, /secret/);
  }
});
