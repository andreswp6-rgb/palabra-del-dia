// Versión de la app. Debe coincidir con VERSION en sw.js.
const VERSION_APP = "v10";
const PALABRAS_POR_DIA = 3;

// Claves de almacenamiento. Si cambian, la app empieza de cero.
const CLAVES = {
  inicio: "pd_inicio_v2",
  entendidas: "pd_entendidas_v2",
  flashcards: "pd_flashcards_v1",
  ultimoDia: "pd_ultimo_dia_v1"
};

let vista = "hoy";
let editandoId = null;
let indiceFlash = 0;

// ---------- Utilidades ----------
function escapeHTML(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function setText(id, texto) {
  document.getElementById(id).textContent = texto;
}

function leer(clave, porDefecto) {
  try {
    const valor = localStorage.getItem(clave);
    return valor === null ? porDefecto : JSON.parse(valor);
  } catch (e) {
    return porDefecto;
  }
}

function guardar(clave, valor) {
  localStorage.setItem(clave, JSON.stringify(valor));
}

function mezclar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// ---------- Fechas y días ----------
function dosDigitos(n) {
  return String(n).padStart(2, "0");
}

function fechaISO(d) {
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

function aMilisegundosUTC(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fechaInicio() {
  let inicio = localStorage.getItem(CLAVES.inicio);
  if (!inicio) {
    inicio = fechaISO(new Date());
    localStorage.setItem(CLAVES.inicio, inicio);
  }
  return inicio;
}

// Día 1 = el día en que se abrió la app por primera vez.
function numeroDeDia(fecha) {
  const dias = (aMilisegundosUTC(fechaISO(fecha)) - aMilisegundosUTC(fechaInicio())) / 86400000;
  return Math.floor(dias) + 1;
}

function fechaDelDia(n) {
  return new Date(aMilisegundosUTC(fechaInicio()) + (n - 1) * 86400000);
}

function palabrasDelDia(n) {
  const total = PALABRAS.length;
  const inicio = ((n - 1) * PALABRAS_POR_DIA) % total;
  const lista = [];
  for (let i = 0; i < PALABRAS_POR_DIA; i++) {
    lista.push(PALABRAS[(inicio + i) % total]);
  }
  return lista;
}

// ---------- Entendidas ----------
function alternarEntendida(palabra) {
  const entendidas = leer(CLAVES.entendidas, {});
  if (entendidas[palabra]) {
    delete entendidas[palabra];
  } else {
    entendidas[palabra] = true;
  }
  guardar(CLAVES.entendidas, entendidas);
}

// ---------- Flashcards ----------
function leerFlashcards() {
  return leer(CLAVES.flashcards, []);
}

// "origen" es la palabra original de la lista; así sabemos si una palabra ya está guardada.
function estaEnFlashcards(palabra, flashcards) {
  return flashcards.some((f) => f.origen === palabra);
}

function crearFlashcard(p, automatica) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    origen: p.palabra,
    palabra: p.palabra,
    significado: p.significado,
    automatica
  };
}

function alternarFlashcard(palabra) {
  const flashcards = leerFlashcards();
  const indice = flashcards.findIndex((f) => f.origen === palabra);
  if (indice >= 0) {
    flashcards.splice(indice, 1);
  } else {
    const p = PALABRAS.find((x) => x.palabra === palabra);
    if (p) flashcards.push(crearFlashcard(p, false));
  }
  guardar(CLAVES.flashcards, flashcards);
}

function quitarFlashcard(id) {
  guardar(CLAVES.flashcards, leerFlashcards().filter((f) => f.id !== id));
}

function actualizarFlashcard(id, palabra, significado) {
  const flashcards = leerFlashcards().map((f) =>
    f.id === id ? { ...f, palabra, significado } : f
  );
  guardar(CLAVES.flashcards, flashcards);
}

// Añade a flashcards las palabras de los días en que no se abrió la app.
// Devuelve cuántas palabras nuevas se han añadido.
function anadirDiasPerdidos(desde, hasta) {
  const flashcards = leerFlashcards();
  let anadidas = 0;
  for (let d = desde; d <= hasta; d++) {
    palabrasDelDia(d).forEach((p) => {
      if (!estaEnFlashcards(p.palabra, flashcards)) {
        flashcards.push(crearFlashcard(p, true));
        anadidas++;
      }
    });
  }
  guardar(CLAVES.flashcards, flashcards);
  return anadidas;
}

// Se ejecuta al abrir la app: detecta los días sin abrir y actualiza el último día visto.
function registrarVisita() {
  const hoy = numeroDeDia(new Date());
  const ultimo = leer(CLAVES.ultimoDia, null);
  let anadidas = 0;
  if (typeof ultimo === "number" && ultimo < hoy - 1) {
    anadidas = anadirDiasPerdidos(Math.max(1, ultimo + 1), hoy - 1);
  }
  guardar(CLAVES.ultimoDia, typeof ultimo === "number" ? Math.max(ultimo, hoy) : hoy);
  return anadidas;
}

// ---------- Renderizado de tarjetas ----------
function tarjetaHTML(p, entendidas, flashcards, compacta) {
  const hecha = !!entendidas[p.palabra];
  const enFlash = estaEnFlashcards(p.palabra, flashcards);
  const palabra = escapeHTML(p.palabra);
  const ejemplo = compacta ? "" : `<p class="ejemplo">“${escapeHTML(p.ejemplo)}”</p>`;
  return `
    <article class="tarjeta${hecha ? " hecha" : ""}${compacta ? " compacta" : ""}">
      <h2 class="palabra">${palabra}</h2>
      <p class="significado">${escapeHTML(p.significado)}</p>
      ${ejemplo}
      <div class="acciones">
        <button type="button" class="btn${hecha ? " activo-verde" : ""}" data-accion="entendida" data-palabra="${palabra}">${hecha ? "✓ " : ""}Entendida</button>
        <button type="button" class="btn${enFlash ? " activo-ambar" : ""}" data-accion="flashcard" data-palabra="${palabra}">${enFlash ? "★ " : ""}Flashcard</button>
      </div>
    </article>`;
}

function renderHoy() {
  const hoy = new Date();
  const n = numeroDeDia(hoy);
  const fecha = hoy.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  setText("fecha", `Día ${n} · ${fecha}`);
  setText("resumen", "");

  const contenido = document.getElementById("contenido");
  if (n < 1) {
    contenido.innerHTML = `<p class="vacio">Todavía no hay palabras para hoy.</p>`;
    return;
  }
  const entendidas = leer(CLAVES.entendidas, {});
  const flashcards = leerFlashcards();
  contenido.innerHTML = palabrasDelDia(n).map((p) => tarjetaHTML(p, entendidas, flashcards, false)).join("");
}

function renderHistorial() {
  const hoy = numeroDeDia(new Date());
  const entendidas = leer(CLAVES.entendidas, {});
  const flashcards = leerFlashcards();
  setText("fecha", "");

  // Palabras distintas vistas hasta hoy.
  const vistas = new Set();
  for (let d = 1; d <= hoy; d++) {
    palabrasDelDia(d).forEach((p) => vistas.add(p.palabra));
  }
  const cuantasEntendidas = [...vistas].filter((w) => entendidas[w]).length;
  setText("resumen", `${cuantasEntendidas} de ${vistas.size} palabras entendidas`);

  let html = "";
  for (let d = hoy; d >= 1; d--) {
    const etiqueta = fechaDelDia(d).toLocaleDateString("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC"
    });
    const titulo = d === hoy ? `Hoy · Día ${d}` : `Día ${d} · ${etiqueta}`;
    html += `
      <section class="dia">
        <h2 class="titulo-dia">${escapeHTML(titulo)}</h2>
        ${palabrasDelDia(d).map((p) => tarjetaHTML(p, entendidas, flashcards, true)).join("")}
      </section>`;
  }
  document.getElementById("contenido").innerHTML = html;
}

