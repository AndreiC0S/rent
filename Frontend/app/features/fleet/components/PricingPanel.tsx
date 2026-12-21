import { useEffect, useState, type FormEvent } from "react";
import {
  currencies,
  kindLabels,
  kindPlural,
  money,
  type Car,
  type DurationDiscount,
  type PriceRule,
  type RentalExtra,
} from "@/shared/api";
import {
  deleteDurationDiscount,
  deletePriceRule,
  listDurationDiscounts,
  listExtras,
  listPriceRules,
  saveDurationDiscount,
  saveExtra,
  savePriceRule,
} from "../pricing-api";
import { useCompanyFeatures } from "@/features/company/features";

const weekdays = ["L", "Ma", "Mi", "J", "V", "S", "D"];
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Domeniul unei reguli: o resursă, un tip sau toate. Codificat „r:12”, „k:apartment” sau „”. */
function scopeValue(x: { resourceId: number | null; kind: string | null }) {
  return x.resourceId ? `r:${x.resourceId}` : x.kind ? `k:${x.kind}` : "";
}
function scopeBody(value: string) {
  if (value.startsWith("r:")) return { resourceId: Number(value.slice(2)), kind: null };
  if (value.startsWith("k:")) return { resourceId: null, kind: value.slice(2) };
  return { resourceId: null, kind: null };
}

