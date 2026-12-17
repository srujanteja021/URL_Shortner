const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const Url = require("../models/url");
const { app } = require("../index");

const records = [];
let server;
let baseUrl;
const originalCreate = Url.create;
const originalFind = Url.find;
const originalFindOneAndUpdate = Url.findOneAndUpdate;

before(async () => {
  Url.create = async ({ shortId, redirectURL }) => {
    const record = { shortId, redirectURL, createdAt: new Date(), visitHistory: [] };
    records.unshift(record);
    return record;
  };
  Url.find = () => ({
    sort() { return this; },
    limit() { return this; },
    select() { return this; },
    lean: async () => records.slice(0, 100),
  });
  Url.findOneAndUpdate = (filter, update) => ({
    lean: async () => {
      const record = records.find((item) => item.shortId === filter.shortId);
      if (!record) return null;
      record.visitHistory.push(update.$push.visitHistory);
      return { redirectURL: record.redirectURL };
    },
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Url.create = originalCreate;
  Url.find = originalFind;
  Url.findOneAndUpdate = originalFindOneAndUpdate;
  await new Promise((resolve) => server.close(resolve));
});

test("serves the dashboard and validates, creates, lists, and redirects short links", async () => {
  const homepage = await fetch(`${baseUrl}/`);
  assert.equal(homepage.status, 200);
  assert.match(await homepage.text(), /Small links/);

  const invalid = await fetch(`${baseUrl}/api/urls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "javascript:alert(1)" }),
  });
  assert.equal(invalid.status, 400);

  const createdResponse = await fetch(`${baseUrl}/api/urls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://example.com/a-long-path" }),
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.match(created.shortId, /^[a-f0-9]{12}$/);
  assert.equal(created.shortPath, `/${created.shortId}`);

  const renderedHomepage = await (await fetch(`${baseUrl}/`)).text();
  assert.match(renderedHomepage, new RegExp(`href="/${created.shortId}"`));
  assert.match(renderedHomepage, /id="total-links">1</);

  const list = await (await fetch(`${baseUrl}/api/urls`)).json();
  assert.equal(list.urls.length, 1);
  assert.equal(list.urls[0].clicks, 0);

  const redirect = await fetch(`${baseUrl}${created.shortPath}`, { redirect: "manual" });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get("location"), "https://example.com/a-long-path");

  const updatedList = await (await fetch(`${baseUrl}/api/urls`)).json();
  assert.equal(updatedList.urls[0].clicks, 1);
});
