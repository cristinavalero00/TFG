import { useEffect, useRef, useState } from "react";
import { X, BookOpen, Plus, Upload } from "lucide-react";
import {
  blank,
  editRow,
  estimated,
  check,
  costs,
  fields,
  keys,
  numbers,
  ingredient,
  units,
  fromPlate,
  match,
  layouts,
  suggest,
  type Recipe,
  type Row,
} from "./recipes";
import { money, output, readRecipe, Mapping } from "./recipeFiles";
import { uid, resources, plates, guides, type Project } from "./model";
import { read, storage } from "./recipes";
export default function RecipeBook({
  project,
  projects,
  guide,
  capture,
  close,
  create,
  protect,
}: {
  project?: Project;
  protect: () => Promise<boolean>;
  projects: Project[];
  guide: string;
  capture: () => string;
  close: () => void;
  create: (p: Project, guide: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<Recipe[]>([]),
    [r, set] = useState<Recipe | null>(null),
    [tab, show] = useState(0),
    [msg, say] = useState(""),
    [query, search] = useState(""),
    [category, filter] = useState(""),
    [dirty, mark] = useState(false),
    [busy, wait] = useState(false);
  const [mapping, map] = useState<Mapping | null>(null);
  const [cols, assign] = useState<number[]>([]);
  function preview(a: Recipe) {
    map(null);
    edit(a, true);
    show(1);
    say("Importación provisional. Revisa los datos antes de guardar.");
  }
  function photo(url: string, a: Recipe) {
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 420;
      c.getContext("2d")!.drawImage(img, 0, 0, 420, 420);
      const image = c.toDataURL("image/jpeg", 0.85);
      set((prev) =>
        prev?.id === a.id && prev.projectId === a.projectId
          ? { ...prev, image }
          : prev,
      );
    };
    img.src = url;
  }
  const [economic, choose] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  function edit(a: Recipe | null, changed = false) {
    set(a ? estimated(a) : null);
    choose(false);
    mark(changed);
    show(0);
    say("");
  }
  function error(e: unknown) {
    say(
      e instanceof Error && e.message
        ? e.message
        : "No se pudo completar la operación. Revisa el archivo o el almacenamiento local.",
    );
  }
  function discard() {
    return !busy && (!dirty || confirm("¿Descartar los cambios de la ficha?"));
  }
  useEffect(() => {
    ref.current?.showModal();
    try {
      const data = read();
      setList(data);
      if (project) {
        const a = fromPlate(
          project,
          data.find((x) => x.projectId === project.id),
        );
        if (guide !== "none")
          a.guide = guides.find((g) => g.id === guide)?.name || "";
        edit(a);
        try {
          photo(capture(), a);
        } catch {
          say("La vista previa no está disponible.");
        }
      }
    } catch {
      say("No se puede leer la biblioteca. Los datos se han conservado.");
    }
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const protect = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);
  function write(data: Recipe[]) {
    try {
      localStorage.setItem(storage, JSON.stringify(data));
      setList(data);
      mark(false);
      say("Ficha guardada en este navegador.");
      return true;
    } catch {
      say("Sin espacio para guardar. Descarga una copia JSON.");
      return false;
    }
  }
  function save(a: Recipe) {
    try {
      check(a);
      const data = read().filter((b) => b.id !== a.id);
      if (a.projectId && data.some((b) => b.projectId === a.projectId))
        throw Error(
          "El emplatado ya tiene ficha. Desvincula la anterior antes de continuar.",
        );
      return write([a, ...data]);
    } catch (e) {
      error(e);
      return false;
    }
  }
  function update(p: Partial<Recipe>) {
    if (r) {
      set(estimated(r, p));
      mark(true);
      say("");
    }
  }
  function change(index: number, p: Partial<Row>) {
    if (r)
      update({
        rows: r.rows.map((v, i) => (i === index ? editRow(v, p) : v)),
      });
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await fn();
    } catch (e) {
      error(e);
    } finally {
      wait(false);
    }
  }
  const c = r && costs(r);
  const tabs = [
    "Información",
    "Ingredientes",
    "Costes",
    "Elaboración",
    "Sugerir emplatados",
  ];
  const visible = list.filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) &&
      (!category || a.category === category),
  );
  return (
    <dialog
      ref={ref}
      className="recipe"
      aria-label="Fichas técnicas"
      onCancel={(e) => {
        e.preventDefault();
        if (discard()) close();
      }}
    >
      <header>
        <BookOpen />
        <h2>{r ? "Ficha técnica" : "Mis fichas técnicas"}</h2>
        {r && (
          <button
            className="text-button"
            onClick={() => {
              if (discard()) edit(null);
            }}
          >
            Mis fichas técnicas
          </button>
        )}
        <button
          aria-label="Cerrar fichas"
          onClick={() => {
            if (discard()) close();
          }}
        >
          <X />
        </button>
      </header>
      {msg && <div role="status">{msg}</div>}
      <fieldset disabled={busy}>
        {mapping ? (
          <section>
            <h3>Relaciona las columnas</h3>
            <p>
              Comprueba las cabeceras de tu archivo. El nombre del ingrediente
              es obligatorio.
            </p>
            <div className="rgrid">
              {[
                "Ingrediente",
                "Cantidad",
                "Unidad",
                "Precio de compra",
                "Representación",
              ].map((label, i) => (
                <label key={label}>
                  {label}
                  <select
                    value={cols[i]}
                    onChange={(e) =>
                      assign(
                        cols.map((v, j) => (i === j ? +e.target.value : v)),
                      )
                    }
                  >
                    <option value={-1}>Sin asignar</option>
                    {mapping.header.map(
                      (h, j) =>
                        h && (
                          <option key={j} value={j}>
                            {h}
                          </option>
                        ),
                    )}
                  </select>
                </label>
              ))}
            </div>
            <button
              className="button primary"
              onClick={() => {
                try {
                  preview(mapping.apply(cols));
                } catch (e) {
                  error(e);
                }
              }}
            >
              Revisar ficha
            </button>{" "}
            <button
              onClick={() => {
                map(null);
                say("");
              }}
            >
              Cancelar
            </button>
          </section>
        ) : !r || !c ? (
          <>
            <div className="rbar">
              <button className="button primary" onClick={() => edit(blank())}>
                <Plus size={16} />
                Nueva ficha técnica
              </button>
              <button
                className="button secondary"
                onClick={() => file.current?.click()}
              >
                <Upload size={16} />
                Importar ficha
              </button>
              <input
                hidden
                ref={file}
                type="file"
                accept=".csv,.xlsx,.json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f)
                    void run(async () => {
                      try {
                        preview(await readRecipe(f));
                      } catch (e) {
                        if (e instanceof Mapping) {
                          assign(e.columns);
                          map(e);
                        } else throw e;
                      }
                    });
                }}
              />
              <button
                className="text-button"
                onClick={() => run(() => output(blank(), "Excel", true))}
              >
                Descargar plantilla Excel
              </button>
            </div>
            <p>
              Admite Excel (.xlsx), JSON de ficha y CSV con columnas
              Ingrediente, Cantidad, Unidad y Precio. Los precios se indican por
              kg, litro o unidad.
            </p>
            <div className="rbar">
              <input
                aria-label="Buscar receta"
                placeholder="Buscar receta…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="Filtrar recetas"
                value={category}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">Todas las categorías</option>
                {[...new Set(list.map((a) => a.category).filter(Boolean))].map(
                  (k) => (
                    <option key={k}>{k}</option>
                  ),
                )}
              </select>
            </div>
            {!visible.length && (
              <p>
                {list.length
                  ? "Sin coincidencias."
                  : "Crea una ficha aquí o abre Ficha técnica en el editor para recoger los ingredientes del plato."}
              </p>
            )}
            <div className="rcards">
              {visible.map((a) => (
                <article key={a.id}>
                  {a.image && <img alt="" src={a.image} />}
                  <h3>{a.name}</h3>
                  <p>
                    {a.category} · {a.servings} raciones · {a.rows.length}{" "}
                    ingredientes
                  </p>
                  <button onClick={() => edit(a)}>Abrir ficha</button>{" "}
                  <button
                    onClick={() =>
                      edit(
                        {
                          ...a,
                          id: uid(),
                          projectId: "",
                          name: "Copia de " + a.name,
                        },
                        true,
                      )
                    }
                  >
                    Duplicar
                  </button>{" "}
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "¿Eliminar la ficha " +
                            a.name +
                            "? El emplatado se conservará.",
                        )
                      )
                        try {
                          if (write(read().filter((b) => b.id !== a.id)))
                            say("Ficha eliminada.");
                        } catch (e) {
                          error(e);
                        }
                    }}
                  >
                    Eliminar
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : (
          <>
            <nav>
              {tabs.map((t, i) => (
                <button
                  key={t}
                  aria-pressed={tab === i}
                  onClick={() => {
                    show(i);
                    if (i === 2) choose(true);
                    if (i === 3) choose(false);
                  }}
                >
                  {t}
                </button>
              ))}
            </nav>
            <section key={tab}>
              {tab === 0 && (
                <>
                  <div className="rsummary">
                    {r.image && <img alt="Vista cenital" src={r.image} />}
                    <div>
                      <h3>{r.name || "Nueva receta"}</h3>
                      <p>
                        {r.rows.length} ingredientes · {r.servings} raciones
                      </p>
                      {r.rows.some((a) => a.estimate) && (
                        <p>
                          <button
                            className="text-button"
                            onClick={() => show(1)}
                          >
                            Revisar cantidades aproximadas
                          </button>
                        </p>
                      )}
                      <label>
                        Emplatado vinculado
                        <select
                          value={r.projectId}
                          onChange={(e) => {
                            const p = [...projects, project].find(
                              (p) => p?.id === e.target.value,
                            );
                            if (!p) update({ projectId: "", image: "" });
                            else {
                              const next = { ...fromPlate(p, r), image: "" };
                              update(next);
                              photo(p.thumbnail || "", next);
                            }
                          }}
                        >
                          <option value="">Sin vincular</option>
                          {[
                            ...(project ? [project] : []),
                            ...projects.filter((p) => p.id !== project?.id),
                          ].map((p) => (
                            <option value={p.id} key={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </>
              )}
              {tab !== 1 && tab !== 4 && (
                <div className="rgrid">
                  {keys
                    .filter((k) =>
                      tab === 3
                        ? ["allergens", "steps", "instructions"].includes(k)
                        : tab === 2
                          ? ["pvp", "tax", "servings"].includes(k)
                          : ![
                              "allergens",
                              "steps",
                              "instructions",
                              "pvp",
                              "tax",
                            ].includes(k),
                    )
                    .map((k) => (
                      <label key={k}>
                        {fields[k]}
                        {r.auto?.[k] && " · aprox."}
                        {tab === 3 ? (
                          <textarea
                            rows={5}
                            value={r[k]}
                            onChange={(e) => update({ [k]: e.target.value })}
                          />
                        ) : k === "dish" ? (
                          <select
                            value={r[k]}
                            onChange={(e) => update({ dish: e.target.value })}
                          >
                            <option value="">Por definir</option>
                            {plates.map((d) => (
                              <option key={d.id}>{d.name}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            aria-label={fields[k]}
                            type={
                              numbers.includes(k)
                                ? "number"
                                : k === "date"
                                  ? "date"
                                  : "text"
                            }
                            step="any"
                            value={r[k]}
                            onChange={(e) => update({ [k]: e.target.value })}
                          />
                        )}
                      </label>
                    ))}
                </div>
              )}
              {tab === 1 && (
                <>
                  <p>
                    Las cantidades totales marcadas como aproximadas se calculan
                    según el tipo, tamaño y número de piezas visibles y las
                    raciones. Revísalas antes de cocinar. Al editarlas quedan
                    fijadas. Los precios sugeridos son ejemplos en euros, sin
                    consulta a proveedores.
                  </p>
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Ingrediente",
                          "Cantidad",
                          "Unidad",
                          "Precio (€)",
                          "Coste",
                          "Por ración",
                          "% coste",
                          "Representación",
                          "",
                        ].map((k) => (
                          <th key={k}>{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {r.rows.map((a, i) => (
                        <tr key={i}>
                          <td>
                            <input
                              aria-label={"Ingrediente " + (i + 1)}
                              value={a.name}
                              onChange={(e) =>
                                change(i, {
                                  name: e.target.value,
                                  kind: match(e.target.value),
                                })
                              }
                            />
                          </td>
                          <td>
                            <input
                              aria-label={"Cantidad " + (i + 1)}
                              type="number"
                              step="any"
                              value={a.qty}
                              onChange={(e) =>
                                change(i, { qty: e.target.value })
                              }
                            />
                            {a.estimate != null && <small>Aprox.</small>}
                          </td>
                          <td>
                            <select
                              aria-label={"Unidad " + (i + 1)}
                              value={a.unit}
                              onChange={(e) =>
                                change(i, { unit: e.target.value })
                              }
                            >
                              {units.map((u) => (
                                <option key={u}>{u}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              aria-label={"Precio " + (i + 1)}
                              type="number"
                              step="any"
                              value={a.price}
                              onChange={(e) =>
                                change(i, { price: e.target.value })
                              }
                            />
                            <small>
                              {a.priceEstimate ? "aprox. " : ""}por{" "}
                              {["g", "kg"].includes(a.unit)
                                ? "kg"
                                : ["ml", "l"].includes(a.unit)
                                  ? "litro"
                                  : a.unit}
                            </small>
                          </td>
                          <td>{money(c.parts[i])}</td>
                          <td>
                            {+r.servings > 0 && a.qty
                              ? (+a.qty / +r.servings).toLocaleString("es-ES") +
                                " " +
                                a.unit
                              : "—"}
                          </td>
                          <td>
                            {c.total
                              ? ((Number(c.parts[i]) * 100) / c.total).toFixed(
                                  1,
                                ) + "%"
                              : "—"}
                          </td>
                          <td>
                            <select
                              aria-label={"Representación " + (i + 1)}
                              value={a.kind}
                              onChange={(e) =>
                                change(i, { kind: e.target.value })
                              }
                            >
                              <option value="">Forma circular</option>
                              <option value="omit">No mostrar</option>
                              {resources.map((v) => (
                                <option key={v.kind} value={v.kind}>
                                  {v.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <button
                              aria-label={"Quitar fila " + (i + 1)}
                              onClick={() =>
                                update({
                                  rows: r.rows.filter((_, j) => j !== i),
                                })
                              }
                            >
                              <X size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <button
                    className="text-button"
                    onClick={() => update({ rows: [...r.rows, ingredient()] })}
                  >
                    + Añadir ingrediente
                  </button>
                </>
              )}
              {tab === 2 && (
                <>
                  <h3>Escandallo</h3>
                  <p>
                    Precios orientativos por kg, litro o unidad. Revisa los
                    precios en Ingredientes. El PVP sugerido supone un coste de
                    ingredientes del 30 % de la venta neta y un IVA inicial del
                    10 %. Ajusta ambos a tu negocio.
                  </p>
                  <div className="rgrid">
                    {Object.entries({
                      "Total ingredientes": money(c.total),
                      "Coste por ración": money(c.portion),
                      "Venta neta por ración": money(c.net),
                      "Margen por ración": money(c.margin),
                      "Coste sobre venta":
                        c.percent === null
                          ? "Pendiente"
                          : c.percent.toFixed(2) + " %",
                    }).map(([k, v]) => (
                      <article key={k}>
                        {k}
                        <h3>{v}</h3>
                      </article>
                    ))}
                  </div>
                  <p>
                    El margen descuenta solo ingredientes. Completa todas las
                    cantidades y precios para calcular el coste.
                  </p>
                </>
              )}
              {tab === 4 && (
                <>
                  <p>
                    Configura las formas en Ingredientes. Los productos sin
                    equivalencia se muestran como círculos. La primera fila
                    visible se toma como principal. Cada propuesta crea un
                    proyecto independiente y una copia vinculada de la ficha.
                  </p>
                  {!r.rows.some((a) => a.kind !== "omit") ? (
                    <p>Añade al menos un ingrediente visible.</p>
                  ) : (
                    <div className="rcards">
                      {layouts.map((mode) => {
                        const p = suggest(r, mode),
                          g = guides.find((g) => g.id === mode)!;
                        return (
                          <article key={mode}>
                            <svg
                              viewBox="-145 -145 290 290"
                              width="100%"
                              height="138"
                            >
                              <circle r="135" fill="#fffdf7" stroke="#ded7c9" />
                              {p.items.map((a) => (
                                <ellipse
                                  key={a.id}
                                  cx={a.x}
                                  cy={a.z}
                                  rx={a.width / 2}
                                  ry={a.depth! / 2}
                                  fill={a.color}
                                />
                              ))}
                            </svg>
                            <h3>{g.name}</h3>
                            <p>{g.description}</p>
                            <button
                              onClick={() =>
                                run(async () => {
                                  check(r);
                                  if (!(await protect()))
                                    throw Error(
                                      "Guarda el emplatado antes de continuar.",
                                    );
                                  if (!save(r)) return;
                                  const linked = {
                                    ...r,
                                    id: uid(),
                                    image: "",
                                    projectId: p.id,
                                    guide: g.name,
                                    name: r.name + " · " + g.name,
                                  };
                                  p.name = linked.name;
                                  if (save(linked)) create(p, mode);
                                })
                              }
                            >
                              Usar composición {g.name.toLowerCase()}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
            <footer>
              <button className="button primary" onClick={() => save(r)}>
                Guardar ficha
              </button>
              {dirty && <small>Sin guardar</small>}
              <select
                aria-label="Documento para exportar"
                style={{ width: "auto" }}
                value={economic ? "cost" : "recipe"}
                onChange={(e) => choose(e.target.value === "cost")}
              >
                <option value="recipe">Ficha técnica</option>
                <option value="cost">Escandallo</option>
              </select>
              {["Excel", "PDF", "JSON"].map((fmt) => (
                <button
                  className="button secondary"
                  key={fmt}
                  onClick={() =>
                    run(() => {
                      check(r);
                      return output(r, fmt, economic);
                    })
                  }
                >
                  Exportar {fmt}
                </button>
              ))}
            </footer>
          </>
        )}
      </fieldset>
    </dialog>
  );
}
