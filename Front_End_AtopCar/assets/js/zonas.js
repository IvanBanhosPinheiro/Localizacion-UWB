document.addEventListener("view:zonas", initZonasView);

function initZonasView() {
  listarZonas();

  document.getElementById('btnNuevaZona').onclick = () => {
    limpiarFormularioZona();
    abrirModalZona();
  };

  document.getElementById('formZona').onsubmit = function (e) {
    e.preventDefault();
    guardarZona();
  };
}

function listarZonas() {
  fetch(`${API_BASE}/zonas`)
    .then(res => res.json())
    .then(data => {
      const tbody = document.querySelector("#tablaZonas tbody");
      tbody.innerHTML = "";
      if (!Array.isArray(data)) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">Error al cargar zonas</td></tr>`;
        return;
      }
      data.forEach(zona => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${zona.id}</td>
          <td>${zona.nombre}</td>
          <td>${zona.tipo || ''}</td>
          <td>
            <span class="badge rounded-pill" style="background-color: ${zona.color_hex};">${zona.color_hex}</span>
          </td>
          <td>
            <button class="btn btn-sm btn-warning me-1" data-edit-zona="${zona.id}"><i class="fa fa-edit"></i></button>
            <button class="btn btn-sm btn-danger" data-delete-zona="${zona.id}"><i class="fa fa-trash"></i></button>
          </td>
        `;
        tbody.appendChild(tr);
      });

      tbody.querySelectorAll("[data-edit-zona]").forEach(btn => {
        btn.onclick = () => editarZona(btn.getAttribute("data-edit-zona"));
      });
      tbody.querySelectorAll("[data-delete-zona]").forEach(btn => {
        btn.onclick = () => eliminarZona(btn.getAttribute("data-delete-zona"));
      });
    })
    .catch(() => {
      const tbody = document.querySelector("#tablaZonas tbody");
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">No se pudo cargar la lista de zonas</td></tr>`;
    });
}

function limpiarFormularioZona() {
  document.getElementById("zonaId").value = "";
  document.getElementById("nombreZona").value = "";
  document.getElementById("tipoZona").value = "otros";
  document.getElementById("colorZona").value = "#ff8500";
}

function abrirModalZona() {
  const modal = new bootstrap.Modal(document.getElementById('modalZona'));
  modal.show();
}

function editarZona(id) {
  fetch(`${API_BASE}/zonas/${id}`)
    .then(res => res.json())
    .then(zona => {
      document.getElementById("zonaId").value = zona.id;
      document.getElementById("nombreZona").value = zona.nombre;
      document.getElementById("tipoZona").value = zona.tipo || "otros";
      document.getElementById("colorZona").value = zona.color_hex || "#ff8500";
      abrirModalZona();
    });
}

function guardarZona() {
  const id = document.getElementById("zonaId").value;
  const body = {
    nombre: document.getElementById("nombreZona").value,
    tipo: document.getElementById("tipoZona").value,
    color_hex: document.getElementById("colorZona").value
    // Si el backend pide taller_id, puedes añadir aquí: taller_id: valor
  };

  const url = id ? `${API_BASE}/zonas/${id}` : `${API_BASE}/zonas`;
  const method = id ? "PUT" : "POST";

  fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
    .then(() => {
      bootstrap.Modal.getInstance(document.getElementById('modalZona')).hide();
      listarZonas();
    });
}

function eliminarZona(id) {
  if (confirm("¿Seguro que quieres eliminar esta zona?")) {
    fetch(`${API_BASE}/zonas/${id}`, { method: "DELETE" })
      .then(() => listarZonas());
  }
}
