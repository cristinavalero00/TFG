import { itemDepth } from "./composition.ts";
import {
  newProject,
  newItem,
  resources,
  plates,
  uid,
  type Project,
} from "./model.ts";
export const units = [
  "g",
  "kg",
  "ml",
  "l",
  "ud",
  "pieza",
  "cucharada",
  "cucharadita",
  "c/s",
];
export const fields = {
  name: "Plato",
  restaurant: "Restaurante",
  chef: "Chef",
  category: "Categoría",
  date: "Fecha",
  servings: "Raciones",
  weight: "Peso servido (g/ración)",
  prep: "Preparación (min)",
  cook: "Cocción (min)",
  temp: "Servicio (°C)",
  pvp: "PVP por ración (€)",
  tax: "IVA (%)",
  dish: "Vajilla",
  guide: "Composición",
  allergens: "Alérgenos",
  steps: "Elaboración",
  instructions: "Presentación",
};
export type Key = keyof typeof fields;
export const keys = Object.keys(fields) as Key[];
export const numbers: Key[] = [
  "servings",
  "weight",
  "prep",
  "cook",
  "temp",
  "pvp",
  "tax",
];
export function ingredient(name = "", kind = "") {
  return { name, kind, qty: "", unit: "g", price: "" };
}
export type Row = ReturnType<typeof ingredient> & {
  estimate?: number;
  manual?: boolean;
};
export function editRow(row: Row, patch: Partial<Row>): Row {
  const next = { ...row, ...patch };
  if ("qty" in patch || "unit" in patch || "name" in patch) {
    delete next.estimate;
    next.manual = true;
  }
  return next;
}
export function scaleEstimates(rows: Row[], servings: string) {
  if (!Number.isInteger(+servings) || +servings < 1) return rows;
  return rows.map((a) =>
    a.estimate
      ? { ...a, qty: String(Math.round(a.estimate * +servings * 10) / 10) }
      : a,
  );
}
// Culinary starting portions for the catalogue's default shapes, per visible piece.
// The illustration has no calibrated density. Scale gently with its relative volume.
const portions: Record<string, number> = {
  zucchini: 15,
  carrot: 18,
  broccoli: 25,
  sprout: 2,
  tomato: 15,
  asparagus: 20,
  salmon: 150,
  protein: 150,
  scallop: 30,
  mushroom: 20,
  quenelle: 45,
  flower: 0.5,
  dot: 1,
  stroke: 5,
  base: 30,
  line: 2,
  circle: 10,
  potato: 35,
  beet: 15,
  cucumber: 8,
  pea: 0.3,
  olive: 5,
  blueberry: 2,
  tofu: 25,
  cheese: 15,
};
function perPiece(i: Project["items"][number]) {
  const resource = resources.find((v) => v.kind === i.kind)!;
  const factor =
    ((((i.width / resource.width) * (i.depth ?? itemDepth(i))) /
      itemDepth(resource)) *
      i.thickness) /
    resource.thickness;
  return (
    (portions[i.kind] ?? 10) * Math.max(0.1, Math.min(5, Math.sqrt(factor)))
  );
}

export function blank() {
  const values = Object.fromEntries(keys.map((k) => [k, ""])) as Record<
    Key,
    string
  >;
  return {
    ...values,
    id: uid(),
    projectId: "",
    date: new Date().toISOString().slice(0, 10),
    servings: "1",
    rows: [] as Row[],
    image: "",
  };
}
export type Recipe = ReturnType<typeof blank>;
const norm = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export const match = (s: string) =>
  resources.find((r) => norm(r.name) === norm(s))?.kind || "";
