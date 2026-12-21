import "reflect-metadata";
import { Logger, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import express, { type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import http from "http";
import { Health, internalKey } from "./server";
try { process.loadEnvFile(".env"); } catch {}
const key = internalKey();
const identity = "http://127.0.0.1:" + (process.env.IDENTITY_PORT || 4311);
const rent = "http://127.0.0.1:" + (process.env.RENT_PORT || 4312);
const clients = "http://127.0.0.1:" + (process.env.CLIENT_PORT || 4313);
const docs = "http://127.0.0.1:" + (process.env.DOCS_PORT || 4314);
const company = "http://127.0.0.1:" + (process.env.COMPANY_PORT || 4315);
const maintenance = "http://127.0.0.1:" + (process.env.MAINTENANCE_PORT || 4316);
const users = "http://127.0.0.1:" + (process.env.USERS_PORT || 4317);
const efactura = "http://127.0.0.1:" + (process.env.EFACTURA_PORT || 4318);
const finance = "http://127.0.0.1:" + (process.env.FINANCE_PORT || 4319);
const notify = "http://127.0.0.1:" + (process.env.NOTIFY_PORT || 4320);
@Module({ controllers: [Health] })
class GatewayModule {}

const isClientRoute = (pathname: string) =>
  /^\/(?:client|rent)\/clients(?:\/company-lookup|\/\d+(?:\/(?:banks|history))?)?$/.test(
    pathname,
  );
const isJsonRentOrAuth = (pathname: string) =>
  /^\/(auth|rent)\/[a-z-]+(?:\/\d+(?:\/[a-z-]+)?)?$/.test(pathname);
const isDocsRoute = (pathname: string) =>
  /^\/docs\/(?:templates|contracts)(?:\/\d+)?(?:\/(?:download|versions|variables|preview|content))?$/.test(
    pathname,
  ) ||
  pathname === "/docs/templates" ||
  pathname === "/docs/contracts" ||
  pathname === "/docs/templates/variables" ||
  pathname === "/docs/contracts/preview" ||
  pathname === "/docs/vehicle-images" ||
  /^\/docs\/vehicle-images\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(pathname);
const isCompanyRoute = (pathname: string) =>
  pathname === "/company" || pathname === "/company/features";
/** backend-users: /users/accounts, /users/accounts/:id, /users/accounts/:id/reset-link, /users/roles/:id etc. */
const isUsersRoute = (pathname: string) =>
  /^\/users\/[a-z-]+(?:\/\d+(?:\/reset-link)?)?$/.test(pathname);
/** backend-efactura: setări, conectare OAuth ANAF, sincronizare și facturi (+ descărcare XML/PDF). */
const isEfacturaRoute = (pathname: string) =>
  /^\/efactura\/(?:settings|connect|check|import-token|test|test-invoice|uploads\/\d{1,20}|disconnect|sync|invoices(?:\/\d+\/(?:xml|pdf))?)$/.test(
    pathname,
  );
/** backend-finance: încasări, garanții, cursuri BNR, rapoarte. */
const isFinanceRoute = (pathname: string) =>
  /^\/finance\/(?:rates(?:\/refresh)?|payments(?:\/\d+\/void)?|bookings\/\d+|outstanding|reports\/(?:resources|monthly))$/.test(
    pathname,
  );
/** backend-notify: setări SMTP, șabloane și coada de emailuri. */
const isNotifyRoute = (pathname: string) =>
  /^\/notify\/(?:settings|test|outbox(?:\/\d+\/retry)?|templates(?:\/[a-z_.]+)?)$/.test(pathname);
const isMaintenanceRoute = (pathname: string) =>
  /^\/maintenance\/(?:records|damage|open)(?:\/\d+)?$/.test(pathname);

async function actorHeaders(req: Request, pathname: string) {
  const token =
    (req.headers.cookie || "").match(
      /(?:^|;\s*)rent_session=([a-f0-9]{64})(?:;|$)/,
    )?.[1] || "";
  const headers: Record<string, string> = {
    "x-internal-key": key!,
    authorization: token,
  };
  if (
    !["/auth/login", "/auth/register", "/auth/me", "/auth/reset-password"].includes(
      pathname,
    )
  ) {
    const me = await fetch(identity + "/auth/me", {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!me.ok) {
      const body = await me.json().catch(() => ({ message: "Neautorizat." }));
      return { errorStatus: me.status, errorBody: body, headers };
    }
    headers["x-actor"] = JSON.stringify(await me.json()).replace(
      /[^\x20-\x7E]/g,
      (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
    );
  }
  return { headers };
}

function checkOrigin(req: Request, res: Response) {
  const origin = req.headers.origin;
  if (
    origin &&
    !["GET", "HEAD"].includes(req.method) &&
    origin !== process.env.FRONTEND_ORIGIN &&
    new URL(origin).host !== req.headers.host
  ) {
    res.sendStatus(403);
    return false;
  }
  return true;
}

async function streamProxy(req: Request, res: Response) {
  const original = req.originalUrl || req.url;
  const pathname = original.replace(/^\/api/, "").split("?")[0];
  if (!isDocsRoute(pathname)) {
    res.status(404).json({ message: "Ruta de documente nu există." });
    return;
  }
  if (!checkOrigin(req, res)) return;
  const auth = await actorHeaders(req, pathname);
  if ("errorStatus" in auth && auth.errorStatus) {
    res.status(auth.errorStatus).json(auth.errorBody);
    return;
  }
  const targetPath = original.replace(/^\/api/, "");
  const target = new URL(targetPath, docs);
  const headers: Record<string, string | string[] | undefined> = {
    ...req.headers,
    host: target.host,
    "x-internal-key": key!,
    authorization: auth.headers!.authorization,
    "x-actor": auth.headers!["x-actor"],
  };
  delete headers["content-length"];
  await new Promise<void>((resolve) => {
    const upstream = http.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port,
        path: target.pathname + target.search,
        method: req.method,
        headers,
      },
      (upRes) => {
        const outHeaders = { ...upRes.headers };
        delete outHeaders["transfer-encoding"];
        res.writeHead(upRes.statusCode || 502, outHeaders);
        upRes.pipe(res);
        upRes.on("end", resolve);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent)
        res.status(503).json({ message: "Serviciu indisponibil." });
      resolve();
    });
    req.pipe(upstream);
  });
}

async function proxy(req: Request, res: Response) {
  const pathname = req.path;
  const clientRoute = isClientRoute(pathname);
  const companyRoute = isCompanyRoute(pathname);
  const maintenanceRoute = isMaintenanceRoute(pathname);
  const usersRoute = isUsersRoute(pathname);
  const efacturaRoute = isEfacturaRoute(pathname);
  const financeRoute = isFinanceRoute(pathname);
  const notifyRoute = isNotifyRoute(pathname);
  if (
    !financeRoute &&
    !notifyRoute &&
    !clientRoute &&
    !efacturaRoute &&
    !usersRoute &&
    !companyRoute &&
    !maintenanceRoute &&
    !isJsonRentOrAuth(pathname) &&
    !isDocsRoute(pathname)
  ) {
    res.sendStatus(404);
    return;
  }
  if (!checkOrigin(req, res)) return;
  if (isDocsRoute(pathname)) {
    await streamProxy(req, res);
    return;
  }
  const auth = await actorHeaders(req, pathname);
  if ("errorStatus" in auth && auth.errorStatus) {
    res.status(auth.errorStatus).json(auth.errorBody);
    return;
  }
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...auth.headers!,
  };
  if (pathname === "/auth/login")
    headers["x-client-agent"] = String(req.headers["user-agent"] || "").slice(0, 255);
  const target = clientRoute
    ? clients + req.url.replace(/^\/rent\/clients/, "/client/clients")
    : companyRoute
      ? company + req.url
      : maintenanceRoute
        ? maintenance + req.url
        : usersRoute
          ? users + req.url
          : efacturaRoute
            ? efactura + req.url
            : financeRoute
              ? finance + req.url
              : notifyRoute
                ? notify + req.url
                : (pathname.startsWith("/auth/") ? identity : rent) + req.url;
  const upstream = await fetch(target, {
    headers,
    method: req.method,
    body: ["GET", "HEAD"].includes(req.method)
      ? undefined
      : JSON.stringify(req.body || {}),
    signal: AbortSignal.timeout(
      pathname.endsWith("/company-lookup")
        ? 17000
        : pathname === "/efactura/sync"
          ? 300000
          : efacturaRoute || pathname.startsWith("/finance/reports/") || notifyRoute
            ? 45000
            : financeRoute
              ? 25000
              : 10000,
    ),
  });
  const contentType = upstream.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    res.status(upstream.status);
    upstream.headers.forEach((value, key) => res.setHeader(key, value));
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
    return;
  }
  const data = (await upstream.json()) as Record<string, unknown>;
  const secure = process.env.COOKIE_SECURE === "true";
  const opts = {
    httpOnly: true,
    // Cross-origin frontends (e.g. Vercel) need SameSite=None to receive the
    // cookie on fetch requests; same-origin/local dev keeps Lax over HTTP.
    sameSite: secure ? ("none" as const) : ("lax" as const),
    secure,
    path: "/api",
  };
  if (upstream.ok && pathname === "/auth/login") {
    res.cookie("rent_session", data.token, { ...opts, maxAge: 86400000 });
    delete data.token;
  }
  const passwordSet =
    req.method === "PATCH" &&
    /^\/users\/my-password-requests\/\d+$/.test(pathname) &&
    (req.body as { action?: unknown } | undefined)?.action === "complete";
  if (upstream.ok && (pathname === "/auth/logout" || passwordSet))
    res.clearCookie("rent_session", opts);
  res.status(upstream.status).json(data);
}

