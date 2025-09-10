import { FC, useEffect, useMemo, useRef, useState } from "react";

/**
 * 🟦 Matriz de Competencia 2x2 – Datum RedSoft
 * Canvas interactivo (IDEO / Stanford d.school) con estética sci‑fi/Apple.
 *
 * Esta versión corrige errores de sintaxis (bloques duplicados / llaves fuera de lugar
 * que causaban "Missing semicolon") y conserva todos los requisitos:
 *  - Texto EXACTO de preguntas y Tip.
 *  - SID oculto (persistido y exportado en TXT).
 *  - Barra de progreso (10 preguntas = 3+4+3).
 *  - Exportar TXT (Alt+E / Alt+X).
 *  - Tablero 2×2 con ejes editables y puntos arrastrables.
 *  - Alto contraste para lecturabilidad.
 */

// ===== Utilidades =====
const cls = (...arr: Array<string | false | null | undefined>) =>
  arr.filter(Boolean).join(" ");
const KEY = "canvas_matriz_2x2_v1";
const SID_KEY = KEY + ":sid";

function genSID(): string {
  try {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return [...a]
      .map(
        (b, i) =>
          (i === 4 || i === 6 || i === 8 || i === 10 ? "-" : "") +
          b.toString(16).padStart(2, "0")
      )
      .join("");
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

// ===== Datos EXACTOS =====

type Section = {
  id: string;
  numero: string; // "1." etc.
  titulo: string;
  preguntas: string[]; // SOLO preguntas (cuentan a progreso)
  notas?: string[]; // líneas informativas/instrucciones exactas
};

const SECTIONS: readonly Section[] = [
  {
    id: "s1",
    numero: "",
    titulo: "Competidores y variables clave",
    preguntas: [
      "¿Cuáles son las 3–4 empresas que hoy compiten directamente con nosotros en la región (ejemplo: otros partners de Oracle, Microsoft, AWS, Red Hat, integradores locales)?",
      "¿Qué otros jugadores, aunque no sean competidores directos, pueden influir en la decisión de un cliente (ejemplo: consultoras globales, proveedores especializados de nicho)?",
      "¿Qué aspectos valoran más los clientes cuando eligen un proveedor de TI en nuestra región? (ejemplo: precio, innovación, cobertura regional, soporte 24/7, multivendor, reputación, velocidad de implementación).",
    ],
    notas: [
      "Tip: El equipo debe elegir solo los 4 competidores más relevantes para analizarlos en la matriz.",
    ],
  },
  {
    id: "s2",
    numero: "",
    titulo: "Evaluación de competidores",
    preguntas: [
      "En cada variable, ¿cómo se ubica Datum RedSoft frente a cada competidor?",
      "¿Dónde estamos por encima de la competencia?",
      "¿Dónde estamos al mismo nivel?",
      "¿Dónde estamos por debajo y necesitamos mejorar?",
    ],
    notas: [
      "Tip: La comparación debe ser honesta y basada en evidencia (percepción de clientes, casos de éxito, reputación en el mercado).",
    ],
  },
  {
    id: "s3",
    numero: "",
    titulo: "Insights estratégicos",
    preguntas: [
      "¿Qué fortalezas diferenciales vemos en Datum RedSoft que debemos comunicar mejor al mercado?",
      "¿Qué debilidades o brechas encontramos que debemos corregir con prioridad?",
      "¿Qué oportunidades aparecen al comparar nuestra propuesta con la de los competidores (ejemplo: ofrecer multivendor donde otros son mono-vendor, formación certificada, soporte regional)?",
    ],
    notas: [
      "Tip: Aquí se genera la lista de aprendizajes y acciones a priorizar.",
    ],
  },
] as const;

const HEADER_TITLE = "Matriz de Competencia 2x2 – Datum RedSoft";
const HEADER_TAGLINE =
  "Análisis comparativo para definir ventajas estratégicas";

// ===== Estilo de cabeceras por sección =====
function sectionStyle(idx: number): { grad: string; dot: string } {
  switch (idx) {
    case 0:
      return {
        grad: "from-emerald-400/40 via-cyan-500/25 to-sky-500/20",
        dot: "#34d399",
      };
    case 1:
      return {
        grad: "from-sky-400/40 via-indigo-500/25 to-blue-600/20",
        dot: "#60a5fa",
      };
    case 2:
      return {
        grad: "from-fuchsia-400/40 via-purple-500/25 to-violet-600/20",
        dot: "#e879f9",
      };
    default:
      return { grad: "from-zinc-400/40 to-zinc-600/20", dot: "#ffffff" };
  }
}

// ===== Tipos de estado =====

type Answers = Record<string, string>; // key: `${sectionId}::q${i}` -> respuesta

type Persisted = {
  sid: string;
  answers: Answers;
  completed: string[]; // keys de preguntas completadas
  axes: { x: string; y: string };
  points: Array<{
    id: string;
    label: string;
    x: number;
    y: number;
    color: string;
  }>;
};

// ===== Componente principal =====
const Matriz2x2Canvas: FC = () => {
  const [sid, setSid] = useState<string>("");
  const [answers, setAnswers] = useState<Answers>({});
  const [completed, setCompleted] = useState<string[]>([]);
  const [axes, setAxes] = useState<{ x: string; y: string }>({
    x: "Eje X",
    y: "Eje Y",
  });
  const [points, setPoints] = useState<
    Array<{ id: string; label: string; x: number; y: number; color: string }>
  >([
    { id: "p0", label: "Datum RedSoft", x: 0.72, y: 0.75, color: "#ffffff" },
    { id: "p1", label: "Competidor A", x: 0.25, y: 0.65, color: "#60a5fa" },
    { id: "p2", label: "Competidor B", x: 0.55, y: 0.35, color: "#a78bfa" },
    { id: "p3", label: "Competidor C", x: 0.32, y: 0.22, color: "#34d399" },
    { id: "p4", label: "Competidor D", x: 0.15, y: 0.78, color: "#f472b6" },
  ]);

  // Cargar / inicializar SID y estado
  useEffect(() => {
    let sidValue = localStorage.getItem(SID_KEY) || "";
    if (!sidValue) {
      sidValue = genSID();
      localStorage.setItem(SID_KEY, sidValue);
    }
    setSid(sidValue);

    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed: Persisted = JSON.parse(raw);
        setAnswers(parsed.answers || {});
        setCompleted(parsed.completed || []);
        setAxes(parsed.axes || { x: "Eje X", y: "Eje Y" });
        if (Array.isArray(parsed.points) && parsed.points.length)
          setPoints(parsed.points);
      }
    } catch {}
  }, []);

  // Guardar
  useEffect(() => {
    const payload: Persisted = { sid, answers, completed, axes, points };
    localStorage.setItem(KEY, JSON.stringify(payload));
  }, [sid, answers, completed, axes, points]);

  // Progreso (10 preguntas exactas: 3 + 4 + 3)
  const totalQuestions = useMemo(
    () => SECTIONS.reduce((acc, s) => acc + s.preguntas.length, 0),
    []
  );
  const answered = useMemo(() => {
    return SECTIONS.reduce((acc, s) => {
      let c = 0;
      for (let i = 0; i < s.preguntas.length; i++) {
        if (answers[`${s.id}::q${i}`]?.trim()) c++;
      }
      return acc + c;
    }, 0);
  }, [answers]);
  const progress = Math.round((answered / totalQuestions) * 100);

  const setAnswer = (sectionId: string, idx: number, value: string) => {
    const key = `${sectionId}::q${idx}`;
    setAnswers((prev) => ({ ...prev, [key]: value }));
  };

  const toggleComplete = (sectionId: string, idx: number) => {
    const key = `${sectionId}::q${idx}`;
    setCompleted((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  };

  // Exportar TXT
  const exportTXT = () => {
    const lines: string[] = [];
    lines.push(HEADER_TITLE);
    lines.push(HEADER_TAGLINE);
    lines.push(`SID: ${sid}`);
    lines.push("");

    SECTIONS.forEach((s) => {
      lines.push(`${s.numero} ${s.titulo}`);
      s.preguntas.forEach((q, i) => {
        lines.push(q);
        lines.push(answers[`${s.id}::q${i}`]?.trim() || "[Sin respuesta]");
        lines.push("");
      });
      s.notas?.forEach((n) => {
        lines.push(n);
      });
      lines.push("");
    });

    lines.push("— Ejes definidos para la 2x2 —");
    lines.push(`Eje X: ${axes.x}`);
    lines.push(`Eje Y: ${axes.y}`);
    lines.push("");
    lines.push("— Posicionamiento (0–100) —");
    points.forEach((p) =>
      lines.push(
        `${p.label}: x=${Math.round(p.x * 100)}, y=${Math.round(p.y * 100)}`
      )
    );

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "matriz_competencia_2x2_datum_redsoft.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Atajos (Alt+E / Alt+X)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.altKey &&
        (e.key.toLowerCase() === "e" || e.key.toLowerCase() === "x")
      ) {
        e.preventDefault();
        exportTXT();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answers, axes, points, sid]);

  // ===== 2x2 Interactivo =====
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const onPointerDown = (id: string) => (e: any) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setDragId(id);
  };
  const onPointerMove = (e: any) => {
    if (!dragId || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(
      1,
      Math.max(0, 1 - (e.clientY - rect.top) / rect.height)
    );
    setPoints((prev) =>
      prev.map((p) => (p.id === dragId ? { ...p, x: nx, y: ny } : p))
    );
  };
  const onPointerUp = (e: any) => {
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    setDragId(null);
  };

  // ===== Render =====
  return (
    <div
      className={cls(
        "min-h-screen w-full text-white",
        "bg-slate-950 relative overflow-hidden"
      )}
    >
      {/* Fondo sci‑fi: estrellas + gradientes */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/40 via-slate-900/60 to-black" />
        <div className="absolute -top-1/3 -left-1/3 h-[70vh] w-[70vh] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -bottom-1/3 -right-1/3 h-[70vh] w-[70vh] rounded-full bg-fuchsia-500/10 blur-3xl" />
      </div>

      {/* Top bar */}
      <div className="sticky top-0 z-50 backdrop-blur supports-[backdrop-filter]:bg-white/5 border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500 flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <span className="font-bold text-slate-900">◼︎</span>
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight">
                {HEADER_TITLE}
              </h1>
              <p className="text-xs/5 text-white">{HEADER_TAGLINE}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-1.5 text-xs">
              <span className="text-white">Progreso</span>
              <div className="h-1.5 w-28 rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full bg-white"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="tabular-nums text-white">{progress}%</span>
            </div>
            <button
              onClick={exportTXT}
              className="inline-flex items-center gap-2 rounded-xl bg-white text-slate-900 px-3 py-1.5 text-sm shadow hover:shadow-lg active:scale-[.99]"
            >
              Exportar TXT
            </button>
          </div>
        </div>
      </div>

      {/* Contenido */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Tablero 2x2 */}
        <div className="rounded-3xl border border-white/20 bg-white/10 p-5 sm:p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
          <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
                Tablero 2×2 interactivo
              </h2>
              <p className="text-xs text-white">
                Edita los ejes y arrastra los competidores para posicionarlos.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={axes.x}
                onChange={(e) =>
                  setAxes((ax) => ({ ...ax, x: e.target.value }))
                }
                className="rounded-xl bg-black/60 border border-white/40 px-3 py-1.5 text-sm text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-cyan-300/70"
                placeholder="Eje X"
                aria-label="Eje X"
              />
              <input
                value={axes.y}
                onChange={(e) =>
                  setAxes((ax) => ({ ...ax, y: e.target.value }))
                }
                className="rounded-xl bg-black/60 border border-white/40 px-3 py-1.5 text-sm text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-fuchsia-300/70"
                placeholder="Eje Y"
                aria-label="Eje Y"
              />
            </div>
          </header>

          <div
            ref={boardRef}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            className="relative mt-4 aspect-[16/9] rounded-2xl bg-gradient-to-br from-slate-900 to-black overflow-hidden border border-white/20"
          >
            {/* grid */}
            <div
              className="absolute inset-0 opacity-60"
              style={{
                backgroundImage: `linear-gradient(rgba(255,255,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.12) 1px, transparent 1px)`,
                backgroundSize: "40px 40px",
              }}
            />
            {/* axes */}
            <div className="absolute left-1/2 top-0 bottom-0 w-[2px] bg-white/70" />
            <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-white/70" />
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[12px] text-white font-semibold drop-shadow">
              {axes.x}
            </div>
            <div className="absolute top-1/2 -translate-y-1/2 left-2 -rotate-90 origin-left text-[12px] text-white font-semibold drop-shadow">
              {axes.y}
            </div>

            {/* points */}
            {points.map((p) => (
              <div
                key={p.id}
                onPointerDown={onPointerDown(p.id)}
                className="absolute group"
                style={{
                  left: `${p.x * 100}%`,
                  bottom: `${p.y * 100}%`,
                  transform: "translate(-50%, 50%)",
                }}
              >
                <div className="pointer-events-none absolute -inset-4 rounded-full bg-white/10 opacity-0 group-hover:opacity-100 transition" />
                <div
                  className="rounded-full px-2.5 py-1 text-xs font-semibold backdrop-blur border shadow-lg text-white"
                  style={{
                    background: "rgba(0,0,0,.75)",
                    borderColor: "rgba(255,255,255,.45)",
                  }}
                >
                  {p.label}
                </div>
                <div
                  className="mt-1 h-2 w-2 rounded-full shadow"
                  style={{ background: p.color }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Secciones y preguntas (3 tarjetas en una fila en pantallas grandes) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {SECTIONS.map((s, idx) => {
            const st = sectionStyle(idx);
            return (
              <section
                key={s.id}
                className="rounded-3xl border border-white/20 bg-white/10 p-5 sm:p-6"
              >
                {/* Header estilo pill con gradiente y punto de color */}
                <header className="mb-3">
                  <div
                    className={`rounded-[20px] p-[2px] bg-gradient-to-r ${st.grad} shadow-[0_0_0_1px_rgba(255,255,255,0.12)]`}
                  >
                    <div className="flex items-center gap-2 rounded-[18px] px-3 py-1.5 bg-slate-900/60 backdrop-blur">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ background: st.dot }}
                      />
                      <h3 className="text-sm sm:text-base font-semibold tracking-tight text-white">
                        {s.numero} {s.titulo}
                      </h3>
                    </div>
                  </div>
                </header>

                <div className="space-y-5">
                  {s.preguntas.map((q, idxQ) => {
                    const key = `${s.id}::q${idxQ}`;
                    const value = answers[key] || "";
                    const isDone = completed.includes(key) || !!value.trim();
                    return (
                      <div
                        key={key}
                        className={cls(
                          "rounded-2xl border p-4",
                          isDone
                            ? "border-cyan-300/60 bg-cyan-400/10"
                            : "border-white/25 bg-black/60"
                        )}
                      >
                        <p className="text-sm text-white">{q}</p>
                        <textarea
                          value={value}
                          onChange={(e) =>
                            setAnswer(s.id, idxQ, e.target.value)
                          }
                          placeholder="Escribe aquí hallazgos, evidencias, ejemplos…"
                          className="mt-2 w-full min-h-[120px] rounded-xl bg-black/70 text-white border border-white/30 px-3 py-2 text-sm placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-cyan-300/70"
                        />
                        <div className="mt-2 flex items-center justify-between text-[11px] text-white">
                          <span>{value.trim().length} caracteres</span>
                          <div className="flex gap-3">
                            <button
                              onClick={() => toggleComplete(s.id, idxQ)}
                              className={cls(
                                "rounded-full px-2 py-0.5 border",
                                isDone
                                  ? "bg-white text-slate-900 border-transparent"
                                  : "border-white/50 text-white hover:bg-white/10"
                              )}
                            >
                              {isDone ? "Listo" : "Marcar"}
                            </button>
                            <button
                              onClick={() => setAnswer(s.id, idxQ, "")}
                              className="underline decoration-dotted text-white hover:text-white"
                            >
                              Limpiar
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {s.notas && (
                    <ul className="list-disc pl-5 text-sm text-white space-y-1">
                      {s.notas.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs text-white/70">
            Datum RedSoft · Matriz 2x2 · Direccionamiento Estratégico · ©{" "}
            {new Date().getFullYear()}
          </p>
        </div>
      </div>

      <style>{`
        @media print {
          body { background: #fff; }
          .bg-slate-950 { background: #fff !important; }
          textarea { border: 1px solid #000 !important; color: #000 !important; }
          .border-white\/30, .border-white\/20, .border-white\/10, .border-white\/25 { border-color: #000 !important; }
        }
      `}</style>
    </div>
  );
};

// ===== Smoke tests (consola) =====
function runSmokeTests() {
  const results: Array<{ name: string; pass: boolean; info?: string }> = [];
  // Total preguntas = 10 (3 + 4 + 3)
  const totalQ = SECTIONS.reduce((a, s) => a + s.preguntas.length, 0);
  results.push({
    name: "Total preguntas = 10",
    pass: totalQ === 10,
    info: String(totalQ),
  });
  // Títulos presentes
  const hasS1 = SECTIONS.some(
    (s) => s.titulo === "Competidores y variables clave"
  );
  const hasS2 = SECTIONS.some((s) => s.titulo === "Evaluación de competidores");
  const hasS3 = SECTIONS.some((s) => s.titulo === "Insights estratégicos");
  results.push({ name: "Sección 1 presente", pass: hasS1 });
  results.push({ name: "Sección 2 presente", pass: hasS2 });
  results.push({ name: "Sección 3 presente", pass: hasS3 });
  // Notas con "Tip:" presentes (3)
  const tipsOk =
    SECTIONS.filter((s) => s.notas?.some((n) => n.startsWith("Tip:")))
      .length === 3;
  results.push({ name: "Tips presentes (3)", pass: tipsOk });
  // eslint-disable-next-line no-console
  console.table(results);
}

runSmokeTests();

export default Matriz2x2Canvas;
