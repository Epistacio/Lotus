/* Movimento do site Lotus. Sem biblioteca: CSS, IntersectionObserver e Web Animations.
   - A flor da logo abre a partir das peças reais do ícone (motion.css): no "boné" de cada passo, no selo do card
     de orçamento, no rodapé e no topo da janela de pedido. Na abertura quem abre é a flor da palavra LOTUS (CSS, index.html).
   - Decorativos (.float) flutuam devagar e param quando saem da tela.
   - Em "como funciona", a trilha pontilhada entre os bonés enche de um passo ao outro conforme as flores abrem.
   - Só o que chega como lista (linhas de preço, posts, produtos, passos, dúvidas) entra com um desfoque que assenta;
     títulos e blocos soltos já aparecem prontos.
   - Na home, a fila do caso Aurora tem barra de progresso no celular.
   - Com mouse, artes do portfólio e cards de preço inclinam até 4°; no toque, afundam (CSS).
   Com "reduzir movimento" ligado, nada se desloca; o conteúdo aparece completo sem script. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const header = document.querySelector('header');

  const REVEAL = '.svc, .works .work, .product, .step, .size, .q, .faq details';
  const TILT = '.work a, .kit-card, .service.featured, .note';
  const STAGGER_MS = 60;
  const STAGGER_MAX = 4;
  const REVEAL_DONE_MS = 1000;
  const TILT_MAX_DEG = 4;

  const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- topo da home: a logo só aparece depois que a palavra LOTUS da abertura sai da tela ---------- */
  // Conta como "fora" quando a palavra inteira já passou por baixo do topo. Vale também com "reduzir movimento" (sem transição).
  const palavra = document.querySelector('.palco-logo');
  if (header && header.classList.contains('topo-palco')) {
    const mostra = (sim) => header.classList.toggle('mostra-marca', sim);
    if (!palavra || !('IntersectionObserver' in window)) mostra(true);
    else {
      const altura = header.offsetHeight;
      const semTransicao = [header, header.querySelector('.brand')].filter(Boolean);
      // já começa no estado certo e sem transição (quem recarrega a página no meio dela vê o topo pronto)
      semTransicao.forEach((n) => { n.style.transition = 'none'; });
      mostra(palavra.getBoundingClientRect().bottom <= altura);
      void header.offsetWidth;
      semTransicao.forEach((n) => { n.style.transition = ''; });
      new IntersectionObserver(([en]) => mostra(!en.isIntersecting), { rootMargin: -altura + 'px 0px 0px 0px' }).observe(palavra);
    }
  }

  /* ---------- menu do computador: marca a seção visível ---------- */
  const links = Array.from(document.querySelectorAll('nav a[href^="#"]'));
  if (links.length && 'IntersectionObserver' in window) {
    const visible = new Set();
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? visible.add(en.target.id) : visible.delete(en.target.id)));
      // duas seções podem encostar na faixa central ao mesmo tempo; marca só a de baixo, a que está chegando
      const ids = links.map((l) => l.getAttribute('href').slice(1)).filter((id) => visible.has(id));
      const current = ids[ids.length - 1];
      links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === '#' + current));
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((a) => { const sec = document.querySelector(a.getAttribute('href')); if (sec) spy.observe(sec); });
  }

  /* ---------- caso Aurora no celular: barra de progresso da fila arrastável ---------- */
  // Não é enfeite: mostra quanto da fila já foi visto. Vale também com "reduzir movimento".
  const fila = document.querySelector('.case-row');
  const barra = document.querySelector('.case-progresso i');
  if (fila && barra) {
    let quadro = 0;
    const mede = () => {
      quadro = 0;
      const visto = fila.scrollWidth > 0 ? (fila.scrollLeft + fila.clientWidth) / fila.scrollWidth : 1;
      barra.style.setProperty('--p', Math.min(1, visto).toFixed(3));
    };
    fila.addEventListener('scroll', () => { if (!quadro) quadro = requestAnimationFrame(mede); }, { passive: true });
    window.addEventListener('resize', mede, { passive: true });
    mede();
  }

  /* ---------- a flor da logo: monta as peças dentro do elemento e abre ---------- */
  // De trás para a frente: pétalas de fora atrás, o centro na frente, a linha d'água por cima de tudo.
  const PECAS = ['fora-e', 'fora-d', 'media-e', 'media-d', 'alta-e', 'alta-d', 'arco', 'centro', 'reflexo-e', 'reflexo-d', 'base'];
  const sprite = new Image();
  sprite.crossOrigin = 'anonymous'; // o mesmo modo da máscara do CSS e do preload: o recorte é baixado uma vez só
  sprite.src = new URL('img/lotus-pecas.png', document.currentScript ? document.currentScript.src : location.href).href;
  // as pétalas só aparecem depois que o recorte carregou; se demorar demais, fica a logo parada de sempre
  const spritePronto = (sprite.decode ? sprite.decode() : Promise.resolve()).then(() => true, () => false);
  const montaFlor = (el) => {
    if (!el.classList.contains('lotus-anim')) {
      el.classList.add('lotus-anim');
      PECAS.forEach((n) => { const i = document.createElement('i'); i.className = 'lp-' + n; el.append(i); });
    }
    return el;
  };
  const desmonta = (el) => { el.classList.remove('lotus-anim', 'is-fechada', 'is-abrindo'); el.querySelectorAll(':scope > i').forEach((i) => i.remove()); };
  // Quando a flor termina de abrir, as peças dão lugar à logo parada (o mesmo desenho, em uma imagem só):
  // assim o estado final é exatamente o de quem usa "reduzir movimento", com a mesma nitidez.
  const abreFlor = (el, ms) => {
    el.style.setProperty('--lt', ms + 'ms');
    el.classList.remove('is-abrindo');
    void el.offsetWidth; // reinicia a animação quando a mesma flor abre de novo
    el.classList.add('is-abrindo');
    el.classList.remove('is-fechada');
    clearTimeout(el._assenta);
    el._assenta = setTimeout(() => { el.classList.add('flor-aberta'); desmonta(el); }, ms + 60);
  };
  // arma a flor fechada e abre quando o recorte estiver pronto (ou devolve a logo parada se ele não vier)
  const preparaFlor = (el) => { montaFlor(el); el.classList.add('is-fechada'); return el; };
  const quandoPronto = (el, faz) => spritePronto.then((ok) => (ok ? faz() : desmonta(el)));

  /* ---------- janela de pedido: a flor da logo abre no topo da janela que o toque abriu ---------- */
  // O pedido.js avisa com o evento "lotus:flor" quando põe uma logo na tela (o topo da janela, o selo depois do envio).
  // A flor tem lugar próprio na janela, acima da frase de apoio, e nunca cobre informação. Com "reduzir movimento" fica parada.
  document.addEventListener('lotus:flor', (e) => {
    const { el, ms = 900, atraso = 0 } = e.detail || {};
    if (reduce || !el) return;
    preparaFlor(el);
    quandoPronto(el, () => setTimeout(() => abreFlor(el, ms), atraso));
  });

  if (reduce || !('IntersectionObserver' in window)) return;

  /* ---------- decorativos flutuam só enquanto a seção está na tela ---------- */
  const floatHosts = new Set(Array.from(document.querySelectorAll('.float, .play')).map((f) => f.closest('section') || document.body));
  const pause = new IntersectionObserver((entries) => {
    entries.forEach((en) => en.target.classList.toggle('float-paused', !en.isIntersecting));
  });
  floatHosts.forEach((h) => pause.observe(h));

  /* ---------- passos, fechamento e rodapé: a lótus "boné", o selo do card e a logo do rodapé abrem quando aparecem ---------- */
  // O boné é a logo pousada sobre o número (elemento do manual). Sem script, ele é o ::before parado de sempre.
  const flores = [];
  document.querySelectorAll('.steps .step .n').forEach((n, i) => {
    const bone = document.createElement('span');
    bone.className = 'lotus-mark n-bone'; // se o recorte das peças não carregar, volta a ser a logo parada
    bone.setAttribute('aria-hidden', 'true');
    n.append(bone);
    n.classList.add('tem-bone');
    // 300 ms entre um passo e o seguinte: é o tempo que a linha da trilha leva para chegar ao próximo boné
    flores.push({ alvo: n.closest('.step'), flor: preparaFlor(bone), ms: 760, atraso: i * 300, passo: true });
  });
  // a trilha começa pontilhada e enche conforme cada passo abre (v2.css); sem este script ela já aparece inteira
  document.querySelectorAll('.steps').forEach((l) => l.classList.add('trilha-viva'));
  // o rodapé fecha a página com o mesmo gesto da abertura
  const rodape = document.querySelector('.rodape-lotus');
  if (rodape) flores.push({ alvo: rodape.closest('footer'), flor: preparaFlor(rodape), ms: 1000, atraso: 80 });
  const selo = document.querySelector('.note .badge .lotus-mark');
  if (selo) flores.push({ alvo: selo.closest('.note'), flor: preparaFlor(selo), ms: 900, atraso: 120 });
  if (flores.length) {
    const vistos = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        vistos.unobserve(en.target);
        flores.filter((f) => f.alvo === en.target).forEach((f) => {
          // no computador os quatro passos aparecem juntos: os bonés abrem em sequência, do pedido à entrega,
          // e a trilha anda de um ao outro. No celular cada passo abre quando chega à tela.
          const atraso = window.innerWidth > 900 ? f.atraso : 0;
          quandoPronto(f.flor, () => setTimeout(() => abreFlor(f.flor, f.ms), atraso));
          // a linha anda junto com a flor, mesmo se o recorte das peças não carregar
          if (f.passo) setTimeout(() => f.alvo.classList.add('aberto'), atraso);
        });
      });
    }, { rootMargin: '0px 0px -14% 0px' });
    flores.forEach((f) => vistos.observe(f.alvo));
  }

  /* ---------- luz no vidro: um brilho atravessa cada painel de vidro uma vez, quando ele aparece ---------- */
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const luz = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        luz.unobserve(en.target);
        en.target.classList.add('luz-passa');
        setTimeout(() => en.target.classList.remove('luz-passa'), 1900);
      });
    }, { rootMargin: '0px 0px -18% 0px' });
    document.querySelectorAll('.svc-painel, .faq-painel, #orcamento .note, .chips').forEach((el) => { el.classList.add('vidro-luz'); luz.observe(el); });
  }

  /* ---------- entradas: desfoque que assenta, em cascata curta ---------- */
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      el.style.setProperty('--d', Math.min(n++, STAGGER_MAX) * STAGGER_MS + 'ms');
      el.classList.add('in');
      // devolve o elemento ao estado normal para o hover e a inclinação continuarem valendo
      setTimeout(() => { el.classList.remove('rv', 'in'); el.style.removeProperty('--d'); }, REVEAL_DONE_MS);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll(REVEAL).forEach((el) => {
    // só a abertura (que tem a entrada própria) fica de fora. Tudo abaixo dela entra igual, mesmo quando o
    // celular reabre a página já rolada: aí os itens que estão na tela animam na hora, em vez de ficarem sem entrada.
    if (el.closest('.hero')) return;
    el.classList.add('rv');
    io.observe(el);
  });

  /* ---------- só com mouse: inclinação 3D leve com reflexo de luz ---------- */
  if (!finePointer) return;
  document.querySelectorAll(TILT).forEach((card) => {
    card.classList.add('tilt');
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    const glare = document.createElement('span');
    glare.className = 'tilt-glare';
    glare.setAttribute('aria-hidden', 'true');
    card.append(glare);
    let frame = 0, px = 0.5, py = 0.5;
    const paint = () => {
      frame = 0;
      card.style.transform = 'perspective(900px) rotateX(' + ((0.5 - py) * TILT_MAX_DEG * 2).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * TILT_MAX_DEG * 2).toFixed(2) + 'deg)';
      card.style.setProperty('--gx', px * 100 + '%');
      card.style.setProperty('--gy', py * 100 + '%');
    };
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width;
      py = (e.clientY - r.top) / r.height;
      card.classList.add('is-tilting');
      if (!frame) frame = requestAnimationFrame(paint);
    });
    card.addEventListener('pointerleave', () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      card.classList.remove('is-tilting');
      card.style.transform = '';
    });
  });
})();
