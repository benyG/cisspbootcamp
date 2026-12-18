/**
 * The few Draft 2020-12 keywords product-action-account.v1 uses, checked by
 * hand (no JSON Schema library in this project). An unknown keyword throws:
 * a contract that grows is never half checked.
 */

type Schema = Record<string, unknown>;
const IGNORED = new Set(["$schema", "$id", "$defs", "title", "description"]);

const typeOf = (v: unknown): string => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);

export function schemaProblems(root: Schema, value: unknown, schema: Schema = root, at = "$"): string[] {
  const out: string[] = [];
  const sub = (s: unknown, v: unknown, path: string) => schemaProblems(root, v, s as Schema, path);
  const props = typeOf(value) === "object" ? (value as Record<string, unknown>) : null;
  for (const [keyword, rule] of Object.entries(schema)) {
    if (IGNORED.has(keyword)) continue;
    switch (keyword) {
      case "$ref":
        out.push(...sub((root.$defs as Record<string, Schema>)[String(rule).replace("#/$defs/", "")], value, at));
        break;
      case "const":
        if (value !== rule) out.push(`${at}: const`);
        break;
      case "enum":
        if (!(rule as unknown[]).includes(value)) out.push(`${at}: enum`);
        break;
      case "type": {
        const wanted = Array.isArray(rule) ? (rule as string[]) : [String(rule)];
        const type = typeOf(value);
        if (!wanted.includes(type) && !(type === "integer" && wanted.includes("number"))) out.push(`${at}: type ${type}`);
        break;
      }
      case "pattern":
        if (typeof value === "string" && !new RegExp(String(rule)).test(value)) out.push(`${at}: pattern`);
        break;
      case "maxLength":
        if (typeof value === "string" && [...value].length > Number(rule)) out.push(`${at}: maxLength`);
        break;
      case "minimum":
        if (typeof value === "number" && value < Number(rule)) out.push(`${at}: minimum`);
        break;
      case "maxItems":
        if (Array.isArray(value) && value.length > Number(rule)) out.push(`${at}: maxItems`);
        break;
      case "items":
        if (Array.isArray(value)) value.forEach((v, i) => out.push(...sub(rule, v, `${at}[${i}]`)));
        break;
      case "required":
        if (props) for (const key of rule as string[]) if (!(key in props)) out.push(`${at}.${key}: required`);
        break;
      case "properties":
        if (props) for (const [key, s] of Object.entries(rule as Schema)) if (key in props) out.push(...sub(s, props[key], `${at}.${key}`));
        break;
      case "additionalProperties":
        if (props && rule === false) for (const key of Object.keys(props)) if (!(key in ((schema.properties as Schema) ?? {}))) out.push(`${at}.${key}: additional`);
        break;
      case "oneOf":
        if ((rule as Schema[]).filter((s) => sub(s, value, at).length === 0).length !== 1) out.push(`${at}: oneOf`);
        break;
      default:
        throw new Error(`Mot-clé JSON Schema non géré : ${keyword}`);
    }
  }
  return out;
}
