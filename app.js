// Día 1 = el día en que se abrió la app por primera vez en este dispositivo.
// Cada día nuevo se muestran 2 palabras más; el historial incluye los días anteriores.
const PALABRAS_POR_DIA = 3;
// Claves nuevas: al cambiarlas, la app empieza de nuevo en el día 1 y sin marcas.
const VERSION_APP = "v8"; // Debe coincidir con VERSION en sw.js.
const CLAVE_INICIO = "pd_inicio_v2";
const CLAVE_ENTENDIDAS = "pd_entendidas_v2";

function dosDigitos(n) {
  return String(n).padStart(2, "0");
}

// Fecha local como "AAAA-MM-DD".
function fechaISO(d) {
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

// Convierte "AAAA-MM-DD" a milisegundos UTC (así no afectan los cambios de horario).
function aMilisegundosUTC(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fechaInicio() {
  let inicio = localStorage.getItem(CLAVE_INICIO);
  if (!inicio) {
    inicio = fechaISO(new Date());
    localStorage.setItem(CLAVE_INICIO, inicio);
  }
  return inicio;
}

function numeroDeDia(fecha) {
  const dias = (aMilisegundosUTC(fechaISO(fecha)) - aMilisegundosUTC(fechaInicio())) / 86400000;
  return Math.floor(dias) + 1;
}

// Fecha (UTC) que corresponde al día n.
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

function leerEntendidas() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_ENTENDIDAS)) || {};
  } catch (e) {
    return {};
  }
}

function guardarEntendidas(datos) {
  localStorage.setItem(CLAVE_ENTENDIDAS, JSON.stringify(datos));
}

function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

function tarjetaHTML(p, entendidas, compacta = false) {
  const hecha = !!entendidas[p.palabra];
  const palabra = escapar(p.palabra);
  const ejemplo = compacta ? "" : `<p class="ejemplo">“${escapar(p.ejemplo)}”</p>`;
  return `
    <article class="tarjeta ${hecha ? "hecha" : ""} ${compacta ? "compacta" : ""}">
      <div class="cabecera-tarjeta">
        <h2 class="palabra">${palabra}</h2>
        <label class="check">
          <input type="checkbox" data-palabra="${palabra}" ${hecha ? "checked" : ""}>
          <span>Entendida</span>
        </label>
      </div>
      <p class="significado">${escapar(p.significado)}</p>
      ${ejemplo}
    </article>`;
}

function renderHoy() {
  const hoy = new Date();
  const n = numeroDeDia(hoy);
  const fecha = hoy.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  document.getElementById("fecha").textContent = `Día ${n} · ${fecha}`;
  document.getElementById("resumen").textContent = "";

  const contenido = document.getElementById("contenido");
  if (n < 1) {
    contenido.innerHTML = `<p class="vacio">Todavía no hay palabras para hoy.</p>`;
    return;
  }
  const entendidas = leerEntendidas();
  contenido.innerHTML = palabrasDelDia(n).map((p) => tarjetaHTML(p, entendidas)).join("");
}

function renderHistorial() {
  const hoy = numeroDeDia(new Date());
  const entendidas = leerEntendidas();
  document.getElementById("fecha").textContent = "";

  // Palabras distintas vistas hasta hoy (las de hoy incluidas).
  const vistas = new Set();
  for (let d = 1; d <= hoy; d++) {
    palabrasDelDia(d).forEach((p) => vistas.add(p.palabra));
  }
  const cuantasEntendidas = [...vistas].filter((w) => entendidas[w]).length;
  document.getElementById("resumen").textContent =
    `${cuantasEntendidas} de ${vistas.size} palabras entendidas`;

  // Días de más reciente a más antiguo, desde el día actual hasta el día 1.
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
        <h2 class="titulo-dia">${escapar(titulo)}</h2>
        ${palabrasDelDia(d).map((p) => tarjetaHTML(p, entendidas, true)).join("")}
      </section>`;
  }
  document.getElementById("contenido").innerHTML = html;
}

let vistaActual = "hoy";

function render() {
  if (vistaActual === "hoy") {
    renderHoy();
  } else {
    renderHistorial();
  }
}

document.querySelectorAll(".tabs button").forEach((boton) => {
  boton.addEventListener("click", () => {
    vistaActual = boton.dataset.vista;
    document.querySelectorAll(".tabs button").forEach((b) => {
      b.classList.toggle("activo", b === boton);
    });
    render();
  });
});

document.getElementById("contenido").addEventListener("change", (e) => {
  if (!e.target.matches("input[type=checkbox][data-palabra]")) return;
  const palabra = e.target.dataset.palabra;
  const entendidas = leerEntendidas();
  if (e.target.checked) {
    entendidas[palabra] = true;
  } else {
    delete entendidas[palabra];
  }
  guardarEntendidas(entendidas);
  render();
});

document.getElementById("version").textContent = `Versión ${VERSION_APP}`;
render();

// Si la app queda abierta de un día para otro, se actualiza al volver a verla.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") render();
});

// Actualizaciones: el service worker busca cambios al abrir la app, al volver
// a ella y cada 5 minutos. Si hay una versión nueva, aparece el aviso.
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

registrarActualizaciones();
