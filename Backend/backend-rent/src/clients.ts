import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import type { EntityManager } from "typeorm";
import { field, type Actor } from "./domain";

type ClientRow = { id: number; name: string };
type InsertResult = { insertId: number };

export async function bookingClient(
  manager: EntityManager,
  user: Actor,
  clientId: unknown,
  customer: unknown,
) {
  if (user.permissions.includes("clients.view") && clientId != null && clientId !== "") {
    const id = Number(clientId);
    if (!Number.isSafeInteger(id) || id < 1) throw new BadRequestException("Client invalid.");
    const rows = (await manager.query(
      "SELECT id,name FROM rental_clients WHERE id=? LOCK IN SHARE MODE",
      [id],
    )) as ClientRow[];
    const client = rows[0];
    if (!client) throw new NotFoundException("Client inexistent.");
    return client;
  }
  if (user.permissions.includes("clients.write") && customer) {
    if (typeof customer !== "object") throw new BadRequestException("Completează datele clientului.");
    const data = customer as Record<string, unknown>;
    const surname = field(data.surname, "Nume", 120),
      givenName = field(data.givenName, "Prenume", 120);
    const phone = field(data.phone, "Număr de telefon", 40);
    if (!/^\+?[0-9 ()-]{7,20}$/.test(phone)) throw new BadRequestException("Număr de telefon invalid.");
    const identifier = field(data.identifier, "CNP", 13);
    if (!/^\d{13}$/.test(identifier)) throw new BadRequestException("CNP-ul trebuie să aibă 13 cifre.");
    const county = field(data.county, "Județ", 120),
      city = field(data.city, "Oraș", 120),
      street = field(data.street, "Stradă și număr", 254);
    const existing = (await manager.query(
      "SELECT client_id FROM client_profiles WHERE identifier=? LOCK IN SHARE MODE",
      [identifier],
    )) as Array<{ client_id: number }>;
    if (existing[0]) throw new ConflictException("Există deja un client cu acest CNP.");
    const name = `${surname} ${givenName}`;
    const saved = (await manager.query("INSERT INTO rental_clients(name,phone) VALUES(?,?)", [
      name,
      phone,
    ])) as InsertResult;
    await manager.query(
      `INSERT INTO client_profiles(client_id,kind,surname,given_name,identifier,county,city,street)
      VALUES(?,'individual',?,?,?,?,?,?)`,
      [saved.insertId, surname, givenName, identifier, county, city, street],
    );
    return { id: saved.insertId, name };
  }
  await manager.query(
    `INSERT INTO rental_clients(account_id,name,email) VALUES(?,?,?)
    ON DUPLICATE KEY UPDATE account_id=account_id`,
    [user.id, user.email, user.email],
  );
  const clients = (await manager.query(
    "SELECT id,name FROM rental_clients WHERE account_id=? FOR UPDATE",
    [user.id],
  )) as ClientRow[];
  const client = clients[0];
  if (!client) throw new NotFoundException("Client inexistent.");
  return client;
}