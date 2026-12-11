// Lo que rodea la mesa: un patio de campo, un quincho o un living, a elección en el menú.
// Todo se arma con código; la escala es la de las personas: 300 unidades por metro (el tablero de 1,5 m mide 452).
window.crearHabitacion = function (THREE, { escena, sol, cielo, Y }) {
  const M = 300, PISO = Y - 0.75 * M, ALTO = 2.8 * M;
  const MESA = { x0: -262, x1: 262, z0: -305, z1: 267 };
  const MESITA = { x0: 262, x1: 422, z0: 116, z1: 258 };
  // la sala: el animal da vueltas por una curva entre la mesa con sus sillas y los muebles de las paredes
  const SALA = { x: 850, z: 820 }, VUELTA = { a: 560, b: 520 };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const cubo = new THREE.BoxGeometry(1, 1, 1), recto = new THREE.CylinderGeometry(1, 1, 1, 14), bola = new THREE.SphereGeometry(1, 16, 12);
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
  let semilla = 7;
  const azar = (a = 0, b = 1) => { semilla = semilla * 16807 % 2147483647; return a + (b - a) * semilla / 2147483647; };

  function caja(padre, m, x0, y0, z0, x1, y1, z1) {
    const b = new THREE.Mesh(cubo, m); b.scale.set(x1 - x0, y1 - y0, z1 - z0); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); padre.add(b); return b;
  }
  function palo(padre, m, a, b, r, geo = recto) {
    const d = b.clone().sub(a), p = new THREE.Mesh(geo, m);
    p.scale.set(r, d.length(), r); p.position.copy(a).addScaledVector(d, 0.5); p.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    padre.add(p); return p;
  }
  function bulto(padre, m, x, y, z, sx, sy, sz, geo = bola) { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); padre.add(b); return b; }
  function textura(w, h, dibujar, rx = 1, ry = 1) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
    return t;
  }
  function madera(color, rx, ry) {
    const t = new THREE.TextureLoader().load(window.MADERA);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.8 });
  }

  // ---------- la mesa: tablero de verdad con canto, faldón y patas; el piso queda 75 cm más abajo ----------
  function mesaDe(modo, g) {
    const tono = { campo: '#9C876A', quincho: '#7A5C40', living: '#5A4030' }[modo];
    const tapa = madera(tono, 1.1, 1.2), lisa = madera(tono, 0.3, 1);
    const top = caja(g, tapa, MESA.x0, Y - 12, MESA.z0, MESA.x1, Y, MESA.z1); top.receiveShadow = true;
    const t2 = caja(g, tapa, MESITA.x0, Y - 12, MESITA.z0, MESITA.x1, Y, MESITA.z1); t2.receiveShadow = true;
    const bajo = Y - 12, fal = Y - 44, a = 24;
    if (modo !== 'campo') {
      caja(g, lisa, MESA.x0 + a, fal, MESA.z0 + a, MESA.x1 - a, bajo, MESA.z0 + a + 4);
      caja(g, lisa, MESA.x0 + a, fal, MESA.z1 - a - 4, MESA.x1 - a, bajo, MESA.z1 - a);
      caja(g, lisa, MESA.x0 + a, fal, MESA.z0 + a, MESA.x0 + a + 4, bajo, MESA.z1 - a);
      caja(g, lisa, MESA.x1 - a - 4, fal, MESA.z0 + a, MESA.x1 - a, bajo, MESA.z1 - a);
    }
    const esquinas = [[MESA.x0 + 40, MESA.z0 + 40], [MESA.x1 - 40, MESA.z0 + 40], [MESA.x0 + 40, MESA.z1 - 40], [MESA.x1 - 40, MESA.z1 - 40]];
    if (modo === 'campo') {
      // tablones sobre dos caballetes, como en las yerras y las carneadas
      for (const x of [MESA.x0 + 70, MESA.x1 - 70]) {
        for (const s of [-1, 1]) for (const z of [MESA.z0 + 60, MESA.z1 - 60]) palo(g, lisa, V(x + s * 70, PISO, z), V(x, bajo, z), 8);
        palo(g, lisa, V(x, bajo - 6, MESA.z0 + 50), V(x, bajo - 6, MESA.z1 - 50), 9);
        palo(g, lisa, V(x - 42, PISO + 90, MESA.z0 + 60), V(x + 42, PISO + 90, MESA.z0 + 60), 5);
        palo(g, lisa, V(x - 42, PISO + 90, MESA.z1 - 60), V(x + 42, PISO + 90, MESA.z1 - 60), 5);
      }
      // juntas entre tablones
      const junta = mat('#2B2219');
      for (let k = 1; k < 5; k++) { const z = MESA.z0 + (MESA.z1 - MESA.z0) * k / 5; caja(g, junta, MESA.x0, Y - 0.6, z - 1, MESA.x1, Y + 0.15, z + 1); }
    } else if (modo === 'quincho') {
      // algarrobo macizo de patas cuadradas con travesaño bajo
      esquinas.forEach(([x, z]) => caja(g, lisa, x - 13, PISO, z - 13, x + 13, bajo, z + 13));
      palo(g, lisa, V(MESA.x0 + 40, PISO + 70, 0), V(MESA.x1 - 40, PISO + 70, 0), 7);
      for (const x of [MESA.x0 + 40, MESA.x1 - 40]) caja(g, lisa, x - 6, PISO + 62, MESA.z0 + 40, x + 6, PISO + 76, MESA.z1 - 40);
    } else {
      // patas torneadas de comedor
      const torno = new THREE.LatheGeometry([[0, 0], [7, 0], [8, 10], [6, 40], [9, 70], [12, 100], [10, 120], [13, 150], [13, 185], [0, 185]].map(([r, y]) => new THREE.Vector2(r, y / 185)), 16);
      esquinas.forEach(([x, z]) => { const p = new THREE.Mesh(torno, lisa); p.scale.set(1, bajo - PISO, 1); p.position.set(x, PISO, z); g.add(p); });
    }
    // la mesita de los dados, a la misma altura
    [[MESITA.x0 + 22, MESITA.z0 + 22], [MESITA.x1 - 22, MESITA.z0 + 22], [MESITA.x0 + 22, MESITA.z1 - 22], [MESITA.x1 - 22, MESITA.z1 - 22]]
      .forEach(([x, z]) => caja(g, lisa, x - 8, PISO, z - 8, x + 8, bajo, z + 8));
  }

  // ---------- sillas: van en el lugar de cada persona y se corren con ella; unidades de la persona (escala 2) ----------
  const SUELO = (PISO - (Y - 36)) / 2, ASIENTO = -27;
  const PANTALON = mat('#3F3A33', { roughness: 0.95 }), ZAPATO = mat('#2A2420', { roughness: 0.7 });
  function silla(modo) {
    const g = new THREE.Group();
    if (modo === 'campo') {
      // silla de paja: palos redondos, asiento tejido y respaldo de escalera
      const palos = mat('#7A5A3A'), paja = mat('#B4A06A', { map: textura(64, 64, (c) => {
        c.fillStyle = '#B4A06A'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#8A7748'; c.lineWidth = 3;
        for (let k = 0; k < 64; k += 8) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 64, 64); c.moveTo(k + 64, 0); c.lineTo(k, 64); c.stroke(); }
      }, 3, 3) });
      for (const x of [-20, 20]) {
        palo(g, palos, V(x, SUELO, 12), V(x, ASIENTO, 12), 1.8);
        palo(g, palos, V(x, SUELO, -24), V(x, 42, -27), 2);
        palo(g, palos, V(x, SUELO + 14, -24), V(x, SUELO + 14, 12), 1);
      }
      caja(g, paja, -20, ASIENTO - 3, -24, 20, ASIENTO, 12);
      for (const y of [8, 22, 35]) caja(g, palos, -20, y, -27, 20, y + 5, -25.5);
    } else if (modo === 'quincho') {
      // algarrobo con asiento y respaldo de cuero crudo clavado con tachas
      const palos = mat('#5C3E28'), cuero = mat('#A88B62', { roughness: 0.7 }), tacha = mat('#8C8579', { metalness: 0.7, roughness: 0.4 });
      for (const x of [-20, 20]) {
        caja(g, palos, x - 2, SUELO, 10, x + 2, ASIENTO, 14);
        caja(g, palos, x - 2, SUELO, -26, x + 2, 26, -22);
        caja(g, palos, x - 1.2, SUELO + 16, -24, x + 1.2, SUELO + 19, 12);
      }
      caja(g, cuero, -21, ASIENTO - 2, -25, 21, ASIENTO, 13);
      const resp = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 16, 16, 1, true, Math.PI - 0.75, 1.5), mat('#A88B62', { roughness: 0.7, side: THREE.DoubleSide }));
      resp.position.set(0, 14, 4); g.add(resp);
      for (let k = -4; k <= 4; k++) bulto(g, tacha, k * 4.6, ASIENTO + 0.3, 13, 0.9, 0.9, 0.9);
    } else {
      // silla de comedor tapizada, respaldo alto con marco
      const palos = mat('#3A2A1E', { roughness: 0.5 }), tapiz = mat('#4D5A44', { roughness: 1, map: textura(32, 32, (c) => {
        c.fillStyle = '#4D5A44'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#5C6A52'; for (let k = 0; k < 32; k += 4) c.fillRect(k, 0, 2, 32);
      }, 4, 4) });
      for (const x of [-19, 19]) {
        palo(g, palos, V(x, SUELO, 11), V(x, ASIENTO, 11), 1.9);
        palo(g, palos, V(x, SUELO, -22), V(x, 48, -28), 2);
      }
      bulto(g, tapiz, 0, ASIENTO - 1, -6, 42, 4, 38, cubo);
      bulto(g, tapiz, 0, ASIENTO + 1.5, -6, 20, 3, 18, bola);
      caja(g, palos, -19, 44, -29, 19, 48, -26);
      const panel = caja(g, tapiz, -16, 4, -28, 16, 42, -25.5); panel.rotation.x = 0.06;
    }
    // caderas y piernas: lo que la mesa no tapa de quien está sentada
    const piernas = new THREE.Group(); g.add(piernas); g.piernas = piernas;
    bulto(piernas, PANTALON, 0, -13, -2, 20, 15, 15);
    caja(piernas, PANTALON, -19, ASIENTO, -14, 19, 2, 12);
    for (const s of [-1, 1]) {
      palo(piernas, PANTALON, V(s * 10, ASIENTO + 7, 0), V(s * 10, ASIENTO + 7, 36), 8);
      palo(piernas, PANTALON, V(s * 10, ASIENTO + 7, 36), V(s * 10, SUELO + 4, 40), 6.4);
      bulto(piernas, ZAPATO, s * 10, SUELO + 2.5, 44, 5.5, 3, 11);
    }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    return g;
  }

  // ---------- un reloj con la hora de verdad ----------
  const relojes = [];
  function reloj(padre, radio, marco) {
    const g = new THREE.Group(); padre.add(g);
    const cara = textura(256, 256, (c) => {
      c.fillStyle = '#E4DCCB'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
      c.fillStyle = '#1A140E'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 30px "Vollkorn SC"';
      for (let h = 1; h <= 12; h++) { const a = h / 12 * Math.PI * 2; c.fillText(String(h), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }
      for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2, r0 = k % 5 ? 116 : 110; c.lineWidth = k % 5 ? 2 : 4; c.beginPath(); c.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); c.lineTo(128 + Math.sin(a) * 122, 128 - Math.cos(a) * 122); c.strokeStyle = '#1A140E'; c.stroke(); }
    });
    const disco = new THREE.Mesh(new THREE.CircleGeometry(radio, 40), new THREE.MeshStandardMaterial({ map: cara, roughness: 0.6 })); disco.position.z = 1; g.add(disco);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(radio + 2, 3.5, 8, 40), mat(marco, { roughness: 0.5 })); aro.position.z = 1; g.add(aro);
    const negro = mat('#1A140E', { roughness: 0.5 }), aguja = (largo, ancho, z) => {
      const p = new THREE.Group(); p.position.z = z; g.add(p); caja(p, negro, -ancho / 2, -largo * 0.15, 0, ancho / 2, largo, 0.8); return p;
    };
    relojes.push({ hora: aguja(radio * 0.5, 4, 2), minuto: aguja(radio * 0.78, 2.8, 3), segundo: aguja(radio * 0.85, 1, 4) });
    return g;
  }

  // ---------- animales: perro, perro salchicha o gato, todos con el mismo esqueleto de cuatro patas ----------
  function animal(tipo) {
    const P = {
      perro: { largo: 150, pata: 110, cuerpo: 38, pelo: '#2A2420', mancha: '#E9E3D6', orejas: 'caidas', cola: 70 },
      salchicha: { largo: 150, pata: 40, cuerpo: 30, pelo: '#5C3A22', mancha: '#3A2517', orejas: 'largas', cola: 55 },
      gato: { largo: 110, pata: 62, cuerpo: 24, pelo: '#8F826E', mancha: '#4A4136', orejas: 'paradas', cola: 90 },
    }[tipo];
    const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo);
    // atigrado o manchado: el pelaje se lee por la trama, no solo por el color
    const piel = new THREE.MeshStandardMaterial({ roughness: 0.95, map: textura(64, 64, (c) => {
      c.fillStyle = P.pelo; c.fillRect(0, 0, 64, 64); c.fillStyle = P.mancha;
      if (tipo === 'gato') for (let k = 0; k < 64; k += 11) c.fillRect(k, 0, 4, 64);
      else if (tipo === 'perro') { c.beginPath(); c.ellipse(20, 40, 16, 12, 0.4, 0, 7); c.ellipse(50, 12, 10, 8, 0, 0, 7); c.fill(); }
    }) }), claro = mat(P.mancha, { roughness: 0.95 }), negro = mat('#140F0B', { roughness: 0.3 });
    const alto = P.pata + P.cuerpo;
    bulto(cuerpo, piel, 0, alto, 0, P.largo / 2, P.cuerpo, P.cuerpo * 0.95);
    if (tipo === 'perro') bulto(cuerpo, claro, P.largo * 0.32, alto - P.cuerpo * 0.35, 0, P.cuerpo * 0.7, P.cuerpo * 0.75, P.cuerpo * 0.8);
    const patas = [];
    for (const [x, fase] of [[0.32, 0], [-0.32, Math.PI]]) for (const s of [-1, 1]) {
      const p = new THREE.Group(); p.position.set(P.largo * x, alto - P.cuerpo * 0.3, s * P.cuerpo * 0.55); cuerpo.add(p);
      palo(p, piel, V(0, 0, 0), V(0, -(P.pata + P.cuerpo * 0.3) + 6, 0), Math.max(6, P.cuerpo * 0.28));
      bulto(p, tipo === 'perro' ? claro : piel, 3, -(P.pata + P.cuerpo * 0.3) + 5, 0, 10, 5, 8);
      p.fase = fase + (s > 0 ? Math.PI : 0); patas.push(p);
    }
    const cabeza = new THREE.Group(); cabeza.position.set(P.largo * 0.5, alto + P.cuerpo * 0.55, 0); cuerpo.add(cabeza);
    const cr = tipo === 'gato' ? 22 : 26;
    bulto(cabeza, piel, 0, 0, 0, cr, cr * 0.9, cr * 0.85);
    bulto(cabeza, tipo === 'perro' ? claro : piel, cr * 0.9, -cr * 0.25, 0, cr * (tipo === 'gato' ? 0.45 : 0.8), cr * 0.45, cr * 0.5);
    bulto(cabeza, negro, cr * (tipo === 'gato' ? 1.3 : 1.65), -cr * 0.12, 0, 4, 3.5, 4.5);
    for (const s of [-1, 1]) {
      bulto(cabeza, negro, cr * 0.62, cr * 0.25, s * cr * 0.48, 3.4, 3.4, 3.4);
      if (P.orejas === 'paradas') { const o = bulto(cabeza, piel, -2, cr * 0.95, s * cr * 0.5, 9, 16, 5, new THREE.ConeGeometry(1, 1, 4)); o.rotation.x = s * 0.25; }
      else { const o = bulto(cabeza, piel, -4, -cr * (P.orejas === 'largas' ? 0.25 : 0.05), s * cr * 0.92, 7, P.orejas === 'largas' ? 24 : 15, 13); o.rotation.x = s * 0.2; }
    }
    const cola = new THREE.Group(); cola.position.set(-P.largo * 0.48, alto + P.cuerpo * 0.3, 0); cuerpo.add(cola);
    palo(cola, piel, V(0, 0, 0), V(-P.cola * 0.55, tipo === 'gato' ? P.cola * 0.8 : P.cola * 0.45, 0), tipo === 'gato' ? 4.5 : 5.5);
    g.traverse(m => { if (m.isMesh) m.castShadow = false; });

    // da vueltas a la mesa por una curva cerrada, a ratos se para a olfatear y a veces se vuelve
    const curva = [], largos = [0];
    for (let k = 0; k <= 400; k++) {
      const t = k / 400 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      curva.push(V(VUELTA.a * Math.sign(c) * Math.abs(c) ** 0.5, PISO, VUELTA.b * Math.sign(s) * Math.abs(s) ** 0.5));
      if (k) largos.push(largos[k - 1] + curva[k].distanceTo(curva[k - 1]));
    }
    const total = largos[400], veloz = tipo === 'gato' ? 55 : tipo === 'salchicha' ? 50 : 75;
    const E = { s: azar(0, total), sentido: 1, vel: 0, quieto: 0, hasta: 3, fase: 0, t: 0 };
    const en = s => { s = ((s % total) + total) % total; let k = 0; while (largos[k + 1] < s) k++; return curva[k].clone().lerp(curva[k + 1], (s - largos[k]) / (largos[k + 1] - largos[k])); };
    g.position.copy(en(E.s));
    return {
      g,
      paso(dt) {
        E.t += dt;
        if (E.t > E.hasta) {
          E.t = 0;
          if (E.quieto) { E.quieto = 0; E.hasta = azar(6, 15); if (azar() < 0.3) E.sentido *= -1; }
          else { E.quieto = 1; E.hasta = azar(2, 6); }
        }
        E.vel += ((E.quieto ? 0 : veloz) - E.vel) * (1 - Math.exp(-dt * 3));
        E.s += E.vel * E.sentido * dt;
        const aqui = en(E.s), luego = en(E.s + 8 * E.sentido);
        g.position.copy(aqui);
        const quiere = Math.atan2(-(luego.z - aqui.z), luego.x - aqui.x);
        let giro = quiere - g.rotation.y; giro = Math.atan2(Math.sin(giro), Math.cos(giro));
        g.rotation.y += giro * (1 - Math.exp(-dt * 6));
        E.fase += dt * E.vel / (P.pata * 0.35);
        const paso = Math.min(1, E.vel / veloz);
        patas.forEach(p => { p.rotation.z = Math.sin(E.fase + p.fase) * 0.5 * paso; });
        cuerpo.position.y = Math.abs(Math.sin(E.fase)) * 3 * paso;
        // quieto baja la cabeza a olfatear; caminando la lleva alta
        cabeza.rotation.z += ((E.quieto ? -0.45 : 0.05) - cabeza.rotation.z) * (1 - Math.exp(-dt * 3));
        cola.rotation.x = Math.sin(E.t * (tipo === 'gato' ? 2 : 9)) * (tipo === 'gato' ? 0.25 : 0.45);
      },
    };
  }

  // ---------- paredes: cada mueble cuelga de una pared y se esconde si la cámara pasa del otro lado ----------
  function pared(raiz, cara, normal, punto) { const g = new THREE.Group(); raiz.add(g); g.add(cara); muros.push({ g, normal, punto }); return g; }
  let muros = [];
  function sala(raiz, texPared, texPiso, techo, alto = ALTO) {
    const { x, z } = SALA;
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(2 * x, 2 * z), new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.9 }));
    suelo.rotation.x = -Math.PI / 2; suelo.position.y = PISO; suelo.receiveShadow = true; raiz.add(suelo);
    const cielorraso = new THREE.Mesh(new THREE.PlaneGeometry(2 * x, 2 * z), techo);
    cielorraso.rotation.x = Math.PI / 2; cielorraso.position.y = PISO + alto;
    const lado = (ancho, rx) => { const t = texPared.clone(); t.needsUpdate = true; t.repeat.set(rx, alto / 300); return new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); };
    const n = lado(2 * x, 2 * x / 300); n.position.set(0, PISO + alto / 2, -z);
    const s = lado(2 * x, 2 * x / 300); s.position.set(0, PISO + alto / 2, z); s.rotation.y = Math.PI;
    const o = lado(2 * z, 2 * z / 300); o.position.set(-x, PISO + alto / 2, 0); o.rotation.y = Math.PI / 2;
    const e = lado(2 * z, 2 * z / 300); e.position.set(x, PISO + alto / 2, 0); e.rotation.y = -Math.PI / 2;
    return {
      norte: pared(raiz, n, V(0, 0, 1), V(0, 0, -z)), sur: pared(raiz, s, V(0, 0, -1), V(0, 0, z)),
      oeste: pared(raiz, o, V(1, 0, 0), V(-x, 0, 0)), este: pared(raiz, e, V(-1, 0, 0), V(x, 0, 0)),
      // desde arriba del techo, las vigas taparían el tablero
      techo: pared(raiz, cielorraso, V(0, -1, 0), V(0, PISO + alto - 40, 0)),
    };
  }
  const zocalo = (p, m, largo) => caja(p, m, -largo / 2, PISO, 0, largo / 2, PISO + 30, 6);

  // ---------- el campo: patio de tierra bajo el cielo, alambrado, molino con tanque australiano y caldenes ----------
  function campo(raiz, cosas) {
    const R = 2350;
    const pasto = textura(256, 256, (c) => {
      c.fillStyle = '#8F8A5C'; c.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 2600; k++) { c.strokeStyle = ['#A39B68', '#74784A', '#B1A673', '#6A6A42'][k % 4]; c.lineWidth = 1.5; const x = azar(0, 256), y = azar(0, 256); c.beginPath(); c.moveTo(x, y); c.lineTo(x + azar(-3, 3), y - azar(4, 10)); c.stroke(); }
    }, 60, 60);
    const suelo = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ map: pasto, roughness: 1 }));
    suelo.rotation.x = -Math.PI / 2; suelo.position.y = PISO; suelo.receiveShadow = true; raiz.add(suelo);
    const tierra = textura(256, 256, (c) => {
      c.fillStyle = '#8A7556'; c.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 900; k++) { c.fillStyle = ['#7A6648', '#9A8562', '#6E5C42'][k % 3]; c.fillRect(azar(0, 256), azar(0, 256), azar(1, 4), azar(1, 3)); }
    }, 8, 8);
    const patio = new THREE.Mesh(new THREE.CircleGeometry(820, 48), new THREE.MeshStandardMaterial({ map: tierra, roughness: 1, transparent: true, alphaMap: textura(128, 128, (c) => {
      const d = c.createRadialGradient(64, 64, 40, 64, 64, 64); d.addColorStop(0, '#FFFFFF'); d.addColorStop(1, '#000000'); c.fillStyle = d; c.fillRect(0, 0, 128, 128);
    }) }));
    patio.rotation.x = -Math.PI / 2; patio.position.y = PISO + 0.8; patio.receiveShadow = true; raiz.add(patio);
    // cielo de la tarde, más claro y polvoriento contra el horizonte
    const cieloGeo = new THREE.SphereGeometry(R + 50, 32, 16), col = [], pos = cieloGeo.attributes.position;
    const abajo = new THREE.Color('#D6CFBE'), arriba = new THREE.Color('#7F9DB0');
    for (let k = 0; k < pos.count; k++) { const t = Math.max(0, Math.min(1, (pos.getY(k)) / 1300)); const c = abajo.clone().lerp(arriba, Math.sqrt(t)); col.push(c.r, c.g, c.b); }
    cieloGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const boveda = new THREE.Mesh(cieloGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
    boveda.position.y = PISO; raiz.add(boveda);

    // caldenes: tronco torcido y copa ancha y chata
    const corteza = mat('#4A3A2C', { roughness: 1 }), hojas = [mat('#4E5A35', { flatShading: true }), mat('#626C3E', { flatShading: true })];
    const ico = new THREE.IcosahedronGeometry(1, 1);
    function calden(x, z, s) {
      const g = new THREE.Group(); g.position.set(x, PISO, z); g.rotation.y = azar(0, 6); raiz.add(g);
      const cruz = V(azar(-60, 60) * s, 380 * s, azar(-40, 40) * s);
      palo(g, corteza, V(0, 0, 0), cruz, 52 * s);
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * Math.PI * 2 + azar(-0.4, 0.4), punta = cruz.clone().add(V(Math.cos(a) * 330 * s, azar(150, 260) * s, Math.sin(a) * 300 * s));
        palo(g, corteza, cruz, punta, 22 * s);
        bulto(g, hojas[k % 2], punta.x, punta.y + 40 * s, punta.z, azar(240, 320) * s, azar(85, 120) * s, azar(220, 300) * s, ico);
      }
      bulto(g, hojas[0], cruz.x, cruz.y + 300 * s, cruz.z, 330 * s, 110 * s, 320 * s, ico);
    }
    [[-1250, -1500, 1], [-1900, -350, 0.85], [1700, -900, 1.1], [-1500, 1300, 0.9], [1350, 1500, 0.8], [-300, -2000, 0.7]].forEach(c => calden(...c));

    // alambrado de cinco hilos con postes de caldén y una tranquera
    const postes = [];
    for (let x = -2200; x <= 2200; x += 160) if (Math.abs(x + 400) > 230) postes.push([x, -1150]);
    for (let z = -1150; z <= 1900; z += 160) postes.push([1250, z]);
    const instPostes = new THREE.InstancedMesh(recto, mat('#5B4734', { roughness: 1 }), postes.length), m4 = new THREE.Matrix4();
    postes.forEach(([x, z], k) => { m4.compose(V(x, PISO + 120, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(azar(-0.04, 0.04), 0, azar(-0.04, 0.04))), V(7, 240, 7)); instPostes.setMatrixAt(k, m4); });
    raiz.add(instPostes);
    const hilos = [];
    for (let h = 0; h < 5; h++) {
      const y = PISO + 45 + h * 42;
      hilos.push(-2200, y, -1150, -630, y, -1150, -170, y, -1150, 2200, y, -1150, 1250, y, -1150, 1250, y, 1900);
    }
    const geoHilos = new THREE.BufferGeometry(); geoHilos.setAttribute('position', new THREE.Float32BufferAttribute(hilos, 3));
    raiz.add(new THREE.LineSegments(geoHilos, new THREE.LineBasicMaterial({ color: '#4A4641' })));
    const tranquera = new THREE.Group(); tranquera.position.set(-630, PISO, -1150); raiz.add(tranquera);
    const tabla = mat('#8C7B62', { roughness: 1 });
    for (let k = 0; k < 5; k++) caja(tranquera, tabla, 0, 40 + k * 45, -3, 460, 52 + k * 45, 3);
    palo(tranquera, tabla, V(0, 40, 0), V(460, 232, 0), 4);
    caja(tranquera, tabla, 0, 0, -5, 12, 250, 5); caja(tranquera, tabla, 448, 0, -5, 460, 250, 5);

    // molino a viento con tanque australiano y bebedero
    const molino = new THREE.Group(); molino.position.set(750, PISO, -1750); raiz.add(molino);
    const hierro = mat('#6F7272', { metalness: 0.5, roughness: 0.6 });
    const ALT = 1500;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) palo(molino, hierro, V(sx * 120, 0, sz * 120), V(sx * 18, ALT, sz * 18), 4);
    for (let k = 1; k < 6; k++) {
      const y = ALT * k / 6, r = 120 - 102 * k / 6;
      for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) palo(molino, hierro, V(a[0] * r, y, a[1] * r), V(b[0] * r, y, b[1] * r), 2.5);
    }
    const cabezal = new THREE.Group(); cabezal.position.y = ALT + 20; cabezal.rotation.y = 0.6; molino.add(cabezal);
    const rueda = new THREE.Group(); rueda.position.set(0, 0, 60); cabezal.add(rueda);
    const chapa = mat('#9A9C98', { metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide });
    for (let k = 0; k < 18; k++) {
      const a = new THREE.Group(); a.rotation.z = k / 18 * Math.PI * 2; rueda.add(a);
      const aspa = caja(a, chapa, -14, 60, -1, 14, 230, 1); aspa.rotation.y = 0.5;
    }
    const aro = new THREE.Mesh(new THREE.TorusGeometry(150, 2.5, 6, 36), hierro); rueda.add(aro);
    bulto(rueda, hierro, 0, 0, 0, 22, 22, 22);
    caja(cabezal, hierro, -6, -6, -320, 6, 6, 40);
    caja(cabezal, chapa, -2, -70, -420, 2, 90, -300);
    cosas.rueda = rueda;
    const tanque = new THREE.Mesh(new THREE.CylinderGeometry(420, 420, 190, 40, 1, true), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55, metalness: 0.4, map: textura(256, 32, (c) => {
      for (let x = 0; x < 256; x += 8) { c.fillStyle = x % 16 ? '#8E9293' : '#6E7273'; c.fillRect(x, 0, 8, 32); }
    }, 14, 1) }));
    tanque.position.set(1350, PISO + 95, -1650); raiz.add(tanque);
    const agua = new THREE.Mesh(new THREE.CircleGeometry(415, 40), mat('#5B6E6E', { roughness: 0.2 })); agua.rotation.x = -Math.PI / 2; agua.position.set(1350, PISO + 165, -1650); raiz.add(agua);
    caja(raiz, mat('#8C8C86', { roughness: 0.8 }), 1150, PISO, -1225, 1500, PISO + 70, -1170);

    // matas de paja vizcachera sueltas por el campo
    const matas = [];
    for (let k = 0; k < 140; k++) { const r = azar(950, 2200), a = azar(0, 6.3); matas.push([Math.cos(a) * r, Math.sin(a) * r, azar(0.7, 1.4)]); }
    const instMatas = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 6), mat('#A79A62', { roughness: 1, flatShading: true }), matas.length);
    matas.forEach(([x, z, s], k) => { m4.compose(V(x, PISO + 30 * s, z), new THREE.Quaternion(), V(34 * s, 60 * s, 34 * s)); instMatas.setMatrixAt(k, m4); });
    raiz.add(instMatas);
  }

  // ---------- el quincho: ladrillo, techo de cañizo, parrilla con brasas, mesada y reloj ----------
  function quincho(raiz, cosas) {
    const ladrillo = textura(256, 128, (c) => {
      c.fillStyle = '#A39582'; c.fillRect(0, 0, 256, 128);
      for (let f = 0; f < 8; f++) for (let k = -1; k < 5; k++) {
        c.fillStyle = ['#6B4535', '#5E3E30', '#74503D', '#654233'][(f * 7 + k * 3 + 8) % 4];
        c.fillRect(k * 64 + (f % 2) * 32 + 3, f * 16 + 3, 58, 11);
      }
    });
    const lajas = textura(256, 256, (c) => {
      c.fillStyle = '#5E584C'; c.fillRect(0, 0, 256, 256);
      for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) {
        c.fillStyle = ['#8E8574', '#9A8F7B', '#7F7766', '#A39985'][(f + k * 3) % 4];
        const x = k * 64 + azar(2, 6), y = f * 64 + azar(2, 6);
        c.beginPath(); c.moveTo(x, y + azar(0, 6)); c.lineTo(x + 58 - azar(0, 6), y); c.lineTo(x + 58, y + 58 - azar(0, 6)); c.lineTo(x + azar(0, 6), y + 58); c.fill();
      }
    }, 10, 10);
    const canizo = new THREE.MeshStandardMaterial({ roughness: 1, map: textura(128, 128, (c) => {
      for (let k = 0; k < 128; k += 4) { c.fillStyle = k % 8 ? '#B9A57A' : '#A08B60'; c.fillRect(k, 0, 4, 128); }
    }, 14, 4) });
    const W = sala(raiz, ladrillo, lajas, canizo);
    const tirante = madera('#5E4430', 0.2, 2);
    for (let x = -SALA.x + 100; x < SALA.x; x += 280) caja(W.techo, tirante, x - 12, PISO + ALTO - 36, -SALA.z, x + 12, PISO + ALTO, SALA.z);

    // parrilla de material contra la pared norte, con campana y chimenea
    const P = new THREE.Group(); P.position.set(-200, 0, -SALA.z); W.norte.add(P);
    const mlad = new THREE.MeshStandardMaterial({ map: ladrillo.clone(), roughness: 0.95 }); mlad.map.needsUpdate = true; mlad.map.repeat.set(2, 1);
    const negro = mat('#1F1B17', { roughness: 0.6, metalness: 0.4 });
    caja(P, mlad, -260, PISO, 0, -200, PISO + 330, 170);
    caja(P, mlad, 200, PISO, 0, 260, PISO + 330, 170);
    caja(P, mlad, -200, PISO, 0, 200, PISO + 150, 170);
    caja(P, mat('#4A433B'), -200, PISO + 150, 0, 200, PISO + 156, 170);
    const campana = new THREE.Mesh(new THREE.CylinderGeometry(70, 290, 260, 4, 1), mlad);
    campana.rotation.y = Math.PI / 4; campana.scale.z = 0.62; campana.position.set(0, PISO + 460, 90); P.add(campana);
    caja(P, mlad, -70, PISO + 590, 0, 70, PISO + ALTO, 110);
    // brasas de caldén que respiran debajo de la parrilla
    const brasa = new THREE.MeshStandardMaterial({ color: '#3A2A22', emissive: '#E0662A', emissiveIntensity: 0.9, roughness: 0.9 });
    const ceniza = mat('#6E6A64', { roughness: 1 });
    for (let k = 0; k < 46; k++) {
      const b = bulto(P, k % 3 ? brasa : ceniza, azar(-170, 170), PISO + 160, azar(25, 150), azar(9, 16), azar(4, 8), azar(8, 13), new THREE.IcosahedronGeometry(1, 0));
      b.rotation.set(azar(0, 3), azar(0, 3), 0);
    }
    cosas.brasa = brasa;
    for (let k = -180; k <= 180; k += 12) palo(P, negro, V(k, PISO + 215, 20), V(k, PISO + 215, 160), 1.3);
    palo(P, negro, V(-190, PISO + 215, 20), V(190, PISO + 215, 20), 2); palo(P, negro, V(-190, PISO + 215, 160), V(190, PISO + 215, 160), 2);
    for (const s of [-1, 1]) palo(P, negro, V(s * 190, PISO + 156, 30), V(s * 190, PISO + 215, 30), 2.5);
    // tira de asado y chorizos
    const carne = mat('#6E3B2A', { roughness: 0.7 }), hueso = mat('#D8CDB6', { roughness: 0.6 });
    for (let k = 0; k < 2; k++) {
      caja(P, carne, -150 + k * 120, PISO + 217, 40, -40 + k * 120, PISO + 226, 120);
      for (let h = 0; h < 4; h++) caja(P, hueso, -140 + k * 120 + h * 27, PISO + 225, 42, -134 + k * 120 + h * 27, PISO + 228, 118);
    }
    for (let k = 0; k < 5; k++) palo(P, mat('#5A2A22', { roughness: 0.5 }), V(110 + k * 14, PISO + 223, 40), V(110 + k * 14, PISO + 223, 135), 6);
    // leña apilada al costado
    for (let f = 0; f < 4; f++) for (let k = 0; k < 6 - f; k++) {
      const x = 310 + k * 32 + f * 16;
      palo(P, mat(k % 2 ? '#5C4433' : '#6B5039', { roughness: 1 }), V(x, PISO + 16 + f * 28, 20), V(x + azar(-4, 4), PISO + 16 + f * 28, 150), 15);
    }
    cosas.fuego = new THREE.PointLight('#FF9A55', 0.9, 1500, 0); cosas.fuego.position.set(-200, PISO + 260, -SALA.z + 260); raiz.add(cosas.fuego);

    // mesada de material con azulejos contra la pared oeste: damajuana, sifón y pava
    const Me = new THREE.Group(); Me.position.set(-SALA.x, 0, -120); W.oeste.add(Me);
    const azulejo = new THREE.MeshStandardMaterial({ roughness: 0.4, map: textura(64, 64, (c) => {
      c.fillStyle = '#C9C3B4'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#E1DCCF'; c.fillRect(2, 2, 28, 28); c.fillRect(34, 34, 28, 28); c.fillStyle = '#D6D0C1'; c.fillRect(34, 2, 28, 28); c.fillRect(2, 34, 28, 28);
    }, 2, 12) });
    caja(Me, azulejo, 0, PISO, -380, 170, PISO + 260, 380);
    caja(Me, mat('#3E3B38', { roughness: 0.35 }), 0, PISO + 260, -390, 185, PISO + 275, 390);
    caja(Me, mat('#9FA3A4', { metalness: 0.8, roughness: 0.3 }), 40, PISO + 262, 120, 150, PISO + 276, 300);
    const vidrioV = new THREE.MeshStandardMaterial({ color: '#2F4A2E', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 });
    bulto(Me, vidrioV, 90, PISO + 330, -250, 48, 55, 48); palo(Me, vidrioV, V(90, PISO + 370, -250), V(90, PISO + 420, -250), 11);
    caja(Me, mat('#6B5A44', { roughness: 1 }), 50, PISO + 275, -320, 130, PISO + 300, -180);
    const sifon = new THREE.MeshStandardMaterial({ color: '#5E7F96', roughness: 0.1, transparent: true, opacity: 0.8 });
    palo(Me, sifon, V(100, PISO + 275, -40), V(100, PISO + 390, -40), 22); palo(Me, hueso, V(100, PISO + 390, -40), V(100, PISO + 425, -40), 15);
    palo(Me, negro, V(100, PISO + 412, -40), V(140, PISO + 418, -40), 4);
    palo(Me, mat('#8A8E8F', { metalness: 0.8, roughness: 0.3 }), V(100, PISO + 275, 40), V(100, PISO + 345, 40), 30);
    // estante con frascos sobre la mesada
    caja(Me, tirante, 0, PISO + 560, -300, 70, PISO + 570, 300);
    for (let k = 0; k < 7; k++) palo(Me, new THREE.MeshStandardMaterial({ color: ['#8C7A4A', '#5A6B3E', '#7A4A3A', '#A3966E'][k % 4], roughness: 0.3, transparent: true, opacity: 0.85 }), V(35, PISO + 570, -260 + k * 80), V(35, PISO + 570 + azar(50, 80), -260 + k * 80), azar(16, 22));

    // reloj de pared sobre la puerta del este
    const rel = reloj(W.este, 70, '#3A2A1E'); rel.position.set(SALA.x - 2, PISO + 560, 120); rel.rotation.y = -Math.PI / 2;
    const puerta = new THREE.Group(); puerta.position.set(SALA.x, 0, 120); puerta.rotation.y = -Math.PI / 2; W.este.add(puerta);
    caja(puerta, madera('#4E3A28', 1, 2), -150, PISO, 0, 150, PISO + 460, 8);
    bulto(puerta, mat('#8C8579', { metalness: 0.7, roughness: 0.4 }), 110, PISO + 220, 14, 6, 6, 6);
    // farol de hierro en la pared sur
    cosas.farol = new THREE.PointLight('#FFD8A0', 0.35, 1600, 0); cosas.farol.position.set(300, PISO + 600, SALA.z - 120); raiz.add(cosas.farol);
  }

  // ---------- el living: parquet, alfombra con guarda, biblioteca, reloj de pie, sillón y lámpara ----------
  function living(raiz, cosas) {
    const pintura = textura(64, 64, (c) => { c.fillStyle = '#7F8A80'; c.fillRect(0, 0, 64, 64); for (let k = 0; k < 300; k++) { c.fillStyle = k % 2 ? '#87928A' : '#778278'; c.fillRect(azar(0, 64), azar(0, 64), 2, 2); } });
    const parquet = textura(256, 256, (c) => {
      for (let f = 0; f < 8; f++) for (let k = 0; k < 8; k++) {
        c.fillStyle = ['#6E4E32', '#7B5939', '#63452C', '#82603F'][(f * 3 + k) % 4];
        if ((f + k) % 2) c.fillRect(k * 32, f * 32, 32, 16), c.fillRect(k * 32, f * 32 + 16, 32, 16);
        else c.fillRect(k * 32, f * 32, 16, 32), c.fillRect(k * 32 + 16, f * 32, 16, 32);
        c.strokeStyle = '#3E2A1C'; c.lineWidth = 1; c.strokeRect(k * 32, f * 32, 32, 32);
      }
    }, 9, 9);
    const W = sala(raiz, pintura, parquet, mat('#D3CEC3', { roughness: 1 }));
    const zoc = mat('#3A2A1E', { roughness: 0.6 });
    for (const [lado, largo] of [['norte', 2 * SALA.x], ['sur', 2 * SALA.x], ['oeste', 2 * SALA.z], ['este', 2 * SALA.z]]) {
      const z = zocalo(W[lado], zoc, largo); const c = W[lado].children[0];
      z.position.x = c.position.x; z.position.z = c.position.z; z.rotation.y = c.rotation.y;
      z.position.addScaledVector(muros.find(m => m.g === W[lado]).normal, 3);
    }
    // alfombra con guarda de rombos bajo la mesa
    const alfombra = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1060), new THREE.MeshStandardMaterial({ roughness: 1, map: textura(256, 256, (c) => {
      c.fillStyle = '#6F6450'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#2F3A44'; c.fillRect(10, 10, 236, 236); c.fillStyle = '#6F6450'; c.fillRect(30, 30, 196, 196);
      c.fillStyle = '#C9BC9C';
      for (let k = 0; k < 236; k += 20) for (const [x, y] of [[20 + k, 20], [20 + k, 236], [20, 20 + k], [236, 20 + k]]) { c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 7, y); c.lineTo(x, y + 7); c.lineTo(x - 7, y); c.fill(); }
      c.strokeStyle = '#5E5442'; c.lineWidth = 2; for (let k = 40; k < 220; k += 12) { c.beginPath(); c.moveTo(40, k); c.lineTo(216, k); c.stroke(); }
    }) }));
    alfombra.rotation.x = -Math.PI / 2; alfombra.position.set(0, PISO + 1, -10); alfombra.receiveShadow = true; raiz.add(alfombra);

    // biblioteca de pared con libros, en la norte
    const B = new THREE.Group(); B.position.set(-80, 0, -SALA.z); W.norte.add(B);
    const mueble = madera('#4A3424', 0.4, 1.5), ANCHO = 720, H = 640, F = 105;
    caja(B, mueble, -ANCHO / 2, PISO, 0, -ANCHO / 2 + 10, PISO + H, F); caja(B, mueble, ANCHO / 2 - 10, PISO, 0, ANCHO / 2, PISO + H, F);
    caja(B, mueble, -ANCHO / 2, PISO, 0, ANCHO / 2, PISO + H, 4);
    caja(B, mueble, -ANCHO / 2, PISO + H - 10, 0, ANCHO / 2, PISO + H, F + 6);
    const estantes = [20, 150, 280, 410, 530];
    estantes.forEach(y => caja(B, mueble, -ANCHO / 2, PISO + y - 8, 0, ANCHO / 2, PISO + y, F));
    const COLORES = ['#5A3A2E', '#2F4A3C', '#6B5A3A', '#3A4258', '#7A6A4E', '#4E2F35', '#8C7B5A', '#2C2C2A', '#6F4E37', '#55603F', '#A39478'];
    const libros = [];
    estantes.slice(0, 4).forEach(y => {
      let x = -ANCHO / 2 + 14;
      while (x < ANCHO / 2 - 40) {
        if (azar() < 0.07) { x += azar(20, 50); continue; }
        if (azar() < 0.08) { for (let k = 0; k < 4; k++) libros.push([x + 30, PISO + y + 4 + k * 9, 60, 8, 70, 74]); x += 64; continue; }
        const g = azar(9, 22), alto = azar(78, 118); libros.push([x + g / 2, PISO + y + alto / 2, 55, g, alto, azar(70, 90), azar(-0.03, 0.03)]); x += g + 1;
      }
    });
    const inst = new THREE.InstancedMesh(cubo, mat('#FFFFFF', { roughness: 0.8 }), libros.length), m4 = new THREE.Matrix4(), col = new THREE.Color();
    libros.forEach(([x, y, z, sx, sy, sz, r = 0], k) => {
      m4.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, r)), V(sx, sy, sz)); inst.setMatrixAt(k, m4);
      inst.setColorAt(k, col.set(COLORES[k * 7 % COLORES.length]));
    });
    B.add(inst);
    // arriba, unas botellas y un mate de calabaza guardado
    bulto(B, mat('#7A5A3A', { roughness: 0.6 }), 200, PISO + 560, 50, 20, 22, 20);
    palo(B, mat('#8C8579', { metalness: 0.7, roughness: 0.4 }), V(200, PISO + 575, 50), V(212, PISO + 610, 50), 1.6);

    // reloj de pie con péndulo, en el rincón
    const R = new THREE.Group(); R.position.set(450, 0, -SALA.z); W.norte.add(R);
    const caoba = madera('#3E2618', 0.3, 1);
    caja(R, caoba, -55, PISO, 8, 55, PISO + 120, 100); caja(R, caoba, -42, PISO + 120, 14, 42, PISO + 470, 90);
    caja(R, caoba, -58, PISO + 470, 8, 58, PISO + 620, 100); caja(R, caoba, -64, PISO + 620, 4, 64, PISO + 640, 104);
    const vidrio = new THREE.MeshStandardMaterial({ color: '#1C1814', roughness: 0.1, transparent: true, opacity: 0.55 });
    caja(R, vidrio, -32, PISO + 150, 89, 32, PISO + 450, 92);
    const pendulo = new THREE.Group(); pendulo.position.set(0, PISO + 455, 70); R.add(pendulo);
    const bronce = mat('#9C8452', { metalness: 0.8, roughness: 0.35 });
    caja(pendulo, bronce, -1.5, -250, -1, 1.5, 0, 1); bulto(pendulo, bronce, 0, -255, 0, 20, 20, 4, new THREE.CylinderGeometry(1, 1, 1, 24).rotateX(Math.PI / 2));
    cosas.pendulo = pendulo;
    const caraR = reloj(R, 44, '#9C8452'); caraR.position.set(0, PISO + 545, 101);

    // sillón de dos cuerpos en el rincón oeste, mirando la mesa
    const S = new THREE.Group(); S.position.set(-SALA.x + 240, PISO, -SALA.z + 230); S.rotation.y = Math.PI / 4; W.oeste.add(S);
    const pana = mat('#5B4A3A', { roughness: 1 }), almo = mat('#6A5745', { roughness: 1 });
    caja(S, pana, -230, 30, -110, 230, 130, 110); caja(S, pana, -230, 130, -110, 230, 300, -60);
    caja(S, pana, -260, 30, -110, -220, 200, 110); caja(S, pana, 220, 30, -110, 260, 200, 110);
    for (const x of [-110, 110]) { bulto(S, almo, x, 150, 10, 106, 22, 95, cubo); bulto(S, almo, x, 210, -70, 100, 80, 20, cubo); }
    for (const [x, z] of [[-240, -100], [240, -100], [-240, 100], [240, 100]]) palo(S, zoc, V(x, 0, z), V(x, 30, z), 5);
    bulto(S, mat('#3F5A6B', { roughness: 1 }), 150, 175, -40, 40, 40, 14, cubo).rotation.set(-0.3, 0.2, 0.1);
    // lámpara de pie al lado del sillón
    const L = new THREE.Group(); L.position.set(-SALA.x + 120, PISO, -120); W.oeste.add(L);
    bulto(L, bronce, 0, 4, 0, 40, 8, 40, recto); palo(L, bronce, V(0, 0, 0), V(0, 480, 0), 3);
    const pantalla = new THREE.Mesh(new THREE.CylinderGeometry(45, 70, 80, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#D9CBA8', emissive: '#6E5A36', roughness: 1, side: THREE.DoubleSide }));
    pantalla.position.y = 500; L.add(pantalla);
    cosas.lampara = new THREE.PointLight('#FFD9A0', 0.45, 1700, 0); cosas.lampara.position.set(-SALA.x + 120, PISO + 500, -120); raiz.add(cosas.lampara);

    // un cuadro del monte de caldén en la pared este, sobre un aparador
    const C = new THREE.Group(); C.position.set(SALA.x, 0, -80); C.rotation.y = -Math.PI / 2; W.este.add(C);
    const paisaje = textura(256, 160, (c) => {
      const cielo = c.createLinearGradient(0, 0, 0, 110); cielo.addColorStop(0, '#8EA3AE'); cielo.addColorStop(1, '#D6CDB6'); c.fillStyle = cielo; c.fillRect(0, 0, 256, 110);
      c.fillStyle = '#8F8656'; c.fillRect(0, 108, 256, 52); c.fillStyle = '#6E6A44'; c.fillRect(0, 106, 256, 4);
      c.fillStyle = '#3C3A2A'; c.fillRect(70, 70, 5, 40); c.beginPath(); c.ellipse(72, 66, 36, 13, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(190, 96, 22, 8, 0, 0, 7); c.fill(); c.fillRect(188, 96, 3, 13);
      c.strokeStyle = '#4A4641'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(150, 108); c.lineTo(156, 52); c.lineTo(162, 108); c.stroke();
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; c.beginPath(); c.moveTo(156, 50); c.lineTo(156 + Math.cos(a) * 9, 50 + Math.sin(a) * 9); c.stroke(); }
    });
    caja(C, mat('#3A2A1E', { roughness: 0.5 }), -210, PISO + 380, 0, 210, PISO + 660, 8);
    const lienzo = new THREE.Mesh(new THREE.PlaneGeometry(380, 240), new THREE.MeshStandardMaterial({ map: paisaje, roughness: 0.9 })); lienzo.position.set(0, PISO + 520, 9); C.add(lienzo);
    caja(C, madera('#4A3424', 1, 0.4), -260, PISO, 0, 260, PISO + 250, 130);
    for (const x of [-130, 130]) caja(C, zoc, x - 2, PISO + 30, 130, x + 2, PISO + 230, 132);
  }

  // ---------- poner un lugar ----------
  const LUGARES = {
    campo: { arma: campo, animal: 'perro', fondo: '#B9BEB6', sol: ['#FFE2B6', 2.6], cielo: ['#D9DFDD', '#6E6844', 1.05], niebla: '#C8C2B0' },
    quincho: { arma: quincho, animal: 'salchicha', fondo: '#1E1912', sol: ['#FFE6C4', 1.7], cielo: ['#E6D4B4', '#3A2E22', 0.85], niebla: '#5C4A36' },
    living: { arma: living, animal: 'gato', fondo: '#1C1A17', sol: ['#FFF0DA', 1.9], cielo: ['#E8E0D0', '#3B3128', 0.95], niebla: '#6A6458' },
  };
  let raiz = null, bicho = null, cosas = {}, modo = null;
  function poner(nuevo) {
    if (raiz) { escena.remove(raiz); raiz.traverse(o => { if (o.isMesh || o.isLine) { o.geometry !== cubo && o.geometry !== recto && o.geometry !== bola && o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } }); }
    modo = nuevo; semilla = 7; muros = []; relojes.length = 0; cosas = {};
    const D = LUGARES[modo];
    raiz = new THREE.Group(); escena.add(raiz);
    mesaDe(modo, raiz);
    D.arma(raiz, cosas);
    bicho = animal(D.animal); raiz.add(bicho.g);
    escena.background = new THREE.Color(D.fondo);
    sol.color.set(D.sol[0]); sol.intensity = D.sol[1];
    cielo.color.set(D.cielo[0]); cielo.groundColor.set(D.cielo[1]); cielo.intensity = D.cielo[2];
    return D;
  }

  let antes = performance.now();
  function paso(camara, viento) {
    const ahora = performance.now(), dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
    if (bicho) bicho.paso(dt);
    muros.forEach(m => { m.g.visible = camara.position.clone().sub(m.punto).dot(m.normal) > 150; });
    if (relojes.length) {
      const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, mi = d.getMinutes() + s / 60, h = d.getHours() % 12 + mi / 60;
      relojes.forEach(r => { r.hora.rotation.z = -h / 12 * Math.PI * 2; r.minuto.rotation.z = -mi / 60 * Math.PI * 2; r.segundo.rotation.z = -Math.floor(s) / 60 * Math.PI * 2; });
    }
    if (cosas.rueda) cosas.rueda.rotation.z -= dt * (0.5 + viento * 4);
    if (cosas.brasa) {
      const late = 0.75 + 0.2 * Math.sin(ahora / 370) + 0.1 * Math.sin(ahora / 113);
      cosas.brasa.emissiveIntensity = late; cosas.fuego.intensity = 0.65 + late * 0.35;
    }
    if (cosas.pendulo) cosas.pendulo.rotation.z = Math.sin(ahora / 1000 * Math.PI) * 0.12;
  }

  return { poner, paso, silla, get modo() { return modo; }, MESA, VUELTA, PISO };
};
