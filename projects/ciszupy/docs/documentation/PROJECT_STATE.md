# PROJECT_STATE — Estado de CiszuPy

Versión: 0.1.2
Actualización: 2027-01-02
Identificador: PROJECT_STATE_V0.1.2_2027_01_02_ciszupy

> **Definición**: estado actual del paquete Python y CLI **CiszuPy** (herramienta híbrida
> con Typer, Rich y Keyboard): componente, estado y notas. Documento vivo.

## Estado actual (2027)

| Componente | Estado | Notas |
|---|---|---|
| Paquete PyPI/Python | ✅ Publicado | `ciszupy` 0.1.1 (`pyproject.toml`), instalable con `pip install ciszupy` o `pipx install ciszupy` |
| CLI | ✅ Operativa | Comandos `help`, `helloworldmemetest`, `profesor`, `papa`, `mama` con Typer |
| Librería | ✅ Importable | Módulo `ciszupy` con entrypoint `ciszupy = ciszupy.main:app` |
| Salida | ✅ Rich | Colores, estilos y clear screen automático |
| Hotkeys | ✅ Keyboard | Escucha global de atajos |
| Requisitos | ✅ Python >=3.10 | Typer >=0.27.2, Rich >=10.0.0, Keyboard >=0.13.5 |
| Documentación | ✅ Actualizada 2027 | documentation + txt/md/docx/pdf sincronizados |
| Licencia | ✅ MIT | Atribución a Ciszuko Antony / Ciszu Network |

## Notas (2 ene 2027)

- El proyecto se distribuye en `projects/ciszupy/python-package/` y se documenta en `projects/ciszupy/docs/`.
- La documentación pública se actualizó a 2027 en sus 4 formatos y se regeneró desde las fuentes txt.
- El paquete mantiene compatibilidad con Python 3.10+ y no requiere servicios externos para sus comandos base.

## Stack

- Python 3.10+ · Typer · Rich · Keyboard · Poetry (`poetry-core`)
- Documentación: txt → md → docx → pdf

ÚLTIMA ACTUALIZACIÓN: 2027-01-02

_Última revisión: 2027-01-02._ Relacionado: `PROJECT_HISTORY.md`, `ARCHITECTURE.md`, `STACK_SYSTEM.md`.
