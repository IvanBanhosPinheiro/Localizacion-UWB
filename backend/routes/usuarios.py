from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from database import get_db
import models
import schemas
import bcrypt

router = APIRouter(prefix="/api/usuarios", tags=["usuarios"])

def get_password_hash(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

@router.get("/", response_model=List[schemas.UsuarioResponse])
def read_usuarios(db: Session = Depends(get_db)):
    usuarios = db.query(models.Usuario).all()
    return usuarios

@router.get("/{usuario_id}", response_model=schemas.UsuarioResponse)
def read_usuario(usuario_id: int, db: Session = Depends(get_db)):
    usuario = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return usuario

@router.post("/", response_model=schemas.UsuarioResponse, status_code=status.HTTP_201_CREATED)
def create_usuario(usuario: schemas.UsuarioCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.Usuario).filter(models.Usuario.username == usuario.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="El nombre de usuario ya está registrado")
    
    hashed_password = get_password_hash(usuario.password)
    db_usuario = models.Usuario(
        username=usuario.username,
        password_hash=hashed_password,
        nombre_completo=usuario.nombre_completo,
        rol=usuario.rol,
        activo=usuario.activo
    )
    db.session.add(db_usuario)
    db.session.commit()
    db.session.refresh(db_usuario)
    return db_usuario

@router.put("/{usuario_id}", response_model=schemas.UsuarioResponse)
def update_usuario(usuario_id: int, usuario_update: schemas.UsuarioBase, db: Session = Depends(get_db)):
    usuario = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    usuario.username = usuario_update.username
    usuario.nombre_completo = usuario_update.nombre_completo
    usuario.rol = usuario_update.rol
    usuario.activo = usuario_update.activo
    
    db.session.commit()
    db.session.refresh(usuario)
    return usuario

@router.delete("/{usuario_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_usuario(usuario_id: int, db: Session = Depends(get_db)):
    usuario = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    db.session.delete(usuario)
    db.session.commit()
    return None
