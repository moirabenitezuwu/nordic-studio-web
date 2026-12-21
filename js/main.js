/* Nordic Studio · interacciones del prototipo de Figma */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const esMobile = () => matchMedia('(max-width: 720px)').matches;
  const guardado = {
    get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } },
  };

  /* ---------- Toast ---------- */
  const toast = $('#toast');
  let toastTimer;
  function avisar(texto) {
    if (!toast) return;
    toast.querySelector('span').textContent = texto;
    toast.dataset.show = 'true';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.dataset.show = 'false'), 3200);
  }
  $$('[data-toast]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); avisar(el.dataset.toast); }));

  /* ---------- Menú mobile ---------- */
  const drawer = $('#drawer');
  const burger = $('.header__burger');
  function cerrarDrawer() { drawer.dataset.open = 'false'; burger?.setAttribute('aria-expanded', 'false'); burger?.focus(); }
  burger?.addEventListener('click', () => {
    drawer.dataset.open = 'true'; burger.setAttribute('aria-expanded', 'true');
    $('a, button', drawer.querySelector('.drawer__panel'))?.focus();
  });
  $$('[data-cerrar-drawer]').forEach(b => b.addEventListener('click', cerrarDrawer));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer?.dataset.open === 'true') cerrarDrawer(); });

  /* ---------- Buscador ---------- */
  const buscador = $('#buscador');
  $$('[data-abrir-buscador]').forEach(b => b.addEventListener('click', () => {
    if (drawer?.dataset.open === 'true') drawer.dataset.open = 'false';
    buscador.showModal(); $('input', buscador).focus();
  }));
  buscador?.addEventListener('click', e => { if (e.target === buscador) buscador.close(); });

  /* ---------- Favoritos (se recuerdan en este navegador) ---------- */
  const favs = new Set(JSON.parse(guardado.get('ns-favs', '[]')));
  $$('[data-fav]').forEach(b => {
    const id = b.dataset.fav;
    b.setAttribute('aria-pressed', favs.has(id) ? 'true' : 'false');
    b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const on = b.getAttribute('aria-pressed') !== 'true';
      $$(`[data-fav="${id}"]`).forEach(x => x.setAttribute('aria-pressed', String(on)));
      on ? favs.add(id) : favs.delete(id);
      guardado.set('ns-favs', JSON.stringify([...favs]));
      avisar(on ? `Guardaste ${b.dataset.nombre} en favoritos` : `Quitaste ${b.dataset.nombre} de favoritos`);
    });
  });

  /* ---------- Grupos de opción única (swatches y chips) ---------- */
  $$('[role="radiogroup"]').forEach(grupo => {
    const opciones = $$('[role="radio"]', grupo);
    const salida = grupo.dataset.salida ? $(grupo.dataset.salida) : null;
    function elegir(op, foco) {
      opciones.forEach(o => { const on = o === op; o.setAttribute('aria-checked', String(on)); o.tabIndex = on ? 0 : -1; });
      if (salida) salida.textContent = op.dataset.valor;
      if (foco) op.focus();
    }
    opciones.forEach((op, i) => {
      op.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); elegir(op); });
      op.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); elegir(opciones[(i + d + opciones.length) % opciones.length], true); }
      });
    });
  });

  /* ---------- Card Producto: estado Pressed (While pressing · 150 ms) ---------- */
  $$('.card').forEach(card => {
    const quitar = () => card.classList.remove('is-pressed');
    card.addEventListener('pointerdown', e => {
      if (e.target.closest('.fav, .swatch')) return;
      card.classList.add('is-pressed');
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => card.addEventListener(t, () => setTimeout(quitar, 150)));
    window.addEventListener('pageshow', quitar);
  });

  /* ---------- Catálogo: filtros, orden y búsqueda ---------- */
  const grilla = $('#grilla-catalogo');
  if (grilla) {
    const cards = $$('.card', grilla);
    const chips = $$('.chip-filtro', $('.filtros__chips'));
    const contador = $('#contador');
    const orden = $('#orden');
    const vacio = $('#vacio');
    const params = new URLSearchParams(location.search);
    let cat = params.get('cat') || 'Todos';
    let q = (params.get('q') || '').trim();
    const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    function aplicar() {
      chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.cat === cat)));
      let n = 0;
      cards.forEach(c => {
        const okCat = cat === 'Todos' || c.dataset.cat === cat;
        const okQ = !q || norm(c.dataset.buscar).includes(norm(q));
        c.hidden = !(okCat && okQ); if (!c.hidden) n++;
      });
      const crit = orden.value;
      const lista = [...cards].sort((a, b) => {
        if (crit === 'menor') return a.dataset.precio - b.dataset.precio;
        if (crit === 'mayor') return b.dataset.precio - a.dataset.precio;
        if (crit === 'nuevos') return (b.dataset.nuevo - a.dataset.nuevo) || (a.dataset.i - b.dataset.i);
        return a.dataset.i - b.dataset.i;
      });
      lista.forEach(c => grilla.insertBefore(c, vacio));
      contador.textContent = `${n} ${n === 1 ? 'producto' : 'productos'}${q ? ` para “${q}”` : ''}`;
      vacio.hidden = n > 0;
      const url = new URL(location);
      cat === 'Todos' ? url.searchParams.delete('cat') : url.searchParams.set('cat', cat);
      q ? url.searchParams.set('q', q) : url.searchParams.delete('q');
      history.replaceState(null, '', url);
    }
    chips.forEach(c => c.addEventListener('click', () => { cat = c.dataset.cat; aplicar(); }));
    orden.addEventListener('change', aplicar);
    $('#limpiar')?.addEventListener('click', () => { cat = 'Todos'; q = ''; aplicar(); chips[0].focus(); });
    aplicar();
    if (params.has('cat') || params.has('q')) $('#catalogo').scrollIntoView();
  }

  /* ---------- Reseñas: Ver más / Ver menos ---------- */
  $$('.ver-mas').forEach(b => b.addEventListener('click', () => {
    const r = b.closest('.resena');
    const abierta = r.dataset.open === 'true';
    r.dataset.open = String(!abierta);
    b.setAttribute('aria-expanded', String(!abierta));
    b.querySelector('span').textContent = abierta ? 'Ver más' : 'Ver menos';
  }));

  /* ---------- Reseñas: carrusel por páginas ---------- */
  $$('.comentarios').forEach(sec => {
    const paginas = $$('.grilla-resenas', sec);
    const puntos = $$('.paginacion button', sec);
    const [prev, next] = $$('.carrusel-ctrl button', sec);
    let actual = 0;
    const pista = paginas[0]?.parentElement;
    const tarjetas = $$('.resena', sec);
    const porPagina = 4;
    function marcar(i) { puntos.forEach((p, j) => p.setAttribute('aria-current', String(j === i))); }
    pista?.addEventListener('scroll', () => {
      if (!esMobile()) return;
      const paso = tarjetas[1] ? tarjetas[1].offsetLeft - tarjetas[0].offsetLeft : 1;
      const n = Math.round(pista.scrollLeft / paso);
      const fin = pista.scrollLeft + pista.clientWidth >= pista.scrollWidth - 4;
      marcar(fin ? puntos.length - 1 : Math.min(puntos.length - 1, Math.floor(n / porPagina)));
    }, { passive: true });
    function ir(i) {
      i = (i + paginas.length) % paginas.length;
      if (esMobile()) {
        const t = tarjetas[i * porPagina];
        if (t) pista.scrollTo({ left: t.offsetLeft - tarjetas[0].offsetLeft, behavior: 'smooth' });
        actual = i; marcar(i); return;
      }
      if (i === actual) return;
      const sale = paginas[actual], entra = paginas[i];
      sale.classList.add('is-out');
      setTimeout(() => {
        sale.hidden = true; entra.hidden = false; entra.classList.add('is-out');
        requestAnimationFrame(() => requestAnimationFrame(() => entra.classList.remove('is-out')));
        sale.classList.remove('is-out');
      }, 200);
      puntos.forEach((p, j) => p.setAttribute('aria-current', String(j === i)));
      actual = i;
      $('[aria-live]', sec).textContent = `Página ${i + 1} de ${paginas.length}`;
    }
    prev?.addEventListener('click', () => ir(actual - 1));
    next?.addEventListener('click', () => ir(actual + 1));
    puntos.forEach((p, j) => p.addEventListener('click', () => ir(j)));
  });

  /* ---------- Newsletter ---------- */
  const nl = $('#newsletter');
  nl?.addEventListener('submit', e => {
    e.preventDefault();
    const input = $('input', nl), msg = $('.newsletter__msg', nl);
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
    input.closest('.input').dataset.error = String(!ok);
    input.setAttribute('aria-invalid', String(!ok));
    msg.dataset.tipo = ok ? 'ok' : 'error';
    msg.textContent = ok ? `Listo. Te enviamos el código del 10 % a ${input.value.trim()}.` : 'Ingresá un email válido, por ejemplo nombre@correo.com';
    if (ok) nl.reset(); else input.focus();
  });

  /* ---------- Perfil: galería ---------- */
  const galeria = $('.galeria');
  if (galeria) {
    const principal = $('.galeria__principal > img', galeria);
    const minis = $$('.miniatura', galeria);
    const contador = $('.galeria__contador', galeria);
    const fotos = minis.map(m => ({ src: m.dataset.src, alt: m.dataset.alt }));
    let idx = 0;
    function mostrar(i) {
      idx = i;
      principal.classList.add('is-out');
      setTimeout(() => {
        principal.src = fotos[i].src; principal.alt = fotos[i].alt;
        principal.classList.remove('is-out');
      }, 150);
      minis.forEach((m, j) => m.setAttribute('aria-current', String(j === i)));
      contador.textContent = `${i + 1} / ${minis.length}`;
      $$('.galeria__puntos button', galeria).forEach((p, j) => p.setAttribute('aria-current', String(j === i)));
    }
    $$('.galeria__puntos button', galeria).forEach((p, j) => p.addEventListener('click', () => mostrar(j)));
    // Deslizar la foto con el dedo (mobile)
    let x0 = null;
    const marco = $('.galeria__principal', galeria);
    marco.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    marco.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) mostrar((idx + (dx < 0 ? 1 : -1) + fotos.length) % fotos.length);
    });
    minis.forEach((m, i) => m.addEventListener('click', () => mostrar(i)));
    $('.galeria__ar', galeria).addEventListener('click', () => mostrar(idx === fotos.length - 1 ? 0 : fotos.length - 1));
    const lb = $('#lightbox');
    $('.galeria__zoom', galeria).addEventListener('click', () => {
      const img = $('img', lb); img.src = fotos[idx].src; img.alt = fotos[idx].alt; lb.showModal();
    });
    lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.lightbox__cerrar')) lb.close(); });
  }

  /* ---------- Perfil: cantidad y compra ---------- */
  const cant = $('.cantidad');
  if (cant) {
    const out = $('output', cant);
    const [menos, mas] = $$('button', cant);
    let n = 1;
    const pintar = () => { out.textContent = n; menos.disabled = n <= 1; mas.disabled = n >= 10; };
    menos.addEventListener('click', () => { n = Math.max(1, n - 1); pintar(); });
    mas.addEventListener('click', () => { n = Math.min(10, n + 1); pintar(); });
    pintar();
    const barra = $('#barra-compra');
    const agregarBtn = $('#agregar');
    if (barra && 'IntersectionObserver' in window) {
      const obs = new IntersectionObserver(([en]) => {
        const mostrarBarra = !en.isIntersecting && en.boundingClientRect.top < 0;
        barra.dataset.show = String(mostrarBarra);
        barra.setAttribute('aria-hidden', String(!mostrarBarra));
        $('button', barra).tabIndex = mostrarBarra ? 0 : -1;
      });
      obs.observe(agregarBtn);
      $('[data-agregar]', barra).addEventListener('click', () => agregarBtn.click());
    }
    agregarBtn.addEventListener('click', () => {
      const madera = $('#val-madera').textContent, tapizado = $('#val-tapizado').textContent;
      const total = Number(guardado.get('ns-carrito', 0)) + n;
      guardado.set('ns-carrito', total);
      pintarBadge();
      avisar(`Agregaste ${n} × Silla Ergonómica Eco (${madera}, ${tapizado}) al carrito`);
    });
  }
  function pintarBadge() {
    const b = $('.badge'); if (!b) return;
    const t = Number(guardado.get('ns-carrito', 0));
    b.textContent = t; b.hidden = t === 0;
  }
  pintarBadge();

  /* ---------- Perfil: código postal ---------- */
  const cpBtn = $('#cp-btn');
  cpBtn?.addEventListener('click', e => {
    e.preventDefault();
    const cp = $('#cp');
    const abierto = cp.dataset.open === 'true';
    cp.dataset.open = String(!abierto); cpBtn.setAttribute('aria-expanded', String(!abierto));
    if (!abierto) setTimeout(() => $('input', cp).focus(), 230);
  });
  $('#cp form')?.addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#cp input').value.trim().toUpperCase();
    const out = $('#cp output');
    if (/^([A-Z]?\d{4}[A-Z]{0,3})$/.test(v)) {
      out.style.color = '';
      out.textContent = `Envío gratis a ${v}: llega entre 3 y 7 días hábiles.`;
    } else {
      out.style.color = '#b3261e';
      out.textContent = 'Ingresá un código postal de 4 dígitos, por ejemplo 1414.';
    }
  });

  /* ---------- Acordeón ---------- */
  $$('.acordeon__btn').forEach(b => b.addEventListener('click', () => {
    const a = b.closest('.acordeon');
    const abierto = a.dataset.open === 'true';
    a.dataset.open = String(!abierto); b.setAttribute('aria-expanded', String(!abierto));
  }));
  if (location.hash) {
    const a = document.getElementById(location.hash.slice(1));
    if (a?.classList.contains('acordeon')) { a.dataset.open = 'true'; $('.acordeon__btn', a).setAttribute('aria-expanded', 'true'); }
  }

  /* ---------- Chips de filtro de reseñas (selección múltiple) ---------- */
  $$('[data-toggle]').forEach(c => c.addEventListener('click', () => c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'))));
})();
