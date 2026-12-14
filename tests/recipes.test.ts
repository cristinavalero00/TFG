import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  ingredient,
  check,
  costs,
  fromPlate,
  editRow,
  estimated,
  scaleEstimates,
  layouts,
  suggest,
} from "../src/recipes.ts";
import { isProject, newProject, newItem } from "../src/model.ts";

test("Las cantidades permanecen pendientes hasta introducir el precio real", () => {
  const r = blank();
  r.rows = [ingredient("Sal")];
  assert.equal(costs(r).total, null);
  r.rows[0].qty = "10";
  assert.equal(costs(r).total, null);
  r.rows[0].price = "0";
  assert.equal(costs(r).total, 0);
});
test("Escandallo por peso, volumen y piezas con IVA incluido", () => {
  const r = {
    ...blank(),
    servings: "2",
    tax: "10",
    pvp: "11",
    rows: [
      { ...ingredient("Tofu"), qty: "500", price: "4" },
      { ...ingredient("Aceite"), qty: "100", unit: "ml", price: "10" },
      { ...ingredient("Huevo"), qty: "2", price: "0.50", unit: "ud" },
    ],
  };
  assert.deepEqual(costs(r), {
    total: 4,
    parts: [2, 1, 1],
    portion: 2,
    net: 10,
    margin: 8,
    percent: 20,
  });
});
test("Se conserva la receta al añadir ingredientes visibles", () => {
  const p = newProject();
  p.items = [
    newItem("carrot"),
    newItem("carrot"),
    { ...newItem("tofu"), hidden: true },
  ];
  const r = fromPlate(p);
  assert.equal(r.rows.length, 1);
  r.rows[0].qty = "130";
  r.rows.push(ingredient("Sal"));
  p.items[2].hidden = false;
  const updated = fromPlate(p, r);
  assert.equal(updated.rows.length, 3);
  assert.equal(updated.rows[0].qty, "130");
  assert.equal(r.rows.length, 2);
});
test("Las propuestas son proyectos independientes y respetan las filas excluidas", () => {
  const r = {
    ...blank(),
    name: "Plato",
    rows: [
      ingredient("Tofu"),
      ingredient("Pepino"),
      ingredient("Otro"),
      ingredient("Sal", "omit"),
    ],
  };
  const ids = new Set();
  for (const layout of layouts) {
    const p = suggest(r, layout);
    assert.ok(isProject(p));
    ids.add(p.id);
    assert.deepEqual(
      p.items.map((i) => i.kind),
      ["tofu", "cucumber", "circle"],
    );
  }
  assert.equal(ids.size, 4);
});
test("Se rechazan raciones y cantidades inválidas", () => {
  const r = { ...blank(), name: "Prueba" };
  for (const servings of ["0", "-1", "1.2"])
    assert.throws(() => check({ ...r, servings }));
  assert.throws(() =>
    check({ ...r, rows: [{ ...ingredient("Sal"), qty: "-3" }] }),
  );
});
test("Suma piezas visibles y adapta las estimaciones sin modificar la cantidad corregida", () => {
  const p = newProject();
  p.items = [
    newItem("salmon"),
    newItem("dot"),
    newItem("dot"),
    { ...newItem("salmon"), hidden: true },
  ];
  const r = fromPlate(p);
  assert.equal(r.rows[0].qty, "150");
  assert.equal(r.rows[1].unit, "ml");
  assert.equal(r.rows[1].qty, "2");
  r.rows[0] = editRow(r.rows[0], { qty: "123" });
  r.servings = "3";
  r.rows = scaleEstimates(r.rows, r.servings);
  assert.deepEqual(
    r.rows.map((x) => x.qty),
    ["123", "6"],
  );
  p.items[1].width *= 4;
  assert.deepEqual(
    fromPlate(p, r).rows.map((x) => x.qty),
    ["123", "9"],
  );
});
test("Las estimaciones de compra y venta respetan el precio y el IVA corregidos", () => {
  const p = newProject();
  p.items = [newItem("salmon"), newItem("dot")];
  const r = fromPlate(p);
  assert.equal(r.rows[0].price, "19");
  assert.equal(r.rows[1].price, "8");
  assert.equal(r.tax, "10");
  assert.equal(r.pvp, "10.48");
  const edited = estimated(r, {
    tax: "4",
    pvp: "15",
    rows: [editRow(r.rows[0], { price: "17" })],
  });
  const refreshed = fromPlate(p, edited);
  assert.equal(refreshed.pvp, "15");
  assert.equal(refreshed.tax, "4");
  assert.equal(refreshed.rows[0].price, "17");
  assert.equal(refreshed.rows[0].priceEstimate, false);
});
