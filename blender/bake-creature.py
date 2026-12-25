# Bakes the fine shape of a dense sculpture into the normal map of its light copy, which shares its texture layout.
# tools/creature-bake.mjs makes the light copy, runs this and packs the result.   python -I bake-creature.py -- <dense.glb> <light.glb> <normal.png> <size>
import bpy, sys
dense, light, out, size = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(f):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in bpy.data.objects if o not in old]; mesh = [o for o in new if o.type == 'MESH' and not o.name.startswith('Icosphere')]
    for o in mesh: o.data.transform(o.matrix_world); o.parent = None; o.matrix_world.identity()
    assert len(mesh) == 1, [o.name for o in mesh]; return mesh[0]
hi, lo = load(dense), load(light)
span = max(hi.dimensions)
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 4; s.cycles.use_denoising = False
mat = bpy.data.materials.new('bake'); mat.use_nodes = True; im = bpy.data.images.new('n', int(size), int(size), alpha=False, is_data=True)
im.generated_color = (.5, .5, 1, 1); node = mat.node_tree.nodes.new('ShaderNodeTexImage'); node.image = im; mat.node_tree.nodes.active = node
lo.data.materials.clear(); lo.data.materials.append(mat)
for o in bpy.context.scene.objects: o.select_set(o in (hi, lo))
bpy.context.view_layer.objects.active = lo
bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=span * .006, max_ray_distance=span * .014, margin=6, normal_space='TANGENT')
im.filepath_raw = out; im.file_format = 'PNG'; im.save(); print('BAKED', out)
