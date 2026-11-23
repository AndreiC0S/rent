// MySQL rejects a datetime(3) column paired with TypeORM's default
// CURRENT_TIMESTAMP(6) default/onUpdate clauses (ER_INVALID_DEFAULT /
// ER_INVALID_ON_UPDATE). Reuse these so every timestamp column keeps
// matching precision.
export const CREATED_AT_COLUMN = {
  name: "created_at",
  type: "datetime",
  precision: 3,
  default: () => "CURRENT_TIMESTAMP(3)",
} as const;

export const UPDATED_AT_COLUMN = {
  name: "updated_at",
  type: "datetime",
  precision: 3,
  default: () => "CURRENT_TIMESTAMP(3)",
  onUpdate: "CURRENT_TIMESTAMP(3)",
} as const;
