# Interior GLB Asset Pipeline

Place web-optimized CC0 `.glb` models (Draco or Meshopt compressed, 1K–2K `.webp`/`.ktx2` textures) in this directory and register them inside `manifest.json`:

```json
{
  "models": [
    {
      "id": "sofa",
      "file": "l_sofa.glb",
      "position": [-3.1, 0, -3.4],
      "rotationY": 0,
      "scale": 1,
      "action": "sofa"
    }
  ]
}
```

Any registered model automatically loads via `GLTFLoader` + `DRACOLoader` + `MeshoptDecoder`, enables shadow casting/receiving, inherits the interior `PMREM` environment map, and rides along with every floor (2–20) and wing rotation (Unit A / B / C).