export function fromPlate(p: Project, old?: Recipe) {
  const r = old ? structuredClone(old) : blank();
  r.projectId = p.id;
  if (!old) r.name = p.name;
  r.dish = plates.find((d) => d.id === p.plate)?.name || "";
  for (const a of r.rows) {
    if (
      a.estimate &&
      +a.qty !== Math.round(a.estimate * +r.servings * 10) / 10
    ) {
      delete a.estimate;
      a.manual = true;
    }
  }
  const sums = new Map<string, number>();
  for (const i of p.items) {
    if (i.hidden) continue;
    const key = norm(i.name);
    sums.set(key, (sums.get(key) ?? 0) + perPiece(i));
    if (!r.rows.some((a) => norm(a.name) === key)) {
      const a = ingredient(i.name, i.kind);
      if (["dot", "stroke", "base", "line"].includes(i.kind)) a.unit = "ml";
      r.rows.push(a);
    }
  }
  r.rows = r.rows.filter((a) => !a.estimate || sums.has(norm(a.name)));
  for (const a of r.rows) {
    const sum = sums.get(norm(a.name));
    if (!sum || a.manual || (!a.estimate && a.qty !== "") || a.kind === "omit")
      continue;
    if (!["g", "ml"].includes(a.unit)) continue;
    a.estimate = Math.max(0.1, Math.round(sum * 10) / 10);
  }
  r.rows = scaleEstimates(r.rows, r.servings);
  return r;
}
export function check(r: Recipe) {
  if (r.rows.length > 200) throw Error("La ficha admite hasta 200 filas.");
  if (!r.name.trim()) throw Error("Indica el nombre del plato.");
  if (!Number.isInteger(+r.servings) || +r.servings < 1)
    throw Error("Indica al menos una ración entera.");
  for (const k of numbers)
    if (!Number.isFinite(+r[k]) || (k !== "temp" && +r[k] < 0) || +r.tax > 100)
      throw Error("Revisa los valores numéricos y el IVA (0–100).");
  for (const a of r.rows)
    if (
      !a.name.trim() ||
      !units.includes(a.unit) ||
      ![a.qty, a.price].every((v) => Number.isFinite(+v) && +v >= 0)
    )
      throw Error(
        "Revisa los nombres, unidades, cantidades y precios de los ingredientes.",
      );
}
export function costs(r: Recipe) {
  const parts = r.rows.map((a) =>
    a.qty.trim() && a.price.trim()
      ? (+a.qty * +a.price) / (["g", "ml"].includes(a.unit) ? 1000 : 1)
      : null,
  );
  const total =
    parts.length && parts.every((x) => x !== null)
      ? parts.reduce<number>((s, x) => s + Number(x), 0)
      : null;
  const portion =
    total !== null && +r.servings > 0 ? total / +r.servings : null;
  const net = r.pvp && r.tax ? +r.pvp / (1 + +r.tax / 100) : null;
  return {
    parts,
    total,
    portion,
    net,
    margin: net !== null && portion !== null ? net - portion : null,
    percent: net && portion !== null ? (100 * portion) / net : null,
  };
}
export const layouts = ["triangular", "asymmetric", "horizontal", "symmetric"];
export function suggest(r: Recipe, mode: string) {
  const p = newProject();
  p.name = r.name;
  p.plate = plates.find((d) => d.name === r.dish)?.id || "round";
  if (p.plate === "slate") p.plateColor = "#454740";
  const rows = r.rows.filter((a) => a.kind !== "omit");
  const n = rows.length;
  p.items = rows.map((row, i) => {
    const angle = (i * 2 * Math.PI) / n - Math.PI / 2;
    let x = 72 * Math.cos(angle),
      z = 72 * Math.sin(angle);
    if (n === 1) x = z = 0;
    else if (mode === "triangular") {
      const group = i % 3,
        offset = Math.floor(i / 3) * 2.4;
      x = [0, -52, 52][group] + Math.cos(offset) * Math.sqrt((i / 3) | 0) * 18;
      z = [-54, 36, 36][group] + Math.sin(offset) * Math.sqrt((i / 3) | 0) * 18;
    } else if (mode === "horizontal") {
      const cols = Math.min(6, n),
        count = Math.min(cols, n - Math.floor(i / cols) * cols);
      x = ((i % cols) - (count - 1) / 2) * Math.min(58, 164 / (cols - 1));
      z = (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * 36;
    } else if (mode === "asymmetric") {
      x = i ? 38 + Math.cos(angle) * 36 : -48;
      z = i ? Math.sin(angle) * 62 : 10;
    }
    const length = Math.hypot(x, z);
    if (length > 88) {
      x *= 88 / length;
      z *= 88 / length;
    }
    const a = newItem(row.kind || match(row.name) || "circle", x, z);
    const scale = Math.min(1, (n > 6 ? 28 : 58) / a.width);
    return {
      ...a,
      name: row.name,
      width: a.width * scale,
      depth: Math.max(2, a.depth! * scale),
    };
  });
  return p;
}
export const storage = "mise-en-place.recipes.v1";
export function read(): Recipe[] {
  const data = JSON.parse(localStorage.getItem(storage) ?? "[]");
  if (!Array.isArray(data)) throw Error();
  for (const r of data) check(r);
  return data;
}
export function linkedRecipe(id: string) {
  try {
    return read().find((r) => r.projectId === id);
  } catch {
    return undefined;
  }
}
