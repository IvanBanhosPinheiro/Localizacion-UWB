import numpy as np
from typing import List, Tuple, Dict, Optional

def compensar_altura_3d_a_2d(distancia_3d_cm: float, z_anchor_cm: float, z_tag_cm: float) -> float:
    """
    Convierte la distancia tridimensional medida por UWB (slant range) a distancia horizontal 2D
    restando la diferencia de altura al cuadrado.
    
    Fórmula: d_2d = sqrt(d_3d^2 - (z_anchor - z_tag)^2)
    """
    delta_z = abs(z_anchor_cm - z_tag_cm)
    
    # Prevenir errores numéricos si la distancia medida es menor que la diferencia de altura
    if distancia_3d_cm <= delta_z:
        # Si ocurre, asumimos que el tag está directamente debajo de la antena (distancia 2D mínima)
        return 5.0 # Retornamos un valor pequeño de seguridad (5 cm)
        
    distancia_2d_cm = np.sqrt(pow(distancia_3d_cm, 2) - pow(delta_z, 2))
    return float(distancia_2d_cm)

def trilateracion_2d_lsq(anchors_coords: List[Tuple[float, float]], distancias_2d: List[float]) -> Optional[Tuple[float, float]]:
    """
    Calcula la posición (x, y) de un tag dadas las coordenadas de N anchors (N >= 3)
    y sus respectivas distancias 2D corregidas, usando Mínimos Cuadrados Linealizados.
    
    anchors_coords: Lista de tuplas (x, y) de los anchors en cm.
    distancias_2d: Lista de distancias medidas (2D corregidas) en cm.
    """
    n = len(anchors_coords)
    if n < 3 or len(distancias_2d) < 3 or n != len(distancias_2d):
        return None
        
    # Usaremos el primer anchor como pivote
    x1, y1 = anchors_coords[0]
    r1 = distancias_2d[0]
    
    A = []
    b = []
    
    for i in range(1, n):
        xi, yi = anchors_coords[i]
        ri = distancias_2d[i]
        
        # Coeficientes para la matriz A
        A_row = [2 * (xi - x1), 2 * (yi - y1)]
        A.append(A_row)
        
        # Valor para el vector b
        b_val = pow(r1, 2) - pow(ri, 2) - pow(x1, 2) + pow(xi, 2) - pow(y1, 2) + pow(yi, 2)
        b.append(b_val)
        
    A = np.array(A)
    b = np.array(b)
    
    try:
        # Resolver usando mínimos cuadrados lineales (soporta sobredeterminación si hay >3 anchors)
        solucion, residuos, rango, s = np.linalg.lstsq(A, b, rcond=None)
        
        if rango < 2:
            # Si el sistema está mal condicionado (ej: anchors colineales), aplicamos fallback
            return fallback_centroid_ponderado(anchors_coords, distancias_2d)
            
        x, y = solucion[0], solucion[1]
        return float(x), float(y)
        
    except Exception as e:
        print(f"Error en resolución de mínimos cuadrados: {e}")
        return fallback_centroid_ponderado(anchors_coords, distancias_2d)

def fallback_centroid_ponderado(anchors_coords: List[Tuple[float, float]], distancias_2d: List[float]) -> Tuple[float, float]:
    """
    Calcula una posición estimada usando el centroide ponderado de las coordenadas de las anclas.
    Los pesos son inversamente proporcionales a las distancias (a menor distancia, mayor peso).
    """
    total_peso = 0.0
    sum_x = 0.0
    sum_y = 0.0
    
    for (xi, yi), di in zip(anchors_coords, distancias_2d):
        # Evitar división por cero
        peso = 1.0 / max(di, 1.0)
        sum_x += xi * peso
        sum_y += yi * peso
        total_peso += peso
        
    if total_peso == 0:
        # Si todos los pesos son cero, promediamos simplemente
        promedio_x = sum(a[0] for a in anchors_coords) / len(anchors_coords)
        promedio_y = sum(a[1] for a in anchors_coords) / len(anchors_coords)
        return float(promedio_x), float(promedio_y)
        
    return float(sum_x / total_peso), float(sum_y / total_peso)
