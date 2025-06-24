document.addEventListener("view:vehiculos", initVehiculosView);

let vehiculosCache = []; // Para filtro rápido

function initVehiculosView() {
  listarVehiculos();

  document.getElementById('btnNuevoVehiculo').onclick = () => {
    limpiarFormularioVehiculo();
    cargarTagsLibres();
    abrirModalVehiculo();
  };

  document.getElementById('formVehiculo').onsubmit = function (e) {
    e.preventDefault();
    guardarVehiculo();
  };

  document.getElementById('filtroVehiculo').oninput = function () {
    filtrarVehiculos(this.value);
  };
}

function listarVehiculos() {
  fetch(`${API_BASE}/vehiculos`)
    .then(res => res.json())
    .then(data => {
      vehiculosCache = data;
      renderTablaVehiculos(data);
    });
}

function renderTablaVehiculos(data) {
  const tbody = document.querySelector("#tablaVehiculos tbody");
  tbody.innerHTML = "";
  if (!Array.isArray(data)) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Error al cargar vehículos</td></tr>`;
    return;
  }
  data.forEach(vehiculo => {
    const tagTexto = vehiculo.tag_id ? `<span class="badge bg-success">${vehiculo.tag_id}</span>` : `<span class="text-muted">Sin asignar</span>`;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${vehiculo.id}</td>
      <td>${vehiculo.matricula}</td>
      <td>${vehiculo.bastidor}</td>
      <td>${vehiculo.referencia}</td>
      <td>${vehiculo.estado}</td>
      <td>${tagTexto}</td>
      <td>
        <button class="btn btn-sm btn-warning me-1" data-edit-vehiculo="${vehiculo.id}"><i class="fa fa-edit"></i></button>
        <button class="btn btn-sm btn-danger" data-delete-vehiculo="${vehiculo.id}"><i class="fa fa-trash"></i></button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-edit-vehiculo]").forEach(btn => {
    btn.onclick = () => editarVehiculo(btn.getAttribute("data-edit-vehiculo"));
  });
  tbody.querySelectorAll("[data-delete-vehiculo]").forEach(btn => {
    btn.onclick = () => eliminarVehiculo(btn.getAttribute("data-delete-vehiculo"));
  });
}

function filtrarVehiculos(texto) {
  texto = texto.trim().toLowerCase();
  if (!texto) {
    renderTablaVehiculos(vehiculosCache);
    return;
  }
  const filtrados = vehiculosCache.filter(v =>
    v.matricula.toLowerCase().includes(texto) || v.bastidor.toLowerCase().includes(texto)
  );
  renderTablaVehiculos(filtrados);
}

function limpiarFormularioVehiculo() {
  document.getElementById("vehiculoId").value = "";
  document.getElementById("matricula").value = "";
  document.getElementById("bastidor").value = "";
  document.getElementById("referencia").value = "";
  document.getElementById("estado").value = "activo";
  cargarTagsLibres(); // Por si se va a crear otro después
  document.getElementById("asignarTag").innerHTML = '<option value="">-- Sin asignar --</option>';
}

function abrirModalVehiculo() {
  const modal = new bootstrap.Modal(document.getElementById('modalVehiculo'));
  modal.show();
}

function editarVehiculo(id) {
  fetch(`${API_BASE}/vehiculos/${id}`)
    .then(res => res.json())
    .then(vehiculo => {
      document.getElementById("vehiculoId").value = vehiculo.id;
      document.getElementById("matricula").value = vehiculo.matricula;
      document.getElementById("bastidor").value = vehiculo.bastidor;
      document.getElementById("referencia").value = vehiculo.referencia;
      document.getElementById("estado").value = vehiculo.estado;

      // Cargar tags libres + el asignado si ya tiene
      cargarTagsLibres(vehiculo.tag_id);
      abrirModalVehiculo();
    });
}

// Carga tags libres en el select, opcionalmente añade el ya asignado
function cargarTagsLibres(tagAsignado = null) {
  fetch(`${API_BASE}/tags`)
    .then(res => res.json())
    .then(tags => {
      const select = document.getElementById("asignarTag");
      select.innerHTML = '<option value="">-- Sin asignar --</option>';
      tags.filter(t => t.estado === "libre" || (tagAsignado && t.id === tagAsignado)).forEach(tag => {
        const opt = document.createElement("option");
        opt.value = tag.id;
        opt.textContent = `${tag.codigo} (${tag.mac})`;
        if (tagAsignado && tag.id === tagAsignado) opt.selected = true;
        select.appendChild(opt);
      });
    });
}

function guardarVehiculo() {
  const id = document.getElementById("vehiculoId").value;
  const body = {
    matricula: document.getElementById("matricula").value,
    bastidor: document.getElementById("bastidor").value,
    referencia: document.getElementById("referencia").value,
    estado: document.getElementById("estado").value,
    tag_id: document.getElementById("asignarTag").value || null
  };

  const url = id ? `${API_BASE}/vehiculos/${id}` : `${API_BASE}/vehiculos`;
  const method = id ? "PUT" : "POST";

  fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
    .then(() => {
      // IMPORTANTE: tras guardar, asigna el tag si procede
      const tagId = document.getElementById("asignarTag").value;
      if (tagId) {
        fetch(`${API_BASE}/tags/${tagId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ estado: "asignado" })
        }).then(() => {
          bootstrap.Modal.getInstance(document.getElementById('modalVehiculo')).hide();
          listarVehiculos();
        });
      } else {
        bootstrap.Modal.getInstance(document.getElementById('modalVehiculo')).hide();
        listarVehiculos();
      }
    });
}

function eliminarVehiculo(id) {
  if (confirm("¿Seguro que quieres eliminar este vehículo?")) {
    fetch(`${API_BASE}/vehiculos/${id}`, { method: "DELETE" })
      .then(() => listarVehiculos());
  }
}
