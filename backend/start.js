import { execFileSync, spawn } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

process.chdir(import.meta.dirname);
dotenv.config({ quiet: true });

const { DATABASE_URL, PG_DATA_DIR, PG_BIN_DIR } = process.env;

function controlDatabase(action) {
  const host = new URL(DATABASE_URL).hostname;
  if (!PG_DATA_DIR || !["localhost", "127.0.0.1", "[::1]"].includes(host)) {
    throw new Error("Check DATABASE_URL and start PostgreSQL on its host. Local control requires PG_DATA_DIR.");
  }

  const command = join(PG_BIN_DIR || "", "pg_ctl");
  const args = [action, "-D", PG_DATA_DIR, "-w"];
  if (action === "start") {
    args.push("-l", join(PG_DATA_DIR, "..", "postgres.log"));
  }
  execFileSync(command, args, { stdio: "inherit", windowsHide: true });
}

async function checkDatabase() {
  const client = new pg.Client({
    connectionString: DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    await client.query("SELECT 1");
  } finally {
    await client.end();
  }
}

function startServices() {
  const prisma = fileURLToPath(import.meta.resolve("prisma/build/index.js"));
  const options = { stdio: "inherit", windowsHide: true };
  const api = spawn(process.execPath, ["server.js"], options);
  const studio = spawn(process.execPath, [prisma, "studio"], options);
  let stopping = false;

  function stop(code) {
    if (stopping) return;
    stopping = true;
    process.exitCode = code;
    api.kill();
    studio.kill();
  }

  function onError(error) {
    console.error("Could not start service.", error.code);
    stop(1);
  }

  for (const service of [api, studio]) {
    service.once("error", onError);
    service.once("exit", function (code) {
      stop(code || 0);
    });
  }
  process.once("SIGINT", stop.bind(null, 0));
  process.once("SIGTERM", stop.bind(null, 0));
}

async function main() {
  if (!DATABASE_URL) throw new Error("Set DATABASE_URL in backend/.env.");
  if (process.argv[2] === "stop") {
    controlDatabase("stop");
    return;
  }

  try {
    await checkDatabase();
  } catch (error) {
    if (error.code !== "ECONNREFUSED") throw error;
    controlDatabase("start");
    await checkDatabase();
  }

  console.log("PostgreSQL is ready.");
  if (process.argv[2] !== "db") startServices();
}

main().catch(function (error) {
  console.error("Startup failed.", error.code || error.message);
  process.exitCode = 1;
});
