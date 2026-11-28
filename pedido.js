/* Janela de pedido: todo botão de orçamento do site abre esta janela antes do WhatsApp.
   Ela mostra o que está incluso, o preço e o prazo, faz 2 ou 3 perguntas de resposta rápida
   e monta a mensagem do WhatsApp com as respostas.

   Como usar numa página:
     <a href="https://wa.me/..." data-pedido="logotipo">Pedir orçamento</a>
       - o href continua valendo se o script não carregar (abre o WhatsApp direto);
       - data-pedido="geral" pergunta primeiro o que a pessoa precisa;
       - data-pedido-primary marca o botão principal da tela: enquanto ele aparece, o botão do topo some.
     Pedido.register(id, oferta) acrescenta ofertas (o catálogo registra os produtos dele).
     Pedido.prefill[id] = () => ({ campo: valor }) preenche respostas antes de abrir. */
(function () {
  const PHONE = '5563992402278';
  const WA_ICON = '<svg class="wa" aria-hidden="true"><use href="#wa"/></svg>';

  const WHEN = { id: 'quando', label: 'Para quando você precisa?', options: ['Sem pressa', 'Em até 15 dias', 'É urgente'] };
  const HAS_LOGO = { id: 'logo', label: 'Você já tem um logo?', options: ['Não, vou começar do zero', 'Tenho, quero renovar'] };
  const HAS_ID = { id: 'identidade', label: 'Sua marca já tem identidade visual?', options: ['Sim', 'Ainda não'] };
  const PROPOSAL = 'Valores e prazo chegam na proposta, sem compromisso.';

  const OFFERS = {
    logotipo: { title: 'Logotipo', price: 'a partir de R$ 150', prazo: PROPOSAL,
      includes: ['Logotipo nas versões principais', 'Arquivos para redes e impressão', 'Ajustes até você aprovar'], ask: [HAS_LOGO, WHEN] },
    identidade: { title: 'Identidade visual completa', price: 'a partir de R$ 500', prazo: PROPOSAL,
      includes: ['Logotipo e variações', 'Cores, fontes e estilo da marca', 'Aplicações em redes e impressos', 'Ajustes até você aprovar'], ask: [HAS_LOGO, WHEN] },
    artes: { title: 'Pacote de artes para redes', price: 'a partir de R$ 350', prazo: PROPOSAL,
      includes: ['Posts, carrosséis e stories', 'No padrão visual da sua marca', 'Arquivos prontos para postar', 'Ajustes até você aprovar'],
      ask: [HAS_ID, { id: 'redes', label: 'Para quais redes?', options: ['Instagram', 'Instagram e Facebook', 'Outras'] }] },
    'artes-vontade': { title: 'Artes à vontade', price: 'R$ 1.200 por mês', prazo: PROPOSAL, intro: 'quero começar o plano artes à vontade (R$ 1.200 por mês)',
      includes: ['Artes sem limite de quantidade, todo mês', 'Posts, carrosséis, stories e anúncios', 'Prioridade na fila de criação'],
      ask: [HAS_ID, { id: 'inicio', label: 'Quando quer começar?', options: ['Este mês', 'No próximo mês'] }] },
    site: { title: 'Site ou página de vendas', price: 'sob orçamento', prazo: PROPOSAL,
      includes: ['Páginas rápidas, feitas para o celular', 'Pensadas para levar o visitante a pedir orçamento ou comprar', 'Ajustes até você aprovar'],
      ask: [{ id: 'tipo', label: 'O que você precisa?', options: ['Uma página de vendas', 'Site com várias páginas', 'Ainda não sei'] }, WHEN] },
    impressos: { title: 'Materiais impressos', price: 'cartões a partir de R$ 135', prazo: 'Cada produto tem prazo próprio, contado depois da aprovação da arte.',
      includes: ['Arte inclusa', 'Preço fechado', 'Ajustes até você aprovar'],
      ask: [{ id: 'item', label: 'O que você quer imprimir?', options: ['Cartão de visita', 'Tags', 'Crachás e cordões', 'Adesivos', 'Outro'] }, WHEN] },
    kit: { title: 'Kit Adesivo Escolar', msg: 'Kit Adesivo Escolar', price: 'R$ 49,90', prazo: 'Pronto em até 5 dias úteis depois da aprovação da arte.',
      includes: ['92 adesivos em 3 tamanhos', 'Nome e tema à escolha da criança', 'Resistentes à água'],
      ask: [{ id: 'qtd', label: 'Quantos kits?', options: ['1 kit · R$ 49,90', '2 kits · R$ 85', '3 kits · R$ 120'] },
        { id: 'tema', label: 'Estilo do tema', options: ['Feminino', 'Masculino'] },
        { id: 'indicacao', label: 'Alguém indicou a Lotus para você?', options: ['Não', 'Sim, fui indicado(a)'] }],
      fields: [{ id: 'nome', label: 'Nome da criança (opcional)', placeholder: 'Ex.: Maria Clara' },
        { id: 'turma', label: 'Série ou turma (opcional)', placeholder: 'Ex.: Maternal I' }] },
    outro: { title: 'Outro projeto visual', price: '', prazo: PROPOSAL, includes: [], ask: [WHEN],
      fields: [{ id: 'ideia', label: 'Conte em uma frase o que você precisa', placeholder: 'Ex.: cardápio para a minha lanchonete' }] }
  };
  // menu quando a pessoa ainda não escolheu o serviço: o mesmo que a seção de serviços da página, na mesma ordem
  // (4 serviços + o plano artes à vontade); impressos e kit numa linha; "conte a sua ideia" fecha, como na página
  const MENU_MAIN = ['logotipo', 'artes', 'identidade', 'site', 'artes-vontade'];
  const MENU_MORE = ['impressos', 'kit'];
  const LEAVE_WAIT_MS = 900; // quanto esperar para saber se o WhatsApp abriu (a página perde o foco)

  const prefill = {};
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saved = {}; // respostas por serviço: continuam lá se a pessoa reabrir a janela
  let answers = {};
  let current = null, fromMenu = false, opener = null;

  /* ---------- janela ---------- */
  const dlg = document.createElement('dialog');
  dlg.className = 'pedido';
  dlg.setAttribute('aria-labelledby', 'pedido-title');
  dlg.innerHTML = '<div class="pedido-sheet"><button type="button" class="pedido-close" aria-label="Fechar">×</button><div class="pedido-body"></div></div>';
  const body = dlg.querySelector('.pedido-body');

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // primeira linha da mensagem, igual na janela e no link do botão:
  // preço fechado vira pedido; "a partir de", "sob orçamento" e "sob consulta" pedem orçamento
  function firstLine(o) {
    const hi = 'Olá! Vim pelo site da Lotus e ';
    if (!o) return hi + 'quero um orçamento.';
    if (o.intro) return hi + o.intro + '.';
    const noun = o.msg || o.title.charAt(0).toLowerCase() + o.title.slice(1);
    const fixed = /^R\$/.test(o.price || '');
    const hasValue = /R\$/.test(o.price || ''); // "sob orçamento" não se repete na frase
    return hi + (fixed ? 'quero fazer um pedido de ' : 'quero um orçamento de ') + noun + (hasValue ? ' (' + o.price + ')' : '') + '.';
  }
  function message(o) {
    const lines = [firstLine(o)];
    (o.ask || []).forEach((q) => { if (answers[q.id]) lines.push('• ' + q.label + (q.label.endsWith('?') ? ' ' : ': ') + answers[q.id]); });
    (o.fields || []).forEach((f) => { if (answers[f.id]) lines.push('• ' + f.label.replace(/ \(opcional\)$/, '') + ': ' + answers[f.id]); });
    return lines.join('\n');
  }
  function updateSend() {
    const send = body.querySelector('.pedido-send');
    if (!current) return;
    const text = message(current);
    if (send) send.href = 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(text); // a mensagem não aparece na janela: a pessoa revisa no WhatsApp
  }

  // a logo no topo da janela, na mesma ordem da abertura do site: logo, frase de apoio, título
  const logoDaJanela = () => { const m = el('span', 'lotus-mark pedido-lotus'); m.setAttribute('aria-hidden', 'true'); return m; };
  // avisa o motion.js para abrir a flor (sem ele, a logo fica parada)
  const abreLogo = (m, ms, atraso) => { if (m) document.dispatchEvent(new CustomEvent('lotus:flor', { detail: { el: m, ms, atraso } })); };

  function renderMenu() {
    current = null;
    body.replaceChildren();
    body.append(logoDaJanela());
    body.append(el('span', 'eyebrow', 'vamos começar'));
    const h = el('h2', 'display', 'o que você precisa?');
    h.id = 'pedido-title';
    body.append(h);
    const item = (id, cls) => {
      const o = OFFERS[id];
      const li = el('li');
      const b = el('button', cls);
      b.type = 'button';
      b.append(el('span', null, o.title));
      if (o.price) b.append(el('small', null, o.price));
      b.addEventListener('click', () => { fromMenu = true; renderOffer(id); });
      li.append(b);
      return li;
    };
    const main = el('ul', 'pedido-menu');
    MENU_MAIN.forEach((id) => main.append(item(id)));
    body.append(main);
    // os demais pedidos viram uma linha de texto, sem competir com os serviços principais
    const more = el('p', 'pedido-more', 'Também: ');
    MENU_MORE.forEach((id, i) => {
      const b = el('button', 'pedido-more-link', OFFERS[id].title.toLowerCase());
      b.type = 'button';
      b.addEventListener('click', () => { fromMenu = true; renderOffer(id); });
      more.append(b); // sem "·" entre os itens: no celular ele ficava pendurado no fim da linha (o espaço vem do CSS)
    });
    body.append(more);
    const idea = el('p', 'pedido-more', 'Não achou? ');
    const ib = el('button', 'pedido-more-link', 'Conte a sua ideia');
    ib.type = 'button';
    ib.addEventListener('click', () => { fromMenu = true; renderOffer('outro'); });
    idea.append(ib);
    body.append(idea);
  }

  function renderOffer(id) {
    const o = OFFERS[id];
    current = o;
    answers = saved[id] || (saved[id] = {});
    if (prefill[id]) {
      const p = prefill[id]() || {};
      Object.keys(p).forEach((k) => { if (p[k]) answers[k] = p[k]; }); // o que veio da página não apaga o que já foi respondido
    }
    body.replaceChildren();
    if (fromMenu) {
      const back = el('button', 'pedido-back', '← outros serviços');
      back.type = 'button';
      back.addEventListener('click', () => { fromMenu = false; renderMenu(); focusFirst(); });
      body.append(back);
    }
    body.append(logoDaJanela());
    body.append(el('span', 'eyebrow', 'seu pedido'));
    const h = el('h2', 'display', o.title.toLowerCase());
    h.id = 'pedido-title';
    body.append(h);
    if (o.price) body.append(el('p', 'pedido-price', o.price));
    if (o.includes && o.includes.length) {
      const ul = el('ul', 'pedido-inc');
      o.includes.forEach((t) => ul.append(el('li', null, t)));
      body.append(ul);
    }
    if (o.prazo) body.append(el('p', 'pedido-prazo', o.prazo));
    if ((o.ask && o.ask.length) || (o.fields && o.fields.length)) body.append(el('p', 'pedido-hint', 'Responda o que souber. Nada é obrigatório.'));

    (o.ask || []).forEach((q) => {
      const fs = el('fieldset', 'pedido-q');
      fs.append(el('legend', null, q.label));
      const opts = el('div', 'pedido-opts');
      q.options.forEach((v) => {
        const lab = el('label');
        const inp = el('input');
        inp.type = 'radio';
        inp.name = 'pq-' + q.id;
        inp.value = v;
        inp.checked = answers[q.id] === v;
        const chip = el('span', null, v);
        inp.addEventListener('change', () => { answers[q.id] = v; updateSend(); });
        lab.append(inp, chip);
        opts.append(lab);
      });
      fs.append(opts);
      body.append(fs);
    });
    (o.fields || []).forEach((f) => {
      const lab = el('label', 'pedido-field', f.label);
      const inp = el('input');
      inp.type = 'text';
      inp.maxLength = 80;
      inp.placeholder = f.placeholder || '';
      inp.autocomplete = 'off';
      inp.value = answers[f.id] || '';
      inp.addEventListener('input', () => { answers[f.id] = inp.value.trim(); updateSend(); });
      lab.append(inp);
      body.append(lab);
    });

    const send = el('a', 'btn btn-primary pedido-send');
    send.target = '_blank';
    send.rel = 'noopener';
    send.innerHTML = WA_ICON + 'Enviar pelo WhatsApp<span class="sr-only"> (abre o WhatsApp)</span>';
    let sending = false;
    send.addEventListener('click', (e) => {
      if (sending) { e.preventDefault(); return; } // toque duplo não abre duas conversas
      sending = true;
      send.setAttribute('aria-busy', 'true');
      waitLeave((left) => renderSent(send.href, left)); // o WhatsApp abre em outra aba ou no app; aqui fica a confirmação
    });
    // rodapé preso na janela, ao alcance do polegar: o botão e a garantia de revisão
    const foot = el('div', 'pedido-foot');
    foot.append(send, el('p', 'pedido-foot-note', 'Abre no WhatsApp · você revisa antes de enviar'));
    body.append(foot);
    updateSend();
  }

  // o WhatsApp abriu? se a página perdeu o foco logo depois do toque, sim
  function waitLeave(done) {
    let left = false;
    const mark = () => { left = true; };
    window.addEventListener('blur', mark);
    document.addEventListener('visibilitychange', mark);
    setTimeout(() => {
      window.removeEventListener('blur', mark);
      document.removeEventListener('visibilitychange', mark);
      done(left);
    }, LEAVE_WAIT_MS);
  }

  // tela depois do envio: "você imagina, nós criamos"; se o WhatsApp não abriu, o botão de abrir vira o principal
  function renderSent(href, opened) {
    const o = current;
    body.replaceChildren();
    const box = el('div', 'pedido-sent');
    const mark = el('span', 'pedido-sent-mark');
    mark.setAttribute('aria-hidden', 'true');
    const flor = el('span', 'lotus-mark');
    mark.append(flor);
    box.append(mark);
    abreLogo(flor, 900, 140);
    box.append(el('span', 'eyebrow', 'você imagina,'));
    const h = el('h2', 'display', 'nós criamos.');
    h.id = 'pedido-title';
    box.append(h);
    const what = o ? ' de ' + o.title.toLowerCase() : '';
    const back = el('button', 'btn btn-light pedido-sent-back', 'Voltar ao site');
    back.type = 'button';
    back.addEventListener('click', close);
    let first = back;
    if (opened) {
      box.append(el('p', 'pedido-sent-text', 'Abrimos o WhatsApp com o seu pedido' + what + '. É só tocar em enviar por lá.'));
      const again = el('p', 'pedido-sent-again', 'O WhatsApp não abriu? ');
      const link = el('a', null, 'Abrir de novo');
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener';
      again.append(link, document.createTextNode(' ou chame no (63) 99240-2278.'));
      box.append(again, back);
    } else {
      box.append(el('p', 'pedido-sent-text', 'Seu pedido' + what + ' está pronto. É só abrir o WhatsApp e enviar.'));
      const openBtn = el('a', 'btn btn-primary pedido-sent-open');
      openBtn.href = href;
      openBtn.target = '_blank';
      openBtn.rel = 'noopener';
      openBtn.innerHTML = WA_ICON + 'Abrir o WhatsApp';
      box.append(openBtn, el('p', 'pedido-sent-again', 'Ou chame no (63) 99240-2278.'), back);
      first = openBtn;
    }
    body.append(box);
    dlg.querySelector('.pedido-sheet').scrollTop = 0;
    first.focus({ preventScroll: true });
  }

  function focusFirst() {
    const first = body.querySelector('.pedido-menu button, .pedido-opts input, .pedido-field input, .pedido-send');
    if (first) first.focus({ preventScroll: true });
  }
  // o botão tocado vira a janela (View Transitions); sem suporte, a folha sobe como antes
  const MORPH = 'pedido-morph';
  const MORPH_GUARD_MS = 400;
  const raiz = document.documentElement; // a classe diz para que lado vai a transição (ver base.css)
  // raio real de cada canto (999px de um botão pílula vira metade da altura), para os cantos da folha andarem até ele
  const cantos = (elx) => { const cs = getComputedStyle(elx), r = elx.getBoundingClientRect(), max = Math.min(r.width, r.height) / 2;
    return ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map((k) => Math.min(parseFloat(cs[k]) || 0, max).toFixed(1) + 'px').join(' '); };
  const marcaCantos = (sheet) => { raiz.style.setProperty('--canto-botao', cantos(opener)); raiz.style.setProperty('--canto-folha', cantos(sheet)); };
  const canMorph = () => !still && typeof document.startViewTransition === 'function' && opener && opener.isConnected && opener.getClientRects().length;
  let opening = false;
  function open(id, from) {
    if (dlg.open || opening) return; // toque duplo não abre duas vezes
    if (!dlg.isConnected) document.body.append(dlg);
    opener = from || null;
    fromMenu = false;
    const sheet = dlg.querySelector('.pedido-sheet');
    const show = () => {
      if (!id || id === 'geral' || !OFFERS[id]) renderMenu();
      else renderOffer(id);
      dlg.showModal();
      sheet.scrollTop = 0;
      focusFirst();
      // o toque abriu a janela: a flor da logo abre no topo dela junto com a transição e assenta com ela
      abreLogo(body.querySelector('.pedido-lotus'), 520, 0);
    };
    if (!canMorph()) { dlg.classList.remove('is-morph'); show(); return; }
    opening = true;
    dlg.classList.add('is-morph');
    raiz.classList.add('morph-abre');
    raiz.style.setProperty('--canto-botao', cantos(opener));
    opener.style.viewTransitionName = MORPH;
    // garantia: se o navegador segurar a transição (aba em segundo plano, economia de energia), a janela abre direto
    let shown = false;
    // o botão de origem sai de cena enquanto a janela está aberta: ele virou a janela, não fica uma cópia no lugar
    const showOnce = () => { if (shown) return; shown = true; opener.style.viewTransitionName = ''; opener.style.visibility = 'hidden'; sheet.style.viewTransitionName = MORPH; show(); raiz.style.setProperty('--canto-folha', cantos(sheet)); };
    const vt = document.startViewTransition(showOnce);
    vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {}); // transição pulada não é erro
    const guard = setTimeout(() => { if (shown) return; vt.skipTransition(); showOnce(); sheet.style.viewTransitionName = ''; raiz.classList.remove('morph-abre'); opening = false; }, MORPH_GUARD_MS);
    vt.finished.finally(() => { clearTimeout(guard); sheet.style.viewTransitionName = ''; raiz.classList.remove('morph-abre'); opening = false; });
  }
  let closing = false;
  const FECHA_CONTEUDO_MS = 80;
  function close() {
    if (!dlg.open || closing) return;
    const sheet = dlg.querySelector('.pedido-sheet');
    if (!canMorph()) { if (opener) opener.style.visibility = ''; dlg.close(); return; }
    // o conteúdo da folha some primeiro: só a forma vazia volta para o botão, sem texto por cima de texto
    closing = true;
    dlg.classList.add('is-fechando');
    setTimeout(() => morphClose(sheet), FECHA_CONTEUDO_MS);
  }
  function morphClose(sheet) {
    if (!dlg.open) { dlg.classList.remove('is-fechando'); closing = false; return; } // fechou por outro caminho no meio
    raiz.classList.add('morph-fecha');
    marcaCantos(sheet);
    sheet.style.viewTransitionName = MORPH;
    let closed = false;
    const closeOnce = () => { if (closed) return; closed = true; sheet.style.viewTransitionName = ''; if (opener) { opener.style.visibility = ''; opener.style.viewTransitionName = MORPH; } dlg.close(); dlg.classList.remove('is-fechando'); closing = false; };
    const vt = document.startViewTransition(closeOnce);
    vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {}); // transição pulada não é erro
    const guard = setTimeout(() => { if (closed) return; vt.skipTransition(); closeOnce(); if (opener) opener.style.viewTransitionName = ''; raiz.classList.remove('morph-fecha'); }, MORPH_GUARD_MS);
    vt.finished.finally(() => { clearTimeout(guard); if (opener) opener.style.viewTransitionName = ''; raiz.classList.remove('morph-fecha'); });
  }
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); // Esc também volta para o botão

  dlg.querySelector('.pedido-close').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // toque fora da folha fecha
  dlg.addEventListener('close', () => { dlg.classList.remove('is-fechando'); closing = false; if (opener) opener.style.visibility = ''; if (opener && opener.focus) opener.focus({ preventScroll: true }); });

  if (typeof dlg.showModal === 'function') {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-pedido]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      open(a.dataset.pedido, a);
    });
  }

  /* ---------- botão do topo: some enquanto o botão principal da tela está visível ---------- */
  function watchPrimary() {
    const headerBtn = document.querySelector('header [data-pedido]');
    const primaries = document.querySelectorAll('[data-pedido-primary]');
    if (!headerBtn || !primaries.length || !('IntersectionObserver' in window)) return;
    const quieta = (quiet) => {
      headerBtn.classList.toggle('is-quiet', quiet);
      headerBtn.tabIndex = quiet ? -1 : 0;
      headerBtn.setAttribute('aria-hidden', String(quiet));
    };
    // o botão principal que já passou por baixo do topo conta como fora da tela
    const topo = headerBtn.closest('header').offsetHeight;
    // já começa no estado certo e sem transição: senão o botão do topo aparece e some a cada carregamento
    const naTela = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > topo && r.top < window.innerHeight; };
    if (Array.from(primaries).some(naTela)) {
      headerBtn.style.transition = 'none';
      quieta(true);
      void headerBtn.offsetWidth;
      headerBtn.style.transition = '';
    }
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? seen.add(en.target) : seen.delete(en.target)));
      quieta(seen.size > 0);
    }, { rootMargin: -topo + 'px 0px 0px 0px' });
    primaries.forEach((p) => io.observe(p));
  }
  function syncLinks() {
    document.querySelectorAll('a[data-pedido]').forEach((a) => {
      if (!/^https:\/\/wa\.me\//.test(a.href)) return;
      a.href = 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(firstLine(OFFERS[a.dataset.pedido]));
      a.target = '_blank';
      a.rel = 'noopener';
    });
  }
  function init() { syncLinks(); }
  watchPrimary(); // o topo e os botões principais já existem: o script fica no fim do body em todas as páginas
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.Pedido = {
    open,
    prefill,
    register(id, offer) { OFFERS[id] = offer; }
  };
})();
