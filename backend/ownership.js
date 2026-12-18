import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import prisma from "./lib/prismaClient.js";

const base = "http://127.0.0.1:" + (process.env.PORT || 3000);
const emails = [randomUUID() + "@example.com", randomUUID() + "@example.com"];

async function call(method, path, token, body, expected) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(base + path, { method, headers, body: JSON.stringify(body) });
  const result = await response.json();
  console.log(method, path, response.status, result.error || "");
  assert.equal(response.status, expected);
  return result.data;
}

async function register(name, email) {
  return call("POST", "/auth/register", null, { name, email, password: randomUUID() }, 201);
}

try {
  const owner = await register("Maya", emails[0]);
  const other = await register("Sam", emails[1]);
  console.log("Maya creates a recipe");
  const recipe = await call("POST", "/recipes", owner.token, {
    name: "Lentil soup", category: "Lunch", preparationTime: 30,
    ingredients: ["Lentils", "Stock"], instructions: ["Simmer until soft"],
  }, 201);
  const path = "/recipes/" + recipe.id;
  console.log("Sam tries to change Maya's recipe to 5 minutes");
  await call("PATCH", path, other.token, { preparationTime: 5 }, 404);
  const unchanged = await call("GET", path, owner.token, undefined, 200);
  assert.equal(unchanged.preparationTime, 30);
  console.log("Maya still sees", unchanged.preparationTime, "minutes");
} finally {
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await prisma.$disconnect();
}
