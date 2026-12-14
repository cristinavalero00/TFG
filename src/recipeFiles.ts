import { brand, recipePDF, docName } from "./documents";
import {
  blank,
  check,
  costs,
  fields,
  ingredient,
  keys,
  match,
  numbers,
  units,
  type Recipe,
} from "./recipes";
import { resources, fileName } from "./model";
import Papa from "papaparse";
const title = "Mise en Place · Ficha técnica";
const header = [
  "Ingrediente",
  "Cantidad",
  "Unidad",
  "Precio compra (€)",
  "Representación",
  "Coste (€)",
  "Cantidad / ración",
  "% coste",
  "Cantidad aproximada",
  "Precio orientativo",
];
function download(r: Recipe, b: Blob, ext: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = fileName(r.name || "Plantilla") + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function output(r: Recipe, format: string, economic = false) {
  if (format === "JSON")
    return download(r, new Blob([JSON.stringify(r)]), "json");
  if (format === "PDF") return recipePDF(r, economic);
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  const s = book.addWorksheet(docName(economic), {
    pageSetup: {
      paperSize: 9,
      orientation: economic ? "landscape" : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: "1:1",
    },
    views: [{ showGridLines: false }],
  });
  s.columns = (
    economic
      ? [30, 18, 14, 22, 18, 16, 20, 14, 22, 22]
      : [34, 18, 14, 22, 22, 23]
  ).map((width) => ({ width }));
  const last = economic ? "J" : "F";
  s.addRow(["Mise en Place · " + docName(economic)]);
  s.mergeCells("A1:" + last + "1");
  s.getRow(1).height = 44;
  s.addImage(book.addImage({ base64: await brand(), extension: "png" }), {
    // Equal EMU offsets preserve the square logo independently of column widths.
    tl: {
      nativeCol: 0,
      nativeRow: 0,
      nativeColOff: 110000,
      nativeRowOff: 110000,
    },
    br: {
      nativeCol: 0,
      nativeRow: 0,
      nativeColOff: 450000,
      nativeRowOff: 450000,
    },
  } as import("exceljs").ImageRange);
  keys.forEach((k, i) => {
    const skip = economic
      ? [
          "steps",
          "instructions",
          "allergens",
          "guide",
          "dish",
          "prep",
          "cook",
          "temp",
          "weight",
        ].includes(k)
      : ["pvp", "tax"].includes(k);
    const row = s.addRow(
      skip
        ? [null]
        : [
            fields[k] + (r.auto?.[k] ? " ~" : ""),
            numbers.includes(k) && r[k] ? +r[k] : r[k],
          ],
    );
    if (skip) {
      row.hidden = true;
      return;
    }
    s.mergeCells(
      "B" + (i + 2) + ":" + (economic ? "F" : i < 10 ? "D" : "F") + (i + 2),
    );
    row.getCell(2).alignment = { wrapText: true, vertical: "middle" };
    row.height = Math.min(
      395,
      Math.max(
        22,
        r[k]
          .split("\n")
          .reduce(
            (n, line) => n + Math.max(1, Math.ceil(line.length / 50)),
            0,
          ) * 17,
      ),
    );
  });
  if (!economic && r.image)
    s.addImage(
      book.addImage({
        base64: r.image,
        extension: r.image.startsWith("data:image/png") ? "png" : "jpeg",
      }),
      "E2:F10",
    );
  s.addRow([
    economic
      ? "~ Valores orientativos. Precio por kg, litro o unidad. El margen solo descuenta ingredientes."
      : "~ Estimaciones orientativas. Comprueba los pesos y rendimientos antes del servicio.",
  ]);
  s.mergeCells("A19:" + last + "19");
  s.addRow(
    economic
      ? header
      : [
          "Ingrediente",
          "Cantidad",
          "Unidad",
          "Cantidad / ración",
          "Representación",
          "Cantidad aproximada",
        ],
  );
  const end = 20 + Math.max(20, r.rows.length),
    c = costs(r);
  for (let i = 21; i <= end; i++) {
    const a = r.rows[i - 21] || ingredient();
    const row = s.addRow([
      a.name || null,
      a.qty ? +a.qty : "",
      a.unit,
      ...(economic ? [a.price ? +a.price : "", a.kind] : [null, a.kind]),
    ]);
    if (economic && a.priceEstimate)
      row.getCell(10).value = "Aprox. " + a.price;
    if (a.estimate)
      row.getCell(economic ? 9 : 6).value = "Aprox. " + a.qty + " " + a.unit;
    row.getCell(3).dataValidation = {
      type: "list",
      formulae: ['"' + units.join(",") + '"'],
    };
    if (economic)
      row.getCell(6).value = {
        formula:
          "IF(OR(A" +
          i +
          '="",COUNT(B' +
          i +
          ",D" +
          i +
          ')<2),"",B' +
          i +
          "*D" +
          i +
          "/IF(OR(C" +
          i +
          '="g",C' +
          i +
          '="ml"),1000,1))',
        result: c.parts[i - 21] ?? "",
      };
    row.getCell(economic ? 7 : 4).value = {
      formula: "IFERROR(IF(B" + i + '="","",B' + i + '/B7),"")',
      result: a.qty ? +a.qty / +r.servings : "",
    };
    if (!economic) continue;
    row.getCell(8).value = {
      formula: "IFERROR(F" + i + "/B" + (end + 1) + ',"")',
      result:
        c.total && c.parts[i - 21] != null
          ? Number(c.parts[i - 21]) / c.total
          : "",
    };
    row.getCell(8).numFmt = "0.00%";
  }
  const n = end + 1;
  const sums: [string, string, number | null][] = [
    [
      "Coste ingredientes",
      "IF(AND(COUNT(F21:F" +
        end +
        ")>0,COUNT(F21:F" +
        end +
        ")=COUNTA(A21:A" +
        end +
        ")),SUM(F21:F" +
        end +
        '),"")',
      c.total,
    ],
    ["Coste por ración", "IFERROR(B" + n + '/B7,"")', c.portion],
    ["Venta neta por ración", 'IF(COUNT(B12:B13)=2,B12/(1+B13/100),"")', c.net],
    [
      "Margen por ración",
      "IFERROR(B" + (n + 2) + "-B" + (n + 1) + ',"")',
      c.margin,
    ],
    [
      "Coste sobre venta (%)",
      "IFERROR(100*B" + (n + 1) + "/B" + (n + 2) + ',"")',
      c.percent,
    ],
  ];
  if (economic)
    sums.forEach(([label, formula, value]) =>
      s.addRow([label, { formula, result: value ?? "" }]),
    );
  s.eachRow((row, i) => {
    const head = i === 1 || i === 20;
    row.height = row.height || 22;
    row.eachCell((cell) => {
      cell.font = {
        name: i === 1 ? "Georgia" : "Calibri",
        size: i === 1 ? 17 : 11,
        bold: head || cell.col === "A",
        color: { argb: head ? "FFFFFFFF" : "FF30321D" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: head ? "FF34371E" : i % 2 ? "FFFAF5EA" : "FFF1ECE0" },
      };
      if (i === 1)
        cell.alignment = { horizontal: "left", indent: 6, vertical: "middle" };
      if (i === 20) cell.alignment = { wrapText: true, vertical: "middle" };
      if (cell.formula) cell.numFmt = cell.col === "H" ? "0.00%" : "0.00";
      if (
        economic &&
        ((i >= 21 && i <= end && ["D", "F"].includes(String(cell.col))) ||
          (i === 12 && cell.col === "B") ||
          (i > end && i < end + 5 && cell.col === "B"))
      )
        cell.numFmt = '0.00 "€"';
      if (economic && i === end + 5 && cell.col === "B")
        cell.numFmt = '0.00 "%"';
    });
  });
  s.getRow(20).height = 34;
  if (economic) s.getColumn(5).hidden = true;
  s.getColumn(economic ? 9 : 6).hidden = false;
  if (economic) s.getRow(end + 1).height = 30;
  download(
    { ...r, name: (r.name || "Plantilla") + "-" + docName(economic) },
    new Blob([await book.xlsx.writeBuffer()]),
    "xlsx",
  );
}
export const money = (n: number | null) =>
  n === null
    ? "Pendiente"
    : n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const value = (v: unknown) => String(v ?? "").trim();
function numeric(v: unknown) {
  return value(v).replace(",", ".");
}
export class Mapping extends Error {
  constructor(
    public header: string[],
    public columns: number[],
    public apply: (cols: number[]) => Recipe,
  ) {
    super("Relaciona las columnas");
  }
}
export async function readRecipe(f: File) {
  if (f.size > 5000000) throw Error("El archivo supera 5 MB.");
  const r = blank();
  r.name = f.name.replace(/\.[^.]*$/, "");
  const rows: unknown[][] = [];
  if (/\.json$/i.test(f.name)) {
    const j = JSON.parse(await f.text());
    if (!Array.isArray(j?.rows)) throw Error("Ficha JSON no válida.");
    keys.forEach((k) => {
      r[k] = value(j[k]);
    });
    if (
      typeof j.image === "string" &&
      /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(j.image)
    )
      r.image = j.image;
    for (const a of j.rows)
      rows.push([
        a.name,
        a.qty,
        a.unit,
        a.price,
        a.kind,
        a.estimate ? "Aprox. " + a.qty + " " + a.unit : "",
        a.priceEstimate ? "Aprox. " + a.price : "",
      ]);
  } else {
    let table: string[][] = [];
    if (/\.xlsx$/i.test(f.name)) {
      const { Workbook } = await import("exceljs");
      const book = new Workbook();
      await book.xlsx.load(await f.arrayBuffer());
      const s = book.worksheets[0];
      if (!s || s.rowCount > 1000)
        throw Error("Revisa la primera hoja (máximo 1000 filas).");
      s.eachRow((row, i) => {
        table[i - 1] = Array.from({ length: 16 }, (_, j) =>
          value(row.getCell(j + 1).text),
        );
      });
      if (
        table[0]?.[0] === title ||
        table[0]?.[0] === "Mise en Place · Escandallo"
      ) {
        keys.forEach((k, i) => {
          r[k] = table[i + 1]?.[1] || "";
        });
        const img = s.getImages().find((a) => a.range.tl.nativeRow > 0);
        if (img) {
          const image = book.getImage(+img.imageId);
          if (image?.buffer && ["jpeg", "png"].includes(image.extension)) {
            const bytes = new Uint8Array(image.buffer);
            let binary = "";
            for (const b of bytes) binary += String.fromCharCode(b);
            r.image =
              "data:image/" + image.extension + ";base64," + btoa(binary);
          }
        }
      } else if (
        table[0]?.[0]?.includes("Mise en Place") &&
        table[9]?.[0] === "Ingrediente"
      ) {
        for (const [k, i, j] of [
          ["name", 2, 1],
          ["category", 2, 6],
          ["restaurant", 3, 1],
          ["servings", 3, 6],
          ["weight", 4, 6],
          ["prep", 5, 1],
          ["cook", 5, 6],
          ["temp", 6, 1],
          ["pvp", 6, 6],
          ["steps", 7, 1],
        ] as const)
          r[k] = table[i]?.[j] || "";
        if (table[7]?.[6]) r.tax = String(+table[7][6] * 100);
        table = table.slice(0, 30);
      }
    } else if (/\.csv$/i.test(f.name)) {
      const csv = Papa.parse<string[]>(await f.text(), {
        skipEmptyLines: "greedy",
      });
      if (csv.errors.length)
        throw Error("Revisa las columnas y separadores del CSV.");
      table = csv.data;
    } else throw Error("Usa Excel (.xlsx), CSV o JSON.");
    let start = table.findIndex((a) =>
      a?.some((v) => /^ingredientes?$/i.test(v.trim())),
    );
    if (start < 0)
      start = table.findIndex((a) => a?.filter(Boolean).length >= 2);
    if (start < 0) throw Error("No se encuentran las columnas de la ficha.");
    const cols = [
      /^ingredientes?$/i,
      /^cantidad/i,
      /^unidad/i,
      /^(precio|coste unit)/i,
      /^representación/i,
      /^cantidad aproximada$/i,
      /^precio orientativo$/i,
    ].map((re) => table[start].findIndex((x) => re.test(x.trim())));
    function useColumns(selected: number[]) {
      if (selected[0] < 0)
        throw Error("Selecciona la columna de ingredientes.");
      const chosen = selected.filter((i) => i >= 0);
      if (new Set(chosen).size !== chosen.length)
        throw Error("Utiliza una columna distinta para cada campo.");
      const result: unknown[][] = [];
      for (const a of table.slice(start + 1)) {
        if (!a || !a[selected[0]]) continue;
        if (a[0] === "Coste ingredientes") break;
        result.push(selected.map((i) => a[i]));
      }
      return loadRows(r, result);
    }
    if (cols.slice(0, table[0]?.[0] === title ? 3 : 4).includes(-1))
      throw new Mapping(table[start], cols, useColumns);
    return useColumns(cols);
  }
  return loadRows(r, rows);
}
function loadRows(r: Recipe, rows: unknown[][]) {
  if (rows.length > 200) throw Error("Máximo 200 ingredientes.");
  r.rows = rows.map(([name, q, u, p, k, source, priceSource]) => ({
    priceEstimate: priceSource === "Aprox. " + p,
    ...(source === "Aprox. " + q + " " + u && +numeric(q) > 0 && +r.servings > 0
      ? { estimate: +numeric(q) / +r.servings }
      : {}),
    name: value(name),
    qty: numeric(q),
    unit: value(u).toLowerCase() || "g",
    price: numeric(p),
    kind:
      k === "omit" || resources.some((a) => a.kind === k)
        ? String(k)
        : match(value(name)),
  }));
  check(r);
  return r;
}
