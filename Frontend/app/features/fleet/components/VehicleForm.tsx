import { useState } from "react";
import { docs, type Car } from "@/shared/api";
import { deleteVehicleImage, uploadVehicleImage, vehicleImageUrl } from "../api";
import { Plate } from "./Plate";
import { VehicleFields, detailValues } from "./VehicleFields";

const MAX_PHOTOS = 3;

export function VehicleForm({
  car,
  save,
  close,
}: {
  car?: Car;
  save: (b: Record<string, unknown>) => Promise<void>;
  close: () => void;
}) {
  const [images, setImages] = useState<string[]>(car?.images ?? []);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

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
        const b = Object.fromEntries(data);
        await save({
          make: b.make,
          model: b.model,
          plate: b.plate,
          rate: b.rate,
          state: b.state,
          details: detailValues(data),
          docs: Object.fromEntries(Object.keys(docs).map((k) => [k, b[k]])),
          images,
        });
      }}
    >
      <div className="vehicle-form-header">
        <button type="button" className="secondary vehicle-detail-back" onClick={close} aria-label="Înapoi">
          ← Înapoi
        </button>
        <h2>
          {car ? "Editează vehiculul" : "Adaugă un vehicul"}
          {car && <Plate value={car.plate} />}
        </h2>
      </div>
      <details className="field-group" open>
        <summary>Informații de bază</summary>
        <div className="grid">
          {(
            [
              ["make", "Marcă"],
              ["model", "Model"],
              ["plate", "Înmatriculare"],
              ["rate", "Tarif zilnic (RON)"],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                name={k}
                type={k === "rate" ? "number" : "text"}
                min=".01"
                step=".01"
                required
                defaultValue={String(car?.[k as keyof Car] ?? "")}
              />
            </label>
          ))}
          <label>
            Stare
            <select name="state" defaultValue={car?.state || "ready"}>
              <option value="ready">În flotă</option>
              <option value="service">În service</option>
              <option value="inspection">Necesită verificare</option>
            </select>
          </label>
        </div>
        <p className="field-group-subhead">Fotografii ({images.length}/{MAX_PHOTOS})</p>
        <div className="vehicle-photo-grid">
          {images.map((key) => (
            <div className="vehicle-photo" key={key}>
              <img src={vehicleImageUrl(key)} alt="Fotografie vehicul" />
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
      <VehicleFields car={car} />
      <details className="field-group">
        <summary>Termene de expirare</summary>
        <div className="grid">
          {Object.entries(docs).map(([k, v]) => (
            <label key={k}>
              {v}
              <input type="date" name={k} defaultValue={car?.docs[k] || ""} />
            </label>
          ))}
        </div>
      </details>
      <div className="actions">
        <button>Salvează modificările</button>
        <button type="button" className="secondary" onClick={close}>
          Anulează
        </button>
      </div>
    </form>
  );
}
