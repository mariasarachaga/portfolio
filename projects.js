/* Ventanas de proyectos. Los textos van en pares [español, inglés]. */
(() => {
const L = () => document.documentElement.lang === 'es' ? 0 : 1;
const t = p => Array.isArray(p) ? p[L()] : p;
const REDUCED = matchMedia('(prefers-reduced-motion:reduce)').matches;
const num = (v, d = 1) => v.toLocaleString(L() ? 'en-US' : 'es-AR', {minimumFractionDigits:d, maximumFractionDigits:d});
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const VIO = '#8789FF', COR = '#F1675C', GRN = '#90EE90', TXT = '#F0EDE8';

let cleanup = [];                       // timers y loops de la ventana abierta
const later = (f, ms) => { const id = setTimeout(f, ms); cleanup.push(() => clearTimeout(id)); return id; };
function loop(f){ let on = true, id; const k = ts => { if(!on) return; f(ts); id = requestAnimationFrame(k); }; id = requestAnimationFrame(k); const stop = () => { on = false; cancelAnimationFrame(id); }; cleanup.push(stop); return stop; }

function stage(root, title, sub){
  const s = el(`<section class="pw-stage"><h3 class="pw-sh">${t(title)}</h3>${sub ? `<p class="pw-sp">${t(sub)}</p>` : ''}</section>`);
  root.append(s); return s;
}
function chips(parent, items, cur, on){
  const c = el('<div class="pw-ctl"></div>');
  items.forEach((it, i) => {
    const b = el(`<button type="button" class="pw-chip" aria-pressed="${i === cur}">${t(it)}</button>`);
    b.onclick = () => { [...c.children].forEach((x, j) => x.setAttribute('aria-pressed', j === i)); on(i); };
    c.append(b);
  });
  parent.append(c); return c;
}
const note = (p, x) => p.append(el(`<p class="pw-note">${t(x)}</p>`));
const out = p => { const o = el('<p class="pw-out" aria-live="polite"></p>'); p.append(o); return o; };
function bars(parent, rows){            // rows: [label, 0..1, texto, color?]
  const b = el('<div class="pb"></div>'); parent.append(b);
  const draw = rs => {
    if(!b.children.length) rs.forEach(() => b.append(el('<div class="pb-l"></div>'), el('<div class="pb-t"><div class="pb-f" style="width:0"></div></div>'), el('<div class="pb-v"></div>')));
    rs.forEach((r, i) => {
      b.children[i*3].innerHTML = t(r[0]);
      const f = b.children[i*3+1].firstChild; if(r[3]) f.style.setProperty('--c', r[3]);
      b.children[i*3+2].textContent = r[2];
      requestAnimationFrame(() => requestAnimationFrame(() => f.style.width = Math.max(.3, r[1]*100) + '%'));
    });
  };
  draw(rows); return draw;
}
function canvas(parent, ratio, minH){   // canvas nítido que sigue el ancho
  const c = el('<canvas></canvas>'); parent.append(c);
  const o = {c, x:c.getContext('2d'), w:0, h:0, onsize:null};
  const fit = () => {
    const w = c.clientWidth; if(!w || w === o.w) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    o.w = w; o.h = Math.max(w * ratio, minH || 0);
    c.style.height = o.h + 'px'; c.width = w * d; c.height = o.h * d; o.x.setTransform(d, 0, 0, d, 0, 0);
    if(o.onsize) o.onsize();
  };
  const ro = new ResizeObserver(fit); ro.observe(c); cleanup.push(() => ro.disconnect());
  fit(); return o;
}

/* ═══ 1 · ROBOT ═══ */
let MAP = null;
function getMap(){
  if(MAP) return MAP;
  const {w, h, rle} = PDATA.map, s = rle.replace(/([._#])(\d*)/g, (_, c, n) => c.repeat(n ? +n : 1));
  const occ = new Uint8Array(w*h), blocked = new Uint8Array(w*h), dist = new Float32Array(w*h).fill(99);
  for(let i = 0; i < w*h; i++) occ[i] = s[i] === '#' ? 1 : s[i] === '.' ? 0 : 2;
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++) if(occ[y*w+x])
    for(let j = -5; j <= 5; j++) for(let i = -5; i <= 5; i++){
      const X = x+i, Y = y+j; if(X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const k = Y*w+X, d = Math.hypot(i, j); if(d < dist[k]) dist[k] = d;
    }
  for(let i = 0; i < w*h; i++) blocked[i] = dist[i] <= 2.3 ? 1 : 0;   // tamaño del robot
  const start = 47*w + 170, reach = new Uint8Array(w*h), q = [start]; reach[start] = 1;
  while(q.length){ const k = q.pop(); for(const d of [1, -1, w, -w]){ const n = k+d; if(n >= 0 && n < w*h && !reach[n] && !blocked[n]){ reach[n] = 1; q.push(n); } } }
  return MAP = {w, h, occ, blocked, dist, reach, start};
}
function astar(M, a, b){
  const {w, h, blocked, dist} = M, g = new Float32Array(w*h).fill(1e9), from = new Int32Array(w*h).fill(-1), done = new Uint8Array(w*h);
  const H = k => Math.hypot(k%w - b%w, (k/w|0) - (b/w|0)), heap = [];
  const push = (f, k) => { let i = heap.push([f, k]) - 1; while(i){ const p = i-1 >> 1; if(heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if(heap.length){ heap[0] = l; let i = 0; for(;;){ let c = 2*i+1; if(c >= heap.length) break; if(c+1 < heap.length && heap[c+1][0] < heap[c][0]) c++; if(heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  g[a] = 0; push(H(a), a);
  while(heap.length){
    const k = pop()[1]; if(done[k]) continue; done[k] = 1; if(k === b) break;
    const x = k%w, y = k/w|0;
    for(let j = -1; j <= 1; j++) for(let i = -1; i <= 1; i++){
      if(!i && !j) continue; const X = x+i, Y = y+j; if(X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const n = Y*w+X; if(blocked[n] || done[n]) continue;
      const c = g[k] + Math.hypot(i, j) * (1 + Math.max(0, 5 - dist[n])*.5);
      if(c < g[n]){ g[n] = c; from[n] = k; push(c + H(n), n); }
    }
  }
  const p = []; for(let k = b; k !== -1; k = from[k]) p.unshift(k);
  return p[0] === a ? p : [];
}
function robot(root){
  const s = stage(root, ['Mandá al robot a buscar un cono', 'Send the robot to find a cone'],
    ['Tocá cualquier punto del mapa. El robot planifica la ruta con A*, esquiva paredes y descubre el lugar con el láser a medida que avanza.', 'Tap anywhere on the map. The robot plans a route with A*, avoids walls and reveals the place with its laser as it moves.']);
  const M = getMap(), {w, h} = M, v = canvas(s, h/w); v.c.className = 'pick'; v.c.setAttribute('role', 'img');
  v.c.setAttribute('aria-label', t(['Mapa del café generado por el robot', 'Café map generated by the robot']));
  const seen = new Uint8Array(w*h), img = document.createElement('canvas'); img.width = w; img.height = h;
  const ix = img.getContext('2d'), id = ix.createImageData(w, h);
  let pos = M.start, path = [], step = 0, goal = -1, rays = [];
  const col = {0:[43,44,88], 1:[240,237,232], 2:[19,19,30]};
  const paint = k => { const c = col[M.occ[k]]; id.data.set([c[0], c[1], c[2], 255], k*4); };
  for(let i = 0; i < w*h; i++) id.data.set([19, 19, 30, 255], i*4);
  function scan(){
    rays = []; const x0 = pos%w, y0 = pos/w|0;
    for(let a = 0; a < 180; a++){
      const c = Math.cos(a*Math.PI/90), q = Math.sin(a*Math.PI/90); let r = 0, k;
      for(; r < 46; r += .7){ const X = Math.round(x0+c*r), Y = Math.round(y0+q*r); if(X < 0 || Y < 0 || X >= w || Y >= h) break; k = Y*w+X; if(M.occ[k] === 2) break; if(!seen[k]){ seen[k] = 1; paint(k); } if(M.occ[k] === 1) break; }
      if(a % 6 === 0) rays.push([x0+c*r, y0+q*r]);
    }
    ix.putImageData(id, 0, 0);
  }
  const ctl = el('<div class="pw-ctl" style="margin:16px 0 0"></div>'), rnd = el(`<button type="button" class="pw-chip go">${t(['Poner un cono al azar', 'Drop a random cone'])}</button>`), rst = el(`<button type="button" class="pw-chip">${t(['Borrar el mapa', 'Clear the map'])}</button>`);
  ctl.append(rnd, rst); s.append(ctl); const o = out(s);
  function go(k){
    if(!M.reach[k]){ let b = -1, bd = 1e9; for(let i = 0; i < w*h; i++) if(M.reach[i]){ const d = (i%w-k%w)**2 + ((i/w|0)-(k/w|0))**2; if(d < bd){ bd = d; b = i; } } k = b; }
    goal = k; path = astar(M, pos, k); step = 0;
    let d = 0; for(let i = 1; i < path.length; i++) d += Math.hypot(path[i]%w-path[i-1]%w, (path[i]/w|0)-(path[i-1]/w|0))*.1;
    o.innerHTML = t([`Ruta planificada: <b>${num(d)} m</b>.`, `Planned route: <b>${num(d)} m</b>.`]);
    if(REDUCED){ path.forEach(p => { pos = p; scan(); }); step = path.length; arrive(); }
  }
  const arrive = () => { const n = seen.reduce((a, b, i) => a + (b && M.occ[i] === 0 ? 1 : 0), 0), T = M.occ.reduce((a, b) => a + (b === 0), 0);
    o.innerHTML += t([` Llegó al cono, con el <b>${Math.round(n/T*100)} %</b> del mapa descubierto.`, ` Cone reached, with <b>${Math.round(n/T*100)}%</b> of the map revealed.`]); };
  const random = () => { let k; do k = Math.random()*w*h|0; while(!M.reach[k] || Math.hypot(k%w-pos%w, (k/w|0)-(pos/w|0)) < 45); go(k); };
  rnd.onclick = random;
  rst.onclick = () => { seen.fill(0); for(let i = 0; i < w*h; i++) id.data.set([19, 19, 30, 255], i*4); path = []; goal = -1; scan(); o.textContent = ''; };
  v.c.onclick = e => { const r = v.c.getBoundingClientRect(); go(Math.min(h-1, (e.clientY-r.top)/r.height*h|0)*w + Math.min(w-1, (e.clientX-r.left)/r.width*w|0)); };
  scan(); later(() => { if(goal < 0) go(28*w + 40); }, 700);
  let last = 0;
  loop(ts => {
    if(step < path.length && ts - last > 26){ let n = Math.min(12, (ts-last)/26|0); last = ts; while(n-- && step < path.length){ pos = path[step++]; scan(); } if(step === path.length) arrive(); }
    const x = v.x, z = v.w/w, P = k => [(k%w+.5)*z, ((k/w|0)+.5)*z];
    x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, v.w, v.h);
    const [rx, ry] = P(pos);
    x.strokeStyle = 'rgba(144,238,144,.24)'; x.lineWidth = 1; x.beginPath(); rays.forEach(r => { x.moveTo(rx, ry); x.lineTo(r[0]*z, r[1]*z); }); x.stroke();
    if(path.length){ x.strokeStyle = GRN; x.lineWidth = 2; x.setLineDash([5, 5]); x.beginPath(); path.forEach((k, i) => { const p = P(k); i ? x.lineTo(...p) : x.moveTo(...p); }); x.stroke(); x.setLineDash([]); }
    if(goal >= 0){ const [gx, gy] = P(goal), u = Math.max(3, v.w/260); x.fillStyle = COR; for(let i = 0; i < 4; i++) x.fillRect(gx-u*(i*.5+.5), gy-u*(4-i), u*(i+1), u+.5); x.fillStyle = '#fff'; x.fillRect(gx-u*1.2, gy-u*2, u*2.4, u*.8); x.fillStyle = COR; x.fillRect(gx-u*2.8, gy, u*5.6, u); }
    const u = Math.max(6, v.w/90); x.fillStyle = '#000'; x.fillRect(rx-u/2-2, ry-u/2-2, u+4, u+4); x.fillStyle = '#f1e477'; x.fillRect(rx-u/2, ry-u/2, u, u); x.fillStyle = '#000'; x.fillRect(rx-u*.25, ry-u*.18, u*.16, u*.3); x.fillRect(rx+u*.1, ry-u*.18, u*.16, u*.3);
  });
  note(s, ['El mapa es el que generó el robot con SLAM en el simulador (cada píxel son 10 cm). El recorrido y el láser son una recreación que corre en tu navegador.', 'The map is the one the robot built with SLAM in the simulator (each pixel is 10 cm). The drive and the laser are a recreation running in your browser.']);
  const f = stage(root, ['El robot real, en el aula', 'The real robot, in the classroom'], ['Pasa entre los conos azules sin confundirse y llega hasta el rojo.', 'It drives past the blue cones without being fooled and reaches the red one.']);
  f.append(el(`<div class="pw-shots"><video controls playsinline preload="none" poster="assets/projects/robot-poster.webp" src="assets/projects/robot.mp4" aria-label="${t(['Video del robot buscando un cono rojo', 'Video of the robot looking for a red cone'])}"></video></div>`));
  const b = stage(root, ['Cuánto se equivoca el robot sobre su posición', 'How wrong the robot is about its position'], ['Error medio de trayectoria en simulación, en centímetros. Menos es mejor.', 'Mean trajectory error in simulation, in centimetres. Lower is better.']);
  bars(b, [[['Solo odometría', 'Odometry only'], 1, num(248.6)+' cm'], [['FastSLAM estándar', 'Standard FastSLAM'], 47.6/248.6, num(47.6)+' cm'], [['Nuestra versión', 'Our version'], 3.9/248.6, num(3.9)+' cm', GRN]]);
}

/* ═══ 2 · DEEPFAKES ═══ */
function deepfake(root){
  const N = ['Deepfakes', 'Face2Face', 'FaceShifter', 'FaceSwap', 'Neural Textures'];
  const A = [[.9623,.6336,.6602,.6378,.6015],[.6182,.9061,.5533,.5523,.5610],[.7088,.5174,.9686,.5641,.6031],[.6891,.5785,.6112,.9431,.5014],[.6802,.5608,.6707,.4992,.8283]];
  const s = stage(root, ['Un detector solo reconoce el truco que ya vio', 'A detector only spots the trick it has already seen'], ['Entrenamos cinco modelos, cada uno con una sola técnica de manipulación, y los probamos contra todas. Tocá una celda.', 'We trained five models, each on a single manipulation technique, and tested them against all of them. Tap a cell.']);
  const m = el('<div class="mx"></div>'); s.append(m);
  m.append(el(`<div class="mx-h r">${t(['entrenó ↓ probó →', 'trained ↓ tested →'])}</div>`)); N.forEach(n => m.append(el(`<div class="mx-h">${n}</div>`)));
  const o = out(s); let sel;
  const pick = (b, i, j) => { if(sel) sel.setAttribute('aria-pressed', 'false'); sel = b; b.setAttribute('aria-pressed', 'true');
    const a = num(A[i][j], 2);
    o.innerHTML = i === j ? t([`Entrenado y probado con ${N[i]}: AUC de <b>${a}</b>. Reconoce muy bien lo que ya conoce.`, `Trained and tested on ${N[i]}: AUC of <b>${a}</b>. It is very good at what it already knows.`])
      : t([`Entrenado con ${N[i]} y probado con ${N[j]}: AUC de <b>${a}</b>. ${A[i][j] < .56 ? 'Es casi como tirar una moneda.' : 'Detecta algo, pero pierde mucho.'}`, `Trained on ${N[i]}, tested on ${N[j]}: AUC of <b>${a}</b>. ${A[i][j] < .56 ? 'Close to flipping a coin.' : 'It picks something up, but loses a lot.'}`]); };
  A.forEach((r, i) => { m.append(el(`<div class="mx-h r">${N[i]}</div>`)); r.forEach((a, j) => { const k = Math.max(0, (a-.5)/.5), b = el(`<button type="button" class="mx-c" aria-pressed="false" style="background:rgba(71,73,227,${(.12+.88*k).toFixed(2)})" aria-label="${N[i]} → ${N[j]}: ${num(a, 2)}">${num(a, 2)}</button>`); b.onclick = b.onmouseenter = () => pick(b, i, j); m.append(b); if(i === 3 && j === 4) pick(b, i, j); }); });
  note(s, ['AUC: 1 es detección perfecta, 0,5 es azar. Resultados sobre el test de FaceForensics++.', 'AUC: 1 is perfect detection, 0.5 is chance. Results on the FaceForensics++ test set.']);

  const f = stage(root, ['Dónde mira el modelo', 'Where the model looks'], ['Con Grad-CAM medimos qué zona de la cara pesa más en cada decisión. Cambiá de modelo y de video.', 'With Grad-CAM we measured which part of the face weighs most in each decision. Switch model and video type.']);
  const G = {Xception:[[.268,.448,.284],[.276,.647,.077],[.238,.635,.128],[.261,.660,.079],[.334,.580,.086],[.223,.613,.164]], 'Xception + BiFPN':[[.214,.508,.279],[.201,.668,.130],[.170,.642,.188],[.198,.666,.137],[.262,.636,.102],[.139,.634,.227]], 'Xception + FNO':[[.289,.413,.299],[.302,.640,.058],[.245,.612,.105],[.309,.634,.058],[.423,.520,.057],[.231,.581,.175]]};
  const K = Object.keys(G); let a = 0, b = 1;
  chips(f, K, 0, i => { a = i; upd(); }); chips(f, [['Video real', 'Real video'], ...N], 1, i => { b = i; upd(); });
  const g = el(`<div class="pw-two" style="align-items:center"><div class="f-b"></div><svg class="face" viewBox="0 0 20 24" shape-rendering="crispEdges" aria-hidden="true">
    <path fill="#2c2d58" d="M5 0h10v2h2v2h2v13h-2v3h-2v2h-2v2H7v-2H5v-2H3v-3H1V4h2V2h2z"/>
    <clipPath id="fc"><path d="M5 0h10v2h2v2h2v13h-2v3h-2v2h-2v2H7v-2H5v-2H3v-3H1V4h2V2h2z"/></clipPath>
    <g clip-path="url(#fc)" fill="${COR}"><rect class="z" width="20" height="8"/><rect class="z" y="8" width="20" height="8"/><rect class="z" y="16" width="20" height="8"/></g>
    <path fill="#080808" d="M4 7h4v2H4zM12 7h4v2h-4zM9 10h2v4H9zM6 17h8v2H6z"/><path fill="#fff" d="M5 7h1v1H5zM13 7h1v1h-1z"/></svg></div>`);
  f.append(g); const Z = [...g.querySelectorAll('.z')], lab = [['Frente y ojos', 'Forehead and eyes'], ['Nariz y mejillas', 'Nose and cheeks'], ['Boca y mentón', 'Mouth and chin']];
  const rows = () => G[K[a]][b].map((x, i) => [lab[i], x, Math.round(x*100)+' %', COR]);
  const dr = bars(g.querySelector('.f-b'), rows());
  function upd(){ dr(rows()); G[K[a]][b].forEach((x, i) => Z[i].style.opacity = Math.min(1, x*1.35)); } upd();
  note(f, ['La cara es una ilustración: muestra el reparto promedio de atención por zona, no una persona del dataset.', 'The face is an illustration: it shows the average attention per area, not a person from the dataset.']);
}

/* ═══ 3 · BPE ═══ */
function bpe(root){
  const s = stage(root, ['Mirá cómo un modelo parte tu texto', 'See how a model splits your text'], ['Escribí algo con palabras repetidas y mové la barra. En cada paso se unen las dos piezas que más veces aparecen juntas: así funciona BPE.', 'Type something with repeated words and move the slider. Each step joins the two pieces that appear together most often: that is how BPE works.']);
  const inp = el(`<input class="tk-in" maxlength="160" aria-label="${t(['Texto', 'Text'])}">`); inp.value = t(['El tokenizador aprende. El tokenizador mejora.', 'The tokenizer learns. The tokenizer improves.']); s.append(inp);
  const c = el(`<div class="pw-ctl"><label class="pw-lab" for="tkr"></label><input type="range" id="tkr" min="0" value="0"><button type="button" class="pw-chip" aria-pressed="false">${t(['Copiar lo repetido (RC-BPE)', 'Copy repeats (RC-BPE)'])}</button></div>`);
  s.append(c); const [lb, rg, cp] = c.children, box = el('<div class="tk-box"></div>'); s.append(box); const o = out(s);
  let H = [], copy = false;
  function train(){
    let W = (inp.value.match(/ ?[^\s]+|\s/g) || []).map(w => [...w.replace(/ /g, '·')]); H = [{W, p:null}];
    for(let n = 0; n < 60; n++){
      const C = new Map(); W.forEach(w => { for(let i = 0; i < w.length-1; i++){ const k = w[i]+'\u0001'+w[i+1]; C.set(k, (C.get(k)||0)+1); } });
      let b = null, m = 1; C.forEach((v, k) => { if(v > m){ m = v; b = k; } }); if(!b) break;
      const [x, y] = b.split('\u0001');
      W = W.map(w => { const r = []; for(let i = 0; i < w.length; i++) if(w[i] === x && w[i+1] === y){ r.push(x+y); i++; } else r.push(w[i]); return r; });
      H.push({W, p:[x, y, m]});
    }
    rg.max = H.length-1;
  }
  function show(){
    const st = H[+rg.value], T = st.W.flat(), R = []; let i = 0;
    while(i < T.length){ let best = 0;
      if(copy) for(let j = 0; j < i; j++){ let l = 0; while(j+l < i && i+l < T.length && T[j+l] === T[i+l]) l++; if(l > best) best = l; }
      const str = T.slice(i, i+best).join('');
      if(best >= 2 && str.length >= 4){ R.push(['cp', str]); i += best; } else { R.push([st.p && T[i] === st.p[0]+st.p[1] ? 'm' : '', T[i]]); i++; } }
    box.replaceChildren(...R.map(([k, x]) => { const e = el(`<span class="tk ${k}"></span>`); e.textContent = (k === 'cp' ? '↩ ' : '') + x; return e; }));
    lb.textContent = t(['Fusiones: ', 'Merges: ']) + rg.value;
    o.replaceChildren(); const q = el(`<span>${t(['Tu texto ocupa', 'Your text takes'])} <b>${R.length} tokens</b>. </span>`); o.append(q);
    if(st.p) o.append(t([`Última unión: «${st.p[0]}» + «${st.p[1]}», que aparecían juntas ${st.p[2]} veces.`, `Last merge: “${st.p[0]}” + “${st.p[1]}”, found together ${st.p[2]} times.`]));
  }
  let user = false; const init = () => { train(); rg.value = user ? rg.max : 0; show(); };
  inp.oninput = () => { user = true; init(); }; rg.oninput = () => { user = true; show(); };
  cp.onclick = () => { user = true; copy = !copy; cp.setAttribute('aria-pressed', copy); if(copy && +rg.value < 1) rg.value = Math.ceil(rg.max/2); show(); };
  init();
  const tick = () => { if(user || +rg.value >= +rg.max) return; rg.value = +rg.value+1; show(); later(tick, 260); }; REDUCED ? (rg.value = rg.max, show()) : later(tick, 900);
  note(s, ['Demo simplificada: aprende solo de tu frase. En el trabajo, los vocabularios se entrenaron con corpus grandes.', 'Simplified demo: it learns only from your sentence. In the project, vocabularies were trained on large corpora.']);
  const b = stage(root, ['Cuánto mejoró la predicción', 'How much prediction improved'], ['Reducción de bits por byte frente a BPE común. Más es mejor.', 'Reduction in bits per byte versus standard BPE. Higher is better.']);
  bars(b, [[['Regla por información, vocabulario 32K', 'Information rule, 32K vocabulary'], .148/21.891, num(.148, 2)+' %'], [['RC-BPE, vocabulario 32K', 'RC-BPE, 32K vocabulary'], 1.213/21.891, num(1.213, 2)+' %', COR], [['RC-BPE, vocabulario 2K', 'RC-BPE, 2K vocabulary'], 1, num(21.891, 2)+' %', COR]]);
  note(b, ['El 0,15 % no es concluyente: su intervalo de confianza incluye el cero. Los experimentos con RC-BPE son exploratorios y usan datos y protocolos distintos entre sí (32K a igual exposición, 2K a igual cómputo estimado).', 'The 0.15% is not conclusive: its confidence interval includes zero. The RC-BPE experiments are exploratory and use different data and protocols (32K at equal exposure, 2K at equal estimated compute).']);
}

/* ═══ 4 · EMERGENCIAS ═══ */
function emergency(root){
  const s = stage(root, ['Seguí una llamada', 'Follow a call'], ['Elegí un caso. Cada dato que entra en la ficha queda atado a la frase del testigo que lo respalda.', 'Pick a case. Every fact on the card stays tied to the witness sentence that supports it.']);
  const F = [['incident', ['Tipo de incidente', 'Type of incident']], ['caller', ['Dónde está el testigo', 'Where the witness is']], ['place', ['Dónde ocurrió', 'Where it happened']], ['veh', ['Vehículos', 'Vehicles']], ['ppl', ['Personas afectadas', 'People affected']]];
  const crash = ['choque', 'crash'];
  const S = [
    [['Dos ubicaciones en una llamada', 'Two locations in one call'], [
      [null, ['Vi un choque. Estoy en el kiosco de Los Tilos y Las Acacias.', 'I saw a crash. I’m at the kiosk on Los Tilos and Las Acacias.'], {incident:crash, caller:['el kiosco de Los Tilos y Las Acacias', 'the kiosk on Los Tilos and Las Acacias']}],
      [['¿Dónde ocurrió el incidente?', 'Where did it happen?'], ['El choque ocurrió frente a Los Tilos 142.', 'The crash was in front of 142 Los Tilos.'], {place:['frente a Los Tilos 142', 'in front of 142 Los Tilos']}],
      [['¿Cuántos vehículos ves?', 'How many vehicles can you see?'], ['Veo dos autos.', 'I see two cars.'], {veh:['dos autos', 'two cars']}],
      [['¿Hay personas afectadas?', 'Is anyone hurt?'], ['Desde acá no puedo saberlo.', 'I can’t tell from here.'], {}]],
      ['El testigo está en un lugar y el choque fue en otro: la ficha no los mezcla. Como no sabe si hay heridos, ese dato queda pendiente.', 'The witness is in one place and the crash happened in another: the card keeps them apart. Since they can’t tell if anyone is hurt, that field stays pending.']],
    [['Cantidad corregida', 'Corrected count'], [
      [null, ['Hubo un choque. Estoy en la plaza del Molino.', 'There was a crash. I’m at Molino square.'], {incident:crash, caller:['la plaza del Molino', 'Molino square']}],
      [['¿Cuántos vehículos hay?', 'How many vehicles are there?'], ['Veo dos autos.', 'I see two cars.'], {veh:['dos autos', 'two cars']}],
      [['¿Podés confirmar cuántos son?', 'Can you confirm how many?'], ['Me corrijo, veo tres autos.', 'Correction, I see three cars.'], {veh:['tres autos', 'three cars']}],
      [['¿Dónde fue?', 'Where was it?'], ['El choque ocurrió en Ronda Sur 20.', 'The crash was at 20 Ronda Sur.'], {place:['en Ronda Sur 20', 'at 20 Ronda Sur']}]],
      ['El testigo se corrige y la ficha reemplaza el dato, con la cita nueva.', 'The witness corrects themselves and the card replaces the fact, with the new quote.']],
    [['Aclaración sobre personas', 'Clarifying who is hurt'], [
      [null, ['Hubo un choque. Estoy en el mirador.', 'There was a crash. I’m at the lookout.'], {incident:crash, caller:['el mirador', 'the lookout']}],
      [['¿Hay personas afectadas?', 'Is anyone hurt?'], ['No sé si hay heridos.', 'I don’t know if anyone is injured.'], {}],
      [['¿Qué podés ver ahora?', 'What can you see now?'], ['Veo una persona afectada.', 'I see one person hurt.'], {ppl:['una persona afectada', 'one person hurt']}],
      [['¿Dónde ocurrió?', 'Where did it happen?'], ['El choque ocurrió en Sendero Norte 11.', 'The crash was at 11 Sendero Norte.'], {place:['en Sendero Norte 11', 'at 11 Sendero Norte']}]],
      ['«No sé» no se registra como «no hay heridos». El dato entra recién cuando el testigo lo ve.', '“I don’t know” is not recorded as “nobody is hurt”. The fact is only added once the witness sees it.']]];
  let run = 0;
  chips(s, S.map(x => x[0]), 0, i => play(i));
  const g = el(`<div class="ec"><div class="ec-chat" aria-live="polite"></div><div class="ec-card"><h5>${t(['Carta de llamada', 'Call card'])}</h5><div></div></div></div>`); s.append(g); const o = out(s);
  const chat = g.firstChild, fs = g.querySelector('.ec-card div');
  function play(i){
    const me = ++run, C = {}; chat.replaceChildren(); o.textContent = '';
    const card = nw => fs.replaceChildren(...F.map(([k, n]) => el(`<div class="ec-f ${nw && nw[k] ? 'new' : ''}"><span>${t(n)}</span>${C[k] ? `${t(C[k][0])} <em>${t(['respuesta', 'answer'])} ${C[k][1]}</em>` : t(['Pendiente', 'Pending'])}</div>`)));
    card(); let d = REDUCED ? 0 : 400; const gap = x => { if(!REDUCED) d += x; };
    const say = (c, who, x) => chat.append(el(`<div class="ec-m ${c}"><small>${t(who)}</small>${t(x)}</div>`));
    S[i][1].forEach(([q, a, f], n) => {
      if(q){ later(() => me === run && say('o', ['Operador', 'Operator'], q), d); gap(900); }
      later(() => { if(me !== run) return; say('w', ['Testigo', 'Witness'], a); Object.keys(f).forEach(k => C[k] = [f[k], n+1]); card(f); }, d); gap(1500);
    });
    later(() => { if(me === run){ card(); o.textContent = t(S[i][2]); } }, d);
  }
  play(0);
  const p = stage(root, ['La aplicación por dentro', 'Inside the app'], ['El despacho con la flota simulada y el laboratorio donde se evalúa el sistema.', 'Dispatch with the simulated fleet, and the lab where the system is evaluated (interface in Spanish).']);
  p.append(el(`<div class="pw-shots"><img loading="lazy" src="assets/projects/despacho.webp" alt="${t(['Pantalla de despacho con la flota simulada', 'Dispatch screen with the simulated fleet'])}"><img loading="lazy" src="assets/projects/laboratorio.webp" alt="${t(['Laboratorio de evaluación', 'Evaluation lab'])}"></div>`));
}

/* ═══ 5 · IVO STOCK ═══ */
function ivo(root){
  const s = stage(root, ['Mandale un inventario al sistema', 'Feed the system an inventory'], ['Cada punto es una de las 100 corridas de prueba de ese caso. Antes de publicar, una guarda de reglas y un modelo de ML deciden si el archivo del proveedor es confiable.', 'Each dot is one of 100 test runs for that case. Before publishing, a rule-based guard and an ML model decide whether the supplier file can be trusted.']);
  const C = [
    [['Inventario normal', 'Normal inventory'], 8, ['De 100 inventarios sanos publica <b>92</b> y frena 8 por exceso de cautela.', 'Out of 100 healthy inventories it publishes <b>92</b> and holds back 8 out of excess caution.']],
    [['Archivo un poco cortado', 'Slightly cut-off file'], 81, ['Frena <b>81 de 100</b>. Las reglas solas frenaban 19: acá es donde más suma el modelo.', 'It stops <b>81 of 100</b>. Rules alone stopped 19: this is where the model helps most.']],
    [['Stock todo en cero', 'All stock at zero'], 100, ['Frena <b>los 100</b>. Publicarlos hubiera vaciado las tiendas.', 'It stops <b>all 100</b>. Publishing them would have emptied the stores.']],
    [['Agotamiento real', 'Genuine sell-out'], 100, ['También frena <b>los 100</b>, y acá se equivoca: eran cambios legítimos. Es una limitación conocida, y por eso existe la cuarentena.', 'It also stops <b>all 100</b>, and here it is wrong: these were legitimate changes. It is a known limitation, which is why the quarantine exists.']]];
  chips(s, C.map(c => c[0]), 0, i => run(i)); const v = canvas(s, .36, 280), o = out(s); let D = [], t0 = 0;
  function run(i){ const n = C[i][1], ix = [...Array(100).keys()]; for(let k = 99; k; k--){ const j = Math.random()*(k+1)|0; [ix[k], ix[j]] = [ix[j], ix[k]]; }
    let a = 0, b = 0; D = ix.map((r, k) => { const bad = r < n; return {bad, slot:bad ? b++ : a++, d:k*28}; }); t0 = performance.now(); o.innerHTML = t(C[i][2]); }
  run(0);
  loop(now => {
    const {x, w, h} = v, sm = w < 560, r = sm ? 3 : 4.5, gp = r*2+3, X1 = sm ? 34 : 70, X2 = w*.45, X3 = w - gp*10 - (sm ? 4 : 30), Y = h/2, yA = h*.12+14, yB = h*.6+14;
    x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(240,237,232,.22)'; x.lineWidth = 2; x.setLineDash([3, 5]);
    x.beginPath(); x.moveTo(X1, Y); x.lineTo(X2, Y); x.lineTo(X3-14, yA+gp*4.5); x.moveTo(X2, Y); x.lineTo(X3-14, yB+gp*4.5); x.stroke(); x.setLineDash([]);
    const box = (cx, W, H, c) => { x.fillStyle = '#000'; x.fillRect(cx-W/2+4, Y-H/2+4, W, H); x.fillStyle = c; x.fillRect(cx-W/2, Y-H/2, W, H); x.strokeStyle = '#000'; x.lineWidth = 3; x.strokeRect(cx-W/2, Y-H/2, W, H); };
    x.font = `${sm ? 10 : 12}px "DM Mono",monospace`; x.fillStyle = TXT; x.textAlign = 'left';
    const a = D.filter(d => !d.bad && now-t0 > d.d+1500).length, b = D.filter(d => d.bad && now-t0 > d.d+1500).length;
    x.textAlign = 'right'; x.fillText(t(['Publicado en tiendas: ', 'Published to stores: '])+a, X3+gp*10, yA-13); x.fillText(t(['Cuarentena: ', 'Quarantine: '])+b, X3+gp*10, yB-13);
    D.forEach(d => { const e = (now-t0-d.d)/(REDUCED ? 1 : 1500); if(e <= 0) return; const gx = X3+(d.slot%10)*gp+r, gy = (d.bad ? yB : yA)+(d.slot/10|0)*gp+r; let px, py;
      if(e < .5){ px = X1+(X2-X1)*e*2; py = Y; } else { const k = Math.min(1, (e-.5)*2), q = 1-(1-k)**2; px = X2+(gx-X2)*q; py = Y+(gy-Y)*q; }
      x.fillStyle = e < .5 ? TXT : d.bad ? COR : VIO; x.beginPath(); d.bad && e >= .5 ? x.rect(px-r*.85, py-r*.85, r*1.7, r*1.7) : x.arc(px, py, r, 0, 7); x.fill(); });
    box(X1, sm ? 58 : 100, 44, '#f1e477'); box(X2, sm ? 66 : 130, 60, GRN); x.fillStyle = '#000'; x.textAlign = 'center';
    x.fillText(t(['Proveedor', 'Supplier']), X1, Y+4); x.fillText(t(['Reglas', 'Rules']), X2, Y-6); x.fillText('+ ML', X2, Y+12);
  });
  note(s, ['Evaluación con datos sintéticos, hecha para medir el detector. No representa la precisión con proveedores reales.', 'Evaluation on synthetic data, built to measure the detector. It does not represent accuracy with real suppliers.']);
  const b = stage(root, ['Probado con un catálogo real de 255.129 productos', 'Tested with a real catalogue of 255,129 products'], ['Tiempo hasta publicar el 95 % de los cambios, con 1.000 productos por tienda. El objetivo era menos de 30 minutos.', 'Time to publish 95% of changes, with 1,000 products per store. The target was under 30 minutes.']);
  bars(b, [[['Tienda 1', 'Store 1'], 15.1/30, num(15.1)+' min'], [['Tienda 2', 'Store 2'], 16/30, num(16)+' min'], [['Límite', 'Limit'], 1, '30 min', 'rgba(240,237,232,.3)']]);
}

/* ═══ 6 · CULTIVOS ═══ */
function crops(root){
  const s = stage(root, ['El campo de los modelos', 'The field of models'], ['Cada parcela es un modelo, y sus plantas crecen según qué tan bien predijo cosechas de años que nunca vio (2014 a 2025). Tocá una parcela.', 'Each plot is a model, and its plants grow with how well it predicted harvests from years it never saw (2014 to 2025). Tap a plot.']);
  const M = [['XGBoost', .739, 1054, ['El mejor en años nuevos: combina muchos árboles de decisión y captura relaciones no lineales.', 'The best on new years: it combines many decision trees and captures non-linear relationships.']],
    [['Red neuronal', 'Neural network'], .436, 1550, ['Dos capas ocultas. Aprende, pero generaliza bastante peor que los árboles.', 'Two hidden layers. It learns, but generalises noticeably worse than the trees.']],
    [['Red + variables nuevas', 'Network + new features'], .404, 1593, ['Las variables armadas a mano no ayudaron a la red.', 'Hand-made features did not help the network.']],
    [['Regresión lineal', 'Linear regression'], -1.301, 3131, ['R² negativo: predice peor que usar siempre el promedio. El problema no es lineal.', 'Negative R²: worse than always guessing the average. The problem is not linear.']],
    [['Autoencoder + lineal', 'Autoencoder + linear'], -1.561, 3303, ['Comprimir los datos antes de la regresión tampoco la rescató.', 'Compressing the data before the regression did not rescue it either.']]];
  const f = el('<div class="fld"></div>'); s.append(f); const o = out(s);
  const pick = i => { [...f.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)); o.innerHTML = `${t(M[i][3])} ${t(['Error típico (RMSE)', 'Typical error (RMSE)'])}: <b>${num(M[i][2], 0)} kg/ha</b>.`; };
  M.forEach((m, i) => { const b = el(`<button type="button" class="fld-b"><div class="fld-p">${'<i class="pl" style="--h:0px"></i>'.repeat(5)}</div><div class="fld-n">${t(m[0])}</div><div class="fld-v">R² ${num(m[1], 2)}</div></button>`); b.onclick = () => pick(i); f.append(b);
    b.querySelectorAll('.pl').forEach((p, k) => { if(m[1] < 0){ p.classList.add('dead'); p.style.setProperty('--h', '5px'); } else later(() => p.style.setProperty('--h', Math.round(m[1]*82*(1+(k%2 ? -.05 : .05)))+'%'), 250+k*90); }); }); pick(0);
  note(s, ['R²: 1 es predicción perfecta; por debajo de 0, peor que el promedio. La altura de las plantas tiene una pequeña variación decorativa.', 'R²: 1 is perfect prediction; below 0 is worse than the average. Plant height includes a small decorative variation.']);
  const b = stage(root, ['¿Conviene un modelo por zona?', 'Is one model per area better?'], ['Probamos XGBoost en General López, Santa Fe: uno entrenado solo con ese departamento contra otro entrenado con todo el país.', 'We tested XGBoost in General López, Santa Fe: one trained only on that department versus one trained on the whole country.']);
  bars(b, [[['Entrenado con todo el país', 'Trained on the whole country'], .679, 'R² '+num(.679, 2), GRN], [['Entrenado solo con la zona', 'Trained on the area only'], .595, 'R² '+num(.595, 2)]]);
}

/* ═══ 7 · CASAS ═══ */
function houses(root){
  const s = stage(root, ['1.488 propiedades, dos ciudades', '1,488 properties, two cities'], ['Cada punto es una propiedad. Con los mismos metros, Nueva York juega en otra liga de precios. Pasá el mouse o tocá para ver el detalle.', 'Each dot is a property. For the same floor area, New York is in a different price league. Hover or tap for details.']);
  let f = 0; chips(s, [['Las dos', 'Both'], ['Nueva York', 'New York'], 'Buenos Aires'], 0, i => { f = i; draw(); });
  const w = el('<div class="rel"></div>'); s.append(w); const v = canvas(w, .46, 270), tip = el('<div class="tip"></div>'); w.append(tip); v.c.className = 'pick'; v.c.setAttribute('role', 'img'); v.c.setAttribute('aria-label', t(['Precio según metros cubiertos', 'Price by floor area']));
  const H = PDATA.houses, X = a => 46+(v.w-60)*a/230, Y = p => (v.h-34)-(v.h-52)*p/780, on = h => !f || (f === 1 ? h[0] : !h[0]), T = [['casa', 'house'], ['PH', 'PH'], ['depto', 'flat']]; let hot = null;
  function draw(){ const x = v.x; x.clearRect(0, 0, v.w, v.h); x.font = '11px "DM Mono",monospace'; x.lineWidth = 1;
    for(let p = 0; p <= 750; p += 250){ x.strokeStyle = 'rgba(240,237,232,.1)'; x.beginPath(); x.moveTo(46, Y(p)); x.lineTo(v.w-8, Y(p)); x.stroke(); x.fillStyle = 'rgba(240,237,232,.65)'; x.textAlign = 'right'; x.fillText(p+'k', 38, Y(p)+4); }
    x.textAlign = 'center'; for(let a = 50; a <= 200; a += 50) x.fillText(a+' m²', X(a), v.h-12);
    H.forEach(h => { if(!on(h)) return; x.fillStyle = h[0] ? 'rgba(241,103,92,.62)' : 'rgba(135,137,255,.62)'; x.beginPath(); x.arc(X(h[1]), Y(h[2]), 3.4, 0, 7); x.fill(); });
    if(hot){ x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(X(hot[1]), Y(hot[2]), 7, 0, 7); x.stroke(); } }
  v.onsize = draw; draw();
  v.c.onpointermove = v.c.onpointerdown = e => { const r = v.c.getBoundingClientRect(), mx = e.clientX-r.left, my = e.clientY-r.top; let b = 500; hot = null; H.forEach(h => { if(!on(h)) return; const d = (X(h[1])-mx)**2+(Y(h[2])-my)**2; if(d < b){ b = d; hot = h; } }); draw();
    if(!hot){ tip.style.display = 'none'; return; } tip.style.display = 'block'; tip.innerHTML = `${hot[0] ? t(['Nueva York', 'New York']) : 'Buenos Aires'}, ${t(T[hot[3]])}<br>${hot[1]} m² · ${num(hot[2])}k`; tip.style.left = Math.max(0, Math.min(X(hot[1])+12, v.w-tip.offsetWidth))+'px'; tip.style.top = Math.max(0, Y(hot[2])-tip.offsetHeight-10)+'px'; };
  v.c.onpointerleave = () => { hot = null; tip.style.display = 'none'; draw(); };
  s.append(el(`<div class="lg"><span><i class="co"></i>${t(['Nueva York', 'New York'])}</span><span><i></i>Buenos Aires</span></div>`));
  note(s, ['Precio en miles, en la moneda del dataset (no está especificada).', 'Price in thousands, in the dataset’s currency (not specified).']);
  const b = stage(root, ['Cada variable nueva bajó el error', 'Each new feature lowered the error'], ['Error típico (RMSE) en validación. Menos es mejor.', 'Typical error (RMSE) on validation. Lower is better.']);
  bars(b, [[['Solo superficie total', 'Total area only'], 1, num(89.9)+'k'], [['+ metros cubiertos, ambientes, edad…', '+ floor area, rooms, age…'], 50/89.9, num(50)+'k'], [['+ variables creadas a mano', '+ hand-made features'], 46.4/89.9, num(46.4)+'k', GRN]]);
}

/* ═══ 8 · CÉLULAS ═══ */
function cells(root){
  const s = stage(root, ['¿Cuántas células malignas se escapan?', 'How many malignant cells slip through?'], ['Cada figura es una muestra del test. Con pocos casos malignos para aprender, el modelo tiende a pasarlos por alto. Probá cada técnica de rebalanceo.', 'Each shape is a test sample. With few malignant cases to learn from, the model tends to miss them. Try each rebalancing technique.']);
  const T = [[['Sin rebalanceo', 'No rebalancing'], 26, 97, 5, 8], ['Undersampling', 30, 96, 6, 4], ['Oversampling', 30, 96, 6, 4], ['SMOTE', 30, 96, 6, 4], [['Pesos por clase', 'Class weights'], 30, 96, 6, 4]];
  chips(s, T.map(x => x[0]), 0, i => upd(i));
  const g = el(`<div class="cl"><div><h5>${t(['34 malignas', '34 malignant'])}</h5><div class="cl-g"></div></div><div><h5>${t(['102 benignas', '102 benign'])}</h5><div class="cl-g"></div></div></div>`); s.append(g);
  const [A, B] = g.querySelectorAll('.cl-g'); for(let i = 0; i < 34; i++) A.append(el('<i class="cl-d"></i>')); for(let i = 0; i < 102; i++) B.append(el('<i class="cl-d"></i>'));
  s.append(el(`<div class="lg"><span><i></i>${t(['Bien clasificada', 'Classified correctly'])}</span><span><i class="sq"></i>${t(['Error', 'Error'])}</span></div>`)); const o = out(s);
  function upd(i){ const [, , , fp, fn] = T[i]; [...A.children].forEach((d, k) => d.classList.toggle('bad', k < fn)); [...B.children].forEach((d, k) => d.classList.toggle('bad', k < fp));
    o.innerHTML = t([`Se escapan <b>${fn} de 34</b> malignas y hay ${fp} falsas alarmas.${i ? ' La mitad de los errores graves, a cambio de una falsa alarma más.' : ''}`, `<b>${fn} of 34</b> malignant cells are missed, with ${fp} false alarms.${i ? ' Half the serious errors, for one extra false alarm.' : ''}`]); } upd(0);
  note(s, ['En este test, las cuatro técnicas dieron la misma cantidad de aciertos y errores. Trabajo académico: no es una herramienta de diagnóstico.', 'On this test set, all four techniques gave the same number of hits and errors. Academic work: not a diagnostic tool.']);
}

/* ═══ 9 · WAR ═══ */
function war(root){
  const s = stage(root, ['Dónde se confunde cada modelo', 'Where each model gets confused'], ['Cada fila es lo que el jugador realmente aportó y cada columna, lo que dijo el modelo. Los círculos violetas son aciertos y los corales, errores.', 'Each row is what the player actually contributed and each column what the model said. Violet circles are hits, coral ones are errors.']);
  const M = [['LDA', [[480,3,0],[76,476,79],[0,3,579]], .905], [['Regresión logística', 'Logistic regression'], [[469,14,0],[64,523,44],[0,13,569]], .920], ['Random Forest', [[482,1,0],[32,576,23],[0,12,570]], .960]];
  chips(s, M.map(m => m[0]), 0, i => upd(i)); const N = [['Negativo', 'Negative'], ['Neutro', 'Neutral'], ['Positivo', 'Positive']], g = el('<div class="wr"></div>'); s.append(g);
  g.append(el(`<div class="mx-h r">${t(['real ↓ modelo →', 'actual ↓ model →'])}</div>`)); N.forEach(n => g.append(el(`<div class="mx-h">${t(n)}</div>`)));
  const C = []; N.forEach((n, i) => { g.append(el(`<div class="mx-h r">${t(n)}</div>`)); for(let j = 0; j < 3; j++){ const c = el(`<div class="wr-c"><i style="width:0;height:0;background:${i === j ? VIO : COR}"></i><b></b></div>`); g.append(c); C.push(c); } }); const o = out(s);
  function upd(k){ const m = M[k][1].flat(); m.forEach((v, i) => { const d = v ? Math.max(4, Math.sqrt(v/600)*88) : 0, c = C[i].firstChild; requestAnimationFrame(() => { c.style.width = c.style.height = d+'px'; }); C[i].lastChild.textContent = v; });
    const e = m[1]+m[2]+m[3]+m[5]+m[6]+m[7]; o.innerHTML = t([`Acierta el <b>${num(M[k][2]*100)} %</b> de 1.696 casos y se equivoca en ${e}. Nunca confunde un impacto negativo con uno positivo.`, `Gets <b>${num(M[k][2]*100)}%</b> of 1,696 cases right and misses ${e}. It never confuses a negative impact with a positive one.`]); } upd(0);
}

/* ═══ 10 · RED DESDE CERO ═══ */
function net(root){
  const s = stage(root, ['Ensuciá la imagen y mirá qué red aguanta', 'Add noise and see which network holds up'], ['Subí el ruido: la imagen se degrada y las barras muestran cuánto acertó cada red en el test con ese nivel de ruido.', 'Turn up the noise: the image degrades and the bars show how often each network was right on the test set at that level.']);
  const R = [0, .05, .1, .2, .3], A = [[.547,.546,.543,.522,.477],[.842,.817,.685,.318,.151],[.841,.814,.690,.359,.177],[.884,.880,.858,.695,.458]];
  const N = [['Primera versión propia', 'Our first version'], ['Mejor versión propia', 'Our best version'], ['La misma, en PyTorch', 'Same one, in PyTorch'], ['La mejor en PyTorch', 'Best in PyTorch']];
  const g = el('<div class="nn"><div class="nn-l"></div><div class="nn-r"></div></div>'); s.append(g); const l = g.firstChild, r = g.lastChild;
  const c = el(`<canvas width="28" height="28" role="img" aria-label="${t(['Carácter manuscrito', 'Handwritten character'])}"></canvas>`); l.append(c); const x = c.getContext('2d');
  const D = PDATA.chars.map(b => Uint8Array.from(atob(b), k => k.charCodeAt(0))); let ch = 2, k = 0;
  const cc = chips(l, ['4', '5', 'A', '6'], 2, i => { ch = i; img(); }); cc.style.margin = '14px 0 0';
  const q = el(`<div class="pw-ctl"><label class="pw-lab" for="nnr"></label><input type="range" id="nnr" min="0" max="4" step="1" value="0"></div>`); r.append(q); const [lb, rg] = q.children;
  const rows = () => A.map((a, i) => [N[i], a[k], num(a[k]*100)+' %', i === 1 ? GRN : VIO]); const dr = bars(r, rows()), o = out(r);
  const say = [['Sin ruido, la mejor red en PyTorch acierta el <b>88,4 %</b> entre 47 clases de letras y números. La nuestra, el 84,2 %.', 'With no noise, the best PyTorch network gets <b>88.4%</b> across 47 classes of letters and digits. Ours gets 84.2%.'], ['Un ruido que a simple vista casi no molesta ya baja un poco a las dos redes medianas.', 'Noise you can barely see already costs the two mid-size networks a little.'], ['Las redes medianas pierden unos 15 puntos. La mejor en PyTorch apenas se entera.', 'The mid-size networks lose about 15 points. The best PyTorch one barely notices.'], ['Se dan vuelta los puestos: la primera versión, la más simple, ya le gana a la mejorada.', 'The ranking flips: the first and simplest version now beats the improved one.'], ['La red más simple termina siendo <b>la más estable</b>: arrancó peor, pero es la que menos cae.', 'The simplest network ends up being <b>the most stable</b>: it started out worse, but drops the least.']];
  function img(){ const d = x.createImageData(28, 28); for(let i = 0; i < 784; i++){ const z = Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.2832*Math.random()), v = Math.max(0, Math.min(255, D[ch][i]+z*R[k]*255)); d.data.set([v, v, v, 255], i*4); } x.putImageData(d, 0, 0); }
  const upd = () => { k = +rg.value; lb.textContent = t(['Ruido: ', 'Noise: '])+num(R[k], 2); img(); dr(rows()); o.innerHTML = t(say[k]); }; rg.oninput = upd; upd();
  note(s, ['Las imágenes son muestras del dataset usado en el trabajo. El ruido se dibuja en vivo; los porcentajes son los medidos en el test.', 'The images are samples from the dataset used in the project. Noise is drawn live; percentages are those measured on the test set.']);
}

/* ═══ CONTENIDO ═══ */
const GH = 'https://github.com/', ML = GH+'mariasarachaga/machine_learning', repo = ['Ver el código', 'View the code'];
const solo = ['Proyecto individual', 'Individual project'], S_ = 'Sofía Ramos', E_ = 'Estanislao Molina Abeniacar';
const w3 = [['Qué es', 'What it is'], ['Cómo lo hicimos', 'How we did it'], ['Qué encontramos', 'What we found']], w1 = [w3[0], ['Cómo lo hice', 'How I did it'], ['Qué encontré', 'What I found']];
const P = {
 robot:{file:'robot.exe', viz:robot, year:2026, h:w3, area:['Robótica', 'Robotics'], title:['Un robot que se ubica solo', 'A robot that finds its own way'], team:['Lucía De Francesco', S_],
  lead:['Un robot real que arma el mapa de un lugar que no conoce, se ubica en él y sale a buscar conos rojos.', 'A real robot that maps a place it has never seen, works out where it is and goes looking for red cones.'],
  text:[['Un sistema completo de navegación autónoma para un ROSMASTER X3, probado en simulación y en el aula.', 'A full autonomous navigation system for a ROSMASTER X3, tested in simulation and in the classroom.'], ['FastSLAM para el mapa, localización Monte Carlo, A* para las rutas y un detector de conos por color y forma. Todo en Python sobre ROS 2.', 'FastSLAM for the map, Monte Carlo localisation, A* for routes and a cone detector based on colour and shape. All in Python on ROS 2.'], ['En el robot real, el mayor límite fue el Wi-Fi: la imagen de la cámara cortaba los datos del láser. Al cambiar de red, llegó a los dos conos en 4 de las 6 corridas que arrancaron.', 'On the real robot the main limit was Wi-Fi: camera images were cutting off the laser data. On another network it reached both cones in 4 of the 6 runs that started.']],
  links:[[repo, GH+'ramossofia/TPF-PRA']]},
 deepfake:{file:'deepfakes.exe', viz:deepfake, year:2026, h:w3, area:['Visión artificial', 'Computer vision'], title:['¿Puede una red detectar un deepfake?', 'Can a network spot a deepfake?'], team:[S_],
  lead:['Entrenamos redes para reconocer caras manipuladas y medimos qué pasa cuando aparece un truco nuevo.', 'We trained networks to recognise manipulated faces and measured what happens when a new trick shows up.'],
  text:[['Una comparación de arquitecturas para detectar videos falsos, con foco en si lo aprendido sirve para técnicas que no vieron.', 'A comparison of architectures for detecting fake videos, focused on whether what they learn carries over to unseen techniques.'], ['Xception y EfficientNet como base, más dos variantes: una que mezcla escalas (BiFPN) y otra que mira frecuencias (FNO). Grad-CAM para entender cada decisión.', 'Xception and EfficientNet as baselines, plus two variants: one that blends scales (BiFPN) and one that looks at frequencies (FNO). Grad-CAM to understand each decision.'], ['Dentro de una técnica se llega a un AUC de 0,97; fuera de ella, muchas veces se cae cerca del azar. Las variantes cambiaron poco el resultado de Xception.', 'Within one technique AUC reaches 0.97; outside it, it often drops close to chance. The variants changed Xception’s results very little.']],
  links:[[repo, GH+'ramossofia/DeepfakeDetection']]},
 bpe:{file:'tokens.exe', viz:bpe, year:2026, h:w3, area:['Procesamiento de lenguaje', 'Language processing'], title:['Más allá de BPE', 'Beyond BPE'], team:[E_, S_],
  lead:['Los modelos de lenguaje no leen palabras, leen pedacitos. Investigamos si conviene cortar el texto de otra manera.', 'Language models don’t read words, they read small pieces. We looked into whether text should be cut differently.'],
  text:[['Una investigación sobre tokenización: el paso previo que decide qué unidades ve un modelo de lenguaje.', 'Research on tokenisation: the first step, which decides which units a language model sees.'], ['Propusimos una regla que reparte mejor la información entre tokens y la probamos con modelos de 110 millones de parámetros. Después exploramos RC-BPE, que copia fragmentos ya vistos.', 'We proposed a rule that spreads information more evenly across tokens and tested it with 110-million-parameter models. We then explored RC-BPE, which copies fragments already seen.'], ['Repartir mejor la información no alcanzó para predecir mejor. Poder copiar del historial sí ayudó, sobre todo con vocabularios chicos.', 'Spreading information more evenly was not enough to predict better. Being able to copy from history did help, especially with small vocabularies.']],
  links:[[repo, GH+'estanislaomolina/information-guided-bpe']]},
 emergency:{file:'emergencias.exe', viz:emergency, year:2026, h:[w3[0], w3[1], ['Qué cuida', 'What it protects']], area:['Agentes de IA', 'AI agents'], title:['Emergency Call Harness', 'Emergency Call Harness'], team:[E_, S_],
  lead:['Un simulador para practicar llamadas de emergencia, donde la IA ayuda pero la decisión es siempre de una persona.', 'A simulator for practising emergency calls, where AI helps but a person always makes the decision.'],
  text:[['El operador entrevista a un testigo ficticio, por texto o por voz, y practica el despacho con una flota simulada. Tiene 13 escenarios.', 'The operator interviews a fictional witness, by text or voice, and practises dispatch with a simulated fleet. It has 13 scenarios.'], ['Un extractor propone datos con su cita y un sistema de control los revisa antes de escribir. Python, FastAPI, Streamlit y Whisper para transcribir.', 'An extractor proposes facts with their quote and a control layer checks them before writing. Python, FastAPI, Streamlit and Whisper for transcription.'], ['Que la IA no invente ni pise una corrección humana. Si cambia lo que dijo el testigo, se revisan los datos que dependían de eso.', 'That the AI doesn’t make things up or overwrite a human correction. If the witness statement changes, the facts that relied on it are reviewed.']],
  links:[[repo, GH+'estanislaomolina/emergency-call-harness']]},
 ivo:{file:'ivo-stock.exe', viz:ivo, year:2026, h:[w3[0], w3[1], ['Qué logramos', 'What we achieved']], area:['Ingeniería de software', 'Software engineering'], title:['Ivo Stock', 'Ivo Stock'], team:[S_, 'Francisco Ortega'],
  lead:['Un motor que mantiene al día el stock de las tiendas y frena los archivos sospechosos antes de publicarlos.', 'An engine that keeps store inventory up to date and stops suspicious files before they are published.'],
  text:[['Lee el inventario de un proveedor, detecta qué cambió y lo publica en un marketplace simulado con dos tiendas.', 'It reads a supplier’s inventory, detects what changed and publishes it to a simulated marketplace with two stores.'], ['Servicios separados en Docker, PostgreSQL como base y cola de trabajo, una API con interfaz web y un detector de anomalías. También lo desplegamos en AWS.', 'Separate services in Docker, PostgreSQL as database and job queue, an API with a web interface and an anomaly detector. We also deployed it on AWS.'], ['376 pruebas automatizadas y 24 horas de monitoreo sin una sola caída, con carga sintética.', '376 automated tests and 24 hours of monitoring without a single outage, under synthetic load.']],
  links:[[repo, GH+'ramossofia/TP-ISW-IvoStock']]},
 crops:{file:'cultivos.exe', viz:crops, year:2025, h:w3, area:['Machine Learning', 'Machine Learning'], title:['Predecir una cosecha', 'Predicting a harvest'], team:['<a href="https://github.com/juanj0o" target="_blank" rel="noopener" style="color:inherit">juanj0o</a>'],
  lead:['Cuánto rinde un cultivo según el clima, el suelo y el lugar, con más de 50 años de datos de Argentina.', 'How much a crop yields given climate, soil and location, using over 50 years of data from Argentina.'],
  text:[['Un modelo que estima el rendimiento, en kilos por hectárea, de distintos cultivos en cada departamento del país.', 'A model that estimates yield, in kilos per hectare, for different crops in each department of the country.'], ['Pasamos 1,4 millones de registros mensuales a una fila por año y comparamos regresión, XGBoost, redes neuronales y autoencoders.', 'We turned 1.4 million monthly records into one row per year and compared regression, XGBoost, neural networks and autoencoders.'], ['XGBoost ganó con claridad. Las variables que más usó fueron la producción, la superficie sembrada y el tipo de cultivo, por encima del clima.', 'XGBoost won clearly. The features it relied on most were production, sown area and crop type, ahead of climate.']],
  links:[[repo, GH+'juanj0o/ML-para-rendimiento-de-cultivos']]},
 houses:{file:'casas.exe', viz:houses, year:2025, h:w1, area:['Machine Learning', 'Machine Learning'], title:['¿Cuánto vale esta casa?', 'What is this house worth?'], solo:1,
  lead:['Una regresión lineal programada desde cero para estimar precios de propiedades.', 'A linear regression coded from scratch to estimate property prices.'],
  text:[['Un modelo que predice el precio de una propiedad a partir de sus metros, ambientes, edad y tipo.', 'A model that predicts a property’s price from its size, rooms, age and type.'], ['Implementé la regresión con descenso por gradiente y pseudoinversa, creé variables nuevas y probé regularización Ridge y Lasso.', 'I implemented the regression with gradient descent and pseudo-inverse, built new features and tried Ridge and Lasso regularisation.'], ['Lo que más pesa son los metros cubiertos, no la superficie total. La regularización casi no cambió el resultado. En el test final, el error típico fue de 42 mil.', 'Floor area matters most, not total area. Regularisation barely changed the result. On the final test, typical error was 42 thousand.']],
  links:[[repo, ML+'/tree/main/Sarachaga_Maria_TP1']]},
 cells:{file:'celulas.exe', viz:cells, year:2025, h:w1, area:['Machine Learning', 'Machine Learning'], title:['Encontrar la célula maligna', 'Finding the malignant cell'], solo:1,
  lead:['Cuando casi todos los ejemplos son sanos, un modelo puede acertar mucho y aun así fallar donde importa.', 'When almost every example is healthy, a model can be right most of the time and still fail where it matters.'],
  text:[['Un clasificador que distingue células benignas y malignas a partir de medidas de laboratorio.', 'A classifier that tells benign from malignant cells using lab measurements.'], ['Programé una regresión logística con regularización, completé los datos faltantes y comparé cuatro formas de compensar el desbalance.', 'I coded a regularised logistic regression, filled in missing data and compared four ways to compensate for the imbalance.'], ['Rebalancear bajó de 8 a 4 las malignas no detectadas. La exactitud apenas subió, de 90 a 93 %: por eso no alcanza con mirar solo ese número.', 'Rebalancing cut missed malignant cells from 8 to 4. Accuracy barely moved, from 90 to 93%, which is why that number alone is not enough.']],
  links:[[repo, ML+'/tree/main/TP2/Sarachaga_Maria_TP2/Problema_1']]},
 war:{file:'basket.exe', viz:war, year:2025, h:w1, area:['Machine Learning', 'Machine Learning'], title:['¿Este jugador suma o resta?', 'Does this player help or hurt?'], solo:1,
  lead:['Clasificar jugadores de básquet según cuántas victorias le aportan a su equipo.', 'Classifying basketball players by how many wins they add to their team.'],
  text:[['Un modelo que predice si un jugador tiene impacto negativo, neutro o positivo (WAR) con sus estadísticas de la temporada.', 'A model that predicts whether a player has a negative, neutral or positive impact (WAR) from their season stats.'], ['Implementé tres modelos, LDA, regresión logística multiclase y Random Forest, y los comparé con los mismos datos.', 'I implemented three models, LDA, multiclass logistic regression and Random Forest, and compared them on the same data.'], ['Random Forest fue el mejor. Lo difícil es el medio: casi todos los errores son jugadores neutros.', 'Random Forest was the best. The hard part is the middle: most errors are neutral players.']],
  links:[[repo, ML+'/tree/main/TP2/Sarachaga_Maria_TP2/Problema_2']]},
 net:{file:'red-neuronal.exe', viz:net, year:2025, h:w1, area:['Deep Learning', 'Deep Learning'], title:['Una red neuronal desde cero', 'A neural network from scratch'], solo:1,
  lead:['Programar cada pieza de una red para que lea letras y números escritos a mano.', 'Coding every piece of a network so it can read handwritten letters and digits.'],
  text:[['Una red que reconoce 47 clases de caracteres manuscritos, hecha primero sin librerías de deep learning.', 'A network that recognises 47 classes of handwritten characters, first built without deep learning libraries.'], ['Escribí la propagación, el backpropagation y el optimizador Adam. Después repetí la misma arquitectura en PyTorch para validar que se comportaran igual.', 'I wrote the forward pass, backpropagation and the Adam optimiser. I then rebuilt the same architecture in PyTorch to check that both behaved alike.'], ['Pasé de 55 a 84 % de aciertos, lo mismo que la versión en PyTorch. Con una red más grande llegué al 88 %.', 'I went from 55 to 84% accuracy, matching the PyTorch version. A larger network reached 88%.']],
  links:[[repo, ML+'/tree/main/TP3/Sarachaga_Maria_TP3']]}
};
const ORDER = Object.keys(P);

/* ═══ VENTANA ═══ */
const pw = el('<div id="pw"><div class="pw-win" role="dialog" aria-modal="true" aria-labelledby="pwT" tabindex="-1"><div class="pw-bar"><div class="pw-file"><span></span></div><button type="button" class="pw-btn">←</button><button type="button" class="pw-btn">→</button><button type="button" class="pw-btn">✕</button></div><div class="pw-body"></div></div></div>');
document.body.append(pw);
const win = pw.firstChild, body = pw.querySelector('.pw-body'), [bPrev, bNext, bX] = pw.querySelectorAll('.pw-btn');
let cur = null, opener = null;
const stop = () => { cleanup.forEach(f => f()); cleanup = []; };
function render(){
  stop(); const p = P[cur]; body.replaceChildren(); body.scrollTop = 0;
  pw.querySelector('.pw-file span').textContent = p.file;
  bPrev.setAttribute('aria-label', t(['Proyecto anterior', 'Previous project'])); bNext.setAttribute('aria-label', t(['Proyecto siguiente', 'Next project'])); bX.setAttribute('aria-label', t(['Cerrar', 'Close']));
  body.append(el(`<header class="pw-head"><div><h2 class="pw-title" id="pwT">${t(p.title)}</h2><p class="pw-meta">${t(p.area)}, ${p.year}</p></div><p class="pw-lead">${t(p.lead)}</p></header>`));
  const v = el('<div></div>'); body.append(v); p.viz(v);
  body.append(el(`<div class="pw-text">${p.text.map((x, i) => `<div><h4>${t(p.h[i])}</h4><p>${t(x)}</p></div>`).join('')}</div>`));
  const and = t([' y ', ' and ']);
  body.append(el(`<div class="pw-foot"><p class="pw-cred">${p.solo ? t(solo) : t(['En equipo con ', 'Team project with '])+p.team.join(and)}</p><div class="pw-links">${p.links.map(l => `<a href="${l[1]}" target="_blank" rel="noopener">${t(l[0])} ↗</a>`).join('')}</div></div>`));
}
function open(id, from){ if(!P[id]) return; if(!cur) opener = from || document.activeElement; cur = id; pw.classList.add('open'); document.documentElement.style.overflow = 'hidden'; document.body.style.overflow = 'hidden'; render(); win.focus({preventScroll:true}); }
function close(){ stop(); cur = null; pw.classList.remove('open'); body.replaceChildren(); document.documentElement.style.overflow = ''; document.body.style.overflow = ''; if(opener) opener.focus({preventScroll:true}); }
const move = d => { cur = ORDER[(ORDER.indexOf(cur)+d+ORDER.length) % ORDER.length]; render(); };
bPrev.onclick = () => move(-1); bNext.onclick = () => move(1); bX.onclick = close;
pw.addEventListener('mousedown', e => { if(e.target === pw) close(); });
document.addEventListener('keydown', e => {
  if(!cur) return; if(e.key === 'Escape') return close();
  if(e.key === 'Tab'){ const f = [...win.querySelectorAll('button,a[href],input,video')], a = document.activeElement; if(e.shiftKey && (a === f[0] || a === win)){ e.preventDefault(); f[f.length-1].focus(); } else if(!e.shiftKey && a === f[f.length-1]){ e.preventDefault(); f[0].focus(); } }
});
document.querySelectorAll('[data-project]').forEach(b => b.addEventListener('click', () => open(b.dataset.project, b)));
})();
