# CSS del catálogo público rediseñado al boceto del cliente (noche, crema, Playfair con cursiva dorada) y piezas nuevas del panel.
CAT_CSS = r'''/* ---------- Catálogo público ---------- */
html:has(.top){scroll-padding-top:76px}
html{touch-action:manipulation}
/* Lo que escribe el negocio o el visitante (nombres, descripciones, links, la búsqueda): una palabra o un link larguísimo
   se parte en vez de ensanchar la hoja o la tarjeta («anywhere» también achica el ancho mínimo de las grillas). */
.hero,.pc-body,.sheet,.plan-txt,.band-in,.v-in,.no-hits,.how,.na-box,.foot,#toast{overflow-wrap:anywhere}
/* !important a propósito: una sola regla cubre los 42 campos del catálogo y del panel, cada uno con su propio tamaño */
@media (pointer:coarse){input:not([type=checkbox],[type=radio],[type=range]),select,textarea{font-size:16px!important}}
/* Con el dedo, zona táctil de unos 44 px sin cambiar cómo se ven: un ::after invisible más grande que el botón. */
@media (pointer:coarse){
.btn{min-height:44px}
.qty button,.crumbs a,.see-all,.v-link,.foot-legal button,.cat-chip,.fchip,.orden-btn,.icon-btn,.cart-btn{position:relative}
.heart::after,.qty button::after,.crumbs a::after,.see-all::after,.v-link::after,.foot-legal button::after,.cat-chip::after,.fchip::after,.orden-btn::after,.icon-btn::after,.cart-btn::after,.sheet-close::after{content:"";position:absolute;inset:-4px}
.orden-btn::after{inset:-12px -6px}
.qty button::after{inset:-4px -5px}
.qty.paso button::after{inset:0 -6px}
.crumbs a::after,.see-all::after,.v-link::after,.foot-legal button::after{inset:-13px -6px}
}
/* Las piezas base son del panel (tinta zinc): en la tienda toman los tonos cálidos. «No disponible» es de Agorá y no cambia. */
.store,.cat-sheet,#toast{--ink:var(--c-ink);--ink-2:var(--c-ink-2);--muted:var(--c-muted);--faint:var(--c-muted);--line:var(--c-line);--line-2:var(--c-line);--wash:var(--sand)}
.store ::placeholder,.cat-sheet ::placeholder{color:var(--c-muted);opacity:1}
/* La «x» para borrar lo escrito, en la tinta de la tienda y del tamaño de un dedo. */
.store [type=search]::-webkit-search-cancel-button,.cat-sheet [type=search]::-webkit-search-cancel-button{-webkit-appearance:none;flex:none;width:32px;height:32px;background:var(--c-muted);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E") center/18px no-repeat;cursor:pointer}
/* Con el campo vacío no reserva su lugar: cortaba «Busca una categoría». */
.store [type=search]:placeholder-shown::-webkit-search-cancel-button,.cat-sheet [type=search]:placeholder-shown::-webkit-search-cancel-button{display:none}
.store{overflow-x:clip;--grain:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .32 0 0 0 0 .18 0 0 0 .16 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");min-height:100vh;background:var(--cream);color:var(--c-ink);caret-color:var(--brand)}
/* Con poco contenido (negocio sin productos) el pie queda abajo y no flotando a media pantalla. */
.store{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh}
.store>main{flex:1 0 auto}
.store ::selection,.cat-sheet ::selection{background:color-mix(in srgb,var(--accent) 45%,transparent)}
.store :focus-visible,.cat-sheet :focus-visible{outline-color:var(--brand)}
.top :focus-visible,.hero :focus-visible,.sellos :focus-visible,.band :focus-visible,.cat-hero :focus-visible,.foot :focus-visible,.help-card :focus-visible{outline-color:var(--accent)}
.btn-brand{border-color:var(--brand);background:var(--brand);color:#fff}
.btn-brand:hover{background:var(--brand);filter:brightness(1.18)}
.eyebrow{margin-bottom:14px;color:var(--accent);font-size:11.5px;font-weight:600;letter-spacing:.3em;text-transform:uppercase}

/* Encabezado */
.top{position:fixed;inset:0 0 auto;z-index:40;color:#fff;transition:background-color .3s,box-shadow .3s}
.top.solid{background:rgba(21,18,13,.94);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 1px 0 rgba(255,255,255,.07)}
.top-in{display:flex;align-items:center;gap:10px;max-width:1240px;height:68px;margin:0 auto;padding:0 12px}
.brandlink{display:flex;flex:1;align-items:center;justify-content:center;gap:9px;min-width:0;color:#fff;text-decoration:none}
.brandlink .logo{width:44px;height:44px;border-radius:50%;font-size:15px}
.brandlink .logo.has-img{padding:3px;background:#fff} /* el emblema entra completo en el círculo */
.bn{display:grid;min-width:0;line-height:1}
.bn small{overflow:hidden;font:600 12.5px/1.15 var(--serif);white-space:nowrap;text-overflow:ellipsis}
.bn b{overflow:hidden;margin-bottom:-.16em;padding-bottom:.16em;font:700 23px/1 var(--serif);letter-spacing:-.01em;white-space:nowrap;text-overflow:ellipsis}
.bn i{display:none;margin-top:2px;overflow:hidden;color:#D8CEBF;font:600 10px/1.35 var(--font);font-style:normal;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap}
.icon-btn{display:grid;place-items:center;flex:none;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;transition:background-color .15s}
.icon-btn:hover{background:rgba(255,255,255,.2)}
.find-btn{display:none}
.nav{display:none}
.cart-btn{display:flex;flex:none;align-items:center;gap:10px;padding:0;border:0;background:none;color:#fff;text-align:left}
.cart-ic{position:relative;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:rgba(255,255,255,.1)}
.cart-btn:hover .cart-ic{background:rgba(255,255,255,.2)}
.cart-n{position:absolute;top:-3px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--price);color:#fff;font-size:12px;font-weight:700;line-height:20px;text-align:center;box-shadow:0 0 0 2px var(--night)}
.cart-txt{display:none;line-height:1.15}
.cart-txt small{display:block;color:#D8CEBF;font-size:13px}
.cart-txt b{font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
/* En el celular, con productos y precios visibles, Mi pedido muestra el total en una píldora. */
@media(max-width:959px){
.cart-btn.con-total{gap:4px;height:44px;padding:0 14px 0 2px;border-radius:999px;background:rgba(255,255,255,.1);transition:background-color .15s}
.cart-btn.con-total:hover{background:rgba(255,255,255,.2)}
.cart-btn.con-total .cart-ic,.cart-btn.con-total:hover .cart-ic{width:36px;background:none}
.cart-btn.con-total .cart-txt{display:block}
.cart-btn.con-total .cart-txt small{display:none}
.cart-btn.con-total .cart-txt b{font-size:15px}
}
.bump{animation:bump .2s var(--ease)}
@keyframes bump{25%{transform:scale(1.22)}}

/* Portada */
.hero{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-end;padding:104px 20px 34px;overflow:hidden;background:var(--night);color:#fff}
.hero > img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;object-position:16% 45%;animation:settle .65s var(--ease) both}
.hero::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(21,18,13,.8) 0%,rgba(21,18,13,.62) 24%,rgba(21,18,13,.88) 50%,var(--night) 92%)}
.hero h1{font:600 clamp(40px,11.4vw,50px)/1.04 var(--serif);letter-spacing:-.015em;animation:lift .5s var(--ease) both}
/* Sin titular propio va el nombre del negocio, que puede tener 120 letras: más chico para que no ocupe toda la portada. */
.hero h1.largo{font-size:clamp(26px,7.4vw,32px);line-height:1.1}
.hero h1 em{display:block;color:var(--accent);font-style:italic;animation:lift .5s .1s var(--ease) both}
.hero-sub{max-width:34ch;margin-top:14px;color:#ECE4D6;font-size:16px;line-height:1.5;text-wrap:pretty}
.hero-find{display:flex;align-items:center;height:50px;margin-top:22px;overflow:hidden;border-radius:10px;background:var(--paper);color:var(--c-ink)}
.hero-find:focus-within{box-shadow:0 0 0 3px var(--accent)}
.hero-find input{flex:1;min-width:0;height:100%;padding:0 4px 0 16px;border:0;background:none;outline:none}
.hero-find button{display:grid;place-items:center;flex:none;width:48px;height:100%;border:0;background:none;color:var(--c-ink-2)}
.hero-cta{display:inline-flex;align-items:center;gap:12px;min-height:52px;padding:0 24px;border-radius:8px;background:var(--accent);color:var(--on-accent);font-weight:700;text-decoration:none;transition:filter .15s}
.hero-cta:hover{filter:brightness(1.07)}
.hero-cta svg{transition:transform .25s var(--ease)}
.hero-cta:hover svg{transform:translateX(4px)}
.hero .hero-cta,.hero-note,.stamp,.sellos{display:none}
@keyframes settle{from{transform:scale(1.08)}}
@keyframes lift{from{transform:translateY(16px)}}

/* Mostrador crema */
.counter{position:relative;background:var(--cream) var(--grain)}
/* El tono medio de la crema con su grano: con la crema lisa, la ola se veía como una franja más clara que su sección. */
.wave{position:absolute;left:0;right:0;top:-26px;display:block;width:100%;height:27px;fill:#F2EADD;pointer-events:none}
.circles{display:flex;gap:14px;padding:22px 16px 4px;overflow-x:auto;scrollbar-width:none}
.circles::-webkit-scrollbar,.plan-rail::-webkit-scrollbar,.prow::-webkit-scrollbar{display:none}
.circle{display:grid;flex:none;justify-items:center;gap:7px;width:72px;color:var(--c-ink);font-size:12.5px;font-weight:600;line-height:1.2;text-align:center;text-decoration:none}
.circle .ph{width:64px;height:64px;border-radius:50%;box-shadow:0 2px 8px -2px rgba(33,28,22,.35)}
.circle-all .ph{display:grid;place-items:center;background:var(--sand)}
.circle-all svg{width:24px;height:24px}
.circle-all span:last-child{font-weight:700}
/* La luz nace dentro de la sección y se apaga antes de sus bordes: pegada al borde dejaba una costura recta. Abajo, lugar para la ola. */
.planes{position:relative;padding:30px 0 36px;background:radial-gradient(70% 30% at 50% 30%,rgba(255,252,245,.75),rgba(255,252,245,0))}
.side-note,.deco{display:none}
.sec-title{padding:0 16px;font:700 30px/1.1 var(--serif);letter-spacing:-.01em;text-align:center}
.sec-sub{margin-top:8px;padding:0 16px;color:var(--c-ink-2);text-align:center;text-wrap:balance}
.plan-rail{display:flex;gap:12px;padding:20px 16px 8px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding-inline:16px;scrollbar-width:none}
.plan{display:grid;flex:none;grid-template-columns:42% minmax(0,1fr);width:min(310px,82vw);min-height:150px;overflow:hidden;border-radius:16px;background:var(--sand);color:inherit;text-decoration:none;background-image:linear-gradient(135deg,rgba(255,255,255,.45),rgba(255,255,255,0) 60%);box-shadow:0 0 0 1px rgba(33,28,22,.04),0 14px 26px -20px rgba(70,45,20,.5);scroll-snap-align:start;transition:transform .3s var(--ease),box-shadow .3s}
.plan > img,.plan > .ph-none{width:100%;height:100%;object-fit:cover}
.plan-txt{position:relative;display:grid;align-content:start;gap:6px;padding:16px 14px 56px}
.plan-txt b{font:700 20px/1.12 var(--serif);letter-spacing:-.01em}
.plan-desc{color:var(--c-ink-2);font-size:13px;line-height:1.4}
.plan-go{position:absolute;right:12px;bottom:12px;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--accent);color:var(--on-accent);transition:transform .3s var(--ease)}
.plan-go svg{width:18px;height:18px}
.plan:hover{box-shadow:0 0 0 1px rgba(33,28,22,.04),0 22px 36px -20px rgba(70,45,20,.6);transform:translateY(-3px)}
.plan:hover .plan-go{transform:translateX(4px)}
.favs{padding:30px 0 28px}
.favs-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 16px}
.script{font:700 24px/1.1 var(--serif);letter-spacing:-.01em} /* en el celular el boceto usa la serif */
.favs-act{display:flex;align-items:center;gap:8px}
.see-all{display:inline-flex;align-items:center;gap:6px;color:var(--c-ink);font-size:14px;font-weight:600;text-decoration:none}
.see-all:hover{text-decoration:underline;text-underline-offset:3px}
.see-all svg{width:17px;height:17px}
.rail-btn,.sa-pc,.favs-cats{display:none}
.prow{display:flex;gap:12px;padding:16px 16px 8px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding-inline:16px;scrollbar-width:none}
.prow .pc{flex:none;width:calc((100vw - 44px)/2);scroll-snap-align:start}

/* Tarjeta de producto */
.pc{position:relative;display:flex;flex-direction:column;min-width:0;overflow:hidden;border-radius:14px;background:var(--paper);box-shadow:0 0 0 1px rgba(33,28,22,.05),0 1px 2px rgba(33,28,22,.06),0 14px 28px -18px rgba(70,45,20,.45);transition:transform .25s var(--ease),box-shadow .25s var(--ease)}
@media(hover:hover){.pc:hover{box-shadow:0 0 0 1px rgba(33,28,22,.05),0 2px 4px rgba(33,28,22,.06),0 26px 40px -22px rgba(70,45,20,.55);transform:translateY(-4px)}}
.pc-hit{display:flex;flex:1;flex-direction:column;padding:0;border:0;background:none;color:inherit;text-align:left}
/* El foco rodea la tarjeta: adentro, su borde redondeado recortaba el anillo y solo se veía una raya. */
.pc:has(.pc-hit:focus-visible){outline:2px solid var(--brand);outline-offset:2px}
.pc:has(.pc-hit:focus-visible) .pc-hit{outline:none} /* con :has(): un navegador sin él conserva el anillo de siempre */
.pc .ph{width:100%;aspect-ratio:1;background:var(--sand)}
.pc .ph img{transition:transform .6s var(--ease)}
.pc-hit:hover .ph img{transform:scale(1.04)}
.pc-badge{position:absolute;top:10px;left:10px;z-index:1;pointer-events:none}
.heart{position:absolute;top:8px;right:8px;z-index:1;display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:rgba(255,253,248,.9);color:var(--c-ink);box-shadow:0 3px 10px -3px rgba(33,28,22,.45)}
.heart svg{width:20px;height:20px;stroke-width:1.7;transition:transform .2s var(--ease)}
.heart:active svg{transform:scale(.85)}
.heart[aria-pressed=true]{color:var(--price)}
.heart[aria-pressed=true] svg{fill:currentColor}
.pc-body{display:grid;flex:1;grid-template-rows:auto auto 1fr;gap:4px;padding:12px 12px 0}
.pc-name{display:-webkit-box;overflow:hidden;font-size:15px;font-weight:700;line-height:1.25;-webkit-box-orient:vertical;-webkit-line-clamp:3} /* el nombre completo va en la ficha */
.pc-desc{display:-webkit-box;overflow:hidden;color:var(--c-muted);font-size:13px;line-height:1.4;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pc-foot{display:grid;justify-items:start;align-self:end;gap:6px;padding-top:8px}
.price{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 7px;color:var(--price);font-size:18px;font-weight:800;letter-spacing:-.01em}
.price s{color:var(--c-muted);font-size:13px;font-weight:500}
.price small{color:var(--c-muted);font-size:12.5px;font-weight:500}
.price.ask{color:var(--c-ink-2);font-size:14px;font-weight:600}
.pres{max-width:100%;padding:4px 9px;overflow:hidden;border-radius:7px;background:#EFE9DF;color:var(--c-ink-2);font-size:12px;white-space:nowrap;text-overflow:ellipsis}
.prow .pc-desc,.prow .pres{display:none} /* tarjeta corta del boceto en el celular */
.buy{display:flex;align-items:center;gap:8px;padding:12px}
.qty{display:flex;flex:1;align-items:center;min-width:0;height:40px;border:1px solid var(--c-line);border-radius:10px;background:#fff}
.qty button{display:grid;place-items:center;flex:none;width:34px;height:100%;padding:0;border:0;background:none;color:var(--c-ink)}
.qty button svg{width:16px;height:16px}
.qty button:disabled,.qty button[aria-disabled=true]{color:#BFB5A7;cursor:default}
.qty output{flex:1;font-weight:700;text-align:center;font-variant-numeric:tabular-nums}
/* La cantidad de la hoja de producto también se escribe (teclado numérico). */
.qty input{flex:1;min-width:0;height:100%;padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:700;text-align:center;font-variant-numeric:tabular-nums}
.qty input:focus{outline:none}
.qty:has(input:focus){border-color:var(--brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 18%,transparent)}
/* Tarjeta: un solo botón, «Agregar»; ya en el pedido, en su lugar el − n + del pedido, del mismo color. */
.add{display:flex;flex:1;align-items:center;justify-content:center;gap:7px;height:44px;padding:0 10px;border:0;border-radius:10px;background:var(--brand);color:#fff;font-size:14px;font-weight:700;transition:filter .15s,transform .15s}
.add:hover{filter:brightness(1.2)}
.add:active{transform:scale(.96)}
.add svg{flex:none;width:18px;height:18px}
.qty.paso{height:44px;border-color:var(--brand);background:var(--brand);color:#fff}
.qty.paso button{width:32px;color:#fff} /* angostos a la vista para que «en el pedido» quepa a 360 px; con el dedo, el ::after los agranda */
.qty.paso button:disabled{color:rgba(255,255,255,.45)}
.qty.paso output{display:grid;justify-items:center;font-size:15px;font-weight:800;line-height:1.05}
.qty.paso small{font-size:11px;font-weight:600;white-space:nowrap}
@media (max-width:349px){.qty.paso small{display:none}} /* la tarjeta ya no lo alcanza: queda el número */
.ask-wa{flex:1;min-height:40px;border-color:var(--c-line);color:var(--c-ink)}
.soon{color:var(--c-muted);font-size:13px}
.pc.out .ph img{filter:grayscale(1);opacity:.6}
.tagb{display:inline-flex;align-items:center;height:25px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap}
.tagb.best{background:#ECB85F;color:#3A2706}
.tagb.promo{background:#F6DF5E;color:#3A3000}
.tagb.new{background:#C9EBDC;color:#0F3D2A}
.tagb.out{background:var(--c-ink);color:#fff}

/* Franja y contacto */
.band{position:relative;isolation:isolate;display:flex;align-items:flex-end;min-height:440px;padding:64px 20px 34px;overflow:hidden;background:var(--night);color:#fff}
.band > img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}
.band::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(21,18,13,.05) 22%,rgba(21,18,13,.88) 76%)}
.band .wave{top:-1px;transform:scaleY(-1)}
.band-tag{position:absolute;top:58px;right:18px;padding:10px 16px 12px;border-radius:3px;background:#F3E9D6;color:var(--c-ink);font:400 26px/1.05 var(--script);box-shadow:0 10px 22px -10px rgba(0,0,0,.6);transform:rotate(7deg)}
.band-in{display:grid;justify-items:start;gap:12px;width:100%;max-width:1240px;margin:0 auto}
.band h2{font:600 44px/1.02 var(--serif);letter-spacing:-.015em}
.band-in p{max-width:36ch;color:#ECE4D6}
.visit{position:relative;padding:34px 16px 52px;background:radial-gradient(60% 34% at 50% 34%,rgba(255,252,245,.8),rgba(255,252,245,0)),var(--cream) var(--grain);scroll-margin-top:64px}
.v-in{display:grid;justify-items:center;max-width:1040px;margin:0 auto;text-align:center}
.v-shop{width:230px;height:auto;color:color-mix(in srgb,var(--accent) 52%,#3A2706)}
.visit-note{margin-top:14px;color:color-mix(in srgb,var(--accent) 58%,#3A2706);font:400 30px/1.05 var(--script);transform:rotate(-4deg)}
.v-in h2{margin-top:6px;font:600 40px/1.04 var(--serif);letter-spacing:-.015em}
.v-in h2.largo{font-size:clamp(28px,8vw,34px);line-height:1.1}
.v-in h2 em{color:color-mix(in srgb,var(--accent) 58%,#3A2706);font-style:italic}
.v-sub{max-width:40ch;margin-top:12px;text-wrap:balance;color:var(--c-ink-2);font-size:16px;line-height:1.5}
/* 170 px: cada tarjeta deja lugar al número completo («+57 316 321 8276»); si no caben dos, van una debajo de otra.
   min-width:0: sin él la grilla pedía el ancho de dos columnas y en 360 px se salía de la pantalla. */
.v-was{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;width:100%;min-width:0;max-width:640px;margin-top:24px}
/* El número crece con el ancho del botón, no con el de la pantalla: a 360 px el botón ocupa toda la fila y el número salía en 11 px. */
.v-wa{container-type:inline-size;display:flex;align-items:center;gap:clamp(7px,2vw,14px);min-width:0;min-height:58px;padding:8px clamp(8px,2.4vw,20px) 8px 8px;border-radius:14px;background:var(--brand);color:#fff;text-align:left;text-decoration:none;box-shadow:0 16px 26px -20px rgba(20,30,15,.9);transition:transform .2s var(--ease),filter .15s}
.v-wa:hover{filter:brightness(1.15);transform:translateY(-2px)}
.v-wa-ic{display:grid;place-items:center;flex:none;width:clamp(26px,7vw,44px);height:clamp(26px,7vw,44px);border-radius:50%;background:rgba(255,255,255,.14)}
.v-wa-ic svg{width:clamp(16px,4.4vw,22px);height:clamp(16px,4.4vw,22px)}
.v-wa>span:last-child{min-width:0}
.v-wa small{display:block;color:rgba(255,255,255,.78);font-size:12.5px}
.v-wa b{display:block;overflow:hidden;font-size:clamp(12px,7.7cqi,18px);font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:.01em;white-space:nowrap;text-overflow:ellipsis}
.v-info{display:grid;width:100%;max-width:900px;margin:30px 0 0}
.v-item{display:grid;align-content:start;gap:6px;padding:18px 8px;border-top:1px solid var(--c-line)}
.v-item:first-child{border-top:0}
.v-item dt{color:color-mix(in srgb,var(--accent) 40%,#3A2706);font:italic 600 19px/1.2 var(--serif)}
.v-item dd span{text-wrap:balance}
.v-item dd{display:grid;justify-items:center;gap:8px;margin:0;text-wrap:pretty;color:var(--c-ink-2);font-size:15px;line-height:1.45}
.v-estado{display:inline-flex;align-items:center;gap:7px;color:var(--c-ink);font-size:14px;font-weight:700}
.v-estado::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--c-muted)}
.v-estado.on::before{background:var(--ok);box-shadow:0 0 0 3px var(--ok-soft)}
.v-link{display:inline-flex;align-items:center;gap:6px;color:var(--c-ink);font-size:14px;font-weight:700;text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--accent) 70%,transparent);text-decoration-thickness:2px;text-underline-offset:4px}
.v-link svg{width:15px;height:15px;transition:transform .2s var(--ease)}
.v-link:hover svg{transform:translateX(3px)}
.foot{padding:20px 20px 26px;background:var(--night) var(--grain);color:#B9AE9E;font-size:13px}
.foot-legal{display:grid;justify-items:center;gap:10px;max-width:1240px;margin:0 auto;line-height:1.6;text-align:center}
.foot-made{display:inline-flex;align-items:center;gap:10px;color:#8F8577}
.foot .ec{height:28px;width:auto}
.foot .proto-note{max-width:1240px;margin:14px auto 0;color:#8F8577;font-size:12.5px}
.foot button:not(.btn){padding:0;border:0;background:none;color:#F1E9DC;font-weight:600;text-decoration:underline;text-underline-offset:3px}

/* Página de catálogo */
.cat-hero{position:relative;isolation:isolate;padding:92px 20px 56px;overflow:hidden;background:var(--night);color:#fff}
.cat-hero > img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;opacity:.6}
.cat-hero::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--night) 8%,rgba(21,18,13,.4))}
.cat-hero-in{max-width:1240px;margin:0 auto}
.cat-hero h1{font:600 31px/1.06 var(--serif);letter-spacing:-.015em}
.cat-hero h1 em{color:var(--accent);font-style:italic}
/* En celular la portada del catálogo es una franja: solo el título, sin subtítulo ni miga. */
.cat-hero p:not(.eyebrow){display:none;max-width:40ch;margin-top:12px;color:#ECE4D6}
.cat-wrap{position:relative;max-width:1240px;margin:-32px auto 0;padding:16px 16px 44px;border-radius:24px 24px 0 0;background:var(--cream)}
.crumbs{display:none;align-items:center;gap:8px;color:var(--c-muted);font-size:13px}
.crumbs a{display:inline-flex;align-items:center;gap:4px;color:var(--c-muted);text-decoration:none}
.crumbs a:hover{color:var(--c-ink);text-decoration:underline}
.crumbs svg{width:14px;height:14px}
/* Buscar y filtrar quedan fijos bajo el encabezado al bajar por la lista. La barra arranca 16 px dentro de la
   hoja crema: más arriba, sus esquinas rectas se verían sobre la curva de la hoja. */
.cat-tools{position:sticky;top:68px;z-index:5;display:flex;gap:8px;margin:0 -16px;padding:8px 16px;background:var(--cream)}
html:has(.cat-tools){scroll-padding-top:140px}
.c-search{display:flex;flex:1;min-width:0;grid-column:1/-1;align-items:center;gap:8px;height:48px;padding-left:14px;overflow:hidden;border:1px solid var(--c-line);border-radius:12px;background:#fff;color:var(--c-muted)}
.c-search:focus-within{border-color:var(--brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 18%,transparent)}
.c-search input{flex:1;min-width:0;height:100%;border:0;background:none;outline:none;color:var(--c-ink);text-overflow:ellipsis}
.c-search button{display:none;place-items:center;flex:none;width:52px;height:100%;border:0;background:var(--brand);color:#fff}
.c-select{height:48px;padding:0 34px 0 12px;border:1px solid var(--c-line);border-radius:12px;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none' stroke='%236F655A' stroke-width='2'%3E%3Cpath d='m1 1 5 5 5-5'/%3E%3C/svg%3E") no-repeat right 12px center;font-weight:600;appearance:none}
.filters-btn{flex:none;min-height:48px;border-color:var(--c-line)}
.view-tog,.filters,.c-select{display:none}
/* Pastillas: todo, favoritos y cada categoría a un toque, en una fila que se desliza de lado. */
.cat-chips{position:relative;display:flex;gap:8px;margin:6px -16px 0;padding:4px 16px;overflow-x:auto;scrollbar-width:none}
.cat-chips::-webkit-scrollbar{display:none}
.cat-chip{display:inline-flex;flex:none;align-items:center;gap:6px;height:36px;padding:0 13px;border:1px solid var(--c-line);border-radius:999px;background:var(--paper);color:var(--c-ink);font-size:14px;font-weight:600;white-space:nowrap}
.cat-chip small{color:var(--c-muted);font-size:12.5px;font-weight:500}
.cat-chip svg{width:15px;height:15px;color:var(--price);fill:currentColor}
.cat-chip[aria-pressed=true]{border-color:var(--brand);background:var(--brand);color:#fff}
.cat-chip[aria-pressed=true] small{color:rgba(255,255,255,.78)}
.cat-chip[aria-pressed=true] svg{color:inherit}
.orden-btn{margin-left:auto;padding:0;border:0;background:none;color:var(--c-muted);font-size:14px}
.orden-btn b{color:var(--c-ink);font-weight:600}
.res-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:10px 0 12px}
#rcount{color:var(--c-muted);font-size:14px}
.active-f{display:flex;flex-wrap:wrap;gap:6px;width:100%}
.active-f:empty{display:none}
.fchip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 8px 0 12px;border:1px solid var(--c-line);border-radius:999px;background:var(--paper);color:var(--c-ink);font-size:13px;font-weight:600}
.fchip:hover{border-color:var(--c-ink)}
.fchip svg{width:14px;height:14px}
/* overflow-anchor:none porque, al filtrar, Chrome corría la página para no mover la tarjeta que se ve y el filtro se iba de debajo del dedo. */
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;overflow-anchor:none}
.grid .no-hits{grid-column:1/-1}
/* La lista llega por tandas: «Ver más productos» al final de cada una. */
.tanda{display:grid;justify-items:center;gap:10px;margin-top:22px;color:var(--c-muted);font-size:14px;text-align:center}
.tanda-btn{width:100%;max-width:360px;min-height:48px;font-size:15px;font-weight:700}
.no-hits span{text-wrap:balance}
.no-hits-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.no-hits .btn{margin-top:6px;color:var(--c-ink)}
.as-list{grid-template-columns:minmax(0,1fr)}
.as-list .pc{flex-direction:row;flex-wrap:wrap}
.as-list .pc-hit{flex:1 1 240px;flex-direction:row}
.as-list .pc .ph{flex:none;width:112px;height:auto;aspect-ratio:1}
.as-list .pc-body{padding-bottom:12px}
.as-list .buy{flex:1 1 100%;padding-top:0}
.as-list .heart{top:68px;left:68px;right:auto} /* abajo a la derecha de la foto: arriba tapaba la etiqueta */
.f-group{display:grid;gap:2px}
.f-group h3{margin-bottom:6px;font-size:15px;font-weight:700}
.f-group h3 small{margin-left:4px;color:var(--c-muted);font-size:13px;font-weight:500;font-variant-numeric:tabular-nums}
.f-check{display:flex;align-items:center;gap:10px;min-height:34px;font-size:14.5px;cursor:pointer}
.f-check input{flex:none;width:18px;height:18px;margin:0;accent-color:var(--brand)}
.f-check small{color:var(--c-muted);font-size:13px}
.f-pills{display:flex;flex-wrap:wrap;gap:8px}
.f-pill{position:relative;display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border:1px solid var(--c-line);border-radius:999px;background:var(--paper);font-size:14.5px;font-weight:600;cursor:pointer}
@media (hover:hover){.f-pill:hover{border-color:var(--c-ink)}}
.f-pill input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.f-pill:has(:checked){border-color:var(--brand);background:var(--brand);color:#fff}
.f-pill:has(:focus-visible){outline:2px solid var(--brand);outline-offset:2px}
/* Precio por tramos y «Mostrar»: pastillas que se prenden y se apagan (aria-pressed); tocar la puesta la quita. */
.f-pill[aria-pressed=true]{border-color:var(--brand);background:var(--brand);color:#fff}
.f-pill small{margin-left:6px;color:var(--c-muted);font-size:12.5px;font-variant-numeric:tabular-nums}
.f-pill[aria-pressed=true] small{color:rgba(255,255,255,.78)}
/* Con más categorías de las que se ven: buscar una, o «Ver las N (A–Z)». */
.f-find{display:flex;align-items:center;gap:8px;height:40px;margin-bottom:6px;padding:0 12px;border:1px solid var(--c-line);border-radius:10px;background:#fff;color:var(--c-muted)}
.f-find:focus-within{border-color:var(--brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 18%,transparent)}
.f-find svg{flex:none;width:16px;height:16px}
.f-find input{flex:1;width:0;min-width:0;height:100%;padding:0;border:0;background:none;color:var(--c-ink);font-size:14.5px}
.f-find input:focus{outline:none}
.f-none{padding:6px 0;color:var(--c-muted);font-size:14px}
.f-more{display:inline-flex;align-items:center;justify-self:start;gap:4px;min-height:40px;padding:0;border:0;background:none;color:var(--c-ink);font-size:14px;font-weight:700;text-decoration:underline;text-decoration-color:var(--c-line);text-underline-offset:3px}
@media (pointer:coarse){.f-check,.f-pill,.f-find,.f-more{min-height:44px}.fchip{height:36px}.active-f{gap:8px}}
.f-more svg{width:16px;height:16px;transform:rotate(90deg);transition:transform .2s var(--ease)}
.f-more[aria-expanded=true] svg{transform:rotate(-90deg)}
.help-card{display:grid;gap:8px;padding:22px 16px;border-radius:16px;background:var(--brand);color:#fff}
.help-card h3{font:600 21px/1.15 var(--serif)}
.help-card p{color:rgba(255,255,255,.84);font-size:14px}
.help-card .btn{justify-self:start;margin-top:6px;border-color:#fff;background:#fff;color:var(--c-ink);white-space:normal}
/* El título a la altura del botón de cerrar, como en Mi pedido. */
.fsheet{display:grid;gap:22px;padding:18px 20px 20px}
.fsheet h2{padding-right:48px;font:700 28px/1.1 var(--serif)}
.f-body{display:grid;gap:22px}
/* Pie de la hoja de filtros: «Limpiar» a la izquierda y «Ver n productos», que cambia con cada filtro, en el resto. */
.f-foot{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px}
.f-foot.sheet-cta .f-clear{width:auto;padding:0 22px;border-color:var(--c-line);background:var(--paper);color:var(--c-ink)}
.f-foot.sheet-cta .f-clear:disabled{color:var(--c-muted);opacity:.7;cursor:default}

/* Hojas del catálogo */
.cat-sheet{background:var(--paper);color:var(--c-ink)}
.cat-sheet .input:focus{border-color:var(--brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 18%,transparent)}
.cat-sheet .m-pad{padding-top:20px}
.cat-sheet .m-pad h2{padding-right:48px}
.ps-ph{position:relative;width:min(100% - 36px,42vh);margin:22px auto 0}
.ps-ph .sheet-ph{border-radius:16px;background:var(--sand)}
.ps-ph .pc-badge{top:12px;left:12px;z-index:2}
.cat-sheet .sheet-cta .btn{border-radius:14px}
.ps-body{display:grid;gap:6px;padding:16px 20px 10px}
/* El nombre en la letra de lectura: en Playfair sus números salen bajitos y «250g» se lee «25og». */
.ps-body h2{font-size:22px;font-weight:800;line-height:1.22;letter-spacing:-.01em;text-wrap:balance}
.ps-meta{color:var(--c-muted);font-size:13.5px}
.ps-meta a{position:relative;color:var(--c-ink);font-weight:600;text-decoration:underline;text-decoration-color:var(--c-line);text-underline-offset:3px}
.ps-meta a::after{content:"";position:absolute;inset:-14px -4px}
.ps-vars{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0}
.ps-vars label{position:relative;display:grid;gap:1px;min-height:48px;align-content:center;padding:6px 14px;border:1px solid var(--c-line);border-radius:12px;background:var(--paper);cursor:pointer}
.ps-vars b{font-size:14px;font-weight:700}
.ps-vars small{color:var(--c-muted);font-size:13px;font-variant-numeric:tabular-nums}
.ps-vars input{position:absolute;opacity:0;pointer-events:none}
.ps-vars label:has(input:checked){border-color:var(--c-ink);box-shadow:inset 0 0 0 1px var(--c-ink)}
.ps-vars label:has(input:focus-visible){outline:2px solid var(--c-ink);outline-offset:2px}
.price.big{margin-top:6px;font-size:26px}
.price.big s{font-size:16px}
.ps-desc{margin-top:6px;color:var(--c-ink-2);line-height:1.55}
.ps-foot{display:grid;gap:10px;padding:12px 20px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--c-line)}
.ps-buy{display:flex;gap:10px}
.qty.big{flex:0 0 132px;height:52px;border-radius:14px;font-size:17px}
/* «Agregar · $total»: con un total muy largo parte en dos líneas en vez de salirse. */
.ps-buy .btn{flex:1;min-width:0;min-height:52px;padding:0 12px;border-radius:14px;font-size:16px;font-weight:700;line-height:1.15;white-space:normal}
/* En celulares angostos (360-389 px) «Agregar · $104.000» cabe en una línea con la cantidad más corta y sin el ícono. */
@media (max-width:389px){.qty.big{flex-basis:112px}.ps-buy .btn svg,.how:not(.wide) .how-btn svg{display:none}}
/* Preguntar y Compartir, del mismo tamaño, debajo de «Agregar»; sin «Agregar», Preguntar es el botón principal. */
.ps-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ps-two > :only-child,.ps-two:has(.ps-ask-btn) > *{grid-column:1/-1}
.ps-ghost{min-height:44px;border-color:var(--c-line);border-radius:12px;color:var(--c-ink);font-size:14.5px}
.ps-ghost svg{width:18px;height:18px}
.ps-ask-btn{min-height:52px;border-radius:14px;font-size:16px;font-weight:700}
.sheet-info{padding:56px 20px 8px}
.sheet-info h2{font:700 26px/1.1 var(--serif)}
.menu{display:grid;padding:6px 20px 8px} /* «Cerrar» queda en la fila de la primera opción */
.menu a{display:block;padding:14px 0;border-bottom:1px solid var(--c-line);color:var(--c-ink);font:600 26px/1.1 var(--serif);text-decoration:none}
.menu-foot{display:grid;justify-items:start;gap:16px;padding:18px 20px calc(22px + env(safe-area-inset-bottom))}
.menu-foot .ec{height:28px}
.order{padding:12px 20px 8px}
/* Título, cuántos productos y «Vaciar» arriba, lejos de «Enviar»; a la derecha queda el botón de cerrar. */
.o-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:8px;padding-right:44px}
.o-head h2{font:700 28px/1.1 var(--serif)}
.o-head p{grid-column:1;font-size:13.5px}
.o-head .o-vaciar{grid-row:1;grid-column:2;min-height:44px;padding:0 6px;font-size:14px}
.olines{margin:12px 0 0;padding:0;list-style:none}
.oline{display:grid;grid-template-columns:56px minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--c-line)}
.oline .ph{width:56px;height:56px;border-radius:10px}
.oline-txt{display:grid;gap:1px;min-width:0;font-size:14px}
.oline-txt b{font-size:15px}
.oline-x{color:var(--c-muted);font-size:12.5px;font-variant-numeric:tabular-nums}
.oline-sub{color:var(--price);font-weight:700;font-variant-numeric:tabular-nums}
.qty.sm{flex:none;width:112px;height:38px}
.o-empty{display:grid;justify-items:start;gap:12px;padding:16px 0 76px;color:var(--c-muted)} /* abajo, lugar para «Pedido vaciado · Deshacer» */
.o-empty .btn{color:var(--c-ink)}
.order-foot{display:grid;gap:10px;padding:14px 20px calc(16px + env(safe-area-inset-bottom));border-top:1px solid var(--c-line);background:var(--paper)}
.total{display:flex;align-items:baseline;justify-content:space-between;font-size:17px;font-weight:700}
.total b{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums}
.order-foot .hint,.o-aviso{text-wrap:pretty}
.o-form{display:grid;gap:12px;margin-top:18px}
.o-fields{display:grid;gap:8px}
.o-fields label{display:grid;gap:4px;color:var(--c-ink-2);font-size:13px;font-weight:600}
.o-fields [aria-invalid=true]{border-color:var(--danger)}
.o-err{margin:-4px 0 0;color:var(--danger);font-size:13px;font-weight:600}
.o-aviso{margin:0;padding:9px 12px;border-radius:10px;background:var(--warn-soft);color:var(--warn-ink);font-size:13px;line-height:1.4}
.o-modo{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:12px;background:var(--sand)}
.o-modo label{position:relative;display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 8px;border-radius:9px;color:var(--c-ink-2);font-size:14px;font-weight:700;text-align:center;cursor:pointer}
.o-modo label svg{flex:none;width:18px;height:18px}
.o-modo input{position:absolute;opacity:0;pointer-events:none}
.o-modo label:has(input:checked){background:var(--paper);color:var(--c-ink);box-shadow:0 1px 3px rgba(33,28,22,.16)}
.o-modo label:has(input:focus-visible){outline:2px solid var(--c-ink);outline-offset:2px}
.o-linea{display:flex;justify-content:space-between;color:var(--c-ink-2);font-size:14px;font-variant-numeric:tabular-nums}
.order-foot .btn-brand{min-height:52px;border-radius:14px;font-size:16px;font-weight:700}
/* El aviso sale abajo, con «Deshacer» cuando se puede; con una hoja abierta, encima de su pie (lo mide hojas.component.ts). */
/* left:50% le dejaba al aviso solo media pantalla de ancho: el texto partía en cinco líneas. */
#toast{left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:14px;width:fit-content;max-width:520px;margin:0 auto;box-shadow:0 0 0 1px rgba(255,255,255,.14),var(--sh-2);transform:translateY(12px)} /* el filo claro lo separa del encabezado y del pie, también oscuros */
#toast.show{transform:none}
#toast button{flex:none;min-height:44px;margin:-11px -8px -11px 0;padding:0 8px;border:0;background:none;color:var(--accent);font-weight:700;pointer-events:auto}
#toast button:focus-visible{outline-color:var(--accent)}
body:has(.sheet-bg) #toast{bottom:calc(var(--pie,0px) + 12px)}

/* No disponible */
.na{display:grid;place-items:center;min-height:100vh;padding:24px;text-align:center}
.na-box{display:grid;justify-items:center;gap:12px;max-width:340px;color:var(--muted)}
.na-icon{display:grid;place-items:center;width:64px;height:64px;border-radius:20px;background:var(--wash);color:var(--ink)}
.na-icon svg{width:30px;height:30px}
.na-box h1{color:var(--ink);font-size:24px;font-weight:800}
.na-box .ec{margin-top:24px}
/* Con datos lentos el catálogo tarda: se dice qué pasa, después de un momento (si carga rápido no parpadea). */
.na-carga{color:var(--c-muted);font-size:15px;animation:fade .3s ease-out .6s both}
/* En una sola celda (celular) el botón ocupa el ancho y cabe a 360 px: antes se salía de la tarjeta. */
.how{display:grid;grid-template-columns:minmax(0,1fr);align-content:center;gap:16px;padding:20px 12px;border-radius:14px;background:var(--night) var(--grain);color:#ECE4D6}
.how h3{color:#fff;font:600 24px/1.1 var(--serif);letter-spacing:-.01em}
.how ol{display:grid;gap:12px;margin:0;padding:0;list-style:none;counter-reset:paso}
.how li{display:grid;grid-template-columns:24px minmax(0,1fr);align-items:start;gap:8px;font-size:14px;line-height:1.4;counter-increment:paso}
.how li::before{content:counter(paso);display:grid;place-items:center;width:24px;height:24px;margin-top:-2px;border-radius:50%;background:var(--accent);color:var(--on-accent);font:700 13px/1 var(--font)}
.how-btn{gap:6px;padding:0 8px;border-color:var(--accent);background:var(--accent);color:var(--on-accent);font-weight:700}
.how-btn:hover{background:var(--accent);filter:brightness(1.07)}
.how.wide{gap:22px;padding:32px 36px}
.how.wide h3{font-size:36px}
.how.wide .how-btn{justify-self:start;padding:0 16px}
.how.wide li{font-size:15px}
.how.wide li::before{width:38px;height:38px;margin-top:0;font-size:16px}
.how.wide ol{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:22px}
.how.wide li{grid-template-columns:minmax(0,1fr);gap:10px}
.no-hits{display:grid;justify-items:center;gap:6px;padding:56px 24px;color:var(--c-muted);text-align:center}
.no-hits b{color:var(--c-ink);font-size:17px}
.proto-note{max-width:420px}
.cred-list{display:grid;gap:0;margin:14px 0 0;padding:0;list-style:none;font-size:14px}
.cred-list li{padding:10px 0;border-bottom:1px solid var(--line)}
.cred-list a{color:var(--muted)}
[hidden]{display:none!important}

/* Hoja inferior */
.sheet-bg{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;background:rgba(21,18,13,.55);animation:fade .25s ease-out}
.sheet{position:relative;display:flex;flex-direction:column;width:100%;max-width:560px;max-height:92vh;max-height:92dvh;border-radius:var(--r-xl) var(--r-xl) 0 0;background:#fff;box-shadow:var(--sh-3);animation:rise .32s var(--ease)}
.sheet-scroll{overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--c-line) transparent}
/* El fondo oscuro y el pie de la hoja no arrastran la página de atrás (iPhone ignora overflow:hidden a medias). */
.sheet-bg{touch-action:none}
/* Con una hoja abierta no hay barra de desplazamiento: su lugar queda reservado (hojas.component.ts) y lo oscuro llega hasta el borde. */
body:has(.sheet-bg) .store,body:has(.sheet-bg) .top{padding-right:var(--barra,0px)}
body:has(.sheet-bg) :is(.hero,.sellos,.band,.cat-hero,.foot){margin-right:calc(-1*var(--barra,0px));border-right:var(--barra,0px) solid transparent}
.drawer .sheet-scroll{flex:1}
.sheet .grab{position:absolute;top:8px;left:50%;z-index:2;width:40px;height:4px;border-radius:2px;background:var(--c-line);transform:translateX(-50%)}
.sheet-close{position:absolute;top:14px;right:14px;z-index:3}
.sheet-ph{aspect-ratio:1;border-radius:var(--r-xl) var(--r-xl) 0 0}
.sheet-cta{padding:12px 20px calc(16px + env(safe-area-inset-bottom));border-top:1px solid var(--line)}
.sheet-cta .btn{width:100%;min-height:52px;border-radius:14px;font-size:16px;font-weight:700}
@keyframes fade{from{opacity:0}}
@keyframes rise{from{transform:translateY(100%)}}
@keyframes pop{from{opacity:0;transform:translateY(16px) scale(.98)}}
@keyframes slide{from{transform:translateX(100%)}}

/* Tableta: tarjetas del tamaño de siempre y más por fila, en vez de dos fotos de 360 px. */
@media(min-width:600px){
  .hero-find{max-width:520px}
  .grid{grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}
  .as-list{grid-template-columns:repeat(auto-fill,minmax(340px,1fr))}
  .prow .pc{width:220px}
}
/* Celular de lado: la barra de buscar no se queda pegada y las hojas usan el ancho, con el nombre y el precio a la vista. */
@media(min-width:600px) and (max-width:959px) and (max-height:480px){
  .cat-tools{position:static}
  html:has(.cat-tools){scroll-padding-top:76px}
  .sheet:has(.ps-ph){max-width:760px}
  .sheet-scroll:has(.ps-ph){display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start}
  .ps-ph{width:46vh;margin:20px 0 16px 20px}
  .ps-body{padding:18px 60px 16px 18px}
  .ps-foot{grid-template-columns:repeat(2,minmax(0,1fr))}
  .order-foot{grid-template-columns:minmax(180px,1fr) auto;align-items:center}
  .ps-two:only-child{grid-column:1/-1}
}

@media(min-width:960px){
  html:has(.top){scroll-padding-top:84px}
  .top-in{gap:18px;max-width:1304px;height:84px;padding:0 32px}
  .menu-btn{display:none}
  /* flex-shrink: un nombre muy largo se corta con «…» en vez de empujar el menú fuera de la pantalla. */
  .brandlink{flex:0 1 auto;justify-content:flex-start;gap:12px}
  .brandlink .logo{width:58px;height:58px}
  .brandlink .logo.has-img{padding:4px}
  .bn small{font-size:15px}
  .bn b{font-size:30px}
  .bn i{display:block;margin-top:3px;font-size:11px}
  .nav{display:flex;flex:1;justify-content:center;gap:32px}
  .nav-a{position:relative;padding:8px 0;color:#E6DDCF;font-size:15px;font-weight:500;text-decoration:none}
  .nav-a:hover,.nav-a[aria-current=page]{color:#fff}
  .nav-a[aria-current=page]::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:2px;background:#fff}
  .find-btn{display:grid}
  .cart-txt{display:block}
  .hero{justify-content:center;min-height:min(640px,88vh);padding:112px max(32px,calc((100% - 1240px)/2)) 140px} /* unos 640 px: los favoritos asoman en la primera pantalla */
  .hero > img{object-position:72% 50%}
  .hero::before{background:linear-gradient(90deg,var(--night) 0%,rgba(21,18,13,.92) 30%,rgba(21,18,13,.55) 56%,rgba(21,18,13,.22) 82%),linear-gradient(0deg,var(--night) 0%,rgba(21,18,13,0) 26%),linear-gradient(180deg,rgba(21,18,13,.8) 0%,rgba(21,18,13,0) 24%)}
  .hero h1{max-width:7.4em;font-size:clamp(56px,4.6vw,72px);line-height:1}
  .hero h1.largo{max-width:15em;font-size:clamp(36px,2.9vw,44px);line-height:1.08}
  .hero-sub{font-size:18px}
  .hero-find{display:none}
  .hero .hero-cta{display:inline-flex;align-self:flex-start;margin-top:32px}
  .hero-note{position:absolute;top:22%;left:max(47%,calc(50% + 40px));display:block;max-width:8em;color:#EDE4D3;font:400 40px/1.15 var(--script);text-shadow:0 2px 3px rgba(0,0,0,.55),0 4px 24px rgba(0,0,0,.85);transform:rotate(-7deg)}
  .hero-note::before{content:"";position:absolute;inset:-34px -56px -20px -48px;z-index:-1;background:radial-gradient(closest-side,rgba(21,18,13,.7),rgba(21,18,13,0))}
  .note-arrow{display:block;width:56px;height:48px;margin:6px 0 0 34px;color:#EDE4D3}
  .stamp{position:absolute;right:max(40px,calc((100vw - 1240px)/2 + 40px));bottom:160px;display:block;width:140px;height:140px}
  .sellos{position:relative;z-index:1;display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;gap:28px;margin:-104px 0 0;padding:26px max(32px,calc((100% - 1240px)/2)) 74px;list-style:none;background:linear-gradient(180deg,rgba(21,18,13,0),var(--night) 30%);color:#E3DACB;font-size:14.5px;line-height:1.35}
  .sellos::before{content:"";position:absolute;top:26px;left:max(32px,calc((100% - 1240px)/2));right:max(32px,calc((100% - 1240px)/2));border-top:1px solid rgba(243,235,221,.14)}
  .sellos li{display:flex;align-items:center;gap:12px;padding-top:22px;white-space:nowrap} /* cada sello en una línea */
  .sellos svg{width:32px;height:32px;color:var(--accent);stroke-width:1.6}
  .counter .wave{z-index:1;top:-38px;height:40px} /* encima del fondo de los sellos, que la escondía */
  .circles{display:none}
  .planes{padding:44px 32px 54px}
  .side-note{position:absolute;z-index:2;top:26px;left:max(32px,calc((100vw - 1180px)/2 - 8px));display:block;max-width:5em;color:color-mix(in srgb,var(--accent) 62%,#3A2706);font:400 40px/1.05 var(--script);transform:rotate(-10deg)}
  .sec-title{font-size:48px}
  .sec-sub{font-size:18px}
  .plan-rail{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;max-width:1240px;margin:0 auto;padding:32px 0 8px;overflow:visible}
  .plan{width:auto;min-height:180px}
  .plan-txt{padding:22px 18px 60px}
  .plan-txt b{font-size:26px}
  .plan-desc{font-size:14px}
  .favs{position:relative;padding:56px 32px 44px}
  .favs-head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;column-gap:44px;max-width:1240px;margin:0 auto;padding:0}
  .script{max-width:4.4em;font:400 56px/.84 var(--script);letter-spacing:0;transform:rotate(-6deg);transform-origin:left center}
  .favs-act{grid-column:3}
  .rail-btn{display:grid;place-items:center;width:42px;height:42px;padding:0;border:1px solid var(--c-line);border-radius:50%;background:var(--paper);color:var(--c-ink)}
  .rail-btn:hover{border-color:var(--c-ink)}
  .sa-c{display:none}
  .sa-pc{display:inline}
  .favs-cats{display:flex;flex-wrap:wrap;align-items:center;gap:10px;max-width:1240px;margin:4px auto 0}
  .favs-cats h3{margin-right:6px;font:700 15px/1.2 var(--font);letter-spacing:0}
  .favs-cats .cat-chip{height:38px;font-size:14.5px;text-decoration:none}
  .favs-cats .cat-chip:hover{border-color:var(--c-ink)}
  .favs-cats .see-all{margin-left:6px}
  .rail-btn svg{width:18px;height:18px}
  .prow{gap:18px;max-width:1240px;margin:0 auto;padding:30px 4px 30px;scroll-padding-inline:0} /* aire para la sombra y la elevación */
  .deco{position:absolute;z-index:1;display:block;height:auto;filter:drop-shadow(0 14px 16px rgba(60,40,20,.3))}
  /* Dentro de la franja clara: un adorno que se monta en el bloque oscuro de arriba se ve pegado encima. */
  .deco-laurel{top:10px;left:max(-40px,calc((100vw - 1440px)/2 - 40px));width:150px;transform:rotate(-38deg)}
  .deco-perejil{top:4px;right:max(-26px,calc((100vw - 1440px)/2 - 26px));width:150px;transform:rotate(24deg)}
  .deco-laurel-b{right:max(-34px,calc((100vw - 1440px)/2 - 34px));bottom:-16px;width:140px;transform:scaleX(-1) rotate(-30deg)}
  /* Las tarjetas por encima de las hojas: en pantallas medianas la hoja asoma detrás en vez de tapar el título. */
  .plan-rail{position:relative;z-index:2}
  .prow .pc{width:clamp(208px,calc((100% - 72px)/5),250px)}
  .prow .pc-desc{display:-webkit-box}
  .prow .pres{display:block}
  .band{align-items:center;min-height:500px;padding:96px 32px}
  .band::before{background:linear-gradient(90deg,rgba(21,18,13,.92) 0%,rgba(21,18,13,.6) 38%,rgba(21,18,13,.05) 75%)}
  .band .wave{height:40px}
  .band-tag{top:96px;right:max(48px,calc((100vw - 1240px)/2 + 48px));padding:14px 22px 16px;font-size:34px}
  .band h2{font-size:68px}
  .band-in p{font-size:18px}
  .visit{padding:64px 32px 96px}
  .visit .wave{top:-38px;height:40px}
  .v-shop{width:300px}
  .visit-note{font-size:38px}
  .v-in h2{font-size:clamp(52px,4.4vw,64px)}
  .v-in h2.largo{font-size:clamp(36px,2.9vw,44px)}
  .v-sub{font-size:18px}
  .v-was{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;margin-top:30px}
  .v-wa{container-type:normal;min-width:280px}
  .v-info{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:46px}
  .v-item{padding:4px 28px;border-top:0;border-left:1px solid var(--c-line)}
  .v-item:first-child{border-left:0}
  .foot{padding:22px 32px 26px}
  .foot-legal{grid-template-columns:minmax(0,1fr) auto;align-items:center;justify-items:start;text-align:left}
  .cat-hero{padding:108px 32px 80px} /* franja a la mitad: la primera fila de productos entra en 1536x864 */
  .cat-hero h1{font-size:48px}
  .cat-hero h1 br{display:none} /* el título en una línea */
  .cat-hero p:not(.eyebrow){display:block;margin-top:8px;font-size:16px}
  .cat-wrap{margin-top:-44px;padding:26px 32px 72px}
  .crumbs{display:flex}
  .cat-tools{position:static;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;margin:16px 0 8px;padding:0;background:none}
  html:has(.cat-tools){scroll-padding-top:84px}
  .c-search{grid-column:auto}
  .c-search button{display:grid}
  .c-select{display:block}
  .cat-chips,.orden-btn{display:none}
  .active-f{width:auto}
  .filters-btn{display:none}
  .view-tog{display:flex;overflow:hidden;border:1px solid var(--c-line);border-radius:12px;background:#fff}
  .view-tog button{display:grid;place-items:center;width:46px;padding:0;border:0;background:none;color:var(--c-muted)}
  .view-tog button[aria-pressed=true]{background:var(--brand);color:#fff}
  .cat-layout{display:grid;grid-template-columns:250px minmax(0,1fr);align-items:start;gap:30px}
  /* La columna se desplaza sola: con muchas categorías, el precio y la ayuda por WhatsApp no quedan fuera de la pantalla.
     Su barra va en el hueco hacia los resultados (margen negativo), para que las tarjetas conserven sus 250 px. */
  .filters{position:sticky;top:100px;display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:18px;max-height:calc(100vh - 116px);margin-right:-14px;padding:1px 3px 1px 1px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--c-line) transparent;scrollbar-gutter:stable}
  .f-card{display:grid;gap:18px;padding:20px;border-radius:16px;background:var(--paper);box-shadow:0 0 0 1px rgba(33,28,22,.06)}
  .f-card .f-group + .f-group{padding-top:16px;border-top:1px solid var(--c-line)}
  .grid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:18px}
  .as-list{grid-template-columns:minmax(0,1fr)}
  .as-list .pc{flex-wrap:nowrap;align-items:center}
  .as-list .pc .ph{width:132px}
  .as-list .heart{top:88px;left:88px}
  .as-list .buy{flex:0 0 210px;padding:12px 16px}
  .sheet .grab{display:none}
  .sheet-bg{align-items:center;padding:24px}
  .sheet{border-radius:var(--r-xl);animation:pop .3s var(--ease)}
  .sheet-bg:has(.drawer){align-items:stretch;justify-content:flex-end;padding:0}
  .sheet.drawer{max-width:440px;max-height:none;height:100%;border-radius:0;animation:slide .32s var(--ease)}
  #toast{bottom:32px}
  body:has(.sheet-bg) #toast{top:calc(16px + env(safe-area-inset-top));bottom:auto} /* en el computador las hojas no llegan abajo */
  body:has(.drawer) #toast{top:auto;right:456px;bottom:32px} /* Mi pedido ocupa la derecha: el aviso va en lo que queda libre */
}
@media(min-width:960px) and (max-width:1199px){
  .sellos{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:0}
}

'''