/**
 * Callback-ul OAuth ANAF (Callback URL-ul înregistrat la ANAF). E singura rută efactura fără sesiune:
 * browserul vine de pe logincert.anaf.ro, iar backend-efactura verifică `state` și răspunde cu un
 * redirect înapoi în aplicație. Redirect-ul se transmite neschimbat browserului.
 */
async function anafCallback(req: Request, res: Response) {
  const query = (req.originalUrl || req.url).split("?")[1] || "";
  const upstream = await fetch(
    `${efactura}/efactura/oauth/callback${query ? `?${query}` : ""}`,
    {
      headers: { "x-internal-key": key! },
      redirect: "manual",
      // Codul ANAF expiră în 60 s; schimbul pe token are propriul timeout de 30 s.
      signal: AbortSignal.timeout(45000),
    },
  );
  res.status(upstream.status);
  for (const name of ["location", "content-type", "referrer-policy"]) {
    const value = upstream.headers.get(name);
    if (value) res.setHeader(name, value);
  }
  res.send(Buffer.from(await upstream.arrayBuffer()));
}

async function main() {
  const app = await NestFactory.create(GatewayModule);

  if (process.env.FRONTEND_ORIGIN)
    app.enableCors({
      origin: process.env.FRONTEND_ORIGIN,
      credentials: true,
    });
  const limiter = (limit: number, windowMs: number) =>
    rateLimit({
      limit,
      windowMs,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { message: "Prea multe cereri. Încearcă din nou mai târziu." },
    });
  if (process.env.TRUST_PROXY_HOPS)
    app
      .getHttpAdapter()
      .getInstance()
      .set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
  app.use("/api", limiter(240, 60000));
  app.use(
    ["/api/auth/login", "/api/auth/register", "/api/auth/reset-password"],
    limiter(12, 15 * 60000),
  );
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.use("/api/docs/templates", (req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    streamProxy(req, res).catch(() =>
      res.status(503).json({ message: "Serviciu indisponibil." }),
    );
  });
  expressApp.use("/api/docs/contracts", (req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    streamProxy(req, res).catch(() =>
      res.status(503).json({ message: "Serviciu indisponibil." }),
    );
  });
  expressApp.use("/api/docs/vehicle-images", (req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    streamProxy(req, res).catch(() =>
      res.status(503).json({ message: "Serviciu indisponibil." }),
    );
  });
  expressApp.get("/api/efactura/oauth/callback", (req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    anafCallback(req, res).catch(() =>
      res.status(503).type("text/plain").send("Serviciul eFactura nu răspunde. Încearcă din nou conectarea."),
    );
  });
  app.use(
    "/api",
    express.json({ limit: "32kb" }),
    (req: Request, res: Response) => {
      res.set("Cache-Control", "no-store");
      proxy(req, res).catch(() =>
        res.status(503).json({ message: "Serviciu indisponibil." }),
      );
    },
  );
  await app.listen(
    Number(process.env.PORT || 4300),
    process.env.HOST || "127.0.0.1",
  );
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT || 4300);
  Logger.log(`API Gateway rulează pe http://${host}:${port}`, "Bootstrap");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