// ---------- Flashcards: vista ----------
function flashcardHTML(f, anim = "") {
  return `
    <article class="flash${anim}" data-id="${escapeHTML(f.id)}">
      <div class="flash-inner" data-accion="voltear">
        <div class="cara frente">
          <span class="flash-palabra">${escapeHTML(f.palabra)}</span>
          <span class="pista">Toca para ver el significado</span>
        </div>
        <div class="cara dorso">
          <span class="flash-significado">${escapeHTML(f.significado)}</span>
        </div>
      </div>
    </article>`;
}

function formularioHTML(f) {
  const id = escapeHTML(f.id);
  return `
    <article class="flash editando" data-id="${id}">
      <label class="campo">Palabra
        <input id="ed-palabra" type="text" value="${escapeHTML(f.palabra)}">
      </label>
      <label class="campo">Significado
        <textarea id="ed-significado" rows="3">${escapeHTML(f.significado)}</textarea>
      </label>
      <div class="acciones">
        <button type="button" class="btn activo-verde" data-accion="guardar-edicion" data-id="${id}">Guardar</button>
        <button type="button" class="btn" data-accion="cancelar">Cancelar</button>
      </div>
    </article>`;
}

// Muestra una flashcard a la vez. "direccion" indica desde qué lado entra la tarjeta.
function renderFlashcards(direccion) {
  const orden = [...leerFlashcards()].reverse(); // las más recientes primero
  setText("fecha", "");
  setText("resumen", "");
  const contenido = document.getElementById("contenido");

  if (!orden.length) {
    indiceFlash = 0;
    contenido.innerHTML = `<p class="vacio">Todavía no tienes flashcards. Pulsa "Flashcard" en una palabra para guardarla.</p>`;
    return;
  }

  indiceFlash = Math.min(Math.max(indiceFlash, 0), orden.length - 1);
  const f = orden[indiceFlash];
  const contador = `<p class="contador">${indiceFlash + 1} / ${orden.length}</p>`;

  if (f.id === editandoId) {
    contenido.innerHTML = contador + formularioHTML(f);
    return;
  }

  const entendidas = leer(CLAVES.entendidas, {});
  const marcada = !!entendidas[f.origen];
  const anim = direccion ? ` entra-desde-${direccion}` : "";
  const id = escapeHTML(f.id);
  contenido.innerHTML = `
    ${contador}
    ${flashcardHTML(f, anim)}
    <div class="acciones">
      <button type="button" class="btn${marcada ? " activo-verde" : ""}" data-accion="entendida" data-palabra="${escapeHTML(f.origen)}">${marcada ? "✓ Entendida" : "No entendida"}</button>
    </div>
    <div class="acciones">
      <button type="button" class="btn" data-accion="editar" data-id="${id}">Editar</button>
      <button type="button" class="btn peligro" data-accion="quitar" data-id="${id}">Quitar</button>
    </div>
    <p class="gesto">Desliza a la derecha para la siguiente y a la izquierda para la anterior.</p>`;
}

