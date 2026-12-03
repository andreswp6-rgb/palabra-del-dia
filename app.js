// Muestra 2 palabras por día. El índice depende de los días transcurridos desde una fecha fija,
// así que todos los dispositivos ven las mismas palabras ese día.
const PALABRAS_POR_DIA = 2;
const FECHA_INICIO = Date.UTC(2026, 0, 1);

function diasDesdeInicio(fecha) {
  const hoy = Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  return Math.floor((hoy - FECHA_INICIO) / 86400000);
}

function palabrasDeHoy(fecha = new Date()) {
  const total = PALABRAS.length;
  const inicio = (diasDesdeInicio(fecha) * PALABRAS_POR_DIA) % total;
  const seleccion = [];
  for (let i = 0; i < PALABRAS_POR_DIA; i++) {
    seleccion.push(PALABRAS[(inicio + i) % total]);
  }
  return seleccion;
}

function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

function render() {
  const hoy = new Date();
  document.getElementById("fecha").textContent = hoy.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });

  const lista = document.getElementById("lista");
  lista.innerHTML = palabrasDeHoy(hoy)
    .map((p, i) => `
      <article class="tarjeta">
        <p class="numero">Palabra ${i + 1}</p>
        <h2 class="palabra">${escapar(p.palabra)}</h2>
        <p class="significado">${escapar(p.significado)}</p>
        <p class="ejemplo">“${escapar(p.ejemplo)}”</p>
      </article>`)
    .join("");
}

render();

// Si la app queda abierta de un día para otro, actualiza al volver a la pantalla.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") render();
});
