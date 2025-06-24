document.addEventListener("view:planos", initPlanosView);

function initPlanosView() {
  listarPlanos();
  document.getElementById('btnNuevoPlano').onclick = () => {
    limpiarFormularioPlano();
    cargarZonasPlano();
    abrirModalPlano();
  };
  document.getElementById('formPlano').onsubmit = function (e) {
    e.preventDefault();
    guardarPlano();
  };
}

function listarPlanos() {
  fetch(`${API_BASE}/planos`)
    .then(res => res.json())
    .then(planos => {
      const tbody = document.querySelector("#tablaPlanos tbody");
      tbody.innerHTML = "";
      fetch(`${API_BASE}/zonas`)
        .then(res => res.json())
        .then(zonas => {
          planos.forEach(plano => {
            const zona = zonas.find(z => z.id === plano.zona_id);
            const tr = document.createElement("tr");
            tr.innerHTML = `
              <td>${plano.id}</td>
              <td>${plano.nombre}</td>
              <td>${zona ? zona.nombre : '<span class="text-muted">Sin zona</span>'}</td>
              <td>
                <button class="btn btn-sm btn-primary me-1" data-edit-plano="${plano.id}"><i class="fa fa-edit"></i></button>
                <button class="btn btn-sm btn-success me-1" data-editor-plano="${plano.id}"><i class="fa fa-vector-square"></i> Editar plano</button>
                <button class="btn btn-sm btn-danger" data-delete-plano="${plano.id}"><i class="fa fa-trash"></i></button>
              </td>
            `;
            tbody.appendChild(tr);
          });
          tbody.querySelectorAll("[data-edit-plano]").forEach(btn => {
            btn.onclick = () => editarPlano(btn.getAttribute("data-edit-plano"));
          });
          tbody.querySelectorAll("[data-editor-plano]").forEach(btn => {
            btn.onclick = () => abrirEditorPlano(btn.getAttribute("data-editor-plano"));
          });
          tbody.querySelectorAll("[data-delete-plano]").forEach(btn => {
            btn.onclick = () => eliminarPlano(btn.getAttribute("data-delete-plano"));
          });
        });
    });
}

function limpiarFormularioPlano() {
  document.getElementById("planoId").value = "";
  document.getElementById("nombrePlano").value = "";
  cargarZonasPlano();
}

function cargarZonasPlano(selectedId = "") {
  fetch(`${API_BASE}/zonas`)
    .then(res => res.json())
    .then(zonas => {
      const select = document.getElementById("zonaPlano");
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

function abrirModalPlano() {
  const modal = new bootstrap.Modal(document.getElementById('modalPlano'));
  modal.show();
}

function editarPlano(id) {
  fetch(`${API_BASE}/planos/${id}`)
    .then(res => res.json())
    .then(plano => {
      document.getElementById("planoId").value = plano.id;
      document.getElementById("nombrePlano").value = plano.nombre;
      cargarZonasPlano(plano.zona_id);
      abrirModalPlano();
    });
}

function guardarPlano() {
  const id = document.getElementById("planoId").value;
  const body = {
    nombre: document.getElementById("nombrePlano").value,
    zona_id: document.getElementById("zonaPlano").value ? parseInt(document.getElementById("zonaPlano").value) : null,
    svg: "" // Al crear plano nuevo se deja vacío, el editor lo actualizará después
  };
  const url = id ? `${API_BASE}/planos/${id}` : `${API_BASE}/planos`;
  const method = id ? "PUT" : "POST";
  fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
    .then(() => {
      bootstrap.Modal.getInstance(document.getElementById('modalPlano')).hide();
      listarPlanos();
    });
}

function eliminarPlano(id) {
  if (confirm("¿Seguro que quieres eliminar este plano?")) {
    fetch(`${API_BASE}/planos/${id}`, { method: "DELETE" })
      .then(() => listarPlanos());
  }
}

// Navegar a la vista de editor visual de plano
function abrirEditorPlano(planoId) {
  window.dispatchEvent(new CustomEvent("view:editorplano", { detail: { planoId } }));
}
