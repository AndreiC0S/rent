import { useState } from "react";
import {
  currencies,
  docs,
  kindDocs,
  kindLabels,
  kindStateLabels,
  unitLabels,
  type AttributeSpec,
  type Car,
  type ResourceKind,
} from "@/shared/api";
import { deleteVehicleImage, uploadVehicleImage, vehicleImageUrl } from "../api";
import { useResourceMeta } from "../hooks";
import { Plate } from "./Plate";
import { VehicleFields, detailValues } from "./VehicleFields";
import { useCompanyFeatures } from "@/features/company/features";

const MAX_PHOTOS = 3;
const defaultUnit: Record<ResourceKind, string> = { vehicle: "day", apartment: "night", equipment: "day" };

function AttributeInput({ name, spec, value }: { name: string; spec: AttributeSpec; value: unknown }) {
  if (spec.type === "bool")
    return (
      <label className="checkbox-label">
        <input type="checkbox" name={name} defaultChecked={value === true} />
        {spec.label}
      </label>
    );
  return (
    <label>
      {spec.label}
      <input
        name={name}
        type={spec.type === "int" ? "number" : spec.type === "time" ? "time" : "text"}
        min={spec.type === "int" ? spec.min : undefined}
        max={spec.type === "int" ? spec.max : undefined}
        step={spec.type === "int" ? 1 : undefined}
        maxLength={spec.type === "text" ? spec.max : undefined}
        defaultValue={value == null ? "" : String(value)}
      />
    </label>
  );
}

