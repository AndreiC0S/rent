// Lansatorul comun al backendului: instalează, compilează și pornește toate microserviciile.
//   node scripts/services.mjs install | build | start
// La `start`, fiecare serviciu rulează `dist/main.js` din propriul folder (deci își citește propriul .env).
// Variabilele din mediul procesului au prioritate față de .env (process.loadEnvFile nu le suprascrie).
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Ordinea contează: auth înainte de users, gateway-ul ultimul. */
const services = [
  { dir: "backend-auth", portVar: "IDENTITY_PORT", port: 4311 },
  { dir: "backend-rent", portVar: "RENT_PORT", port: 4312 },
  { dir: "backend-client", portVar: "CLIENT_PORT", port: 4313 },
  { dir: "backend-docs", portVar: "DOCS_PORT", port: 4314 },
  { dir: "backend-company", portVar: "COMPANY_PORT", port: 4315 },
  { dir: "backend-maintenance", portVar: "MAINTENANCE_PORT", port: 4316 },
  { dir: "backend-users", portVar: "USERS_PORT", port: 4317 },
  { dir: "backend-efactura", portVar: "EFACTURA_PORT", port: 4318 },
  { dir: "backend-finance", portVar: "FINANCE_PORT", port: 4319 },
  { dir: "backend-notify", portVar: "NOTIFY_PORT", port: 4320 },
  { dir: "backend-apiGateway", portVar: "PORT", port: 4300, gateway: true },
].filter((s) => existsSync(join(root, s.dir, "package.json")));

const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(" ")} a eșuat în ${cwd}`))));
  });
}

async function eachService(args) {
  for (const s of services) {
    console.error(`\n› ${s.dir}: npm ${args.join(" ")}`);
    await run(npm, args, join(root, s.dir));
  }
}

async function waitHealthy(port, child, label) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`${label} s-a oprit la pornire.`);
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) });
      // Serviciile interne răspund 403 fără cheia internă: important e că ascultă.
      if (res.status === 200 || res.status === 403) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${label} nu a pornit în 90 de secunde.`);
}

async function start() {
  const env = { ...process.env };
  if (!env.INTERNAL_KEY) env.INTERNAL_KEY = randomBytes(32).toString("hex");
  for (const s of services) if (!env[s.portVar]) env[s.portVar] = String(s.port);
  const children = [];
  const stop = () => {
    for (const c of children) if (c.exitCode === null) c.kill("SIGTERM");
  };
  process.on("SIGINT", () => { stop(); process.exit(130); });
  process.on("SIGTERM", () => { stop(); process.exit(143); });
  try {
    for (const s of services) {
      const cwd = join(root, s.dir);
      if (!existsSync(join(cwd, "dist", "main.js")))
        throw new Error(`${s.dir} nu este compilat. Rulează întâi npm run build.`);
      // PORT e doar al gateway-ului; celelalte servicii folosesc variabila lor.
      const childEnv = { ...env };
      if (!s.gateway) delete childEnv.PORT;
      const child = spawn(process.execPath, ["dist/main.js"], { cwd, env: childEnv, stdio: ["ignore", "inherit", "inherit"] });
      children.push(child);
      child.on("exit", (code) => {
        if (code !== 0 && code !== null) console.error(`${s.dir} s-a oprit (cod ${code}).`);
      });
      await waitHealthy(env[s.portVar], child, s.dir);
    }
  } catch (error) {
    console.error(error.message);
    stop();
    process.exit(1);
  }
  // Singura linie pe stdout: semnalul că totul a pornit (testele de integrare o așteaptă).
  process.stdout.write(`Backend pornit: http://127.0.0.1:${env.PORT}\n`);
}

const command = process.argv[2];
if (command === "install") await eachService(["ci"]);
else if (command === "build") await eachService(["run", "build"]);
else if (command === "start") await start();
else {
  console.error("Folosire: node scripts/services.mjs install | build | start");
  process.exit(1);
}
