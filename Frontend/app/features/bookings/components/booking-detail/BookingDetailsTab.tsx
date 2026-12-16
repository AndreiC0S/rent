import { money, statuses, type Booking } from "@/shared/api";
import { AuditLogPanel } from "@/shared/ui/AuditLogPanel";
import type { HandoverForm, Stage } from "../BookingContractDetail";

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
  return (
    <div className="vehicle-detail-general booking-detail-general">
      <div className="vehicle-detail-main">
        <h3>Perioadă &amp; preț</h3>
        <dl className="booking-detail-facts">
          <div><dt>Perioadă</dt><dd>{booking.start} {booking.pickupTime} — {booking.finish} {booking.returnTime}</dd></div>
          <div><dt>Preț total</dt><dd>{money(booking.amount)}</dd></div>
          <div><dt>Status</dt><dd><span className={`status status-${booking.status}`}>{statuses[booking.status] || booking.status}</span></dd></div>
        </dl>

        {booking.pickupAt && (
          <>
            <h3>Predare</h3>
            <dl className="booking-detail-facts">
              <div><dt>Data</dt><dd>{formatAt(booking.pickupAt)}</dd></div>
              <div><dt>Kilometraj</dt><dd>{booking.pickupKm ?? "—"} km</dd></div>
              <div><dt>Combustibil</dt><dd>{booking.pickupFuel ?? "—"}%</dd></div>
              <div><dt>Locație</dt><dd>{booking.pickupLocation || "—"}</dd></div>
              <div><dt>Observații</dt><dd>{booking.pickupNotes || "—"}</dd></div>
            </dl>
          </>
        )}
        {booking.returnAt && (
          <>
            <h3>Returnare</h3>
            <dl className="booking-detail-facts">
              <div><dt>Data</dt><dd>{formatAt(booking.returnAt)}</dd></div>
              <div><dt>Kilometraj</dt><dd>{booking.returnKm ?? "—"} km</dd></div>
              <div><dt>Combustibil</dt><dd>{booking.returnFuel ?? "—"}%</dd></div>
              <div><dt>Locație</dt><dd>{booking.returnLocation || "—"}</dd></div>
              <div><dt>Observații</dt><dd>{booking.returnNotes || "—"}</dd></div>
            </dl>
          </>
        )}

        <AuditLogPanel compact entityType="booking" entityId={booking.id} title="Istoric modificări" />
      </div>

      {stage === "pickup" && (
        <div className="vehicle-detail-box booking-detail-form">
          <h3>Date predare</h3>
          {!pickupDue && (
            <p className="muted-note">
              Predarea devine disponibilă când sosește data de început a rezervării ({booking.start}).
            </p>
          )}
          <div className="grid">
            <label>Kilometraj la predare
              <input type="number" min="0" max="5000000" value={pickupForm.km} onChange={(e) => onPickupFormChange({ km: e.target.value })} />
              {carMileageKnown && <small>Preluat automat din kilometrajul vehiculului — poți corecta valoarea.</small>}
            </label>
            <label>Combustibil la predare (%)
              <input type="number" min="0" max="100" value={pickupForm.fuel} onChange={(e) => onPickupFormChange({ fuel: e.target.value })} />
            </label>
            <label>Locație preluare vehicul
              <input type="text" maxLength={200} value={pickupForm.location} onChange={(e) => onPickupFormChange({ location: e.target.value })} />
            </label>
            <label>Data și ora efectivă
              <input type="datetime-local" value={effectiveAt} onChange={(e) => onEffectiveAtChange(e.target.value)} />
            </label>
          </div>
          <label>Observații despre vehicul
            <textarea maxLength={1000} value={pickupForm.notes} onChange={(e) => onPickupFormChange({ notes: e.target.value })} />
          </label>
        </div>
      )}

      {stage === "return" && (
        <div className="vehicle-detail-box booking-detail-form">
          <h3>Date returnare</h3>
          <div className="grid">
            <label>Kilometraj la returnare
              <input type="number" min={booking.pickupKm || 0} max="5000000" value={returnForm.km} onChange={(e) => onReturnFormChange({ km: e.target.value })} />
              <small>Diferență: {returnForm.km && booking.pickupKm != null ? Math.max(0, Number(returnForm.km) - booking.pickupKm) : 0} km · va deveni noul kilometraj al vehiculului</small>
            </label>
            <label>Combustibil la returnare (%)
              <input type="number" min="0" max="100" value={returnForm.fuel} onChange={(e) => onReturnFormChange({ fuel: e.target.value })} />
              <small>Diferență: {booking.pickupFuel != null && returnForm.fuel ? Number(returnForm.fuel) - booking.pickupFuel : 0}%</small>
            </label>
            <label>Locație predare vehicul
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
            Vehiculul a fost returnat. Apasă „Finalizează închirierea” pentru a încheia contractul.
          </p>
        </div>
      )}
    </div>
  );
}
