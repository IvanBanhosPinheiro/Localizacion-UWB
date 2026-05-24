import React, { useState, useEffect, useRef } from 'react';

const API_BASE = "http://localhost:8000/api";

function App() {
  const [activeView, setActiveView] = useState('inicio');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  // States para cada entidad
  const [talleres, setTalleres] = useState([]);
  const [zonas, setZonas] = useState([]);
  const [anchors, setAnchors] = useState([]);
  const [tags, setTags] = useState([]);
  const [vehiculos, setVehiculos] = useState([]);
  const [posiciones, setPosiciones] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [planos, setPlanos] = useState([]);

  // States para Modales y Formularios
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState(''); // 'vehiculo', 'tag', 'anchor', 'zona', 'plano'
  const [selectedItem, setSelectedItem] = useState(null);
  const [formValues, setFormValues] = useState({});

  // States para Visualización y Editor
  const [activePlanoId, setActivePlanoId] = useState('');
  const [selectedVehiculoId, setSelectedVehiculoId] = useState(null);
  const [buscarTermino, setBuscarTermino] = useState('');
  const [draggingAnchor, setDraggingAnchor] = useState(null); // { id, offset: {x, y} }
  const [editingPlanoId, setEditingPlanoId] = useState(null); // Para el editor de plano interactivo
  const [escala, setEscala] = useState(10); // 1 px = 10 cm

  // Referencia para calcular coordenadas del mouse en el SVG
  const svgRef = useRef(null);

  // Cargar datos periódicos (Alertas y Posiciones)
  useEffect(() => {
    cargarAlertas();
    cargarPosiciones();
    cargarTags();
    cargarVehiculos();
    cargarAnchors();
    cargarZonas();
    cargarPlanos();

    // Loop de polling cada 3 segundos para posiciones y alertas
    const interval = setInterval(() => {
      cargarPosiciones();
      cargarAlertas();
      cargarTags(); // Para actualizar batería / última comunicación
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  // Funciones de carga de API
  const cargarPlanos = () => fetch(`${API_BASE}/planos/`).then(r => r.json()).then(setPlanos).catch(console.error);
  const cargarZonas = () => fetch(`${API_BASE}/zonas/`).then(r => r.json()).then(setZonas).catch(console.error);
  const cargarAnchors = () => fetch(`${API_BASE}/anchors/`).then(r => r.json()).then(setAnchors).catch(console.error);
  const cargarTags = () => fetch(`${API_BASE}/tags/`).then(r => r.json()).then(setTags).catch(console.error);
  const cargarVehiculos = () => fetch(`${API_BASE}/vehiculos/`).then(r => r.json()).then(setVehiculos).catch(console.error);
  const cargarPosiciones = () => fetch(`${API_BASE}/posiciones/latest`).then(r => r.json()).then(setPosiciones).catch(console.error);
  const cargarAlertas = () => fetch(`${API_BASE}/alertas/`).then(r => r.json()).then(setAlertas).catch(console.error);

  // --- Operaciones de Modificación ---
  const handleOpenModal = (type, item = null) => {
    setModalType(type);
    setSelectedItem(item);
    if (item) {
      setFormValues(item);
    } else {
      setFormValues({});
    }
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    let url = "";
    let method = selectedItem ? "PUT" : "POST";
    
    if (modalType === 'vehiculo') {
      url = selectedItem ? `${API_BASE}/vehiculos/${selectedItem.id}` : `${API_BASE}/vehiculos/`;
    } else if (modalType === 'tag') {
      url = selectedItem ? `${API_BASE}/tags/${selectedItem.id}` : `${API_BASE}/tags/`;
    } else if (modalType === 'anchor') {
      url = selectedItem ? `${API_BASE}/anchors/${selectedItem.id}` : `${API_BASE}/anchors/`;
    } else if (modalType === 'zona') {
      url = selectedItem ? `${API_BASE}/zonas/${selectedItem.id}` : `${API_BASE}/zonas/`;
    } else if (modalType === 'plano') {
      url = selectedItem ? `${API_BASE}/planos/${selectedItem.id}` : `${API_BASE}/planos/`;
    }

    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formValues)
      });
      
      if (response.ok) {
        setShowModal(false);
        // Recargar datos
        cargarPlanos();
        cargarZonas();
        cargarAnchors();
        cargarTags();
        cargarVehiculos();
      } else {
        const errorData = await response.json();
        alert(`Error: ${errorData.detail || errorData.error || "No se pudo guardar"}`);
      }
    } catch (err) {
      console.error(err);
      alert("Error de conexión");
    }
  };

  const handleDelete = async (type, id) => {
    if (!confirm("¿Estás seguro de que deseas eliminar este elemento?")) return;
    let url = "";
    if (type === 'vehiculo') url = `${API_BASE}/vehiculos/${id}`;
    if (type === 'tag') url = `${API_BASE}/tags/${id}`;
    if (type === 'anchor') url = `${API_BASE}/anchors/${id}`;
    if (type === 'zona') url = `${API_BASE}/zonas/${id}`;
    if (type === 'plano') url = `${API_BASE}/planos/${id}`;

    try {
      const response = await fetch(url, { method: "DELETE" });
      if (response.ok) {
        cargarPlanos();
        cargarZonas();
        cargarAnchors();
        cargarTags();
        cargarVehiculos();
      } else {
        const errorData = await response.json();
        alert(`Error: ${errorData.detail || "No se pudo eliminar"}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const markAlertaLeida = async (id) => {
    try {
      await fetch(`${API_BASE}/alertas/${id}/leer`, { method: "PUT" });
      cargarAlertas();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleAnchor = async (id) => {
    try {
      await fetch(`${API_BASE}/anchors/${id}/toggle-activo`, { method: "PUT" });
      cargarAnchors();
    } catch (err) {
      console.error(err);
    }
  };

  // --- Lógica del Editor de Planos SVG Drag-and-Drop ---
  const handleAnchorMouseDown = (e, anchorId) => {
    e.stopPropagation();
    const anchor = anchors.find(a => a.id === anchorId);
    if (!anchor || !svgRef.current) return;
    
    // Obtener las coordenadas del mouse dentro del SVG
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    setDraggingAnchor({
      id: anchorId,
      offsetX: mouseX - (anchor.x || 50),
      offsetY: mouseY - (anchor.y || 50)
    });
  };

  const handleSvgMouseMove = (e) => {
    if (!draggingAnchor || !svgRef.current) return;
    
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Nuevas coordenadas locales de la celda
    const newX = Math.max(10, Math.min(rect.width - 10, mouseX - draggingAnchor.offsetX));
    const newY = Math.max(10, Math.min(rect.height - 10, mouseY - draggingAnchor.offsetY));
    
    // Actualizar en el estado local de anchors
    setAnchors(prev => prev.map(a => a.id === draggingAnchor.id ? { ...a, x: Math.round(newX), y: Math.round(newY) } : a));
  };

  const handleSvgMouseUp = async () => {
    if (!draggingAnchor) return;
    
    const anchorId = draggingAnchor.id;
    const anchorObj = anchors.find(a => a.id === anchorId);
    setDraggingAnchor(null);
    
    if (!anchorObj) return;

    // Guardar posición en backend
    try {
      await fetch(`${API_BASE}/anchors/${anchorId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...anchorObj,
          x: anchorObj.x,
          y: anchorObj.y
        })
      });
    } catch (err) {
      console.error("Error guardando posición de anchor:", err);
    }
  };

  // --- RENDERIZADO DE VISTAS ---

  // Vista 1: Inicio / Dashboard
  const renderInicio = () => {
    const vehiculosActivos = vehiculos.filter(v => v.estado === 'activo').length;
    const tagsLibres = tags.filter(t => t.estado === 'libre').length;
    const alertasNoLeidas = alertas.filter(a => !a.leido).length;

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Panel de Control</h2>
            <p style={{ color: '#94a3b8' }}>Localización UWB de Vehículos AtopCAR</p>
          </div>
          <button className="btn-primary" onClick={() => setActiveView('visualizar-taller')}>
            <i className="fas fa-warehouse"></i> Ver Mapa Taller
          </button>
        </div>

        <div className="stats-grid">
          <div className="glass-card stat-card">
            <div className="stat-icon orange"><i className="fas fa-car"></i></div>
            <div className="stat-info">
              <h3>{vehiculosActivos}</h3>
              <p>Vehículos Activos</p>
            </div>
          </div>
          <div className="glass-card stat-card">
            <div className="stat-icon blue"><i className="fas fa-microchip"></i></div>
            <div className="stat-info">
              <h3>{tags.length}</h3>
              <p>Tags Totales</p>
            </div>
          </div>
          <div className="glass-card stat-card">
            <div className="stat-icon green"><i className="fas fa-battery-half"></i></div>
            <div className="stat-info">
              <h3>{tagsLibres}</h3>
              <p>Tags Libres</p>
            </div>
          </div>
          <div className="glass-card stat-card">
            <div className="stat-icon red"><i className="fas fa-bell"></i></div>
            <div className="stat-info">
              <h3>{alertasNoLeidas}</h3>
              <p>Alertas sin Leer</p>
            </div>
          </div>
        </div>

        <div className="dashboard-layout">
          {/* Alertas */}
          <div className="glass-card">
            <div className="card-title"><i className="fas fa-exclamation-triangle" style={{ color: '#f72585' }}></i> Últimas Alertas</div>
            <div className="custom-list">
              {alertas.slice(0, 6).map(alerta => (
                <div key={alerta.id} className="list-item" style={{ borderLeft: alerta.leido ? '3px solid rgba(255,255,255,0.05)' : '3px solid #f72585' }}>
                  <div>
                    <span style={{ fontWeight: '600', marginRight: '10px', textTransform: 'capitalize' }}>
                      {alerta.tipo.replace('_', ' ')}
                    </span>
                    <span style={{ color: '#94a3b8', fontSize: '14px' }}>{alerta.descripcion}</span>
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                      {new Date(alerta.timestamp).toLocaleString()}
                    </div>
                  </div>
                  {!alerta.leido && (
                    <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => markAlertaLeida(alerta.id)}>
                      Marcar leída
                    </button>
                  )}
                </div>
              ))}
              {alertas.length === 0 && <p style={{ color: '#64748b', textAlign: 'center' }}>No hay alertas registradas.</p>}
            </div>
          </div>

          {/* Estado de Baterías de Tags */}
          <div className="glass-card">
            <div className="card-title"><i className="fas fa-battery-three-quarters" style={{ color: '#2ec4b6' }}></i> Baterías de Tags</div>
            <div className="custom-list" style={{ gap: '15px' }}>
              {tags.map(tag => {
                let batColor = "#2ec4b6"; // green
                if (tag.bateria < 30) batColor = "#f72585"; // red
                else if (tag.bateria < 60) batColor = "#ff7f11"; // orange

                return (
                  <div key={tag.id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                      <span style={{ fontWeight: '600' }}>Tag {tag.codigo} ({tag.mac})</span>
                      <span style={{ color: batColor, fontWeight: '700' }}>{tag.bateria}%</span>
                    </div>
                    <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${tag.bateria}%`, height: '100%', background: batColor, borderRadius: '4px' }}></div>
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      Refresco: {tag.sleep_interval}s | Última com: {tag.ultima_comunicacion ? new Date(tag.ultima_comunicacion).toLocaleString() : 'Nunca'}
                    </div>
                  </div>
                );
              })}
              {tags.length === 0 && <p style={{ color: '#64748b', textAlign: 'center' }}>No hay tags registrados.</p>}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Vista 2: Visualizar Taller (Visualizador Interactivo SVG con polling)
  const renderVisualizarTaller = () => {
    // Buscar plano seleccionado
    const activePlano = planos.find(p => p.id === parseInt(activePlanoId)) || planos[0];
    
    // Filtrar vehículos que coincidan con la búsqueda
    const vehiculosFiltrados = vehiculos.filter(v => {
      if (!buscarTermino) return true;
      const term = buscarTermino.toLowerCase();
      return (
        (v.matricula && v.matricula.toLowerCase().includes(term)) ||
        (v.bastidor && v.bastidor.toLowerCase().includes(term)) ||
        (v.referencia && v.referencia.toLowerCase().includes(term))
      );
    });

    return (
      <div>
        <div style={{ marginBottom: '30px' }}>
          <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Mapa Visualizador del Taller</h2>
          <p style={{ color: '#94a3b8' }}>Posiciones calculadas por UWB y compensación de altura Z en tiempo real.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '24px' }}>
          {/* Lienzo SVG */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <div className="form-group" style={{ margin: 0, flexGrow: 1 }}>
                <select className="form-control" value={activePlanoId} onChange={(e) => setActivePlanoId(e.target.value)}>
                  {planos.map(p => (
                    <option key={p.id} value={p.id}>{p.nombre}</option>
                  ))}
                  {planos.length === 0 && <option value="">-- No hay planos registrados --</option>}
                </select>
              </div>
              <div style={{ fontSize: '14px', color: '#94a3b8' }}>
                <i className="fas fa-info-circle"></i> Refrescando posiciones automáticamente cada 3s
              </div>
            </div>

            <div className="plano-viewport" style={{ height: '550px' }}>
              {activePlano ? (
                <svg className="plano-svg" width="800" height="500" viewBox="0 0 800 500" style={{ border: '1px dashed rgba(255,255,255,0.1)', borderRadius: '10px' }}>
                  {/* Imagen de plano SVG de fondo si existe */}
                  {activePlano.svg && activePlano.svg.startsWith("<svg") ? (
                    <g dangerouslySetInnerHTML={{ __html: activePlano.svg.replace(/<svg[^>]*>/, '').replace('</svg>', '') }} />
                  ) : (
                    <rect width="800" height="500" fill="#0c0e1b" />
                  )}
                  
                  {/* Grid de Fondo para estética tecnológica */}
                  <defs>
                    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255, 255, 255, 0.02)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />

                  {/* Renderizar Anchors en el plano (Filtramos por taller_id o zona_id si corresponde) */}
                  {anchors.filter(a => a.zona_id === activePlano.zona_id).map(anchor => (
                    <g key={anchor.id} className="anchor-marker">
                      <circle cx={anchor.x || 100} cy={anchor.y || 100} r="10" />
                      <text x={(anchor.x || 100) + 12} y={(anchor.y || 100) + 4}>{anchor.nombre || anchor.mac.slice(-4)}</text>
                    </g>
                  ))}

                  {/* Renderizar Tags/Vehículos posicionados */}
                  {posiciones.map(pos => {
                    const tagObj = tags.find(t => t.id === pos.tag_id);
                    const vehiculoObj = tagObj ? vehiculos.find(v => v.tag_id === tagObj.id) : null;
                    const isSelected = vehiculoObj && selectedVehiculoId === vehiculoObj.id;

                    if (!tagObj) return null;

                    return (
                      <g key={pos.id} className="tag-marker" style={{ cursor: 'pointer' }} onClick={() => vehiculoObj && setSelectedVehiculoId(vehiculoObj.id)}>
                        {/* Halo de selección */}
                        {isSelected && (
                          <circle cx={pos.x} cy={pos.y} r="22" fill="none" stroke="#ff7f11" strokeWidth="1.5" strokeDasharray="4 2">
                            <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="10s" repeatCount="indefinite" />
                          </circle>
                        )}
                        {/* El marcador del vehículo */}
                        <circle cx={pos.x} cy={pos.y} r="10" />
                        <text x={pos.x + 12} y={pos.y + 4} fill="#ff7f11" fontWeight="700" fontSize="12">
                          {vehiculoObj ? vehiculoObj.matricula : `Tag ${tagObj.codigo}`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              ) : (
                <div style={{ color: '#64748b', textAlign: 'center' }}>
                  <i className="fas fa-map fa-3x mb-3"></i>
                  <p>Por favor, registra un Plano del taller en la sección correspondiente para visualizarlo aquí.</p>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar lateral del visor */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-card">
              <div className="card-title"><i className="fas fa-search"></i> Buscar Vehículo</div>
              <input type="text" className="form-control" placeholder="Matrícula, bastidor, modelo..." value={buscarTermino} onChange={(e) => setBuscarTermino(e.target.value)} />
            </div>

            <div className="glass-card" style={{ flexGrow: 1, maxHeight: '440px', overflowY: 'auto' }}>
              <div className="card-title"><i className="fas fa-car"></i> Lista de Vehículos</div>
              <div className="custom-list" style={{ gap: '10px' }}>
                {vehiculosFiltrados.map(v => {
                  const hasTag = v.tag_id !== null;
                  const tagObj = hasTag ? tags.find(t => t.id === v.tag_id) : null;
                  const isSelected = selectedVehiculoId === v.id;

                  return (
                    <div key={v.id} onClick={() => setSelectedVehiculoId(v.id)} style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: isSelected ? 'rgba(255, 127, 17, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                      border: isSelected ? '1px solid #ff7f11' : '1px solid rgba(255,255,255,0.04)',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <span style={{ fontWeight: '700' }}>{v.matricula || "S/M"}</span>
                        <span style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', background: hasTag ? 'rgba(46, 196, 182, 0.15)' : 'rgba(255,255,255,0.05)', color: hasTag ? '#2ec4b6' : '#94a3b8' }}>
                          {hasTag ? `Tag ${tagObj?.codigo}` : 'Sin tag'}
                        </span>
                      </div>
                      <p style={{ fontSize: '12px', color: '#94a3b8', margin: 0 }}>{v.referencia}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Vista 3: Plano Taller (Lista & Editor interactivo drag-and-drop)
  const renderPlanos = () => {
    // Si estamos editando un plano interactivo
    if (editingPlanoId) {
      const plano = planos.find(p => p.id === editingPlanoId);
      if (!plano) return null;

      return (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
            <div>
              <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Editor del Plano: {plano.nombre}</h2>
              <p style={{ color: '#94a3b8' }}>Arrastra las anclas fijas en el plano para guardar sus coordenadas físicas en el taller.</p>
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn-secondary" onClick={() => setEditingPlanoId(null)}>
                Volver a Lista
              </button>
            </div>
          </div>

          <div className="editor-layout">
            <div className="glass-card plano-viewport" style={{ height: '550px' }}
                 onMouseMove={handleSvgMouseMove}
                 onMouseUp={handleSvgMouseUp}
                 onMouseLeave={handleSvgMouseUp}>
              <svg ref={svgRef} className="plano-svg" width="800" height="500" viewBox="0 0 800 500" style={{ border: '1px dashed rgba(255,255,255,0.1)' }}>
                {plano.svg && plano.svg.startsWith("<svg") ? (
                  <g dangerouslySetInnerHTML={{ __html: plano.svg.replace(/<svg[^>]*>/, '').replace('</svg>', '') }} />
                ) : (
                  <rect width="800" height="500" fill="#0c0e1b" />
                )}
                
                <defs>
                  <pattern id="editorGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255, 255, 255, 0.03)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#editorGrid)" />

                {/* Renderizar Anchors arrastrables */}
                {anchors.filter(a => a.zona_id === plano.zona_id).map(anchor => {
                  const x = anchor.x || 100;
                  const y = anchor.y || 100;

                  return (
                    <g key={anchor.id} style={{ cursor: 'move' }} onMouseDown={(e) => handleAnchorMouseDown(e, anchor.id)}>
                      {/* Círculo del Anchor */}
                      <circle cx={x} cy={y} r="12" fill="#3a86ff" stroke="#ffffff" strokeWidth="2.5" style={{ filter: 'drop-shadow(0 0 8px rgba(58,134,255,0.8))' }} />
                      {/* Texto del Anchor */}
                      <text x={x} y={y + 5} fill="#ffffff" fontWeight="700" fontSize="10" textAnchor="middle">
                        {anchor.nombre || anchor.id}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="editor-sidebar">
              <div className="glass-card">
                <div className="card-title"><i className="fas fa-cog"></i> Configuración</div>
                <div className="form-group">
                  <label>Escala (1 px = X cm)</label>
                  <input type="number" className="form-control" value={escala} onChange={(e) => setEscala(parseInt(e.target.value))} />
                </div>
                <div style={{ fontSize: '13px', color: '#94a3b8' }}>
                  <p>Arrastra los círculos azules (Anchors). Al soltar, la posición se guardará automáticamente en tiempo real en la base de datos.</p>
                </div>
              </div>

              <div className="glass-card">
                <div className="card-title"><i className="fas fa-map-pin"></i> Anchors en Zona</div>
                <div className="custom-list" style={{ gap: '10px' }}>
                  {anchors.filter(a => a.zona_id === plano.zona_id).map(a => (
                    <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', background: 'rgba(255,255,255,0.01)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}>
                      <span style={{ fontWeight: '600' }}>{a.nombre}</span>
                      <span style={{ color: '#3a86ff' }}>x: {a.x || 0}, y: {a.y || 0}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Planos del Taller</h2>
            <p style={{ color: '#94a3b8' }}>Lienzo visual SVG asignado a las zonas de trabajo.</p>
          </div>
          <button className="btn-primary" onClick={() => handleOpenModal('plano')}>
            <i className="fas fa-plus"></i> Crear Plano
          </button>
        </div>

        <div className="glass-card">
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Zona Asociada</th>
                  <th>Creado el</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {planos.map(plano => {
                  const zonaObj = zonas.find(z => z.id === plano.zona_id);
                  return (
                    <tr key={plano.id}>
                      <td style={{ fontWeight: '700' }}>{plano.nombre}</td>
                      <td>{zonaObj ? zonaObj.nombre : <span style={{ color: '#64748b' }}>Sin zona</span>}</td>
                      <td>{new Date(plano.creado).toLocaleDateString()}</td>
                      <td>
                        <button className="btn-primary" style={{ padding: '6px 12px', fontSize: '13px', background: 'linear-gradient(135deg, #3a86ff 0%, #2256ff 100%)', boxShadow: 'none', marginRight: '10px' }} onClick={() => setEditingPlanoId(plano.id)}>
                          <i className="fas fa-vector-square"></i> Abrir Editor
                        </button>
                        <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '13px', marginRight: '10px' }} onClick={() => handleOpenModal('plano', plano)}>
                          <i className="fas fa-edit"></i> Editar
                        </button>
                        <button className="btn-danger" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => handleDelete('plano', plano.id)}>
                          <i className="fas fa-trash"></i> Eliminar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Vista 4: Zonas
  const renderZonas = () => {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Zonas del Taller</h2>
            <p style={{ color: '#94a3b8' }}>Secciones delimitadas dentro del taller físico.</p>
          </div>
          <button className="btn-primary" onClick={() => handleOpenModal('zona')}>
            <i className="fas fa-plus"></i> Añadir Zona
          </button>
        </div>

        <div className="glass-card">
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Tipo</th>
                  <th>Color Identificador</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {zonas.map(zona => (
                  <tr key={zona.id}>
                    <td style={{ fontWeight: '700' }}>{zona.nombre}</td>
                    <td style={{ textTransform: 'capitalize' }}>{zona.tipo}</td>
                    <td>
                      <span style={{
                        display: 'inline-block',
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px',
                        background: zona.color_hex,
                        border: '1px solid rgba(255,255,255,0.1)',
                        verticalAlign: 'middle',
                        marginRight: '10px'
                      }}></span>
                      <code>{zona.color_hex}</code>
                    </td>
                    <td>
                      <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '13px', marginRight: '10px' }} onClick={() => handleOpenModal('zona', zona)}>
                        Editar
                      </button>
                      <button className="btn-danger" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => handleDelete('zona', zona.id)}>
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Vista 5: Anchors
  const renderAnchors = () => {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Antenas (Anchors)</h2>
            <p style={{ color: '#94a3b8' }}>Receptores fijos de referencia UWB ubicados en el taller.</p>
          </div>
          <button className="btn-primary" onClick={() => handleOpenModal('anchor')}>
            <i className="fas fa-plus"></i> Añadir Anchor
          </button>
        </div>

        <div className="glass-card">
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Nombre / MAC</th>
                  <th>Coordenadas 2D (x, y)</th>
                  <th>Altura Z (cm)</th>
                  <th>Canal</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {anchors.map(anchor => (
                  <tr key={anchor.id}>
                    <td>
                      <span style={{ fontWeight: '700' }}>{anchor.nombre || "S/N"}</span>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{anchor.mac}</div>
                    </td>
                    <td>{anchor.x !== null ? `x: ${anchor.x}, y: ${anchor.y}` : <span style={{ color: '#64748b' }}>Sin posicionar en plano</span>}</td>
                    <td>{anchor.z_coordenada} cm</td>
                    <td>Canal {anchor.canal_rf}</td>
                    <td>
                      <span className={`badge ${anchor.activo ? 'libre' : 'fuera_de_servicio'}`}>
                        {anchor.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td>
                      <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '13px', marginRight: '10px' }} onClick={() => handleToggleAnchor(anchor.id)}>
                        {anchor.activo ? "Desactivar" : "Activar"}
                      </button>
                      <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '13px', marginRight: '10px' }} onClick={() => handleOpenModal('anchor', anchor)}>
                        Editar
                      </button>
                      <button className="btn-danger" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => handleDelete('anchor', anchor.id)}>
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Vista 6: Tags & Configuración de Refresco (Sleep Interval)
  const renderTags = () => {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Etiquetas UWB (Tags)</h2>
            <p style={{ color: '#94a3b8' }}>Dispositivos móviles acoplados a los vehículos.</p>
          </div>
          <button className="btn-primary" onClick={() => handleOpenModal('tag')}>
            <i className="fas fa-plus"></i> Añadir Tag
          </button>
        </div>

        <div className="glass-card">
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Código / MAC</th>
                  <th>Estado</th>
                  <th>Batería</th>
                  <th>Intervalo de Refresco (Sleep)</th>
                  <th>Última Comunicación</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {tags.map(tag => (
                  <tr key={tag.id}>
                    <td>
                      <span style={{ fontWeight: '700' }}>Tag {tag.codigo}</span>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{tag.mac}</div>
                    </td>
                    <td>
                      <span className={`badge ${tag.estado}`}>
                        {tag.estado.replace('_', ' ')}
                      </span>
                    </td>
                    <td style={{ fontWeight: '700' }}>{tag.bateria}%</td>
                    <td>
                      <span style={{ fontWeight: '600', marginRight: '10px' }}>
                        {tag.sleep_interval >= 60 ? `${tag.sleep_interval / 60} min` : `${tag.sleep_interval} s`}
                      </span>
                      <button className="btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => handleOpenModal('tag_config', tag)}>
                        Configurar
                      </button>
                    </td>
                    <td>{tag.ultima_comunicacion ? new Date(tag.ultima_comunicacion).toLocaleString() : 'Sin conexión'}</td>
                    <td>
                      <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '13px', marginRight: '10px' }} onClick={() => handleOpenModal('tag', tag)}>
                        Editar
                      </button>
                      <button className="btn-danger" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => handleDelete('tag', tag.id)}>
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Vista 7: Vehículos
  const renderVehiculos = () => {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>Control de Vehículos</h2>
            <p style={{ color: '#94a3b8' }}>Administración de vehículos y asignación de etiquetas UWB.</p>
          </div>
          <button className="btn-primary" onClick={() => handleOpenModal('vehiculo')}>
            <i className="fas fa-plus"></i> Registrar Vehículo
          </button>
        </div>

        <div className="glass-card">
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Matrícula / Bastidor</th>
                  <th>Modelo / Referencia</th>
                  <th>Tag Asignado</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {vehiculos.map(vehiculo => {
                  const tagObj = tags.find(t => t.id === vehiculo.tag_id);
                  return (
                    <tr key={vehiculo.id}>
                      <td>
                        <span style={{ fontWeight: '700' }}>{vehiculo.matricula || "S/M"}</span>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{vehiculo.bastidor || "Sin bastidor"}</div>
                      </td>
                      <td>{vehiculo.referencia}</td>
                      <td>
                        {tagObj ? (
                          <span className="badge asignado">Tag {tagObj.codigo}</span>
                        ) : (
                          <span style={{ color: '#64748b' }}>Sin asignar</span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${vehiculo.estado === 'activo' ? 'libre' : 'fuera_de_servicio'}`}>
                          {vehiculo.estado}
                        </span>
                      </td>
                      <td>
                        <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '13px', marginRight: '10px' }} onClick={() => handleOpenModal('vehiculo', vehiculo)}>
                          Editar
                        </button>
                        <button className="btn-danger" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => handleDelete('vehiculo', vehiculo.id)}>
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // --- CONTENEDOR MODAL DINÁMICO ---
  const renderModal = () => {
    if (!showModal) return null;

    return (
      <div className="modal-overlay" onClick={() => setShowModal(false)}>
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>
              {selectedItem ? 'Editar' : 'Añadir'}{' '}
              {modalType === 'vehiculo' && 'Vehículo'}
              {modalType === 'tag' && 'Tag UWB'}
              {modalType === 'tag_config' && 'Configurar Frecuencia de Refresco'}
              {modalType === 'anchor' && 'Anchor'}
              {modalType === 'zona' && 'Zona'}
              {modalType === 'plano' && 'Plano'}
            </h3>
            <button className="close-btn" onClick={() => setShowModal(false)}>&times;</button>
          </div>
          
          <form onSubmit={async (e) => {
            if (modalType === 'tag_config') {
              e.preventDefault();
              try {
                const res = await fetch(`${API_BASE}/tags/${selectedItem.id}/config-sleep`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ sleep_interval: parseInt(formValues.sleep_interval) })
                });
                if (res.ok) {
                  setShowModal(false);
                  cargarTags();
                }
              } catch (err) {
                console.error(err);
              }
            } else {
              handleSave(e);
            }
          }}>
            {/* Modal: Vehículo */}
            {modalType === 'vehiculo' && (
              <>
                <div className="form-group">
                  <label>Matrícula</label>
                  <input type="text" className="form-control" value={formValues.matricula || ''} onChange={(e) => setFormValues({...formValues, matricula: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Número de Bastidor (VIN)</label>
                  <input type="text" className="form-control" value={formValues.bastidor || ''} onChange={(e) => setFormValues({...formValues, bastidor: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Referencia / Modelo</label>
                  <input type="text" className="form-control" value={formValues.referencia || ''} onChange={(e) => setFormValues({...formValues, referencia: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Asignar Tag UWB</label>
                  <select className="form-control" value={formValues.tag_id || ''} onChange={(e) => setFormValues({...formValues, tag_id: e.target.value ? parseInt(e.target.value) : null})}>
                    <option value="">-- Sin asignar --</option>
                    {tags.filter(t => t.estado === 'libre' || t.id === formValues.tag_id).map(tag => (
                      <option key={tag.id} value={tag.id}>Tag {tag.codigo} ({tag.mac})</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Estado</label>
                  <select className="form-control" value={formValues.estado || 'activo'} onChange={(e) => setFormValues({...formValues, estado: e.target.value})}>
                    <option value="activo">Activo</option>
                    <option value="entregado">Entregado</option>
                    <option value="baja">Baja</option>
                  </select>
                </div>
              </>
            )}

            {/* Modal: Tag */}
            {modalType === 'tag' && (
              <>
                <div className="form-group">
                  <label>Código Identificador</label>
                  <input type="text" className="form-control" placeholder="T0001" value={formValues.codigo || ''} onChange={(e) => setFormValues({...formValues, codigo: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Dirección MAC</label>
                  <input type="text" className="form-control" placeholder="C8:2C:2A:FF..." value={formValues.mac || ''} onChange={(e) => setFormValues({...formValues, mac: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Batería (%)</label>
                  <input type="number" min="0" max="100" className="form-control" value={formValues.bateria ?? 100} onChange={(e) => setFormValues({...formValues, bateria: parseInt(e.target.value)})} />
                </div>
                <div className="form-group">
                  <label>Frecuencia de Refresco por defecto (segundos)</label>
                  <input type="number" className="form-control" value={formValues.sleep_interval ?? 900} onChange={(e) => setFormValues({...formValues, sleep_interval: parseInt(e.target.value)})} />
                </div>
                <div className="form-group">
                  <label>Estado</label>
                  <select className="form-control" value={formValues.estado || 'libre'} onChange={(e) => setFormValues({...formValues, estado: e.target.value})}>
                    <option value="libre">Libre</option>
                    <option value="asignado">Asignado</option>
                    <option value="en_prueba">En prueba</option>
                    <option value="fuera_de_servicio">Fuera de servicio</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Observaciones</label>
                  <textarea className="form-control" value={formValues.observaciones || ''} onChange={(e) => setFormValues({...formValues, observaciones: e.target.value})}></textarea>
                </div>
              </>
            )}

            {/* Modal: Tag Config (Sleep Interval) */}
            {modalType === 'tag_config' && (
              <div className="form-group">
                <label>Selecciona la frecuencia de refresco del tag:</label>
                <select className="form-control" value={formValues.sleep_interval ?? 900} onChange={(e) => setFormValues({...formValues, sleep_interval: parseInt(e.target.value)})}>
                  <option value="10">10 segundos (Modo prueba rápida)</option>
                  <option value="300">5 minutos</option>
                  <option value="900">15 minutos</option>
                  <option value="1800">30 minutos</option>
                  <option value="3600">1 hora</option>
                  <option value="14400">4 horas (Máximo ahorro de energía)</option>
                </select>
                <p style={{ color: '#64748b', fontSize: '12px', marginTop: '10px' }}>
                  Nota: El cambio se enviará al tag móvil en el próximo ciclo de comunicación UWB que éste inicie.
                </p>
              </div>
            )}

            {/* Modal: Anchor */}
            {modalType === 'anchor' && (
              <>
                <div className="form-group">
                  <label>Nombre del Anchor</label>
                  <input type="text" className="form-control" placeholder="A01" value={formValues.nombre || ''} onChange={(e) => setFormValues({...formValues, nombre: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Dirección MAC</label>
                  <input type="text" className="form-control" placeholder="34:6A:86..." value={formValues.mac || ''} onChange={(e) => setFormValues({...formValues, mac: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Canal RF</label>
                  <input type="text" className="form-control" value={formValues.canal_rf || '5'} onChange={(e) => setFormValues({...formValues, canal_rf: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Altura Físico de Montaje (Z en cm)</label>
                  <input type="number" className="form-control" placeholder="300" value={formValues.z_coordenada ?? 300} onChange={(e) => setFormValues({...formValues, z_coordenada: parseInt(e.target.value)})} required />
                </div>
                <div className="form-group">
                  <label>Zona del Taller</label>
                  <select className="form-control" value={formValues.zona_id || ''} onChange={(e) => setFormValues({...formValues, zona_id: e.target.value ? parseInt(e.target.value) : null})}>
                    <option value="">-- Ninguna --</option>
                    {zonas.map(z => (
                      <option key={z.id} value={z.id}>{z.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Taller</label>
                  <select className="form-control" value={formValues.taller_id || ''} onChange={(e) => setFormValues({...formValues, taller_id: e.target.value ? parseInt(e.target.value) : null})}>
                    <option value="">-- Ninguno --</option>
                    {talleres.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Modal: Zona */}
            {modalType === 'zona' && (
              <>
                <div className="form-group">
                  <label>Nombre de la Zona</label>
                  <input type="text" className="form-control" placeholder="Zona de Lavado" value={formValues.nombre || ''} onChange={(e) => setFormValues({...formValues, nombre: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Tipo</label>
                  <select className="form-control" value={formValues.tipo || 'espera'} onChange={(e) => setFormValues({...formValues, tipo: e.target.value})}>
                    <option value="entrada">Entrada</option>
                    <option value="lavado">Lavado</option>
                    <option value="espera">Espera</option>
                    <option value="salida">Salida</option>
                    <option value="elevador">Elevador</option>
                    <option value="otros">Otros</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Color en plano (Hexadecimal)</label>
                  <input type="color" style={{ height: '44px', padding: '2px' }} className="form-control" value={formValues.color_hex || '#3a86ff'} onChange={(e) => setFormValues({...formValues, color_hex: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Asociar Taller</label>
                  <select className="form-control" value={formValues.taller_id || ''} onChange={(e) => setFormValues({...formValues, taller_id: parseInt(e.target.value)})} required>
                    <option value="">-- Selecciona Taller --</option>
                    {talleres.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Modal: Plano */}
            {modalType === 'plano' && (
              <>
                <div className="form-group">
                  <label>Nombre del Plano</label>
                  <input type="text" className="form-control" placeholder="Plano Planta Alta" value={formValues.nombre || ''} onChange={(e) => setFormValues({...formValues, nombre: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Zona</label>
                  <select className="form-control" value={formValues.zona_id || ''} onChange={(e) => setFormValues({...formValues, zona_id: parseInt(e.target.value)})} required>
                    <option value="">-- Selecciona Zona --</option>
                    {zonas.map(z => (
                      <option key={z.id} value={z.id}>{z.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Fondo de plano (Plantilla SVG)</label>
                  <textarea className="form-control" placeholder="<svg>...</svg>" style={{ height: '150px' }} value={formValues.svg || ''} onChange={(e) => setFormValues({...formValues, svg: e.target.value})} required></textarea>
                </div>
              </>
            )}

            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
              <button type="submit" className="btn-primary">Guardar</button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  // --- RENDERIZADO GENERAL SPA ---
  return (
    <div className="app-container">
      {/* Sidebar */}
      <div className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <a href="#" className="logo-container" onClick={(e) => { e.preventDefault(); setActiveView('inicio'); }}>
            <div className="logo-icon">A</div>
            <div className="logo-text">atopCAR</div>
          </a>
        </div>
        
        <ul className="menu-list">
          <li className={`menu-item ${activeView === 'inicio' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); setActiveView('inicio'); }}>
              <i className="fas fa-chart-line"></i>
              <span className="logo-text">Inicio</span>
            </a>
          </li>
          <li className={`menu-item ${activeView === 'visualizar-taller' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); setActiveView('visualizar-taller'); }}>
              <i className="fas fa-warehouse"></i>
              <span className="logo-text">Visualizar Taller</span>
            </a>
          </li>
          <li className={`menu-item ${activeView === 'planos' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); setActiveView('planos'); }}>
              <i className="fas fa-map"></i>
              <span className="logo-text">Planos SVG</span>
            </a>
          </li>
          <li className={`menu-item ${activeView === 'zonas' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); setActiveView('zonas'); }}>
              <i className="fas fa-layer-group"></i>
              <span className="logo-text">Zonas taller</span>
            </a>
          </li>
          <li className={`menu-item ${activeView === 'anchors' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); setActiveView('anchors'); }}>
              <i className="fas fa-broadcast-tower"></i>
              <span className="logo-text">Anchors</span>
            </a>
          </li>
          <li className={`menu-item ${activeView === 'tags' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); setActiveView('tags'); }}>
              <i className="fas fa-tags"></i>
              <span className="logo-text">Tags UWB</span>
            </a>
          </li>
          <li className={`menu-item ${activeView === 'vehiculos' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); setActiveView('vehiculos'); }}>
              <i className="fas fa-car-side"></i>
              <span className="logo-text">Vehículos</span>
            </a>
          </li>
        </ul>
      </div>

      {/* Wrapper del Contenido */}
      <div className="main-wrapper">
        <header className="top-bar">
          <button className="toggle-sidebar-btn" onClick={() => setSidebarCollapsed(!sidebarCollapsed)}>
            <i className="fas fa-bars"></i>
          </button>
          
          <div className="user-profile">
            <div className="user-avatar">A</div>
            <div style={{ fontSize: '14px', fontWeight: '600' }}>Administrador</div>
          </div>
        </header>

        <main className="content-body">
          {activeView === 'inicio' && renderInicio()}
          {activeView === 'visualizar-taller' && renderVisualizarTaller()}
          {activeView === 'planos' && renderPlanos()}
          {activeView === 'zonas' && renderZonas()}
          {activeView === 'anchors' && renderAnchors()}
          {activeView === 'tags' && renderTags()}
          {activeView === 'vehiculos' && renderVehiculos()}
        </main>
      </div>

      {/* Modales */}
      {renderModal()}
    </div>
  );
}

export default App;
