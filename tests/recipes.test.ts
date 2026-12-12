import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  ingredient,
  check,
  costs,
  fromPlate,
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
