"""
Headless Blender 4.2 generator for detailed aviation & UAV illustrative 3D review models:
  - public/models/kuh1.glb        (KUH-1 Surion utility helicopter)
  - public/models/drone_multi.glb (Tactical 6-rotor reconnaissance drone)
  - public/models/uav_fixed.glb   (Fixed-wing tactical UAV)

Each exported GLB contains exactly 5 multi-material meshes named:
  sys_hull, sys_engine, sys_powertrain, sys_suspension, sys_armament
so the WebGL viewer maps clicks and alert highlights cleanly to all 5 subsystems.

Run:
  blender --background --python scripts/generate_aviation_models.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Vector

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "models"))


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


def make_materials():
    specs = {
        "heli_olive": ("#3f4f3c", 0.54, 0.24),
        "heli_dark": ("#273128", 0.62, 0.25),
        "uav_gray": ("#7d888d", 0.42, 0.22),
        "uav_dark": ("#4a5358", 0.52, 0.28),
        "carbon": ("#23282b", 0.36, 0.42),
        "gunmetal": ("#303739", 0.34, 0.78),
        "steel": ("#7f8b8e", 0.30, 0.78),
        "rubber": ("#191d1f", 0.90, 0.05),
        "glass": ("#102b3b", 0.07, 0.92),
        "optic_gold": ("#7d6b38", 0.14, 0.90),
        "exhaust": ("#4d4036", 0.52, 0.64),
        "accent_orange": ("#b86a2a", 0.45, 0.25),
        "battery_blue": ("#2c5870", 0.40, 0.35),
        "void": ("#0b0e10", 0.96, 0.02),
    }
    mats = {}
    for name, (hx, rough, metal) in specs.items():
        m = bpy.data.materials.new(name=f"mat_{name}")
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = hex_rgba(hx)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        mats[name] = m
    return mats


class Builder:
    def __init__(self, mats):
        self.mats = mats
        self.groups = {k: [] for k in ("hull", "engine", "powertrain", "suspension", "armament")}

    def _finish(self, obj, sys_id, mat_name, bevel=0.0, bevel_segs=2, smooth=False):
        obj.data.materials.append(self.mats[mat_name])
        if bevel > 0:
            mod = obj.modifiers.new("Bevel", "BEVEL")
            mod.width = bevel
            mod.segments = bevel_segs
            mod.limit_method = "ANGLE"
            mod.angle_limit = math.radians(28)
            mod.use_clamp_overlap = True
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)
        if smooth:
            for poly in obj.data.polygons:
                poly.use_smooth = True
        self.groups[sys_id].append(obj)
        return obj

    def box(self, sys_id, mat_name, loc, size, rot=(0, 0, 0), bevel=0.012, smooth=False):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        sx, sy, sz = size
        for v in bm.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
        mesh = bpy.data.meshes.new("box")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("box", mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = Vector(loc)
        obj.rotation_euler = Euler(rot, "XYZ")
        return self._finish(obj, sys_id, mat_name, bevel=bevel, smooth=smooth)

    def cyl(self, sys_id, mat_name, loc, r1, r2, length, segs=24, rot=(0, 0, 0), bevel=0.0, smooth=True):
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=length
        )
        mesh = bpy.data.meshes.new("cyl")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("cyl", mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = Vector(loc)
        obj.rotation_euler = Euler(rot, "XYZ")
        return self._finish(obj, sys_id, mat_name, bevel=bevel, smooth=smooth)

    def sphere(self, sys_id, mat_name, loc, radius, scale=(1, 1, 1), segs=20, rings=12):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
        sx, sy, sz = scale
        for v in bm.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
        mesh = bpy.data.meshes.new("sph")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("sph", mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = Vector(loc)
        return self._finish(obj, sys_id, mat_name, smooth=True)

    def loft_rings(self, sys_id, mat_name, rings, bevel=0.02, smooth=False):
        bm = bmesh.new()
        vert_rings = [[bm.verts.new(Vector(p)) for p in ring] for ring in rings]
        n = len(vert_rings[0])
        bm.faces.new(list(reversed(vert_rings[0])))
        bm.faces.new(vert_rings[-1])
        for r_idx in range(len(vert_rings) - 1):
            r0, r1 = vert_rings[r_idx], vert_rings[r_idx + 1]
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new([r0[i], r0[j], r1[j], r1[i]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new("loft")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("loft", mesh)
        bpy.context.collection.objects.link(obj)
        return self._finish(obj, sys_id, mat_name, bevel=bevel, smooth=smooth)

    def oval_ring(self, x, yc, zc, ry, rz, segs=12):
        pts = []
        for k in range(segs):
            a = k * (2 * math.pi / segs)
            pts.append((x, yc + math.cos(a) * ry, zc + math.sin(a) * rz))
        return pts

    def finalize_and_export(self, filepath):
        exported_objs = []
        for sys_id, objs in self.groups.items():
            if not objs:
                continue
            bpy.ops.object.select_all(action="DESELECT")
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            if len(objs) > 1:
                bpy.ops.object.join()
            merged = bpy.context.view_layer.objects.active
            merged.name = f"sys_{sys_id}"
            merged.data.name = f"mesh_sys_{sys_id}"
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            exported_objs.append(merged)

        min_x = min_y = min_z = float("inf")
        max_x = max_y = max_z = float("-inf")
        for o in exported_objs:
            for corner in o.bound_box:
                w = o.matrix_world @ Vector(corner)
                min_x, max_x = min(min_x, w.x), max(max_x, w.x)
                min_y, max_y = min(min_y, w.y), max(max_y, w.y)
                min_z, max_z = min(min_z, w.z), max(max_z, w.z)
        cx, cy = (min_x + max_x) * 0.5, (min_y + max_y) * 0.5
        for o in exported_objs:
            o.location.x -= cx
            o.location.y -= cy
            o.location.z -= min_z
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        polys = sum(len(o.data.polygons) for o in exported_objs)
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=filepath,
            export_format="GLB",
            export_yup=True,
            export_apply=True,
            export_materials="EXPORT",
            export_normals=True,
        )
        size_kb = os.path.getsize(filepath) / 1024.0
        print(f"[EXPORTED] {os.path.basename(filepath)}: {len(exported_objs)} meshes, {polys} polys, {size_kb:.1f} KB")


def build_kuh1(mats):
    """KUH-1 Surion Utility Helicopter (+X nose, -X tail)."""
    b = Builder(mats)

    # 1) HULL — sculpted fuselage, cockpit glazing, sliding cabin doors, tapered tail boom & stabilizers
    fuselage_slices = [
        b.oval_ring(-1.35, 0.0, 0.96, 0.36, 0.34, segs=12),
        b.oval_ring(-0.82, 0.0, 0.94, 0.58, 0.54, segs=12),
        b.oval_ring(-0.20, 0.0, 0.92, 0.64, 0.56, segs=12),
        b.oval_ring(0.85, 0.0, 0.92, 0.64, 0.56, segs=12),
        b.oval_ring(1.52, 0.0, 0.88, 0.58, 0.50, segs=12),
        b.oval_ring(2.08, 0.0, 0.72, 0.42, 0.34, segs=12),
        b.oval_ring(2.38, 0.0, 0.64, 0.22, 0.18, segs=12),
    ]
    b.loft_rings("hull", "heli_olive", fuselage_slices, bevel=0.0, smooth=True)

    # Armored cockpit wrap-around glazing & side windows
    b.loft_rings(
        "hull",
        "glass",
        [
            b.oval_ring(1.36, 0.0, 1.04, 0.56, 0.32, segs=10),
            b.oval_ring(1.88, 0.0, 0.90, 0.44, 0.24, segs=10),
            b.oval_ring(2.14, 0.0, 0.78, 0.30, 0.16, segs=10),
        ],
        bevel=0.0,
        smooth=True,
    )
    # Cockpit windshield center pillar & side cabin sliding doors/windows
    b.box("hull", "heli_dark", (1.76, 0.0, 1.12), (0.58, 0.06, 0.05), rot=(0, 0.42, 0), bevel=0.005)
    for side in (-1, 1):
        # Sliding troop cabin door panel & twin rectangular windows
        b.box("hull", "heli_dark", (0.28, side * 0.64, 0.92), (1.10, 0.05, 0.66), bevel=0.012)
        for wx in (-0.02, 0.48):
            b.box("hull", "glass", (wx, side * 0.665, 1.05), (0.36, 0.03, 0.26), bevel=0.006)
        # Side sponson fairings (house main landing gear)
        b.loft_rings(
            "hull",
            "heli_olive",
            [
                b.oval_ring(-0.70, side * 0.68, 0.54, 0.14, 0.16, segs=10),
                b.oval_ring(-0.20, side * 0.76, 0.54, 0.22, 0.20, segs=10),
                b.oval_ring(0.32, side * 0.72, 0.54, 0.16, 0.16, segs=10),
            ],
            bevel=0.0,
            smooth=True,
        )

    # Tapered tail boom
    b.loft_rings(
        "hull",
        "heli_olive",
        [
            b.oval_ring(-1.18, 0.0, 1.04, 0.34, 0.32, segs=12),
            b.oval_ring(-2.40, 0.0, 1.14, 0.22, 0.22, segs=12),
            b.oval_ring(-3.55, 0.0, 1.24, 0.15, 0.17, segs=12),
        ],
        bevel=0.0,
        smooth=True,
    )
    # Swept vertical tail fin (pylon) & horizontal stabilizer
    b.loft_rings(
        "hull",
        "heli_olive",
        [
            [(-3.45, -0.10, 1.18), (-3.45, 0.10, 1.18), (-2.95, 0.10, 1.18), (-2.95, -0.10, 1.18)],
            [(-3.88, -0.07, 1.98), (-3.88, 0.07, 1.98), (-3.44, 0.07, 1.98), (-3.44, -0.07, 1.98)],
        ],
        bevel=0.015,
    )
    # Horizontal tailplane on right side (Surion asymmetric / twin stabilizer)
    b.box("hull", "heli_dark", (-3.32, -0.46, 1.32), (0.34, 0.78, 0.045), rot=(0, 0, -0.08), bevel=0.008)
    b.box("hull", "heli_dark", (-3.32, 0.36, 1.32), (0.30, 0.56, 0.045), rot=(0, 0, 0.08), bevel=0.008)
    # Tail skid bumper
    b.cyl("hull", "gunmetal", (-3.38, 0.0, 0.96), 0.02, 0.02, 0.32, segs=8, rot=(0, 0.45, 0))

    # 2) ENGINE — Twin overhead T700-701K turboshaft engine nacelles, intakes & IR-suppressed exhausts
    for side in (-1, 1):
        b.loft_rings(
            "engine",
            "heli_dark",
            [
                b.oval_ring(-0.85, side * 0.34, 1.50, 0.18, 0.18, segs=12),
                b.oval_ring(-0.10, side * 0.36, 1.54, 0.25, 0.24, segs=12),
                b.oval_ring(0.75, side * 0.34, 1.52, 0.24, 0.22, segs=12),
                b.oval_ring(1.18, side * 0.30, 1.48, 0.17, 0.17, segs=12),
            ],
            bevel=0.0,
            smooth=True,
        )
        # Forward engine air intake ducts with dark intake opening
        b.cyl("engine", "steel", (1.20, side * 0.30, 1.48), 0.15, 0.14, 0.16, segs=18, rot=(0, math.pi / 2, 0))
        b.cyl("engine", "void", (1.28, side * 0.30, 1.48), 0.11, 0.11, 0.04, segs=16, rot=(0, math.pi / 2, 0))
        # Side-angled IR-suppressed turbine exhaust nozzles
        b.cyl("engine", "exhaust", (-0.82, side * 0.44, 1.50), 0.13, 0.15, 0.36, segs=16, rot=(side * 0.35, math.pi / 2, side * 0.38))
        b.cyl("engine", "void", (-0.98, side * 0.50, 1.50), 0.10, 0.10, 0.05, segs=14, rot=(side * 0.35, math.pi / 2, side * 0.38))
    # Upper engine cowling spine
    b.box("engine", "heli_olive", (0.12, 0.0, 1.56), (1.76, 0.52, 0.28), bevel=0.025)

    # 3) POWERTRAIN — Main rotor transmission mast, swashplate, 4-blade main rotor + tail rotor
    # Main transmission housing & mast
    b.cyl("powertrain", "steel", (0.36, 0.0, 1.84), 0.14, 0.12, 0.46, segs=20)
    b.cyl("powertrain", "gunmetal", (0.36, 0.0, 1.98), 0.24, 0.20, 0.12, segs=20, bevel=0.01)
    # Rotor hub cap & pitch-change links
    b.cyl("powertrain", "heli_dark", (0.36, 0.0, 2.12), 0.22, 0.16, 0.14, segs=16, bevel=0.01)
    # 4 Main rotor blades (swept at 35 deg offset for dynamic 3/4 silhouette)
    for k in range(4):
        ang = math.radians(32 + k * 90)
        ca, sa = math.cos(ang), math.sin(ang)
        # Blade root grip
        b.box("powertrain", "steel", (0.36 + ca * 0.34, sa * 0.34, 2.08), (0.34, 0.10, 0.06), rot=(0, 0, ang), bevel=0.008)
        # Long composite airfoil blade (slight static droop)
        b.box(
            "powertrain",
            "carbon",
            (0.36 + ca * 1.58, sa * 1.58, 2.05),
            (2.26, 0.16, 0.026),
            rot=(0.06, 0.02, ang),
            bevel=0.006,
        )
        # High-visibility blade tip stripe
        b.box(
            "powertrain",
            "accent_orange",
            (0.36 + ca * 2.66, sa * 2.66, 2.02),
            (0.18, 0.15, 0.028),
            rot=(0.06, 0.02, ang),
            bevel=0.004,
        )
    # Tail rotor drive shaft fairing & 4-blade canted tail rotor
    b.cyl("powertrain", "steel", (-3.68, 0.16, 1.84), 0.09, 0.08, 0.24, segs=14, rot=(math.pi / 2, 0, 0))
    for k in range(4):
        ang = math.radians(20 + k * 90)
        b.box(
            "powertrain",
            "carbon",
            (-3.68 + math.cos(ang) * 0.28, 0.26, 1.84 + math.sin(ang) * 0.28),
            (0.46, 0.018, 0.075),
            rot=(0, -ang, 0),
            bevel=0.004,
        )

    # 4) SUSPENSION — Tricycle wheeled landing gear (twin nose wheels + rear main oleo struts & tires)
    rot_y = (math.pi / 2, 0, 0)
    # Main rear landing gear struts & rubber wheels
    for side in (-1, 1):
        b.cyl("suspension", "steel", (-0.18, side * 0.78, 0.36), 0.045, 0.04, 0.42, segs=12, rot=(side * 0.22, 0, 0))
        b.cyl("suspension", "gunmetal", (-0.18, side * 0.84, 0.22), 0.032, 0.032, 0.18, segs=10, rot=(0, 0, 0))
        b.cyl("suspension", "rubber", (-0.18, side * 0.88, 0.16), 0.16, 0.16, 0.12, segs=20, rot=rot_y, bevel=0.015)
        b.cyl("suspension", "steel", (-0.18, side * 0.92, 0.16), 0.08, 0.08, 0.08, segs=14, rot=rot_y)
    # Front nose gear strut & twin nose wheels
    b.cyl("suspension", "steel", (1.68, 0.0, 0.36), 0.042, 0.038, 0.38, segs=12, rot=(0, -0.18, 0))
    for dy in (-0.08, 0.08):
        b.cyl("suspension", "rubber", (1.74, dy, 0.14), 0.13, 0.13, 0.08, segs=18, rot=rot_y, bevel=0.012)
        b.cyl("suspension", "steel", (1.74, dy, 0.14), 0.065, 0.065, 0.09, segs=12, rot=rot_y)

    # 5) ARMAMENT / AVIONICS & EO/IR SENSORS — Nose weather radar, chin FLIR gimbal, wire-strike cutters & comms
    # Nose radome cap
    b.sphere("armament", "heli_dark", (2.36, 0.0, 0.64), 0.21, scale=(1.2, 1.0, 0.85), segs=18, rings=10)
    # Chin EO/IR FLIR stabilized sensor turret
    b.cyl("armament", "gunmetal", (2.06, 0.0, 0.44), 0.08, 0.09, 0.16, segs=14)
    b.sphere("armament", "carbon", (2.06, 0.0, 0.30), 0.15, segs=18, rings=12)
    b.cyl("armament", "optic_gold", (2.19, 0.04, 0.30), 0.055, 0.055, 0.05, segs=16, rot=(0, math.pi / 2, 0))
    b.cyl("armament", "glass", (2.19, -0.05, 0.28), 0.038, 0.038, 0.05, segs=14, rot=(0, math.pi / 2, 0))
    # Upper & lower wire-strike protection blades
    b.box("armament", "steel", (1.64, 0.0, 1.46), (0.34, 0.025, 0.24), rot=(0, 0.55, 0), bevel=0.004)
    b.box("armament", "steel", (1.88, 0.0, 0.42), (0.28, 0.025, 0.16), rot=(0, -0.45, 0), bevel=0.004)
    # Belly radar/IFF blade antennas & side chaff/flare dispensers
    b.box("armament", "gunmetal", (-0.75, 0.0, 0.42), (0.24, 0.03, 0.18), rot=(0, 0.25, 0), bevel=0.005)
    for side in (-1, 1):
        b.box("armament", "gunmetal", (-1.52, side * 0.34, 0.96), (0.34, 0.09, 0.16), bevel=0.008)
        b.cyl("armament", "steel", (-2.25, side * 0.22, 1.24), 0.012, 0.012, 0.42, segs=8, rot=(side * 1.1, 0, 0))

    b.finalize_and_export(os.path.join(OUT_DIR, "kuh1.glb"))


def build_drone_multi(mats):
    """Tactical 6-Rotor Reconnaissance Drone (Heavy-lift Military Hexacopter)."""
    b = Builder(mats)

    # 1) HULL — Octagonal armored carbon-fiber airframe & 6 folding tubular rotor arms
    b.cyl("hull", "carbon", (0.0, 0.0, 0.98), 0.66, 0.58, 0.22, segs=8, bevel=0.022, smooth=False)
    b.cyl("hull", "heli_olive", (0.0, 0.0, 1.12), 0.54, 0.42, 0.12, segs=8, bevel=0.018, smooth=False)
    # Front LED/status visor & rear heat vent bezel
    b.box("hull", "accent_orange", (0.58, 0.0, 1.00), (0.08, 0.34, 0.06), bevel=0.006)
    # 6 Carbon-fiber rotor booms with reinforced folding knuckle clamps
    for k in range(6):
        ang = math.radians(30 + k * 60)
        ca, sa = math.cos(ang), math.sin(ang)
        # Folding hinge clamp at chassis root
        b.box("hull", "gunmetal", (ca * 0.68, sa * 0.68, 0.98), (0.20, 0.14, 0.14), rot=(0, 0, ang), bevel=0.01)
        # Tubular carbon arm
        b.cyl(
            "hull",
            "carbon",
            (ca * 1.32, sa * 1.32, 1.02),
            0.052,
            0.048,
            1.28,
            segs=14,
            rot=(0, math.pi / 2 - 0.06, ang),
        )
        # Underslung ESC heat-sink module near motor mount
        b.box("hull", "heli_dark", (ca * 1.66, sa * 1.66, 0.99), (0.22, 0.11, 0.07), rot=(0, 0, ang), bevel=0.008)

    # 2) ENGINE — Modular smart Li-Po battery pack & thermal power distribution block
    b.box("engine", "battery_blue", (-0.06, 0.0, 0.80), (0.76, 0.46, 0.22), bevel=0.018)
    b.box("engine", "gunmetal", (-0.06, 0.0, 0.80), (0.80, 0.12, 0.25), bevel=0.01)
    # Side cooling fins & battery status indicator strip
    for side in (-1, 1):
        for fx in (-0.24, -0.12, 0.0, 0.12, 0.24):
            b.box("engine", "steel", (-0.06 + fx, side * 0.24, 0.80), (0.04, 0.04, 0.16), bevel=0.004)
    b.box("engine", "accent_orange", (-0.45, 0.0, 0.82), (0.04, 0.22, 0.08), bevel=0.004)

    # 3) POWERTRAIN — 6 Brushless outrunner motors, protective stator bells & 6 twin-blade carbon propellers
    for k in range(6):
        ang = math.radians(30 + k * 60)
        ca, sa = math.cos(ang), math.sin(ang)
        mx, my, mz = ca * 1.94, sa * 1.94, 1.09
        # Motor base mount & stator cooling bell
        b.cyl("powertrain", "gunmetal", (mx, my, mz - 0.04), 0.12, 0.13, 0.09, segs=18)
        b.cyl("powertrain", "steel", (mx, my, mz + 0.05), 0.11, 0.11, 0.10, segs=20, bevel=0.008)
        b.cyl("powertrain", "gunmetal", (mx, my, mz + 0.14), 0.045, 0.032, 0.08, segs=14)
        # Twin-blade swept carbon propeller (varied angle per motor for realism)
        p_ang = ang + math.radians(22 + k * 37)
        pca, psa = math.cos(p_ang), math.sin(p_ang)
        for dir_sign in (-1, 1):
            bx = mx + dir_sign * pca * 0.44
            by = my + dir_sign * psa * 0.44
            b.box(
                "powertrain",
                "carbon",
                (bx, by, mz + 0.13),
                (0.84, 0.095, 0.016),
                rot=(0.10 * dir_sign, 0, p_ang),
                bevel=0.004,
            )
            b.box(
                "powertrain",
                "accent_orange",
                (mx + dir_sign * pca * 0.84, my + dir_sign * psa * 0.84, mz + 0.13),
                (0.08, 0.088, 0.018),
                rot=(0.10 * dir_sign, 0, p_ang),
                bevel=0.003,
            )

    # 4) SUSPENSION — Twin T-shaped carbon landing skids, diagonal struts & vibration-damping plate
    for side in (-1, 1):
        # Diagonal main landing leg struts
        b.cyl("suspension", "carbon", (0.28, side * 0.56, 0.48), 0.032, 0.036, 0.92, segs=12, rot=(side * -0.34, 0.10, 0))
        b.cyl("suspension", "carbon", (-0.28, side * 0.56, 0.48), 0.032, 0.036, 0.92, segs=12, rot=(side * -0.34, -0.10, 0))
        # Horizontal carbon skid tube + rubber end feet
        b.cyl("suspension", "carbon", (0.0, side * 0.72, 0.06), 0.038, 0.038, 1.56, segs=14, rot=(0, math.pi / 2, 0))
        for ex in (-0.78, 0.78):
            b.sphere("suspension", "rubber", (ex, side * 0.72, 0.06), 0.052, segs=12, rings=8)
    # Anti-vibration gimbal isolation plate + 4 elastomeric damper balls
    b.box("suspension", "gunmetal", (0.34, 0.0, 0.68), (0.36, 0.34, 0.04), bevel=0.006)
    for dx in (-0.13, 0.13):
        for dy in (-0.12, 0.12):
            b.sphere("suspension", "rubber", (0.34 + dx, dy, 0.73), 0.042, segs=10, rings=8)

    # 5) ARMAMENT / PAYLOAD — 3-axis EO/IR stabilized optical turret, top GNSS puck & dual datalink antennas
    # Gimbal yoke arms
    b.box("armament", "gunmetal", (0.34, 0.0, 0.60), (0.14, 0.34, 0.05), bevel=0.006)
    for side in (-1, 1):
        b.box("armament", "gunmetal", (0.34, side * 0.16, 0.46), (0.12, 0.04, 0.28), bevel=0.006)
    # Stabilized EO/IR optical gimbal ball + dual telephoto/thermal lenses
    b.sphere("armament", "carbon", (0.34, 0.0, 0.44), 0.17, segs=22, rings=14)
    b.cyl("armament", "steel", (0.49, 0.05, 0.46), 0.065, 0.060, 0.08, segs=18, rot=(0, math.pi / 2, 0))
    b.cyl("armament", "glass", (0.53, 0.05, 0.46), 0.050, 0.050, 0.02, segs=18, rot=(0, math.pi / 2, 0))
    b.cyl("armament", "optic_gold", (0.50, -0.06, 0.41), 0.045, 0.045, 0.06, segs=16, rot=(0, math.pi / 2, 0))
    # Top elevated GNSS/RTK mast & mushroom dome
    b.cyl("armament", "carbon", (-0.18, 0.0, 1.32), 0.022, 0.022, 0.34, segs=10)
    b.cyl("armament", "uav_gray", (-0.18, 0.0, 1.50), 0.15, 0.13, 0.065, segs=20, bevel=0.012)
    # Dual rear encrypted telemetry / video datalink antennas
    for side in (-1, 1):
        b.cyl("armament", "carbon", (-0.42, side * 0.28, 1.34), 0.018, 0.014, 0.48, segs=10, rot=(side * 0.18, -0.15, 0))
        b.sphere("armament", "accent_orange", (-0.45, side * 0.32, 1.57), 0.026, segs=10, rings=8)

    b.finalize_and_export(os.path.join(OUT_DIR, "drone_multi.glb"))


def build_uav_fixed(mats):
    """Fixed-Wing Tactical UAV (Medium-Altitude Twin-Boom Inverted-V-Tail Pusher UAV)."""
    b = Builder(mats)

    # 1) HULL — Sleek aerodynamic fuselage, high-aspect-ratio tapered wings, twin booms & inverted-V tail
    fuselage = [
        b.oval_ring(-1.15, 0.0, 0.68, 0.16, 0.15, segs=14),
        b.oval_ring(-0.40, 0.0, 0.70, 0.25, 0.23, segs=14),
        b.oval_ring(0.55, 0.0, 0.70, 0.27, 0.25, segs=14),
        b.oval_ring(1.35, 0.0, 0.68, 0.24, 0.21, segs=14),
        b.oval_ring(1.88, 0.0, 0.62, 0.14, 0.12, segs=14),
        b.oval_ring(2.12, 0.0, 0.59, 0.04, 0.04, segs=14),
    ]
    b.loft_rings("hull", "uav_gray", fuselage, bevel=0.0, smooth=True)

    # High-aspect-ratio tapered main wings with upturned winglets
    for side in (-1, 1):
        wing_slices = [
            [(0.52, side * 0.20, 0.76), (-0.18, side * 0.20, 0.76), (-0.18, side * 0.20, 0.84), (0.34, side * 0.20, 0.86)],
            [(0.38, side * 1.45, 0.82), (-0.18, side * 1.45, 0.82), (-0.18, side * 1.45, 0.88), (0.24, side * 1.45, 0.90)],
            [(0.18, side * 2.55, 0.88), (-0.18, side * 2.55, 0.88), (-0.18, side * 2.55, 0.92), (0.08, side * 2.55, 0.93)],
        ]
        if side < 0:
            wing_slices = [list(reversed(s)) for s in wing_slices]
        b.loft_rings("hull", "uav_gray", wing_slices, bevel=0.012, smooth=False)
        # Swept upturned winglet
        b.box("hull", "uav_dark", (-0.04, side * 2.58, 1.04), (0.30, 0.032, 0.26), rot=(side * -0.25, 0.28, 0), bevel=0.006)
        # Twin slender tail booms extending aft from mid-wing
        b.cyl("hull", "uav_dark", (-1.05, side * 0.68, 0.80), 0.045, 0.055, 2.35, segs=14, rot=(0, math.pi / 2, 0))
        # Inverted-V tail stabilizers joining the twin booms at the apex
        b.box("hull", "uav_gray", (-2.04, side * 0.35, 1.06), (0.40, 0.78, 0.042), rot=(side * -0.62, 0, side * 0.14), bevel=0.008)

    # 2) ENGINE — Rear pusher engine nacelle, dorsal air scoop, exhaust pipes & 3-blade pusher prop
    b.cyl("engine", "uav_dark", (-1.18, 0.0, 0.68), 0.12, 0.18, 0.44, segs=18, rot=(0, math.pi / 2, 0))
    # Dorsal cooling scoop
    b.box("engine", "gunmetal", (-0.98, 0.0, 0.87), (0.36, 0.18, 0.12), bevel=0.012)
    b.box("engine", "void", (-0.79, 0.0, 0.87), (0.03, 0.14, 0.08), bevel=0.0)
    # Twin stub exhausts
    for side in (-1, 1):
        b.cyl("engine", "exhaust", (-1.28, side * 0.14, 0.62), 0.026, 0.026, 0.22, segs=10, rot=(side * 0.4, math.pi / 2, 0))
    # Spinner cone & 3-blade composite pusher propeller
    b.cyl("engine", "gunmetal", (-1.45, 0.0, 0.68), 0.02, 0.11, 0.22, segs=18, rot=(0, math.pi / 2, 0))
    for k in range(3):
        ang = math.radians(15 + k * 120)
        b.box(
            "engine",
            "carbon",
            (-1.42, math.cos(ang) * 0.26, 0.68 + math.sin(ang) * 0.26),
            (0.022, 0.48, 0.085),
            rot=(ang, 0.18, 0),
            bevel=0.004,
        )
        b.box(
            "engine",
            "accent_orange",
            (-1.42, math.cos(ang) * 0.49, 0.68 + math.sin(ang) * 0.49),
            (0.024, 0.06, 0.08),
            rot=(ang, 0.18, 0),
            bevel=0.003,
        )

    # 3) POWERTRAIN / FLIGHT CONTROL SERVOS — Wing ailerons, flap fairings & tail ruddervators
    for side in (-1, 1):
        # Trailing-edge ailerons & flaps
        b.box("powertrain", "uav_dark", (-0.22, side * 1.88, 0.86), (0.14, 1.05, 0.032), rot=(side * 0.04, 0.08, 0), bevel=0.006)
        # Under-wing actuator servo pods
        b.box("powertrain", "gunmetal", (-0.06, side * 1.55, 0.78), (0.24, 0.08, 0.08), bevel=0.008)
        # Tail ruddervator control surfaces
        b.box("powertrain", "uav_dark", (-2.26, side * 0.35, 1.06), (0.14, 0.72, 0.034), rot=(side * -0.62, 0.08, side * 0.14), bevel=0.006)

    # 4) SUSPENSION — Tricycle UAV landing gear (swept spring main gear + steerable nose gear)
    rot_y = (math.pi / 2, 0, 0)
    for side in (-1, 1):
        b.box("suspension", "steel", (-0.12, side * 0.44, 0.38), (0.10, 0.05, 0.66), rot=(side * -0.58, 0, 0), bevel=0.008)
        b.cyl("suspension", "rubber", (-0.12, side * 0.66, 0.12), 0.12, 0.12, 0.075, segs=18, rot=rot_y, bevel=0.012)
        b.cyl("suspension", "steel", (-0.12, side * 0.69, 0.12), 0.058, 0.058, 0.06, segs=12, rot=rot_y)
    # Front nose landing gear
    b.cyl("suspension", "steel", (1.36, 0.0, 0.34), 0.032, 0.028, 0.46, segs=12, rot=(0, -0.18, 0))
    b.cyl("suspension", "rubber", (1.42, 0.0, 0.10), 0.10, 0.10, 0.065, segs=18, rot=rot_y, bevel=0.01)
    b.cyl("suspension", "steel", (1.42, 0.0, 0.10), 0.048, 0.048, 0.075, segs=12, rot=rot_y)

    # 5) ARMAMENT / MISSION PAYLOAD — Chin EO/IR optical ball, belly SAR radar pod & dorsal SATCOM radome
    # Dorsal bulbous SATCOM radome on forward fuselage
    b.sphere("armament", "uav_gray", (0.98, 0.0, 0.88), 0.25, scale=(1.75, 0.86, 0.66), segs=22, rings=12)
    # Chin EO/IR stabilized sensor gimbal ball
    b.cyl("armament", "gunmetal", (0.95, 0.0, 0.46), 0.08, 0.09, 0.12, segs=14)
    b.sphere("armament", "carbon", (0.95, 0.0, 0.34), 0.16, segs=20, rings=14)
    b.cyl("armament", "glass", (1.09, 0.04, 0.34), 0.055, 0.055, 0.05, segs=16, rot=(0, math.pi / 2, 0))
    b.cyl("armament", "optic_gold", (1.09, -0.05, 0.32), 0.040, 0.040, 0.05, segs=14, rot=(0, math.pi / 2, 0))
    # Belly SAR (Synthetic Aperture Radar) pod fairing
    b.box("armament", "uav_dark", (0.05, 0.0, 0.46), (0.86, 0.26, 0.14), bevel=0.022)
    # Pitot tube at nose tip & ventral datalink blade antenna
    b.cyl("armament", "steel", (2.24, 0.0, 0.59), 0.012, 0.008, 0.28, segs=8, rot=(0, math.pi / 2, 0))
    b.box("armament", "gunmetal", (-0.56, 0.0, 0.44), (0.20, 0.025, 0.16), rot=(0, 0.22, 0), bevel=0.004)

    b.finalize_and_export(os.path.join(OUT_DIR, "uav_fixed.glb"))


def main():
    for name, fn in (("KUH-1", build_kuh1), ("Drone-Multi", build_drone_multi), ("UAV-Fixed", build_uav_fixed)):
        reset_scene()
        mats = make_materials()
        print(f"Building {name}...")
        fn(mats)


if __name__ == "__main__":
    main()
