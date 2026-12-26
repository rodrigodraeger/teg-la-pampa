async function iniciar(THREE, OrbitControls, CANNON) {
  const D = window.DATOS, T = D.terreno, L = D.locs, NL = L.length;

  // ñandú en silueta negra sobre transparente, como los otros tres íconos
  function iconoNandu() {
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = g.strokeStyle = '#000'; g.lineCap = 'round';
    g.beginPath(); g.ellipse(46, 50, 25, 17, -0.12, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(22, 46); g.quadraticCurveTo(12, 52, 16, 62); g.quadraticCurveTo(26, 60, 32, 54); g.fill();
    g.lineWidth = 7; g.beginPath(); g.moveTo(62, 42); g.quadraticCurveTo(70, 30, 66, 14); g.stroke();
    g.beginPath(); g.ellipse(68, 13, 6, 5, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(72, 10); g.lineTo(82, 15); g.lineTo(72, 17); g.fill();
    g.lineWidth = 4; g.beginPath(); g.moveTo(40, 64); g.lineTo(36, 78); g.lineTo(38, 90); g.moveTo(52, 64); g.lineTo(58, 78); g.lineTo(54, 90); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(32, 90); g.lineTo(42, 90); g.moveTo(50, 90); g.lineTo(60, 90); g.stroke();
    return c.toDataURL();
  }

  const ALIANZAS = [
    { nombre: 'Guardianes del Salitral', corto: 'Salitral', color: '#ECE9E1', tinta: '#3B3026',
      forma: 'pirámide de sal', trama: 'puntos', lema: 'Cuidan las salinas y el agua escasa del oeste. Aguantan con poco.', icono: D.iconos['Salitral'] },
    { nombre: 'Guardianes del Mate', corto: 'Mate', color: '#5E8A2E', tinta: '#121C06',
      forma: 'mate con bombilla', trama: 'rayas', lema: 'Cuidan la ronda y la palabra dada. Antes de pelear, proponen un pacto.', icono: D.iconos['Mate'] },
    { nombre: 'Guardianes del Caldén', corto: 'Caldén', color: '#A4462F', tinta: '#250C05',
      forma: 'caldén', trama: 'damero', lema: 'Cuidan el monte de caldén. No regalan un metro de sombra.', icono: D.iconos['Caldén'] },
    { nombre: 'Guardianes del Ñandú', corto: 'Ñandú', color: '#3E5C7A', tinta: '#0C1622',
      forma: 'huevo de ñandú', trama: 'cruces', lema: 'Cuidan la llanura abierta. Llegan antes que nadie.', icono: iconoNandu() },
  ];
  const reglas = window.Reglas.crear(D, Math.random);
  const { E, TODAS, META, MINIMO_REGIONES, RESTO_DESTRUIR, TURNO_CICLON, RONDA_SISMO_DESDE, MARGEN_SISMO, RONDAS_PACTO, ESPERA_PACTO, NIVELES,
    vec, REG, regionDe, mezclar, cuenta, ejercitos, valorCanje, trio, clavePacto, enPacto, puedeProponer,
    repartir, sortearPrimero, puedeAtacar, tirar, dadosDeAtaque, resolverDados, anexar, iaColocar, iaElegirAtaque, iaReagrupar } = reglas;
  const AUTONOMA = { nombre: 'Libre', color: '#9A8F80', forma: 'mojón' };
  // lámina de cada carta en un cuadro de 100 x 44: 'f' relleno de tinta, 's' línea de tinta, 'p' línea de papel que tapa.
  // Son trazos de path para que sirvan igual en el naipe (svg) y en la carta que cae a la mesa (Path2D).
  const disco = (x, y, r) => `M${x + r} ${y}a${r} ${r} 0 1 1 ${-2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0z`;
  const estrella = (x, y, r) => `M${x} ${y - r}l${r / 4} ${r * 0.75}l${r * 0.75} ${r / 4}l${-r * 0.75} ${r / 4}l${-r / 4} ${r * 0.75}l${-r / 4} ${-r * 0.75}l${-r * 0.75} ${-r / 4}l${r * 0.75} ${-r / 4}z`;
  const CARTAS = {
    neblina: { num: 'I', nombre: 'Neblina', texto: 'No se ve a dos pasos: solo se puede atacar a localidades libres.', dibujo: [
      ['f', 'M48 36V24h3v12zM34 25c1-8 7-12 16-12s15 4 16 12c-5 2-10 3-16 3s-11-1-16-3z'], ['s', 'M4 36H96'],
      ['p', 'M12 19H72M28 30H90'], ['s', 'M12 19H30M68 19H90M10 30H36M62 30H92M22 9H62M70 12H84M8 25H26M76 25H94']] },
    viento: { num: 'II', nombre: 'Viento patagónico', texto: 'El viento empuja de atrás: quien ataca tira un dado más.', dibujo: [
      ['s', 'M4 36H96M21 36L27 15L33 36M23 29h8M27 14V3M27 14H38M27 14L35 6M27 14L19 6M27 14H16'], ['f', disco(27, 14, 2)],
      ['s', 'M44 11C58 5 72 17 96 9M42 20C60 14 74 26 94 19M48 29C62 24 78 33 96 28M52 36l5-5M63 36l5-5M74 36l5-5M85 36l5-5M8 36l5-5']] },
    cenizas: { num: 'III', nombre: 'Cenizas del volcán', texto: 'Llueve ceniza y cuesta avanzar: quien defiende tira un dado más.', dibujo: [
      ['f', 'M6 36L29 15l4 3 5-3 22 21zM27 11c-3-4 3-8 7-5 3-4 11-2 10 3 5 0 6 6 0 6H29c-3 0-4-2-2-4z'], ['s', 'M4 36H96'],
      ['f', [[58, 7], [69, 14], [80, 6], [90, 15], [64, 24], [76, 26], [91, 28], [54, 17], [84, 21]].map(([x, y]) => disco(x, y, 1.4)).join('')]] },
    rutas: { num: 'IV', nombre: 'Rutas cortadas', texto: 'Nadie puede salir de su región: solo se ataca dentro de la misma región.', dibujo: [
      ['s', 'M4 18H96M36 44L47 18M64 44L53 18M50 21v2M50 37v6'], ['f', 'M24 20h3v18h-3zM73 20h3v18h-3z'],
      ['p', 'M27 25H73M27 34H73'], ['s', 'M27 25H73M27 34H73M27 34L73 25']] },
    calma: { num: 'V', nombre: 'Cielo despejado', texto: 'Día tranquilo: esta ronda no cambia ninguna regla.', dibujo: [
      ['f', disco(46, 17, 7) + 'M77 36v-7h2v7zM70 30c1-5 4-7 8-7s7 2 8 7c-3 1-5 2-8 2s-5-1-8-2z'],
      ['s', 'M4 36H96M46 3v4M46 27v4M32 17h4M56 17h4M36 7l3 3M53 24l3 3M56 7l-3 3M39 24l-3 3M12 40H40M56 40H90']] },
  };

  for (const c of Object.values(CARTAS)) c.dibujo.push(['f', estrella(4, 4, 3) + estrella(96, 4, 3)]);

  const $ = s => document.querySelector(s);
  const miles = n => n.toLocaleString('es-AR');
  const locs = n => `${n} ${n === 1 ? 'localidad' : 'localidades'}`, ejs = n => `${n} ${n === 1 ? 'ejército' : 'ejércitos'}`;
  const sonidos = Object.fromEntries(['dados', 'carta', 'aceptar', 'aplausos', 'mezclar', 'viento'].map(n => [n, new Audio('sonidos/' + n + '.mp3')]));
  // la música no se baja hasta que alguien la prende: son casi medio mega que no hacen falta para jugar
  const musica = new Audio(); musica.preload = 'none'; musica.loop = true; musica.volume = 0.35;
  const opt = id => $('#o-' + id).checked;
  const GUARDADA = 'teg-la-pampa-partida';
  // la partida se guarda después de cada jugada: recargar la página no deshace nada
  const guardar = () => { if (!E.terminado && E.ronda > 0) localStorage.setItem(GUARDADA, JSON.stringify({ ...E, propuesto: [...E.propuesto] })); };
  let ultimoDado = 0;
  const sonar = n => {
    if (n === 'dados') { if (performance.now() - ultimoDado < 700) return; ultimoDado = performance.now(); }
    const s = sonidos[n]; s.currentTime = 0; s.play().catch(() => {});
  };
  // golpe seco de ficha sobre la madera al anexar, sintetizado para no sumar otro archivo
  let audio = null;
  function golpe() {
    audio ??= new AudioContext();
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.18);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.25);
  }
  // toque de madera al poner ejércitos: uno por ejército, con la altura apenas corrida para que no suene a máquina
  function toc(n = 1) {
    audio ??= new AudioContext();
    for (let k = 0; k < Math.min(n, 5); k++) {
      const t = audio.currentTime + k * 0.07, o = audio.createOscillator(), g = audio.createGain(), f = 640 + Math.random() * 120;
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.06);
      g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.1);
    }
  }

  function avisarCanje(a, suma) {
    anotar(`${ALIANZAS[a].corto} canjeó tres tarjetas: ${suma} ejércitos.`, a);
    if (a === E.humano) avisar(`<b>+${suma}</b> ejércitos por el canje de tarjetas`);
    sonar('mezclar');
  }

  function proponerPacto(b) {
    const a = E.humano;
    const acepta = reglas.proponerPacto(b);
    mesa.gesto(b, acepta ? 'contento' : 'enojado', 2200);
    if (acepta) {
      anotar(`Pacto con ${ALIANZAS[b].corto} hasta tu turno de la ronda ${E.ronda + RONDAS_PACTO}: no se atacan.`, b);
      anunciar('Pacto', `${ALIANZAS[b].corto} acepta`, `No se atacan hasta tu turno de la ronda ${E.ronda + RONDAS_PACTO}.`);
      sonar('aceptar');
    } else {
      anotar(`${ALIANZAS[b].corto} rechazó el pacto.`, b);
      anunciar('Pacto', `${ALIANZAS[b].corto} no acepta`, cuenta(a) > cuenta(b) + 4 ? 'Les llevás demasiada ventaja en localidades.' : 'No les conviene en esta partida.');
    }
    guardar(); actualizar();
  }
  const nombreDe = d => d < 0 ? 'libre' : ALIANZAS[d].corto;
  const anotar = (t, a = -1) => { E.registro.unshift({ t, a }); E.registro.length = Math.min(E.registro.length, 40); };
  // en un cartel que dura segundos entran pocos nombres: la lista completa queda en la crónica
  const algunas = v => v.length > 4 ? `${v.slice(0, 3).join(', ')} y ${v.length - 3} más` : v.join(', ');
  function avisar(texto) {
    const cont = $('#avisos'), el = document.createElement('p');
    el.className = 'aviso'; el.innerHTML = texto;
    cont.append(el);
    while (cont.children.length > 4) cont.firstChild.remove();
    setTimeout(() => el.remove(), 5000);
  }

  // las localidades de la misión: las dos regiones a completar o las de la Alianza a reducir
  const locsObjetivo = a => { const o = E.objetivos[a]; return L.map((_, i) => i).filter(i => o.tipo === 'destruir' ? E.dueno[i] === o.blanco : o.regs.includes(L[i].r)); };
  function textoObjetivo(a) {
    const o = E.objetivos[a];
    if (o.tipo === 'destruir') return `Dejar a los ${ALIANZAS[o.blanco].nombre} con ${RESTO_DESTRUIR} localidades o menos, y sacarles vos la última. Si otra Alianza los deja sin ninguna, tu misión pasa a ser contra esa Alianza.`;
    return `Tener completas las regiones ${o.regs[0]} y ${o.regs[1]}, y ${MINIMO_REGIONES} localidades en total.`;
  }

  async function atacar(o, t) {
    const a = E.actual, previo = E.dueno[t];
    const { da, dd } = dadosDeAtaque(o, t);
    let paso;
    // la tirada se aplica y se guarda apenas se leen los dados: recargar la página no la cambia
    const resolver = (A, B) => { paso = resolverDados(o, t, A, B); E.tirando = null; if (paso) E.pendiente = { o, t, mueve: paso.mueve }; guardar(); };
    mesa.tocar(a, fichas[t].g.position);
    const ataco = a === E.humano && !E.iaJugando, defiendo = a !== E.humano && previo === E.humano && opt('defensa');
    if (opt('dados') && (ataco || defiendo)) {
      E.lanzando = true; E.tirando = { o, t }; guardar(); actualizar();
      $('#tip').style.display = 'none';
      if (defiendo) anunciar('Te atacan', `${ALIANZAS[a].corto} ataca ${L[t].n}`, `Desde ${L[o].n}, con ${da} dados contra tus ${dd}.`);
      await mesa.tirarDados(da, dd, { alLeer: r => resolver(r.A, r.B), manual: defiendo || !E.rafaga, quien: E.humano, defiende: defiendo,
        rotulo: `${L[o].n} (${E.tropas[o]}) ataca a ${L[t].n} (${E.tropas[t]}, ${nombreDe(previo)})` });
      E.lanzando = false;
    } else {
      resolver(tirar(da), tirar(dd));
      sonar('dados');
    }
    const u = E.ultimaTirada;
    if (!paso && previo >= 0 && u.pa > u.pd) { mesa.gesto(previo, 'contento', 1600); mesa.gesto(a, 'enojado', 1400); }
    if (paso) {
      mesa.gesto(a, 'contento', 2600);
      if (previo >= 0) mesa.gesto(previo, 'enojado', 3000);
      const mueve = a === E.humano && !E.iaJugando && paso.tope > 1 ? await elegirCuantos(t, paso.tope) : paso.mueve;
      concretar(o, t, mueve, previo);
    }
    if (E.actual === E.humano || +$('#ritmo').value > 0) { mostrarTirada(E.ultimaTirada, previo); efectoAtaque(E.ultimaTirada); }
    guardar();
    pintar();
  }

  // lo que te conquistaron desde tu último turno, para contártelo junto cuando te vuelve a tocar
  const perdidas = [];
  let rondaAnunciada = 0;
  // la anexión, una vez elegido cuántos ejércitos pasan
  function concretar(o, t, mueve, previo) {
    const a = E.actual;
    if (previo === E.humano && a !== E.humano) perdidas.push(L[t].n);
    const r = anexar(o, t, mueve);
    E.pendiente = null;
    golpe();
    anotar(`${ALIANZAS[a].corto} conquistó ${L[t].n} (era ${nombreDe(previo)}) y pasó ${mueve}.`, a);
    if (previo === E.humano && a !== E.humano) avisar(`${E.nombres[a]}, de ${ALIANZAS[a].corto}, te conquistó ${L[t].n}`);
    const R = regionDe(t);
    if (a === E.humano && R.locs.every(i => E.dueno[i] === a)) avisar(`Completaste ${R.nombre}: <b>+${R.bonus}</b> ejércitos por turno mientras la tengas`);
    if (r.eliminada) {
      mesa.gesto(previo, 'triste', 600000);
      if (r.cambiadas.includes(E.humano)) anunciar('Tu objetivo cambió', `Destruir a los ${ALIANZAS[a].corto}`, `Los ${ALIANZAS[a].nombre} destruyeron a tu blanco: ahora el blanco son ellos.`);
      anotar(`Los ${ALIANZAS[previo].nombre} quedaron sin localidades; sus tarjetas pasan a ${ALIANZAS[a].corto}.`, a);
    }
    const ob = E.objetivos[a];
    if (r.logro) terminar(a, `Los ${ALIANZAS[a].nombre} ${r.logro === 'meta' ? `llegaron a ${META} localidades`
      : r.logro === 'destruir' ? `dejaron a los ${ALIANZAS[ob.blanco].nombre} con ${locs(cuenta(ob.blanco))}`
      : `completaron las regiones ${ob.regs[0]} y ${ob.regs[1]} con ${cuenta(a)} localidades`}.`);
    else if (r.unica) terminar(a, `Los ${ALIANZAS[a].nombre} quedaron como única Alianza.`);
    else if (previo === E.humano && cuenta(previo) === 0) derrota(a);
  }

  function elegirCuantos(t, tope) {
    E.lanzando = true; E.eligiendo = true; actualizar();
    const el = $('#pasar');
    el.innerHTML = `<p>Conquistaste <b>${L[t].n}</b>. ¿Cuántos ejércitos pasan?</p><div class="botones">${Array.from({ length: tope }, (_, k) => `<button${k === tope - 1 ? ' class="principal"' : ''} data-n="${k + 1}">${k + 1}</button>`).join('')}</div>`;
    el.classList.remove('oculto');
    return new Promise(listo => el.querySelectorAll('button').forEach(b => {
      b.onclick = () => { el.classList.add('oculto'); E.lanzando = false; E.eligiendo = false; sonar('aceptar'); listo(+b.dataset.n); };
    }));
  }

  function colocar(i, n) {
    reglas.colocar(i, n); pintar();
    if (E.actual === E.humano && !E.iaJugando) { toc(n); E.puestos.push([i, n]); guardar(); }
    mesa.tocar(E.actual, fichas[i].g.position);
  }

  function mover(o, t, n) {
    reglas.mover(o, t, n); pintar();
    if (E.actual === E.humano && !E.iaJugando) E.pases.push([o, t, n]);
    guardar();
    mesa.tocar(E.actual, fichas[t].g.position);
  }

  // ---------- rondas y turnos ----------
  function contarRonda(r) {
    if ('sismo' in r) {
      anotar(`Sismo al empezar la ronda ${E.ronda}.`);
      mesa.efecto('sismo'); sonar('viento');
      terminar(r.sismo, `El sismo cortó la partida al cerrar la ronda ${E.ronda - 1}. Los ${ALIANZAS[r.sismo].nombre} tenían más localidades: ${cuenta(r.sismo)}.`);
      return;
    }
    anotar(`Ronda ${E.ronda}: ${CARTAS[E.carta].nombre}.`);
    sonar(E.carta === 'viento' ? 'viento' : r.mezclado ? 'mezclar' : 'carta');
    let final = '';
    if (r.ultima) {
      final = r.replica ? `Réplica: nadie llevaba ${MARGEN_SISMO} localidades de ventaja y se juega otra ronda. Al cerrarla gana quien tenga más, si saca esa ventaja o si es la ronda ${reglas.RONDA_SISMO_MAX - 1}.`
        : `Tiembla la tierra: es la última ronda. Al cerrarla gana quien tenga más localidades, si lleva ${MARGEN_SISMO} de ventaja; si no, hay réplica y se juega otra.`;
      anotar(final);
    }
    rondaAnunciada = performance.now() + (r.ultima ? 6000 : 2600);
    anunciar(`Ronda ${E.ronda}${r.ultima ? ', la última' : ''}`, CARTAS[E.carta].nombre, CARTAS[E.carta].texto + ' ' + final, r.ultima ? 6000 : 2600);
    mesa.soltarCarta(CARTAS[E.carta], 0);
    mesa.efecto(E.carta);
  }

  function contarTurno(t) {
    if (t.ciclon) {
      anotar(`Turno ${TURNO_CICLON}: pasó el ciclón. Cada localidad con más de 2 ejércitos perdió un tercio.`);
      sonar('viento');
      anunciar('Ciclón', 'Pasó el ciclón', 'Cada localidad con más de 2 ejércitos perdió un tercio.');
      mesa.efecto('ciclon');
    }
    for (const { par, otra } of t.vencidos) {
      anotar(`Terminó el pacto entre ${par.map(b => ALIANZAS[b].corto).join(' y ')}.`);
      if (par.includes(E.humano)) avisar(`Terminó tu pacto con ${ALIANZAS[otra].corto}: ya se pueden atacar`);
    }
    anotar(`Turno de ${ALIANZAS[E.actual].corto}: ${t.refuerzos} ejércitos de refuerzo.`, E.actual);
    if (E.actual === E.humano) {
      const bono = t.refuerzos - Math.max(3, Math.floor(cuenta(E.humano) / 2));
      avisar(`<b>+${t.refuerzos}</b> ejércitos de refuerzo${bono ? `, ${bono} por regiones completas` : ''}`);
      if (E.turnos > 1) {
        const texto = (perdidas.length ? `Mientras jugaban las otras Alianzas te conquistaron ${perdidas.length === 1 ? 'una localidad' : perdidas.length + ' localidades'}: ${algunas(perdidas)}.` : 'Mientras jugaban las otras Alianzas no te conquistaron ninguna localidad.')
          + ` Tenés ${cuenta(E.humano)} y recibís ${t.refuerzos} ejércitos.`
          + TODAS.filter(b => b !== E.humano && cuenta(b) >= META - 6).map(b => ` Ojo: ${ALIANZAS[b].corto} ya tiene ${cuenta(b)} de las ${META} localidades que hacen falta para ganar.`).join('')
          + TODAS.filter(b => b !== E.humano && cuenta(b) > 0 && cuenta(b) <= RESTO_DESTRUIR + 2).map(b => ` A ${ALIANZAS[b].corto} ${cuenta(b) === 1 ? 'le queda' : 'le quedan'} ${locs(cuenta(b))}: si la misión secreta de otra Alianza es dejarla con ${RESTO_DESTRUIR}, está por ganar.`).join('');
        const turno = E.turnos;
        setTimeout(() => { if (!E.terminado && E.turnos === turno) anunciar(`Ronda ${E.ronda}`, 'Te toca', texto, 4200); }, Math.max(0, rondaAnunciada - performance.now()));
        verTodo(700);
      }
      perdidas.length = 0;
    }
    if (t.canje) avisarCanje(E.actual, t.canje);
    guardar();
    actualizar();
    if (E.actual !== E.humano) jugarIA();
  }

  function pasarFase() {
    const a = E.actual, p = reglas.pasarFase();
    E.pases = [];
    if (p.robo) {
      const { c, suya } = p.robo;
      anotar(`${ALIANZAS[a].corto} sacó tarjeta: ${c.loc < 0 ? 'comodín' : L[c.loc].n + ' (' + c.simbolo + ')'}${suya ? ', que es suya: suma 2 ejércitos ahí' : ''}.`, a);
      if (a === E.humano) {
        sonar('carta');
        avisar(`<b>+1</b> tarjeta de localidad: ${c.loc < 0 ? 'comodín' : L[c.loc].n + ', ' + c.simbolo}`);
        if (suya) avisar(`<b>+2</b> ejércitos en ${L[c.loc].n}: la tarjeta es tuya`);
      }
    }
    if (p.ronda) contarRonda(p.ronda);
    if (p.turno) contarTurno(p.turno);
    else if (!E.terminado) { guardar(); actualizar(); }
  }

  const filasFinal = () => [...TODAS].sort((a, b) => cuenta(b) - cuenta(a)).map(a => `<tr><td><span class="alianza"><img src="${ALIANZAS[a].icono}" alt="">${ALIANZAS[a].nombre}${a === E.humano ? ' <span class="vos">(vos)</span>' : ''}</span></td><td class="n">${locs(cuenta(a))}</td></tr>`).join('');

  // el cierre va a pantalla completa: de un lado qué pasó, del otro cómo quedó la mesa
  function cierre(a, titulo, textos, botones) {
    $('#anuncio').classList.add('oculto');
    const el = $('#final');
    el.innerHTML = `<div><img class="emblema" src="${ALIANZAS[a].icono}" alt=""><h1>${titulo}</h1>${textos.map(t => `<p class="lore">${t}</p>`).join('')}<div class="botones"><button class="principal" id="otra">Jugar otra partida</button>${botones}</div></div><table>${filasFinal()}</table>`;
    el.classList.remove('oculto');
    $('#otra').onclick = () => { localStorage.removeItem(GUARDADA); location.reload(); };
  }

  // te dejaron sin localidades y la partida sigue entre las otras Alianzas: queda en pausa hasta que elijas
  function derrota(a) {
    cierre(E.humano, 'Quedaste afuera', [`${E.nombres[a]}, de los ${ALIANZAS[a].nombre}, te conquistó la última localidad en la ronda ${E.ronda}.`, 'La partida sigue entre las otras Alianzas.'], '<button id="mirar">Mirar cómo termina</button>');
    $('#mirar').onclick = () => $('#final').classList.add('oculto');
  }

  function terminar(ganador, motivo) {
    E.sel = -1;
    TODAS.forEach(b => mesa.gesto(b, b === ganador ? 'contento' : 'triste', 600000));
    localStorage.removeItem(GUARDADA);
    if (ganador === E.humano) sonar('aplausos');
    cierre(ganador, ganador === E.humano ? 'Ganaste' : 'Ganó el ' + ALIANZAS[ganador].corto, [motivo, `Hasta el próximo pampero, La Pampa queda al cuidado de ${ganador === E.humano ? 'tu Alianza' : 'los ' + ALIANZAS[ganador].nombre}.`, `Terminó en la ronda ${E.ronda}.`], '');
    actualizar();
  }

  // ---------- IA ----------
  const pausa = async () => {
    await new Promise(r => setTimeout(r, +$('#ritmo').value));
    while (!$('#menu').classList.contains('oculto') || document.hidden || (!E.terminado && !$('#final').classList.contains('oculto'))) await new Promise(r => setTimeout(r, 200));
  };
  const nivel = () => NIVELES[$('#dificultad').value];

  async function jugarIA() {
    const a = E.actual;
    E.iaJugando = true; actualizar();
    mesa.pensar(a, true);
    await pausa();
    if (E.fase === 'refuerzos') {
      for (const [i] of iaColocar(a, nivel())) mesa.tocar(a, fichas[i].g.position);
      actualizar(); await pausa(); pasarFase();
    }
    if (E.fase === 'ataque') {
      let anexadas = 0, mejor;
      const N = nivel(), tomadas = [];
      for (let n = 0; !E.terminado && (mejor = iaElegirAtaque(a, N, n, anexadas)); n++) {
        // con pausa, la cámara va a cada ataque ajeno y se queda lo que tarda en leerse la tirada: sin eso solo te enterabas por el texto
        const sigue = a !== E.humano && +$('#ritmo').value > 0;
        if (sigue) { mirarA(mejor, 450); await new Promise(r => setTimeout(r, 450)); }
        await atacar(...mejor); actualizar();
        if (E.ultimaTirada.conquista) { anexadas++; tomadas.push(L[mejor[1]].n); }
        await pausa();
        if (sigue) await new Promise(r => setTimeout(r, +$('#ritmo').value * 1.6));
      }
      if (E.terminado) { E.iaJugando = false; mesa.pensar(a, false); actualizar(); return; }
      // el turno ajeno pasa rápido: al cerrar el ataque queda dicho qué se llevó
      if (a !== E.humano && tomadas.length) avisar(`${E.nombres[a]}, de ${ALIANZAS[a].corto}, conquistó ${tomadas.length}: ${algunas(tomadas)}`);
      pasarFase();
    }
    for (const [, t] of iaReagrupar(a)) mesa.tocar(a, fichas[t].g.position);
    if (E.golpes) avisar(`${E.nombres[a]}, de ${ALIANZAS[a].corto}, te sacó ${ejs(E.golpes)} en este turno`);
    E.iaJugando = false; mesa.pensar(a, false);
    actualizar(); await pausa();
    pasarFase();
  }

  // ---------- tablero 3D ----------
  const lienzo = $('#lienzo');
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
  // en pantallas muy densas (teléfonos) más de 1,5 píxeles por punto no se nota y cuesta el doble
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#3E3226');
  const camara = new THREE.PerspectiveCamera(38, 1, 5, 4000);
  camara.position.set(-30, 600, 360);
  const controles = new OrbitControls(camara, lienzo);
  controles.target.set(0, 0, 15);
  controles.enableDamping = true;
  // la rueda acerca hacia donde está el puntero: así se entra al este, donde las localidades son chicas, sin correr el mapa a mano
  controles.zoomToCursor = true;
  // se puede acostar la cámara hasta ver la habitación y a quienes juegan; las piezas que se tapan se resuelven en cuadro()
  controles.maxPolarAngle = 1.42;
  // arrastrar corre la vista sobre la mesa, no hacia arriba
  controles.screenSpacePanning = false;
  controles.minDistance = 60;
  controles.maxDistance = 1100;
  const cielo = new THREE.HemisphereLight('#F3EAD8', '#3E3226', 1.1);
  escena.add(cielo);
  const sol = new THREE.DirectionalLight('#FFF3DD', 2.2);
  sol.position.set(-170, 430, -210);
  escena.add(sol);
  // sombras de verdad en pantallas grandes: personas, brazos y fichas se apoyan en la mesa. El sol va alto
  // para que nadie le tape el mapa a nadie
  if (innerWidth > 820 && innerHeight > 500) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.normalBias = 1.2; sol.shadow.radius = 4;
    Object.assign(sol.shadow.camera, { left: -520, right: 520, top: 520, bottom: -520, near: 50, far: 1300 });
  }

  // el este junta muchas localidades chicas y el oeste pocas y grandes: el tablero se estira donde hay más y se
  // achica donde hay menos, cada eje por su lado, sin mover los bordes. La textura se estira sola con la malla
  function estirar(vals, a, b, mezcla) {
    const N = 64, sigma = 18, paso = (b - a) / N, d = new Float64Array(N);
    for (const v of vals) for (let k = 0; k < N; k++) d[k] += Math.exp(-((a + (k + 0.5) * paso - v) ** 2) / (2 * sigma * sigma));
    const media = d.reduce((t, v) => t + v, 0) / N, acum = [0];
    for (let k = 0; k < N; k++) acum.push(acum[k] + (1 - mezcla) + mezcla * d[k] / media);
    const tramo = v => Math.max(0, Math.min(N - 1, Math.floor((v - a) / paso)));
    return {
      ida(v) { const t = Math.max(0, Math.min(N, (v - a) / paso)), k = Math.min(N - 1, Math.floor(t)); return a + (acum[k] + (acum[k + 1] - acum[k]) * (t - k)) * paso; },
      vuelta(w) { const t = Math.max(0, Math.min(N, (w - a) / paso)); let k = 0; while (k < N - 1 && acum[k + 1] < t) k++; return a + (k + (t - acum[k]) / (acum[k + 1] - acum[k])) * paso; },
      pendiente: v => acum[tramo(v) + 1] - acum[tramo(v)],
    };
  }
  const rectoX = lon => (lon - T.lon0) * T.mx / 1000, rectoZ = lat => -(lat - T.lat0) * 110.574;
  const EX = estirar(L.map(l => rectoX(l.p[0])), T.x[0], T.x[T.nx - 1], 0.6);
  const EZ = estirar(L.map(l => rectoZ(l.p[1])), T.z[0], T.z[T.ny - 1], 0.4);
  if (EX.ida(EX.vuelta(100)) - 100 > 0.01 || T.z[0] > T.z[T.ny - 1]) throw new Error('La deformación del tablero no cierra');
  T.x = Array.from(T.x, EX.ida); T.z = Array.from(T.z, EZ.ida);
  const lonAx = lon => EX.ida(rectoX(lon));
  const latAz = lat => EZ.ida(rectoZ(lat));
  const axLon = x => T.lon0 + EX.vuelta(x) * 1000 / T.mx;
  const azLat = z => T.lat0 - EZ.vuelta(z) / 110.574;

  const altura = new Uint16Array(Uint8Array.from(atob(T.alt), c => c.charCodeAt(0)).buffer);
  const nx = T.nx, ny = T.ny;
  const pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2);
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const k = r * nx + c;
    pos.set([T.x[c], altura[k] / 1000, T.z[r]], k * 3);
    uv.set([T.u[c], T.v[r]], k * 2);
  }
  const indices = [];
  for (let r = 0; r < ny - 1; r++) for (let c = 0; c < nx - 1; c++) {
    const a = r * nx + c, b = a + 1, d = a + nx, e = d + 1;
    indices.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  function alturaEn(x, z) {
    let c = 0, r = 0;
    while (c < nx - 1 && T.x[c + 1] < x) c++;
    while (r < ny - 1 && T.z[r + 1] < z) r++;
    let h = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = Math.min(ny - 1, Math.max(0, r + dr)), cc = Math.min(nx - 1, Math.max(0, c + dc));
      h = Math.max(h, altura[rr * nx + cc] / 1000);
    }
    return h;
  }

  // textura: satélite apagado, provincia recortada sobre la madera, ejidos con trama y color del dueño
  await document.fonts.load('600 16px "Vollkorn SC"');
  await document.fonts.load('700 60px "Vollkorn SC"');
  await document.fonts.load('700 32px Cinzel');
  await document.fonts.load('400 25px Vollkorn');
  const sat = new Image();
  await new Promise((ok, mal) => { sat.onload = ok; sat.onerror = () => mal(new Error('No se pudo leer la imagen satelital de data.js')); sat.src = window.SATELITE; });
  const CW = sat.width, CH = sat.height;
  const ym = lat => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  const aPix = ([lon, lat]) => [(lon - T.W) / (T.E - T.W) * CW, (ym(lat) - ym(T.N)) / (ym(T.S) - ym(T.N)) * CH];
  const caminos = L.map(l => {
    const p = new Path2D();
    for (const an of l.a) { an.forEach((pt, k) => { const [x, y] = aPix(pt); k ? p.lineTo(x, y) : p.moveTo(x, y); }); p.closePath(); }
    return p;
  });
  const nuevoLienzo = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; };
  // el punto de cada ejido más alejado de sus bordes: ahí van el nombre, la insignia y las piezas, para que no caigan
  // sobre un límite ni encima de la vecina, como pasaba con la cabecera
  const medida = document.createElement('canvas').getContext('2d');
  const FRANJAS = []; // ancho de la franja de la Alianza contra el borde de cada ejido, según el lugar que haya
  const CENTROS = L.map((l, i) => {
    const anillos = l.a.map(an => an.map(aPix)), pts = l.a.flat();
    const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
    let mejor = l.p, lejos = -1;
    for (let u = 1; u < 28; u++) for (let v = 1; v < 28; v++) {
      const pt = [x0 + (x1 - x0) * u / 28, y0 + (y1 - y0) * v / 28], [px, py] = aPix(pt);
      if (!medida.isPointInPath(caminos[i], px, py)) continue;
      let d = Infinity;
      for (const an of anillos) for (let k = 0; k < an.length; k++) {
        const [ax, ay] = an[k], [cx, cy] = an[(k + 1) % an.length], dx = cx - ax, dy = cy - ay;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
        d = Math.min(d, Math.hypot(px - ax - t * dx, py - ay - t * dy));
      }
      if (d > lejos) { lejos = d; mejor = pt; }
    }
    FRANJAS[i] = Math.max(16, Math.min(30, lejos * 0.34));
    return mejor;
  });

  const base = nuevoLienzo(), bx = base.getContext('2d');
  bx.filter = 'saturate(0.7) brightness(1.05) contrast(1.08)';
  bx.drawImage(sat, 0, 0);
  bx.filter = 'none';
  // cada región tiene su suelo; lo que crece encima va en relieve, más abajo
  const SUELO = { Oeste: '#B79C66', Caldenal: '#5F6A35', Salinas: '#B8A797', Centro: '#8A7F52', Este: '#8A9A52', Trigo: '#C9A64C', 'Ruta 188': '#7D7A3A', Comercial: '#94877A' };
  bx.globalAlpha = 0.5;
  L.forEach((l, i) => { bx.fillStyle = SUELO[l.r]; bx.fill(caminos[i]); });
  bx.globalAlpha = 1;
  const fuera = nuevoLienzo(), fx = fuera.getContext('2d');
  fx.fillStyle = '#2B2219'; fx.fillRect(0, 0, CW, CH);
  fx.globalCompositeOperation = 'destination-out';
  caminos.forEach(p => fx.fill(p));
  bx.drawImage(fuera, 0, 0);

  // bordes de región: anillo exterior de cada región, armado corriendo su silueta 3 px en ocho direcciones
  const encima = nuevoLienzo(), ex = encima.getContext('2d');
  const sil = nuevoLienzo(), sx = sil.getContext('2d');
  const anillo = nuevoLienzo(), ax = anillo.getContext('2d');
  for (const R of REG) {
    sx.clearRect(0, 0, CW, CH); sx.fillStyle = '#1A140E';
    R.locs.forEach(i => sx.fill(caminos[i]));
    ax.clearRect(0, 0, CW, CH); ax.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 8; k++) ax.drawImage(sil, Math.round(3 * Math.cos(k * Math.PI / 4)), Math.round(3 * Math.sin(k * Math.PI / 4)));
    ax.globalCompositeOperation = 'destination-out'; ax.drawImage(sil, 0, 0);
    ex.drawImage(anillo, 0, 0);
  }
  ex.font = '600 17px "Vollkorn SC"'; ex.textAlign = 'center'; ex.lineJoin = 'round';
  // el nombre se dibuja encogido lo mismo que la malla lo va a estirar, para que en la mesa quede derecho.
  // Primero los ejidos grandes; si un nombre pisa a otro prueba arriba de la insignia y, si tampoco entra, no va:
  // queda en el cartel que sale al pasar el puntero
  const puestos = [];
  L.map((l, i) => i).sort((p, q) => L[q].a.flat().length - L[p].a.flat().length).forEach(i => {
    const [x, y] = aPix(CENTROS[i]);
    const kx = 1 / EX.pendiente(rectoX(CENTROS[i][0])), kz = 1 / EZ.pendiente(rectoZ(CENTROS[i][1]));
    // la letra crece hasta llenar el ancho del ejido: grande en el oeste, chica donde las localidades se aprietan
    const xs = L[i].a.flat().map(p => aPix(p)[0]), cabe = (Math.max(...xs) - Math.min(...xs)) * 0.8;
    const f = Math.max(0.9, Math.min(2.1, cabe / (ex.measureText(L[i].n).width * kx)));
    const w = ex.measureText(L[i].n).width * f * kx / 2 + 3, h = 11 * f * kz;
    // la insignia mide lo mismo en pantalla a cualquier distancia: el nombre se aparta de ella lo que el ejido deje
    const ys = L[i].a.flat().map(p => aPix(p)[1]), baja = Math.max(14 + 10 * f, Math.min(56, (Math.max(...ys) - Math.min(...ys)) * 0.3) / kz);
    const dy = [baja, -baja - 6].map(d => d * kz).find(d => !puestos.some(c => Math.abs(c[0] - x) < c[2] + w && Math.abs(c[1] - (y + d)) < c[3] + h));
    if (dy === undefined) return;
    puestos.push([x, y + dy, w, h]);
    ex.save(); ex.translate(x, y + dy); ex.scale(kx * f, kz * f);
    ex.lineWidth = 4; ex.strokeStyle = '#1A140E'; ex.strokeText(L[i].n, 0, 0);
    ex.fillStyle = '#F2ECDF'; ex.fillText(L[i].n, 0, 0);
    ex.restore();
  });

  // La Adela limita con 25 de Mayo y Casa de Piedra por el río Colorado, aunque no se toquen: el paso va punteado
  // por fuera de la frontera sur, con un punto en cada una, como los puentes del TEG
  const RIO = ['25 de Mayo', 'Casa de Piedra', 'La Adela'].map(n => L.findIndex(l => l.n === n));
  const PASO_RIO = 'Por el río Colorado, La Adela limita con 25 de Mayo y Casa de Piedra.';
  const avisoRio = bl => RIO.includes(E.sel) && bl.some(t => RIO.includes(t) && [E.sel, t].includes(RIO[2])) ? `<p class="sub">${PASO_RIO}</p>` : '';
  {
    const lados = L.flatMap(l => l.a.flatMap(an => an.map((p, k) => [p, an[(k + 1) % an.length]])));
    const sur = lon => Math.min(...lados.filter(([p, q]) => p[0] !== q[0] && (p[0] - lon) * (q[0] - lon) <= 0)
      .map(([p, q]) => p[1] + (q[1] - p[1]) * (lon - p[0]) / (q[0] - p[0])));
    const N = 40, desde = -67.6, paso = 2.7 / N, entorno = (v, k) => v.slice(Math.max(0, k - 2), k + 3);
    const bajo = Array.from({ length: N + 1 }, (_, k) => sur(desde + k * paso)).map((_, k, v) => Math.min(...entorno(v, k)));
    const orilla = bajo.map((_, k) => { const v = entorno(bajo, k); return aPix([desde + k * paso, v.reduce((t, x) => t + x, 0) / v.length - 0.05]); });
    ex.strokeStyle = ex.fillStyle = '#F2ECDF'; ex.lineWidth = 5; ex.setLineDash([14, 10]);
    ex.beginPath(); orilla.forEach(([x, y]) => ex.lineTo(x, y)); ex.stroke(); ex.setLineDash([]);
    for (const k of [0, Math.round((-67.05 - desde) / paso), N]) { ex.beginPath(); ex.arc(...orilla[k], 9, 0, 7); ex.fill(); }
    const [a, b] = [orilla[14], orilla[32]], kx = 1 / EX.pendiente(rectoX(-66)), kz = 1 / EZ.pendiente(rectoZ(-38.9));
    ex.save(); ex.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 40); ex.scale(kx, kz); ex.rotate(Math.atan2((b[1] - a[1]) / kz, (b[0] - a[0]) / kx));
    ex.font = '600 32px "Vollkorn SC"'; ex.fillText('Río Colorado', 0, 0); ex.restore();
  }

  // las tramas tienen que leerse con el tablero entero a la vista y sin depender del color:
  // puntos, rayas, damero y cruces, gruesos y con la tinta oscura de cada Alianza
  function trama(a) {
    const c = document.createElement('canvas'); c.width = c.height = 40;
    const g = c.getContext('2d');
    g.fillStyle = ALIANZAS[a].color; g.fillRect(0, 0, 40, 40);
    g.fillStyle = g.strokeStyle = ALIANZAS[a].tinta; g.lineWidth = 6; g.lineCap = 'square';
    if (a === 0) { g.beginPath(); g.arc(10, 10, 5.5, 0, 7); g.arc(30, 30, 5.5, 0, 7); g.fill(); }
    if (a === 1) { g.beginPath(); for (const k of [-40, 0, 40]) { g.moveTo(k, 40); g.lineTo(k + 40, 0); } g.stroke(); }
    if (a === 2) { g.fillRect(0, 0, 20, 20); g.fillRect(20, 20, 20, 20); }
    if (a === 3) { g.beginPath(); for (const [x, y] of [[10, 10], [30, 30]]) { g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); } g.stroke(); }
    return c;
  }
  const tex = nuevoLienzo(), tx = tex.getContext('2d');
  const tramas = ALIANZAS.map((_, a) => { const p = tx.createPattern(trama(a), 'repeat'); p.setTransform(new DOMMatrix([0.75, 0, 0, 0.75, 0, 0])); return p; });
  const textura = new THREE.CanvasTexture(tex);
  textura.flipY = false;
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = renderer.capabilities.getMaxAnisotropy();

  function dibujarTextura() {
    tx.globalAlpha = 1;
    tx.drawImage(base, 0, 0);
    for (let i = 0; i < NL; i++) {
      const d = E.dueno[i];
      if (d < 0) continue;
      // como en los mapas políticos impresos: la trama de la Alianza bien marcada contra la frontera, cerrada por una línea,
      // y adentro apenas su color, para que se vea qué campo es
      tx.save(); tx.clip(caminos[i]);
      tx.globalAlpha = 0.28; tx.fillStyle = ALIANZAS[d].color; tx.fill(caminos[i]);
      tx.globalAlpha = 0.75; tx.strokeStyle = '#1A140E'; tx.lineWidth = FRANJAS[i] * 2 + 6; tx.stroke(caminos[i]);
      tx.globalAlpha = 1; tx.strokeStyle = tramas[d]; tx.lineWidth = FRANJAS[i] * 2; tx.stroke(caminos[i]);
      tx.restore();
    }
    tx.globalAlpha = 0.9; tx.strokeStyle = '#1A140E'; tx.lineWidth = 1.5;
    caminos.forEach(p => tx.stroke(p));
    tx.globalAlpha = 1;
    tx.drawImage(encima, 0, 0);
    if (E.sel >= 0) {
      tx.strokeStyle = '#A9C46C'; tx.lineWidth = 7; tx.setLineDash([]);
      tx.stroke(caminos[E.sel]);
      tx.lineWidth = 5; tx.setLineDash([14, 9]);
      blancos().forEach(t => tx.stroke(caminos[t]));
      tx.setLineDash([]);
    }
    textura.needsUpdate = true;
  }

  const terreno = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: textura, roughness: 1, metalness: 0 }));
  terreno.receiveShadow = true;
  escena.add(terreno);
  const ancho = T.x[nx - 1] - T.x[0], largo = T.z[ny - 1] - T.z[0];
  const losa = new THREE.Mesh(new THREE.BoxGeometry(ancho, 4, largo), new THREE.MeshStandardMaterial({ color: '#2B2219', roughness: 0.9 }));
  losa.position.set(0, -2.01, (T.z[0] + T.z[ny - 1]) / 2);
  escena.add(losa);

  // fichas
  function formaFicha(d) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: d < 0 ? AUTONOMA.color : ALIANZAS[d].color, roughness: 0.6 });
    const oscuro = new THREE.MeshStandardMaterial({ color: '#2B2219', roughness: 0.8 });
    const pieza = (geom, m, y) => { const p = new THREE.Mesh(geom, m); p.position.y = y; g.add(p); return p; };
    if (d === -1) pieza(new THREE.BoxGeometry(4.4, 4.4, 4.4), mat, 2.2);
    if (d === 0) pieza(new THREE.ConeGeometry(5, 9.5, 3), mat, 4.75);
    if (d === 1) {
      pieza(new THREE.LatheGeometry([[0, 0], [3, 0.3], [4.4, 2], [4.6, 4], [3.8, 6.2], [2.6, 7.4], [2.9, 8.2], [0, 8.2]].map(([x, y]) => new THREE.Vector2(x, y)), 20), mat, 0);
      const b = pieza(new THREE.CylinderGeometry(0.4, 0.4, 6, 8), new THREE.MeshStandardMaterial({ color: '#C9C4BA', metalness: 0.6, roughness: 0.35 }), 9.6);
      b.position.x = 1.1; b.rotation.z = -0.25;
    }
    if (d === 2) {
      pieza(new THREE.CylinderGeometry(1, 1.5, 5.5, 8), oscuro, 2.75);
      const copa = pieza(new THREE.SphereGeometry(5, 14, 10), mat, 7.2);
      copa.scale.y = 0.5;
    }
    if (d === 3) { const huevo = pieza(new THREE.SphereGeometry(4, 16, 12), mat, 5.2); huevo.scale.y = 1.3; }
    return g;
  }
  // la insignia de cada localidad: una silueta propia de cada Alianza (se distingue sin el color) con el número adentro
  const SILUETAS = {
    '-1': Array.from({ length: 6 }, (_, k) => [0.62 * Math.cos(k * Math.PI / 3), 0.62 * Math.sin(k * Math.PI / 3)]),
    0: [[0, -0.95], [1, 0.8], [-1, 0.8]],
    1: Array.from({ length: 28 }, (_, k) => [0.9 * Math.cos(k * Math.PI / 14), 0.9 * Math.sin(k * Math.PI / 14)]),
    2: [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]],
    3: [[0, -1], [1, 0], [0, 1], [-1, 0]],
  };
  const NOMBRE_SILUETA = ['triángulo', 'círculo', 'cuadrado', 'rombo'];
  const siluetaSvg = d => `<svg viewBox="-1.2 -1.2 2.4 2.4" width="13" height="13" aria-hidden="true" style="vertical-align:-1px;margin-right:4px"><polygon points="${SILUETAS[d].map(p => p.join(',')).join(' ')}" fill="${d < 0 ? AUTONOMA.color : ALIANZAS[d].color}" stroke="#1A140E" stroke-width="0.16"/></svg>`;
  const cacheNumeros = new Map();
  function numero(d, n) {
    const clave = d + ':' + n;
    if (!cacheNumeros.has(clave)) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const forma = new Path2D();
      SILUETAS[d].forEach(([x, y], k) => k ? forma.lineTo(64 + x * 56, 64 + y * 56) : forma.moveTo(64 + x * 56, 64 + y * 56));
      forma.closePath();
      g.lineJoin = 'round';
      g.strokeStyle = '#F2ECDF'; g.lineWidth = 14; g.stroke(forma);
      g.strokeStyle = '#1A140E'; g.lineWidth = 8; g.stroke(forma);
      g.fillStyle = d < 0 ? AUTONOMA.color : ALIANZAS[d].color; g.fill(forma);
      const justa = d === 0 || d === 3 || d < 0, cuerpo = n > 9 ? (justa ? 40 : 52) : justa ? 50 : 66;
      // sobre el rojo y el azul la tinta oscura casi no se lee: ahí el número va claro
      g.fillStyle = d < 0 ? '#1A140E' : d > 1 ? '#F2ECDF' : ALIANZAS[d].tinta; g.font = `700 ${cuerpo}px Cinzel`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(n), 64, d === 0 ? 84 : 68);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      cacheNumeros.set(clave, new THREE.SpriteMaterial({ map: t, depthTest: false }));
    }
    return cacheNumeros.get(clave);
  }
  const fichas = L.map((l, i) => {
    const x = lonAx(CENTROS[i][0]), z = latAz(CENTROS[i][1]);
    const g = new THREE.Group(); g.position.set(x, alturaEn(x, z), z); g.scale.setScalar(1.5);
    // donde las localidades están pegadas (el este) la insignia y la pieza se achican hasta lo que hay de lugar, para que no se pisen
    const cerca = Math.min(...CENTROS.filter((_, k) => k !== i).map(c => Math.hypot(lonAx(c[0]) - x, latAz(c[1]) - z)));
    const chico = Math.max(0.55, Math.min(1, cerca / 11));
    const cartel = new THREE.Sprite(numero(-1, 0)); cartel.renderOrder = 2;
    g.add(cartel); escena.add(g);
    return { g, cartel, chico, cerca, forma: null, clave: null, x0: x };
  });

  // modo rol: muñequitos en vez de fichas, uno o dos por localidad (el número dice cuántos ejércitos hay). Lo que llevan en la cabeza dice la Alianza (gorra, boina, sombrero, gorro de lana, vincha);
  // cada muñequito tiene sus rasgos (piel, pelo, cara, pañuelo o poncho, lo que lleva en la mano), fijos por localidad y lugar
  const BOLA = new THREE.SphereGeometry(1, 12, 9), TUBO = new THREE.CylinderGeometry(1, 1, 1, 10);
  const TRONCO = new THREE.CylinderGeometry(0.8, 1, 1, 10), CONO = new THREE.ConeGeometry(1, 1, 10);
  const ARO = new THREE.TorusGeometry(1, 0.22, 6, 16);
  const MANTA = new THREE.CylinderGeometry(0.75, 1, 1, 4), CASQUETE = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const MAT = { oscuro: new THREE.MeshStandardMaterial({ color: '#2B2219', roughness: 0.8 }) };
  const matMuneco = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const RASGOS = {
    piel: ['#E8C4A0', '#C99B76', '#9C6B48', '#5E3B26'],
    pelo: ['#1E1610', '#4A3020', '#8A6A45', '#BDB6AA'],
    bombacha: ['#3A332B', '#6B5B45', '#2F3A40', '#8C8272'],
    panuelo: ['#7A1F1F', '#E6DFCF', '#2F4A6B', '#4B5B3A'],
    poncho: ['#6E2A2A', '#4A3A2A', '#2F3A40', '#D8CFB8'],
    pollera: ['#6E2A2A', '#2F3A40', '#4B5B3A', '#5A4632'],
    cuello: ['nada', 'panuelo', 'panuelo', 'poncho'],
    mano: ['nada', 'nada', 'mate', 'mate', 'tacuara', 'boleadoras', 'guitarra'],
  };
  function rasgos(semilla) {
    let s = semilla * 7919 + 17;
    const azar = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const r = {};
    const elegir = lista => lista[Math.floor(azar() * lista.length)];
    for (const k in RASGOS) r[k] = elegir(RASGOS[k]);
    r.mujer = azar() < 0.5;
    r.peinado = r.mujer ? elegir(['melena', 'melena', 'trenza', 'rodete', 'corto']) : elegir(['corto', 'corto', 'pelado', 'rodete']);
    r.cara = r.mujer ? 'nada' : elegir(['nada', 'nada', 'bigote', 'barba']);
    r.falda = r.mujer && azar() < 0.5;
    r.aros = r.mujer && azar() < 0.6;
    r.alto = 0.92 + azar() * 0.16; r.ancho = 0.94 + azar() * 0.12;
    return r;
  }
  // todas las piezas de un muñequito en una sola malla con el color en cada vértice: cientos en la mesa sin trabar el cuadro
  function fundir(partes) {
    const geos = partes.map(([geo, color, m]) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); return [g, new THREE.Color(color)]; });
    const n = geos.reduce((t, [g]) => t + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    geos.forEach(([g, c]) => {
      const k = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      for (let v = o; v < o + k; v++) { col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
      o += k; g.dispose();
    });
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    r.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return r;
  }
  const moldes = new Map();
  function muneco(d, semilla) {
    const r = rasgos(semilla), clave = [d, r.piel, r.pelo, r.bombacha, r.panuelo, r.poncho, r.peinado, r.cara, r.cuello, r.mano, r.mujer, r.falda && r.pollera, r.aros].join('|');
    if (!moldes.has(clave)) {
      const P = [];
      const p = (geo, color, pos, esc, rot = [0, 0, 0]) => P.push([geo, color, new THREE.Matrix4().compose(
        new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...esc))]);
      const ligar = (a, b, radio, color) => {
        const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), largo = d.length();
        P.push([TUBO, color, new THREE.Matrix4().compose(va.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(radio, largo, radio))]);
      };
      const camisa = d < 0 ? AUTONOMA.color : ALIANZAS[d].color, tinta = d < 0 ? '#3B3026' : ALIANZAS[d].tinta;
      const piel = r.piel, nariz = new THREE.Color(piel).multiplyScalar(0.88);
      [-0.5, 0.5].forEach(x => {
        p(BOLA, '#2B2219', [x, 0.3, 0.25], [0.5, 0.32, 0.75]);
        p(TUBO, '#2B2219', [x, 0.75, 0], [0.42, 1.0, 0.42]);
        if (r.falda) p(TUBO, '#3A332B', [x, 1.7, 0], [0.34, 1.4, 0.34]);
        else p(BOLA, r.bombacha, [x, 2.0, 0], [0.62, 1.05, 0.62]);
      });
      if (r.falda) p(TRONCO, r.pollera, [0, 2.35, 0], [1.3, 1.6, 1.2]);
      p(TUBO, tinta, [0, 3.05, 0], [1.28, 0.45, 1.18]);
      [-0.5, 0, 0.5].forEach(x => p(BOLA, '#B9B4A8', [x, 3.05, 1.17], x ? [0.17, 0.17, 0.08] : [0.24, 0.24, 0.1]));
      p(TRONCO, camisa, [0, 4.35, 0], r.mujer ? [1.1, 2.7, 0.95] : [1.2, 2.7, 1.0]);
      [-1, 1].forEach(s => {
        p(BOLA, camisa, [s * (r.mujer ? 0.92 : 1.0), 5.45, 0], [0.5, 0.48, 0.5]);
        if (r.aros) p(BOLA, '#C9C3B6', [s * 0.95, 6.55, 0.05], [0.12, 0.12, 0.12]);
        if (r.mujer) p(BOLA, '#1A140E', [s * 0.33, 7.14, 0.84], [0.17, 0.035, 0.06]);
        p(TUBO, camisa, [s * 1.38, 4.45, 0], [0.3, 2.2, 0.3], [0, 0, s * 0.18]);
        p(BOLA, piel, [s * 1.6, 3.25, 0.05], [0.33, 0.36, 0.33]);
        p(BOLA, piel, [s * 0.93, 6.85, 0], [0.18, 0.26, 0.14]);
        p(BOLA, '#1A140E', [s * 0.33, 7.0, 0.86], [0.11, 0.13, 0.08]);
      });
      p(TUBO, piel, [0, 5.9, 0], [0.38, 0.5, 0.38]);
      p(BOLA, piel, [0, 6.85, 0], [0.95, 1.02, 0.95]);
      p(BOLA, nariz, [0, 6.75, 0.95], [0.18, 0.2, 0.2]);
      if (r.mujer) p(BOLA, '#8A3A36', [0, 6.42, 0.9], [0.22, 0.07, 0.07]);

      if (r.peinado !== 'pelado') p(CASQUETE, r.pelo, [0, 6.9, -0.05], [1.0, 1.05, 1.0], [-0.35, 0, 0]);
      if (r.peinado === 'trenza') for (let k = 0; k < 4; k++) p(BOLA, r.pelo, [0, 6.45 - k * 0.45, -0.98 - k * 0.04], [0.28 - k * 0.02, 0.3, 0.26]);
      if (r.peinado === 'rodete') p(BOLA, r.pelo, [0, 7.35, -0.9], [0.45, 0.45, 0.42]);
      if (r.peinado === 'melena') { p(BOLA, r.pelo, [0, 6.25, -0.5], [1.0, 1.05, 0.62]); [-1, 1].forEach(s => p(BOLA, r.pelo, [s * 0.82, 6.4, -0.1], [0.3, 0.75, 0.45])); }
      if (r.cara === 'bigote' || r.cara === 'barba') p(BOLA, r.pelo, [0, 6.55, 0.9], [0.42, 0.11, 0.12]);
      if (r.cara === 'barba') p(BOLA, r.pelo, [0, 6.35, 0.55], [0.78, 0.6, 0.55]);

      if (r.cuello === 'panuelo') {
        p(ARO, r.panuelo, [0, 5.75, 0], [0.55, 0.55, 1.2], [Math.PI / 2, 0, 0]);
        p(CONO, r.panuelo, [0, 5.35, 0.78], [0.38, 0.6, 0.15], [Math.PI, 0, 0]);
      }
      if (r.cuello === 'poncho') {
        const claroPoncho = r.poncho === '#D8CFB8';
        p(MANTA, r.poncho, [0, 4.7, 0], [1.75, 2.1, 1.55], [0, Math.PI / 4, 0]);
        p(MANTA, claroPoncho ? '#4A3A2A' : '#E6DFCF', [0, 3.92, 0], [1.8, 0.24, 1.6], [0, Math.PI / 4, 0]);
      }

      if (r.mano === 'mate') {
        p(BOLA, '#7A5A30', [1.62, 3.55, 0.35], [0.38, 0.45, 0.38]);
        p(TUBO, '#4A3020', [1.62, 3.95, 0.35], [0.26, 0.1, 0.26]);
        p(TUBO, '#C9C3B6', [1.7, 4.25, 0.35], [0.05, 0.75, 0.05], [0, 0, -0.25]);
      }
      if (r.mano === 'tacuara') {
        p(TUBO, '#8A6A45', [1.65, 4.6, 0.2], [0.09, 7.5, 0.09]);
        p(CONO, '#B9B4A8', [1.65, 8.75, 0.2], [0.2, 0.8, 0.2]);
      }
      if (r.mano === 'boleadoras') {
        [[1.3, 2.35, 0.35], [1.95, 2.2, 0.1], [1.7, 2.6, -0.3]].forEach(b => {
          ligar([1.6, 3.15, 0.05], b, 0.04, '#6B4A2E');
          p(BOLA, '#5A4632', b, [0.26, 0.26, 0.26]);
        });
      }
      if (r.mano === 'guitarra') {
        p(BOLA, '#8A5A2B', [0.35, 3.7, 1.15], [0.85, 1.0, 0.32]);
        p(BOLA, '#8A5A2B', [-0.15, 4.45, 1.15], [0.65, 0.72, 0.3]);
        p(BOLA, '#1A140E', [0.1, 4.05, 1.43], [0.22, 0.22, 0.05]);
        ligar([-0.3, 4.75, 1.2], [-1.55, 6.05, 1.1], 0.14, '#4A3020');
        p(BOLA, '#4A3020', [-1.65, 6.15, 1.1], [0.22, 0.35, 0.15], [0, 0, 0.75]);
      }

      if (d === 0) {
        p(CASQUETE, tinta, [0, 7.05, 0], [1.04, 0.95, 1.04]);
        p(TUBO, tinta, [0, 7.12, 1.05], [0.88, 0.1, 0.8], [0.18, 0, 0]);
        p(BOLA, ALIANZAS[0].color, [0, 8.0, 0], [0.18, 0.12, 0.18]);
      }
      if (d === 1) {
        p(TRONCO, tinta, [0.15, 7.65, 0], [1.3, 0.55, 1.3], [Math.PI, 0, -0.2]);
        p(BOLA, tinta, [0.08, 7.98, 0], [0.15, 0.15, 0.15]);
      }
      if (d === 2) {
        p(TUBO, tinta, [0, 7.45, 0], [2.0, 0.18, 2.0]);
        p(TRONCO, tinta, [0, 8.0, 0], [1.0, 1.1, 1.0]);
        p(TUBO, '#B9A27A', [0, 7.75, 0], [0.99, 0.22, 0.99]);
      }
      if (d === 3) {
        p(CASQUETE, tinta, [0, 7.0, 0], [1.06, 1.35, 1.06]);
        p(TUBO, ALIANZAS[3].color, [0, 7.05, 0], [1.1, 0.32, 1.1]);
        p(BOLA, ALIANZAS[3].color, [0, 8.5, 0], [0.38, 0.38, 0.38]);
      }
      if (d < 0) p(ARO, '#5A5148', [0, 7.25, 0], [0.98, 0.98, 0.9], [Math.PI / 2, 0, 0]);
      moldes.set(clave, fundir(P));
    }
    const m = new THREE.Mesh(moldes.get(clave), matMuneco);
    m.scale.set(r.ancho, r.alto, r.ancho);
    return m;
  }
  const LUGARES = [[-1.8, 0.6], [1.8, -0.6]];
  function tropa(d, n, i) {
    const g = new THREE.Group();
    for (let k = 0; k < n; k++) { const m = muneco(d, i * 10 + k); m.position.set(n > 1 ? LUGARES[k][0] : 0, 0, n > 1 ? LUGARES[k][1] : 0); m.rotation.y = (k * 1.7) % 1 - 0.5; g.add(m); }
    g.scale.setScalar(1.4);
    return g;
  }
  // el relieve dice de qué región es el campo sin leer nada, y por la forma, no solo por el color: médanos con jarilla en el
  // Oeste, caldenes en el Caldenal, parvas de sal en Salinas, molinos con su tanque en el Centro, rollos en el Este, trigo,
  // girasoles sobre la 188 y casas con silos en la Comercial. Siempre en el mismo lugar, sin pisar nombres, insignias ni franjas
  {
    const COPA = new THREE.IcosahedronGeometry(1, 1), PUNTA = new THREE.ConeGeometry(1, 1, 4), CANO = new THREE.CylinderGeometry(1, 1, 1, 8), CAJA = new THREE.BoxGeometry(1, 1, 1);
    const en = (geo, color, p, e, r = [0, 0, 0]) => [geo, color, new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...e))];
    const girasol = (x, z, y) => [en(CANO, '#5B6B2C', [x, y / 2, z], [0.16, y, 0.16]), en(CANO, '#E2B32F', [x, y, z], [1, 0.22, 1], [0.35, 0, 0]), en(CANO, '#4A2E14', [x, y + 0.1, z + 0.05], [0.45, 0.24, 0.45], [0.35, 0, 0])];
    const PAISAJE = {
      // el médano va pintado en el suelo y en relieve, solo la jarilla
      Oeste: { paso: 11, partes: [en(COPA, '#4F5C2A', [-2.4, 0.7, 2.6], [1.3, 1.2, 1.3]), en(COPA, '#66733A', [-0.4, 0.5, 3.3], [1, 0.9, 1])] },
      Caldenal: { paso: 7.5, partes: [en(CANO, '#3E2C1C', [0, 1, 0], [0.42, 2, 0.42]), en(COPA, '#556329', [0, 2.7, 0], [2.6, 1.15, 2.6]), en(COPA, '#6E8038', [0.7, 3.4, 0.5], [1.5, 0.85, 1.5])] },
      Salinas: { paso: 13, derecho: 0.4, partes: [en(PUNTA, '#F7F4EC', [0, 1.6, 0], [1.9, 3.2, 1.9]), en(PUNTA, '#F0EBE0', [2.4, 0.9, 0.7], [1.2, 1.8, 1.2]), en(PUNTA, '#F0EBE0', [-2.2, 0.8, 0.6], [1.1, 1.6, 1.1])] },
      // la rueda del molino mira siempre a quien juega: de costado no se reconoce
      Centro: { paso: 17, grande: 1.35, derecho: 0, partes: [en(PUNTA, '#5B5148', [0, 3.6, 0], [1.3, 7.2, 1.3]), ...Array.from({ length: 8 }, (_, k) => en(CAJA, '#F0EDE4', [1.45 * Math.cos(k * Math.PI / 4), 7.4 + 1.2 * Math.sin(k * Math.PI / 4), 0.9 - 0.8 * Math.sin(k * Math.PI / 4)], [1.9, 0.75, 0.12], [-0.6, 0, k * Math.PI / 4])), en(COPA, '#3B332B', [0, 7.4, 1], [0.5, 0.5, 0.5]), en(CANO, '#857C70', [4, 0.6, 1.4], [2.1, 1.2, 2.1]), en(CANO, '#4F7F92', [4, 1.22, 1.4], [1.75, 0.06, 1.75])] },
      Este: { paso: 11, grande: 1.5, partes: [en(CANO, '#D2AE68', [0, 0.95, 0], [1, 1.6, 1], [0, 0, Math.PI / 2]), en(CANO, '#8F6D35', [0.82, 0.95, 0], [0.62, 0.06, 0.62], [0, 0, Math.PI / 2]), en(CANO, '#C39E58', [-2.3, 0.95, 2], [1, 1.6, 1], [0, 0.7, Math.PI / 2])] },
      Trigo: { paso: 6.5, derecho: true, partes: [-2, 0, 2].flatMap(z => [-2.2, -0.75, 0.75, 2.2].map((x, k) => en(PUNTA, k % 2 ? '#E0BC5C' : '#CBA243', [x, 0.95, z], [0.62, 1.9, 0.5]))) },
      'Ruta 188': { paso: 7.5, grande: 1.25, partes: [...girasol(-1.3, 0, 2), ...girasol(1.1, 0.7, 2.3), ...girasol(0, -1.5, 1.8)] },
      Comercial: { paso: 10, grande: 1.35, derecho: true, partes: [en(CAJA, '#E4DCCB', [0, 0.8, 0], [2.4, 1.6, 2.4]), en(PUNTA, '#8C4A36', [0, 2.2, 0], [2, 1.3, 2], [0, Math.PI / 4, 0]), en(CANO, '#C6CACA', [2.6, 1.6, 0.4], [0.85, 3.2, 0.85]), en(PUNTA, '#8E9499', [2.6, 3.6, 0.4], [0.95, 0.9, 0.95])] },
    };
    let s = 11;
    const azar = () => (s = s * 16807 % 2147483647) / 2147483647;
    const lugares = Object.fromEntries(REG.map(R => [R.nombre, []]));
    // lo que va pintado abajo de cada pieza: el médano con su lado de sol y su lado de sombra, la salina con su orilla, y si no, la sombra
    const mancha = (color, alfa, d) => { bx.fillStyle = color; bx.globalAlpha = alfa; bx.fill(new Path2D(d)); };
    const SUELOS = {
      Oeste: () => { mancha('#E2C78E', 0.85, 'M-30 12Q-24 -18 4 -18Q30 -16 32 14Q18 -4 2 -4Q-16 -4 -30 12z'); mancha('#5E4727', 0.6, 'M-30 12Q-16 -4 2 -4Q18 -4 32 14Q16 6 2 6Q-14 6 -30 12z'); },
      Salinas: () => { mancha('#54443A', 0.6, 'M-32 2Q-28 -18 -4 -16Q28 -20 32 0Q30 20 2 18Q-28 20 -32 2z'); mancha('#EBD6CF', 0.95, 'M-27 2Q-23 -13 -3 -12Q23 -15 27 0Q25 14 2 13Q-23 15 -27 2z'); },
    };
    const sombra = () => mancha('#1A140E', 0.3, 'M-8 5a13 10 0 1 0 26 0a13 10 0 1 0 -26 0z');
    L.forEach((l, i) => {
      const { paso, derecho, grande = 1 } = PAISAJE[l.r], ps = l.a.flat(), xs = ps.map(p => lonAx(p[0])), zs = ps.map(p => latAz(p[1])), giro = azar() * Math.PI;
      medida.lineWidth = FRANJAS[i] * 2 + 16;
      for (let x = Math.min(...xs) + paso / 2; x < Math.max(...xs); x += paso) for (let z = Math.min(...zs) + paso / 2; z < Math.max(...zs); z += paso) {
        const px = x + (azar() - 0.5) * paso * 0.7, pz = z + (azar() - 0.5) * paso * 0.7, [u, v] = aPix([axLon(px), azLat(pz)]);
        if (!medida.isPointInPath(caminos[i], u, v) || medida.isPointInStroke(caminos[i], u, v)) continue;
        if (Math.hypot(px - fichas[i].x0, pz - fichas[i].g.position.z) < 9 || puestos.some(c => Math.abs(c[0] - u) < c[2] + 12 && Math.abs(c[1] - v) < c[3] + 16)) continue;
        const e = grande * (0.85 + azar() * 0.35);
        lugares[l.r].push(new THREE.Matrix4().compose(new THREE.Vector3(px, alturaEn(px, pz) - 0.15, pz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), derecho === true ? giro : derecho ?? azar() * Math.PI * 2), new THREE.Vector3(e, e, e)));
        bx.save(); bx.translate(u, v); bx.scale(e, e); (SUELOS[l.r] || sombra)(); bx.restore();
      }
    });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
    for (const r in lugares) {
      const m = new THREE.InstancedMesh(fundir(PAISAJE[r].partes), mat, lugares[r].length);
      lugares[r].forEach((M, k) => m.setMatrixAt(k, M)); escena.add(m);
    }
  }
  // dónde podés jugar: un aro que late donde podés poner o desde donde salir, cortado si desde ahí no se puede atacar; una flecha que baja sobre cada blanco
  const luz = op => new THREE.MeshBasicMaterial({ color: '#F2F5D8', transparent: true, opacity: op, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const matAro = luz(0.75);
  // la flecha mira siempre a la cámara: como cono, visto desde arriba, era un cuadradito
  const matFlecha = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), forma = new Path2D('M46 12H82V56H112L64 114L16 56H46z');
    g.lineJoin = 'round'; g.strokeStyle = '#1A140E'; g.lineWidth = 16; g.stroke(forma); g.fillStyle = '#F2F5D8'; g.fill(forma);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, depthTest: false });
  })();
  const geoAro = new THREE.RingGeometry(5.2, 6.4, 36).rotateX(-Math.PI / 2), geoCortado = geoAro.clone();
  geoCortado.setIndex([...geoAro.index.array].filter((_, k) => Math.floor(k / 18) % 2));
  const marcas = fichas.map(f => {
    const aro = new THREE.Group(), flecha = new THREE.Sprite(matFlecha);
    flecha.renderOrder = 5;
    aro.add(new THREE.Mesh(geoAro, matAro), new THREE.Mesh(geoCortado, matAro));
    aro.position.y = 0.6; aro.visible = flecha.visible = false;
    f.g.add(aro, flecha);
    return { aro, flecha };
  });
  // lo que el tutorial señala en el mapa mientras explica cada etapa
  const ejemplo = { aros: [], flechas: [] };
  // con la carta y los pactos de este turno, si desde esa localidad tuya hay alguna vecina para atacar
  const tieneBlanco = i => vec[i].some(t => E.dueno[t] !== E.humano && !enPacto(E.humano, E.dueno[t]) && (E.carta !== 'neblina' || E.dueno[t] === -1) && (E.carta !== 'rutas' || L[i].r === L[t].r));
  function marcar() {
    const libre = !E.terminado && E.actual === E.humano && !E.iaJugando && !E.rafaga && !E.lanzando && !E.enTutorial && E.turnos > 0;
    const mio = i => E.dueno[i] === E.humano;
    let salen = () => false, blanco = () => false;
    if (libre && E.fase === 'refuerzos' && E.porColocar > 0) salen = mio;
    if (libre && E.fase === 'ataque') {
      if (E.sel < 0) salen = i => mio(i) && E.tropas[i] >= 2 && vec[i].some(t => puedeAtacar(i, t));
      else { const bl = blancos(); salen = i => i === E.sel; blanco = i => bl.includes(i); }
    }
    if (libre && E.fase === 'reagrupar') {
      if (E.sel < 0) salen = i => mio(i) && E.disp[i] > 0 && vec[i].some(t => E.dueno[t] === E.humano);
      else { const bl = blancos(); salen = i => i === E.sel; blanco = i => bl.includes(i); }
    }
    // el tutorial y la misión marcan lo suyo; mientras tanto no se mezcla con lo que se puede jugar
    if (ejemplo.aros.length) { salen = i => ejemplo.aros.includes(i); blanco = i => ejemplo.flechas.includes(i); }
    marcas.forEach((m, i) => {
      m.aro.visible = salen(i); m.flecha.visible = blanco(i);
      const corta = libre && !ejemplo.aros.length && mio(i) && E.fase === 'refuerzos' && !tieneBlanco(i);
      m.aro.children[0].visible = !corta; m.aro.children[1].visible = corta;
    });
  }
  const congeladas = new Map();
  const congelar = (i, s) => congeladas.set(i, (congeladas.get(i) || 0) + s);
  function actualizarFichas() {
    const rol = opt('rol');
    fichas.forEach((f, i) => {
      f.cartel.material = numero(E.dueno[i], E.tropas[i]);
      if (congeladas.get(i) > 0) return;
      const n = Math.min(2, Math.max(1, E.tropas[i]));
      const clave = rol ? `r${E.dueno[i]}:${n}` : `f${E.dueno[i]}`;
      if (f.clave !== clave) {
        if (f.forma) f.g.remove(f.forma);
        f.forma = rol ? tropa(E.dueno[i], n, i) : formaFicha(E.dueno[i]);
        f.forma.traverse(m => { if (m.isMesh) m.castShadow = true; });
        f.forma.scale.multiplyScalar(f.chico);
        f.g.add(f.forma); f.clave = clave;
      }
      f.forma.position.y = E.sel === i ? 2.5 : 0;
    });
  }

  const mesa = window.crearMesa(THREE, CANNON, { escena, camara, controles, lienzo,
    borde: { x0: T.x[0], x1: T.x[nx - 1], z0: T.z[0], z1: T.z[ny - 1] }, suelo: alturaEn });
  mesa.sonido = () => sonar('dados');
  // la mesa, el lugar alrededor y las sillas salen de habitacion.js; se elige en el menú
  const habitacion = window.crearHabitacion(THREE, { escena, sol, cielo, Y: -4.05 });
  function ponerLugar() { const D = habitacion.poner($('#lugar').value); mesa.sentar(() => habitacion.silla(habitacion.modo)); mesa.niebla = D.niebla; }

  // efectos sobre el tablero: arco del ataque, sacudón de quien defiende, salto de la ficha que anexa
  const efectos = [];
  function efectoAtaque(u) {
    const p0 = fichas[u.o].g.position, p1 = fichas[u.t].g.position;
    const medio = p0.clone().lerp(p1, 0.5); medio.y += 14 + p0.distanceTo(p1) * 0.4;
    const curva = new THREE.QuadraticBezierCurve3(p0.clone().setY(p0.y + 10), medio, p1.clone().setY(p1.y + 10));
    const arco = new THREE.Mesh(new THREE.TubeGeometry(curva, 32, 0.7, 6),
      new THREE.MeshBasicMaterial({ color: '#EFE7D6', transparent: true, depthTest: false }));
    arco.renderOrder = 3; escena.add(arco);
    const f = fichas[u.t];
    if (opt('rol')) return batalla(u, curva, arco);
    efectos.push({ desde: performance.now(), dura: 750,
      paso: k => {
        arco.material.opacity = 1 - k;
        f.g.position.x = f.x0 + Math.sin(k * 45) * 1.6 * (1 - k);
        f.g.scale.setScalar(1.5 * (u.conquista ? 1 + 0.6 * Math.sin(Math.PI * Math.min(1, k * 1.6)) : 1));
      },
      fin: () => { escena.remove(arco); arco.geometry.dispose(); arco.material.dispose(); f.g.position.x = f.x0; f.g.scale.setScalar(1.5); } });
  }

  // en modo rol: un muñequito salta al ataque, se levanta polvareda, caen los que pierden y quien anexa clava la bandera
  const polvo = new THREE.MeshStandardMaterial({ color: '#B8A88E', transparent: true, roughness: 1 });
  function batalla(u, curva, arco) {
    const fo = fichas[u.o], ft = fichas[u.t];
    congelar(u.o, 1); congelar(u.t, 1);
    const guerrero = muneco(u.a, u.o * 10); guerrero.scale.setScalar(1.5); escena.add(guerrero);
    const nubes = Array.from({ length: 7 }, (_, k) => {
      const s = new THREE.Mesh(BOLA, polvo.clone()); s.visible = false;
      s.position.copy(ft.g.position).add(new THREE.Vector3(Math.cos(k) * 4, 3, Math.sin(k) * 4)); escena.add(s); return s;
    });
    let bandera = null;
    if (u.conquista) {
      bandera = new THREE.Group();
      const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 16, 6), MAT.oscuro); palo.position.y = 8; bandera.add(palo);
      const tex = new THREE.CanvasTexture(trama(u.a)); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1.5, 1); tex.colorSpace = THREE.SRGBColorSpace;
      const pano = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide }));
      pano.position.set(4, 13.5, 0); bandera.add(pano);
      bandera.position.copy(ft.g.position); bandera.visible = false; escena.add(bandera);
    }
    const caen = (f, n) => f.clave && f.clave[0] === 'r' ? f.forma.children.slice(0, n) : [];
    const caidosT = caen(ft, u.pd), caidosO = caen(fo, u.pa);
    efectos.push({ desde: performance.now(), dura: 1300,
      paso: k => {
        arco.material.opacity = Math.max(0, 1 - k * 2);
        const v = Math.min(1, k / 0.35);
        guerrero.position.copy(curva.getPoint(v)).setY(curva.getPoint(v).y - 10 + Math.sin(Math.PI * v) * 6);
        guerrero.visible = k < 0.75;
        const p = Math.max(0, (k - 0.3) / 0.4);
        nubes.forEach((s, j) => { s.visible = k > 0.3 && k < 0.95; s.scale.setScalar(1 + p * (2 + j % 3)); s.material.opacity = Math.max(0, 0.8 - p * 0.8); s.position.y = ft.g.position.y + 3 + p * 5; });
        const caida = Math.min(1, Math.max(0, (k - 0.4) / 0.25));
        [...caidosT, ...caidosO].forEach(m => { m.rotation.x = -1.5 * caida; m.position.y = -0.3 * caida; });
        ft.g.position.x = ft.x0 + Math.sin(k * 50) * 1.2 * Math.max(0, 0.6 - k);
        if (bandera) { bandera.visible = k > 0.6; bandera.scale.setScalar(1.5 * Math.min(1, (k - 0.6) * 6)); }
      },
      fin: () => {
        [arco, guerrero, ...nubes, ...(bandera ? [bandera] : [])].forEach(o => escena.remove(o));
        arco.geometry.dispose(); arco.material.dispose();
        ft.g.position.x = ft.x0;
        congelar(u.o, -1); congelar(u.t, -1);
        pintar();
      } });
  }

  let giroDados = null, ocultarTirada = null;
  function mostrarTirada(u, previo) {
    const el = $('#tirada'), n = Math.min(u.A.length, u.B.length);
    const fila = (rotulo, vs, pierde) => `<div class="dados"><span class="rotulo">${rotulo}</span>${vs.map((v, k) => `<span class="dado" data-v="${v}"${pierde(v, k) ? ' data-pierde="1"' : ''}></span>`).join('')}</div>`;
    const de = d => d === E.humano ? 'vos' : nombreDe(d);
    el.innerHTML = `<p><b>${L[u.o].n}</b> (${de(u.a)}) ataca a <b>${L[u.t].n}</b> (${de(previo)})</p>`
      + fila('Ataque', u.A, (v, k) => k < n && v <= u.B[k]) + fila('Defensa', u.B, (v, k) => k < n && v < u.A[k]) + '<p class="res"></p>';
    if (u.a === E.humano) $('#anuncio').classList.add('oculto'); // ya estás atacando: el resultado vale más que el cartel del turno
    el.classList.remove('oculto');
    clearInterval(giroDados); clearTimeout(ocultarTirada);
    let k = 0;
    const dados = el.querySelectorAll('.dado');
    dados.forEach(d => { d.textContent = 1 + Math.floor(Math.random() * 6); });
    giroDados = setInterval(() => {
      k++;
      if (k < 7) { dados.forEach(d => { d.textContent = 1 + Math.floor(Math.random() * 6); }); return; }
      clearInterval(giroDados);
      dados.forEach(d => { d.textContent = d.dataset.v; if (d.dataset.pierde) d.classList.add('pierde'); });
      el.querySelector('.res').textContent = u.conquista ? `${L[u.t].n} pasa a los ${ALIANZAS[u.a].nombre}.`
        : `El ataque pierde ${u.pa}, la defensa pierde ${u.pd}.`;
      ocultarTirada = setTimeout(() => el.classList.add('oculto'), 1800);
    }, 55);
  }

  let ocultarAnuncio = null;
  function anunciar(antetitulo, titulo, texto, dura = 2600) {
    const el = $('#anuncio');
    el.innerHTML = `<p class="sub">${antetitulo}</p><h1>${titulo}</h1><p>${texto}</p>`;
    el.classList.remove('oculto');
    clearTimeout(ocultarAnuncio);
    ocultarAnuncio = setTimeout(() => el.classList.add('oculto'), dura);
  }

  // la textura del mapa mide 2048 x 2257: se redibuja y se sube a la placa solo si cambió lo que muestra
  let sucio = true, mapaDibujado = '';
  function pintar() { sucio = true; }
  function pintarMapa() {
    const mapa = E.dueno.join() + '|' + E.sel + '|' + blancos().join();
    if (mapa !== mapaDibujado) { dibujarTextura(); mapaDibujado = mapa; }
  }
  function redimensionar() {
    const r = lienzo.parentElement.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camara.aspect = r.width / r.height; camara.updateProjectionMatrix();
  }
  // al girar el teléfono o cambiar el ancho de la ventana se vuelve a la vista general
  let anchoPrevio = innerWidth;
  addEventListener('resize', () => {
    marcada = -1; redimensionar(); actualizar();
    if (innerWidth !== anchoPrevio) verTodo(300); else encuadrar();
    anchoPrevio = innerWidth;
  });
  redimensionar();
  const MIRA_MIN = new THREE.Vector3(-330, -4, -340), MIRA_MAX = new THREE.Vector3(440, 80, 300);
  function cuadro() {
    requestAnimationFrame(cuadro);
    if (sucio) { pintarMapa(); actualizarFichas(); sucio = false; }
    const ahora = performance.now();
    for (let n = efectos.length - 1; n >= 0; n--) {
      const ef = efectos[n], k = (ahora - ef.desde) / ef.dura;
      if (k >= 1) { ef.fin(); efectos.splice(n, 1); } else ef.paso(k);
    }
    const sopla = mesa.viento;
    fichas.forEach((f, i) => { f.g.rotation.z = sopla ? Math.sin(ahora / 90 + i) * 0.14 * sopla : 0; });
    marcar();
    // la insignia mide lo mismo en pantalla a cualquier distancia, salvo donde las localidades están pegadas: ahí no pasa
    // del lugar que hay. Las piezas se ven recién de cerca: de lejos tapan el mapa y no dicen nada que la insignia no diga
    const porPixel = 2 * Math.tan(camara.fov * Math.PI / 360) / lienzo.clientHeight, altoPieza = opt('rol') ? 15 : 10.5;
    // con la cámara acostada solo se paran las piezas cerca del centro de la vista: las demás se taparían entre sí y queda la insignia
    const lejos = camara.position.distanceTo(controles.target), tendida = controles.getPolarAngle() > 1.05;
    fichas.forEach((f, i) => {
      const u = camara.position.distanceTo(f.g.position) * porPixel, senalada = i === E.sel || i === sobre;
      const deCerca = (15 / u > 46 && (!tendida || f.g.position.distanceTo(controles.target) < lejos * 0.3)) || congeladas.get(i) > 0;
      // mirada de costado, el lugar entre una localidad y la de atrás se achica en pantalla: la insignia también
      const achata = Math.min(1, Math.max(0.4, (camara.position.y - f.g.position.y) / (u / porPixel) / 0.5));
      if (f.forma) f.forma.visible = deCerca;
      const lado = (senalada ? 44 * u : Math.max(Math.min(f.cerca * 0.85 * achata, 34 * u), deCerca ? 24 * u : 0)) / f.g.scale.x;
      f.cartel.scale.set(lado, lado, 1);
      f.cartel.position.y = deCerca ? altoPieza * f.chico + lado / 2 + 1 : 1.5;
      f.cartel.renderOrder = senalada ? 4 : 2;
      // el aro rodea la insignia y la flecha se para encima, midan lo que midan en pantalla
      const { aro, flecha } = marcas[i], late = Math.max(f.chico, lado * 0.12) * (1 + 0.14 * Math.sin(ahora / 260));
      aro.scale.set(late, 1, late);
      flecha.scale.set(lado * 0.8, lado * 0.8, 1); flecha.position.y = f.cartel.position.y;
      flecha.center.y = -0.72 - 0.12 * Math.sin(ahora / 200 + i);
    });
    controles.update();
    // el centro de la vista no se va de la mesa: acercando hacia el puntero con la cámara acostada se iba al horizonte
    const centro = controles.target.clone().clamp(MIRA_MIN, MIRA_MAX);
    if (!centro.equals(controles.target)) { camara.position.add(centro.clone().sub(controles.target)); controles.target.copy(centro); }
    habitacion.paso(camara, mesa.viento);
    mesa.paso();
    renderer.render(escena, camara);
  }

  // ---------- selección con el puntero ----------
  const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2();
  function locEn(ev) {
    const r = lienzo.getBoundingClientRect();
    puntero.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    rayo.setFromCamera(puntero, camara);
    const hit = rayo.intersectObject(terreno)[0];
    if (!hit) return -1;
    const [px, py] = aPix([axLon(hit.point.x), azLat(hit.point.z)]);
    return caminos.findIndex(p => tx.isPointInPath(p, px, py));
  }
  let abajo = null;
  lienzo.addEventListener('pointerdown', ev => { abajo = [ev.clientX, ev.clientY]; });
  lienzo.addEventListener('pointerup', ev => {
    if (!abajo || Math.hypot(ev.clientX - abajo[0], ev.clientY - abajo[1]) > 5 || ev.button !== 0) return;
    const i = locEn(ev);
    if (i >= 0) tocar(i, ev.shiftKey);
  });
  let ultimoHover = 0, sobre = -1;
  const tip = $('#tip');
  lienzo.addEventListener('pointermove', ev => {
    if (performance.now() - ultimoHover < 70) return;
    ultimoHover = performance.now();
    const i = (abajo && ev.buttons) || E.lanzando ? -1 : locEn(ev);
    sobre = i;
    if (i < 0) { tip.style.display = 'none'; return; }
    const d = E.dueno[i], r = lienzo.getBoundingClientRect();
    tip.innerHTML = `<b>${L[i].n}</b><br>Región ${L[i].r}<br>${miles(L[i].pob)} habitantes<br>${d < 0 ? 'Libre' : ALIANZAS[d].nombre}: ${ejs(E.tropas[i])}<br>Limita con ${vec[i].length} localidades${RIO.includes(i) ? `. ${PASO_RIO}` : ''}`;
    tip.style.display = 'block';
    tip.style.left = Math.min(ev.clientX - r.left + 16, r.width - 270) + 'px';
    const y = ev.clientY - r.top, alto = tip.offsetHeight;
    tip.style.top = (y + 24 + alto < r.height - altoNaipes() ? y + 16 : y - alto - 12) + 'px';
  });
  lienzo.addEventListener('pointerleave', () => { tip.style.display = 'none'; sobre = -1; });

  function blancos() {
    if (E.sel < 0) return [];
    if (E.fase === 'ataque') return vec[E.sel].filter(t => puedeAtacar(E.sel, t));
    if (E.fase === 'reagrupar' && E.disp[E.sel] > 0) return vec[E.sel].filter(t => E.dueno[t] === E.actual);
    return [];
  }

  // de a cuántos ejércitos va cada toque al poner refuerzos y al reagrupar; Mayús sigue valiendo cinco y todos
  let deA = 1;
  const filaDeA = () => `<div class="de-a">De a ${[[1, '1'], [5, '5'], [Infinity, 'todos']].map(([n, r]) => `<button data-de-a="${n}" aria-pressed="${deA === n}">${r}</button>`).join('')}</div>`;

  function tocar(i, mucho) {
    if (E.terminado || E.actual !== E.humano || E.iaJugando || E.rafaga || E.lanzando || E.enTutorial) return;
    ejemplo.aros = [];
    const a = E.humano;
    if (E.fase === 'refuerzos') {
      if (E.dueno[i] === a && E.porColocar > 0) colocar(i, Math.min(mucho ? 5 : deA, E.porColocar));
    } else if (E.fase === 'ataque') {
      if (E.dueno[i] === a) {
        if (E.tropas[i] < 2) avisar(`${L[i].n} tiene 1 ejército: hacen falta 2 para atacar`);
        E.sel = E.sel === i || E.tropas[i] < 2 ? -1 : i; toc(); if (E.sel >= 0) enfocar(E.sel);
      }
      else if (E.sel >= 0 && puedeAtacar(E.sel, i)) {
        atacar(E.sel, i).then(() => { if (E.sel >= 0 && E.tropas[E.sel] < 2) E.sel = -1; actualizar(); });
      }
    } else if (E.fase === 'reagrupar') {
      if (E.dueno[i] !== a) return;
      if (E.sel >= 0 && E.sel !== i && vec[E.sel].includes(i) && E.disp[E.sel] > 0) mover(E.sel, i, Math.min(mucho ? Infinity : deA, E.disp[E.sel]));
      else { E.sel = E.sel === i ? -1 : i; if (E.sel >= 0) enfocar(E.sel); }
    }
    pintar(); actualizar();
  }

  async function atacarHasta(o, t) {
    E.rafaga = true; actualizar();
    while (!E.terminado && puedeAtacar(o, t)) {
      await atacar(o, t); actualizar();
      await new Promise(r => setTimeout(r, opt('dados') ? 250 : 700));
    }
    E.rafaga = false;
    if (E.tropas[o] < 2) E.sel = -1;
    actualizar();
  }

  // ---------- cámara ----------
  const VISTA = { pos: camara.position.clone(), mira: controles.target.clone() };
  const ARRIBA = new THREE.Vector3(0, 1, 0);
  function acercar(f) {
    const d = camara.position.clone().sub(controles.target);
    const largo = Math.max(controles.minDistance, Math.min(controles.maxDistance, d.length() * f));
    mesa.moverCamara(controles.target.clone().add(d.setLength(largo)), controles.target.clone(), 350);
  }
  // al elegir de dónde salir, la cámara encuadra esa localidad y sus blancos
  function enfocar(i) {
    mirarA([i, ...blancos()], 600, camara.position.clone().sub(controles.target).normalize());
  }
  // lleva un grupo de localidades al centro de lo que queda a la vista entre la barra, los naipes y la columna;
  // si es tan grande que hay que alejarse más que en la vista general, va la vista general
  function mirarA(locs, dura, dir = DIR_VISTA) {
    const lugares = locs.map(t => fichas[t].g.position);
    const centro = lugares.reduce((c, p) => c.add(p), new THREE.Vector3()).divideScalar(lugares.length);
    const radio = Math.max(...lugares.map(p => p.distanceTo(centro)));
    const alto = lienzo.clientHeight, techo = $('#hud').offsetHeight, columna = anchoColumna();
    const cuadro = $(columna ? '#abajo' : E.enTutorial ? '#tutorial' : '#lado').getBoundingClientRect(), piso = cuadro.height && !izquierda ? cuadro.top : alto;
    const largo = Math.max(320, radio * 3.2 * alto / (piso - techo), radio * 4.2 * alto / (lienzo.clientWidth - columna - izquierda));
    if (largo > VISTA.pos.distanceTo(VISTA.mira)) { verTodo(dura); return; }
    const px = 2 * Math.tan(camara.fov * Math.PI / 360) / alto * largo, adelante = dir.clone().setY(0).normalize().negate();
    centro.addScaledVector(adelante.clone().cross(ARRIBA), (columna - izquierda) / 2 * px).addScaledVector(adelante, (techo + piso - alto) / 2 * px / Math.max(0.35, dir.y));
    mesa.moverCamara(centro.clone().addScaledVector(dir, largo), centro, dura);
  }
  // con los dados en la bandeja la cámara es de la tirada
  $('#camara').addEventListener('click', ev => { if (!controles.enabled) ev.stopPropagation(); }, true);
  $('#c-acercar').onclick = () => acercar(0.7);
  $('#c-alejar').onclick = () => acercar(1.4);
  // la barra de arriba y los cuadros cambian de alto con cada turno: primero se escriben y después se mide
  function verTodo(dura) {
    actualizar(); encuadrar();
    // con los dados en la mano hay que ver la bandeja, salvo que esté abierto el tutorial, que explica sobre el mapa
    if (E.enTutorial || !mesa.volverABandeja(VISTA)) mesa.moverCamara(VISTA.pos.clone(), VISTA.mira.clone(), dura);
  }
  $('#c-general').onclick = () => verTodo(600);
  // la vista general se acerca lo más posible con la provincia entera a la vista: la madera vacía de alrededor puede quedar tapada.
  // Quienes juegan quedan en los bordes y, si alguien tapa, mesa.js lo vuelve transparente
  const DIR_VISTA = VISTA.pos.clone().sub(VISTA.mira).normalize();
  const orillas = L.flatMap(l => l.a.flat()).map(([lon, lat]) => new THREE.Vector3(lonAx(lon), 0, latAz(lat)));
  const CONTORNO = Array.from({ length: 20 }, (_, k) => {
    const c = Math.cos(k * Math.PI / 10), s = Math.sin(k * Math.PI / 10);
    return orillas.reduce((m, p) => p.x * c + p.z * s > m.x * c + m.z * s ? p : m);
  });
  const MIRA_BASE = VISTA.mira.clone(), ADELANTE = DIR_VISTA.clone().setY(0).normalize().negate(), COSTADO = ADELANTE.clone().cross(ARRIBA);
  // lo que ocupa la columna de la derecha; con el teléfono parado va abajo y no ocupa ancho
  const parado = matchMedia('(max-width: 820px) and (min-height: 501px)');
  const anchoColumna = () => parado.matches ? 0 : innerHeight <= 500 ? 252 : 320;
  // cuando los naipes asoman (--asoma), cuenta lo que se ve en reposo, aunque justo tengan el puntero encima
  const altoNaipes = () => { const n = $('#abajo'); return n.offsetHeight && (parseInt(getComputedStyle(n).getPropertyValue('--asoma')) || n.offsetHeight); };
  // hasta dónde llegan los naipes, si el tablero va al lado; 0 si va arriba
  let izquierda = 0;
  function encuadrar() {
    const r = lienzo.getBoundingClientRect(), techo = $('#hud').offsetHeight + 12, columna = anchoColumna(), app = $('#app').classList;
    app.remove('naipes-al-lado'); izquierda = 0;
    // en el teléfono el cuadro de qué hacer va abajo y tapa: el tablero se encuadra por encima, sin bajar de la mitad de la pantalla
    const cuadro = $('#lado').getBoundingClientRect();
    const piso = columna ? r.height - altoNaipes() : cuadro.height ? Math.max(cuadro.top - 6, r.height * 0.5) : r.height * 0.6;
    const libre = r.width - (columna || 12);
    let vista = ajustar(r, 10, libre, techo, piso);
    // en una ventana ancha entra más grande al lado de los naipes que arriba, y los naipes quedan enteros
    if (r.width > 1100 && r.height > 560 && $('#abajo').offsetHeight) {
      app.add('naipes-al-lado');
      const tope = Math.max(...[...document.querySelectorAll('#abajo .naipe')].map(n => n.getBoundingClientRect().right));
      const alLado = ajustar(r, tope + 12, libre, techo, r.height - 12);
      if (alLado.largo < vista.largo) { vista = alLado; izquierda = tope; } else app.remove('naipes-al-lado');
    }
    VISTA.mira.copy(vista.mira);
    VISTA.pos.copy(vista.mira).addScaledVector(DIR_VISTA, vista.largo);
    controles.maxDistance = Math.max(1100, vista.largo * 1.15);
    apoyar();
  }
  // la distancia más corta a la que la provincia entra entera en ese rectángulo de la pantalla, y a dónde hay que mirar
  function ajustar(r, desde, libre, techo, piso) {
    const antes = camara.position.clone(), mira = new THREE.Vector3();
    const pantalla = p => { const q = p.clone().project(camara); return [(q.x + 1) / 2 * r.width, (1 - q.y) / 2 * r.height]; };
    let corre = 0, lado = 0;
    const poner = largo => { mira.copy(MIRA_BASE).addScaledVector(ADELANTE, corre).addScaledVector(COSTADO, lado); camara.position.copy(mira).addScaledVector(DIR_VISTA, largo); camara.lookAt(mira); camara.updateMatrixWorld(); };
    // a cada distancia, el centro se corre hasta que sobre lo mismo arriba que abajo y lo mismo a la izquierda que antes de la columna
    const balancear = (largo, eje, margen) => {
      let a = -600, b = 600;
      for (let k = 0; k < 14; k++) {
        const m = (a + b) / 2;
        if (eje === 0) corre = m; else lado = m;
        poner(largo);
        if (margen(CONTORNO.map(pantalla)) > 0) a = m; else b = m;
      }
      if (eje === 0) corre = (a + b) / 2; else lado = (a + b) / 2;
    };
    const centrar = largo => {
      for (let n = 0; n < 2; n++) {
        balancear(largo, 0, ps => (piso - Math.max(...ps.map(p => p[1]))) - (Math.min(...ps.map(p => p[1])) - techo));
        balancear(largo, 1, ps => (Math.min(...ps.map(p => p[0])) - desde) - (libre - Math.max(...ps.map(p => p[0]))));
      }
      poner(largo);
    };
    const entra = largo => {
      centrar(largo);
      return CONTORNO.every(p => { const [x, y] = pantalla(p); return x > desde && x < libre && y > techo && y < piso; });
    };
    let cerca = 300, lejos = 2400;
    for (let k = 0; k < 14; k++) { const m = (cerca + lejos) / 2; if (entra(m)) lejos = m; else cerca = m; }
    centrar(lejos);
    camara.position.copy(antes); camara.lookAt(controles.target); camara.updateMatrixWorld();
    return { largo: lejos, mira };
  }
  // la barra y la mesa de abajo cambian de alto según la pantalla y lo que haya en juego: los cuadros se apoyan en ellas
  function apoyar() {
    $('#app').style.setProperty('--techo', $('#hud').offsetHeight + 8 + 'px');
    $('#app').style.setProperty('--piso', altoNaipes() + 8 + 'px');
    $('#app').style.setProperty('--lado', $('#lado').offsetHeight + 'px');
    $('#app').style.setProperty('--izquierda', izquierda + 'px');
  }
  addEventListener('keydown', ev => {
    if (!controles.enabled || document.activeElement.matches('input, select, textarea') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key.toLowerCase();
    const adelante = controles.target.clone().sub(camara.position).setY(0).normalize();
    const derecha = new THREE.Vector3().crossVectors(adelante, ARRIBA);
    const correr = (v, n) => { v.multiplyScalar(n); camara.position.add(v); controles.target.add(v); };
    if (k === 'arrowup' || k === 'w') correr(adelante, 30);
    else if (k === 'arrowdown' || k === 's') correr(adelante, -30);
    else if (k === 'arrowright' || k === 'd') correr(derecha, 30);
    else if (k === 'arrowleft' || k === 'a') correr(derecha, -30);
    else if (k === 'q' || k === 'e') camara.position.sub(controles.target).applyAxisAngle(ARRIBA, k === 'q' ? 0.12 : -0.12).add(controles.target);
    else if (k === '+' || k === '=') acercar(0.8);
    else if (k === '-') acercar(1.25);
    else if (k === 'r') $('#c-general').onclick();
    else return;
    ev.preventDefault();
  });

  // ---------- pantalla ----------
  const DIBUJO = {
    'caldén': '<path d="M20 37V21" stroke-width="3"/><path d="M5 21c2-9 8-13 15-13s13 4 15 13c-5 2-10 3-15 3s-10-1-15-3z" fill="currentColor" stroke="none"/>',
    molino: '<path d="M14 38L20 15L26 38M16 30h8"/><circle cx="20" cy="13" r="2" fill="currentColor"/><path d="M20 13V2M20 13H31M20 13L28 5M20 13L12 5M20 13H9"/>',
    tranquera: '<path d="M5 12v24M35 12v24M5 16h30M5 24h30M5 32h30M5 32L35 16"/>',
    'comodín': '<path d="M20 2l4 14 14 4-14 4-4 14-4-14-14-4 14-4z" fill="currentColor" stroke="none"/>',
  };
  // la provincia y cada ejido se definen una vez; los naipes los citan con <use>
  const enMapa = ([lon, lat]) => `${Math.round((lon - T.W) * 79.7)} ${Math.round((T.N - lat) * 100)}`;
  const trazoEjido = l => l.a.map(an => 'M' + an.map(enMapa).join('L') + 'z').join('');
  const ARCO = 'M2 84V36A44 34 0 0 1 90 36V84z', ARCO_ANCHO = 'M2 44V26A48 24 0 0 1 98 26V44z';
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><clipPath id="arco"><path d="${ARCO}"/></clipPath><clipPath id="arco-ancho"><path d="${ARCO_ANCHO}"/></clipPath><path id="prov" d="${L.map(trazoEjido).join('')}"/>${L.map((l, i) => `<path id="ej-${i}" d="${trazoEjido(l)}"/>`).join('')}</defs></svg>`);
  // naipe de tarot con la figura del TEG: numeral arriba, ventana en arco con rayos y, adentro, la silueta propia de
  // ese ejido agrandada; abajo a la derecha, dónde queda en la provincia. El comodín es el 0, como El Loco.
  const romano = n => { let s = ''; for (const [v, r] of [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; };
  const RAYOS = Array.from({ length: 24 }, (_, k) => `M40 44L${(40 + 90 * Math.cos(k * Math.PI / 12 + 0.13)).toFixed(1)} ${(44 + 90 * Math.sin(k * Math.PI / 12 + 0.13)).toFixed(1)}`).join('');
  const CAJAS = L.map(l => { const p = l.a.flat().map(q => enMapa(q).split(' ').map(Number)); return [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))]; });
  // la rosa de los vientos del comodín: cuatro puntas cortas y cuatro largas, cada una mitad en tinta y mitad en papel
  const ROSA = [[45, 25], [0, 38]].map(([giro, largo]) => [0, 90, 180, 270].map(k => [-45, 45].map(lado => {
    const p = (g, d) => `${(46 + d * Math.sin(g * Math.PI / 180)).toFixed(1)} ${(45 - d * Math.cos(g * Math.PI / 180)).toFixed(1)}`;
    return `<path d="M46 45L${p(giro + k, largo)}L${p(giro + k + lado, 9)}z" fill="${lado < 0 ? '#1A140E' : '#EFE7D6'}" stroke="#1A140E" stroke-width="1" stroke-linejoin="round"/>`;
  }).join('')).join('')).join('');
  function arcano(i) {
    let figura = ROSA;
    if (i >= 0) {
      const [x0, y0, x1, y1] = CAJAS[i], k = Math.min(50 / (x1 - x0), 40 / (y1 - y0));
      figura = `<use href="#ej-${i}" fill="#1A140E" stroke="#EFE7D6" stroke-width="${(1.5 / k).toFixed(1)}" transform="translate(${(40 - k * (x0 + x1) / 2).toFixed(1)} ${(44 - k * (y0 + y1) / 2).toFixed(1)}) scale(${k.toFixed(3)})"/>`
        + `<g transform="translate(67 58) scale(0.05)"><use href="#prov" fill="#5C4A36"/><circle cx="${enMapa(L[i].p).replace(' ', '" cy="')}" r="52" fill="#EFE7D6" stroke="#1A140E" stroke-width="22"/></g>`;
    }
    return `<svg class="arcano" viewBox="0 0 92 84" aria-hidden="true"><g clip-path="url(#arco)"><path d="${RAYOS}" stroke="#CDBFA6" stroke-width="1.3"/>${figura}</g><path d="${ARCO}" fill="none" stroke="#1A140E" stroke-width="1.4"/><path d="${estrella(7, 8, 6)}${estrella(85, 8, 6)}" fill="#1A140E"/></svg>`;
  }
  const lamina = d => `<svg class="lamina" viewBox="0 0 100 44" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.map(([m, t]) => m === 'f' ? `<path d="${t}" fill="#1A140E"/>` : `<path d="${t}" stroke="${m === 'p' ? '#EFE7D6' : '#1A140E'}" stroke-width="${m === 'p' ? 3 : 1.6}"/>`).join('')}</svg>`;
  const simbolo = s => `<svg class="sim" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${DIBUJO[s]}</svg>`;
  // la misión va en una ventana apaisada: el emblema de la Alianza o los de las dos regiones y, al lado, dónde quedan
  function naipeMision(a) {
    const o = E.objetivos[a], destruir = o.tipo === 'destruir';
    const emblemas = destruir ? [ALIANZAS[o.blanco].icono] : o.regs.map(r => D.iconos[r]), lado = destruir ? 30 : 22;
    return `<div class="naipe ancha objetivo" role="button" tabindex="0" title="${textoObjetivo(a)}"><span class="tipo">Misión secreta</span>
      <svg class="arcano" viewBox="0 0 100 45" aria-hidden="true"><g clip-path="url(#arco-ancho)"><path d="${ARCO_ANCHO}" fill="#EFE7D6"/><path d="${RAYOS}" transform="translate(10)" stroke="#CDBFA6" stroke-width="1.3"/>${emblemas.map((s, k) => `<image style="mix-blend-mode:multiply" href="${s}" x="${(destruir ? 17 : 8) + k * 24}" y="${41 - lado}" width="${lado}" height="${lado}"/>`).join('')}<g transform="translate(57 11) scale(0.07)"><use href="#prov" stroke="#1A140E" stroke-width="26"/><use href="#prov" fill="#CDBFA6"/>${locsObjetivo(a).map(i => `<use href="#ej-${i}" fill="#1A140E"/>`).join('')}</g></g><path d="${ARCO_ANCHO}" fill="none" stroke="#1A140E" stroke-width="1.4"/><path d="${estrella(6, 6, 4)}${estrella(94, 6, 4)}" fill="#1A140E"/></svg>
      <b>${destruir ? `Contra el ${ALIANZAS[o.blanco].corto}` : `${o.regs[0]} y ${o.regs[1]}`}</b><small>${destruir ? `Dejalo con ${RESTO_DESTRUIR} localidades o menos` : `Completá las dos y juntá ${MINIMO_REGIONES} localidades`}, o llegá a ${META}.</small><span class="marca">Ver en el mapa</span></div>`;
  }
  // el nombre se achica hasta que su palabra más larga entra en el naipe: acá se mide cuánto ocupa, en em
  const medidor = document.createElement('canvas').getContext('2d'); medidor.font = '700 100px Cinzel';
  const largoDe = n => (Math.max(...n.replace('-', '- ').split(' ').map(p => medidor.measureText(p).width)) / 100 + 0.1).toFixed(2);
  const enNaipe = n => n.replace('Chacharramendi', 'Chacha- rramendi');

  const botonLoc = t => `<button data-t="${t}" title="${L[t].n}, ${nombreDe(E.dueno[t])}: ${ejs(E.tropas[t])}">${siluetaSvg(E.dueno[t])}${L[t].n} ${E.tropas[t]}</button>`;

  let marcada = -1;
  function actualizar() {
    pintar();
    const a = E.actual, mio = a === E.humano && !E.terminado, empezada = E.ronda > 0;
    const fases = { refuerzos: 'Refuerzos', ataque: 'Ataque', reagrupar: 'Reagrupar' };
    ['#lado', '#abajo'].forEach(s => $(s).classList.toggle('oculto', !empezada));
    // mientras se tiran los dados la columna de la derecha y los naipes se corren: tapaban la bandeja. El tutorial ocupa la columna
    const enBandeja = (E.lanzando || (E.rafaga && opt('dados'))) && !E.eligiendo;
    if (enBandeja || E.enTutorial) $('#lado').classList.add('oculto');
    if (enBandeja) $('#abajo').classList.add('oculto');
    $('#ronda').innerHTML = empezada ? `Ronda ${E.ronda}${E.ultima ? ', la última' : E.ronda >= RONDA_SISMO_DESDE - 2 ? ', se acerca el sismo' : ''}<span class="solo-tel">: ${CARTAS[E.carta].nombre}</span>` : 'Partida sin empezar';
    $('#turno-quien').textContent = empezada ? `Turno ${Math.max(1, E.turnos)}: ${ALIANZAS[a].corto}${a === E.humano ? ' (vos)' : ''}` : 'Turno';
    $('#turno-fase').textContent = E.terminado ? 'Partida terminada' : !empezada ? '' : (mio ? `Etapa ${['refuerzos', 'ataque', 'reagrupar'].indexOf(E.fase) + 1} de 3: ` : '') + fases[E.fase] + (E.fase === 'refuerzos' && E.porColocar ? `, ${E.porColocar} por ubicar` : '');
    $('#marcador').innerHTML = TODAS.map(b => `<div class="ficha-hud${b === a && empezada && !E.terminado ? ' turno' : ''}${cuenta(b) ? '' : ' fuera'}">
        <img src="${ALIANZAS[b].icono}" alt=""><span>${siluetaSvg(b)}${ALIANZAS[b].corto}${b === E.humano && empezada ? ' <span class="vos">(vos)</span>' : E.nombres[b] ? `<span class="quien">, ${E.nombres[b]}</span>` : ''}${b === a && empezada && !E.terminado ? ', juega' : ''}</span>
        <small>${cuenta(b)} loc., ${ejercitos(b)} ej., ${E.mano[b].length} tarj.</small></div>`).join('')
      + `<div class="ficha-hud sin-icono"><span>${siluetaSvg(-1)}Libres</span><small>${cuenta(-1)} loc., ${ejercitos(-1)} ej.</small></div>`;
    // en el teléfono la fila de Alianzas no entra entera: al cambiar el turno se corre hasta la que juega
    const juega = $('#marcador .turno');
    if (juega && marcada !== a) { marcada = a; $('#marcador').scrollLeft = juega.offsetLeft - $('#marcador').offsetLeft; }

    let acc = '';
    const piensa = { refuerzos: 'reparte sus refuerzos', ataque: 'mira por dónde atacar', reagrupar: 'acomoda sus ejércitos' };
    if (!mio) acc = E.terminado ? '<p>La partida terminó.</p>'
      : `<p>Juegan los ${ALIANZAS[a].nombre}.</p><p class="sub">Un momento: ${E.nombres[a]} ${piensa[E.fase]}.</p>`;
    else if (E.iaJugando) acc = '<p>La IA está jugando tu turno.</p>';
    else if (E.eligiendo) acc = '<p>Conquistaste: elegí en el cuadro del medio cuántos ejércitos pasan.</p>';
    else if (E.lanzando && !E.rafaga) acc = '<p>Arrastrá sobre la bandeja y soltá para tirar los dados.<span class="solo-mouse"> Con la barra espaciadora se tiran solos.</span></p>';
    else if (E.rafaga) acc = `<p>Atacando ${L[E.ultimaTirada.t].n} hasta conquistarla o quedarte con un ejército.</p>`;
    else if (E.fase === 'refuerzos') {
      acc = !E.porColocar ? '<p>Ya ubicaste todos tus ejércitos. Pasá al ataque.</p>' : `<p>Ubicá <b>${ejs(E.porColocar)}</b>: tocá una localidad tuya, de las marcadas con un aro de luz.${L.some((_, i) => E.dueno[i] === a && !tieneBlanco(i)) ? ` Las de aro cortado no van a poder atacar en este turno${E.carta === 'neblina' ? ': con Neblina solo se ataca a las libres' : E.carta === 'rutas' ? ': con Rutas cortadas solo se ataca dentro de la misma región' : ''}.` : ''}</p>`;
      acc += `${E.porColocar ? filaDeA() : ''}<div class="botones"><button class="principal" id="b-fase" ${E.porColocar ? 'disabled' : ''}>Pasar al ataque</button><button id="b-deshacer" ${E.puestos.length ? '' : 'disabled'}>Deshacer</button><button id="b-ia">Que juegue la IA</button></div>`;
    } else if (E.fase === 'ataque') {
      const bl = blancos();
      acc = E.sel < 0
        ? `<p>${L.some((_, i) => E.dueno[i] === a && E.tropas[i] > 1 && tieneBlanco(i)) ? 'Tocá una localidad tuya marcada con un aro de luz y después la que querés atacar, marcada con una flecha' : 'Ninguna localidad tuya puede atacar en este turno. Pasá a reagrupar'}.</p>`
        : `<p>Desde <b>${L[E.sel].n}</b> (${E.tropas[E.sel]}) podés atacar a:</p><div class="blancos">${bl.map(botonLoc).join('') || `<p>ninguna: ${E.carta === 'neblina' && vec[E.sel].some(t => E.dueno[t] !== a) ? 'con la carta Neblina solo se ataca a localidades libres y esta no limita con ninguna' : E.carta === 'rutas' && vec[E.sel].some(t => E.dueno[t] !== a) ? 'con Rutas cortadas solo se ataca dentro de la misma región' : 'no tiene vecinas ajenas fuera de pacto'}. Elegí otra de las marcadas con aro.</p>`}</div>${avisoRio(bl)}`;
      const u = E.ultimaTirada;
      if (E.sel >= 0 && u && u.o === E.sel && puedeAtacar(u.o, u.t))
        acc += `<div class="botones"><button id="b-hasta">Seguir atacando ${L[u.t].n} hasta conquistarla</button></div>`;
      acc += `<div class="botones"><button class="principal" id="b-fase">Pasar a reagrupar</button><button id="b-ia">Que juegue la IA</button></div>`;
    } else {
      acc = E.sel < 0
        ? `<p>${L.some((_, i) => E.dueno[i] === a && E.disp[i] > 0 && vec[i].some(t => E.dueno[t] === a)) ? 'Tocá una localidad tuya y después una vecina tuya para pasarle ejércitos' : 'No te quedan ejércitos para mover. Terminá el turno'}.</p>`
        : blancos().length ? `<p>Desde <b>${L[E.sel].n}</b> podés mover ${E.disp[E.sel]} a:</p><div class="blancos">${blancos().map(botonLoc).join('')}</div>${avisoRio(blancos())}`
        : `<p><b>${L[E.sel].n}</b> ${E.disp[E.sel] > 0 ? 'no tiene vecinas tuyas' : 'no tiene ejércitos para mover en este turno'}. Tocá otra de las marcadas con aro o terminá el turno.</p>`;
      acc += filaDeA() + `<div class="botones"><button class="principal" id="b-fase">Terminar el turno</button><button id="b-volver" ${E.pases.length ? '' : 'disabled'}>Deshacer</button></div>`;
    }
    const etapa = ['refuerzos', 'ataque', 'reagrupar'].indexOf(E.fase) + 1;
    $('#acciones').innerHTML = (mio && empezada ? `<h2>Tu turno, etapa ${etapa} de 3: ${fases[E.fase]}</h2>` : '<h2>Qué hacer</h2>')
      + (E.ultima && !E.terminado ? `<p>Es la última ronda: al cerrarla gana quien tenga más localidades${E.ronda < reglas.RONDA_SISMO_MAX - 1 ? `, si lleva ${MARGEN_SISMO} de ventaja` : ''}.</p>` : '') + acc;
    const bf = $('#b-fase'); if (bf) bf.onclick = () => { sonar('aceptar'); pasarFase(); };
    const bd = $('#b-deshacer'); if (bd) bd.onclick = () => { const [i, n] = E.puestos.pop(); E.tropas[i] -= n; E.porColocar += n; toc(1); guardar(); actualizar(); };
    const bv = $('#b-volver'); if (bv) bv.onclick = () => { const [o, t, n] = E.pases.pop(); E.tropas[o] += n; E.tropas[t] -= n; E.disp[o] += n; toc(1); guardar(); actualizar(); };
    const bi = $('#b-ia'); if (bi) bi.onclick = () => { sonar('aceptar'); E.sel = -1; jugarIA(); };
    const bh = $('#b-hasta'); if (bh) bh.onclick = () => atacarHasta(E.ultimaTirada.o, E.ultimaTirada.t);
    document.querySelectorAll('[data-de-a]').forEach(b => { b.onclick = () => { deA = +b.dataset.deA; actualizar(); }; });
    document.querySelectorAll('#acciones [data-t]').forEach(b => { b.onclick = ev => tocar(+b.dataset.t, ev.shiftKey); });

    $('#carta').innerHTML = `<div class="naipe ancha"><span class="tipo">Ronda ${E.ronda}<i>${CARTAS[E.carta].num}</i></span>${lamina(CARTAS[E.carta].dibujo)}<b>${CARTAS[E.carta].nombre}</b><small>${CARTAS[E.carta].texto}</small></div>`;

    const libre = mio && !E.iaJugando && !E.lanzando && !E.rafaga && !E.enTutorial;
    const mano = E.mano[E.humano];
    const valor = valorCanje(E.canjes[E.humano]);
    const puedeCanjear = libre && E.fase === 'refuerzos' && trio(mano);
    $('#mision').innerHTML = empezada ? naipeMision(E.humano) : '';
    const cuantas = mano.length === 1 ? '1 tarjeta' : `${mano.length} tarjetas`;
    $('#canje').innerHTML = !mano.length ? 'Sin tarjetas: conquistá una localidad y sacás una.'
      : puedeCanjear ? `${cuantas}. Ya podés canjear tres. <button class="principal" id="b-canje">Canjear por ${valor} ejércitos</button>`
      : `${cuantas}. Tres iguales o tres distintas valen ${valor} ejércitos.`;
    $('#mano').style.setProperty('--n', mano.length);
    $('#mano').innerHTML = mano.map(c => `<div class="naipe"${c.loc < 0 ? '' : ` title="${L[c.loc].n}: ${c.simbolo}, región ${L[c.loc].r}"`}><span class="tipo">${simbolo(c.simbolo)}<i style="--largo:${largoDe(romano(c.loc + 1) || '0')}">${romano(c.loc + 1) || '0'}</i>${simbolo(c.simbolo)}</span>${arcano(c.loc)}${c.loc < 0 ? `<b style="--largo:${largoDe('Comodín')}">Comodín</b><small>vale por cualquiera</small>` : `<b style="--largo:${largoDe(enNaipe(L[c.loc].n))}">${enNaipe(L[c.loc].n)}</b><small>${c.simbolo}<br>${L[c.loc].r}</small>`}</div>`).join('');
    const ob = $('#mision .objetivo');
    if (ob) ob.onkeydown = ob.onclick = ev => {
      if (E.enTutorial || (ev.key && ev.key !== 'Enter')) return;
      // donde los naipes se guardan, el primer toque los levanta y el segundo los baja para que se vea el mapa
      if ($('#b-mesa').offsetParent) {
        ev.stopPropagation();
        const abierta = $('#app').classList.toggle('mesa-abierta');
        actualizar();
        if (abierta) return;
      }
      ejemplo.aros = locsObjetivo(E.humano); mirarA(ejemplo.aros, 700);
      setTimeout(() => { if (!E.enTutorial) ejemplo.aros = []; }, 6000);
    };
    const bc = $('#b-canje'); if (bc) bc.onclick = () => { avisarCanje(E.humano, reglas.canjear(E.humano)); guardar(); actualizar(); };

    const otras = TODAS.filter(b => b !== E.humano && cuenta(b) > 0);
    const conPacto = otras.filter(b => enPacto(E.humano, b)).map(b => ALIANZAS[b].corto);
    $('#pactos summary').textContent = conPacto.length ? `Pactos: ${conPacto.join(', ')}` : libre && otras.some(b => puedeProponer(b)) ? 'Pactos: podés proponer' : 'Pactos: ninguno';
    $('#lista-pactos').innerHTML = otras.map(b => `<p><span>${ALIANZAS[b].corto}: ${enPacto(E.humano, b) ? `hasta tu turno de la ronda ${E.pactos[clavePacto(E.humano, b)].fin}` : E.ronda < (E.sinPacto[b] || 0) ? `sin pacto, se puede proponer desde la ronda ${E.sinPacto[b]}` : 'sin pacto'}</span>${libre && puedeProponer(b) ? `<button data-pacto="${b}" aria-label="Proponer un pacto a ${ALIANZAS[b].corto}">Proponer</button>` : ''}</p>`).join('') + `<p class="sub">Un pacto es no atacarse durante ${RONDAS_PACTO} rondas.</p>`;
    document.querySelectorAll('[data-pacto]').forEach(b => { b.onclick = () => proponerPacto(+b.dataset.pacto); });
    apoyar();

    $('#regiones').innerHTML = '<table>' + REG.map(R => {
      const ds = [...new Set(R.locs.map(i => E.dueno[i]))];
      return `<tr class="region"><td><img src="${D.iconos[R.nombre]}" alt="">${R.nombre}${ds.length === 1 && ds[0] >= 0 ? `<small>completa: ${ALIANZAS[ds[0]].corto}</small>` : ''}</td>${[...TODAS, -1].map(b => `<td class="n" title="${b < 0 ? 'Libres' : ALIANZAS[b].corto}">${siluetaSvg(b)}${R.locs.filter(i => E.dueno[i] === b).length}</td>`).join('')}<td class="n">+${R.bonus}</td></tr>`;
    }).join('') + '</table><p class="sub">Cuántas localidades tiene cada Alianza y los ejércitos que da la región por turno a quien la completa. El premio es la mitad de las localidades de la región que limitan con otra región, redondeado para arriba.</p>';
    $('#registro').innerHTML = E.registro.map(({ t, a }) => `<li>${a >= 0 ? `<img src="${ALIANZAS[a].icono}" alt="${ALIANZAS[a].corto}">` : '<span></span>'}<span>${t}</span></li>`).join('');
  }

  $('#b-menu').onclick = () => { $('#menu').classList.toggle('oculto'); actualizar(); };
  $('#b-mesa').onclick = () => { $('#app').classList.toggle('mesa-abierta'); actualizar(); };
  $('#abajo').addEventListener('click', ev => {
    if ($('#app').classList.contains('mesa-abierta') || $('#b-mesa').offsetParent === null || !ev.target.closest('.naipe')) return;
    ev.stopPropagation(); $('#b-mesa').onclick();
  }, true);
  $('#b-seguir').onclick = () => $('#menu').classList.add('oculto');
  $('#b-tutorial').onclick = () => { $('#menu').classList.add('oculto'); if (cuenta(E.humano)) tutorial(() => {}); };

  // ---------- tutorial: explica las tres etapas del turno sobre tus propias localidades ----------
  // cada paso: qué parte de la pantalla marca, título, texto y qué muestra el mapa (aros, flechas y a dónde va la cámara)
  function pasosTutorial() {
    const a = E.humano, mias = L.map((_, i) => i).filter(i => E.dueno[i] === a);
    const ajenas = i => vec[i].filter(t => E.dueno[t] !== a), propias = i => vec[i].filter(t => E.dueno[t] === a);
    // el ejemplo es una localidad tuya con vecinas ajenas para atacar y, si se puede, una vecina tuya para reagrupar;
    // las del paso por el río quedan para el final: su flecha caería en la otra punta del mapa
    const base = [...mias].sort((x, y) => RIO.includes(x) - RIO.includes(y) || (propias(y).length > 0) - (propias(x).length > 0) || ajenas(y).length - ajenas(x).length)[0];
    const al = ALIANZAS[a];
    return [
      ['#marcador', `Jugás con los ${al.nombre}`, `${al.lema} En el mapa tus localidades llevan un ${NOMBRE_SILUETA[a]} con el número de ejércitos que tienen; cada Alianza tiene su figura y arriba está la de todas. Las de hexágono gris están libres: todavía no son de nadie.`,
        { aros: mias, flechas: [], mira: null }],
      ['#mision', 'Tu misión secreta', `${textoObjetivo(a)} Los aros marcan en el mapa las localidades de tu misión. La ves solo vos. También ganás si juntás ${META} localidades.`,
        { aros: locsObjetivo(a), flechas: [], mira: locsObjetivo(a) }],
      [null, 'Etapa 1 de 3: refuerzos', `Cada turno recibís ejércitos nuevos: uno cada dos localidades que tengas, y nunca menos de 3. Los ubicás tocando localidades tuyas, por ejemplo ${L[base].n}, que está marcada con el aro. Conviene reforzar las que limitan con otras Alianzas.`,
        { aros: [base], flechas: [], mira: [base] }],
      [null, 'Etapa 2 de 3: ataque', `Desde una localidad tuya con 2 ejércitos o más atacás a una vecina ajena: las flechas marcan las de ${L[base].n}. Se tiran los dados y se comparan de a pares, de mayor a menor: quien sacó menos pierde un ejército y, si empatan, pierde quien ataca. Si la vecina queda sin ejércitos, la conquistás.`,
        { aros: [base], flechas: ajenas(base), mira: [base, ...ajenas(base)] }],
      [null, 'Etapa 3 de 3: reagrupar', 'Pasás ejércitos entre localidades tuyas vecinas y terminás el turno. Si conquistaste alguna, sacás una tarjeta: tres iguales o tres distintas se canjean por ejércitos.',
        { aros: [base], flechas: propias(base), mira: [base, ...propias(base)] }],
      ['#carta', 'La carta de la ronda', `Cada ronda sale una carta que cambia una regla para todas las Alianzas; esta es ${CARTAS[E.carta].nombre}. Desde la ronda ${RONDA_SISMO_DESDE - 1} puede temblar la tierra y esa ronda pasa a ser la última: gana quien tenga más localidades. Durante la partida, en este mismo lugar vas a leer en qué etapa estás y qué hacer.`,
        { aros: [], flechas: [], mira: null }],
    ];
  }
  function tutorial(alTerminar) {
    const el = $('#tutorial');
    let k = 0;
    const PASOS = pasosTutorial();
    E.enTutorial = true;
    const cerrar = () => {
      if (!E.enTutorial) return;
      $('#app').classList.remove('mesa-abierta');
      document.querySelectorAll('.foco').forEach(f => f.classList.remove('foco'));
      ejemplo.aros = []; ejemplo.flechas = [];
      el.classList.add('oculto'); E.enTutorial = false; alTerminar(); verTodo(600);
    };
    const mostrar = () => {
      const [sel, titulo, texto, mapa] = PASOS[k];
      // en el teléfono la mesa de cartas está cerrada: se abre en los pasos que muestran un naipe, salvo que tape el mapa que hay que mirar
      $('#app').classList.toggle('mesa-abierta', sel === '#carta' || sel === '#mision' && innerHeight > 500);
      document.querySelectorAll('.foco').forEach(f => f.classList.remove('foco'));
      ejemplo.aros = mapa.aros; ejemplo.flechas = mapa.flechas;
      el.innerHTML = `<p class="paso">Paso ${k + 1} de ${PASOS.length}</p><h2>${titulo}</h2><p>${texto}</p>
        <div class="botones"><button class="principal" id="t-sig">${k === PASOS.length - 1 ? 'Empezar a jugar' : 'Siguiente'}</button>${k ? '<button id="t-ant">Anterior</button>' : ''}${k < PASOS.length - 1 ? '<button id="t-saltar">Saltar el tutorial</button>' : ''}</div>`;
      el.classList.remove('oculto');
      actualizar();
      if (sel) { $(sel).classList.add('foco'); $(sel).scrollIntoView({ block: 'nearest', inline: 'center' }); }
      if (mapa.mira) mirarA(mapa.mira, 700); else verTodo(700);
      $('#t-sig').onclick = () => { sonar('aceptar'); if (++k < PASOS.length) mostrar(); else cerrar(); };
      if (k) $('#t-ant').onclick = () => { k--; mostrar(); };
      if (k < PASOS.length - 1) $('#t-saltar').onclick = cerrar;
    };
    mostrar();
  }

  $('#musica').onclick = () => { if (musica.paused) musica.play(); else musica.pause(); };
  $('#tema').onchange = () => { const sonaba = !musica.paused; musica.src = 'sonidos/musica/' + $('#tema').value; if (sonaba) musica.play(); };
  $('#o-rol').onchange = () => pintar();
  $('#lugar').onchange = ponerLugar;
  $('#o-brazo').onchange = () => mesa.mostrarBrazos(opt('brazo'));

  // las opciones quedan como las dejaste; en el teléfono los brazos arrancan apagados porque pesan
  const OPCIONES = 'teg-la-pampa-opciones', CAMPOS = ['#o-rol', '#o-dados', '#o-defensa', '#o-brazo', '#ritmo', '#dificultad', '#tema', '#lugar'];
  const valorDe = el => el.type === 'checkbox' ? el.checked : el.value;
  const previas = JSON.parse(localStorage.getItem(OPCIONES));
  if (previas) CAMPOS.forEach(c => { if (c in previas) $(c)[$(c).type === 'checkbox' ? 'checked' : 'value'] = previas[c]; });
  else if (matchMedia('(max-width: 820px), (max-height: 500px)').matches) $('#o-brazo').checked = false;
  musica.src = 'sonidos/musica/' + $('#tema').value;
  ponerLugar();
  $('#pactos').open = innerWidth > 820 && innerHeight > (innerWidth > 1100 ? 700 : 850);
  CAMPOS.forEach(c => $(c).addEventListener('change', () => localStorage.setItem(OPCIONES, JSON.stringify(Object.fromEntries(CAMPOS.map(k => [k, valorDe($(k))]))))));

  // ---------- tu mano: elección y vista previa ----------
  const estiloElegido = a => ({ piel: $('#b-piel').value, manga: $('#b-manga').value === 'alianza' ? ALIANZAS[a].color : $('#b-manga').value, puno: $('#b-puno').value, accesorio: $('#b-acc').value,
    ...($('#b-manga').value === 'alianza' ? { trama: a, tinta: ALIANZAS[a].tinta } : {}) });
  const previa = new THREE.WebGLRenderer({ canvas: $('#vista-brazo'), antialias: true, alpha: true });
  const escenaPrevia = new THREE.Scene(), camPrevia = new THREE.PerspectiveCamera(30, 300 / 196, 1, 600);
  camPrevia.position.set(22, 40, 62); camPrevia.lookAt(0, 4, 0);
  escenaPrevia.add(new THREE.HemisphereLight('#F3EAD8', '#3E3226', 1.4));
  const solPrevia = new THREE.DirectionalLight('#FFF3DD', 2); solPrevia.position.set(40, 80, 60); escenaPrevia.add(solPrevia);
  let brazoPrevio = null;
  function armarPrevia() {
    if (brazoPrevio) escenaPrevia.remove(brazoPrevio.grupo);
    brazoPrevio = mesa.crearBrazo(estiloElegido(0)); escenaPrevia.add(brazoPrevio.grupo);
  }
  // las personas pesan más que todo el resto del código: se piden recién ahora, el juego no las espera y se sientan cuando llegan
  const personas = new Promise((ok, mal) => {
    const s = document.createElement('script'); s.src = 'personas.js'; s.onload = ok;
    s.onerror = () => mal(new Error('No se pudo bajar personas.js: se juega sin gente en la mesa'));
    document.head.append(s);
  });
  ['#b-piel', '#b-manga', '#b-puno', '#b-acc'].forEach(s => { $(s).onchange = () => personas.then(armarPrevia); });
  personas.then(() => { armarPrevia(); girarPrevia(); });
  function girarPrevia() {
    if ($('#inicio').classList.contains('oculto')) return;
    requestAnimationFrame(girarPrevia);
    const t = performance.now() / 1000;
    brazoPrevio.poner(new THREE.Vector3(-60, 14, 30), new THREE.Vector3(8 + Math.sin(t) * 3, 0, Math.cos(t * 0.8) * 3), Math.sin(t * 1.6) > 0.3);
    previa.render(escenaPrevia, camPrevia);
  }

  // ---------- arranque ----------
  // quién juega por cada Alianza: siempre dos mujeres y dos varones, así en la mesa hay de las dos siempre
  const ELENCO = [
    { nombre: 'Celeste', mujer: true, aros: true, alto: 1.0, piel: '#5E3B26', pelo: '#1E1610', peinado: 'melena', cuello: 'panuelo', panuelo: '#2F4A6B', utileria: 'mate', puno: 'guarda', accesorio: 'reloj' },
    { nombre: 'Ramón', alto: 1.06, piel: '#9C6B48', pelo: '#1E1610', cara: 'bigote', cuello: 'panuelo', panuelo: '#7A1F1F', utileria: 'mate', puno: 'liso', accesorio: 'anillo' },
    { nombre: 'Hugo', alto: 0.97, anteojos: true, piel: '#C99B76', pelo: '#BDB6AA', cara: 'barba', cuello: 'poncho', poncho: '#6E2A2A', utileria: 'cuaderno', puno: 'liso', accesorio: 'reloj' },
    { nombre: 'Nélida', mujer: true, aros: true, alto: 0.94, piel: '#E8C4A0', pelo: '#8A6A45', peinado: 'trenza', cuello: 'poncho', poncho: '#4A3A2A', utileria: 'cuaderno', puno: 'arremangada', accesorio: 'pulsera' }];
  $('#eleccion').innerHTML = ALIANZAS.map((al, a) => `<button data-a="${a}" style="--c:${al.color}"><img src="${al.icono}" alt=""><span><b>${al.nombre.replace(al.corto, `<span>${al.corto}</span>`)}</b><small>${al.lema}</small><small>En el mapa: ${NOMBRE_SILUETA[a]} con trama de ${al.trama}.</small></span></button>`).join('');
  $('#meta').textContent = META;
  document.querySelectorAll('#eleccion button').forEach(b => {
    b.onclick = () => {
      sonar('aceptar');
      E.humano = +b.dataset.a;
      $('#inicio').classList.add('oculto');
      // cada Alianza tiene siempre a la misma persona, así se aprende quién es quién; los lugares se sortean
      const asientos = mezclar(['oeste', 'norte', 'este']);
      E.mesa = ALIANZAS.map((al, a) => {
        if (a === E.humano) return { a, estilo: estiloElegido(a), asiento: 'sur' };
        const r = ELENCO[a]; E.nombres[a] = r.nombre;
        return { a, estilo: { ...r, manga: al.color, tinta: al.tinta, trama: a, icono: al.icono, sombrero: ['gorra', 'boina', 'sombrero', 'gorro'][a] }, asiento: asientos.shift() };
      });
      sentar();
      sortearPrimero();
      contarRonda(reglas.nuevaRonda());
      anotar(`Por sorteo, cada ronda la abren los ${ALIANZAS[E.primero].nombre}.`, E.primero);
      tutorial(() => contarTurno(reglas.empezarTurno()));
    };
  });
  function sentar() {
    personas.then(() => {
      E.mesa.forEach(({ a, estilo, asiento }) => mesa.sumarBrazo(a, estilo, asiento));
      mesa.mostrarBrazos(opt('brazo'));
    });
    verTodo(1100);
  }

  // partida guardada: se retoma en la jugada en que quedó
  const guardada = JSON.parse(localStorage.getItem(GUARDADA));
  if (guardada) {
    const el = $('#guardada');
    el.innerHTML = `<p>Tenés una partida guardada: ronda ${guardada.ronda}, jugás con los ${ALIANZAS[guardada.humano].nombre}, ${locs(guardada.dueno.filter(d => d === guardada.humano).length)}.</p>
      <div class="botones"><button class="principal" id="b-retomar">Seguir esa partida</button></div>
      <p class="sub">Si elegís una Alianza, empieza una partida nueva y la guardada se pierde.</p>`;
    el.classList.remove('oculto');
    $('#b-retomar').onclick = () => {
      sonar('aceptar');
      Object.assign(E, guardada, { propuesto: new Set(guardada.propuesto), sel: -1, iaJugando: false, lanzando: false, rafaga: false, eligiendo: false, enTutorial: false });
      $('#inicio').classList.add('oculto');
      sentar();
      mesa.soltarCarta(CARTAS[E.carta], 0);
      mesa.efecto(E.carta);
      // quedó una anexión sin cerrar: pasan los ejércitos que pasarían sin elegir
      if (E.pendiente) { const { o, t, mueve } = E.pendiente; concretar(o, t, mueve, E.dueno[t]); guardar(); }
      actualizar();
      // quedó una tirada en el aire: ese ataque se tira de nuevo, no se puede cancelar
      const enCurso = E.tirando; E.tirando = null;
      (enCurso ? atacar(enCurso.o, enCurso.t) : Promise.resolve()).then(() => { actualizar(); if (E.actual !== E.humano && !E.terminado) jugarIA(); });
    };
  }
  repartir();
  actualizar();
  requestAnimationFrame(cuadro);
}