ADMIN_PREVIEW_OLD = '''.preview{overflow:hidden;border:1px solid var(--line);border-radius:var(--r)}
.preview .cover{display:block;width:100%;height:auto;aspect-ratio:1600/754;margin:0;padding:0;border:0;border-radius:0;cursor:pointer}
.preview .cover::after{display:none}
.preview .pv-body{position:relative;display:flex;align-items:flex-end;gap:10px;min-width:0;padding:0 12px 12px;margin-top:-28px}
.preview .pv-body b{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.pv-logo{position:relative;flex:none;padding:0;border:0;border-radius:26%;background:none;cursor:pointer}
.preview .logo{width:60px;height:60px;border:2px solid #fff;font-size:20px;box-shadow:var(--sh-1)}
.pv-cam{position:absolute;right:8px;bottom:8px;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:rgba(24,24,27,.72);color:#fff}
.pv-cam svg{width:17px;height:17px}
.pv-logo .pv-cam{right:-6px;bottom:-6px;width:26px;height:26px;border:2px solid #fff}
.pv-logo .pv-cam svg{width:14px;height:14px}
.pv-empty{display:grid;place-items:center;height:100%;color:#fff;font-size:13px;font-weight:600}
'''
ADMIN_PREVIEW_NEW = '''.pv{position:relative;overflow:hidden;border:1px solid var(--line);border-radius:var(--r);background:#F7F1E6}
.pv-cover{position:relative;display:block;width:100%;aspect-ratio:1600/754;padding:0;border:0;background:#15120D;color:#fff;text-align:left;cursor:pointer;overflow:hidden}
.pv-cover > img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pv-cover::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(21,18,13,.94),rgba(21,18,13,.55) 50%,rgba(21,18,13,.08))}
.pv-txt{position:absolute;left:14px;bottom:12px;z-index:1;display:grid;justify-items:start;gap:7px;max-width:70%}
.pv-t{font:600 16px/1.05 var(--serif);letter-spacing:-.01em}
.pv-t em{display:block;color:var(--accent);font-style:italic}
.pv-btn{padding:5px 9px;border-radius:5px;background:var(--accent);color:#231A0E;font-size:10.5px;font-weight:700}
.pv-logo{position:absolute;top:10px;left:10px;z-index:2;padding:0;border:0;border-radius:50%;background:none;cursor:pointer}
.pv .logo{width:32px;height:32px;border-radius:50%;font-size:12px}
.pv .logo.has-img{padding:2px;background:#fff}
.pv-cam{position:absolute;right:8px;bottom:8px;z-index:1;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:rgba(24,24,27,.72);color:#fff}
.pv-cam svg{width:17px;height:17px}
.pv-logo .pv-cam{right:-7px;bottom:-7px;width:24px;height:24px;border:2px solid #fff}
.pv-logo .pv-cam svg{width:13px;height:13px}
.pv-empty{position:absolute;top:12px;right:12px;z-index:1;padding:4px 9px;border-radius:6px;background:rgba(255,255,255,.16);color:#fff;font-size:12px;font-weight:600}
.pv-buy{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;color:#4A4036;font-size:13px}
.pv-add{display:grid;place-items:center;width:40px;height:34px;border-radius:9px;background:var(--brand);color:#fff}
.pv-add svg{width:18px;height:18px}
'''
ADMIN_EXTRA = '''.shop-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:14px}
.shop-opt{position:relative;display:grid;justify-items:center;gap:6px;padding:12px 10px 10px;border:1px solid var(--line);border-radius:var(--r);background:#fff;color:#7A5A2A;cursor:pointer}
.shop-opt:hover{border-color:#A1A1AA}
.shop-opt:has(input:checked){border-color:#18181B;box-shadow:0 0 0 1px #18181B}
.shop-opt:has(input:focus-visible){outline:2px solid #18181B;outline-offset:2px}
.shop-opt input{position:absolute;opacity:0;pointer-events:none}
.shop-opt svg{width:100%;height:auto}
.shop-opt span{color:#18181B;font-size:13.5px;font-weight:600}
.shop-none{display:grid;place-items:center;width:100%;aspect-ratio:260/168;border:1px dashed var(--line);border-radius:8px;color:#A1A1AA;font-size:13px}

/* Colecciones, franjas y sellos */
.col-list{margin:16px 0 0;padding:0;list-style:none;border:1px solid var(--line);border-radius:var(--r-lg);background:#fff;overflow:hidden}
.col-list li{display:flex;align-items:center;gap:14px;padding:12px 14px;border-bottom:1px solid var(--line)}
.col-list li:last-child{border-bottom:0}
.col-list .cat-thumb{width:56px;height:56px}
.col-list .grow{display:grid;gap:2px}
.col-list .muted{font-size:13.5px}
.pick-search{margin:12px 0 8px;border:1px solid var(--line-2);background:#fff}
.pick-list{display:grid;max-height:440px;margin:0;padding:0;overflow-y:auto;list-style:none;border:1px solid var(--line);border-radius:var(--r)}
.pick-list li{border-bottom:1px solid var(--line)}
.pick-list li:last-child{border-bottom:0}
.pick-list label{display:flex;align-items:center;gap:12px;padding:8px 12px;cursor:pointer}
.pick-list label:hover{background:var(--wash)}
.pick-list .ph{flex:none;width:40px;height:40px;border-radius:8px}
.pick-list input{flex:none;width:18px;height:18px;margin:0;accent-color:var(--ink)}
.pick-list .muted{display:block;font-size:13px}
.sortable .grow{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
.chip-on{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:6px;background:var(--ok-soft);color:var(--ok);font-size:12px;font-weight:700;white-space:nowrap}
.banner-prev .ph{aspect-ratio:16/6;border-radius:var(--r)}
.sellos-ed{display:grid;gap:8px;margin-top:12px}
.sello-row{display:grid;grid-template-columns:150px minmax(0,1fr);gap:8px}
@media(max-width:640px){.sello-row{grid-template-columns:132px minmax(0,1fr)}.sortable .cat-thumb{display:none}}
'''


