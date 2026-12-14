import { z } from "zod";

/**
 * Fits a model's structured answer to the limits of its zod schema before validation.
 *
 * The JSON schema given to Claude (structured outputs) cannot carry maxLength,
 * maxItems or numeric bounds, so a valid but long answer (a diagnosis of 1 600
 * characters, a 21st plan item) used to fail the whole paid call with
 * « Réponse illisible ». Here strings are cut at their max (ending with « … »),
 * arrays keep their first max items and integers are rounded and clamped.
 * Anything else (a wrong enum, a missing field) is left as is for zod to refuse.
 */
export function fitToSchema(schema: z.ZodTypeAny, value: unknown): unknown {
  const def = schema._def as { typeName?: string } & Record<string, unknown>;
  switch (def.typeName) {
    case z.ZodFirstPartyTypeKind.ZodOptional:
    case z.ZodFirstPartyTypeKind.ZodNullable:
      return value === undefined || value === null ? value : fitToSchema(def.innerType as z.ZodTypeAny, value);
    case z.ZodFirstPartyTypeKind.ZodDefault:
      return value === undefined ? value : fitToSchema(def.innerType as z.ZodTypeAny, value);
    case z.ZodFirstPartyTypeKind.ZodEffects:
      return fitToSchema(def.schema as z.ZodTypeAny, value);
    case z.ZodFirstPartyTypeKind.ZodObject: {
      if (!value || typeof value !== "object" || Array.isArray(value)) return value;
      const shape = (schema as z.AnyZodObject).shape as Record<string, z.ZodTypeAny>;
      const out: Record<string, unknown> = { ...(value as Record<string, unknown>) };
      for (const [k, s] of Object.entries(shape)) if (k in out) out[k] = fitToSchema(s, out[k]);
      return out;
    }
    case z.ZodFirstPartyTypeKind.ZodArray: {
      if (!Array.isArray(value)) return value;
      const max = (def.maxLength as { value: number } | null)?.value;
      const kept = max === undefined ? value : value.slice(0, max);
      return kept.map((v) => fitToSchema(def.type as z.ZodTypeAny, v));
    }
    case z.ZodFirstPartyTypeKind.ZodString: {
      if (typeof value !== "string") return value;
      const max = (def.checks as Array<{ kind: string; value?: number }>).find((c) => c.kind === "max")?.value;
      if (max === undefined || value.length <= max) return value;
      return max > 1 ? `${value.slice(0, max - 1).trimEnd()}…` : value.slice(0, max);
    }
    case z.ZodFirstPartyTypeKind.ZodNumber: {
      if (typeof value !== "number" || !Number.isFinite(value)) return value;
      const checks = def.checks as Array<{ kind: string; value?: number; inclusive?: boolean }>;
      let n = checks.some((c) => c.kind === "int") ? Math.round(value) : value;
      for (const c of checks) {
        if (c.kind === "min" && c.inclusive !== false && c.value !== undefined && n < c.value) n = c.value;
        if (c.kind === "max" && c.inclusive !== false && c.value !== undefined && n > c.value) n = c.value;
      }
      return n;
    }
    default:
      return value;
  }
}

/** Where a structured answer failed, without its content: « plan.3.kind: invalid_enum_value ». */
export function issuePaths(error: z.ZodError, limit = 5): string {
  return error.issues.slice(0, limit).map((i) => `${i.path.join(".") || "(racine)"}: ${i.code}`).join(" ; ");
}