// paso > 0: siguiente (deslizar a la derecha). paso < 0: anterior (deslizar a la izquierda).
function moverFlash(paso) {
  const total = leerFlashcards().length;
  const nuevo = Math.min(Math.max(indiceFlash + paso, 0), total - 1);
  if (nuevo === indiceFlash) return;
  indiceFlash = nuevo;
  editandoId = null;
  renderFlashcards(paso > 0 ? "izquierda" : "derecha");
}

function guardarEdicion(id) {
  const palabra = document.getElementById("ed-palabra").value.trim();
  const significado = document.getElementById("ed-significado").value.trim();
  if (!palabra || !significado) {
    alert("Escribe la palabra y su significado.");
    return;
  }
  actualizarFlashcard(id, palabra, significado);
  editandoId = null;
  renderFlashcards();
}

function render() {
  if (vista === "hoy") {
    renderHoy();
  } else if (vista === "historial") {
    renderHistorial();
  } else {
    renderFlashcards();
  }
}

// ---------- Bienvenida al abrir la app ----------
function mostrarBienvenida(anadidas) {
  const flashcards = leerFlashcards();
  let items;
  let titulo;
  let texto;

  if (flashcards.length) {
    items = mezclar(flashcards).slice(0, 3);
    titulo = "Repasemos";
    texto = "Estas flashcards te ayudan a recordar hoy:";
  } else {
    items = palabrasDelDia(numeroDeDia(new Date()));
    titulo = "Bienvenida";
    texto = "Estas son las palabras de hoy:";
  }
  if (anadidas > 0) {
    texto += ` He añadido ${anadidas} palabras de los días que no abriste la app.`;
  }

  setText("bienvenida-titulo", titulo);
  setText("bienvenida-texto", texto);
  document.getElementById("bienvenida-cuerpo").innerHTML = items
    .map(
      (f, i) => `
      <div class="mini" style="animation-delay:${250 + i * 150}ms">
        <strong>${escapeHTML(f.palabra)}</strong>
        <span>${escapeHTML(f.significado)}</span>
      </div>`
    )
    .join("");

  const overlay = document.getElementById("bienvenida");
  overlay.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("visible")));
}