export function VehicleForm({
  car,
  save,
  close,
}: {
  car?: Car;
  save: (b: Record<string, unknown>) => Promise<void>;
  close: () => void;
}) {
  const { meta, locations } = useResourceMeta();
  const companyFeatures = useCompanyFeatures();
  const [kind, setKind] = useState<ResourceKind>(car?.kind ?? companyFeatures.enabledKinds[0]);
  const [images, setImages] = useState<string[]>(car?.images ?? []);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const attributeSpecs = Object.entries(meta?.attributes[kind] ?? {});
  const docKeys = meta?.docs[kind] ?? kindDocs[kind] ?? [];
  const states = kindStateLabels[kind];

  async function addPhoto(file: File | undefined) {
    if (!file || images.length >= MAX_PHOTOS) return;
    setPhotoBusy(true);
    setPhotoError("");
    try {
      const { key } = await uploadVehicleImage(file);
      setImages((current) => [...current, key]);
    } catch {
      setPhotoError("Încarcă o imagine JPEG, PNG sau WEBP de maximum 5MB.");
    } finally {
      setPhotoBusy(false);
    }
  }

  function removePhoto(key: string) {
    setImages((current) => current.filter((k) => k !== key));
    void deleteVehicleImage(key).catch(() => {});
  }

  return (
    <form
      className="panel vehicle-form"
      onInvalidCapture={(event) => {
        const section = (event.target as HTMLElement).closest("details");
        if (section) section.open = true;
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const b = Object.fromEntries(data) as Record<string, string>;
        const attributes = Object.fromEntries(
          attributeSpecs.map(([key, spec]) => [
            key,
            spec.type === "bool" ? data.get(`attr_${key}`) === "on" : (b[`attr_${key}`] ?? ""),
          ]),
        );
        await save({
          kind,
          name: b.name || undefined,
          make: b.make || undefined,
          model: b.model || undefined,
          plate: kind === "vehicle" ? b.plate : undefined,
          rate: Number(b.rate),
          rateUnit: b.rateUnit,
          currency: b.currency,
          vatRate: Number(b.vatRate),
          pricesIncludeVat: data.get("pricesIncludeVat") === "on",
          locationId: b.locationId ? Number(b.locationId) : null,
          state: b.state,
          active: data.get("active") === "on",
          details: kind === "vehicle" ? detailValues(data) : undefined,
          attributes: kind === "vehicle" ? undefined : attributes,
          docs: Object.fromEntries(docKeys.map((k) => [k, b[`doc_${k}`] || null])),
          images,
        });
      }}
    >
      <div className="vehicle-form-header">
        <button type="button" className="secondary vehicle-detail-back" onClick={close} aria-label="Înapoi">
          ← Înapoi
        </button>
        <h2>
          {car ? `Editează: ${car.name}` : `Adaugă ${kindLabels[kind].toLowerCase()}`}
          {car?.plate && <Plate value={car.plate} />}
        </h2>
      </div>
      <details className="field-group" open>
        <summary>Informații de bază</summary>
        <div className="grid">
          {companyFeatures.multiKind && !car && (
            <label>
              Tip resursă
              <select value={kind} onChange={(e) => setKind(e.target.value as ResourceKind)}>
                {companyFeatures.kindSingular.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === "vehicle" ? (
            <>
              <label>
                Marcă
                <input name="make" required maxLength={120} defaultValue={car?.make ?? ""} />
              </label>
              <label>
                Model
                <input name="model" required maxLength={120} defaultValue={car?.model ?? ""} />
              </label>
              <label>
                Înmatriculare
                <input name="plate" required maxLength={15} defaultValue={car?.plate ?? ""} />
              </label>
            </>
          ) : (
            <>
              <label>
                Denumire
                <input
                  name="name"
                  required
                  maxLength={160}
                  placeholder={kind === "apartment" ? "ex. Studio Centru Vechi" : "ex. Miniexcavator 1,8 t"}
                  defaultValue={car?.name ?? ""}
                />
              </label>
              {kind === "equipment" && (
                <>
                  <label>
                    Producător
                    <input name="make" maxLength={120} defaultValue={car?.make ?? ""} />
                  </label>
                  <label>
                    Model
                    <input name="model" maxLength={120} defaultValue={car?.model ?? ""} />
                  </label>
                </>
              )}
            </>
          )}
          <label>
            Locație
            <select name="locationId" defaultValue={car?.locationId ?? ""}>
              <option value="">Fără locație</option>
              {locations
                .filter((l) => l.active || l.id === car?.locationId)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Stare
            <select name="state" defaultValue={car?.state || "ready"}>
              {Object.entries(states).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="active" defaultChecked={car?.active ?? true} />
            Activă (poate fi rezervată)
          </label>
        </div>
        <p className="field-group-subhead">Tarif de bază</p>
        <div className="grid">
          <label>
            Preț
            <input name="rate" type="number" min=".01" step=".01" required defaultValue={car?.rate ?? ""} />
          </label>
          <label>
            Pe
            <select name="rateUnit" key={`unit-${kind}`} defaultValue={car?.rateUnit ?? defaultUnit[kind]}>
              {Object.entries(unitLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Valută
            <select name="currency" defaultValue={car?.currency ?? "RON"}>
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Cotă TVA (%)
            <input name="vatRate" type="number" min="0" max="100" step="1" defaultValue={car?.vatRate ?? 21} />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="pricesIncludeVat" defaultChecked={car?.pricesIncludeVat ?? true} />
            Prețul include TVA
          </label>
        </div>
        <p className="field-group-subhead">Fotografii ({images.length}/{MAX_PHOTOS})</p>
        <div className="vehicle-photo-grid">
          {images.map((key) => (
            <div className="vehicle-photo" key={key}>
              <img src={vehicleImageUrl(key)} alt="Fotografie" />
              <button type="button" className="secondary" onClick={() => removePhoto(key)}>
                Șterge
              </button>
            </div>
          ))}
          {images.length < MAX_PHOTOS && (
            <label className="vehicle-photo-add">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={photoBusy}
                onChange={(event) => {
                  void addPhoto(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <span>{photoBusy ? "Se încarcă…" : "+ Adaugă fotografie"}</span>
            </label>
          )}
        </div>
        {photoError && <p role="alert">{photoError}</p>}
      </details>
      {kind === "vehicle" ? (
        <VehicleFields car={car} />
      ) : (
        attributeSpecs.length > 0 && (
          <details className="field-group" open>
            <summary>{kind === "apartment" ? "Detalii apartament" : "Detalii utilaj"}</summary>
            <div className="grid" key={`attrs-${kind}`}>
              {attributeSpecs.map(([key, spec]) => (
                <AttributeInput key={key} name={`attr_${key}`} spec={spec} value={car?.attributes?.[key]} />
              ))}
            </div>
          </details>
        )
      )}
      {docKeys.length > 0 && (
        <details className="field-group">
          <summary>Termene de expirare</summary>
          <div className="grid" key={`docs-${kind}`}>
            {docKeys.map((k) => (
              <label key={k}>
                {docs[k] ?? k}
                <input type="date" name={`doc_${k}`} defaultValue={car?.docs[k] || ""} />
              </label>
            ))}
          </div>
        </details>
      )}
      <div className="actions">
        <button>Salvează modificările</button>
        <button type="button" className="secondary" onClick={close}>
          Anulează
        </button>
      </div>
    </form>
  );
}
