import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import jwt from "jsonwebtoken";
import sharp from "sharp";
import { Buffer } from "node:buffer";
import { starterRecipes } from "../data/starterRecipes.js";
import { app } from "../app.js";
import prisma from "../lib/prismaClient.js";

test("Two accounts can manage only their own recipes", async function (t) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const email = randomUUID() + "@example.com";
  const other = randomUUID() + "@example.com";
  const password = randomUUID();
  const user = { email, password, name: "Maya" };
  const recipe = {
    name: "Lentil soup",
    category: "Lunch",
    preparationTime: 35,
    ingredients: ["Lentils", "Stock"],
    instructions: ["Simmer", "Blend"],
  };

  t.after(async function () {
    server.close();
    await prisma.user.deleteMany({ where: { email: { in: [email, other] } } });
    await prisma.$disconnect();
  });

  async function call(method, path, status, token, body) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(base + path, {
      method,
      headers,
      body: JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, status, method + " " + path);
    assert.doesNotMatch(JSON.stringify(result), /"password(Hash)?":/i);
    if (status >= 400) assert.ok(result.error);
    return result.data;
  }

  for (const [body, expected] of [
    ["{", 400],
    [JSON.stringify({ name: "a".repeat(102401) }), 413],
  ]) {
    const response = await fetch(base + "/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    assert.equal(response.status, expected);
    assert.deepEqual(Object.keys(await response.json()), ["error"]);
  }
  await call("POST", "/auth/register", 400, null, {
    ...user,
    password: "short",
  });
  await call("POST", "/auth/register", 400, null, {
    ...user,
    password: "a".repeat(73),
  });
  await call("POST", "/auth/register", 201, null, user);
  await call("POST", "/auth/register", 409, null, {
    ...user,
    email: email.toUpperCase(),
  });
  await call("POST", "/auth/login", 401, null, { email, password: "invalid" });
  const a = await call("POST", "/auth/login", 200, null, { email, password });
  const b = await call("POST", "/auth/register", 201, null, {
    ...user,
    email: other,
  });
  await call("GET", "/recipes", 401);
  await call("GET", "/recipes", 401, a.token + "invalid");
  const expired = jwt.sign({ sub: a.account.id }, process.env.JWT_SECRET, {
    expiresIn: -1,
  });
  await call("GET", "/recipes", 401, expired);
  await call("POST", "/recipes", 401, expired, recipe);
  const starters = await call("GET", "/recipes", 200, a.token);
  const others = await call("GET", "/recipes", 200, b.token);
  function names(items) {
    return items
      .map(function (item) {
        return item.name;
      })
      .sort();
  }
  assert.equal(starters.length, 6);
  assert.deepEqual(names(starters), names(starterRecipes));
  assert.deepEqual(names(others), names(starterRecipes));
  for (const item of starters) {
    const starterPath = "/recipes/" + item.id;
    await call("GET", starterPath, 404, b.token);
    await call("DELETE", starterPath, 200, a.token);
  }
  await call("POST", "/auth/login", 200, null, { email, password });
  assert.deepEqual(await call("GET", "/recipes", 200, a.token), []);
  assert.equal((await call("GET", "/auth/me", 200, a.token)).email, email);
  await call("POST", "/recipes", 400, a.token, {
    ...recipe,
    userId: b.account.id,
  });
  await call("POST", "/recipes", 400, a.token, { ...recipe, ingredients: [] });
  const saved = await call("POST", "/recipes", 201, a.token, recipe);
  const path = "/recipes/" + saved.id;
  assert.deepEqual(await call("GET", "/recipes", 200, b.token), others);
  await call("GET", path, 404, b.token);
  await call("PATCH", path, 404, b.token, { name: "Other" });
  await call("DELETE", path, 404, b.token);
  assert.equal((await call("GET", path, 200, a.token)).name, recipe.name);
  await call("PATCH", path, 400, a.token, {});
  await call("PATCH", path, 400, a.token, { userId: b.account.id });
  for (const change of [
    { name: "  " },
    { category: "Other" },
    { imageBase64: "invalid" },
    { imageBase64: "aGVsbG8=" },
    { imageBase64: "/9j/bm90cGhvdG8=" },
    { imageBase64: "A".repeat(163844) },
    { preparationTime: 0 },
    { preparationTime: 1.5 },
    { instructions: ["  "] },
    { ingredients: [] },
  ]) {
    await call("PATCH", path, 400, a.token, change);
  }
  assert.deepEqual(await call("GET", path, 200, a.token), saved);
  await call("PATCH", path, 200, a.token, { preparationTime: 40 });
  assert.equal(
    (await call("GET", "/recipes", 200, a.token))[0].preparationTime,
    40
  );
  await call("DELETE", path, 200, a.token);
  assert.deepEqual(await call("GET", "/recipes", 200, a.token), []);
  await call("GET", path, 404, a.token);
  async function photo(color) {
    const bytes = await sharp({
      create: { width: 40, height: 30, channels: 3, background: color },
    })
      .jpeg()
      .toBuffer();
    return bytes.toString("base64");
  }
  const uploaded = await call("POST", "/recipes", 201, a.token, {
    ...recipe,
    imageBase64: await photo("green"),
  });
  assert.ok(uploaded.imageBase64.startsWith("/9j/"));
  assert.equal(uploaded.image, undefined);
  const stored = await prisma.recipe.findUniqueOrThrow({
    where: { id: uploaded.id },
  });
  assert.equal(
    Buffer.from(stored.image).toString("base64"),
    uploaded.imageBase64
  );
  const photoPath = "/recipes/" + uploaded.id;
  await call("GET", photoPath, 404, b.token);
  await call("PATCH", photoPath, 404, b.token, { imageBase64: null });
  await call("PATCH", photoPath, 200, a.token, { name: "Soup" });
  assert.equal(
    (await call("GET", photoPath, 200, a.token)).imageBase64,
    uploaded.imageBase64
  );
  const changed = await call("PATCH", photoPath, 200, a.token, {
    imageBase64: await photo("red"),
  });
  assert.notEqual(changed.imageBase64, uploaded.imageBase64);
  assert.equal(
    (await call("GET", "/recipes", 200, a.token))[0].imageBase64,
    changed.imageBase64
  );
  await call("PATCH", photoPath, 200, a.token, { imageBase64: null });
  assert.equal((await call("GET", photoPath, 200, a.token)).imageBase64, null);
  await call("DELETE", photoPath, 200, a.token);
  await prisma.user.update({
    where: { id: a.account.id },
    data: { startersAdded: false },
  });
  const original = await call("POST", "/recipes", 201, a.token, recipe);
  await Promise.all([
    call("POST", "/auth/login", 200, null, { email, password }),
    call("POST", "/auth/login", 200, null, { email, password }),
  ]);
  const upgraded = await call("GET", "/recipes", 200, a.token);
  assert.equal(upgraded.length, 7);
  assert.deepEqual(
    upgraded.find(function (item) {
      return item.id === original.id;
    }),
    original
  );
  const newPassword = randomUUID();
  await call("PATCH", "/auth/password", 401, null, {
    newPassword,
  });
  await call("PATCH", "/auth/password", 400, a.token, {
    currentPassword: password,
    newPassword,
  });
  await call("POST", "/auth/login", 200, null, { email, password });
  await call("POST", "/auth/login", 401, null, {
    email,
    password: newPassword,
  });
});
