import type { Car } from "@/shared/api";

type VehicleField = {
  key: string;
  label: string;
  options?: string[];
  min?: number;
  max?: number;
  type?: "date" | "number" | "text";
};
const groups: { title: string; fields: VehicleField[] }[] = [
  {
    title: "Identificare",
    fields: [
      { key: "vin", label: "Serie șasiu (VIN)" },
      {
        key: "year",
        label: "An fabricație",
        type: "number",
        min: 1886,
        max: new Date().getFullYear() + 1,
      },
      { key: "firstRegistration", label: "Prima înmatriculare", type: "date" },
      { key: "registrationCertificate", label: "Serie talon" },
      { key: "civ", label: "Serie carte de identitate (CIV)" },
      { key: "trim", label: "Versiune / echipare" },
      { key: "color", label: "Culoare" },
    ],
  },
  {
    title: "Specificații tehnice",
    fields: [
      {
        key: "body",
        label: "Caroserie",
        options: [
          "Hatchback",
          "Sedan",
          "Break",
          "SUV",
          "Crossover",
          "Coupé",
          "Cabriolet",
          "Monovolum",
          "Microbuz",
          "Utilitară",
          "Pickup",
          "Altele",
        ],
      },
      {
        key: "fuel",
        label: "Combustibil",
        options: [
          "Benzină",
          "Motorină",
          "Hibrid",
          "Hibrid plug-in",
          "Electric",
          "GPL",
          "GNC",
          "Hidrogen",
          "Altele",
        ],
      },
      {
        key: "transmission",
        label: "Cutie de viteze",
        options: ["Manuală", "Automată", "Semiautomată"],
      },
      {
        key: "drive",
        label: "Tracțiune",
        options: ["Față", "Spate", "Integrală"],
      },
      {
        key: "displacement",
        label: "Cilindree (cm³)",
        type: "number",
        min: 1,
        max: 20000,
      },
      { key: "power", label: "Putere (CP)", type: "number", min: 1, max: 5000 },
      { key: "seats", label: "Număr de locuri", type: "number", min: 1, max: 99 },
      { key: "doors", label: "Număr de uși", type: "number", min: 1, max: 10 },
    ],
  },
  {
    title: "Exploatare și dotări",
    fields: [
      {
        key: "mileage",
        label: "Kilometraj (km)",
        type: "number",
        min: 0,
        max: 9999999,
      },
      { key: "equipment", label: "Dotări și accesorii" },
    ],
  },
];

export function detailValues(data: FormData) {
  return Object.fromEntries(
    groups.flatMap((group) =>
      group.fields.map(({ key }) => [key, data.get(key)]),
    ),
  );
}

export function VehicleFields({ car }: { car?: Car }) {
  return groups.map(({ title, fields }) => (
    <details className="field-group" key={title}>
      <summary>{title}</summary>
      <div className="grid">
        {fields.map(({ key, label, options, type, min, max }) => {
          const value = car?.details?.[key] ?? "";
          return (
            <label key={key}>
              {label}
              {options ? (
                <select name={key} defaultValue={value}>
                  <option value="">Selectează</option>
                  {options.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                  {value && !options.includes(String(value)) ? (
                    <option>{value}</option>
                  ) : null}
                </select>
              ) : (
                <input
                  name={key}
                  type={type || "text"}
                  defaultValue={value}
                  min={min}
                  max={max}
                  step={type === "number" ? 1 : undefined}
                  pattern={
                    key === "vin" ? "[A-HJ-NPR-Za-hj-npr-z0-9]{17}" : undefined
                  }
                  maxLength={
                    key === "vin" ? 17 : key === "equipment" ? 1000 : 120
                  }
                />
              )}
            </label>
          );
        })}
      </div>
    </details>
  ));
}

export function VehicleSpecs({ car }: { car: Car }) {
  const entries = groups
    .flatMap((group) => group.fields)
    .filter(({ key }) => car.details?.[key] != null);
  if (!entries.length) return null;
  return (
    <details>
      <summary>Fișă vehicul</summary>
      <dl className="vehicle-specs">
        {entries.map(({ key, label }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{car.details?.[key]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
