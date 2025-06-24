let planoActual = null;
let anchors = [];
let escala = 10; // 1 punto SVG = 10 cm reales

document.addEventListener("view:editorplano", (e) => {
  const planoId = e.detail.planoId;
  cargarEditorPlano(planoId);
});

function cargarEditorPlano(planoId) {
  fetch(`${API_BASE}/planos/${planoId}`)
    .then(res => res.json())
    .then(plano => {
      planoActual = plano;
      document.getElementById("nombrePlanoEditor").textContent = plano.nombre;
      // Dimensiones iniciales
      let ancho = 800, alto = 600;
      if (plano.svg) {
        // Intenta leer width/height del SVG existente
        const svgMatch = plano.svg.match(/<svg[^>]*width="(\d+)"[^>]*height="(\d+)"/);
        if (svgMatch) {
          ancho = parseInt(svgMatch[1]);
          alto = parseInt(svgMatch[2]);
        }
      }
      document.getElementById("anchoPlano").value = ancho * escala;
      document.getElementById("altoPlano").value = alto * escala;

      cargarSVGPlano(plano.svg, ancho, alto);
      cargarAnchors(plano.zona_id);

      // Eventos
      document.getElementById("btnActualizarSVG").onclick = actualizarDimensionesSVG;
      document.getElementById("btnGuardarPlanoSVG").onclick = guardarSVGPlano;
      document.getElementById("btnVolverPlanos").onclick = () => window.dispatchEvent(new CustomEvent("view:planos"));
    });
}

function cargarSVGPlano(svgContent, ancho, alto) {
  const svg = document.getElementById("svgEditorPlano");
  svg.innerHTML = ""; // Limpia
  svg.setAttribute("width", ancho);
  svg.setAttribute("height", alto);
  svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);

  if (svgContent && svgContent.startsWith("<svg")) {
    // Extrae solo los elementos internos, sin la etiqueta <svg>
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgContent, "image/svg+xml");
    [...doc.documentElement.childNodes].forEach(node => {
      svg.appendChild(svg.ownerDocument.importNode(node, true));
    });
  }
}

function actualizarDimensionesSVG() {
  let ancho = parseInt(document.getElementById("anchoPlano").value) / escala;
  let alto = parseInt(document.getElementById("altoPlano").value) / escala;
  cargarSVGPlano(null, ancho, alto);
  // Redibuja anchors si ya están cargados
  anchors.forEach(a => dibujarAnchorSVG(a));
}

function cargarAnchors(zonaId) {
  fetch(`${API_BASE}/anchors?zona_id=${zonaId}`)
    .then(res => res.json())
    .then(data => {
      anchors = data;
      // Dibuja cada anchor en el SVG
      anchors.forEach(anchor => dibujarAnchorSVG(anchor));
    });
}

// Dibuja un círculo draggable para cada anchor
function dibujarAnchorSVG(anchor) {
  const svg = document.getElementById("svgEditorPlano");
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.setAttribute("data-id", anchor.id);

  const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  c.setAttribute("cx", anchor.x || 40);
  c.setAttribute("cy", anchor.y || 40);
  c.setAttribute("r", 12);
  c.setAttribute("fill", "#ff3852");
  c.setAttribute("stroke", "#222");
  c.setAttribute("stroke-width", "2");
  c.style.cursor = "move";
  g.appendChild(c);

  // Etiqueta ID anchor
  const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
  txt.setAttribute("x", (anchor.x || 40));
  txt.setAttribute("y", (anchor.y || 40) + 5);
  txt.setAttribute("text-anchor", "middle");
  txt.setAttribute("font-size", "12");
  txt.setAttribute("fill", "#222");
  txt.textContent = anchor.codigo || anchor.id;
  g.appendChild(txt);

  // Drag & drop simple
  let dragging = false, offset = {};
  c.addEventListener("mousedown", function(evt) {
    dragging = true;
    offset = {
      x: evt.offsetX - (anchor.x || 40),
      y: evt.offsetY - (anchor.y || 40)
    };
    svg.addEventListener("mousemove", mousemove);
    svg.addEventListener("mouseup", mouseup);
  });

  function mousemove(evt) {
    if (!dragging) return;
    let newX = evt.offsetX - offset.x;
    let newY = evt.offsetY - offset.y;
    c.setAttribute("cx", newX);
    c.setAttribute("cy", newY);
    txt.setAttribute("x", newX);
    txt.setAttribute("y", newY + 5);
  }

  function mouseup(evt) {
    if (!dragging) return;
    dragging = false;
    svg.removeEventListener("mousemove", mousemove);
    svg.removeEventListener("mouseup", mouseup);
    // Guarda la nueva posición en el backend
    let newX = parseFloat(c.getAttribute("cx"));
    let newY = parseFloat(c.getAttribute("cy"));
    fetch(`${API_BASE}/anchors/${anchor.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ x: newX, y: newY })
    });
  }

  svg.appendChild(g);
}

function guardarSVGPlano() {
  const svg = document.getElementById("svgEditorPlano");
  // Guarda TODO el SVG actual, incluidos rectángulos que el usuario añada
  const serializer = new XMLSerializer();
  const svgContent = serializer.serializeToString(svg);

  fetch(`${API_BASE}/planos/${planoActual.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ svg: svgContent })
  })
    .then(() => alert("Plano guardado con éxito"));
}
