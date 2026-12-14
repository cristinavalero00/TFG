import { basis, costs, fields, type Key, type Recipe } from "./recipes";
import { fileName } from "./model";

export const docName = (economic: boolean) =>
  economic ? "Escandallo" : "Ficha técnica";
export const quantity = (a: Recipe["rows"][number]) =>
  (a.estimate ? "~ " : "") + (a.qty.replace(".", ",") || "—") + " " + a.unit;
const number = (n: number | null) =>
  n === null
    ? "—"
    : n.toLocaleString("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
const euros = (n: number | null) => number(n) + (n === null ? "" : " €");
export async function brand() {
  const img = new Image();
  img.src = "/favicon.svg";
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 120;
  canvas.getContext("2d")!.drawImage(img, 0, 0, 120, 120);
  return canvas.toDataURL("image/png");
}
export async function recipePDF(r: Recipe, economic: boolean) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ compress: true });
  const mark = await brand();
  for (const [file, name] of [
    ["PublicSans-Regular", "Public"],
    ["PublicSans-Semibold", "Strong"],
    ["DMSerifDisplay-Regular", "Serif"],
  ]) {
    const res = await fetch("/fonts/" + file + ".ttf");
    if (!res.ok) throw Error("No se pudo cargar la tipografía.");
    const blob = await res.blob();
    const font = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    doc.addFileToVFS(file + ".ttf", font);
    doc.addFont(file + ".ttf", name, "normal");
  }
  const ink = "#30321d",
    accent = "#a34023",
    muted = "#656458";
  const font = (size = 10, face = "Public", color = ink) =>
    doc.setFont(face, "normal").setFontSize(size).setTextColor(color);
  let y = 0;
  function page() {
    if (y) doc.addPage();
    doc.addImage(mark, "PNG", 16, 13, 9, 9);
    font(17, "Serif").text("Mise en Place", 28, 20);
    font(10, "Strong", accent).text(docName(economic).toUpperCase(), 194, 19, {
      align: "right",
    });
    doc.setDrawColor("#dcd6c8").line(16, 26, 194, 26);
    y = 36;
  }
  function ensure(h: number) {
    if (y + h > 275) page();
  }
  function paragraph(text: string, width = 176, size = 10, face = "Public") {
    const lines: string[] = font(size, face).splitTextToSize(text, width);
    for (const line of lines) {
      ensure(size * 0.55);
      font(size, face).text(line, 16, y);
      y += size * 0.5;
    }
    y += 3;
  }
  function heading(t: string) {
    ensure(17);
    font(12, "Strong", accent).text(t, 16, y);
    y += 7;
  }
  page();
  paragraph(r.name, 175, 21, "Serif");
  paragraph(
    [
      r.restaurant,
      r.chef,
      r.category,
      r.date,
      r.servings + (r.servings === "1" ? " ración" : " raciones"),
    ]
      .filter(Boolean)
      .join("   /   "),
    175,
    9,
  );
  const c = costs(r);
  const show = (k: Key) =>
    r[k] ? (r.auto?.[k] ? "~ " : "") + r[k].replace(".", ",") : "—";
  if (economic) {
    const boxes = [
      ["Ingredientes", euros(c.total)],
      ["Coste / ración", euros(c.portion)],
      ["Venta neta / ración", euros(c.net)],
      ["Margen / ración", euros(c.margin)],
    ];
    ensure(39);
    boxes.forEach(([label, v], i) => {
      const x = 16 + i * 45;
      doc.setFillColor("#f6f2e9").roundedRect(x, y, 43, 20, 1, 1, "F");
      font(8, "Strong", muted).text(label, x + 3, y + 6);
      font(13, "Serif").text(v, x + 3, y + 15, { maxWidth: 38 });
    });
    y += 29;
    paragraph(
      "PVP por ración " +
        show("pvp") +
        " €     /     IVA " +
        show("tax") +
        " %     /     Coste sobre venta neta " +
        number(c.percent) +
        " %",
      176,
      9,
    );
  } else {
    ensure(64);
    const start = y;
    if (r.image)
      doc.addImage(
        r.image,
        r.image.startsWith("data:image/png") ? "PNG" : "JPEG",
        137,
        y - 2,
        55,
        55,
      );
    for (const k of [
      "dish",
      "guide",
      "weight",
      "prep",
      "cook",
      "temp",
    ] as Key[]) {
      font(9, "Strong", muted).text(fields[k], 16, y + 4);
      font(10).text((r.auto?.[k] ? "~ " : "") + (r[k] || "—"), 70, y + 4, {
        maxWidth: 64,
      });
      y += 8;
    }
    y = start + 61;
  }
  const xs = economic ? [18, 95, 137, 164, 192] : [18, 140, 192];
  const heads = economic
    ? ["Ingrediente", "Cantidad", "Precio de compra", "Coste", "% coste"]
    : ["Ingrediente", "Cantidad total", "Por ración"];
  function tableHeader() {
    doc.setFillColor(ink).rect(16, y - 5, 178, 8, "F");
    heads.forEach((s, i) =>
      font(8, "Strong", "#ffffff").text(s, xs[i], y, {
        align: i ? "right" : "left",
      }),
    );
    y += 9;
  }
  ensure(19);
  tableHeader();
  r.rows.forEach((a, i) => {
    const values = economic
      ? [
          a.name,
          quantity(a),
          (a.priceEstimate ? "~ " : "") +
            (a.price ? euros(+a.price) + "/" + basis(a.unit) : "—"),
          euros(c.parts[i]),
          c.total ? number((100 * Number(c.parts[i])) / c.total) + " %" : "—",
        ]
      : [
          a.name,
          quantity(a),
          a.qty
            ? (a.estimate ? "~ " : "") +
              (+a.qty / +r.servings).toLocaleString("es-ES") +
              " " +
              a.unit
            : "—",
        ];
    const lines: string[] = font(9).splitTextToSize(a.name, economic ? 43 : 78);
    if (y + lines.length * 5 > 274) {
      page();
      tableHeader();
    }
    if (i % 2 === 0)
      doc
        .setFillColor("#f8f6f1")
        .rect(16, y - 5, 178, lines.length * 5 + 3, "F");
    font(9).text(lines, 18, y);
    values
      .slice(1)
      .forEach((s, j) =>
        font(8.5).text(s, xs[j + 1], y, {
          align: "right",
          maxWidth: xs[j + 1] - xs[j] - (j ? 3 : economic ? 46 : 81),
        }),
      );
    y += lines.length * 5 + 3;
  });
  y += 5;
  paragraph(
    economic
      ? "~ Estimación orientativa. Verifica los precios de compra y el IVA. El margen solo descuenta ingredientes, sin personal ni gastos generales."
      : "~ Cantidad orientativa. Comprueba los pesos y rendimientos antes del servicio.",
    176,
    9,
  );
  if (!economic)
    for (const k of ["steps", "instructions", "allergens"] as Key[]) {
      heading(fields[k]);
      paragraph(r[k] || "Pendiente de completar");
    }
  const count = doc.getNumberOfPages();
  for (let n = 1; n <= count; n++) {
    doc.setPage(n);
    doc.setDrawColor("#ded7c9").line(16, 281, 194, 281);
    font(8, "Public", muted)
      .text("Mise en Place    /    " + docName(economic), 16, 287)
      .text(n + " / " + count, 194, 287, { align: "right" });
  }
  doc.save(fileName(r.name) + "-" + fileName(docName(economic)) + ".pdf");
}
