from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routes import usuarios, talleres, zonas, anchors, tags, vehiculos, posiciones, alertas, distancias, planos

# Crear las tablas en la base de datos si no existen (en desarrollo)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="API AtopCAR",
    description="API de Localización en Interiores UWB para talleres usando FastAPI y PostgreSQL",
    version="2.0"
)

# Configurar CORS para permitir comunicación con el Frontend de React
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # En producción, limitar a los dominios del frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registrar routers de la API
app.include_router(usuarios.router)
app.include_router(talleres.router)
app.include_router(zonas.router)
app.include_router(anchors.router)
app.include_router(tags.router)
app.include_router(vehiculos.router)
app.include_router(posiciones.router)
app.include_router(alertas.router)
app.include_router(distancias.router)
app.include_router(planos.router)

@app.get("/")
def read_root():
    return {
        "mensaje": "API AtopCAR (FastAPI) funcionando correctamente",
        "version": "2.0",
        "documentacion": "/docs",
        "endpoints": [
            "/api/usuarios",
            "/api/talleres",
            "/api/zonas",
            "/api/anchors",
            "/api/tags",
            "/api/vehiculos",
            "/api/posiciones",
            "/api/alertas",
            "/api/distancias",
            "/api/planos"
        ]
    }
