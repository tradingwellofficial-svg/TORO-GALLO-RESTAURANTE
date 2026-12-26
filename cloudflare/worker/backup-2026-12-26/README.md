# TORO GALLO — respaldo del Worker Cloudflare (2026-12-26)

Este directorio contiene el código fuente completo del Worker desplegado `torogallo`, dividido en 11 fragmentos consecutivos por límites de tamaño de la API de GitHub.

## Reconstrucción

En un entorno con Python:

```python
from pathlib import Path
parts = [Path(f"part-{i:02d}.txt").read_text(encoding="utf-8") for i in range(1, 12)]
Path("index.js").write_text("".join(parts), encoding="utf-8")
```

Versión desplegada: `1.2.3-delivery-km`
Worker: `torogallo.tradingwellofficial.workers.dev`
Binding D1: `DB` → `torogallo-db`

El dump D1 de producción no se incluye en este repositorio público porque contiene información operativa y potencialmente datos personales. Se generó una exportación SQL independiente desde Cloudflare D1; debe almacenarse en un destino privado con acceso restringido.
