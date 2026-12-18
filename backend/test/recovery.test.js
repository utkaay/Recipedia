import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { SMTPServer } from "smtp-server";
import { starterRecipes } from "../data/starterRecipes.js";
import { app } from "../app.js";
import prisma from "../lib/prismaClient.js";

test("Recover an account by email and delete only its owner's data", async function (t) {
  const inbox = [];
  const smtp = new SMTPServer({
    disabledCommands: ["STARTTLS"],
    allowInsecureAuth: true,
    onAuth(auth, session, done) {
      done(null, { user: auth.username });
    },
    onData(stream, session, done) {
      let text = "";
      stream.on("data", function (chunk) {
        text += chunk;
      });
      stream.on("end", function () {
        inbox.push(text);
        done();
      });
    },
  });
  smtp.listen(0, "127.0.0.1");
  await once(smtp.server, "listening");
  const api = app.listen(0, "127.0.0.1");
  await once(api, "listening");
  const url = "http://127.0.0.1:" + api.address().port;
  const email = randomUUID() + "@example.com";
  const other = randomUUID() + "@example.com";
  const password = randomUUID();
  const newPassword = randomUUID();

  t.after(async function () {
    api.close();
    smtp.close();
    await prisma.user.deleteMany({ where: { email: { in: [email, other] } } });
    await prisma.$disconnect();
  });

  Object.assign(process.env, {
    NODE_ENV: "test",
    MAIL_PROVIDER: "smtp",
    RESET_CODE_SECRET: randomUUID(),
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(smtp.server.address().port),
    SMTP_USER: "test",
    SMTP_PASS: "",
    MAIL_FROM: "test@example.com",
  });

  async function call(method, path, status, body, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(url + path, {
      method,
      headers,
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status, method + " " + path);
    return response.json();
  }

  function send(address) {
    return call("POST", "/auth/forgot-password", 202, { email: address });
  }

  async function readCode(index) {
    for (let i = 0; i < 100 && inbox.length <= index; i++) await wait(50);
    assert.ok(inbox[index], "No message arrived in the test inbox");
    assert.ok(inbox[index].includes(email));
    return inbox[index].match(/^([0-9]{6})\r*$/m)[1];
  }

  function verify(code, status) {
    return call("POST", "/auth/verify-reset-code", status, { email, code });
  }

  function reset(resetToken, status) {
    return call("POST", "/auth/reset-password", status, {
      email,
      resetToken,
      newPassword,
    });
  }

  const a = (
    await call("POST", "/auth/register", 201, { email, name: "Alex", password })
  ).data;
  const b = (
    await call("POST", "/auth/register", 201, {
      email: other,
      name: "Sam",
      password,
    })
  ).data;
  const recipe = {
    name: "Pasta",
    category: "Dinner",
    preparationTime: 20,
    ingredients: ["Pasta"],
    instructions: ["Boil"],
  };
  await call("POST", "/recipes", 201, recipe, a.token);
  await call("POST", "/recipes", 201, recipe, b.token);
  const where = { userId: a.account.id };
  const old = new Date(Date.now() - 61000);
  await call("POST", "/auth/forgot-password", 503, { email });
  await call("POST", "/auth/password/code", 503, {}, a.token);
  process.env.SMTP_PASS = randomUUID();
  await call("POST", "/auth/forgot-password", 400, { email: "invalid" });
  const unknown = await send(randomUUID() + "@example.com");
  const known = await send(email.toUpperCase());
  assert.deepEqual(known, unknown);
  assert.deepEqual(Object.keys(known.data), ["message"]);
  const first = await readCode(0);
  const saved = await prisma.passwordReset.findUniqueOrThrow({ where });
  assert.equal(saved.codeHash.length, 64);
  assert.equal(saved.expiresAt - saved.createdAt, 600000);
  await send(email);
  await wait(350);
  assert.equal(inbox.length, 1);
  assert.equal(
    (await prisma.passwordReset.findUniqueOrThrow({ where })).id,
    saved.id
  );
  const wrong = String((Number(first) + 1) % 1000000).padStart(6, "0");
  for (let i = 0; i < 5; i++) await verify(wrong, 400);
  await verify(first, 400);
  assert.equal(
    (await prisma.passwordReset.findUniqueOrThrow({ where })).attempts,
    5
  );
  await prisma.passwordReset.update({ where, data: { createdAt: old } });
  await send(email);
  const second = await readCode(1);
  await prisma.passwordReset.update({
    where,
    data: { createdAt: old, expiresAt: old },
  });
  await verify(second, 400);
  await send(email);
  const third = await readCode(2);
  if (second !== third) await verify(second, 400);
  await call("POST", "/auth/reset-password", 400, {
    email,
    code: third,
    newPassword,
  });
  await verify("123", 400);
  const expired = (await verify(third, 200)).data.resetToken;
  await verify(third, 400);
  await prisma.passwordReset.update({
    where,
    data: { createdAt: old, expiresAt: old },
  });
  await reset(expired, 410);
  await send(email);
  const fourth = await readCode(3);
  const { resetToken } = (await verify(fourth, 200)).data;
  assert.match(resetToken, /^[a-f0-9]{64}$/);
  const pending = await prisma.passwordReset.findUniqueOrThrow({ where });
  assert.ok(!pending.codeHash.includes(resetToken));
  assert.ok(pending.expiresAt.getTime() <= Date.now() + 300000);
  await verify(fourth, 400);
  await call("GET", "/auth/me", 200, undefined, a.token);
  await reset("0".repeat(64), 410);
  await call("POST", "/auth/reset-password", 410, {
    email: other,
    resetToken,
    newPassword,
  });
  await call("POST", "/auth/reset-password", 400, {
    email,
    resetToken,
    newPassword: "short",
  });
  await reset(resetToken, 200);
  await reset(resetToken, 410);
  await call("GET", "/auth/me", 401, undefined, a.token);
  await call("POST", "/auth/login", 401, { email, password });
  const active = (
    await call("POST", "/auth/login", 200, { email, password: newPassword })
  ).data;
  await call("DELETE", "/auth/me", 401, { currentPassword: newPassword });
  await call(
    "DELETE",
    "/auth/me",
    400,
    { currentPassword: password },
    active.token
  );
  await call(
    "DELETE",
    "/auth/me",
    400,
    { currentPassword: newPassword, id: b.account.id },
    active.token
  );
  assert.equal(
    (await call("GET", "/recipes", 200, undefined, active.token)).data.length,
    starterRecipes.length + 1
  );
  await call("POST", "/auth/password/code", 401, {});
  await call("POST", "/auth/password/code", 400, { email: other }, active.token);
  await call("POST", "/auth/password/code", 200, {}, active.token);
  const code = await readCode(4);
  await call("POST", "/auth/password/code", 200, {}, active.token);
  assert.equal(inbox.length, 5);
  const verifyPath = "/auth/password/verify";
  await call("POST", verifyPath, 401, { code });
  await call("POST", verifyPath, 400, { code }, b.token);
  const incorrect = String((Number(code) + 1) % 1000000).padStart(6, "0");
  await call("POST", verifyPath, 400, { code: incorrect }, active.token);
  const proof = await call("POST", verifyPath, 200, { code }, active.token);
  await call("POST", verifyPath, 400, { code }, active.token);
  const change = { resetToken: proof.data.resetToken, newPassword: randomUUID() };
  await call("PATCH", "/auth/password", 410, change, b.token);
  await call("PATCH", "/auth/password", 400, { ...change, email: other }, active.token);
  const updated = (await call("PATCH", "/auth/password", 200, change, active.token)).data;
  assert.deepEqual(updated.account, active.account);
  await call("GET", "/auth/me", 401, undefined, active.token);
  await call("GET", "/auth/me", 200, undefined, updated.token);
  await call("PATCH", "/auth/password", 410, change, updated.token);
  await call("POST", "/auth/login", 401, { email, password: newPassword });
  await call("POST", "/auth/login", 200, { email, password: change.newPassword });
  await send(email);
  await readCode(5);
  await call(
    "DELETE",
    "/auth/me",
    200,
    { currentPassword: change.newPassword },
    updated.token
  );
  await call("GET", "/recipes", 401, undefined, updated.token);
  await call("POST", "/auth/login", 401, { email, password: change.newPassword });
  assert.equal(await prisma.recipe.count({ where }), 0);
  assert.equal(await prisma.passwordReset.count({ where }), 0);
  assert.equal(
    (await call("GET", "/recipes", 200, undefined, b.token)).data.length,
    starterRecipes.length + 1
  );
  await send(randomUUID() + "@example.com");
  await call("POST", "/auth/forgot-password", 429, { email });
});