function cerrarBienvenida() {
  const overlay = document.getElementById("bienvenida");
  overlay.classList.remove("visible");
  setTimeout(() => {
    overlay.hidden = true;
  }, 450);
}

// ---------- Eventos ----------
document.querySelectorAll(".tabs button").forEach((boton) => {
  boton.addEventListener("click", () => {
    vista = boton.dataset.vista;
    editandoId = null;
    document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("activo", b === boton));
    const contenido = document.getElementById("contenido");
    contenido.classList.remove("entrada");
    void contenido.offsetWidth; // reinicia la animación
    contenido.classList.add("entrada");
    render();
  });
});

document.getElementById("contenido").addEventListener("click", (e) => {
  const control = e.target.closest("[data-accion]");
  if (!control) return;
  const accion = control.dataset.accion;

  if (accion === "entendida") {
    alternarEntendida(control.dataset.palabra);
    render();
  } else if (accion === "flashcard") {
    alternarFlashcard(control.dataset.palabra);
    render();
  } else if (accion === "voltear") {
    control.closest(".flash").classList.toggle("girada");
  } else if (accion === "editar") {
    editandoId = control.dataset.id;
    renderFlashcards();
  } else if (accion === "cancelar") {
    editandoId = null;
    renderFlashcards();
  } else if (accion === "guardar-edicion") {
    guardarEdicion(control.dataset.id);
  } else if (accion === "quitar") {
    if (confirm("¿Quitar esta flashcard?")) {
      quitarFlashcard(control.dataset.id);
      render();
    }
  }
});

document.getElementById("btn-empezar").addEventListener("click", cerrarBienvenida);

// Deslizar en Flashcards: derecha = siguiente, izquierda = anterior.
let toqueX = null;
let toqueY = null;
document.getElementById("contenido").addEventListener(
  "touchstart",
  (e) => {
    toqueX = e.touches[0].clientX;
    toqueY = e.touches[0].clientY;
  },
  { passive: true }
);
document.getElementById("contenido").addEventListener(
  "touchend",
  (e) => {
    if (vista !== "flashcards" || editandoId || toqueX === null) return;
    const dx = e.changedTouches[0].clientX - toqueX;
    const dy = e.changedTouches[0].clientY - toqueY;
    toqueX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      moverFlash(dx > 0 ? 1 : -1);
    }
  },
  { passive: true }
);

// Si la app vuelve a primer plano, se actualiza; también busca nuevas versiones.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") render();
});

// ---------- Actualizaciones ----------
// El service worker busca cambios al abrir la app, al volver a ella y cada 5 minutos.
function registrarActualizaciones() {
  if (!("serviceWorker" in navigator)) return;

  const yaHabiaVersion = !!navigator.serviceWorker.controller;
  let avisoMostrado = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (yaHabiaVersion && !avisoMostrado) {
      avisoMostrado = true;
      document.getElementById("aviso").hidden = false;
    }
  });

  document.getElementById("btn-actualizar").addEventListener("click", () => {
    window.location.reload();
  });

  navigator.serviceWorker.register("sw.js").then((registro) => {
    const buscar = () => registro.update().catch(() => {});
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") buscar();
    });
    setInterval(buscar, 5 * 60 * 1000);
  });
}

// ---------- Inicio ----------
setText("version", `Versión ${VERSION_APP}`);
const anadidas = registrarVisita();
document.getElementById("contenido").classList.add("entrada");
render();
mostrarBienvenida(anadidas);
registrarActualizaciones();
