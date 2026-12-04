# 3D model credits

## Maintenance tank (source profile)
- Model: Tank, Animated Tanks Pack by Quaternius.
- Creator and verified license: https://quaternius.com/packs/animatedtanks.html
- License: CC0 1.0 — https://creativecommons.org/publicdomain/zero/1.0/
- Download mirror (pinned revision): https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/722c39e964360beff2728a8ee4d103e2d11d457c/public/glb/tank_pack/Tank.glb
- Mirror provenance: https://github.com/trebeljahr/quaternius-showcase/blob/main/LICENSES.md
- License verified on creator page: 2026-11-01.
- GLB: 836,728 bytes, approximately 6,064 triangles, no external textures or Draco decoder.
- Lovable Assets record: [maintenance-tank.glb.asset.json](maintenance-tank.glb.asset.json). The on-premise build serves a bundled copy from `/models/maintenance-tank.glb` (`public/models/maintenance-tank.glb`).
- This is a generic stylized tank, not a model of the vehicles represented by synthetic IDs. Internal engine/transmission geometry is absent. Hotspot positions do not represent verified component locations.

## K2, K808, K9 illustrative review models
- Generator: `scripts/generate_army_vehicles.py` executed with Blender 4.2.23 LTS.
- Hosting: Local static GLB assets in `public/models/` (`k2.glb`, `k808.glb`, `k9.glb`).
- Structure: 5 named multi-material subsystem meshes per model (`sys_hull`, `sys_engine`, `sys_powertrain`, `sys_suspension`, `sys_armament`).
- Disclaimer: Author-created conceptual 3D silhouettes for synthetic maintenance review; NOT manufacturer CAD or verified component geometry.
