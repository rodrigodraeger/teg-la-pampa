"""Quienes juegan en la mesa del TEG La Pampa, modelados en Blender.
Exporta personas.js (geometría indexada por persona, por parte y por material) y renderiza una vista de las cuatro.
Se modela directo en las coordenadas del juego (y arriba, la cara mira a +z), con las medidas de crearPersona en mesa.js:
cuerpo con origen en la cadera, cabeza con origen arriba del cuello (cadera y 86). Ojos, cejas, boca, aros, anteojos,
escudo y utilería siguen en three.js porque se mueven o cambian; acá va lo que da la forma.
Uso: blender -b -P personas_blender.py -- <carpeta de salida>"""
import bpy, bmesh, math, json, sys
from mathutils import Vector, noise

OUT = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)

MATERIALES = ['ropa', 'piel', 'pelo', 'tinta', 'banda', 'poncho', 'guarda', 'panuelo']

def lisa(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def campana(p, c, r):
    return math.exp(-sum(((p[i] - c[i]) / r[i]) ** 2 for i in range(3)))

def malla(nombre, bm, material):
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(ob)
    ob['material'] = material
    for p in me.polygons: p.use_smooth = True
    return ob

def esfera(nombre, c, r, material, sub=4):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts: v.co = Vector((c[0] + v.co.x * r[0], c[1] + v.co.y * r[1], c[2] + v.co.z * r[2]))
    return malla(nombre, bm, material)

def torno(nombre, filas, material, seg=48, tapa_abajo=True, tapa_arriba=True):
    """filas: (y, radio x, radio z) de abajo hacia arriba; radio 0 cierra en punta."""
    bm = bmesh.new(); anillos = []
    for y, rx, rz in filas:
        if rx < 1e-4: anillos.append([bm.verts.new((0, y, 0))])
        else: anillos.append([bm.verts.new((rx * math.sin(2 * math.pi * i / seg), y, rz * math.cos(2 * math.pi * i / seg))) for i in range(seg)])
    for a, b in zip(anillos, anillos[1:]):
        if len(a) == 1:
            for i in range(seg): bm.faces.new((a[0], b[(i + 1) % seg], b[i]))
        elif len(b) == 1:
            for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[0]))
        else:
            for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if tapa_arriba and len(anillos[-1]) > 1: bm.faces.new(anillos[-1])
    if tapa_abajo and len(anillos[0]) > 1: bm.faces.new(list(reversed(anillos[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return malla(nombre, bm, material)

def tubo(nombre, puntos, radios, material, seg=12):
    bm = bmesh.new(); anillos = []
    pts = [Vector(p) for p in puntos]
    for k, p in enumerate(pts):
        d = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        a = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized(); b = d.cross(a)
        r = radios[k] if isinstance(radios, (list, tuple)) else radios
        anillos.append([bm.verts.new(p + (a * math.cos(2 * math.pi * i / seg) + b * math.sin(2 * math.pi * i / seg)) * r) for i in range(seg)])
    for a, b in zip(anillos, anillos[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(anillos[0]))); bm.faces.new(anillos[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return malla(nombre, bm, material)

def mover(ob, f):
    for v in ob.data.vertices: v.co = f(v.co.copy())
    ob.data.update()

def ruido(ob, fuerza, escala, semilla=0.0):
    mover(ob, lambda p: p + noise.noise_vector(p * escala + Vector((semilla, semilla * 1.7, 0))) * fuerza)

def espesor(ob, grosor):
    m = ob.modifiers.new('espesor', 'SOLIDIFY'); m.thickness = grosor; m.offset = 1; m.use_even_offset = True

def inflar(ob, cuanto):
    """corre cada vértice por su normal lo que diga cuanto(p)"""
    ob.data.update()
    nuevos = [v.co + v.normal * cuanto(v.co) for v in ob.data.vertices]
    for v, p in zip(ob.data.vertices, nuevos): v.co = p
    ob.data.update()

def copiar(ob, nombre, material):
    me = ob.data.copy(); c = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(c); c['material'] = material
    return c

# ---------- la cabeza: una esfera que se esculpe con campanas suaves, a la medida de los ojos y la boca de mesa.js ----------
def craneo(mujer):
    h = esfera('craneo', (0, 14, 0), (15, 18, 16), 'piel', 5)
    angosta = 0.34 if mujer else 0.24
    def forma(p):
        x, y, z = p
        t = lisa(10, -4, y)
        x *= 1 - angosta * t
        if z > 0: z += 1.4 * t * (z / 16)
        if z < 0 and y > 10: z *= 1.06
        q = Vector((x, y, z))
        d = 0.0
        for s in (-1, 1):
            d += 1.3 * campana(q, (s * 6, 20.6, 14), (5.2, 1.8, 4))
            d -= 1.1 * campana(q, (s * 5.5, 16.8, 15), (3.2, 2.6, 3))
            d += 0.9 * campana(q, (s * 9, 12.5, 12), (4, 3, 5))
            x += s * 0.6 * campana(q, (s * 9, 12.5, 12), (4, 3, 5))
        nariz = 4.2 * campana(q, (0, 12.8, 15), (1.9 if mujer else 2.3, 4.6, 4)) + 1.6 * campana(q, (0, 10.6, 16), (2.6, 1.8, 3))
        d += nariz + 0.9 * campana(q, (0, 7, 14), (6, 3.5, 4)) - 0.5 * campana(q, (0, 4.6, 14.5), (3.5, 0.9, 3)) + 1.3 * campana(q, (0, 1.2, 12), (4, 2.6, 4))
        if z > 4: z += d
        return Vector((x, y, z))
    mover(h, forma)
    orejas = []
    for s in (-1, 1):
        o = esfera('oreja', (s * 14.6, 13.5, -1.5), (1.7, 5.2, 3.4), 'piel', 3)
        mover(o, lambda p, s=s: p - Vector((s * 0.9, 0, 0)) * campana(p, (s * 15.6, 13.5, -1.2), (1, 3.2, 2)))
        orejas.append(o)
    return h, orejas

# el pelo es una cáscara apenas más grande que el cráneo, recortada en la línea del pelo, con mechones que bajan de la coronilla
def pelo(peinado, entradas=False):
    p = esfera('pelo', (0, 15, -1), (15.9, 18.8, 17.1), 'pelo', 4)
    frente = 25.5 if entradas else 23.2
    largo = peinado == 'melena'
    def linea(q):
        a = abs(math.atan2(q.x, q.z))
        y = frente + (12.5 - frente) * lisa(0.35, 1.45, a) + ((-2 if largo else 3.5) - 12.5) * lisa(1.45, 2.7, a)
        if entradas: y += 2.6 * campana(Vector((a, 0, 0)), (0.75, 0, 0), (0.25, 1, 1))
        return y
    # fuera de la línea del pelo la cáscara se hunde debajo de la piel: el borde queda parejo y no dentado
    tiene = {i: lisa(-1.4, 1.4, v.co.y - linea(v.co)) for i, v in enumerate(p.data.vertices)}
    if largo:
        mover(p, lambda q: Vector((q.x * (1 + 0.05 * lisa(10, -2, q.y)), 10 + (q.y - 10) * 1.9, q.z)) if q.y < 10 and q.z < 6 else q)
    def mechones(q):
        a = math.atan2(q.x, q.z)
        return 0.9 + 0.45 * math.sin(a * 26 + q.y * 0.12) + 0.6 * noise.noise(q * 0.22)
    p.data.update()
    nuevos = [v.co + v.normal * (tiene[i] * mechones(v.co) - (1 - tiene[i]) * 3.6) for i, v in enumerate(p.data.vertices)]
    for v, q in zip(p.data.vertices, nuevos): v.co = q
    espesor(p, 1.1)
    return p

def trenza():
    partes = []
    for k in range(8):
        y = 5 - k * 4.6; z = -15.5 - k * 0.9; s = 1 if k % 2 else -1
        e = esfera('trenza%d' % k, (s * 0.9, y, z), (4.3 - k * 0.22, 3.4, 3.7 - k * 0.12), 'pelo', 3)
        mover(e, lambda q, s=s: q + Vector((0, s * 0.25 * (q.x - s * 0.9), 0)))
        ruido(e, 0.25, 0.6, k)
        partes.append(e)
    partes.append(esfera('atadura', (0, -29.6, -22.4), (2.3, 1.3, 2.3), 'banda', 3))
    return partes

def barba():
    b, orejas = craneo(False)
    for o in orejas: bpy.data.objects.remove(o)
    b.name = 'barba'; b['material'] = 'pelo'
    def cuanto(q):
        boca = campana(q, (0, 6.6, 15), (5.2, 2.2, 4))
        m = lisa(-1.4, 1.4, 8.2 + 3.5 * lisa(5, 13, abs(q.x)) - q.y) * lisa(-8, -4, q.z)
        return m * ((1.2 + 1.6 * lisa(9, 1, q.y)) * (1 - 0.85 * boca) + 0.4 * noise.noise(q * 0.5)) - (1 - m) * 3.2
    inflar(b, cuanto)
    return b

def bigote(canoso):
    pts = [(-6.4, 7.6, 15.2), (-3.4, 8.8, 17.4), (0, 9.2, 18.2), (3.4, 8.8, 17.4), (6.4, 7.6, 15.2)]
    b = tubo('bigote', pts, [0.7, 1.35, 1.2, 1.35, 0.7], 'pelo', 12)
    ruido(b, 0.18, 0.9, 3)
    return b

# ---------- lo que lleva en la cabeza ----------
def gorra():
    copa = torno('gorra', [(19.5, 16.4, 16.4), (24, 16.6, 16.6), (28, 15.4, 15.4), (31.5, 12.6, 12.6), (34, 8, 8), (35.4, 0, 0)], 'tinta', 48, tapa_abajo=False)
    mover(copa, lambda q: q - Vector((q.x, 0, q.z)).normalized() * 0.32 * max(0, math.cos(6 * math.atan2(q.x, q.z))) ** 12 if q.y > 21 else q)
    espesor(copa, 0.8)
    bm = bmesh.new(); filas = []
    for j in range(9):
        t = j / 8; z = 13.5 + 13.5 * t; ancho = 14.2 * math.sqrt(max(0.0, 1 - (t * 0.92) ** 2)) + 1
        filas.append([bm.verts.new((ancho * (i / 10 - 1), 22.8 - 3.2 * t - 0.9 * (i / 10 - 1) ** 2 * (1 - t), z)) for i in range(21)])
    for a, b in zip(filas, filas[1:]):
        for i in range(20): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    visera = malla('visera', bm, 'tinta'); espesor(visera, 1.4)
    boton = esfera('boton', (0, 35.4, 0), (2.4, 1.4, 2.4), 'banda', 3)
    return [copa, visera, boton]

def boina():
    b = torno('boina', [(21.2, 15.8, 15.8), (22.4, 16.6, 16.6), (24.5, 20.8, 20.8), (27.4, 21.6, 21.6), (29.6, 17, 17), (30.8, 9, 9), (31.3, 0, 0)], 'tinta', 56, tapa_abajo=False)
    mover(b, lambda q: q + Vector((0, 0.5 * noise.noise(q * 0.12), 0)))
    espesor(b, 0.9)
    pito = tubo('pito', [(0, 30.8, 0), (0.4, 33, 0.2)], [0.9, 0.6], 'tinta', 8)
    for o in (b, pito):
        mover(o, lambda q: Vector((q.x * math.cos(-0.2) - (q.y - 22) * math.sin(-0.2) + 2.4, q.x * math.sin(-0.2) + (q.y - 22) * math.cos(-0.2) + 22, q.z)))
    return [b, pito]

def sombrero():
    ala = torno('ala', [(23.2, 15.6, 15.6), (23.6, 33, 33)], 'tinta', 64, tapa_abajo=False, tapa_arriba=False)
    mover(ala, lambda q: q + Vector((0, 0.012 * max(0, math.hypot(q.x, q.z) - 24) ** 2 * (0.55 + 0.45 * abs(q.x) / max(1, math.hypot(q.x, q.z))), 0)))
    espesor(ala, 1.4)
    copa = torno('copa', [(23.4, 15.8, 15.8), (30, 15.4, 15.4), (37, 14.6, 14.6), (40.4, 13.4, 13.4), (41, 0, 0)], 'tinta', 56, tapa_abajo=False)
    mover(copa, lambda q: q - Vector((0, 3.2 * campana(q, (0, 41, 0), (6.5, 9, 9)) + 1.6 * campana(q, (0, 39, 13), (4, 5, 3)), 0)))
    cinta = torno('cinta', [(24.2, 15.95, 15.95), (28.2, 15.6, 15.6)], 'banda', 56, tapa_abajo=False, tapa_arriba=False)
    espesor(cinta, 0.4)
    return [ala, copa, cinta]

def gorro():
    g = torno('gorro', [(23.6, 17, 17), (28, 17.2, 17.2), (34, 15.6, 15.6), (38.5, 11.4, 11.4), (40.6, 5, 5), (41.2, 0, 0)], 'tinta', 72, tapa_abajo=False)
    mover(g, lambda q: q + Vector((q.x, 0, q.z)).normalized() * 0.28 * math.cos(36 * math.atan2(q.x, q.z)) * lisa(41, 30, q.y))
    puno = torno('puno', [(19.8, 17.4, 17.4), (20.6, 18, 18), (25.6, 17.9, 17.9), (26.4, 17.2, 17.2)], 'banda', 72, tapa_abajo=False, tapa_arriba=False)
    mover(puno, lambda q: q + Vector((q.x, 0, q.z)).normalized() * 0.4 * math.cos(44 * math.atan2(q.x, q.z)))
    espesor(puno, 0.8)
    pompon = esfera('pompon', (0, 43.5, 0), (5.2, 4.8, 5.2), 'banda', 4)
    ruido(pompon, 0.9, 0.9, 7)
    return [g, puno, pompon]

# ---------- el cuerpo, de la cadera al cuello ----------
# el torso es una grilla: abajo, cortes que pasan de la cintura al pecho; arriba, cada punto sube por su propia curva
# (el costado redondea el hombro y baja al cuello, el frente sube a la clavícula). sobra es lo que se suma afuera (el poncho)
# cortes del torso: y, ancho, frente, espalda. La cintura mide dos tercios de los hombros y el pecho la mitad de hondo que de ancho
REDONDO = 0.9
FRENTE = [(1, 62), (0.97, 64.5), (0.9, 67.5), (0.78, 70.5), (0.62, 74), (0.44, 77.5)]
def cortes_de(mujer):
    k = 0.88 if mujer else 1.0
    return [(0, 21 * k, 12.5, 11.5), (12, 21.5 * k, 12.5, 11.5), (24, 22.5 * k, 13, 12), (34, 25 * k, 14, 12.6), (44, 28.5 * k, 15.3, 13.2),
            (52, 31 * k, 16, 13.8), (58, 32.5 * k, 15.5, 13.6), (62, 33 * k, 15, 13.2)]

def frente_en(y, x, mujer):
    """z de la camisa en (x, y): los detalles se apoyan en la tela sin repetir sus medidas"""
    c = cortes_de(mujer)
    if y <= 62:
        j = max(k for k in range(len(c) - 1) if c[k][0] <= y)
        t = (y - c[j][0]) / (c[j + 1][0] - c[j][0])
        r, f = c[j][1] + (c[j + 1][1] - c[j][1]) * t, c[j][2] + (c[j + 1][2] - c[j][2]) * t
    else:
        j = max(k for k in range(len(FRENTE) - 1) if FRENTE[k][1] <= y)
        t = min(1, (y - FRENTE[j][1]) / (FRENTE[j + 1][1] - FRENTE[j][1]))
        fr = FRENTE[j][0] + (FRENTE[j + 1][0] - FRENTE[j][0]) * t
        r, f = c[-1][1] * fr, c[-1][2] * fr
    sa = min(1.0, abs(x) / r) ** (1 / REDONDO)
    return f * (1 - sa * sa) ** (REDONDO / 2)

def tronco(nombre, mujer, material, sobra=0.0, colgar=False, seg=72):
    k = 0.88 if mujer else 1.0
    cortes = cortes_de(mujer)
    if colgar:
        cortes = [(y, max(r, 30 * k) + 1.5 * lisa(60, 30, y), max(f, 15) + 1.5 * lisa(60, 30, y), max(t, 13) + 1.2 * lisa(60, 30, y)) for y, r, f, t in cortes if y >= 30]
    if colgar:
        costado = [(1, 62), (0.9, 65.5), (0.76, 68.8), (0.58, 72), (0.42, 75), (0.27, 78)]
        frente = [(1, 62), (0.95, 65), (0.85, 68.5), (0.7, 71.5), (0.55, 74.8), (0.44, 78)]
    else:
        costado = [(1, 62), (0.97, 64), (0.88, 66.4), (0.72, 69), (0.5, 72.6), (0.27, 77)]
        frente = FRENTE
    def borde(a, y, r, f, t):
        sa, ca = math.sin(a), math.cos(a)
        return r * math.copysign(abs(sa) ** REDONDO, sa), (f if ca > 0 else t) * math.copysign(abs(ca) ** REDONDO, ca)
    bm = bmesh.new(); filas = []
    for y, r, f, t in cortes:
        fila = []
        for i in range(seg):
            x, z = borde(2 * math.pi * i / seg, y, r, f, t)
            fila.append(bm.verts.new((x, y, z)))
        filas.append(fila)
    ultimo = cortes[-1]
    for j in range(1, len(costado)):
        fila = []
        for i in range(seg):
            a = 2 * math.pi * i / seg; w = abs(math.sin(a)) ** 1.5
            fr = costado[j][0] * w + frente[j][0] * (1 - w); y = costado[j][1] * w + frente[j][1] * (1 - w)
            x, z = borde(a, *ultimo)
            fila.append(bm.verts.new((x * fr, y, z * fr)))
        filas.append(fila)
    for p, q in zip(filas, filas[1:]):
        for i in range(seg): bm.faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = malla(nombre, bm, material)
    def forma(q):
        x, y, z = q
        if not colgar:
            if z > 0 and mujer: z += 2.2 * (campana(q, (8, 50, 15), (6, 5, 6)) + campana(q, (-8, 50, 15), (6, 5, 6)))
            if z > 0 and not mujer: z += 0.9 * (campana(q, (9, 54, 15), (8, 4, 6)) + campana(q, (-9, 54, 15), (8, 4, 6)))
            if z < 0: z -= 1.0 * (campana(q, (11, 56, -13), (7, 7, 6)) + campana(q, (-11, 56, -13), (7, 7, 6)))
        if colgar: y -= 6 * (z / max(1e-3, math.hypot(x, z))) ** 2 * lisa(48, 30, y)
        d = Vector((x, 0, z)); d = d.normalized() if d.length > 1e-3 else d
        return Vector((x, y, z)) + d * sobra
    mover(ob, forma)
    m = ob.modifiers.new('suave', 'SUBSURF'); m.levels = 1
    return ob

def cuerpo(e):
    mujer = e['mujer']
    torso = tronco('torso', mujer, 'ropa')
    # la camisa: arrugas que bajan de las axilas y se juntan en la cintura
    def arrugas(q):
        a = math.atan2(q.x, q.z)
        tira = 0.45 * math.sin(a * 7 + q.y * 0.08) * lisa(48, 26, q.y) + 0.3 * math.sin(q.y * 0.7 + a * 3) * campana(q, (0, 30, 0), (40, 8, 40))
        return q + Vector((q.x, 0, q.z)).normalized() * tira
    mover(torso, arrugas)
    cuello = torno('cuello', [(68, 7.2 if mujer else 7.8, 7.2 if mujer else 7.8), (82, 6.6 if mujer else 7.4, 6.6 if mujer else 7.4), (92, 6.8, 6.8)], 'piel', 32)
    partes = [torso, cuello]
    if e['cuello'] == 'poncho':
        manta = tronco('poncho', mujer, 'poncho', sobra=2.2, colgar=True, seg=96)
        mover(manta, lambda q: q + Vector((q.x, 0, q.z)).normalized() * 1.2 * math.sin(7 * math.atan2(q.x, q.z) + 0.5) * lisa(60, 34, q.y))
        espesor(manta, 0.9)
        # la guarda va un poco arriba del ruedo y los flecos cuelgan del borde
        aplicar(manta)
        bpy.context.view_layer.update()
        # la altura del ruedo sale de la misma cuenta que lo deformó; el rayo solo dice a qué distancia está la tela
        ruedo = []
        for i in range(96):
            a = 2 * math.pi * i / 96; alto = 34.6 - 5.2 * math.cos(a) ** 2
            for paso in range(12):
                ok, p, n, _ = manta.ray_cast(Vector((80 * math.sin(a), alto + 2.5 + paso * 0.5, 80 * math.cos(a))), Vector((-math.sin(a), 0, -math.cos(a))))
                if ok: break
            assert ok, 'el rayo no encontró la tela del poncho'
            ruedo.append(Vector((p.x, alto, p.z)))
        bm = bmesh.new(); arriba, abajo = [], []
        for p in ruedo:
            d = Vector((p.x, 0, p.z)).normalized()
            abajo.append(bm.verts.new(p + d * 0.3 + Vector((0, 1.2, 0)))); arriba.append(bm.verts.new(p + d * 0.3 + Vector((0, 7.2, 0))))
        for i in range(96): bm.faces.new((abajo[i], abajo[(i + 1) % 96], arriba[(i + 1) % 96], arriba[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        franja = malla('guarda', bm, 'guarda')
        flecos = [tubo('fleco', [p + Vector((0, 0.4, 0)), p + Vector((0, -3.8, 0)) + Vector((p.x, 0, p.z)).normalized() * 0.4], [0.45, 0.28], 'poncho', 5) for p in ruedo[::2]]
        partes += [manta, franja] + flecos
    else:
        # cuello de camisa, tapa con botones y un bolsillo del lado contrario al escudo
        fz = lambda y, x=0: frente_en(y, x, mujer)
        solapas = [tubo('solapa', [(s * 3, 75.5, 9.2), (s * 6.5, 71, fz(71, 6.5) + 1.0), (s * 8, 68.5, fz(68.5, 8) + 0.8)], [2.2, 2.6, 0.6], 'ropa', 8) for s in (-1, 1)]
        tapa = tubo('tapa', [(0, y, fz(y) - 0.5) for y in (26, 40, 52, 64, 69)], 1.6, 'ropa', 8)
        mover(tapa, lambda q: Vector((q.x * 1.5, q.y, q.z)))
        botones = [esfera('boton', (0, y, fz(y) + 1.0), (0.9, 0.9, 0.45), 'tinta', 2) for y in (32, 42, 52, 61)]
        bolsillo = esfera('bolsillo', (-10.5, 53, fz(53, 10.5) - 0.3), (4.6, 4.6, 1.2), 'ropa', 3)
        partes += solapas + [tapa, bolsillo] + botones
        rollo = torno('rollo', [(75.5, 9.8, 9.2), (77.2, 11.8, 11), (79.6, 11.8, 11), (81.4, 9.2, 8.6)], 'panuelo', 40, tapa_abajo=False, tapa_arriba=False)
        ruido(rollo, 0.5, 0.35, 5)
        espesor(rollo, 0.8)
        nudo = esfera('nudo', (0, 77.2, 12.2), (3, 2.6, 2.4), 'panuelo', 3)
        puntas = [tubo('punta', [(s * 1.2, 76.2, 12.6), (s * 3.2, 70.5, fz(70.5, 3.2) + 1.6), (s * 4.6, 65.5, fz(65.5, 4.6) + 1.0)], [2.4, 1.9, 0.5], 'panuelo', 8) for s in (-1, 1)]
        partes += [rollo, nudo] + puntas
    return partes

ELENCO = {
    'celeste': {'mujer': True, 'peinado': 'melena', 'cuello': 'panuelo', 'sombrero': gorra, 'cara': None},
    'ramon': {'mujer': False, 'peinado': 'corto', 'cuello': 'panuelo', 'sombrero': boina, 'cara': 'bigote'},
    'hugo': {'mujer': False, 'peinado': 'corto', 'cuello': 'poncho', 'sombrero': sombrero, 'cara': 'barba', 'entradas': True},
    'nelida': {'mujer': True, 'peinado': 'trenza', 'cuello': 'poncho', 'sombrero': gorro, 'cara': None},
}

def aplicar(ob):
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    ob.select_set(False)

def exportar(obs):
    """por material: vértices únicos con su normal de esquina, índices de triángulos"""
    datos = {}
    for ob in obs:
        aplicar(ob)
        me = ob.data; me.calc_loop_triangles(); cn = me.corner_normals
        d = datos.setdefault(ob['material'], {'p': [], 'n': [], 'i': [], '_': {}})
        for tri in me.loop_triangles:
            for li in tri.loops:
                v = me.vertices[me.loops[li].vertex_index].co; n = cn[li].vector
                clave = (round(v.x, 2), round(v.y, 2), round(v.z, 2), round(n.x, 2), round(n.y, 2), round(n.z, 2))
                if clave not in d['_']:
                    d['_'][clave] = len(d['p']) // 3; d['p'] += clave[:3]; d['n'] += clave[3:]
                d['i'].append(d['_'][clave])
    for d in datos.values(): del d['_']
    return datos

def superficie(obs, desde, hacia):
    """dónde pega un rayo contra el cuerpo: así el escudo se apoya justo sobre la tela"""
    mejor = None
    for ob in obs:
        ok, p, n, _ = ob.ray_cast(Vector(desde), (Vector(hacia) - Vector(desde)).normalized())
        if ok and (mejor is None or (p - Vector(desde)).length < (mejor[0] - Vector(desde)).length): mejor = (p, n)
    return [round(c, 2) for c in mejor[0]] + [round(c, 3) for c in mejor[1]]

# ---------- el brazo: tramos rígidos que mesa.js pone con dos huesos (hombro-codo, codo-muñeca) y la mano con sus falanges ----------
# cada tramo se modela en su propio marco: z a lo largo del hueso. Arriba x apunta hacia donde sale el codo;
# en el antebrazo y la mano, y es el dorso y x el lado del pulgar (mano derecha). Los extremos son casquetes
# centrados en la articulación, así el codo y la muñeca se doblan sin abrir costura.
A_SUP, B_INF = 46, 40
# se modela con esos largos y al final se lleva a la proporción del torso (hombro a cadera 64): brazo 37, antebrazo 32
A_FIN, B_FIN = 37, 32

def ajustar(obs, largo, nuevo, g):
    """acorta el tramo entre sus dos articulaciones y lo afina; los casquetes siguen redondos"""
    for ob in obs:
        mover(ob, lambda p: Vector((p.x * g, p.y * g, p.z * g if p.z < 0 else (p.z * nuevo / largo if p.z < largo else nuevo + (p.z - largo) * g))))

def loft(nombre, secciones, material, seg=32, expo=2.0, tapa0=True, tapa1=True):
    """secciones: (z, rx, ry, cx, cy); cada anillo es una superelipse"""
    bm = bmesh.new(); anillos = []
    for z, rx, ry, cx, cy in secciones:
        if rx < 1e-3: anillos.append([bm.verts.new((cx, cy, z))]); continue
        fila = []
        for i in range(seg):
            a = 2 * math.pi * i / seg; c, s = math.cos(a), math.sin(a)
            fila.append(bm.verts.new((cx + rx * math.copysign(abs(c) ** (2 / expo), c), cy + ry * math.copysign(abs(s) ** (2 / expo), s), z)))
        anillos.append(fila)
    for a, b in zip(anillos, anillos[1:]):
        if len(a) == 1:
            for i in range(seg): bm.faces.new((a[0], b[i], b[(i + 1) % seg]))
        elif len(b) == 1:
            for i in range(seg): bm.faces.new((a[(i + 1) % seg], a[i], b[0]))
        else:
            for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if tapa0 and len(anillos[0]) > 1: bm.faces.new(list(reversed(anillos[0])))
    if tapa1 and len(anillos[-1]) > 1: bm.faces.new(anillos[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return malla(nombre, bm, material)

def casquete(z, rx, ry, cx, cy, hacia):
    """anillos que cierran en media esfera desde z hacia +1 o -1"""
    r = (rx + ry) / 2
    return [(z + hacia * r * math.sin(t), rx * math.cos(t), ry * math.cos(t), cx, cy) for t in (0.45, 0.85, 1.2, 1.45)] + [(z + hacia * r, 0, 0, cx, cy)]

def suave(ob, nivel=1):
    m = ob.modifiers.new('suave', 'SUBSURF'); m.levels = m.render_levels = nivel

def manga_sup():
    filas = [(0, 8.3, 8.1, 0, 0), (7, 8.6, 8.3, 0.3, 0), (18, 7.9, 7.6, 0.2, 0), (30, 7.4, 7.2, 0, 0), (40, 7.1, 7.0, 0, 0), (A_SUP, 6.9, 6.9, 0, 0)]
    secs = list(reversed(casquete(0, 8.3, 8.1, 0, 0, -1))) + filas + casquete(A_SUP, 6.9, 6.9, 0, 0, 1)
    ob = loft('manga_sup', secs, 'manga', 24)
    # la tela se junta en pliegues del lado de adentro del codo y cae floja abajo del hombro
    def tela(p):
        a = math.atan2(p.y, p.x); adentro = max(0.0, -math.cos(a))
        r = 0.45 * math.sin(p.z * 1.05 + 0.6 * math.sin(a * 2)) * adentro * lisa(28, 42, p.z) * lisa(A_SUP + 6, A_SUP - 2, p.z)
        r += 0.25 * math.sin(p.z * 0.55 + a * 3) * lisa(10, 20, p.z) * lisa(36, 26, p.z)
        d = Vector((p.x, p.y, 0))
        return p if d.length < 1e-4 else p + d.normalized() * r
    mover(ob, tela)
    ruido(ob, 0.12, 0.25, 3)
    suave(ob)
    return [ob]

def antebrazo_piel():
    secs = list(reversed(casquete(0, 5.6, 5.0, 0, 0, -1))) + [(0, 5.6, 5.0, 0, 0), (6, 6.4, 5.4, 0.4, 0.3), (14, 6.0, 4.9, 0.3, 0.2), (24, 5.2, 4.1, 0.1, 0.1), (32, 4.7, 3.4, 0, 0), (B_INF, 4.5, 3.0, 0, 0)] + casquete(B_INF, 4.5, 3.0, 0, 0, 1)
    ob = loft('antebrazo', secs, 'piel', 24, 2.3)
    # cabeza del cúbito del lado del meñique y el tendón que baja al pulgar
    inflar(ob, lambda p: 0.8 * campana(p, (-4.0, 1.8, 36.5), (1.4, 1.3, 1.8)) + 0.35 * campana(p, (3.6, 1.2, 30), (1.2, 1.0, 7)))
    suave(ob)
    return [ob]

def antebrazo_manga():
    cuerpo = [(10, 7.3, 6.8, 0.2, 0.1), (22, 6.6, 6.0, 0.1, 0), (29.5, 6.0, 5.2, 0, 0), (30.5, 5.7, 4.9, 0, 0), (31.5, 6.0, 5.0, 0, 0), (37.4, 6.0, 5.0, 0, 0)]
    # el borde del puño entra hacia adentro, como una tela con espesor, y la muñeca sale de ahí
    borde = [(38.0, 5.6, 4.6, 0, 0), (37.6, 4.9, 3.9, 0, 0), (36.4, 0, 0, 0, 0)]
    secs = list(reversed(casquete(0, 7.2, 7.0, 0, 0, -1))) + [(0, 7.2, 7.0, 0, 0), (3, 7.3, 7.0, 0.1, 0)] + cuerpo + borde
    ob = loft('manga_inf', secs, 'manga', 24)
    def tela(p):
        a = math.atan2(p.y, p.x)
        r = 0.3 * math.sin(p.z * 0.9 + a * 2) * lisa(4, 10, p.z) * lisa(28, 20, p.z)
        d = Vector((p.x, p.y, 0))
        return p if d.length < 1e-4 else p + d.normalized() * r
    mover(ob, tela)
    ruido(ob, 0.1, 0.3, 7)
    suave(ob)
    return [ob]

def guarda_puno():
    return [loft('banda', [(32.4, 6.25, 5.25, 0, 0), (37.0, 6.25, 5.25, 0, 0)], 'banda', 36, tapa0=False, tapa1=False)]

def arremangada():
    rollo = loft('rollo', [(2.0, 6.0, 5.2, 0.4, 0.3), (2.8, 7.4, 6.6, 0.4, 0.3), (4.6, 7.9, 7.0, 0.4, 0.3), (6.6, 7.5, 6.5, 0.4, 0.3), (7.6, 6.2, 5.3, 0.4, 0.3)], 'manga', 24, tapa0=False, tapa1=False)
    ruido(rollo, 0.3, 0.45, 11)
    suave(rollo)
    return [rollo]

# la mano: palma con la eminencia del pulgar, nudillos, y cada dedo en falanges que mesa.js dobla
DEDOS_MANO = [
    # base (x, y, z), abre, radios (ancho, alto), largos, reposo, cierre
    ((4.6, 0.3, 15.0), 0.07, (1.6, 1.35), (6.0, 3.9, 3.1), (0.18, 0.25, 0.15), (1.25, 1.45, 0.9)),
    ((1.55, 0.4, 15.6), 0.0, (1.65, 1.4), (6.6, 4.3, 3.3), (0.26, 0.33, 0.18), (1.25, 1.45, 0.9)),
    ((-1.55, 0.35, 15.0), -0.06, (1.52, 1.3), (6.2, 4.1, 3.2), (0.34, 0.42, 0.22), (1.25, 1.45, 0.9)),
    ((-4.5, 0.15, 13.9), -0.14, (1.32, 1.15), (4.8, 3.0, 2.7), (0.42, 0.5, 0.25), (1.25, 1.45, 0.9)),
]
# el pulgar arranca en la muñeca: su primer tramo es el hueso que arma la eminencia de la palma
PULGAR = ((3.3, -1.4, 3.0), (0.45, 0.45, -1.0), (2.2, 1.9), (6.2, 4.4, 3.6), (0.05, 0.12, 0.2), (0.45, 0.6, 0.7))

def palma():
    secs = list(reversed(casquete(-1, 4.1, 2.6, 0, 0.2, -1))) + [(-1, 4.1, 2.6, 0, 0.2), (2, 5.4, 2.6, 0.1, 0.3), (5, 6.4, 2.4, 0.2, 0.3), (9, 7.1, 2.3, 0.1, 0.4), (12.5, 7.3, 2.1, 0, 0.4), (14.8, 7.1, 1.8, 0, 0.45), (16.0, 6.8, 1.5, 0, 0.45), (16.8, 6.1, 1.0, 0, 0.45), (17.2, 4.4, 0.5, 0, 0.45), (17.3, 0, 0, 0, 0.45)]
    ob = loft('palma', secs, 'piel', 28, 2.5)
    def forma(p):
        f = 1.8 * campana(p, (4.4, -1.6, 5.5), (2.8, 2.0, 4.2))
        f += 0.9 * campana(p, (-5.6, -1.6, 8.5), (2.0, 1.6, 5.0))
        f -= 0.8 * campana(p, (0.4, -2.6, 9.5), (3.6, 1.2, 4.0))
        for (x, y, z), *_ in DEDOS_MANO:
            f += 0.8 * campana(p, (x, 2.2, z - 0.6), (1.3, 1.0, 1.4))
            f += 0.22 * campana(p, (x * 0.8, 2.6, 9), (0.6, 1.0, 5))
        return f
    inflar(ob, forma)
    # el dorso arquea y la palma se ahueca un poco
    mover(ob, lambda p: Vector((p.x, p.y + 0.5 * math.cos(min(1.0, abs(p.x) / 7.5) * math.pi / 2) * (1 if p.y > 0 else 0.3) - 0.04 * p.x * p.x * (1 if p.y < 0 else 0), p.z)))
    suave(ob)
    return ob

def falange(nombre, w, t, l, punta):
    e = 2.6
    if punta:
        secs = list(reversed(casquete(0, w, t, 0, 0, -1))) + [(0, w, t, 0, 0), (l * 0.45, w * 0.96, t * 0.95, 0, -0.05), (l * 0.75, w * 0.98, t * 0.9, 0, -0.12), (l * 0.92, w * 0.85, t * 0.75, 0, -0.1), (l * 1.0, w * 0.6, t * 0.55, 0, -0.05), (l * 1.06, w * 0.3, t * 0.3, 0, 0), (l * 1.08, 0, 0, 0, 0)]
    else:
        secs = list(reversed(casquete(0, w, t, 0, 0, -1))) + [(0, w, t, 0, 0), (l * 0.5, w * 0.92, t * 0.9, 0, -0.04), (l, w * 0.95, t * 0.95, 0, 0)] + casquete(l, w * 0.95, t * 0.95, 0, 0, 1)
    ob = loft(nombre, secs, 'piel', 12, e)
    # yema del lado de la palma
    inflar(ob, lambda p: 0.18 * campana(p, (0, -t, l * 0.55), (w, 0.6, l * 0.35)))
    suave(ob)
    partes = [ob]
    if punta:
        bm = bmesh.new(); filas = []
        for j in range(7):
            v = j / 6; z = l * (0.4 + 0.5 * v); fila = []
            ancho = 0.66 * w * (0.82 + 0.18 * math.sin(min(1.0, v * 3) * math.pi / 2)) * (1 - 0.35 * max(0.0, v - 0.7) / 0.3)
            for i in range(7):
                u = -1 + 2 * i / 6; x = ancho * u
                f = z / l; alto = t * (0.95 - 0.05 * lisa(0.45, 0.75, f) - 0.17 * lisa(0.75, 0.92, f)) - 0.05 - 0.07 * lisa(0.45, 0.75, f)
                y = alto * (1 - abs(x / w) ** e) ** (1 / e) + 0.06
                fila.append(bm.verts.new((x, y, z)))
            filas.append(fila)
        for a, b in zip(filas, filas[1:]):
            for i in range(6): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
        una = malla(nombre + '_una', bm, 'una')
        espesor(una, 0.08)
        partes.append(una)
    return partes

def cuaternion_three(rx, ry, rz):
    """el orden XYZ de three.js: R = Rx·Ry·Rz"""
    from mathutils import Matrix
    m = Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rz, 3, 'Z')
    q = m.to_quaternion()
    return [round(q.x, 5), round(q.y, 5), round(q.z, 5), round(q.w, 5)]

def brazo():
    """las piezas sueltas para la vista y el diccionario para mesa.js"""
    piezas = {'sup': manga_sup(), 'inf_piel': antebrazo_piel(), 'inf_liso': antebrazo_manga(), 'inf_guarda': guarda_puno(), 'rollo': arremangada(), 'palma': [palma()]}
    ajustar(piezas['sup'], A_SUP, A_FIN, 0.8)
    for c, g in (('inf_piel', 0.88), ('rollo', 0.88), ('inf_liso', 0.82), ('inf_guarda', 0.82)): ajustar(piezas[c], B_INF, B_FIN, g)
    dedos = []
    for k, ((x, y, z), abre, (w, t), largos, reposo, cierre) in enumerate(DEDOS_MANO):
        fal = [falange('dedo%d_%d' % (k, j), w * 0.92 ** j, t * 0.92 ** j, l, j == len(largos) - 1) for j, l in enumerate(largos)]
        dedos.append({'base': [x, y, z], 'q': cuaternion_three(0, abre, 0), 'largos': list(largos), 'reposo': list(reposo), 'cierre': list(cierre), 'obs': fal})
    (x, y, z), (rx, ry, rz), (w, t), largos, reposo, cierre = PULGAR
    fal = [falange('pulgar_%d' % j, w * 0.85 ** j, t * 0.85 ** j, l, j == len(largos) - 1) for j, l in enumerate(largos)]
    dedos.append({'base': [x, y, z], 'q': cuaternion_three(rx, ry, rz), 'largos': list(largos), 'reposo': list(reposo), 'cierre': list(cierre), 'obs': fal})
    return piezas, dedos

def exportar_brazo(piezas, dedos):
    datos = {'A': A_FIN, 'B': B_FIN}
    for clave, obs in piezas.items(): datos[clave] = exportar(obs)
    datos['dedos'] = [{**{k: v for k, v in d.items() if k != 'obs'}, 'falanges': [exportar(f) for f in d['obs']]} for d in dedos]
    return datos

personas, vistas = {}, {}
for nombre, e in ELENCO.items():
    cab, orejas = craneo(e['mujer'])
    cabeza = [cab] + orejas + [pelo(e['peinado'], e.get('entradas', False))] + e['sombrero']()
    if e['peinado'] == 'trenza': cabeza += trenza()
    if e['cara'] == 'barba': cabeza += [barba(), bigote(True)]
    if e['cara'] == 'bigote': cabeza.append(bigote(False))
    cuer = cuerpo(e)
    bpy.context.view_layer.update()
    for o in cuer: aplicar(o)
    bpy.context.view_layer.update()
    vestido = [o for o in cuer if o['material'] in ('ropa', 'poncho')]
    escudo = superficie(vestido, (11, 54 if e['cuello'] != 'poncho' else 51, 60), (11, 54 if e['cuello'] != 'poncho' else 51, 0))
    personas[nombre] = {'cuerpo': exportar(cuer), 'cabeza': exportar(cabeza), 'escudo': escudo}
    vistas[nombre] = (cuer, cabeza)
    tri = sum(len(m['i']) for parte in ('cuerpo', 'cabeza') for m in personas[nombre][parte].values()) // 3
    print(nombre, 'triángulos', tri, 'escudo', escudo)

# el brazo es uno solo para todas las personas: mesa.js lo escala con la altura de cada cual y lo espeja a la izquierda
piezas, dedos = brazo()
personas['brazo'] = exportar_brazo(piezas, dedos)
for o in [o for obs in piezas.values() for o in obs] + [o for d in dedos for f in d['obs'] for o in f]: bpy.data.objects.remove(o)

with open(OUT + '/personas.js', 'w', encoding='utf-8') as f:
    f.write('// Quienes juegan en la mesa, modelados en Blender (blender/personas_blender.py). Por persona, cuerpo y cabeza; brazo, los tramos y las falanges de un brazo derecho. Por material: p posiciones, n normales, i triángulos.\n')
    f.write('window.PERSONAS3D = ' + json.dumps(personas, separators=(',', ':')) + ';\n')

# ---------- vista: las cuatro en fila con los colores del juego ----------
def hex2(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
COLORES = {
    'celeste': {'ropa': '#ECE9E1', 'piel': '#5E3B26', 'pelo': '#1E1610', 'tinta': '#3B3026', 'banda': '#ECE9E1', 'panuelo': '#2F4A6B'},
    'ramon': {'ropa': '#5E8A2E', 'piel': '#9C6B48', 'pelo': '#1E1610', 'tinta': '#121C06', 'banda': '#5E8A2E', 'panuelo': '#7A1F1F'},
    'hugo': {'ropa': '#A4462F', 'piel': '#C99B76', 'pelo': '#BDB6AA', 'tinta': '#250C05', 'banda': '#B9A27A', 'poncho': '#6E2A2A', 'guarda': '#EDE6D6'},
    'nelida': {'ropa': '#3E5C7A', 'piel': '#E8C4A0', 'pelo': '#8A6A45', 'tinta': '#0C1622', 'banda': '#3E5C7A', 'poncho': '#4A3A2A', 'guarda': '#EDE6D6'},
}
raiz = bpy.data.objects.new('raiz', None); bpy.context.collection.objects.link(raiz); raiz.rotation_euler = (math.pi / 2, 0, 0)
for i, (nombre, (cuer, cabeza)) in enumerate(vistas.items()):
    ancla = bpy.data.objects.new('ancla', None); bpy.context.collection.objects.link(ancla)
    ancla.parent = raiz; ancla.location = ((i - 1.5) * 95, 0, 0)
    for o in cuer: o.parent = ancla
    for o in cabeza: o.parent = ancla; o.location = (0, 86, 0)
    for o in cuer + cabeza:
        m = bpy.data.materials.new(nombre + o['material']); m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*hex2(COLORES[nombre].get(o['material'], '#888888')), 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
        o.data.materials.clear(); o.data.materials.append(m)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam)
cam.location = (0, -640, 68); cam.rotation_euler = (math.radians(90), 0, 0); cam.data.lens = 50
bpy.context.scene.camera = cam
sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); bpy.context.collection.objects.link(sol)
sol.rotation_euler = (math.radians(50), math.radians(-25), math.radians(-30)); sol.data.energy = 3.2
mundo = bpy.data.worlds.new('mundo'); bpy.context.scene.world = mundo; mundo.use_nodes = True
mundo.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex2('#3E3226'), 1); mundo.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.4
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 24
s.render.resolution_x, s.render.resolution_y = 1600, 700
s.render.filepath = OUT + '/personas_vista.png'
bpy.ops.render.render(write_still=True)
# de cerca, las caras de tres cuartos
cam.location = (-60, -330, 110); cam.rotation_euler = (math.radians(88), 0, math.radians(-8)); cam.data.lens = 70
s.render.filepath = OUT + '/personas_caras.png'
bpy.ops.render.render(write_still=True)
