import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server renders the production RF workbench", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<html[^>]*lang="zh-CN"/i);
  assert.match(html, /RF MATCHING MASTER/);
  assert.match(html, /50 Ω 射频阻抗匹配工作台/);
  assert.match(html, /动态器件链/);
  assert.match(html, /智能生成两级匹配方案/);
  assert.match(html, /<canvas/i);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});

test("renders local data and accessibility affordances", async () => {
  const response = await render();
  const html = await response.text();
  assert.match(html, /数据仅保存在本机/);
  assert.match(html, /aria-label="交互式 50 欧姆史密斯圆图"/);
  assert.match(html, /导出设计/);
  assert.match(html, /工程提示不能替代 VNA 实测/);
});
