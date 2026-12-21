import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { CURRENCIES, today } from "./domain";

const FOREIGN = CURRENCIES.filter((c) => c !== "RON");
// www.bnr.ro redirecționează vechile adrese; fișierele XML sunt servite de curs.bnr.ro.
const DAILY_URL = "https://curs.bnr.ro/nbrfxrates.xml";
const TEN_DAYS_URL = "https://curs.bnr.ro/nbrfxrates10days.xml";
const yearUrl = (year: number) => `https://curs.bnr.ro/files/xml/years/nbrfxrates${year}.xml`;
const enabled = () => process.env.BNR_RATES !== "false";

/** Extrage cursurile EUR/USD/GBP din XML-ul BNR (zilnic sau anual). Cursul e în lei pe o unitate. */
export function parseBnrXml(xml: string) {
  const out: Array<{ date: string; currency: string; rate: number }> = [];
  for (const cube of xml.matchAll(/<Cube date="(\d{4}-\d{2}-\d{2})">([\s\S]*?)<\/Cube>/g)) {
    for (const r of cube[2].matchAll(/<Rate currency="([A-Z]{3})"(?:\s+multiplier="(\d+)")?>([\d.]+)<\/Rate>/g)) {
      if (!(FOREIGN as readonly string[]).includes(r[1])) continue;
      const rate = Number(r[3]) / Number(r[2] || 1);
      if (Number.isFinite(rate) && rate > 0) out.push({ date: cube[1], currency: r[1], rate });
    }
  }
  return out;
}

@Injectable()
export class RatesService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("BNR");
  private timer?: NodeJS.Timeout;
  private fetchedYears = new Set<number>();

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  onModuleInit() {
    if (!enabled()) return;
    // Prima preluare nu blochează pornirea; apoi la fiecare 6 ore (BNR publică zilnic în jur de 13:00).
    void this.refreshDaily().catch((e) => this.log.warn(`Cursul BNR nu a putut fi preluat: ${e.message}`));
    this.timer = setInterval(
      () => void this.refreshDaily().catch((e) => this.log.warn(`Cursul BNR nu a putut fi preluat: ${e.message}`)),
      6 * 3600_000,
    );
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async store(rows: Array<{ date: string; currency: string; rate: number }>) {
    for (const r of rows)
      await this.dataSource.query(
        `INSERT INTO exchange_rates(rate_date,currency,rate,source) VALUES(?,?,?,'BNR')
         ON DUPLICATE KEY UPDATE rate=IF(source='manual',rate,VALUES(rate))`,
        [r.date, r.currency, r.rate.toFixed(6)],
      );
    return rows.length;
  }

  private async download(url: string) {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`BNR a răspuns ${res.status}`);
    return res.text();
  }

  async refreshDaily() {
    const stored = await this.store(parseBnrXml(await this.download(DAILY_URL)));
    return { stored };
  }

  private async refreshTenDays() {
    await this.store(parseBnrXml(await this.download(TEN_DAYS_URL)));
  }

  private async refreshYear(year: number) {
    if (this.fetchedYears.has(year)) return;
    this.fetchedYears.add(year);
    await this.store(parseBnrXml(await this.download(yearUrl(year))));
  }

  private async lookup(currency: string, date: string) {
    const rows = (await this.dataSource.query(
      `SELECT DATE_FORMAT(rate_date,'%Y-%m-%d') AS date, rate, source FROM exchange_rates
       WHERE currency=? AND rate_date<=? ORDER BY rate_date DESC LIMIT 1`,
      [currency, date],
    )) as Array<{ date: string; rate: string; source: string }>;
    return rows[0];
  }

  /**
   * Cursul în lei al unei valute la o dată: ultimul publicat în ziua respectivă sau înainte
   * (în weekend și sărbători BNR nu publică). Dacă lipsește, îl preia de la BNR.
   */
  async rateFor(currency: string, date: string): Promise<{ rate: number; date: string; source: string }> {
    if (currency === "RON") return { rate: 1, date, source: "RON" };
    let row = await this.lookup(currency, date);
    const stale = !row || (Date.parse(date) - Date.parse(row.date)) / 86400_000 > 5;
    if (stale && enabled()) {
      try {
        const age = (Date.parse(today()) - Date.parse(date)) / 86400_000;
        if (age <= 0) await this.refreshDaily();
        else if (age <= 9) await this.refreshTenDays();
        else await this.refreshYear(Number(date.slice(0, 4)));
      } catch (e) {
        this.log.warn(`Cursul BNR nu a putut fi preluat: ${(e as Error).message}`);
      }
      row = await this.lookup(currency, date);
    }
    if (!row)
      throw new BadRequestException(`Nu am cursul BNR pentru ${currency} la ${date}. Introdu cursul manual.`);
    return { rate: Number(row.rate), date: row.date, source: row.source };
  }

  async latest() {
    const out: Record<string, { rate: number; date: string; source: string } | null> = { RON: { rate: 1, date: today(), source: "RON" } };
    for (const c of FOREIGN) {
      const row = await this.lookup(c, today());
      out[c] = row ? { rate: Number(row.rate), date: row.date, source: row.source } : null;
    }
    return out;
  }

  async setManual(date: string, currency: string, rate: number) {
    if (!(FOREIGN as readonly string[]).includes(currency)) throw new BadRequestException("Valută invalidă.");
    if (!(rate > 0 && rate < 1000)) throw new BadRequestException("Curs invalid.");
    await this.dataSource.query(
      `INSERT INTO exchange_rates(rate_date,currency,rate,source) VALUES(?,?,?,'manual')
       ON DUPLICATE KEY UPDATE rate=VALUES(rate), source='manual'`,
      [date, currency, rate.toFixed(6)],
    );
    return { ok: true };
  }
}
