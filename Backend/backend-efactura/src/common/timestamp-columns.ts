// MySQL respinge o coloană datetime(3) cu valorile implicite CURRENT_TIMESTAMP(6) ale TypeORM
// (ER_INVALID_DEFAULT / ER_INVALID_ON_UPDATE), așa că precizăm explicit aceeași precizie.
export const UPDATED_AT_COLUMN = {
  name: "updated_at",
  type: "datetime",
  precision: 3,
  default: () => "CURRENT_TIMESTAMP(3)",
  onUpdate: "CURRENT_TIMESTAMP(3)",
} as const;

export const CREATED_AT_COLUMN = {
  name: "created_at",
  type: "datetime",
  precision: 3,
  default: () => "CURRENT_TIMESTAMP(3)",
} as const;
