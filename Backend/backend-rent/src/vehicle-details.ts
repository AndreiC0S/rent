import { BadRequestException } from "@nestjs/common";
import { field, isoDay } from "./domain";

const numericFields: Record<string, [string, number, number]> = {
  year: ["Anul fabricației", 1886, new Date().getFullYear() + 1],
  mileage: ["Kilometraj", 0, 9999999],
  displacement: ["Cilindree", 1, 20000],
  power: ["Putere", 1, 5000],
  seats: ["Număr de locuri", 1, 99],
  doors: ["Număr de uși", 1, 10],
};
const textFields: Record<string, string> = {
  trim: "Versiune / echipare", color: "Culoare", body: "Caroserie",
  fuel: "Combustibil", transmission: "Cutie de viteze", drive: "Tracțiune",
  registrationCertificate: "Serie talon", civ: "Serie CIV", equipment: "Dotări",
};

export function vehicleDetails(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new BadRequestException("Fișă vehicul invalidă.");
  const details: Record<string, string | number | null> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(textFields,key) && !Object.hasOwn(numericFields,key) && key !== "vin" && key !== "firstRegistration") continue;
    if (value === null || value === "") { details[key] = null; continue; }
    if (Object.hasOwn(numericFields,key)) {
      const [label,min,max] = numericFields[key];
      const n = typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value)) ? Number(value) : NaN;
      if (!Number.isSafeInteger(n) || n < min || n > max)
        throw new BadRequestException(label + " trebuie să fie un număr întreg între " + min + " și " + max + ".");
      details[key] = n;
    } else if (key === "vin") {
      const vin = field(value,"Serie șasiu",17).toUpperCase();
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) throw new BadRequestException("VIN trebuie să conțină 17 caractere valide.");
      details.vin = vin;
    } else if (key === "firstRegistration") {
      details[key] = isoDay(value);
    } else {
      details[key] = field(value,textFields[key],key === "equipment" ? 1000 : 120);
    }
  }
  return details;
}