function ScopeSelect({ value, onChange, resources }: { value: string; onChange: (v: string) => void; resources: Car[] }) {
  const companyFeatures = useCompanyFeatures();
  return (
    <label>
      Se aplică la
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Toate resursele</option>
        {companyFeatures.multiKind && companyFeatures.kindOptions.map(([k, label]) => (
          <option key={k} value={`k:${k}`}>
            Toate: {label.toLowerCase()}
          </option>
        ))}
        {resources.map((r) => (
          <option key={r.id} value={`r:${r.id}`}>
            {r.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function scopeText(x: { resourceId: number | null; kind: string | null }, resources: Car[]) {
  if (x.resourceId) return resources.find((r) => r.id === x.resourceId)?.label ?? `Resursa #${x.resourceId}`;
  if (x.kind) return `Toate: ${kindPlural[x.kind].toLowerCase()}`;
  return "Toate resursele";
}

const emptyRule = { name: "", scope: "", fromDate: "", toDate: "", days: [] as number[], mode: "percent" as "percent" | "fixed", value: "", priority: "0", active: true };
const emptyDiscount = { scope: "", minUnits: "7", percent: "10", active: true };
const emptyExtra = { name: "", kind: "", price: "", currency: "RON", charge: "booking" as "booking" | "unit", vatRate: "21", maxQty: "1", active: true };

export function PricingPanel({ canWrite, resources }: { canWrite: boolean; resources: Car[] }) {
  const companyFeatures = useCompanyFeatures();
  const [rules, setRules] = useState<PriceRule[]>([]);
  const [discounts, setDiscounts] = useState<DurationDiscount[]>([]);
  const [extras, setExtras] = useState<RentalExtra[]>([]);
  const [error, setError] = useState("");
  const [ruleForm, setRuleForm] = useState<typeof emptyRule | null>(null);
  const [ruleId, setRuleId] = useState<number | null>(null);
  const [discountForm, setDiscountForm] = useState<typeof emptyDiscount | null>(null);
  const [discountId, setDiscountId] = useState<number | null>(null);
  const [extraForm, setExtraForm] = useState<typeof emptyExtra | null>(null);
  const [extraId, setExtraId] = useState<number | null>(null);

  const load = () =>
    Promise.all([listPriceRules(), listDurationDiscounts(), listExtras()])
      .then(([r, d, e]) => {
        setRules(r);
        setDiscounts(d);
        setExtras(e);
      })
      .catch((e) => setError(errText(e)));
  useEffect(() => {
    void load();
  }, []);

  async function act(fn: () => Promise<unknown>, done: () => void) {
    setError("");
    try {
      await fn();
      done();
      await load();
    } catch (e) {
      setError(errText(e));
    }
  }

  function submitRule(event: FormEvent) {
    event.preventDefault();
    if (!ruleForm) return;
    void act(
      () =>
        savePriceRule(ruleId, {
          name: ruleForm.name,
          ...scopeBody(ruleForm.scope),
          fromDate: ruleForm.fromDate || null,
          toDate: ruleForm.toDate || null,
          daysOfWeek: ruleForm.days.length ? ruleForm.days : null,
          mode: ruleForm.mode,
          value: Number(ruleForm.value),
          priority: Number(ruleForm.priority) || 0,
          active: ruleForm.active,
        }),
      () => setRuleForm(null),
    );
  }

  function submitDiscount(event: FormEvent) {
    event.preventDefault();
    if (!discountForm) return;
    void act(
      () =>
        saveDurationDiscount(discountId, {
          ...scopeBody(discountForm.scope),
          minUnits: Number(discountForm.minUnits),
          percent: Number(discountForm.percent),
          active: discountForm.active,
        }),
      () => setDiscountForm(null),
    );
  }

  function submitExtra(event: FormEvent) {
    event.preventDefault();
    if (!extraForm) return;
    void act(
      () =>
        saveExtra(extraId, {
          name: extraForm.name,
          kind: extraForm.kind || null,
          price: Number(extraForm.price),
          currency: extraForm.currency,
          charge: extraForm.charge,
          vatRate: Number(extraForm.vatRate),
          maxQty: Number(extraForm.maxQty),
          active: extraForm.active,
        }),
      () => setExtraForm(null),
    );
  }

  return (
    <>
      {error && (
        <p role="alert" className="panel">
          {error}
        </p>
      )}

      <section className="panel">
        <div className="client-tools">
          <div>
            <h2>Sezoane și perioade</h2>
            <p>
              Preț fix pe unitate sau ajustare procentuală, pe interval de date și/sau zile din săptămână. Regula pe o
              resursă bate regula pe tip, iar aceea bate regula generală. La egalitate câștigă prioritatea mai mare.
            </p>
          </div>
          {canWrite && !ruleForm && (
            <button
              onClick={() => {
                setRuleId(null);
                setRuleForm({ ...emptyRule });
              }}
            >
              + Regulă
            </button>
          )}
        </div>
        {ruleForm && (
          <form className="grid" onSubmit={submitRule}>
            <label>
              Denumire
              <input required maxLength={120} placeholder="ex. Sezon vară, Weekend" value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} />
            </label>
            <ScopeSelect value={ruleForm.scope} resources={resources} onChange={(scope) => setRuleForm({ ...ruleForm, scope })} />
            <label>
              De la
              <input type="date" value={ruleForm.fromDate} onChange={(e) => setRuleForm({ ...ruleForm, fromDate: e.target.value })} />
            </label>
            <label>
              Până la (inclusiv)
              <input type="date" value={ruleForm.toDate} onChange={(e) => setRuleForm({ ...ruleForm, toDate: e.target.value })} />
            </label>
            <fieldset className="weekday-picker">
              <legend>Zile (gol = toate)</legend>
              {weekdays.map((label, i) => (
                <label key={label} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={ruleForm.days.includes(i + 1)}
                    onChange={(e) =>
                      setRuleForm({
                        ...ruleForm,
                        days: e.target.checked ? [...ruleForm.days, i + 1] : ruleForm.days.filter((d) => d !== i + 1),
                      })
                    }
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <label>
              Tip ajustare
              <select value={ruleForm.mode} onChange={(e) => setRuleForm({ ...ruleForm, mode: e.target.value as "fixed" | "percent" })}>
                <option value="percent">Procent față de tariful de bază</option>
                <option value="fixed">Preț fix pe unitate</option>
              </select>
            </label>
            <label>
              {ruleForm.mode === "percent" ? "Procent (ex. 20 sau -15)" : "Preț pe unitate (în valuta resursei)"}
              <input required type="number" step={ruleForm.mode === "percent" ? 1 : 0.01} value={ruleForm.value} onChange={(e) => setRuleForm({ ...ruleForm, value: e.target.value })} />
            </label>
            <label>
              Prioritate
              <input type="number" min={-100} max={100} value={ruleForm.priority} onChange={(e) => setRuleForm({ ...ruleForm, priority: e.target.value })} />
            </label>
            <label className="checkbox-label">
              <input type="checkbox" checked={ruleForm.active} onChange={(e) => setRuleForm({ ...ruleForm, active: e.target.checked })} />
              Activă
            </label>
            <div className="actions">
              <button>Salvează</button>
              <button type="button" className="secondary" onClick={() => setRuleForm(null)}>
                Anulează
              </button>
            </div>
          </form>
        )}
        <div className="location-list">
          {rules.map((r) => (
            <div key={r.id} className={`location-row${r.active ? "" : " inactive"}`}>
              <strong>{r.name}</strong>
              <span>
                {scopeText(r, resources)} · {r.fromDate || "…"} – {r.toDate || "…"}
                {r.daysOfWeek ? ` · ${r.daysOfWeek.map((d) => weekdays[d - 1]).join(", ")}` : ""}
              </span>
              <span>{r.mode === "percent" ? `${r.value > 0 ? "+" : ""}${r.value}%` : `${r.value} / unitate`}</span>
              <span>Prioritate {r.priority}</span>
              {canWrite ? (
                <span className="actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setRuleId(r.id);
                      setRuleForm({
                        name: r.name,
                        scope: scopeValue(r),
                        fromDate: r.fromDate ?? "",
                        toDate: r.toDate ?? "",
                        days: r.daysOfWeek ?? [],
                        mode: r.mode,
                        value: String(r.value),
                        priority: String(r.priority),
                        active: r.active,
                      });
                    }}
                  >
                    Editează
                  </button>
                  <button type="button" className="secondary" onClick={() => window.confirm(`Ștergi regula „${r.name}”?`) && void act(() => deletePriceRule(r.id), () => {})}>
                    Șterge
                  </button>
                </span>
              ) : (
                <span />
              )}
            </div>
          ))}
          {!rules.length && <p className="muted-note">Nicio regulă: se folosește tariful de bază al fiecărei resurse.</p>}
        </div>
      </section>

      <section className="panel">
        <div className="client-tools">
          <div>
            <h2>Reduceri pe durată</h2>
            <p>De la un număr de unități facturate (zile, nopți, ore…) în sus. Se aplică cea mai specifică, apoi pragul cel mai mare atins.</p>
          </div>
          {canWrite && !discountForm && (
            <button
              onClick={() => {
                setDiscountId(null);
                setDiscountForm({ ...emptyDiscount });
              }}
            >
              + Reducere
            </button>
          )}
        </div>
        {discountForm && (
          <form className="grid" onSubmit={submitDiscount}>
            <ScopeSelect value={discountForm.scope} resources={resources} onChange={(scope) => setDiscountForm({ ...discountForm, scope })} />
            <label>
              De la (unități)
              <input required type="number" min={2} value={discountForm.minUnits} onChange={(e) => setDiscountForm({ ...discountForm, minUnits: e.target.value })} />
            </label>
            <label>
              Reducere (%)
              <input required type="number" min={1} max={90} value={discountForm.percent} onChange={(e) => setDiscountForm({ ...discountForm, percent: e.target.value })} />
            </label>
            <label className="checkbox-label">
              <input type="checkbox" checked={discountForm.active} onChange={(e) => setDiscountForm({ ...discountForm, active: e.target.checked })} />
              Activă
            </label>
            <div className="actions">
              <button>Salvează</button>
              <button type="button" className="secondary" onClick={() => setDiscountForm(null)}>
                Anulează
              </button>
            </div>
          </form>
        )}
        <div className="location-list">
          {discounts.map((d) => (
            <div key={d.id} className={`location-row${d.active ? "" : " inactive"}`}>
              <strong>-{d.percent}%</strong>
              <span>{scopeText(d, resources)}</span>
              <span>de la {d.minUnits} unități</span>
              <span />
              {canWrite ? (
                <span className="actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setDiscountId(d.id);
                      setDiscountForm({ scope: scopeValue(d), minUnits: String(d.minUnits), percent: String(d.percent), active: d.active });
                    }}
                  >
                    Editează
                  </button>
                  <button type="button" className="secondary" onClick={() => window.confirm("Ștergi reducerea?") && void act(() => deleteDurationDiscount(d.id), () => {})}>
                    Șterge
                  </button>
                </span>
              ) : (
                <span />
              )}
            </div>
          ))}
          {!discounts.length && <p className="muted-note">Nicio reducere pe durată.</p>}
        </div>
      </section>

      <section className="panel">
        <div className="client-tools">
          <div>
            <h2>Servicii suplimentare</h2>
            <p>Se pot adăuga la rezervare: o dată pe rezervare sau pe fiecare unitate facturată. Se oferă doar resurselor cu aceeași valută.</p>
          </div>
          {canWrite && !extraForm && (
            <button
              onClick={() => {
                setExtraId(null);
                setExtraForm({ ...emptyExtra });
              }}
            >
              + Serviciu
            </button>
          )}
        </div>
        {extraForm && (
          <form className="grid" onSubmit={submitExtra}>
            <label>
              Denumire
              <input required maxLength={120} placeholder="ex. Scaun copil, Curățenie finală, Transport" value={extraForm.name} onChange={(e) => setExtraForm({ ...extraForm, name: e.target.value })} />
            </label>
            {companyFeatures.multiKind && (
              <label>
                Pentru
                <select value={extraForm.kind} onChange={(e) => setExtraForm({ ...extraForm, kind: e.target.value })}>
                  <option value="">Orice tip</option>
                  {companyFeatures.kindOptions.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Preț
              <input required type="number" min={0} step={0.01} value={extraForm.price} onChange={(e) => setExtraForm({ ...extraForm, price: e.target.value })} />
            </label>
            <label>
              Valută
              <select value={extraForm.currency} onChange={(e) => setExtraForm({ ...extraForm, currency: e.target.value })}>
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Se taxează
              <select value={extraForm.charge} onChange={(e) => setExtraForm({ ...extraForm, charge: e.target.value as "booking" | "unit" })}>
                <option value="booking">O dată pe rezervare</option>
                <option value="unit">Pe fiecare unitate (zi / noapte / oră)</option>
              </select>
            </label>
            <label>
              Cotă TVA (%)
              <input type="number" min={0} max={100} value={extraForm.vatRate} onChange={(e) => setExtraForm({ ...extraForm, vatRate: e.target.value })} />
            </label>
            <label>
              Cantitate maximă
              <input type="number" min={1} max={999} value={extraForm.maxQty} onChange={(e) => setExtraForm({ ...extraForm, maxQty: e.target.value })} />
            </label>
            <label className="checkbox-label">
              <input type="checkbox" checked={extraForm.active} onChange={(e) => setExtraForm({ ...extraForm, active: e.target.checked })} />
              Activ
            </label>
            <div className="actions">
              <button>Salvează</button>
              <button type="button" className="secondary" onClick={() => setExtraForm(null)}>
                Anulează
              </button>
            </div>
          </form>
        )}
        <div className="location-list">
          {extras.map((x) => (
            <div key={x.id} className={`location-row${x.active ? "" : " inactive"}`}>
              <strong>{x.name}</strong>
              <span>{x.kind ? kindLabels[x.kind] : "Orice tip"}</span>
              <span>
                {money(x.price, x.currency)} {x.charge === "unit" ? "/ unitate" : "/ rezervare"}
              </span>
              <span>max. {x.maxQty}</span>
              {canWrite ? (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setExtraId(x.id);
                    setExtraForm({
                      name: x.name,
                      kind: x.kind ?? "",
                      price: String(x.price),
                      currency: x.currency,
                      charge: x.charge,
                      vatRate: String(x.vatRate),
                      maxQty: String(x.maxQty),
                      active: x.active,
                    });
                  }}
                >
                  Editează
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
          {!extras.length && <p className="muted-note">Niciun serviciu suplimentar definit.</p>}
        </div>
      </section>
    </>
  );
}
