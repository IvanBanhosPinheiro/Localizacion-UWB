document.addEventListener("view:inicio", cargarDashboard);

function cargarDashboard() {
  // Vehículos
  fetch(`${API_BASE}/vehiculos`)
    .then(res => res.json())
    .then(data => {
      document.getElementById('numVehiculos').textContent = Array.isArray(data) ? data.length : '0';
    });

  // Tags y su estado
  fetch(`${API_BASE}/tags`)
    .then(res => res.json())
    .then(tags => {
      document.getElementById('numTags').textContent = Array.isArray(tags) ? tags.length : '0';
      // Resumen visual de estados
      const estados = { libre: 0, asignado: 0, en_prueba: 0, fuera_de_servicio: 0 };
      tags.forEach(t => { if (estados[t.estado] !== undefined) estados[t.estado]++; });
      document.getElementById('resumenTags').innerHTML = `
        <div class="text-center"><span class="badge bg-success mb-1">${estados.libre}</span><div class="small">Libres</div></div>
        <div class="text-center"><span class="badge bg-primary mb-1">${estados.asignado}</span><div class="small">Asignados</div></div>
        <div class="text-center"><span class="badge bg-warning mb-1 text-dark">${estados.en_prueba}</span><div class="small">En prueba</div></div>
        <div class="text-center"><span class="badge bg-secondary mb-1">${estados.fuera_de_servicio}</span><div class="small">Fuera de servicio</div></div>
      `;
    });

  // Alertas: totales, no leídas, últimas 5
  fetch(`${API_BASE}/alertas`)
    .then(res => res.json())
    .then(alertas => {
      if (!Array.isArray(alertas)) alertas = [];
      document.getElementById('numAlertasTotales').textContent = alertas.length;
      const noLeidas = alertas.filter(a => a.leido === false || a.leido === 0).length;
      document.getElementById('numAlertasNoLeidas').textContent = noLeidas;
      // Mostrar últimas alertas (5)
      const ul = document.getElementById('ultimasAlertas');
      ul.innerHTML = '';
      alertas
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 5)
        .forEach(a => {
          const icon = a.leido ? 'fa-circle' : 'fa-circle-exclamation text-danger';
          ul.innerHTML += `
            <li class="list-group-item d-flex align-items-center">
              <i class="fa ${icon} me-2"></i>
              <span class="me-2 fw-bold">${a.tipo.replace(/_/g,' ')}</span>
              <span class="flex-grow-1">${a.descripcion ? a.descripcion : ''}</span>
              <span class="badge bg-light text-muted">${a.timestamp ? new Date(a.timestamp).toLocaleString() : ''}</span>
            </li>`;
        });
      if (!ul.innerHTML) ul.innerHTML = `<li class="list-group-item text-muted">No hay alertas registradas.</li>`;
    });
}