PANEL_BRAND = '''
/* ---------- Marca Agorá en el panel, el login y "no disponible" ---------- */
/* Tinta cálida del sello en lugar del zinc; el foco pasa del verde viejo al dorado oscuro (5,5:1 sobre blanco). */
body[data-surface=panel]{--ink:#1C1814;--ink-2:#3D362F;--muted:#6B6259;--faint:#776D63;--line:#ECE6DC;--line-2:#DCD3C6;--wash:#F6F2EA;--brand-2:#8E5F18;--gold:#E0A43A;--serif:'Playfair Display',Georgia,serif;background:var(--wash)}
body[data-surface=panel] .btn-dark:hover{background:#342C24}
body[data-surface=panel] .input:focus{box-shadow:0 0 0 3px rgba(142,95,24,.16)}
body[data-surface=panel] .switch{background:#D6CDBF}
body[data-surface=panel] .switch:checked{background:var(--ok)}
body[data-surface=panel] .table th{background:#FBF8F3}
body[data-surface=panel] .table tbody tr:hover td,body[data-surface=panel] .offer{background:#FDFBF7}
body[data-surface=panel] .savebar .btn:not(.btn-wa){border-color:#4A4038}
body[data-surface=panel] .shop-opt:hover{border-color:#B9AE9F}
body[data-surface=panel] .shop-opt:has(input:checked){border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
body[data-surface=panel] .shop-opt:has(input:focus-visible){outline-color:var(--brand-2)}
body[data-surface=panel] .shop-opt span{color:var(--ink)}
body[data-surface=panel] .shop-none{color:var(--faint)}
/* Títulos de página en la serif del logo; todo lo funcional sigue en Onest. */
body[data-surface=panel] :is(.page-head h1,.login-box h1,.na-box h1){font-family:var(--serif);font-weight:600;letter-spacing:-.005em}
body[data-surface=panel] .page-head h1{font-size:34px;line-height:1.1}
body[data-surface=panel] .login-box h1{font-size:30px;line-height:1.1}
/* Selección del menú en tinta con el ícono en el dorado del sello (8:1). */
body[data-surface=panel] .side a[aria-current=page] svg{color:var(--gold)}
body[data-surface=panel] .login{background:var(--wash)}
body[data-surface=panel] .login-box{box-shadow:0 1px 2px rgba(28,24,20,.05),0 24px 48px -32px rgba(28,24,20,.35)}
body[data-surface=panel] .na{background:var(--wash)}
body[data-surface=panel] .na-box{max-width:360px}
body[data-surface=panel] .na-icon{background:#fff;box-shadow:0 0 0 1px var(--line)}
body[data-surface=panel] .na-box h1{font-size:30px;line-height:1.15}
body[data-surface=panel] .na-box .ec{height:30px;margin-top:28px}
@media(max-width:860px){
  body[data-surface=panel] .page-head h1{font-size:30px}
  body[data-surface=panel] .mtop a{display:inline-flex;align-items:center;min-height:44px;padding:0 4px} /* "Salir" medía 17 px de alto */
}
'''
