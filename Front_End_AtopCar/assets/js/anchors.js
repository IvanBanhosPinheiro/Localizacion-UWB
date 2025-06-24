document.addEventListener("view:anchors", initAnchorsView);

function initAnchorsView() {
  listarAnchors();

  document.getElementById('btnNuevoAnchor').onclick = () => {
    limpiarFormularioAnchor();
    cargarZonasAnchor();
    abrirModalAnchor();
  };

  document.getElementById('formAnchor').onsubmit = function (e) {
    e.preventDefault();
    guardarAnchor();
  };
}

function listarAnchors() {
  fetch(`${API_BASE}/anchors`)
    .then(res => res.json())
    .then(data => {
      const tbody = document.querySelector("#tablaAnchors tbody");
      tbody.innerHTML = "";
      if (!Array.isArray(data)) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">Error al cargar anchors</td></tr>`;
        return;
      }
      // Obtener zonas para mostrar el nombre en vez del id
      fetch(`${API_BASE}/zonas`)
        .then(res => res.json())
        .then(zonas => {
          data.forEach(anchor => {
            const zona = zonas.find(z => z.id === anchor.zona_id);
            const tr = document.createElement("tr");
            tr.innerHTML = `
              <td>${anchor.id}</td>
              <td>${anchor.codigo}</td>
              <td>${anchor.mac}</td>
              <td>${zona ? zona.nombre : '<span class="text-muted">Sin zona</span>'}</td>
              <td>${anchor.descripcion || ''}</td>
              <td>
                <button class="btn btn-sm btn-warning me-1" data-edit-anchor="${anchor.id}"><i class="fa fa-edit"></i></button>
                <button class="btn btn-sm btn-danger" data-delete-anchor="${anchor.id}"><i class="fa fa-trash"></i></button>
              </td>
            `;
            tbody.appendChild(tr);
          });

          tbody.querySelectorAll("[data-edit-anchor]").forEach(btn => {
            btn.onclick = () => editarAnchor(btn.getAttribute("data-edit-anchor"));
          });
          tbody.querySelectorAll("[data-delete-anchor]").forEach(btn => {
            btn.onclick = () => eliminarAnchor(btn.getAttribute("data-delete-anchor"));
          });
        });
    })
    .catch(() => {
      const tbody = document.querySelector("#tablaAnchors tbody");
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">No se pudo cargar la lista de anchors</td></tr>`;
    });
}

function limpiarFormularioAnchor() {
  document.getElementById("anchorId").value = "";
  document.getElementById("codigoAnchor").value = "";
  document.getElementById("macAnchor").value = "";
  document.getElementById("zonaAnchor").innerHTML = `<option value="">-- Selecciona zona --</option>`;
  document.getElementById("descripcionAnchor").value = "";
}

function cargarZonasAnchor(selectedId = "") {
  fetch(`${API_BASE}/zonas`)
    .then(res => res.json())
    .then(zonas => {
      const select = document.getElementById("zonaAnchor");
      select.innerHTML = `<option value="">-- Selecciona zona --</option>`;
      zonas.forEach(zona => {
        const opt = document.createElement("option");
        opt.value = zona.id;
        opt.textContent = zona.nombre;
        if (selectedId && zona.id == selectedId) opt.selected = true;
        select.appendChild(opt);
      });
    });
}

function abrirModalAnchor() {
  const modal = new bootstrap.Modal(document.getElementById('modalAnchor'));
  modal.show();
}

function editarAnchor(id) {
  fetch(`${API_BASE}/anchors/${id}`)
    .then(res => res.json())
    .then(anchor => {
      document.getElementById("anchorId").value = anchor.id;
      document.getElementById("codigoAnchor").value = anchor.codigo;
      document.getElementById("macAnchor").value = anchor.mac;
      cargarZonasAnchor(anchor.zona_id);
      document.getElementById("descripcionAnchor").value = anchor.descripcion || "";
      abrirModalAnchor();
    });
}

function guardarAnchor() {
  const id = document.getElementById("anchorId").value;
  const body = {
    codigo: document.getElementById("codigoAnchor").value,
    mac: document.getElementById("macAnchor").value,
    zona_id: document.getElementById("zonaAnchor").value ? parseInt(document.getElementById("zonaAnchor").value) : null,
    descripcion: document.getElementById("descripcionAnchor").value
  };

  const url = id ? `${API_BASE}/anchors/${id}` : `${API_BASE}/anchors`;
  const method = id ? "PUT" : "POST";

  fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
    .then(() => {
      bootstrap.Modal.getInstance(document.getElementById('modalAnchor')).hide();
      listarAnchors();
    });
}

function eliminarAnchor(id) {
  if (confirm("¿Seguro que quieres eliminar este anchor?")) {
    fetch(`${API_BASE}/anchors/${id}`, { method: "DELETE" })
      .then(() => listarAnchors());
  }
}
