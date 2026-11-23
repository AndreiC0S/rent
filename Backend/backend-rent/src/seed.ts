import "reflect-metadata";
import { DataSource } from "typeorm";
import { BookingHandover } from "./entities/booking-handover.entity";
import { BookingRecord } from "./entities/booking-record.entity";
import { Booking } from "./entities/booking.entity";
import { CarProfile } from "./entities/car-profile.entity";
import { Car } from "./entities/car.entity";

try {
  process.loadEnvFile(".env");
} catch {}

const vehicles = [
  ["Dacia", "Duster", "Journey", "SUV", "Benzină", "Manuală", 5, 150],
  ["Dacia", "Logan", "Expression", "Sedan", "Benzină", "Manuală", 5, 105],
  ["Renault", "Clio", "Techno", "Hatchback", "Benzină", "Automată", 5, 135],
  ["Renault", "Captur", "Evolution", "SUV", "Hibrid", "Automată", 5, 180],
  ["Volkswagen", "Golf", "Life", "Hatchback", "Motorină", "Automată", 5, 195],
  ["Volkswagen", "Passat", "Business", "Break", "Motorină", "Automată", 5, 240],
  ["Skoda", "Octavia", "Style", "Sedan", "Motorină", "Automată", 5, 225],
  ["Skoda", "Kodiaq", "Sportline", "SUV", "Motorină", "Automată", 7, 320],
  ["Toyota", "Corolla", "Dynamic", "Sedan", "Hibrid", "Automată", 5, 210],
  ["Toyota", "RAV4", "Luxury", "SUV", "Hibrid", "Automată", 5, 340],
  ["Ford", "Focus", "Titanium", "Hatchback", "Benzină", "Manuală", 5, 175],
  ["Ford", "Kuga", "ST-Line", "SUV", "Hibrid", "Automată", 5, 295],
  ["Hyundai", "i30", "Premium", "Hatchback", "Benzină", "Automată", 5, 170],
  ["Hyundai", "Tucson", "Style", "SUV", "Hibrid", "Automată", 5, 310],
  ["Kia", "Ceed", "Urban", "Hatchback", "Benzină", "Manuală", 5, 165],
  ["Kia", "Sportage", "GT-Line", "SUV", "Hibrid", "Automată", 5, 305],
  ["BMW", "Seria 3", "Business", "Sedan", "Motorină", "Automată", 5, 390],
  ["Mercedes-Benz", "Clasa C", "Avantgarde", "Sedan", "Motorină", "Automată", 5, 420],
  ["Audi", "A4", "Advanced", "Sedan", "Motorină", "Automată", 5, 400],
  ["Peugeot", "3008", "Allure", "SUV", "Hibrid", "Automată", 5, 280],
] as const;

const future = (days: number) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

async function seed() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");

  const dataSource = new DataSource({
    type: "mysql",
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_DATABASE,
    ssl:
      process.env.DB_SSL === "true"
        ? { rejectUnauthorized: true }
        : undefined,
    entities: [Car, CarProfile, Booking, BookingRecord, BookingHandover],
    synchronize: true,
    charset: "utf8mb4",
  });

  await dataSource.initialize();
  const carRepo = dataSource.getRepository(Car);
  const profileRepo = dataSource.getRepository(CarProfile);

  try {
    for (const [index, vehicle] of vehicles.entries()) {
      const [make, model, trim, body, fuel, transmission, seats, rate] = vehicle;
      const plate = `B${String(101 + index).padStart(3, "0")}RAC`;
      const docs = JSON.stringify({
        rca: future(90 + index * 7),
        casco: future(150 + index * 5),
        itp: future(210 + index * 8),
        rovinieta: future(60 + index * 6),
        revizie: future(45 + index * 4),
      });
      let car = await carRepo.findOne({ where: { plate } });
      if (car) {
        Object.assign(car, {
          make,
          model,
          rate: rate * 100,
          state: index === 7 ? "service" : "ready",
          docs,
        });
      } else {
        car = carRepo.create({
          make,
          model,
          plate,
          rate: rate * 100,
          state: index === 7 ? "service" : "ready",
          docs,
        });
      }
      car = await carRepo.save(car);

      const details = {
        trim,
        body,
        fuel,
        transmission,
        seats,
        doors: index % 4 === 0 ? 3 : 5,
        year: 2021 + (index % 5),
        mileage: 18000 + index * 4300,
        power: 100 + (index % 8) * 15,
        displacement: fuel === "Hibrid" ? 1798 : index % 3 === 0 ? 1199 : 1498,
        color: ["Alb", "Negru", "Gri", "Albastru", "Roșu"][index % 5],
        drive: index === 7 || index === 9 ? "Integrală" : "Față",
        vin: `WVWZZZ1JZ3W${String(index + 1).padStart(6, "0")}`,
        firstRegistration: `${2021 + (index % 5)}-0${1 + (index % 8)}-15`,
        registrationCertificate: `TALON-RAC-${String(index + 1).padStart(4, "0")}`,
        civ: `CIV-RAC-${String(index + 1).padStart(5, "0")}`,
        equipment: [
          "Climatizare automată, Bluetooth, senzori parcare, cruise control",
          "Navigație, cameră marșarier, Android Auto, Apple CarPlay",
          "Scaune încălzite, faruri LED, asistență bandă, frânare automată",
          "Climatizare, keyless entry, senzori ploaie și lumină, pilot automat adaptiv",
        ][index % 4],
      };

      let profile = await profileRepo.findOne({ where: { vehicleId: car.id } });
      if (!profile) profile = profileRepo.create({ vehicleId: car.id });
      profile.vin = details.vin;
      profile.year = details.year;
      profile.firstRegistration = details.firstRegistration;
      profile.registrationCertificate = details.registrationCertificate;
      profile.civ = details.civ;
      profile.trim = details.trim;
      profile.color = details.color;
      profile.body = details.body;
      profile.fuel = details.fuel;
      profile.transmission = details.transmission;
      profile.drive = details.drive;
      profile.displacement = details.displacement;
      profile.power = details.power;
      profile.seats = details.seats;
      profile.doors = details.doors;
      profile.mileage = details.mileage;
      profile.equipment = details.equipment;
      await profileRepo.save(profile);
    }
    console.log(
      `Seeder finalizat: ${vehicles.length} vehicule disponibile în baza de date.`,
    );
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((error) => {
  console.error("Seeder eșuat:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});