import { Body, Controller, Get, Post, Put, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { actor, requirePermission } from "../common/actor";
import { ConnectDto, ImportTokenDto, UpdateSettingsDto } from "./connection.dto";
import { ConnectionService } from "./connection.service";

@Controller("efactura")
export class ConnectionController {
  constructor(private readonly connection: ConnectionService) {}

  @Get("settings")
  settings(@Req() req: Request) {
    requirePermission(req, "efactura.view");
    return this.connection.getSettings();
  }

  @Put("settings")
  update(@Req() req: Request, @Body() body: UpdateSettingsDto) {
    requirePermission(req, "efactura.write");
    return this.connection.updateSettings(body, actor(req));
  }

  /** Pornește conectarea: întoarce adresa ANAF la care frontend-ul trimite browserul. */
  @Post("connect")
  connect(@Req() req: Request, @Body() body: ConnectDto) {
    requirePermission(req, "efactura.write");
    return this.connection.startAuthorization(actor(req), body.returnOrigin);
  }

  /**
   * Callback URL-ul înregistrat la ANAF. Vine direct din browser, de pe logincert.anaf.ro, fără sesiunea
   * aplicației: gateway-ul îl lasă să treacă neautentificat. E acceptat doar pentru o conectare pornită
   * din aplicație (vezi ConnectionService.handleCallback).
   */
  @Get("oauth/callback")
  async callback(@Req() req: Request, @Res() res: Response) {
    const outcome = await this.connection.handleCallback(req.query as Record<string, unknown>);
    res.setHeader("cache-control", "no-store");
    res.setHeader("referrer-policy", "no-referrer");
    if (outcome.redirect) {
      res.redirect(302, outcome.redirect);
      return;
    }
    const text = outcome.message.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    res
      .status(400)
      .type("html")
      .send(
        `<!doctype html><html lang="ro"><meta charset="utf-8"><title>Conectare ANAF</title>` +
          `<body style="font-family:system-ui,sans-serif;padding:2rem"><p>${text}</p></body></html>`,
      );
  }

  @Post("check")
  check(@Req() req: Request) {
    requirePermission(req, "efactura.write");
    return this.connection.checkConfig();
  }

  @Post("import-token")
  importToken(@Req() req: Request, @Body() body: ImportTokenDto) {
    requirePermission(req, "efactura.write");
    return this.connection.importRefreshToken(body.refreshToken, actor(req));
  }

  @Post("test")
  test(@Req() req: Request) {
    requirePermission(req, "efactura.write");
    return this.connection.testConnection();
  }

  @Post("disconnect")
  disconnect(@Req() req: Request) {
    requirePermission(req, "efactura.write");
    return this.connection.disconnect(actor(req));
  }
}
