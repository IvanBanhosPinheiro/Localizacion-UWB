document.addEventListener("view:tags", initTagsView);

function initTagsView() {
  listarTags();

  // Botón nuevo tag
  document.getElementById('btnNuevoTag').onclick = () => {
    limpiarFormularioTag();
    abrirModalTag();
  };

  // Guardar (crear/editar) tag
  document.getElementById('formTag').onsubmit = function (e) {
    e.preventDefault();
    guardarTag();
  };
}

function listarTags() {
  fetch(`${API_BASE}/tags`)
    .then(res => res.json())
    .then(data => {
      const tbody = document.querySelector("#tablaTags tbody");
      tbody.innerHTML = "";
      if (!Array.isArray(data)) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">Error al cargar tags</td></tr>`;
        return;
      }
      data.forEach(tag => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${tag.id}</td>
          <td>${tag.codigo}</td>
          <td>${tag.mac}</td>
          <td>${tag.estado}</td>
          <td>${tag.bateria}</td>
          <td>
            <button class="btn btn-sm btn-warning me-1" data-edit-tag="${tag.id}"><i class="fa fa-edit"></i></button>
            <button class="btn btn-sm btn-danger me-1" data-delete-tag="${tag.id}"><i class="fa fa-trash"></i></button>
            ${renderBotonAccionTag(tag)}
          </td>
        `;
        tbody.appendChild(tr);
      });

      // Delegación para botones
      tbody.querySelectorAll("[data-edit-tag]").forEach(btn => {
        btn.onclick = () => editarTag(btn.getAttribute("data-edit-tag"));
      });
      tbody.querySelectorAll("[data-delete-tag]").forEach(btn => {
        btn.onclick = () => eliminarTag(btn.getAttribute("data-delete-tag"));
      });
      tbody.querySelectorAll("[data-asignar-tag]").forEach(btn => {
        btn.onclick = () => abrirModalAsignarTag(btn.getAttribute("data-asignar-tag"));
      });
      tbody.querySelectorAll("[data-desasignar-tag]").forEach(btn => {
        btn.onclick = () => abrirModalDesasignarTag(btn.getAttribute("data-desasignar-tag"));
      });
    })
    .catch(() => {
      const tbody = document.querySelector("#tablaTags tbody");
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">No se pudo cargar la lista de tags</td></tr>`;
    });
}

function renderBotonAccionTag(tag) {
  if (tag.estado === "libre") {
    return `<button class="btn btn-sm btn-success" data-asignar-tag="${tag.id}">
      <i class="fa fa-link"></i> Asignar
    </button>`;
  } else if (tag.estado === "asignado") {
    return `<button class="btn btn-sm btn-danger" data-desasignar-tag="${tag.id}">
      <i class="fa fa-unlink"></i> Desasignar
    </button>`;
  }
  return `<button class="btn btn-sm btn-secondary" disabled>
    <i class="fa fa-minus"></i> No disponible
  </button>`;
}

function limpiarFormularioTag() {
  document.getElementById("tagId").value = "";
  document.getElementById("codigo").value = "";
  document.getElementById("mac").value = "";
  document.getElementById("estado").value = "libre";
  document.getElementById("bateria").value = "";
  document.getElementById("observaciones").value = "";
}

function abrirModalTag() {
  const modal = new bootstrap.Modal(document.getElementById('modalTag'));
  modal.show();
}

function editarTag(id) {
  fetch(`${API_BASE}/tags/${id}`)
    .then(res => res.json())
    .then(tag => {
      document.getElementById("tagId").value = tag.id;
      document.getElementById("codigo").value = tag.codigo;
      document.getElementById("mac").value = tag.mac;
      document.getElementById("estado").value = tag.estado;
      document.getElementById("bateria").value = tag.bateria;
      document.getElementById("observaciones").value = tag.observaciones || "";
      abrirModalTag();
    });
}

function guardarTag() {
  const id = document.getElementById("tagId").value;
  const body = {
    codigo: document.getElementById("codigo").value,
    mac: document.getElementById("mac").value,
    estado: document.getElementById("estado").value,
    bateria: parseInt(document.getElementById("bateria").value),
    observaciones: document.getElementById("observaciones").value
  };

  const url = id ? `${API_BASE}/tags/${id}` : `${API_BASE}/tags`;
  const method = id ? "PUT" : "POST";

  fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
    .then(() => {
      bootstrap.Modal.getInstance(document.getElementById('modalTag')).hide();
      listarTags();
    });
}

