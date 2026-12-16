import { BadRequestException } from "@nestjs/common";
import { randomBytes, scryptSync } from "node:crypto";

/** Același format ca în backend-auth (`salt:hash`), ca login-ul să poată verifica parola. */
export function passwordHash(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}

export function validPassword(value: unknown): string {
  if (typeof value !== "string" || value.length < 8 || value.length > 128)
    throw new BadRequestException(
      "Alege o parolă între 8 și 128 de caractere.",
    );
  return value;
}
