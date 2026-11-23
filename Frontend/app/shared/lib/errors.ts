export const err = (e: unknown) =>
  e instanceof Error ? e.message : "Operațiunea a eșuat.";