function eliminarTag(id) {
  if (confirm("¿Seguro que quieres eliminar este tag?")) {
    fetch(`${API_BASE}/tags/${id}`, { method: "DELETE" })
      .then(() => listarTags());
  }
}

// Modal para asignar tag a vehículo
function abrirModalAsignarTag(tagId) {
  document.getElementById("modalAccionTagLabel").textContent = "Asignar Tag";
  const contenido = document.getElementById("contenidoAccionTag");
  const footer = document.getElementById("footerAccionTag");
  contenido.innerHTML = `
    <input type="text" class="form-control mb-2" id="buscarVehiculoAsignar" placeholder="Buscar matrícula o bastidor...">
    <div id="listaVehiculosAsignar"></div>
  `;
  footer.innerHTML = `<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>`;
  let selectedVehiculoId = null;

  document.getElementById("buscarVehiculoAsignar").oninput = function() {
    const q = this.value.trim();
    if (q.length < 2) {
      document.getElementById("listaVehiculosAsignar").innerHTML = "";
      return;
    }
    fetch(`${API_BASE}/vehiculos`)
      .then(r => r.json())
      .then(vehiculos => {
        const resultados = vehiculos.filter(v =>
          v.matricula.toLowerCase().includes(q.toLowerCase()) ||
          v.bastidor.toLowerCase().includes(q.toLowerCase())
        );
        if (resultados.length === 0) {
          document.getElementById("listaVehiculosAsignar").innerHTML = `<div class="text-muted">No se encontraron vehículos</div>`;
          return;
        }
        document.getElementById("listaVehiculosAsignar").innerHTML = resultados.map(v =>
          `<button type="button" class="list-group-item list-group-item-action" data-idvehiculo="${v.id}">
            ${v.matricula} - ${v.bastidor} <span class="text-muted">(${v.referencia})</span>
          </button>`
        ).join("");
        document.querySelectorAll("[data-idvehiculo]").forEach(btn => {
          btn.onclick = () => {
            selectedVehiculoId = btn.getAttribute("data-idvehiculo");
            document.querySelectorAll("[data-idvehiculo]").forEach(x => x.classList.remove("active"));
            btn.classList.add("active");
            if (!footer.querySelector("[type=submit]")) {
              const btnConfirm = document.createElement("button");
              btnConfirm.type = "submit";
              btnConfirm.className = "btn btn-success";
              btnConfirm.textContent = "Asignar";
              footer.appendChild(btnConfirm);
              document.getElementById("formAccionTag").onsubmit = function(e) {
                e.preventDefault();
                fetch(`${API_BASE}/tags/${tagId}/asignar/${selectedVehiculoId}`, { method: "PUT" })
                  .then(() => {
                    bootstrap.Modal.getInstance(document.getElementById('modalAccionTag')).hide();
                    listarTags();
                  });
              };
            }
          };
        });
      });
  };

  const modal = new bootstrap.Modal(document.getElementById('modalAccionTag'));
  modal.show();
}

// Modal para desasignar tag de vehículo
function abrirModalDesasignarTag(tagId) {
  fetch(`${API_BASE}/tags/${tagId}`)
    .then(r => r.json())
    .then(tag => {
      fetch(`${API_BASE}/vehiculos`)
        .then(r2 => r2.json())
        .then(vehiculos => {
          const vehiculo = vehiculos.find(v => v.tag_id == tagId);
          document.getElementById("modalAccionTagLabel").textContent = "Desasignar Tag";
          const contenido = document.getElementById("contenidoAccionTag");
          contenido.innerHTML = vehiculo
            ? `<div>
                <strong>Vehículo asignado:</strong><br>
                Matrícula: ${vehiculo.matricula}<br>
                Bastidor: ${vehiculo.bastidor}<br>
                Referencia: ${vehiculo.referencia}
              </div>`
            : `<div class="text-danger">No se encontró el vehículo asignado.</div>`;
          const footer = document.getElementById("footerAccionTag");
          footer.innerHTML = `
            <button type="submit" class="btn btn-danger">Desasignar</button>
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
          `;
          document.getElementById("formAccionTag").onsubmit = function(e) {
            e.preventDefault();
            fetch(`${API_BASE}/tags/${tagId}/desasignar`, { method: "PUT" })
              .then(() => {
                bootstrap.Modal.getInstance(document.getElementById('modalAccionTag')).hide();
                listarTags();
              });
          };
          const modal = new bootstrap.Modal(document.getElementById('modalAccionTag'));
          modal.show();
        });
    });
}
