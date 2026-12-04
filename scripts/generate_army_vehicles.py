"""
Headless Blender 4.2 generator for detailed ROKA illustrative 3D review models:
  - public/models/k2.glb   (K2 Black Panther MBT)
  - public/models/k808.glb (K808 White Tiger 8x8 APC)
  - public/models/k9.glb   (K9 Thunder 155mm SPG)

Each exported GLB contains exactly 5 multi-material meshes named:
  sys_hull, sys_engine, sys_powertrain, sys_suspension, sys_armament
so the WebGL viewer can map clicks and alert highlights cleanly to every subsystem.

Run:
  blender --background --python scripts/generate_army_vehicles.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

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
        "armor_olive": ("#4c5c46", 0.62, 0.16),
        "armor_dark": ("#334032", 0.68, 0.18),
        "armor_tan": ("#6b634b", 0.70, 0.12),
        "gunmetal": ("#313836", 0.34, 0.80),
        "steel": ("#727e78", 0.32, 0.74),
        "rubber": ("#1b2021", 0.90, 0.05),
        "optic": ("#153b4d", 0.08, 0.92),
        "brake": ("#8f5d3c", 0.34, 0.76),
        "exhaust": ("#4a3e37", 0.56, 0.58),
        "void": ("#0c100f", 0.96, 0.02),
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
            mesh = obj.data
            for poly in mesh.polygons:
                poly.use_smooth = True
        self.groups[sys_id].append(obj)
        return obj

    def box(self, sys_id, mat_name, loc, size, rot=(0, 0, 0), bevel=0.015, smooth=False):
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
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r1,
            radius2=r2,
            depth=length,
        )
        mesh = bpy.data.meshes.new("cyl")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("cyl", mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = Vector(loc)
        obj.rotation_euler = Euler(rot, "XYZ")
        return self._finish(obj, sys_id, mat_name, bevel=bevel, smooth=smooth)

    def sphere(self, sys_id, mat_name, loc, radius, segs=16, rings=10):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
        mesh = bpy.data.meshes.new("sph")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("sph", mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = Vector(loc)
        return self._finish(obj, sys_id, mat_name, smooth=True)

    def loft_y(self, sys_id, mat_name, rings, bevel=0.028, smooth=False):
        """
        Loft a closed solid from a list of X-slices.
        Each slice is a list of (x, y, z) vertices forming a closed loop in consistent CCW order.
        Allows true 3D compound-angled armor (tapered noses, arrowhead turrets, V-hulls).
        """
        bm = bmesh.new()
        vert_rings = []
        for ring in rings:
            vert_rings.append([bm.verts.new(Vector(p)) for p in ring])
        n = len(vert_rings[0])
        # Cap ends
        bm.faces.new(list(reversed(vert_rings[0])))
        bm.faces.new(vert_rings[-1])
        # Bridge adjacent rings
        for r_idx in range(len(vert_rings) - 1):
            r0 = vert_rings[r_idx]
            r1 = vert_rings[r_idx + 1]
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

    def extrude_xz(self, sys_id, mat_name, pts_xz, y_center, width, bevel=0.02, smooth=False):
        """Extrude an X-Z polygon symmetrically around y_center by width."""
        bm = bmesh.new()
        hy = width / 2.0
        v_neg = [bm.verts.new(Vector((x, y_center - hy, z))) for x, z in pts_xz]
        v_pos = [bm.verts.new(Vector((x, y_center + hy, z))) for x, z in pts_xz]
        bm.faces.new(v_neg)
        bm.faces.new(list(reversed(v_pos)))
        n = len(pts_xz)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new([v_neg[i], v_pos[i], v_pos[j], v_neg[j]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new("ext")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new("ext", mesh)
        bpy.context.collection.objects.link(obj)
        return self._finish(obj, sys_id, mat_name, bevel=bevel, smooth=smooth)

    def add_road_wheel(self, sys_id, x, y_center, z, side, radius=0.28, width=0.28):
        """Detailed dual road wheel with tire, dished rim, hub cap, and 6 lug bolts."""
        rot_y = (math.pi / 2, 0, 0)
        # Main rubber tire
        self.cyl(sys_id, "rubber", (x, y_center, z), radius, radius, width, segs=24, rot=rot_y, bevel=0.015)
        # Inner steel rim face
        self.cyl(
            sys_id,
            "steel",
            (x, y_center + side * (width * 0.36), z),
            radius * 0.65,
            radius * 0.68,
            width * 0.34,
            segs=20,
            rot=rot_y,
            bevel=0.008,
        )
        # Recessed dark inner dish
        self.cyl(
            sys_id,
            "armor_dark",
            (x, y_center + side * (width * 0.44), z),
            radius * 0.48,
            radius * 0.48,
            0.05,
            segs=16,
            rot=rot_y,
        )
        # Central armored hubcap
        self.cyl(
            sys_id,
            "gunmetal",
            (x, y_center + side * (width * 0.52), z),
            radius * 0.24,
            radius * 0.20,
            0.08,
            segs=14,
            rot=rot_y,
        )
        # 6 lug bolts around hub
        for k in range(6):
            ang = k * (math.pi / 3)
            bx = x + math.cos(ang) * radius * 0.36
            bz = z + math.sin(ang) * radius * 0.36
            self.cyl(sys_id, "steel", (bx, y_center + side * (width * 0.51), bz), 0.018, 0.018, 0.04, segs=6, rot=rot_y)
        # Torsion / ISU swing arm toward hull
        self.box(sys_id, "gunmetal", (x - 0.12, y_center - side * (width * 0.52), z + 0.08), (0.28, 0.10, 0.10), rot=(0, 0.32, 0), bevel=0.01)

    def add_sprocket(self, sys_id, x, y_center, z, side, radius=0.25, width=0.34):
        """Toothed drive sprocket with 12 external teeth and bolted hub."""
        rot_y = (math.pi / 2, 0, 0)
        self.cyl(sys_id, "steel", (x, y_center, z), radius, radius, width, segs=18, rot=rot_y, bevel=0.012)
        self.cyl(sys_id, "gunmetal", (x, y_center + side * (width * 0.42), z), radius * 0.54, radius * 0.44, 0.12, segs=14, rot=rot_y)
        for k in range(12):
            ang = k * (2 * math.pi / 12)
            tx = x + math.cos(ang) * (radius + 0.025)
            tz = z + math.sin(ang) * (radius + 0.025)
            self.box(sys_id, "steel", (tx, y_center + side * 0.08, tz), (0.06, 0.07, 0.045), rot=(0, -ang, 0), bevel=0.005)
            self.box(sys_id, "steel", (tx, y_center - side * 0.08, tz), (0.06, 0.07, 0.045), rot=(0, -ang, 0), bevel=0.005)

    def add_track_loop(self, sys_id, waypoints_xz, y_center, track_w=0.40, pad_step=0.22):
        """Continuous beveled track band plus individual rubber track grouser pads around the perimeter."""
        # Inner solid band slightly inset from outer pads
        n = len(waypoints_xz)
        for i in range(n):
            x0, z0 = waypoints_xz[i]
            x1, z1 = waypoints_xz[(i + 1) % n]
            dx, dz = x1 - x0, z1 - z0
            seg_len = math.hypot(dx, dz)
            if seg_len < 1e-4:
                continue
            ang = math.atan2(dz, dx)
            mx, mz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
            # Continuous steel track ribbon
            self.box(sys_id, "gunmetal", (mx, y_center, mz), (seg_len + 0.05, track_w, 0.055), rot=(0, -ang, 0), bevel=0.008)
            # Individual rubber track shoes along segment
            nx = dz / seg_len
            nz = -dx / seg_len
            count = max(1, int(round(seg_len / pad_step)))
            for k in range(count):
                t = (k + 0.5) / count
                px = x0 + dx * t + nx * 0.036
                pz = z0 + dz * t + nz * 0.036
                self.box(sys_id, "rubber", (px, y_center, pz), (pad_step * 0.68, track_w * 0.94, 0.042), rot=(0, -ang, 0), bevel=0.006)

    def add_smoke_bank(self, sys_id, loc, side, yaw=0.28):
        """6-tube angled armored smoke grenade discharger bank."""
        bx, by, bz = loc
        self.box(sys_id, "gunmetal", loc, (0.28, 0.14, 0.18), rot=(0, 0.25, side * yaw), bevel=0.01)
        for row in (-0.045, 0.045):
            for col in (-0.075, 0.0, 0.075):
                px = bx + col * math.cos(yaw) + 0.06
                py = by + side * (0.08 + row * 0.4)
                pz = bz + 0.08 + row * 0.9
                self.cyl(
                    sys_id,
                    "steel",
                    (px, py, pz),
                    0.025,
                    0.027,
                    0.22,
                    segs=10,
                    rot=(side * 0.28, math.pi / 2 - 0.42, side * yaw),
                )

    def add_heavy_mg(self, sys_id, loc):
        """Roof-mounted K6 12.7mm heavy machine gun with receiver, ammo box, and perforated barrel."""
        x, y, z = loc
        # Pintle post
        self.cyl(sys_id, "gunmetal", (x - 0.05, y, z - 0.08), 0.03, 0.035, 0.18, segs=10)
        # Receiver
        self.box(sys_id, "gunmetal", (x, y, z + 0.02), (0.34, 0.09, 0.11), bevel=0.008)
        # Side ammo box
        self.box(sys_id, "armor_dark", (x + 0.02, y + 0.11, z), (0.18, 0.11, 0.15), bevel=0.008)
        # Cooling jacket & heavy barrel
        self.cyl(sys_id, "gunmetal", (x + 0.28, y, z + 0.03), 0.032, 0.034, 0.24, segs=12, rot=(0, math.pi / 2, 0))
        self.cyl(sys_id, "steel", (x + 0.56, y, z + 0.03), 0.018, 0.024, 0.56, segs=12, rot=(0, math.pi / 2, 0))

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

        # Ground vehicle cleanly to Z=0 and center in X/Y
        min_x = min_y = min_z = float("inf")
        max_x = max_y = max_z = float("-inf")
        for o in exported_objs:
            for corner in o.bound_box:
                w = o.matrix_world @ Vector(corner)
                min_x, max_x = min(min_x, w.x), max(max_x, w.x)
                min_y, max_y = min(min_y, w.y), max(max_y, w.y)
                min_z, max_z = min(min_z, w.z), max(max_z, w.z)
        cx = (min_x + max_x) * 0.5
        cy = (min_y + max_y) * 0.5
        for o in exported_objs:
            o.location.x -= cx
            o.location.y -= cy
            o.location.z -= min_z
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        tris = sum(len(o.data.polygons) for o in exported_objs)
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
        print(f"[EXPORTED] {os.path.basename(filepath)}: {len(exported_objs)} meshes, {tris} polys, {size_kb:.1f} KB")


def build_k2(mats):
    b = Builder(mats)

    # 1) HULL — compound-sloped composite hull with tapered nose glacis
    b.loft_y(
        "hull",
        "armor_olive",
        [
            # Rear engine transom
            [(-2.38, -0.98, 0.58), (-2.38, 0.98, 0.58), (-2.34, 0.96, 1.14), (-2.34, -0.96, 1.14)],
            # Rear deck step
            [(-1.52, -1.00, 0.44), (-1.52, 1.00, 0.44), (-1.48, 0.98, 1.16), (-1.48, -0.98, 1.16)],
            # Main fighting compartment
            [(-1.32, -1.02, 0.44), (-1.32, 1.02, 0.44), (-1.28, 0.98, 1.06), (-1.28, -0.98, 1.06)],
            # Upper glacis crest
            [(1.52, -1.02, 0.44), (1.52, 1.02, 0.44), (1.48, 0.98, 1.06), (1.48, -0.98, 1.06)],
            # Sharp sloped front prow
            [(2.44, -0.94, 0.72), (2.44, 0.94, 0.72), (2.36, 0.92, 0.84), (2.36, -0.92, 0.84)],
        ],
        bevel=0.03,
    )
    # Lower front glacis armor beak
    b.box("hull", "armor_dark", (1.92, 0.0, 0.58), (0.98, 1.88, 0.24), rot=(0, -0.28, 0), bevel=0.02)
    # Driver hatch & 3 wide armored periscopes
    b.box("hull", "armor_dark", (1.46, 0.42, 1.09), (0.44, 0.46, 0.08), bevel=0.015)
    for dy in (-0.11, 0.0, 0.11):
        b.box("hull", "optic", (1.72, 0.42 + dy, 1.07), (0.11, 0.08, 0.08), rot=(0, 0.24, 0), bevel=0.005)
    # Front armored headlights, brush guards & tow shackles
    for side in (-1, 1):
        b.box("hull", "armor_dark", (2.26, side * 0.86, 0.92), (0.20, 0.24, 0.16), bevel=0.01)
        b.box("hull", "optic", (2.36, side * 0.86, 0.92), (0.04, 0.16, 0.10), bevel=0.004)
        b.box("hull", "steel", (2.44, side * 0.56, 0.68), (0.16, 0.10, 0.11), bevel=0.008)
        # Front-side heavy composite ERA bricks with bolted caps
        for idx, ex in enumerate((1.62, 1.08, 0.54, 0.0)):
            b.box("hull", "armor_dark", (ex, side * 1.31, 0.82), (0.48, 0.16, 0.36), bevel=0.016)
            b.box("hull", "armor_tan" if idx % 2 == 0 else "armor_olive", (ex, side * 1.39, 0.82), (0.40, 0.03, 0.26), bevel=0.006)
        # Mudguard flaps
        b.box("hull", "rubber", (2.32, side * 1.14, 0.72), (0.22, 0.44, 0.06), rot=(0, 0.55, 0), bevel=0.008)

    # 2) ENGINE & COOLING DECK — rear recessed slatted grilles + twin exhaust louvers
    b.box("engine", "armor_dark", (-1.86, 0.0, 1.18), (0.94, 1.72, 0.10), bevel=0.015)
    b.box("engine", "void", (-1.86, 0.0, 1.22), (0.78, 1.50, 0.04), bevel=0.0)
    for gx in (-0.32, -0.20, -0.08, 0.04, 0.16, 0.28):
        b.box("engine", "steel", (-1.86 + gx, 0.0, 1.245), (0.06, 1.48, 0.035), rot=(0, 0.32, 0), bevel=0.004)
    # Twin rear armored exhaust grilles
    for side in (-1, 1):
        b.box("engine", "exhaust", (-2.42, side * 0.56, 0.94), (0.18, 0.48, 0.28), bevel=0.012)
        for ez in (-0.06, 0.0, 0.06):
            b.box("engine", "void", (-2.50, side * 0.56, 0.94 + ez), (0.04, 0.40, 0.025), bevel=0.0)

    # 3) POWERTRAIN — rear transmission housing & toothed rear final-drive sprockets
    b.box("powertrain", "steel", (-1.98, 0.0, 0.64), (0.64, 1.88, 0.46), bevel=0.02)
    b.cyl("powertrain", "gunmetal", (-1.98, 0.0, 0.54), 0.16, 0.16, 2.26, segs=16, rot=(math.pi / 2, 0, 0))
    for side in (-1, 1):
        b.add_sprocket("powertrain", -1.98, side * 1.12, 0.54, side, radius=0.25, width=0.34)

    # 4) SUSPENSION & TRACKS — wrap-around grouser track loop + 6 dual road wheels + skirts
    waypoints = [
        (-2.06, 0.54),
        (-1.76, 0.07),
        (1.76, 0.07),
        (2.08, 0.54),
        (1.88, 0.78),
        (-1.88, 0.78),
    ]
    road_xs = [-1.54, -0.92, -0.30, 0.32, 0.94, 1.54]
    for side in (-1, 1):
        yc = side * 1.12
        b.add_track_loop("suspension", waypoints, yc, track_w=0.40, pad_step=0.21)
        for rx in road_xs:
            b.add_road_wheel("suspension", rx, yc, 0.34, side, radius=0.265, width=0.28)
        # Front idler wheel
        b.cyl("suspension", "steel", (1.98, yc, 0.54), 0.23, 0.23, 0.30, segs=20, rot=(math.pi / 2, 0, 0), bevel=0.01)
        b.cyl("suspension", "gunmetal", (1.98, yc + side * 0.13, 0.54), 0.12, 0.10, 0.09, segs=12, rot=(math.pi / 2, 0, 0))
        # Return rollers
        for rrx in (-1.1, 0.0, 1.1):
            b.cyl("suspension", "rubber", (rrx, yc, 0.70), 0.08, 0.08, 0.26, segs=12, rot=(math.pi / 2, 0, 0))
        # Armored ballistic side skirt
        b.extrude_xz(
            "suspension",
            "armor_olive",
            [(-2.22, 0.54), (2.14, 0.54), (2.26, 0.78), (2.02, 0.92), (-2.18, 0.92)],
            side * 1.33,
            0.06,
            bevel=0.012,
        )

    # 5) ARMAMENT — K2 compound-tapered arrowhead composite turret, 120mm L/55 gun, KCPS/KGPS, K6 MG
    b.loft_y(
        "armament",
        "armor_olive",
        [
            # Rear ammo bustle
            [(-1.66, -0.84, 1.24), (-1.66, 0.84, 1.24), (-1.56, 0.76, 1.68), (-1.56, -0.76, 1.68)],
            # Main turret body
            [(-0.20, -0.92, 1.12), (-0.20, 0.92, 1.12), (-0.15, 0.80, 1.70), (-0.15, -0.80, 1.70)],
            # Angled composite cheek transition
            [(0.72, -0.88, 1.12), (0.72, 0.88, 1.12), (0.68, 0.74, 1.68), (0.68, -0.74, 1.68)],
            # Sharp arrowhead wedge front
            [(1.42, -0.46, 1.34), (1.42, 0.46, 1.34), (1.28, 0.42, 1.54), (1.28, -0.42, 1.54)],
        ],
        bevel=0.032,
    )
    # Turret ring collar
    b.cyl("armament", "gunmetal", (0.02, 0.0, 1.10), 0.74, 0.78, 0.14, segs=24)
    # Recessed armored gun mantlet
    b.box("armament", "armor_dark", (1.36, 0.0, 1.42), (0.34, 0.54, 0.30), bevel=0.02)
    # 120mm L/55 smoothbore barrel (tapered thermal sleeve + clamping bands + bore evacuator + MRS)
    b.cyl("armament", "gunmetal", (1.72, 0.0, 1.43), 0.102, 0.092, 0.72, segs=24, rot=(0, math.pi / 2, 0))
    b.cyl("armament", "armor_olive", (2.28, 0.0, 1.43), 0.132, 0.128, 0.52, segs=24, rot=(0, math.pi / 2, 0), bevel=0.012)
    b.cyl("armament", "steel", (3.18, 0.0, 1.43), 0.084, 0.068, 1.48, segs=24, rot=(0, math.pi / 2, 0))
    # Thermal sleeve clamping rings
    for rx in (1.96, 2.58, 3.05, 3.55):
        b.cyl("armament", "gunmetal", (rx, 0.0, 1.43), 0.095 if rx < 2.7 else 0.084, 0.095 if rx < 2.7 else 0.084, 0.04, segs=20, rot=(0, math.pi / 2, 0))
    # Muzzle Reference Sensor (MRS) & muzzle rim
    b.cyl("armament", "gunmetal", (3.92, 0.0, 1.43), 0.076, 0.074, 0.09, segs=20, rot=(0, math.pi / 2, 0))
    b.box("armament", "gunmetal", (3.88, 0.0, 1.52), (0.07, 0.05, 0.10), bevel=0.005)
    # Gunner's Primary Sight (KGPS) with shutter doors & tinted optic
    b.box("armament", "armor_dark", (0.48, -0.46, 1.80), (0.38, 0.30, 0.24), bevel=0.015)
    b.box("armament", "optic", (0.67, -0.46, 1.80), (0.04, 0.22, 0.15), bevel=0.004)
    # Commander's Panoramic Sight (KCPS)
    b.cyl("armament", "armor_dark", (-0.18, 0.44, 1.86), 0.17, 0.14, 0.32, segs=16, bevel=0.01)
    b.box("armament", "optic", (-0.04, 0.44, 1.94), (0.09, 0.18, 0.12), bevel=0.005)
    # Commander & loader hatches + K6 heavy MG
    b.cyl("armament", "armor_dark", (-0.56, -0.40, 1.74), 0.26, 0.24, 0.09, segs=18, bevel=0.01)
    b.cyl("armament", "armor_dark", (-0.56, 0.40, 1.74), 0.24, 0.22, 0.09, segs=18, bevel=0.01)
    b.add_heavy_mg("armament", (-0.42, -0.58, 1.96))
    # Blow-off ammo panels on bustle roof
    b.box("armament", "armor_dark", (-1.18, -0.34, 1.71), (0.58, 0.56, 0.04), bevel=0.006)
    b.box("armament", "armor_dark", (-1.18, 0.34, 1.71), (0.58, 0.56, 0.04), bevel=0.006)
    # Tubular rear turret bustle stowage basket
    for bz in (1.28, 1.60):
        b.box("armament", "gunmetal", (-1.82, 0.0, bz), (0.32, 1.48, 0.03), bevel=0.004)
    for by in (-0.72, -0.36, 0.0, 0.36, 0.72):
        b.box("armament", "gunmetal", (-1.96, by, 1.44), (0.03, 0.03, 0.34), bevel=0.004)
    b.box("armament", "armor_tan", (-1.78, -0.28, 1.44), (0.24, 0.44, 0.24), bevel=0.015)
    b.box("armament", "armor_tan", (-1.78, 0.34, 1.44), (0.24, 0.36, 0.22), bevel=0.015)
    # Twin 6-tube smoke grenade launchers + dual whip antennas
    for side in (-1, 1):
        b.add_smoke_bank("armament", (0.48, side * 0.90, 1.46), side, yaw=0.30)
        b.cyl("armament", "gunmetal", (-1.48, side * 0.66, 2.28), 0.018, 0.008, 1.18, segs=8)

    b.finalize_and_export(os.path.join(OUT_DIR, "k2.glb"))


def build_k808(mats):
    b = Builder(mats)
    axle_xs = [-1.62, -0.54, 0.54, 1.62]

    # 1) HULL — true 3D multi-faceted amphibious V-hull (narrow V-keel, wide chine, sloped upper sides, tapered prow)
    b.loft_y(
        "hull",
        "armor_olive",
        [
            # Rear transom
            [(-2.42, -0.68, 0.64), (-2.42, 0.68, 0.64), (-2.46, 0.96, 1.08), (-2.38, 0.84, 1.56), (-2.38, -0.84, 1.56), (-2.46, -0.96, 1.08)],
            # Main troop compartment
            [(-1.75, -0.66, 0.56), (-1.75, 0.66, 0.56), (-1.75, 1.00, 1.04), (-1.75, 0.84, 1.58), (-1.75, -0.84, 1.58), (-1.75, -1.00, 1.04)],
            # Mid-front chine
            [(1.18, -0.66, 0.56), (1.18, 0.66, 0.56), (1.18, 1.00, 1.04), (1.18, 0.82, 1.58), (1.18, -0.82, 1.58), (1.18, -1.00, 1.04)],
            # Sloped glacis cab
            [(1.92, -0.64, 0.66), (1.92, 0.64, 0.66), (1.96, 0.92, 1.08), (1.82, 0.78, 1.32), (1.82, -0.78, 1.32), (1.96, -0.92, 1.08)],
            # Tapered amphibious bow nose
            [(2.46, -0.58, 0.88), (2.46, 0.58, 0.88), (2.48, 0.78, 1.06), (2.42, 0.72, 1.16), (2.42, -0.72, 1.16), (2.48, -0.78, 1.06)],
        ],
        bevel=0.032,
    )
    # Raised armored roof deck
    b.loft_y(
        "hull",
        "armor_dark",
        [
            [(-2.12, -0.74, 1.58), (-2.12, 0.74, 1.58), (-2.02, 0.66, 1.74), (-2.02, -0.66, 1.74)],
            [(1.06, -0.74, 1.58), (1.06, 0.74, 1.58), (0.94, 0.66, 1.74), (0.94, -0.66, 1.74)],
        ],
        bevel=0.02,
    )
    # Bow wave-deflector trim vane with hydraulic struts
    b.box("hull", "steel", (2.42, 0.0, 1.15), (0.06, 1.48, 0.34), rot=(0, -0.58, 0), bevel=0.01)
    for sy in (-0.48, 0.48):
        b.cyl("hull", "gunmetal", (2.28, sy, 1.14), 0.022, 0.022, 0.32, segs=8, rot=(0, 1.1, 0))
    # Armored driver windshield / 3 vision blocks
    for dy in (-0.34, 0.0, 0.34):
        b.box("hull", "armor_dark", (1.46, dy, 1.48), (0.22, 0.28, 0.14), rot=(0, 0.36, 0), bevel=0.01)
        b.box("hull", "optic", (1.56, dy, 1.49), (0.04, 0.22, 0.09), rot=(0, 0.36, 0), bevel=0.004)
    # Roof troop hatches + shielded K4/K6 weapon cupola
    for dy in (-0.34, 0.34):
        b.box("hull", "armor_olive", (-1.42, dy, 1.77), (0.64, 0.54, 0.07), bevel=0.012)
    b.cyl("hull", "armor_dark", (0.24, 0.0, 1.88), 0.38, 0.34, 0.30, segs=12, bevel=0.012)
    b.box("hull", "armor_olive", (0.54, 0.0, 1.98), (0.08, 0.44, 0.28), bevel=0.01)
    b.box("hull", "optic", (0.40, -0.26, 2.02), (0.16, 0.16, 0.14), bevel=0.006)
    b.add_heavy_mg("hull", (0.36, 0.0, 2.04))
    # Headlights, side stowage rails, rear ramp door & twin amphibious waterjet pods
    for side in (-1, 1):
        b.box("hull", "armor_dark", (2.34, side * 0.68, 1.10), (0.16, 0.20, 0.14), bevel=0.01)
        b.box("hull", "optic", (2.42, side * 0.68, 1.10), (0.03, 0.14, 0.09), bevel=0.003)
        # Side stowage basket & pioneer tool rack
        b.box("hull", "armor_tan", (-0.85, side * 0.96, 1.38), (0.92, 0.14, 0.24), bevel=0.012)
        # Amphibious rear waterjet thruster pod with steering nozzle
        b.cyl("hull", "gunmetal", (-2.42, side * 0.56, 0.78), 0.16, 0.13, 0.34, segs=16, rot=(0, math.pi / 2, 0))
        b.cyl("hull", "void", (-2.58, side * 0.56, 0.78), 0.10, 0.10, 0.06, segs=14, rot=(0, math.pi / 2, 0))
        # Whip antennas
        b.cyl("hull", "gunmetal", (-2.04, side * 0.62, 2.34), 0.018, 0.008, 1.20, segs=8)
    # Rear hydraulic troop ramp door with vision port & hinges
    b.box("hull", "armor_dark", (-2.44, 0.0, 1.12), (0.10, 0.92, 0.76), bevel=0.015)
    b.box("hull", "optic", (-2.49, 0.0, 1.28), (0.03, 0.22, 0.12), bevel=0.003)

    # 2) ENGINE & COOLING — forward-right engine bay louvers + armored side exhaust shroud
    b.box("engine", "armor_dark", (0.98, -0.44, 1.58), (1.06, 0.74, 0.10), bevel=0.014)
    b.box("engine", "void", (0.98, -0.44, 1.62), (0.88, 0.60, 0.04), bevel=0.0)
    for gx in (-0.36, -0.22, -0.08, 0.06, 0.20, 0.34):
        b.box("engine", "steel", (0.98 + gx, -0.44, 1.645), (0.07, 0.58, 0.03), rot=(0, 0.3, 0), bevel=0.004)
    # Side armored exhaust muffler & perforated heat shield
    b.cyl("engine", "exhaust", (0.42, -0.98, 1.34), 0.085, 0.085, 1.32, segs=14, rot=(0, math.pi / 2, 0))
    b.box("engine", "gunmetal", (0.42, -1.06, 1.34), (1.16, 0.04, 0.24), bevel=0.008)

    # 3) POWERTRAIN — central transfer case, longitudinal driveshaft & 4 axle differentials
    b.box("powertrain", "steel", (0.08, 0.0, 0.52), (3.24, 0.54, 0.24), bevel=0.018)
    for ax in axle_xs:
        b.cyl("powertrain", "gunmetal", (ax, 0.0, 0.46), 0.085, 0.085, 1.78, segs=14, rot=(math.pi / 2, 0, 0))
        b.sphere("powertrain", "steel", (ax, 0.0, 0.46), 0.16, segs=14, rings=10)
    # Left-side driveline service access hatch
    b.box("powertrain", "steel", (0.06, 0.96, 1.12), (0.76, 0.08, 0.34), bevel=0.012)

    # 4) SUSPENSION — 8 deeply treaded off-road run-flat tires, dished rims, lug nuts & wheel-arch flares
    rot_y = (math.pi / 2, 0, 0)
    for side in (-1, 1):
        for ax in axle_xs:
            yc = side * 1.06
            # Main tire carcass
            b.cyl("suspension", "rubber", (ax, yc, 0.46), 0.45, 0.45, 0.36, segs=26, rot=rot_y, bevel=0.032)
            # 18 off-road chevron tread lugs around circumference
            for k in range(18):
                ang = k * (2 * math.pi / 18)
                tx = ax + math.cos(ang) * 0.456
                tz = 0.46 + math.sin(ang) * 0.456
                b.box("suspension", "rubber", (tx, yc + 0.07, tz), (0.055, 0.14, 0.032), rot=(0.24, -ang, 0), bevel=0.004)
                b.box("suspension", "rubber", (tx, yc - 0.07, tz), (0.055, 0.14, 0.032), rot=(-0.24, -ang, 0), bevel=0.004)
            # Deep alloy rim & bolted hubcap
            b.cyl("suspension", "steel", (ax, yc + side * 0.14, 0.46), 0.25, 0.27, 0.12, segs=20, rot=rot_y, bevel=0.008)
            b.cyl("suspension", "armor_dark", (ax, yc + side * 0.17, 0.46), 0.19, 0.19, 0.06, segs=16, rot=rot_y)
            b.cyl("suspension", "gunmetal", (ax, yc + side * 0.20, 0.46), 0.11, 0.09, 0.07, segs=12, rot=rot_y)
            for k in range(8):
                ang = k * (2 * math.pi / 8)
                b.cyl(
                    "suspension",
                    "steel",
                    (ax + math.cos(ang) * 0.15, yc + side * 0.20, 0.46 + math.sin(ang) * 0.15),
                    0.015,
                    0.015,
                    0.04,
                    segs=6,
                    rot=rot_y,
                )
            # Suspension coil/strut & flared wheel-arch fender
            b.cyl("suspension", "gunmetal", (ax, side * 0.80, 0.70), 0.06, 0.06, 0.40, segs=10)
            b.box("suspension", "armor_dark", (ax, yc - side * 0.03, 0.94), (0.94, 0.40, 0.08), bevel=0.014)

    # 5) ARMAMENT SLOT = 제동 계통 (Brake System): 8 vented brake rotors/calipers + roof pneumatic brake manifold
    for side in (-1, 1):
        for ax in axle_xs:
            # Vented steel brake disc & copper-bronze caliper inside wheel well
            b.cyl("armament", "steel", (ax, side * 0.86, 0.46), 0.27, 0.27, 0.06, segs=20, rot=rot_y, bevel=0.005)
            b.box("armament", "brake", (ax + 0.17, side * 0.88, 0.56), (0.16, 0.14, 0.20), bevel=0.012)
    # Roof pneumatic brake valve & twin compressed-air reservoirs (easy selection from top view)
    b.box("armament", "brake", (-0.58, 0.0, 1.80), (0.58, 0.66, 0.14), bevel=0.014)
    for dy in (-0.20, 0.20):
        b.cyl("armament", "steel", (-0.58, dy, 1.92), 0.08, 0.08, 0.52, segs=14, rot=(0, math.pi / 2, 0), bevel=0.01)

    b.finalize_and_export(os.path.join(OUT_DIR, "k808.glb"))


def build_k9(mats):
    b = Builder(mats)

    # 1) HULL — long armored SPG hull with front driver cupola & folding front gun travel lock
    b.loft_y(
        "hull",
        "armor_olive",
        [
            # Rear transom
            [(-2.42, -1.00, 0.62), (-2.42, 1.00, 0.62), (-2.38, 0.98, 1.18), (-2.38, -0.98, 1.18)],
            # Mid hull
            [(1.76, -1.02, 0.44), (1.76, 1.02, 0.44), (1.72, 0.98, 1.18), (1.72, -0.98, 1.18)],
            # Front sloped glacis nose
            [(2.44, -0.96, 0.78), (2.44, 0.96, 0.78), (2.36, 0.92, 0.92), (2.36, -0.92, 0.92)],
        ],
        bevel=0.032,
    )
    # Front-left driver cupola with 3 armored periscopes
    b.cyl("hull", "armor_dark", (1.46, 0.54, 1.24), 0.27, 0.24, 0.14, segs=16, bevel=0.01)
    for dy in (-0.12, 0.0, 0.12):
        b.box("hull", "optic", (1.74, 0.54 + dy, 1.23), (0.09, 0.08, 0.08), rot=(0, 0.22, 0), bevel=0.004)
    # Signature front folding A-frame gun travel lock
    for sy in (-0.12, 0.12):
        b.box("hull", "steel", (2.06, sy, 1.20), (0.09, 0.07, 0.58), rot=(0, 0.24, 0), bevel=0.008)
    b.box("hull", "gunmetal", (2.14, 0.0, 1.48), (0.18, 0.34, 0.12), bevel=0.01)
    # Side stowage bins, headlights & rear crew door
    for side in (-1, 1):
        b.box("hull", "armor_dark", (0.58, side * 1.10, 1.08), (1.44, 0.22, 0.24), bevel=0.014)
        b.box("hull", "armor_tan", (0.20, side * 1.12, 1.08), (0.52, 0.22, 0.20), bevel=0.012)
        b.box("hull", "armor_dark", (2.28, side * 0.74, 0.98), (0.18, 0.20, 0.14), bevel=0.01)
        b.box("hull", "optic", (2.37, side * 0.74, 0.98), (0.03, 0.14, 0.09), bevel=0.003)
    b.box("hull", "armor_dark", (-2.42, 0.0, 0.90), (0.10, 0.84, 0.52), bevel=0.014)

    # 2) ENGINE & COOLING — forward-right powerpack bay (authentic K9 layout!)
    b.box("engine", "armor_dark", (1.16, -0.38, 1.22), (1.22, 0.98, 0.10), bevel=0.014)
    b.box("engine", "void", (1.16, -0.38, 1.26), (1.02, 0.82, 0.04), bevel=0.0)
    for gx in (-0.42, -0.28, -0.14, 0.0, 0.14, 0.28, 0.42):
        b.box("engine", "steel", (1.16 + gx, -0.38, 1.285), (0.07, 0.80, 0.032), rot=(0, 0.30, 0), bevel=0.004)
    # Heavy armored right-side exhaust grille
    b.box("engine", "exhaust", (1.18, -1.12, 1.06), (0.72, 0.20, 0.24), bevel=0.012)
    for ez in (-0.05, 0.0, 0.05):
        b.box("engine", "void", (1.18, -1.22, 1.06 + ez), (0.58, 0.03, 0.025), bevel=0.0)

    # 3) POWERTRAIN — front transmission housing & front toothed drive sprockets
    b.box("powertrain", "steel", (1.92, 0.0, 0.66), (0.68, 1.88, 0.46), bevel=0.02)
    b.cyl("powertrain", "gunmetal", (2.00, 0.0, 0.56), 0.16, 0.16, 2.26, segs=16, rot=(math.pi / 2, 0, 0))
    for side in (-1, 1):
        b.add_sprocket("powertrain", 2.00, side * 1.12, 0.56, side, radius=0.25, width=0.34)

    # 4) SUSPENSION & TRACKS — 6 dual road wheels, wrap-around track pads, rear idler, side skirts
    waypoints = [
        (-2.10, 0.54),
        (-1.80, 0.07),
        (1.80, 0.07),
        (2.12, 0.58),
        (1.90, 0.80),
        (-1.90, 0.80),
    ]
    road_xs = [-1.58, -0.95, -0.32, 0.31, 0.94, 1.58]
    for side in (-1, 1):
        yc = side * 1.12
        b.add_track_loop("suspension", waypoints, yc, track_w=0.40, pad_step=0.21)
        for rx in road_xs:
            b.add_road_wheel("suspension", rx, yc, 0.34, side, radius=0.27, width=0.28)
        b.cyl("suspension", "steel", (-2.00, yc, 0.54), 0.23, 0.23, 0.30, segs=20, rot=(math.pi / 2, 0, 0), bevel=0.01)
        b.cyl("suspension", "gunmetal", (-2.00, yc + side * 0.13, 0.54), 0.12, 0.10, 0.09, segs=12, rot=(math.pi / 2, 0, 0))
        b.extrude_xz(
            "suspension",
            "armor_olive",
            [(-2.26, 0.58), (2.20, 0.58), (2.30, 0.84), (2.06, 0.94), (-2.22, 0.94)],
            side * 1.33,
            0.06,
            bevel=0.012,
        )

    # 5) ARMAMENT — Massive rear chamfered K9 turret + 155mm L/52 howitzer + double-baffle muzzle brake
    b.loft_y(
        "armament",
        "armor_olive",
        [
            # Rear turret wall (sloped inward at top)
            [(-2.22, -0.92, 1.30), (-2.22, 0.92, 1.30), (-2.00, 0.80, 2.08), (-2.00, -0.80, 2.08)],
            # Main wide howitzer chamber
            [(-0.20, -0.96, 1.20), (-0.20, 0.96, 1.20), (-0.15, 0.82, 2.10), (-0.15, -0.82, 2.10)],
            # Front sloped turret face
            [(0.52, -0.88, 1.24), (0.52, 0.88, 1.24), (0.36, 0.76, 2.06), (0.36, -0.76, 2.06)],
        ],
        bevel=0.036,
    )
    # Armored gun mantlet + dual hydraulic recoil recuperator cylinders
    b.box("armament", "armor_dark", (0.66, 0.0, 1.66), (0.50, 0.68, 0.52), bevel=0.022)
    b.cyl("armament", "gunmetal", (1.06, 0.0, 1.66), 0.17, 0.145, 0.62, segs=22, rot=(0, math.pi / 2, 0))
    for sy in (-0.20, 0.20):
        b.cyl("armament", "steel", (1.02, sy, 1.48), 0.065, 0.065, 0.68, segs=14, rot=(0, math.pi / 2, 0))
    # Extra-long 155mm L/52 barrel (elevated slightly by ~3 deg)
    elev = -0.045
    b.cyl("armament", "steel", (2.52, 0.0, 1.73), 0.112, 0.084, 2.95, segs=24, rot=(0, math.pi / 2 + elev, 0))
    # Heavy bore evacuator
    b.cyl("armament", "gunmetal", (2.30, 0.0, 1.72), 0.148, 0.148, 0.58, segs=24, rot=(0, math.pi / 2 + elev, 0), bevel=0.012)
    # Signature slotted double-baffle 155mm muzzle brake
    b.box("armament", "gunmetal", (4.06, 0.0, 1.80), (0.44, 0.34, 0.24), rot=(0, elev, 0), bevel=0.015)
    for mx in (3.96, 4.14):
        b.box("armament", "void", (mx, 0.0, 1.80), (0.09, 0.36, 0.16), rot=(0, elev, 0), bevel=0.0)
    b.cyl("armament", "void", (4.28, 0.0, 1.81), 0.075, 0.075, 0.05, segs=16, rot=(0, math.pi / 2 + elev, 0))
    # Commander cupola, panoramic sight, K6 heavy MG & loader hatch
    b.cyl("armament", "armor_dark", (-0.64, -0.46, 2.16), 0.30, 0.27, 0.16, segs=18, bevel=0.012)
    b.box("armament", "optic", (-0.42, -0.46, 2.30), (0.18, 0.20, 0.16), bevel=0.008)
    b.add_heavy_mg("armament", (-0.42, -0.68, 2.34))
    b.cyl("armament", "armor_dark", (-1.42, 0.44, 2.15), 0.27, 0.25, 0.12, segs=18, bevel=0.01)
    # Side crew hatches & smoke grenade launchers
    for side in (-1, 1):
        b.box("armament", "armor_dark", (-1.18, side * 0.94, 1.66), (0.56, 0.06, 0.56), bevel=0.01)
        b.add_smoke_bank("armament", (0.28, side * 0.94, 1.62), side, yaw=0.22)
        b.cyl("armament", "gunmetal", (-1.92, side * 0.68, 2.66), 0.018, 0.008, 1.16, segs=8)
    # Rear bustle ammunition resupply rack & stowed packs
    b.box("armament", "gunmetal", (-2.30, 0.0, 1.72), (0.28, 1.44, 0.48), bevel=0.015)
    b.box("armament", "armor_tan", (-2.32, -0.34, 1.74), (0.22, 0.44, 0.28), bevel=0.012)
    b.box("armament", "armor_tan", (-2.32, 0.34, 1.74), (0.22, 0.44, 0.28), bevel=0.012)

    b.finalize_and_export(os.path.join(OUT_DIR, "k9.glb"))


def main():
    for name, fn in (("K2", build_k2), ("K808", build_k808), ("K9", build_k9)):
        reset_scene()
        mats = make_materials()
        print(f"Building {name}...")
        fn(mats)


if __name__ == "__main__":
    main()
