// Mesa con física: bandeja de dados, cartas de situación que caen, efectos de cada carta y brazos de quienes juegan.
window.crearMesa = function (THREE, CANNON, { escena, camara, controles, lienzo, borde, suelo }) {
  const Y = -4.05;
  const centroZ = (borde.z0 + borde.z1) / 2, ancho = borde.x1 - borde.x0, largo = borde.z1 - borde.z0;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const mundo = new CANNON.World({ gravity: new CANNON.Vec3(0, -700, 0) });
  mundo.allowSleep = true;
  const matMesa = new CANNON.Material(), matPieza = new CANNON.Material();
  mundo.addContactMaterial(new CANNON.ContactMaterial(matMesa, matPieza, { friction: 0.35, restitution: 0.3 }));
  mundo.addContactMaterial(new CANNON.ContactMaterial(matPieza, matPieza, { friction: 0.25, restitution: 0.25 }));
  const estatico = (forma, x, y, z) => { const b = new CANNON.Body({ mass: 0, material: matMesa, shape: forma }); b.position.set(x, y, z); mundo.addBody(b); return b; };
  const piso = estatico(new CANNON.Plane(), 0, Y, 0);
  piso.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  estatico(new CANNON.Box(new CANNON.Vec3(ancho / 2, 2.02, largo / 2)), 0, -2.02, centroZ);

  // ---------- bandeja ----------
  const BAN = { x: borde.x1 + 110, z: borde.z1 - 60, w: 150, l: 110 };
  const bandeja = new THREE.Group(); bandeja.position.set(BAN.x, Y, BAN.z); escena.add(bandeja);
  const pano = new THREE.Mesh(new THREE.BoxGeometry(BAN.w, 1, BAN.l), new THREE.MeshStandardMaterial({ color: '#33402C', roughness: 1 }));
  pano.position.y = 0.5; bandeja.add(pano);
  const maderaB = new THREE.MeshStandardMaterial({ color: '#6B5038', roughness: 0.8 });
  for (const [w, l, x, z] of [[BAN.w + 8, 4, 0, -BAN.l / 2 - 2], [BAN.w + 8, 4, 0, BAN.l / 2 + 2], [4, BAN.l, -BAN.w / 2 - 2, 0], [4, BAN.l, BAN.w / 2 + 2, 0]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, 9, l), maderaB); p.position.set(x, 4.5, z); bandeja.add(p);
    estatico(new CANNON.Box(new CANNON.Vec3(w / 2, 60, l / 2)), BAN.x + x, Y + 60, BAN.z + z);
  }
  estatico(new CANNON.Box(new CANNON.Vec3(BAN.w / 2, 0.5, BAN.l / 2)), BAN.x, Y + 0.5, BAN.z);

  // ---------- dados ----------
  const LADO = 9;
  function caraDado(n, fondo, punto) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = fondo; g.fillRect(0, 0, 128, 128);
    g.fillStyle = punto;
    const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]],
      5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] }[n];
    P.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
  }
  // orden de caras de BoxGeometry: +x, -x, +y, -y, +z, -z; los opuestos suman 7
  const VALORES = [1, 6, 2, 5, 3, 4];
  const EJES = [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)];
  const juegoClaro = VALORES.map(v => caraDado(v, '#EFE7D6', '#1A140E'));
  const juegoOscuro = VALORES.map(v => caraDado(v, '#1A140E', '#EFE7D6'));
  const geoDado = new THREE.BoxGeometry(LADO, LADO, LADO);
  let dados = [];

  function limpiarDados() {
    dados.forEach(d => { escena.remove(d.malla); mundo.removeBody(d.cuerpo); });
    dados = [];
  }
  function nuevoDado(ataque) {
    const malla = new THREE.Mesh(geoDado, ataque ? juegoClaro : juegoOscuro);
    escena.add(malla);
    const cuerpo = new CANNON.Body({ mass: 1, material: matPieza, shape: new CANNON.Box(new CANNON.Vec3(LADO / 2, LADO / 2, LADO / 2)),
      sleepSpeedLimit: 3, sleepTimeLimit: 0.25, linearDamping: 0.05, angularDamping: 0.08 });
    const d = { malla, cuerpo, ataque, enMundo: false };
    dados.push(d);
    return d;
  }
  function leer(d) {
    const q = d.malla.quaternion;
    let mejor = 0, alto = -2;
    EJES.forEach((e, k) => { const y = e.clone().applyQuaternion(q).y; if (y > alto) { alto = y; mejor = k; } });
    return { valor: VALORES[mejor], recto: alto > 0.92 };
  }

  // ---------- cámara ----------
  let viaje = null;
  function moverCamara(pos, mira, dura) {
    // el viaje que queda pisado se da por terminado: quien lo esperaba no se cuelga
    if (viaje) viaje.listo();
    return new Promise(listo => { viaje = { p0: camara.position.clone(), m0: controles.target.clone(), pos, mira, t0: performance.now(), dura, listo }; });
  }

  // ---------- puntero sobre la bandeja ----------
  const rayo = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function sobrePlano(ev, altura) {
    const r = lienzo.getBoundingClientRect();
    ptr.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    rayo.setFromCamera(ptr, camara);
    const p = new THREE.Vector3();
    if (!rayo.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -altura), p)) return null;
    p.x = Math.max(BAN.x - BAN.w / 2 + 12, Math.min(BAN.x + BAN.w / 2 - 12, p.x));
    p.z = Math.max(BAN.z - BAN.l / 2 + 12, Math.min(BAN.z + BAN.l / 2 - 12, p.z));
    return p;
  }

  const aviso = document.getElementById('aviso-dados');
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  let mano = null, vuelta = null;
  function verBandeja(dura) {
    // en una pantalla angosta la cámara se aleja hasta que la bandeja entra de lado a lado
    const lejos = Math.max(1, 215 / (2 * Math.tan(camara.fov * Math.PI / 360) * camara.aspect * 204));
    return moverCamara(V(-10, 165, 120).multiplyScalar(lejos).add(V(BAN.x, Y, BAN.z)), V(BAN.x, Y, BAN.z), dura);
  }
  // con una tirada en curso encuadra la bandeja de nuevo y deja anotado a dónde vuelve la cámara al terminar
  function volverABandeja(vista) {
    if (!vuelta) return false;
    vuelta = { pos: vista.pos.clone(), mira: vista.mira.clone() };
    verBandeja(200);
    return true;
  }

  // tira nA dados de ataque y nB de defensa; con manual, el ataque se suelta arrastrando el puntero
  async function tirarDados(nA, nB, { manual, quien, defiende, rotulo, alLeer }) {
    limpiarDados();
    vuelta = { pos: camara.position.clone(), mira: controles.target.clone() };
    controles.enabled = false;
    await verBandeja(450);
    const A = Array.from({ length: nA }, () => nuevoDado(true)), B = Array.from({ length: nB }, () => nuevoDado(false));
    const mios = defiende ? B : A, ajenos = defiende ? A : B;
    const altura = Y + 38;
    mano = V(BAN.x - BAN.w / 4, altura, BAN.z + BAN.l / 4);
    const manoB = V(BAN.x + BAN.w / 4, altura, BAN.z - BAN.l / 6);
    const sostener = (lista, centro) => lista.forEach((d, k) => {
      d.malla.position.set(centro.x + (k - (lista.length - 1) / 2) * (LADO + 1.5), centro.y - 4, centro.z);
      d.malla.rotation.set(performance.now() / 400 + k, performance.now() / 530 + k * 2, 0);
    });
    let soltar;
    const muestras = [];
    // la bandeja tapa el tablero: el cartel dice qué tirada es
    aviso.replaceChildren(Object.assign(document.createElement('b'), { textContent: rotulo }));
    aviso.classList.remove('oculto');
    if (manual) {
      const teclado = document.createElement('span'); teclado.className = 'solo-mouse'; teclado.textContent = ' Barra espaciadora: tiro solo.';
      aviso.append(document.createElement('br'), defiende ? 'Arrastrá sobre la bandeja y soltá para defenderte.' : 'Arrastrá sobre la bandeja y soltá para tirar.', teclado);
      await new Promise(r => {
        soltar = r;
        const mov = ev => { const p = sobrePlano(ev, altura); if (p) { mano.copy(p); muestras.push([p.clone(), performance.now()]); if (muestras.length > 6) muestras.shift(); } };
        // el lienzo se queda con el puntero mientras arrastrás: si soltás afuera, los dados se tiran igual
        const abajo = ev => lienzo.setPointerCapture(ev.pointerId);
        const arriba = () => { lienzo.removeEventListener('pointerdown', abajo); lienzo.removeEventListener('pointermove', mov); lienzo.removeEventListener('pointerup', arriba); removeEventListener('keydown', tecla); r(); };
        const tecla = ev => { if (ev.code === 'Space') { ev.preventDefault(); muestras.length = 0; arriba(); } };
        lienzo.addEventListener('pointerdown', abajo);
        lienzo.addEventListener('pointermove', mov);
        lienzo.addEventListener('pointerup', arriba);
        addEventListener('keydown', tecla);
        const sigue = () => { if (soltar) { sostener(mios, mano); sostener(ajenos, manoB); if (brazoDe(quien)) brazoDe(quien).seguir(mano, true); requestAnimationFrame(sigue); } };
        sigue();
      });
      soltar = null;
    } else {
      sostener(mios, mano); sostener(ajenos, manoB);
      if (brazoDe(quien)) brazoDe(quien).seguir(mano, true);
      await esperar(200);
    }
    let vel = V(220, -40, -160);
    if (muestras.length >= 2) {
      const [p0, t0] = muestras[0], [p1, t1] = muestras[muestras.length - 1];
      const v = p1.clone().sub(p0).divideScalar(Math.max(0.016, (t1 - t0) / 1000));
      if (v.length() > 40) vel = v.clampLength(120, 520).setY(-40);
    }
    const lanzar = (lista, centro, v) => lista.forEach((d, k) => {
      d.malla.position.set(centro.x + (k - (lista.length - 1) / 2) * (LADO + 1.5), centro.y - 4, centro.z);
      d.cuerpo.position.copy(d.malla.position); d.cuerpo.quaternion.copy(d.malla.quaternion);
      d.cuerpo.velocity.set(v.x * (0.9 + Math.random() * 0.2), v.y, v.z * (0.9 + Math.random() * 0.2));
      d.cuerpo.angularVelocity.set((Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40);
      d.cuerpo.wakeUp(); mundo.addBody(d.cuerpo); d.enMundo = true;
    });
    lanzar(mios, mano, vel);
    lanzar(ajenos, manoB, V(-200 - Math.random() * 60, -40, 140 + Math.random() * 60));
    if (brazoDe(quien)) brazoDe(quien).seguir(mano, false);
    sonidoDados();
    for (let intento = 0; intento < 3; intento++) {
      const t0 = performance.now();
      while (performance.now() - t0 < 4000 && !dados.every(d => d.cuerpo.sleepState === CANNON.Body.SLEEPING)) await esperar(60);
      const torcidos = dados.filter(d => !leer(d).recto);
      if (!torcidos.length) break;
      torcidos.forEach(d => { d.cuerpo.wakeUp(); d.cuerpo.velocity.set(0, 120, 0); d.cuerpo.angularVelocity.set(15, 8, 12); });
    }
    const valores = lista => lista.map(d => leer(d).valor).sort((x, y) => y - x);
    const res = { A: valores(A), B: valores(B) };
    alLeer(res);
    await esperar(500);
    aviso.classList.add('oculto');
    const { pos, mira } = vuelta;
    vuelta = null;
    await moverCamara(pos, mira, 400);
    controles.enabled = true;
    return res;
  }
  let sonidoDados = () => {};

  // ---------- cartas de situación ----------
  // la mesa termina 58 más allá del borde norte del tablero: la pila queda adentro
  const PILA = V(borde.x0 + ancho * 0.22, Y, borde.z0 - 30);
  const cartas = [];
  function caraCarta({ num, nombre, texto, dibujo }) {
    const c = document.createElement('canvas'); c.width = 360; c.height = 500;
    const g = c.getContext('2d');
    g.fillStyle = '#EFE7D6'; g.fillRect(0, 0, 360, 500);
    g.strokeStyle = '#1A140E'; g.lineWidth = 5; g.strokeRect(12, 12, 336, 476);
    g.lineWidth = 1.5; g.strokeRect(21, 21, 318, 458);
    g.fillStyle = '#1A140E'; g.font = '700 34px Cinzel'; g.textAlign = 'center';
    g.fillText(num, 180, 62);
    g.save(); g.translate(30, 78); g.scale(3, 3); g.lineCap = g.lineJoin = 'round';
    for (const [m, d] of dibujo) {
      const p = new Path2D(d);
      if (m === 'f') { g.fillStyle = '#1A140E'; g.fill(p); }
      else { g.strokeStyle = m === 'p' ? '#EFE7D6' : '#1A140E'; g.lineWidth = m === 'p' ? 3 : 1.6; g.stroke(p); }
    }
    g.restore();
    g.fillStyle = '#1A140E'; g.font = '700 32px Cinzel';
    const titulo = renglones(g, nombre, 290, 2), pie = 262 + titulo.length * 38;
    titulo.forEach((r, k) => g.fillText(r, 180, 262 + k * 38));
    g.fillRect(40, 226, 280, 2); g.fillRect(40, pie - 22, 280, 2);
    g.font = '400 25px Vollkorn';
    renglones(g, texto, 290, 5).forEach((r, k) => g.fillText(r, 180, pie + 14 + k * 30));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function renglones(g, texto, max, tope) {
    const out = []; let r = '';
    for (const p of texto.split(' ')) { const prueba = r ? r + ' ' + p : p; if (g.measureText(prueba).width > max && r) { out.push(r); r = p; } else r = prueba; }
    if (r) out.push(r);
    return out.slice(0, tope);
  }
  const dorso = (() => {
    const c = document.createElement('canvas'); c.width = 180; c.height = 250;
    const g = c.getContext('2d');
    g.fillStyle = '#5C4A36'; g.fillRect(0, 0, 180, 250);
    g.strokeStyle = '#2B2219'; g.lineWidth = 3;
    // rombos como el dorso de un naipe, con el nombre en un recuadro
    for (let k = -250; k < 250; k += 14) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 250, 250); g.moveTo(k + 250, 0); g.lineTo(k, 250); g.stroke(); }
    g.strokeStyle = '#EFE7D6'; g.lineWidth = 4; g.strokeRect(8, 8, 164, 234);
    g.fillStyle = '#2B2219'; g.fillRect(12, 106, 156, 38); g.lineWidth = 1.5; g.strokeRect(12, 106, 156, 38);
    g.fillStyle = '#EFE7D6'; g.font = '700 17px Cinzel'; g.textAlign = 'center'; g.fillText('TEG La Pampa', 90, 131);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
  })();
  const canto = new THREE.MeshStandardMaterial({ color: '#2B2219' });
  const CW = 36, CL = 50;
  const geoCarta = new THREE.BoxGeometry(CW, 0.8, CL);

  function soltarCarta(carta, quien) {
    const malla = new THREE.Mesh(geoCarta, [canto, canto, new THREE.MeshStandardMaterial({ map: caraCarta(carta), roughness: 0.8 }), dorso, canto, canto]);
    const cuerpo = new CANNON.Body({ mass: 0.4, material: matPieza, shape: new CANNON.Box(new CANNON.Vec3(CW / 2, 0.4, CL / 2)), linearDamping: 0.35, angularDamping: 0.4 });
    const desde = PILA.clone().add(V((Math.random() - 0.5) * 20, 90, (Math.random() - 0.5) * 16));
    cuerpo.position.set(desde.x, desde.y, desde.z);
    cuerpo.quaternion.setFromEuler(0.3 * (Math.random() - 0.5), Math.random() * 6, 0.3 * (Math.random() - 0.5));
    cuerpo.angularVelocity.set(0, (Math.random() - 0.5) * 3, 0);
    escena.add(malla); mundo.addBody(cuerpo);
    cartas.push({ malla, cuerpo });
    if (cartas.length > 7) { const v = cartas.shift(); escena.remove(v.malla); mundo.removeBody(v.cuerpo); v.malla.material[2].map.dispose(); }
    if (brazoDe(quien)) brazoDe(quien).seguir(desde.clone().setY(desde.y + 6), false);
  }

  // ---------- efectos de las cartas ----------
  const N = 1400;
  const posPart = new Float32Array(N * 3);
  const geoPart = new THREE.BufferGeometry(); geoPart.setAttribute('position', new THREE.BufferAttribute(posPart, 3));
  const matPart = new THREE.PointsMaterial({ color: '#BDB4A6', size: 1.8, transparent: true, opacity: 0.85, depthWrite: false });
  const particulas = new THREE.Points(geoPart, matPart); particulas.visible = false; particulas.frustumCulled = false;
  escena.add(particulas);
  let clima = null, temblor = 0, viento = 0, colorNiebla = '#5C4A36';
  const azar = (a, b) => a + Math.random() * (b - a);
  function sembrar(k) { posPart.set([azar(borde.x0 - 60, borde.x1 + 60), azar(5, 160), azar(borde.z0 - 60, borde.z1 + 60)], k * 3); }

  function efecto(id) {
    escena.fog = null; particulas.visible = false; clima = null;
    if (id === 'neblina') escena.fog = new THREE.Fog(colorNiebla, 450, 1300);
    if (id === 'cenizas' || id === 'viento' || id === 'ciclon') {
      clima = id; particulas.visible = true;
      matPart.color.set(id === 'cenizas' ? '#8F887E' : '#C9B79A');
      matPart.size = id === 'cenizas' ? 1.6 : 1.3;
      for (let k = 0; k < N; k++) sembrar(k);
    }
    if (id === 'viento' || id === 'ciclon') {
      viento = 1;
      cartas.forEach(c => { c.cuerpo.wakeUp(); c.cuerpo.applyImpulse(new CANNON.Vec3(id === 'viento' ? 22 : 0, 6, id === 'ciclon' ? 18 : 0), new CANNON.Vec3(4, 0, 6)); });
    }
    if (id === 'sismo') {
      temblor = 1.6;
      [...cartas, ...dados.filter(d => d.enMundo)].forEach(c => { c.cuerpo.wakeUp(); c.cuerpo.velocity.set(azar(-30, 30), azar(80, 150), azar(-30, 30)); c.cuerpo.angularVelocity.set(azar(-6, 6), azar(-6, 6), azar(-6, 6)); });
    }
  }

  // ---------- brazos y personas ----------
  const recto = new THREE.CylinderGeometry(1, 1, 1, 24), bola = new THREE.SphereGeometry(1, 20, 14), cubo = new THREE.BoxGeometry(1, 1, 1);
  // perfil de torno de abajo hacia arriba, entre -0.5 y 0.5
  const perfil = radios => new THREE.LatheGeometry(radios.map((r, k) => new THREE.Vector2(r, -0.5 + k / (radios.length - 1))), 22);
  // guarda pampa: rombos escalonados entre dos filetes
  function guarda(fondo, dibujo, vueltas = 3) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = fondo; g.fillRect(0, 0, 128, 32);
    g.fillStyle = dibujo; g.fillRect(0, 2, 128, 3); g.fillRect(0, 27, 128, 3);
    for (let x = 16; x < 128; x += 32) for (let r = 0; r < 7; r++) {
      const w = (3 - Math.abs(r - 3)) * 3 + 3;
      g.fillStyle = dibujo; g.fillRect(x - w, 8 + r * 2.3, 2 * w, 2.4);
      if (w > 5) { g.fillStyle = fondo; g.fillRect(x - w + 4, 8 + r * 2.3, 2 * w - 8, 2.4); }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(vueltas, 1); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const claro = hex => { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.45; };
  // la ropa lleva la trama de su Alianza, la misma del tablero: lunares, rayas, cuadros o cruces bordadas
  function tela(fondo, tinta, trama, rx, ry) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = fondo; g.fillRect(0, 0, 64, 64);
    g.fillStyle = g.strokeStyle = tinta; g.globalAlpha = 0.55; g.lineWidth = 5;
    if (trama === 0) { g.beginPath(); g.arc(16, 16, 6.5, 0, 7); g.arc(48, 48, 6.5, 0, 7); g.fill(); }
    if (trama === 1) { g.fillRect(8, 0, 12, 64); g.fillRect(40, 0, 12, 64); }
    // cuadros de camisa de campo: dos bandas que se cruzan y oscurecen más donde se pisan
    if (trama === 2) { g.globalAlpha = 0.38; g.fillRect(0, 0, 32, 64); g.fillRect(0, 0, 64, 32); }
    if (trama === 3) { g.beginPath(); for (const [x, y] of [[16, 16], [48, 48]]) { g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); g.moveTo(x + 7, y - 7); g.lineTo(x - 7, y + 7); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  // escudo bordado con el ícono de la Alianza, para el pecho
  function escudo(icono, tinta) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), t = new THREE.CanvasTexture(c), img = new Image();
    t.colorSpace = THREE.SRGBColorSpace;
    img.onload = () => {
      g.fillStyle = tinta; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill();
      g.fillStyle = '#EFE7D6'; g.beginPath(); g.arc(64, 64, 53, 0, 7); g.fill();
      g.drawImage(img, 27, 27, 74, 74);
      t.needsUpdate = true;
    };
    img.src = icono;
    return t;
  }
  // sombra blanda que se apoya debajo de manos y cuerpos: sin ella todo parecía flotar sobre la madera
  const texSombra = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(20,14,8,0.85)'); r.addColorStop(0.55, 'rgba(20,14,8,0.4)'); r.addColorStop(1, 'rgba(20,14,8,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const geoSombra = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const nuevaSombra = () => { const s = new THREE.Mesh(geoSombra, new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false })); s.renderOrder = 1; return s; };
  const dentro = (x, z) => x > borde.x0 && x < borde.x1 && z > borde.z0 && z < borde.z1;
  const sueloEn = (x, z) => dentro(x, z) ? suelo(x, z) : Y;
  // las piezas quietas de un mismo padre se sueldan en una malla por cada clase de material, con el color en
  // cada vértice: una persona o una mano pasan de decenas de dibujos por cuadro a unos pocos
  function soldar(padre, sueltas = []) {
    const grupos = new Map();
    padre.children.filter(m => m.isMesh && !sueltas.includes(m)).forEach(m => {
      const t = m.material;
      const clave = [t.map?.uuid, t.bumpMap?.uuid, t.bumpScale, t.roughness, t.metalness, t.side].join('|');
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave).push(m);
    });
    for (const mallas of grupos.values()) {
      if (mallas.length < 2) continue;
      const geos = mallas.map(m => { m.updateMatrix(); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrix); return [g, m.material.color]; });
      const n = geos.reduce((s, [g]) => s + g.attributes.position.count, 0);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
      let o = 0;
      geos.forEach(([g, c]) => {
        const k = g.attributes.position.count;
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2);
        for (let v = o; v < o + k; v++) { col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
        o += k; g.dispose();
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const mat = mallas[0].material.clone(); mat.color.set('#FFFFFF'); mat.vertexColors = true;
      mallas.forEach(m => padre.remove(m));
      padre.add(new THREE.Mesh(geo, mat));
    }
  }
  // piel con manchas y poros dibujados: el color liso es lo que la hacía de maniquí
  const texPiel = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#F2F2F2'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 900; k++) {
      const v = 200 + Math.random() * 55 | 0;
      g.fillStyle = `rgba(${v},${v - 12},${v - 14},0.18)`;
      g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 9, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 5000; k++) { g.fillStyle = 'rgba(120,80,70,0.22)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const pielDe = hex => new THREE.MeshStandardMaterial({ color: hex, map: texPiel, bumpMap: texPiel, bumpScale: 3, roughness: 0.68 });
  const rosado = hex => pielDe(new THREE.Color(hex).lerp(new THREE.Color('#B5544A'), 0.16));
  // el brazo viene de Blender (personas.js): manga, antebrazo, palma y cada falange en su propio marco. El izquierdo
  // es el derecho espejado: x al revés y los triángulos dados vuelta, así la luz y las caras siguen bien
  // Se arma con el primer brazo que se pide: personas.js llega después que el resto
  let BRAZO = null, GEOS_BRAZO = null;
  // el brazo nunca se traba derecho: estirado del todo conserva el codo algo doblado
  const ESTIRA = 0.93;
  function geoBrazo({ p, n, i }, espejo, banda) {
    const pos = Array.from(p), nor = Array.from(n), idx = Array.from(i);
    if (espejo) {
      for (let k = 0; k < pos.length; k += 3) { pos[k] = -pos[k]; nor[k] = -nor[k]; }
      for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    }
    let z0 = Infinity, z1 = -Infinity;
    for (let k = 2; k < pos.length; k += 3) { z0 = Math.min(z0, pos[k]); z1 = Math.max(z1, pos[k]); }
    const uv = [];
    for (let k = 0; k < pos.length; k += 3) uv.push(Math.atan2(pos[k], pos[k + 1]) / (2 * Math.PI) + 0.5, banda ? (pos[k + 2] - z0) / (z1 - z0) : pos[k + 2] / 40);
    // la tela da la vuelta al brazo: donde un triángulo cruza la costura, sus vértices se duplican con u + 1
    const copia = new Map();
    for (let t = 0; t < idx.length; t += 3) {
      const us = [0, 1, 2].map(j => uv[idx[t + j] * 2]);
      if (Math.max(...us) - Math.min(...us) < 0.5) continue;
      for (let j = 0; j < 3; j++) {
        const v = idx[t + j];
        if (uv[v * 2] >= 0.5) continue;
        if (!copia.has(v)) { copia.set(v, pos.length / 3); pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); uv.push(uv[v * 2] + 1, uv[v * 2 + 1]); }
        idx[t + j] = copia.get(v);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    return geo;
  }
  const armarGeos = () => [false, true].map(espejo => {
    const parte = d => Object.fromEntries(Object.entries(d).map(([m, x]) => [m, geoBrazo(x, espejo, m === 'banda')]));
    const G = {};
    ['sup', 'inf_piel', 'inf_liso', 'inf_guarda', 'rollo', 'palma'].forEach(k => { G[k] = parte(BRAZO[k]); });
    G.dedos = BRAZO.dedos.map(d => ({ ...d, base: espejo ? [-d.base[0], d.base[1], d.base[2]] : d.base, q: espejo ? [d.q[0], -d.q[1], -d.q[2], d.q[3]] : d.q, falanges: d.falanges.map(parte) }));
    return G;
  });
  // marco de un tramo: z a lo largo del hueso y la otra dirección que diga ref
  const eje = (o, z, x, y) => { const m = new THREE.Matrix4().makeBasis(x, y, z); o.quaternion.setFromRotationMatrix(m); };
  function crearBrazo(estilo) {
    if (!BRAZO) { BRAZO = window.PERSONAS3D.brazo; GEOS_BRAZO = armarGeos(); }
    const g = new THREE.Group(), G = GEOS_BRAZO[estilo.espejo ? 1 : 0], s = estilo.espejo ? -1 : 1;
    const piel = pielDe(estilo.piel);
    const M = {
      piel,
      una: new THREE.MeshStandardMaterial({ color: new THREE.Color(estilo.piel).lerp(new THREE.Color('#F4E4D8'), 0.45), roughness: 0.4 }),
      manga: estilo.trama === undefined ? new THREE.MeshStandardMaterial({ color: estilo.manga, roughness: 0.95 })
        : new THREE.MeshStandardMaterial({ map: tela(estilo.manga, estilo.tinta, estilo.trama, 2, 2), roughness: 0.95 }),
      banda: new THREE.MeshStandardMaterial({ map: guarda(estilo.manga, claro(estilo.manga) ? '#2B2219' : '#EDE6D6'), roughness: 0.95 }),
    };
    const pon = (geos, padre) => Object.entries(geos).forEach(([m, geo]) => padre.add(new THREE.Mesh(geo, M[m])));
    const sup = new THREE.Group(), inf = new THREE.Group(), mano = new THREE.Group();
    g.add(sup, inf, mano);
    pon(G.sup, sup);
    if (estilo.puno === 'arremangada') { pon(G.inf_piel, inf); pon(G.rollo, inf); }
    else { pon(G.inf_liso, inf); if (estilo.puno === 'guarda') pon(G.inf_guarda, inf); }
    pon(G.palma, mano);
    const juntas = [];
    const dedos = G.dedos.map(d => {
      const base = new THREE.Group(); base.position.set(...d.base); base.quaternion.set(...d.q); mano.add(base);
      let p = base;
      return d.falanges.map((f, k) => {
        const piv = new THREE.Group(); piv.position.z = k ? d.largos[k - 1] : 0; p.add(piv); pon(f, piv);
        juntas.push({ piv, reposo: d.reposo[k], cierre: d.cierre[k] }); p = piv;
        return piv;
      });
    });
    const parte = (geo, m, pos, esc, padre) => { const b = new THREE.Mesh(geo, m); b.position.set(...pos); b.scale.set(...esc); padre.add(b); return b; };
    // lo que va en la muñeca: con la manga baja queda entre el puño y la mano, a media inclinación de las dos para que ninguna lo tape;
    // arremangada, sobre el antebrazo antes de la mano
    const B = BRAZO.B, arr = estilo.puno === 'arremangada', za = arr ? B - 2.8 : 0.4, rx = arr ? 4.12 : 4.33, ry = arr ? 2.87 : 3.2;
    const correa = arr ? inf : new THREE.Group(); g.add(correa);
    if (estilo.accesorio === 'reloj') {
      parte(new THREE.TorusGeometry(1, 0.17, 8, 28), new THREE.MeshStandardMaterial({ color: '#3A2618', roughness: 0.8 }), [0, 0, za], [rx, ry, 3.8], correa);
      parte(recto, new THREE.MeshStandardMaterial({ color: '#8C8579', metalness: 0.8, roughness: 0.3 }), [0, ry + 0.25, za], [2.0, 0.9, 2.0], correa);
      parte(recto, new THREE.MeshStandardMaterial({ color: '#EFE7D6', roughness: 0.4 }), [0, ry + 0.72, za], [1.65, 0.1, 1.65], correa);
      const aguja = new THREE.MeshStandardMaterial({ color: '#1A140E' });
      parte(cubo, aguja, [0, ry + 0.82, za + 0.55], [0.18, 0.08, 1.1], correa);
      parte(cubo, aguja, [s * 0.4, ry + 0.82, za], [0.8, 0.08, 0.18], correa);
    }
    if (estilo.accesorio === 'pulsera') {
      parte(new THREE.TorusGeometry(1, 0.13, 8, 28), new THREE.MeshStandardMaterial({ color: '#6B4A2E', roughness: 0.9 }), [0, 0, za - 0.45], [rx, ry, 4], correa);
      parte(new THREE.TorusGeometry(1, 0.11, 8, 28), new THREE.MeshStandardMaterial({ color: '#2B2219', roughness: 0.9 }), [0, 0, za + 0.45], [rx - 0.05, ry - 0.05, 4], correa);
      parte(bola, new THREE.MeshStandardMaterial({ color: '#B9B4A8', metalness: 0.8, roughness: 0.35 }), [0, ry + 0.25, za], [0.7, 0.7, 0.7], correa);
    }
    // el anillo va en el anular y se dobla con el dedo
    if (estilo.accesorio === 'anillo') parte(new THREE.TorusGeometry(1, 0.2, 8, 18), new THREE.MeshStandardMaterial({ color: '#B89B5E', metalness: 0.8, roughness: 0.25 }), [0, 0, 1.8], [1.62, 1.42, 1.4], dedos[2][0]);
    const k = estilo.escala || 1, A = BRAZO.A * k, L = B * k;
    [sup, inf, mano, correa].forEach(o => o.scale.setScalar(k));
    let cerrada = 0, plana = 0, ladoAntes = null;
    const arriba = V(0, 1, 0);
    return {
      grupo: g,
      largo: ((BRAZO.A + B) * ESTIRA + 18) * k,
      // el codo se abre hacia codoDir; el brazo no pasa de su largo: si el blanco queda más lejos, la muñeca se queda corta
      // apoyada: la mano descansa de plano, con la muñeca baja y los dedos casi estirados
      poner(hombro, destino, cerrar, afuera = null, piso = -Infinity, apoyada = false) {
        plana += ((apoyada && !cerrar ? 1 : 0) - plana) * 0.12;
        const plano = destino.clone().sub(hombro).setY(0).normalize();
        const muneca = destino.clone().addScaledVector(plano, -18 * k).setY(destino.y + (6 - 6.5 * plana) * k);
        const ej = muneca.clone().sub(hombro); let d = ej.length(); ej.normalize();
        if (d > (A + L) * ESTIRA) { d = (A + L) * ESTIRA; muneca.copy(hombro).addScaledVector(ej, d); }
        const x = (d * d + A * A - L * L) / (2 * d), h = Math.sqrt(Math.max(0, A * A - x * x));
        // el codo cuelga hacia abajo y afuera; con el brazo colgando se va atrás, y adelante cuando la mano sube a la cara.
        // Si así quedara metido en la mesa, gira alrededor del eje hombro-muñeca lo justo para apoyarse, sin saltos
        const codoDir = afuera ? afuera.clone().multiplyScalar(0.55).add(V(0, -1, 0)).addScaledVector(plano, 0.5 * Math.max(0, ej.y) - 0.8 * Math.max(0, -ej.y)) : V(0, 1, 0);
        const medio = hombro.clone().addScaledVector(ej, x);
        let lado = codoDir.addScaledVector(ej, -codoDir.dot(ej)).normalize();
        const sube = arriba.clone().addScaledVector(ej, -ej.y), ls = sube.length();
        if (ls > 1e-3 && h > 1e-3) {
          sube.divideScalar(ls);
          const a = lado.dot(sube), pide = Math.min(1, (piso - medio.y) / (h * ls));
          if (a < pide) {
            const w = lado.clone().addScaledVector(sube, -a);
            if (w.lengthSq() < 1e-6) w.crossVectors(ej, sube);
            lado = sube.multiplyScalar(pide).addScaledVector(w.normalize(), Math.sqrt(1 - pide * pide));
          }
        }
        if (ladoAntes) { lado = ladoAntes.lerp(lado, 0.3); lado.addScaledVector(ej, -lado.dot(ej)).normalize(); }
        ladoAntes = lado.clone();
        const pc = medio.addScaledVector(lado, h);
        mano.position.copy(muneca); mano.lookAt(muneca.clone().add(plano)); mano.rotateX(0.22 - 0.12 * plana);
        // arriba, la tela de adentro del codo mira al otro lado del codo; abajo, el dorso sigue al de la mano
        const zs = pc.clone().sub(hombro).normalize(), xs = lado.clone().addScaledVector(zs, -lado.dot(zs)).normalize().multiplyScalar(s);
        sup.position.copy(hombro); eje(sup, zs, xs, zs.clone().cross(xs));
        const zi = muneca.clone().sub(pc).normalize();
        const my = V(0, 1, 0).applyQuaternion(mano.quaternion), mz = V(0, 0, 1).applyQuaternion(mano.quaternion);
        const yi = my.addScaledVector(mz, -Math.max(0, zi.dot(arriba))); yi.addScaledVector(zi, -yi.dot(zi)).normalize();
        inf.position.copy(pc); eje(inf, zi, yi.clone().cross(zi), yi);
        if (!arr) { correa.position.copy(muneca); correa.quaternion.slerpQuaternions(inf.quaternion, mano.quaternion, 0.5); }
        cerrada += ((cerrar ? 1 : 0) - cerrada) * 0.25;
        juntas.forEach(j => { j.piv.rotation.x = j.reposo * (1 - 0.65 * plana) + cerrada * j.cierre; });
      },
    };
  }

  // quien juega sentado a un costado de la mesa: torso, cara con gestos, lo que lleva en la cabeza dice su Alianza
  // y la ropa lleva su trama y su escudo, para que se lea sin depender del color
  const GESTOS = {
    neutro: { ceja: 0, tuerce: 0, boca: 0.15 },
    contento: { ceja: 0.9, tuerce: -0.08, boca: 1 },
    enojado: { ceja: -1.1, tuerce: 0.38, boca: -0.6 },
    triste: { ceja: 0.5, tuerce: -0.36, boca: -1 },
    pensando: { ceja: 0.7, tuerce: 0, boca: -0.1 },
  };
  // las personas con nombre vienen modeladas en Blender (personas.js): cuerpo y cabeza por material;
  // la tela y la guarda se envuelven alrededor del cuerpo como un cilindro
  function armar(datos, padre, mats) {
    const hecho = {};
    for (const nombre in datos) {
      const { p, n, i } = datos[nombre], uv = new Float32Array(p.length / 3 * 2);
      for (let k = 0; k < p.length / 3; k++) {
        uv[k * 2] = Math.atan2(p[k * 3], p[k * 3 + 2]) / (2 * Math.PI) + 0.5;
        uv[k * 2 + 1] = nombre === 'guarda' ? (p[k * 3 + 1] - 38.6) / 5.8 : p[k * 3 + 1] / 80;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(i);
      hecho[nombre] = new THREE.Mesh(geo, mats[nombre]); padre.add(hecho[nombre]);
    }
    return hecho;
  }
  function crearPersona(e) {
    const grupo = new THREE.Group(), cadera = new THREE.Group(); grupo.add(cadera);
    const piel = pielDe(e.piel);
    const ropa = e.trama === undefined ? new THREE.MeshStandardMaterial({ color: e.manga, roughness: 0.95 })
      : new THREE.MeshStandardMaterial({ map: tela(e.manga, e.tinta, e.trama, 10, 4), roughness: 0.95 });
    const pelo = new THREE.MeshStandardMaterial({ color: e.pelo, roughness: 0.9 }), tinta = new THREE.MeshStandardMaterial({ color: e.tinta, roughness: 0.85 });
    const pieza = (geo, m, p, s, padre = cadera, r = [0, 0, 0]) => { const b = new THREE.Mesh(geo, m); b.position.set(...p); b.scale.set(...s); b.rotation.set(...r); padre.add(b); return b; };
    const modelo = window.PERSONAS3D && e.nombre && window.PERSONAS3D[e.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()];
    const mats = modelo && { ropa, piel, pelo, tinta,
      banda: new THREE.MeshStandardMaterial({ color: e.sombrero === 'sombrero' ? '#B9A27A' : e.manga, roughness: 0.9 }),
      poncho: e.poncho && new THREE.MeshStandardMaterial({ color: e.poncho, roughness: 0.95 }),
      guarda: e.poncho && new THREE.MeshStandardMaterial({ map: guarda(e.poncho, claro(e.poncho) ? '#2B2219' : '#EDE6D6', 8), roughness: 0.95 }),
      panuelo: e.panuelo && new THREE.MeshStandardMaterial({ color: e.panuelo, roughness: 0.9 }) };
    // torso de abajo hacia arriba: cintura, pecho, hombros que bajan hacia el cuello
    let torso;
    if (modelo) torso = armar(modelo.cuerpo, cadera, mats).ropa;
    else {
      const ancho = e.mujer ? 32 : 36;
      torso = pieza(perfil([0.86, 0.9, 0.97, 1, 0.98, 0.9, 0.62, 0.22]), ropa, [0, 35, 0], [ancho, 80, 22]);
      [-1, 1].forEach(s => pieza(bola, ropa, [s * (ancho - 5), 64, 0], [11, 9.5, 11]));
      if (e.cuello === 'poncho') {
        const manta = new THREE.MeshStandardMaterial({ color: e.poncho, roughness: 0.95, side: THREE.DoubleSide });
        const caida = new THREE.LatheGeometry([[1.12, -0.5], [1.1, 0], [1.02, 0.25], [0.7, 0.42], [0.3, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
        pieza(caida, manta, [0, 58, 0], [40, 40, 25]);
        pieza(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true), new THREE.MeshStandardMaterial({ map: guarda(e.poncho, claro(e.poncho) ? '#2B2219' : '#EDE6D6', 8), roughness: 0.95, side: THREE.DoubleSide }), [0, 41, 0], [45.2, 6, 28.2]);
      } else {
        pieza(new THREE.TorusGeometry(1, 0.3, 8, 20), new THREE.MeshStandardMaterial({ color: e.panuelo, roughness: 0.9 }), [0, 76, 0], [11, 11, 11], cadera, [Math.PI / 2, 0, 0]);
        pieza(new THREE.ConeGeometry(1, 1, 4), new THREE.MeshStandardMaterial({ color: e.panuelo, roughness: 0.9 }), [0, 66, 21], [8, 13, 3], cadera, [Math.PI, 0, 0]);
      }
      pieza(recto, piel, [0, 79, 0], [8, 14, 8]);
    }
    // el escudo va del lado del corazón, sobre la camisa o sobre el poncho; en los modelos, Blender dice dónde está la tela
    if (e.icono) {
      const placa = pieza(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ map: escudo(e.icono, e.tinta), roughness: 0.9 }),
        e.cuello === 'poncho' ? [11, 51, 29.6] : [11, 54, 18.6], [6.5, 6.5, 6.5], cadera, [-0.22, 0.28, 0]);
      if (modelo) {
        const [x, y, z, nx, ny, nz] = modelo.escudo, n = V(nx, ny, nz);
        placa.position.set(x, y, z).addScaledVector(n, 0.4); placa.quaternion.setFromUnitVectors(V(0, 0, 1), n);
      }
    }
    const cabeza = new THREE.Group(); cabeza.position.set(0, 86, 0); cadera.add(cabeza);
    const c = (geo, m, p, s, r) => pieza(geo, m, p, s, cabeza, r);
    if (modelo) armar(modelo.cabeza, cabeza, mats);
    else {
      c(bola, piel, [0, 14, 0], [15, 18, 16]);
      c(bola, piel, [0, 6.5, 6], e.mujer ? [8.5, 5.5, 7] : [9.5, 6, 7.5]);
      [-1, 1].forEach(s => c(bola, piel, [s * 15, 14, -1], [3, 5, 3]));
      c(bola, rosado(e.piel), [0, 13, 16], [2.6, 4, 3.4]);
    }
    // la boca es un arco: hacia abajo sonríe, hacia arriba se enoja o se pone triste
    const boca = c(new THREE.TorusGeometry(1, 0.45, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: e.mujer ? '#8A3A36' : '#5A2E26', roughness: 0.6 }), [0, 6.6, 15.4], [3.4, 0.6, 1]);
    if (e.aros) [-1, 1].forEach(s => c(new THREE.TorusGeometry(1, 0.3, 8, 16), new THREE.MeshStandardMaterial({ color: '#C9C3B6', metalness: 0.8, roughness: 0.3 }), [s * 15.5, 7.5, -1], [1.8, 1.8, 1.8], [0, Math.PI / 2, 0]));
    const cejas = [];
    const ojos = [-1, 1].map(s => {
      const o = new THREE.Group(); o.position.set(s * 5.5, 17, 13.4); cabeza.add(o);
      const blanco = new THREE.Mesh(bola, new THREE.MeshStandardMaterial({ color: '#EEE8DC', roughness: 0.4 })); blanco.scale.set(3.2, 2.4, 1.6); o.add(blanco);
      const iris = new THREE.Mesh(bola, new THREE.MeshStandardMaterial({ color: '#2B1C12', roughness: 0.3 })); iris.position.z = 1.3; iris.scale.set(1.6, 1.6, 0.8); o.add(iris);
      o.iris = iris;
      cejas.push({ s, m: c(cubo, pelo, [s * 5.8, 21.4, 14.2], e.mujer ? [6, 0.9, 1.4] : [6.5, 1.3, 1.6], [0, 0, -s * 0.12]) });
      if (e.mujer) c(cubo, new THREE.MeshStandardMaterial({ color: '#1A140E' }), [s * 5.5, 19.2, 14.8], [6.4, 0.6, 0.8], [0, 0, -s * 0.05]);
      return o;
    });
    if (e.anteojos) {
      const marco = new THREE.MeshStandardMaterial({ color: '#2B2219', metalness: 0.5, roughness: 0.4 });
      [-1, 1].forEach(s => c(new THREE.TorusGeometry(1, 0.12, 6, 20), marco, [s * 5.6, 17, 15.8], [3.7, 3.1, 3.7]));
      c(cubo, marco, [0, 17.6, 16.2], [3.6, 0.5, 0.5]);
    }
    if (!modelo) {
      if (e.cara === 'bigote') c(bola, pelo, [0, 8.8, 15], [6, 1.6, 2]);
      if (e.cara === 'barba') { c(bola, pelo, [0, 8.8, 15], [6, 1.6, 2]); c(bola, pelo, [0, 4, 9], [12, 8.5, 9]); }
      c(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pelo, [0, 15, -1], [15.8, 16.5, 16.8], [-0.3, 0, 0]);
      c(bola, pelo, [0, 11, -6], [14, 11, 11]);
      // mechones en la nuca y los costados, en dos tonos: de espaldas se lee pelo y no una bola lisa
      const mechon = new THREE.MeshStandardMaterial({ color: new THREE.Color(e.pelo).multiplyScalar(0.78), roughness: 0.95 });
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.55 + k * 0.1125), r = 14.2 + (k % 2) * 0.8;
        c(bola, k % 2 ? mechon : pelo, [Math.sin(a) * r, 9 + (k % 3) * 3.2, Math.cos(a) * r - 3], [3.6, 6.5, 3.2], [0.25 * Math.cos(a), a, 0]);
      }
      if (e.mujer) [-1, 1].forEach(s => c(bola, pelo, [s * 13.8, 9, 2], [3.2, e.peinado === 'melena' ? 14 : 9, 7]));
      if (e.peinado === 'melena') c(bola, pelo, [0, 4, -7], [15.5, 20, 9]);
      if (e.peinado === 'trenza') for (let k = 0; k < 7; k++) c(bola, pelo, [0, 4 - k * 5.2, -14 - k * 0.8], [4.2 - k * 0.25, 3.6, 3.8]);
      if (e.sombrero === 'gorra') {
        c(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), tinta, [0, 21.5, 0], [16.6, 14, 16.6]);
        c(recto, tinta, [0, 23, 16.4], [14, 1.6, 12.8], [-0.16, 0, 0]);
        c(bola, new THREE.MeshStandardMaterial({ color: e.manga, roughness: 0.8 }), [0, 33.5, 0], [2.8, 1.9, 2.8]);
      }
      if (e.sombrero === 'boina') {
        c(new THREE.CylinderGeometry(0.8, 1, 1, 24), tinta, [2.4, 26.8, 0], [20.8, 8.8, 20.8], [Math.PI, 0, -0.2]);
        c(bola, tinta, [1.3, 32, 0], [2.4, 2.4, 2.4]);
      }
      if (e.sombrero === 'sombrero') {
        c(recto, tinta, [0, 23.6, 0], [32, 2.9, 32]);
        c(new THREE.CylinderGeometry(0.8, 1, 1, 24), tinta, [0, 32.4, 0], [16, 17.6, 16]);
        c(recto, new THREE.MeshStandardMaterial({ color: '#B9A27A', roughness: 0.8 }), [0, 28.4, 0], [15.8, 3.5, 15.8]);
      }
      if (e.sombrero === 'gorro') {
        c(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), tinta, [0, 22, 0], [16.8, 18, 16.8]);
        c(new THREE.CylinderGeometry(1, 1, 1, 24), new THREE.MeshStandardMaterial({ color: e.manga, roughness: 0.95 }), [0, 23.5, 0], [17.4, 4.4, 17.4]);
        c(bola, new THREE.MeshStandardMaterial({ color: e.manga, roughness: 0.95 }), [0, 40, 0], [5, 5, 5]);
      }
    }
    // el mate va suelto en su propio grupo: lo levanta con la mano izquierda y lo vuelve a apoyar
    let mate = null, cuaderno = null;
    if (e.utileria === 'mate') {
      mate = new THREE.Group(); mate.position.set(58, 6 + HUNDIDA, 30); mate.reposo = mate.position.clone(); grupo.add(mate);
      pieza(bola, new THREE.MeshStandardMaterial({ color: '#7A5A30', roughness: 0.8 }), [0, 0, 0], [5.5, 6.5, 5.5], mate);
      pieza(recto, new THREE.MeshStandardMaterial({ color: '#3F5233', roughness: 0.9 }), [0, 6, 0], [3.8, 1.2, 3.8], mate);
      pieza(recto, new THREE.MeshStandardMaterial({ color: '#C9C3B6', metalness: 0.8, roughness: 0.3 }), [1.5, 10, 0], [0.5, 10, 0.5], mate, [0, 0, -0.2]);
      pieza(recto, new THREE.MeshStandardMaterial({ color: '#8C8579', metalness: 0.7, roughness: 0.35 }), [70, 16 + HUNDIDA, 8], [5.5, 32, 5.5], grupo);
      pieza(recto, new THREE.MeshStandardMaterial({ color: '#2B2219', roughness: 0.6 }), [70, 34 + HUNDIDA, 8], [4.2, 5, 4.2], grupo);
    }
    if (e.utileria === 'cuaderno') {
      cuaderno = new THREE.Vector3(55, 2 + HUNDIDA, 30);
      pieza(cubo, new THREE.MeshStandardMaterial({ color: '#D9CDB0', roughness: 0.9 }), [55, 0.9 + HUNDIDA, 30], [26, 1.8, 34], grupo, [0, 0.3, 0]);
      pieza(recto, new THREE.MeshStandardMaterial({ color: '#6E2A2A', roughness: 0.6 }), [60, 2.6 + HUNDIDA, 34], [0.9, 20, 0.9], grupo, [Math.PI / 2, 0, 0.9]);
    }
    const marca = (x, y, z, padre = cadera) => { const o = new THREE.Object3D(); o.position.set(x, y, z); padre.add(o); return o; };
    // bajo el poncho el brazo nace más adentro y más abajo, así la manta lo tapa hasta el codo
    const ho = (e.mujer ? 22 : 26) - (e.cuello === 'poncho' ? 4 : 0), hy = e.cuello === 'poncho' ? 59 : 63;
    const hombroDer = marca(-ho, hy, 1), hombroIzq = marca(ho, hy, 1);
    const labios = marca(0, 7, 18, cabeza), tope = marca(0, 42, 0, cabeza), pecho = marca(0, 58, 10);
    const apoyoDer = new THREE.Object3D(), apoyoIzq = new THREE.Object3D();
    // las manos descansan adelante y hacia el medio: con el antebrazo apoyado, el codo queda al lado del cuerpo y no abierto
    apoyoDer.position.set(-8, 5 + HUNDIDA, 35); apoyoIzq.position.set(8, 5 + HUNDIDA, 35); grupo.add(apoyoDer, apoyoIzq);
    const respira = torso.scale.y;
    soldar(cadera, [torso]); soldar(cabeza, [boca, ...cejas.map(x => x.m)]); soldar(grupo);
    cejas.forEach(x => { x.y = x.m.position.y; x.rz = x.m.rotation.z; });
    let parpadeo = 0, proximo = 2000, gesto = 'neutro', hasta = 0;
    const cara = { ceja: 0, tuerce: 0, boca: 0.15 };
    return {
      grupo, hombroDer, hombroIzq, apoyoDer, apoyoIzq, labios, tope, pecho, mate, cuaderno, pensando: false, sorbo: false,
      gesto(tipo, ms) { gesto = tipo; hasta = performance.now() + ms; },
      // se inclina hacia donde estira la mano, la sigue con la cabeza, respira, parpadea y pone la cara de lo que le pasa
      actualizar(destino, estira, ahora, dt) {
        const t = grupo.worldToLocal(destino.clone());
        const giro = Math.max(-0.7, Math.min(0.7, Math.atan2(t.x, t.z)));
        const lejos = estira ? Math.max(0, Math.min(1, (Math.hypot(t.x, t.z) - 40) / 70)) : 0;
        const s = 1 - Math.exp(-dt * 5);
        cadera.rotation.x += (0.45 * lejos - cadera.rotation.x) * s;
        cadera.position.y += (5 * lejos - cadera.position.y) * s;
        cadera.rotation.y += (giro * 0.45 - cadera.rotation.y) * s;
        cabeza.rotation.y += (giro * 0.55 - cabeza.rotation.y) * s;
        cabeza.rotation.x += ((this.sorbo ? -0.28 : 0.12 + 0.2 * lejos) - cabeza.rotation.x) * s;
        cabeza.rotation.z += ((this.pensando && !estira ? 0.11 : 0) - cabeza.rotation.z) * s;
        torso.scale.y = respira * (1 + 0.012 * Math.sin(ahora / 700));
        if (ahora > proximo) { parpadeo = ahora; proximo = ahora + 2500 + Math.random() * 3500; }
        const k = ahora - parpadeo < 140 ? 0.12 : 1;
        ojos.forEach(o => {
          o.scale.y = k;
          o.iris.position.x += ((this.pensando && !estira ? 0.55 : 0) - o.iris.position.x) * s;
          o.iris.position.y += ((this.pensando && !estira ? 0.6 : 0) - o.iris.position.y) * s;
        });
        if (ahora > hasta) gesto = 'neutro';
        const G = GESTOS[gesto === 'neutro' && this.pensando ? 'pensando' : gesto], sc = 1 - Math.exp(-dt * 8);
        for (const p in cara) cara[p] += (G[p] - cara[p]) * sc;
        cejas.forEach(x => {
          const sube = G === GESTOS.pensando ? cara.ceja * (x.s > 0 ? 1 : 0.15) : cara.ceja;
          x.m.position.y = x.y + sube * 1.3;
          x.m.rotation.z = x.rz + x.s * cara.tuerce;
        });
        boca.rotation.z = cara.boca >= 0 ? Math.PI : 0;
        boca.scale.y = 0.35 + Math.abs(cara.boca) * (cara.boca >= 0 ? 1.5 : 1.2);
      },
    };
  }

  const brazos = [];
  let brazosVisibles = true;
  // tamaño de una persona real frente a un tablero de metro y medio
  const ESCALA = 2, HUNDIDA = 18;
  const madera = new THREE.MeshStandardMaterial({ color: '#8A6A45', roughness: 0.7 });
  // cada asiento es un costado de la mesa: la persona se corre por ese costado hacia donde juega y vuelve a su lugar
  const ASIENTOS = {
    sur: { casa: V(0, Y, borde.z1 + 30 * ESCALA), frente: V(0, 0, -1), eje: V(1, 0, 0), rango: [borde.x0 + 40, borde.x1 + 160] },
    oeste: { casa: V(borde.x0 - 38 * ESCALA, Y, centroZ + 60), frente: V(1, 0, 0), eje: V(0, 0, 1), rango: [borde.z0 + 40, borde.z1 - 60] },
    este: { casa: V(borde.x1 + 38 * ESCALA, Y, centroZ - 40), frente: V(-1, 0, 0), eje: V(0, 0, 1), rango: [borde.z0 + 40, 60] },
    // el norte no pasa del medio hacia el oeste: ahí caen las cartas de la ronda
    norte: { casa: V(borde.x0 + ancho * 0.62, Y, borde.z0 - 38 * ESCALA), frente: V(0, 0, 1), eje: V(1, 0, 0), rango: [borde.x0 + ancho * 0.42, borde.x1 - 40] },
  };
  function sumarBrazo(a, estilo, asiento) {
    const e = { ...estilo, escala: ESCALA * (estilo.alto || 1) }, lugar = ASIENTOS[asiento];
    const B = { a, asiento, lugar, objetivo: null, cerrar: false, ultimo: 0, der: crearBrazo(e), ritual: null, velo: 1, mallas: null, proximo: performance.now() + 4000 + Math.random() * 8000 };
    B.persona = crearPersona(asiento === 'sur' ? { ...e, pelo: e.piel, tinta: e.manga, panuelo: e.manga } : e);
    const g = B.persona.grupo;
    // sentada en una silla más baja que la mesa: asoma de la cintura para arriba, como alguien que juega de verdad
    g.scale.setScalar(e.escala); g.position.copy(lugar.casa).setY(Y - HUNDIDA * e.escala); g.rotation.y = Math.atan2(lugar.frente.x, lugar.frente.z);
    B.sombraDer = nuevaSombra(); escena.add(B.sombraDer);
    // lo que no alcanza con la mano lo arrima con una vara, como en las mesas de mapas
    B.vara = new THREE.Group();
    const palo = new THREE.Mesh(recto, madera); palo.scale.x = palo.scale.z = 0.9; B.vara.add(palo);
    const tope = new THREE.Mesh(cubo, madera); tope.scale.set(9, 1.6, 2.2); B.vara.add(tope);
    B.vara.palo = palo; B.vara.tope = tope;
    escena.add(g, B.der.grupo, B.vara);
    if (asiento !== 'sur') { B.izq = crearBrazo({ ...e, espejo: true, accesorio: 'ninguno' }); B.sombraIzq = nuevaSombra(); escena.add(B.izq.grupo, B.sombraIzq); }
    [g, B.der.grupo, B.izq && B.izq.grupo].forEach(o => o && o.traverse(m => { if (m.isMesh) m.castShadow = true; }));
    g.updateMatrixWorld(true);
    B.punta = B.persona.apoyoDer.getWorldPosition(V(0, 0, 0)); B.objetivo = B.punta.clone(); B.vel = V(0, 0, 0);
    B.puntaIzq = B.persona.apoyoIzq.getWorldPosition(V(0, 0, 0));
    B.seguir = (p, cerrar) => { B.objetivo = p.clone(); B.cerrar = cerrar; B.ultimo = performance.now(); };
    brazos.push(B);
    sentar1(B);
    mostrar(B);
  }
  // la silla va aparte de la persona: con los brazos apagados la silla queda vacía en su lugar
  let fabricaSilla = null;
  function sentar1(B) {
    if (B.asiento === 'sur' || !fabricaSilla) return;
    if (B.silla) escena.remove(B.silla);
    B.silla = fabricaSilla(); escena.add(B.silla); B.mallas = null;
  }
  // tu cuerpo no se dibuja: desde la cámara solo se ve tu brazo
  const mostrar = B => { [B.der, B.izq].forEach(o => { if (o) o.grupo.visible = brazosVisibles; }); B.persona.grupo.visible = brazosVisibles && B.asiento !== 'sur'; if (B.silla) B.silla.piernas.visible = B.persona.grupo.visible; };
  // la sombra se apoya en lo que haya debajo de la mano y se abre y aclara cuanto más alta va
  function sombrear(s, p, visible) {
    s.visible = visible;
    if (!visible) return;
    const piso = sueloEn(p.x, p.z), alto = Math.max(0, p.y - piso);
    s.position.set(p.x, piso + 0.5, p.z);
    s.scale.set(26 + alto * 0.35, 1, 22 + alto * 0.3);
    s.material.opacity = 0.55 * Math.max(0, 1 - alto / 140);
  }
  // quien queda entre la cámara y el tablero, o la bandeja, se vuelve casi transparente: se mira en qué punto de la mesa cae lo que tapa.
  // cada persona lleva sus propios materiales para eso
  function velar(B, dt) {
    const P = B.persona, c = camara.position;
    // la cabeza cuenta con el ala del sombrero (32), y quien ya se veló espera a correrse un poco más: sin eso, en el límite titila
    const tapa = [[P.pecho, 0], [P.hombroDer, 0], [P.hombroIzq, 0], [P.tope, 32]].some(([o, ala]) => {
      const w = o.getWorldPosition(V(0, 0, 0)), k = (c.y - Y) / (c.y - w.y), x = c.x + (w.x - c.x) * k, z = c.z + (w.z - c.z) * k;
      const m = (ala + (B.velo < 0.5 ? 6 : 0)) * P.grupo.scale.x * k;
      return k > 1 && (x > borde.x0 - m && x < borde.x1 + m && z > borde.z0 - m && z < borde.z1 + m || Math.abs(x - BAN.x) < BAN.w / 2 + m && Math.abs(z - BAN.z) < BAN.l / 2 + m);
    });
    B.velo += ((tapa ? 0.1 : 1) - B.velo) * (1 - Math.exp(-dt * 6));
    if (!B.mallas) {
      // translúcidos desde el arranque: three arma otro programa para lo opaco y no lo cambia si después se vela
      B.mallas = [];
      [P.grupo, B.der.grupo, B.izq && B.izq.grupo, B.vara, B.silla].forEach(o => o && o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; B.mallas.push(m); } }));
    }
    B.mallas.forEach(m => { m.material.opacity = B.velo; m.material.depthWrite = B.velo > 0.99; });
  }
  const suave = k => k * k * (3 - 2 * k);
  const tramo = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  // mientras espera, cada cual hace lo suyo con la mano izquierda: toma un mate o anota en el cuaderno
  function ritual(B, ahora) {
    const P = B.persona, g = P.grupo, R = B.ritual, t = ahora - R.t0, esc = g.scale.x;
    const apoyo = P.apoyoIzq.getWorldPosition(V(0, 0, 0));
    if (R.tipo === 'mate') {
      const enMesa = g.localToWorld(P.mate.reposo.clone()).add(V(0, 7 * esc, 0));
      const boca = P.labios.getWorldPosition(V(0, 0, 0)).add(V(0, -14 * esc, 0));
      let p, cerrar = t > 650 && t < 4100;
      if (t < 800) p = apoyo.lerp(enMesa, suave(tramo(t, 0, 800)));
      else if (t < 1600) p = enMesa.lerp(boca, suave(tramo(t, 800, 1600)));
      else if (t < 3200) p = boca;
      else if (t < 4000) p = boca.lerp(enMesa, suave(tramo(t, 3200, 4000)));
      else p = enMesa.lerp(apoyo, suave(tramo(t, 4000, 4600)));
      P.sorbo = t > 1500 && t < 3300;
      R.lleva = t >= 800 && t < 4000;
      if (t > 4600) return null;
      return { p, cerrar };
    }
    const hoja = g.localToWorld(P.cuaderno.clone()).add(V(0, 4 * esc, 0));
    if (t < 800) return { p: apoyo.lerp(hoja, suave(tramo(t, 0, 800))), cerrar: false };
    if (t < 3400) {
      const w = (t - 800) / 260, avance = (t - 800) / 2600;
      return { p: hoja.add(V(Math.cos(w) * 1.6 * esc - 6 * esc + avance * 12 * esc, Math.abs(Math.sin(w)) * 1.2 * esc, Math.sin(w) * 1.2 * esc)), cerrar: true };
    }
    if (t > 4000) return null;
    return { p: hoja.lerp(apoyo, suave(tramo(t, 3400, 4000))), cerrar: false };
  }
  const brazoDe = a => brazosVisibles ? brazos.find(B => B.a === a) : null;
  const RIGIDEZ = 8;
  // tu brazo entra por el borde de abajo de la pantalla, del lado derecho, mires desde donde mires:
  // el hombro queda justo fuera de cuadro y la mano descansa ahí abajo, sin tapar el mapa
  function hombroPropio() {
    const rayo = V(0.32, -1.08, 0.5).unproject(camara).sub(camara.position).normalize();
    const lejos = rayo.y < -0.05 ? Math.min(900, (Y + 75 - camara.position.y) / rayo.y) : 300;
    const hombro = camara.position.clone().addScaledVector(rayo, Math.max(60, lejos));
    const frente = camara.getWorldDirection(V(0, 0, 0)).setY(0);
    if (frente.lengthSq() < 1e-4) frente.copy(V(0, 1, 0).applyQuaternion(camara.quaternion)).setY(0);
    frente.normalize();
    const afuera = V(-frente.z, 0, frente.x);
    return { hombro, afuera, apoyo: hombro.clone().addScaledVector(frente, 30).addScaledVector(afuera, -15).setY(Y + 5) };
  }
  function tocar(a, punto) { const B = brazoDe(a); if (B) B.seguir(punto.clone().setY(punto.y + 8), true); }

  // ---------- paso por cuadro ----------
  let antes = performance.now();
  function paso() {
    const ahora = performance.now(), dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
    mundo.step(1 / 60, dt, 4);
    dados.forEach(d => { if (d.enMundo) { d.malla.position.copy(d.cuerpo.position); d.malla.quaternion.copy(d.cuerpo.quaternion); } });
    cartas.forEach(c => { c.malla.position.copy(c.cuerpo.position); c.malla.quaternion.copy(c.cuerpo.quaternion); });

    if (viaje) {
      const k = Math.min(1, (ahora - viaje.t0) / viaje.dura), s = k * k * (3 - 2 * k);
      camara.position.lerpVectors(viaje.p0, viaje.pos, s);
      controles.target.lerpVectors(viaje.m0, viaje.mira, s);
      camara.lookAt(controles.target);
      if (k >= 1) { const l = viaje.listo; viaje = null; l(); }
    }

    brazos.forEach(B => {
      B.vara.visible = false;
      if (B.silla) { const g = B.persona.grupo; B.silla.position.set(g.position.x, Y - HUNDIDA * ESCALA, g.position.z); B.silla.rotation.y = g.rotation.y; B.silla.scale.setScalar(ESCALA); }
      if (!B.der.grupo.visible) { B.sombraDer.visible = false; if (B.sombraIzq) B.sombraIzq.visible = false; return; }
      const P = B.persona, g = P.grupo, { casa, eje, rango } = B.lugar;
      const activo = ahora - B.ultimo <= 1300;
      // sentada, apenas se acomoda en la silla hacia el blanco: lo que no alcanza lo resuelve inclinándose o con la vara
      const sitio = casa.dot(eje);
      const quiere = Math.max(rango[0], sitio - 45, Math.min(rango[1], sitio + 45, (activo ? B.objetivo : casa).dot(eje)));
      const hoy = g.position.dot(eje);
      g.position.addScaledVector(eje, Math.max(-110 * dt, Math.min(110 * dt, (quiere - hoy) * (1 - Math.exp(-dt * 2.5)))));
      const propio = B.asiento === 'sur' ? hombroPropio() : null;
      if (!activo) { g.updateMatrixWorld(true); B.objetivo = propio ? propio.apoyo : P.apoyoDer.getWorldPosition(V(0, 0, 0)); B.cerrar = false; }
      // la mano arranca y frena de a poco, y viaja levantada: cuanto más lejos está del blanco, más alto pasa
      const meta = B.objetivo.clone(), falta2 = Math.hypot(meta.x - B.punta.x, meta.z - B.punta.z);
      meta.y += Math.min(45, falta2 * 0.3);
      B.vel.addScaledVector(meta.sub(B.punta).multiplyScalar(RIGIDEZ * RIGIDEZ).addScaledVector(B.vel, -2 * RIGIDEZ), dt);
      B.punta.addScaledVector(B.vel, dt);
      // si le toca jugar, larga lo que estaba haciendo y el mate vuelve a su lugar
      if (B.ritual && activo) { B.ritual = null; P.sorbo = false; if (P.mate) P.mate.position.copy(P.mate.reposo); }
      if (!B.ritual && !activo && B.izq && ahora > B.proximo && (P.mate || P.cuaderno)) B.ritual = { tipo: P.mate ? 'mate' : 'cuaderno', t0: ahora };
      let izq = null;
      if (B.ritual) {
        g.updateMatrixWorld(true);
        izq = ritual(B, ahora);
        if (!izq) { B.ritual = null; P.sorbo = false; B.proximo = ahora + 9000 + Math.random() * 14000; }
      }
      P.actualizar(activo ? B.punta : izq ? izq.p : V(0, 0, centroZ), activo, ahora, dt);
      g.updateMatrixWorld(true);
      const q = g.quaternion, hombro = propio ? propio.hombro : P.hombroDer.getWorldPosition(V(0, 0, 0));
      let mano = B.punta;
      const falta = mano.distanceTo(hombro) - B.der.largo;
      if (falta > 0) {
        // la vara se sostiene con el codo doblado, cerca del cuerpo, no con el brazo tendido
        mano = hombro.clone().lerp(B.punta, B.der.largo * (1 - 0.2 * Math.min(1, falta / 40)) / B.punta.distanceTo(hombro));
        mano.y = Math.max(mano.y, B.punta.y + 10);
        const d = B.punta.clone().sub(mano), largo = d.length();
        B.vara.visible = true;
        B.vara.position.copy(mano); B.vara.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
        B.vara.palo.scale.y = largo; B.vara.palo.position.y = largo / 2; B.vara.tope.position.y = largo;
      }
      B.der.poner(hombro, mano, B.cerrar || falta > 0, propio ? propio.afuera : V(-1, 0, 0).applyQuaternion(q), Y + 7 * g.scale.x, !activo);
      sombrear(B.sombraDer, mano, true);
      if (B.izq) {
        B.puntaIzq.lerp(izq ? izq.p : P.apoyoIzq.getWorldPosition(V(0, 0, 0)), 1 - Math.exp(-dt * 9));
        B.izq.poner(P.hombroIzq.getWorldPosition(V(0, 0, 0)), B.puntaIzq, izq ? izq.cerrar : false, V(1, 0, 0).applyQuaternion(q), Y + 7 * g.scale.x, !izq);
        sombrear(B.sombraIzq, B.puntaIzq, true);
        // el mate viaja dentro de la mano mientras lo lleva
        if (P.mate) {
          if (B.ritual && B.ritual.lleva) P.mate.position.copy(g.worldToLocal(B.puntaIzq.clone().add(V(0, -4 * g.scale.x, 0))));
          else if (!B.ritual) P.mate.position.copy(P.mate.reposo);
        }
      }
      if (B.asiento !== 'sur') velar(B, dt);
    });

    // la neblina se mide desde donde está la cámara y arranca detrás del tablero: es la carta de las dos primeras rondas y no puede tapar a la gente ni el lugar
    if (escena.fog) { const d = camara.position.distanceTo(controles.target); escena.fog.near = d * 0.9; escena.fog.far = d * 3.2; }
    viento = Math.max(0, viento - dt * 0.4);
    if (particulas.visible) {
      for (let k = 0; k < N; k++) {
        const i = k * 3;
        if (clima === 'cenizas') { posPart[i + 1] -= dt * 9; posPart[i] += dt * 3; }
        else if (clima === 'viento') { posPart[i] += dt * (60 + 260 * viento); posPart[i + 1] += Math.sin(ahora / 300 + k) * dt * 4; }
        else {
          const dx = posPart[i], dz = posPart[i + 2] - centroZ, r = Math.hypot(dx, dz) + 1, w = dt * (0.4 + viento * 1.4);
          posPart[i] = dx * Math.cos(w) - dz * Math.sin(w) - dx * dt * 0.05;
          posPart[i + 2] = centroZ + dx * Math.sin(w) + dz * Math.cos(w) - dz * dt * 0.05;
          posPart[i + 1] += dt * 12 * (1 - r / 400);
        }
        if (posPart[i + 1] < 0 || posPart[i + 1] > 200 || posPart[i] > borde.x1 + 80 || Math.hypot(posPart[i], posPart[i + 2] - centroZ) < 4) sembrar(k);
      }
      geoPart.attributes.position.needsUpdate = true;
    }

    escena.position.set(0, 0, 0);
    if (temblor > 0) {
      temblor = Math.max(0, temblor - dt);
      escena.position.set(azar(-1, 1) * 3 * temblor, azar(-1, 1) * 1.5 * temblor, azar(-1, 1) * 3 * temblor);
    }
  }

  return {
    paso, tirarDados, volverABandeja, soltarCarta, efecto, tocar, crearBrazo, sumarBrazo, moverCamara,
    gesto(a, tipo, ms = 2500) { const B = brazos.find(x => x.a === a); if (B) B.persona.gesto(tipo, ms); },
    pensar(a, si) { const B = brazos.find(x => x.a === a); if (B) B.persona.pensando = si; },
    get viento() { return viento; },
    get ocupada() { return !!viaje; },
    set sonido(f) { sonidoDados = f; },
    mostrarBrazos(si) { brazosVisibles = si; brazos.forEach(mostrar); },
    sentar(fabrica) { fabricaSilla = fabrica; brazos.forEach(B => { sentar1(B); mostrar(B); }); },
    set niebla(c) { colorNiebla = c; if (escena.fog) escena.fog.color.set(c); },
  };
};
