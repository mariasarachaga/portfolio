/* Frase corta de cada carpeta: [español, inglés]. Se editan acá. */
(() => {
  const TAGS = {
    robot:     ['¡Un robot que encuentra conos solo!', 'A robot that finds cones on its own!'],
    deepfake:  ['¿Puede una IA descubrir una cara falsa?', 'Can AI spot a fake face?'],
    bpe:       ['¡Intentamos mejorar BPE!', 'We tried to improve BPE!'],
    emergency: ['¡Un simulador para entrenar llamadas de emergencia!', 'A training simulator for emergency calls!'],
    ivo:       ['¡Frenamos el stock erróneo antes de que llegue a la tienda!', 'We catch bad stock data before it hits the store!'],
    crops:     ['¿Puede una IA adivinar la próxima cosecha?', 'Can AI guess the next harvest?'],
    houses:    ['¿Cuánto vale tu casa? ¡Que lo diga el modelo!', 'What’s a house worth? Ask the model!'],
    cells:     ['¡Reduje a la mitad las células malignas sin detectar!', 'I cut missed cancer cells in half!'],
    war:       ['¿Qué jugadores te hacen ganar partidos?', 'Which players actually win you games?'],
    net:       ['¡Armé una red neuronal desde cero!', 'I built a neural network from scratch!']
  };
  const text = id => TAGS[id][document.documentElement.lang === 'es' ? 0 : 1];
  const tip = document.createElement('div');
  tip.id = 'rf-tip'; tip.setAttribute('aria-hidden', 'true');
  document.body.append(tip);
  const hide = () => tip.classList.remove('on');

  function show(btn){
    tip.textContent = text(btn.dataset.project);
    const f = btn.querySelector('.pixel-folder').getBoundingClientRect(), b = btn.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight, mid = f.left + f.width/2;
    const x = Math.max(12, Math.min(innerWidth - w - 12, mid - w/2));
    const above = f.top - h - 34, below = above < 76; // 76 = alto del menú
    tip.style.left = x + 'px';
    tip.style.top = (below ? b.bottom + 16 : above) + 'px';
    tip.style.setProperty('--dx', (mid - x - w/2) + 'px');
    tip.classList.toggle('below', below);
    tip.classList.add('on');
  }

  document.querySelectorAll('[data-project]').forEach(btn => {
    const [es, en] = TAGS[btn.dataset.project], s = document.createElement('span');
    s.className = 'rf-tag'; s.dataset.es = es; s.dataset.en = en; s.textContent = text(btn.dataset.project);
    btn.append(s);
    btn.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(btn); });
    btn.addEventListener('pointerleave', hide);
    btn.addEventListener('focus', () => { if (btn.matches(':focus-visible')) show(btn); });
    btn.addEventListener('blur', hide);
    btn.addEventListener('click', hide);
  });
  addEventListener('scroll', hide, {passive:true});
})();
