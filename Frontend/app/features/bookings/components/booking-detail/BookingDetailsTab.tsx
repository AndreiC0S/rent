import { money, statuses, unitLabels, unitPlural, type Booking } from "@/shared/api";
import { AuditLogPanel } from "@/shared/ui/AuditLogPanel";
import type { HandoverForm, Stage } from "../BookingContractDetail";
import { QuoteLines } from "../BookingQuote";

function formatAt(value?: string | null) {
  if (!value) return "—";
  return value.replace("T", " ");
}

export function BookingDetailsTab({
  booking,
  stage,
  pickupDue,
  pickupForm,
  onPickupFormChange,
  carMileageKnown,
  returnForm,
  onReturnFormChange,
  effectiveAt,
  onEffectiveAtChange,
}: {
  booking: Booking;
  stage: Stage;
  pickupDue: boolean;
  pickupForm: HandoverForm;
  onPickupFormChange: (patch: Partial<HandoverForm>) => void;
  carMileageKnown: boolean;
  returnForm: HandoverForm;
  onReturnFormChange: (patch: Partial<HandoverForm>) => void;
  effectiveAt: string;
  onEffectiveAtChange: (value: string) => void;
}) {
  const kind = booking.kind ?? "vehicle";
  const counter = kind === "equipment" ? { label: "Contor ore", unit: "h", max: 10000000 } : { label: "Kilometraj", unit: "km", max: 5000000 };
  const showCounter = kind !== "apartment";
  const showFuel = kind === "vehicle";
  const what = kind === "apartment" ? "apartament" : kind === "equipment" ? "utilaj" : "vehicul";
  return (
    <div className="vehicle-detail-general booking-detail-general">
      <div className="vehicle-detail-main">
        <h3>Perioadă &amp; preț</h3>
        <dl className="booking-detail-facts">
          <div><dt>Perioadă</dt><dd>{booking.start} {booking.pickupTime} — {booking.finish} {booking.returnTime}</dd></div>
          <div><dt>Durată facturată</dt><dd>{booking.units} {booking.units === 1 ? unitLabels[booking.rateUnit] : unitPlural[booking.rateUnit]}</dd></div>
          <div><dt>Preț total</dt><dd>{money(booking.amount, booking.currency)}</dd></div>
          <div><dt>Status</dt><dd><span className={`status status-${booking.status}`}>{statuses[booking.status] || booking.status}</span></dd></div>
          {booking.notes ? <div><dt>Observații</dt><dd>{booking.notes}</dd></div> : null}
        </dl>
        {booking.priceLines && booking.priceLines.length > 0 && (
          <div className="quote-box">
            <QuoteLines
              lines={booking.priceLines}
              currency={booking.currency}
              totals={{
                total: booking.amount,
                vat: booking.vatAmount ?? 0,
                // Dacă liniile însumează deja totalul, prețurile au inclus TVA.
                included: Math.abs(booking.priceLines.reduce((acc, l) => acc + l.total, 0) - booking.amount) < 0.01,
              }}
            />
          </div>
        )}

        {booking.pickupAt && (
          <>
            <h3>{kind === "apartment" ? "Check-in" : "Predare"}</h3>
            <dl className="booking-detail-facts">
              <div><dt>Data</dt><dd>{formatAt(booking.pickupAt)}</dd></div>
              {showCounter && <div><dt>{counter.label}</dt><dd>{booking.pickupKm ?? "—"} {counter.unit}</dd></div>}
              {showFuel && <div><dt>Combustibil</dt><dd>{booking.pickupFuel ?? "—"}%</dd></div>}
              <div><dt>Locație</dt><dd>{booking.pickupLocation || "—"}</dd></div>
              <div><dt>Observații</dt><dd>{booking.pickupNotes || "—"}</dd></div>
            </dl>
          </>
        )}
        {booking.returnAt && (
          <>
            <h3>{kind === "apartment" ? "Check-out" : "Returnare"}</h3>
            <dl className="booking-detail-facts">
              <div><dt>Data</dt><dd>{formatAt(booking.returnAt)}</dd></div>
              {showCounter && <div><dt>{counter.label}</dt><dd>{booking.returnKm ?? "—"} {counter.unit}</dd></div>}
              {showFuel && <div><dt>Combustibil</dt><dd>{booking.returnFuel ?? "—"}%</dd></div>}
              <div><dt>Locație</dt><dd>{booking.returnLocation || "—"}</dd></div>
              <div><dt>Observații</dt><dd>{booking.returnNotes || "—"}</dd></div>
            </dl>
          </>
        )}

        <AuditLogPanel compact entityType="booking" entityId={booking.id} title="Istoric modificări" />
      </div>

      {stage === "pickup" && (
        <div className="vehicle-detail-box booking-detail-form">
          <h3>{kind === "apartment" ? "Date check-in" : "Date predare"}</h3>
          {!pickupDue && (
            <p className="muted-note">
              Predarea devine disponibilă când sosește data de început a rezervării ({booking.start}).
            </p>
          )}
          <div className="grid">
            {showCounter && (
              <label>{counter.label} la predare
                <input type="number" min="0" max={counter.max} required={kind === "vehicle"} value={pickupForm.km} onChange={(e) => onPickupFormChange({ km: e.target.value })} />
                {carMileageKnown && <small>Preluat automat din fișa resursei — poți corecta valoarea.</small>}
              </label>
            )}
            {showFuel && (
              <label>Combustibil la predare (%)
                <input type="number" min="0" max="100" value={pickupForm.fuel} onChange={(e) => onPickupFormChange({ fuel: e.target.value })} />
              </label>
            )}
            <label>Locație predare
              <input type="text" maxLength={200} value={pickupForm.location} onChange={(e) => onPickupFormChange({ location: e.target.value })} />
            </label>
            <label>Data și ora efectivă
              <input type="datetime-local" value={effectiveAt} onChange={(e) => onEffectiveAtChange(e.target.value)} />
            </label>
          </div>
          <label>Observații despre {what}
            <textarea maxLength={1000} value={pickupForm.notes} onChange={(e) => onPickupFormChange({ notes: e.target.value })} />
          </label>
        </div>
      )}

      {stage === "return" && (
        <div className="vehicle-detail-box booking-detail-form">
          <h3>{kind === "apartment" ? "Date check-out" : "Date returnare"}</h3>
          <div className="grid">
            {showCounter && (
              <label>{counter.label} la returnare
                <input type="number" min={booking.pickupKm || 0} max={counter.max} required={kind === "vehicle"} value={returnForm.km} onChange={(e) => onReturnFormChange({ km: e.target.value })} />
                <small>Diferență: {returnForm.km && booking.pickupKm != null ? Math.max(0, Number(returnForm.km) - booking.pickupKm) : 0} {counter.unit} · devine noua valoare din fișa resursei</small>
              </label>
            )}
            {showFuel && (
              <label>Combustibil la returnare (%)
                <input type="number" min="0" max="100" value={returnForm.fuel} onChange={(e) => onReturnFormChange({ fuel: e.target.value })} />
                <small>Diferență: {booking.pickupFuel != null && returnForm.fuel ? Number(returnForm.fuel) - booking.pickupFuel : 0}%</small>
              </label>
            )}
            <label>Locație returnare
              <input type="text" maxLength={200} value={returnForm.location} onChange={(e) => onReturnFormChange({ location: e.target.value })} />
            </label>
            <label>Data și ora efectivă
              <input type="datetime-local" value={effectiveAt} onChange={(e) => onEffectiveAtChange(e.target.value)} />
            </label>
          </div>
          <label>Observații și daune
            <textarea maxLength={1000} value={returnForm.notes} onChange={(e) => onReturnFormChange({ notes: e.target.value })} />
          </label>
        </div>
      )}

      {stage === "settle" && (
        <div className="vehicle-detail-box booking-detail-form">
          <h3>Decontare</h3>
          <p className="muted-note">
            Resursa a fost returnată. Apasă „Finalizează închirierea” pentru a încheia contractul.
          </p>
        </div>
      )}
    </div>
  );
}
