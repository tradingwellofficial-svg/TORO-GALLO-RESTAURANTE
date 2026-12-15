<?php
$version = '1.1.14';
$hour = (int)date('G');
$greeting = $hour < 12 ? 'Buenos días' : ($hour < 18 ? 'Buenas tardes' : 'Buenas noches');
?>
<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>TORO GALLO · Parrilla, desayunos y delivery en Yaritagua</title>
    <meta name="description" content="TORO GALLO, tradición desde 1979. Desayunos, almuerzos, parrillas, pizzas, delivery y retiro express en Yaritagua, Yaracuy.">
    <meta name="theme-color" content="#120d09">
    <meta name="color-scheme" content="dark">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="TORO GALLO">
    <link rel="manifest" href="manifest.webmanifest">
    <link rel="icon" href="favicon.ico" sizes="48x48">
    <link rel="icon" href="assets/img/favicon-32.png" type="image/png" sizes="32x32">
    <link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="assets/vendor/leaflet/leaflet.css">
    <script src="assets/vendor/leaflet/leaflet.js"></script>
    <link rel="stylesheet" href="assets/css/app.css?v=<?= $version ?>">
</head>
<body>
<div class="app-shell" id="app">
    <div class="announcement-bar">
        <div class="announcement-inner">
            <span class="pulse-dot" aria-hidden="true"></span>
            <span id="announcementText">Delivery Yaritagua · Retiro Express · Pago Móvil, Zelle y punto de venta</span>
            <span class="announcement-sep" aria-hidden="true">◆</span>
            <span class="announcement-hours" id="announcementHours">Cargando horario…</span>
        </div>
    </div>

    <header class="site-header" id="siteHeader">
        <a class="brand" href="#inicio" aria-label="TORO GALLO, inicio">
            <img class="brand-mark" src="assets/img/logo-mark-192.png" alt="" width="44" height="44">
            <span class="brand-type">
                <strong>TORO GALLO</strong>
                <small>DESDE 1979 · YARITAGUA</small>
            </span>
        </a>

        <nav class="main-nav" aria-label="Navegación principal">
            <a href="#menu">Menú</a>
            <a href="#favoritos">Favoritos</a>
            <a href="#delivery">Delivery</a>
            <a href="#nosotros">Nosotros</a>
            <a href="#local">El local</a>
            <a href="#ubicacion">Ubicación</a>
        </nav>

        <div class="header-actions">
            <div class="currency-switch" role="group" aria-label="Moneda de visualización">
                <button type="button" data-currency="usd" aria-pressed="false">USD</button>
                <button type="button" data-currency="bs" aria-pressed="false">Bs</button>
                <button type="button" data-currency="dual" aria-pressed="true" class="is-active">Dual</button>
            </div>
            <button class="header-icon-btn" type="button" data-open-account aria-label="Mi cuenta y pedidos">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"/></svg>
            </button>
            <button class="cart-button" type="button" data-open-cart aria-label="Abrir pedido">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>
                <span class="cart-button-label">Mi pedido</span>
                <span class="cart-count" id="headerCartCount" hidden>0</span>
            </button>
        </div>
    </header>

    <main>
        <section class="hero" id="inicio">
            <div class="hero-media" aria-hidden="true">
                <img class="hero-photo is-active" src="assets/img/local/local-aerea.jpg" alt="" fetchpriority="high">
                <img class="hero-photo" src="assets/img/local/local-fachada.jpg" alt="" loading="lazy">
                <img class="hero-photo" src="assets/img/local/local-salon.jpg" alt="" loading="lazy">
                <span class="hero-shade"></span>
            </div>
            <div class="hero-grain" aria-hidden="true"></div>
            <div class="hero-glow" aria-hidden="true"></div>
            <div class="hero-grid">
                <div class="hero-copy">
                    <div class="eyebrow"><span></span> Yaritagua · Yaracuy · Venezuela</div>
                    <p class="hero-kicker"><?= htmlspecialchars($greeting, ENT_QUOTES, 'UTF-8') ?>, bienvenido a la casa del sabor.</p>
                    <h1 class="hero-title">
                        <span>Toro</span>
                        <span class="hero-title-em">Gallo</span>
                    </h1>
                    <p class="hero-desc">Desayunos que despiertan, parrillas al fuego y el sabor de una familia que lleva <strong>más de 45 años</strong> sirviendo a su gente.</p>
                    <div class="hero-cta-row">
                        <a class="btn btn-primary btn-lg" href="#menu">
                            <span>Pedir ahora</span>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                        </a>
                        <a class="btn btn-ghost btn-lg" id="heroWhatsapp" href="https://wa.me/584125887722" target="_blank" rel="noopener">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 21l2.2-5.2A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.4 7.9c.2-.4.5-.4.7-.4h.6c.2 0 .5 0 .7.5l1 2.4c.1.2.2.5 0 .8l-.7.8c-.2.2-.2.4 0 .7.4.7 1.1 1.4 1.9 1.9.3.2.5.2.7 0l.8-.9c.2-.3.5-.2.7-.1l2.3 1c.3.1.5.3.5.5 0 .3-.2 1.5-.9 2-.6.5-1.4.7-2.3.5-2.7-.6-5.8-3.7-6.4-6.4-.2-.9 0-1.7.4-2.3Z"/></svg>
                            WhatsApp
                        </a>
                    </div>
                    <div class="hero-proof">
                        <div class="hero-proof-item">
                            <strong>1979</strong>
                            <span>El origen</span>
                        </div>
                        <div class="hero-proof-divider"></div>
                        <div class="hero-proof-item">
                            <strong>+45</strong>
                            <span>Años de sabor</span>
                        </div>
                        <div class="hero-proof-divider"></div>
                        <div class="hero-proof-item hero-status" id="heroStatus">
                            <strong>—</strong>
                            <span>Consultando horario</span>
                        </div>
                    </div>
                    <a class="hero-local-link" href="#local">Conoce el local <span>→</span></a>
                </div>
            </div>

            <span class="hero-photo-tag" aria-hidden="true">
                <span class="hero-photo-dot"></span> Así se ve la casa
            </span>

            <div class="hero-marquee" aria-hidden="true">
                <div class="marquee-track">
                    <span>PARRILLAS</span><i>✦</i><span>DESAYUNOS</span><i>✦</i><span>PIZZAS</span><i>✦</i><span>BATIDOS</span><i>✦</i><span>DELIVERY</span><i>✦</i><span>RETIRO EXPRESS</span><i>✦</i>
                    <span>PARRILLAS</span><i>✦</i><span>DESAYUNOS</span><i>✦</i><span>PIZZAS</span><i>✦</i><span>BATIDOS</span><i>✦</i><span>DELIVERY</span><i>✦</i><span>RETIRO EXPRESS</span><i>✦</i>
                </div>
            </div>
        </section>

        <section class="modes-section" id="delivery" aria-labelledby="modesTitle">
            <div class="section-wrap">
                <div class="modes-heading reveal">
                    <div>
                        <span class="section-kicker">A tu manera</span>
                        <h2 id="modesTitle">¿Cómo quieres tu pedido?</h2>
                    </div>
                    <p>Elige la experiencia. Nosotros ponemos el sabor.</p>
                </div>
                <div class="mode-grid">
                    <button class="mode-card mode-delivery reveal" type="button" data-order-mode="delivery">
                        <span class="mode-number">01</span>
                        <span class="mode-icon">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>
                        </span>
                        <span class="mode-copy">
                            <strong>Delivery</strong>
                            <span>Yaritagua y zonas cercanas. Tarifa según tu sector.</span>
                        </span>
                        <span class="mode-arrow">→</span>
                    </button>
                    <button class="mode-card mode-pickup reveal" type="button" data-order-mode="pickup">
                        <span class="mode-number">02</span>
                        <span class="mode-icon">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16l-1 11H5L4 9Z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/></svg>
                        </span>
                        <span class="mode-copy">
                            <strong>Retiro Express</strong>
                            <span>Pide, llega a la vía de servicio y sigue tu camino.</span>
                        </span>
                        <span class="mode-arrow">→</span>
                    </button>
                    <button class="mode-card mode-dinein reveal" type="button" data-order-mode="dinein">
                        <span class="mode-number">03</span>
                        <span class="mode-icon">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11h18M5 11V5m14 6V5M4 11l1 9h14l1-9M9 15h6"/></svg>
                        </span>
                        <span class="mode-copy">
                            <strong>En el local</strong>
                            <span>Pide desde tu mesa y disfruta la tradición.</span>
                        </span>
                        <span class="mode-arrow">→</span>
                    </button>
                </div>
            </div>
        </section>

        <section class="featured-section" id="favoritos" aria-labelledby="featuredTitle">
            <div class="section-wrap">
                <div class="section-heading reveal">
                    <div>
                        <span class="section-kicker">Los que todos piden</span>
                        <h2 id="featuredTitle">Favoritos de la casa</h2>
                    </div>
                    <a href="#menu" class="text-link">Ver menú completo <span>→</span></a>
                </div>
                <div class="featured-scroll" id="featuredGrid">
                    <div class="featured-skeleton"></div>
                    <div class="featured-skeleton"></div>
                    <div class="featured-skeleton"></div>
                </div>
            </div>
        </section>

        <section class="menu-section" id="menu" aria-labelledby="menuTitle">
            <div class="section-wrap">
                <div class="menu-top reveal">
                    <div class="section-heading">
                        <div>
                            <span class="section-kicker">Hecho al momento</span>
                            <h2 id="menuTitle">Nuestro menú</h2>
                        </div>
                        <p class="menu-intro">Toca un plato para elegir sabores, contornos y adicionales. Los precios están en USD y se convierten a Bs con la tasa del día.</p>
                    </div>
                    <label class="search-box" for="menuSearch">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
                        <input type="search" id="menuSearch" placeholder="Buscar arepa, parrilla, pizza…" autocomplete="off">
                        <span class="search-hint">/</span>
                    </label>
                </div>

                <div class="category-bar-wrap">
                    <div class="category-bar" id="categoryBar" role="tablist" aria-label="Categorías del menú">
                        <div class="category-skeleton"></div>
                        <div class="category-skeleton"></div>
                        <div class="category-skeleton"></div>
                    </div>
                </div>

                <div class="menu-toolbar">
                    <div class="menu-result-count" id="menuResultCount">Cargando el menú…</div>
                    <div class="rate-badge" id="rateBadge">Tasa Bs —</div>
                </div>

                <div class="product-grid" id="productGrid" aria-live="polite">
                    <?php for ($i = 0; $i < 8; $i++): ?>
                        <div class="product-skeleton">
                            <div class="skeleton-visual"></div>
                            <div class="skeleton-line"></div>
                            <div class="skeleton-line short"></div>
                        </div>
                    <?php endfor; ?>
                </div>

                <div class="empty-state" id="emptyState" hidden>
                    <span class="empty-icon">🔎</span>
                    <h3>No encontramos ese antojo</h3>
                    <p>Prueba con otra palabra o escríbenos por WhatsApp y lo buscamos contigo.</p>
                    <button class="btn btn-primary" type="button" id="clearSearch">Ver todo el menú</button>
                </div>
            </div>
        </section>

        <section class="story-section" id="nosotros">
            <div class="section-wrap story-grid">
                <div class="story-visual reveal">
                    <div class="story-frame">
                        <img class="story-photo" src="assets/img/local/local-fachada.jpg" alt="Fachada iluminada del restaurante TORO GALLO en Yaritagua" loading="lazy">
                        <span class="story-big">79</span>
                        <div class="story-caption">
                            <span>Familia, fuego y tradición</span>
                            <strong>Yaritagua</strong>
                        </div>
                    </div>
                    <div class="story-badge">Hecho con<br>orgullo<br><strong>yaracuyano</strong></div>
                </div>
                <div class="story-copy reveal">
                    <span class="section-kicker">Nuestra historia</span>
                    <h2>No es solo comida.<br>Es la mesa de siempre.</h2>
                    <p>Desde 1979, TORO GALLO ha sido punto de encuentro en Yaritagua. Desayunos bien servidos, parrillas al fuego y la sazón de una casa que recibe a todos como familia.</p>
                    <p>Hoy llevamos esa tradición a tu mesa, a tu trabajo y a tu puerta. Sin perder el sabor que nos hizo conocidos.</p>
                    <div class="story-facts">
                        <div><strong>13</strong><span>Categorías en el menú</span></div>
                        <div><strong>90+</strong><span>Opciones para elegir</span></div>
                        <div><strong>2</strong><span>Formas de entrega</span></div>
                    </div>
                    <div class="story-actions">
                        <a class="btn btn-primary" href="#menu">Explorar el menú</a>
                        <a class="btn btn-outline" id="storyInstagram" href="https://www.instagram.com/torogallo_oficial/?hl=en" target="_blank" rel="noopener">Síguenos en Instagram</a>
                    </div>
                </div>
            </div>
        </section>

        <section class="local-section" id="local" aria-labelledby="localTitle">
            <div class="section-wrap">
                <div class="section-heading reveal">
                    <div>
                        <span class="section-kicker">El local</span>
                        <h2 id="localTitle">Donde el fuego<br>se hace fiesta.</h2>
                    </div>
                    <p class="local-intro">Frente al elevado de Yaritagua, con la parrilla encendida y la sazón de siempre. Toca una foto para verla en grande.</p>
                </div>
                <div class="local-grid reveal">
                    <button class="local-photo local-photo-tall" type="button" data-lightbox="assets/img/local/local-aerea.jpg" data-caption="La casa de noche · Vista desde el elevado">
                        <img src="assets/img/local/local-aerea.jpg" alt="Vista aérea nocturna del restaurante TORO GALLO en Yaritagua" loading="lazy">
                        <span class="local-photo-cap"><strong>La casa</strong><span>Yaritagua, de noche</span></span>
                    </button>
                    <button class="local-photo" type="button" data-lightbox="assets/img/local/local-fachada.jpg" data-caption="Fachada iluminada · Vía de servicio">
                        <img src="assets/img/local/local-fachada.jpg" alt="Fachada iluminada del restaurante TORO GALLO" loading="lazy">
                        <span class="local-photo-cap"><strong>La fachada</strong><span>Frente al elevado</span></span>
                    </button>
                    <button class="local-photo" type="button" data-lightbox="assets/img/local/local-salon.jpg" data-caption="Salón y barra principal · Para quedarse">
                        <img src="assets/img/local/local-salon.jpg" alt="Interior del salón y barra de TORO GALLO" loading="lazy">
                        <span class="local-photo-cap"><strong>El salón</strong><span>Para quedarse</span></span>
                    </button>
                </div>
            </div>
        </section>

        <section class="location-section" id="ubicacion" hidden>
            <div class="section-wrap location-grid">
                <div class="location-copy reveal">
                    <span class="section-kicker">Encuéntranos</span>
                    <h2>Frente al elevado.<br>Vía de servicio.</h2>
                    <p class="location-address" id="locationAddress"></p>
                    <p class="location-landmark" id="locationLandmark"></p>
                    <div class="location-actions">
                        <a class="btn btn-primary" id="locationDirections" href="#" target="_blank" rel="noopener">Cómo llegar</a>
                        <a class="btn btn-outline" id="locationWhatsapp" href="https://wa.me/584125887722" target="_blank" rel="noopener">Escríbenos</a>
                    </div>
                </div>
                <div class="location-map reveal">
                    <div id="locationMap" class="location-map-container"></div>
                    <div class="location-map-fallback" hidden>
                        <img src="assets/img/local/local-fachada.jpg" alt="Fachada de TORO GALLO" class="location-fallback-img">
                        <div class="location-fallback-actions">
                            <a class="btn btn-primary" href="#" target="_blank" rel="noopener" id="fallbackDirections">Ver en Google Maps</a>
                            <a class="btn btn-outline" href="https://wa.me/584125887722?text=Hola%20TORO%20GALLO,%20quiero%20visitarlos." target="_blank" rel="noopener">Escríbenos por WhatsApp</a>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="cta-strip">
            <div class="section-wrap cta-strip-inner">
                <div>
                    <span class="section-kicker">Hoy se come rico</span>
                    <h2>Tu pedido, listo para<br>caer parado.</h2>
                </div>
                <div class="cta-strip-actions">
                    <button class="btn btn-cream btn-lg" type="button" data-open-cart>Revisar mi pedido</button>
                    <a class="btn btn-ghost btn-lg" href="https://wa.me/584125887722?text=Hola%20TORO%20GALLO%2C%20quiero%20hacer%20un%20pedido." target="_blank" rel="noopener">Pedir por WhatsApp</a>
                </div>
            </div>
        </section>

        <footer class="site-footer">
            <div class="section-wrap footer-grid">
                <div class="footer-brand">
                    <img src="assets/img/logo-mark-192.png" alt="TORO GALLO" width="62" height="62">
                    <div>
                        <strong>TORO GALLO</strong>
                        <p>Sabor que viene desde 1979.<br>Yaritagua, Yaracuy.</p>
                    </div>
                </div>
                <div class="footer-col">
                    <span class="footer-label">Visítanos</span>
                    <p id="footerAddress">Autopista Centro-Occidental Cimarrón Andresote, vía de servicio, frente al elevado de Yaritagua.</p>
                    <a id="footerMapLink" href="#ubicacion">Ver mapa y cómo llegar →</a>
                    <span class="footer-label">Horario</span>
                    <p id="footerHours">Viernes y sábado: 7:00 a. m. – 12:00 a. m.<br>Domingo a jueves: 7:00 a. m. – 11:00 p. m.</p>
                </div>
                <div class="footer-col">
                    <span class="footer-label">Contacto</span>
                    <a href="https://wa.me/584125887722" target="_blank" rel="noopener">WhatsApp +58 412-5887722</a>
                    <div class="footer-social" id="footerSocial" hidden></div>
                    <a class="footer-google-review" href="#" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:7px;margin-top:10px;color:var(--cream);text-decoration:none;border:1px solid rgba(240,181,77,.25);padding:7px 12px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;">
                        <span>⭐</span> Déjanos tu reseña en Google
                    </a>
                </div>
                <div class="footer-col footer-col-last">
                    <span class="footer-label">Pagos</span>
                    <div class="payment-logos">
                        <span>Pago Móvil</span><span>Zelle</span><span>USD</span><span>Punto</span><span>C2P</span>
                    </div>
                    <button class="install-btn" id="installAppBtn" type="button" hidden>Instalar la app</button>
                    <a class="footer-admin" href="admin/">Acceso administrativo</a>
                    <a class="footer-admin" href="transporte/">Soy repartidor</a>
                </div>
            </div>
            <div class="section-wrap footer-bottom">
                <span>© <?= date('Y') ?> TORO GALLO. Todos los derechos reservados.</span>
                <span>Hecho en Yaritagua con fuego y sazón.</span>
            </div>
        </footer>
    </main>

    <div class="mobile-cart-bar" id="mobileCartBar" hidden>
        <div class="mobile-cart-info">
            <span class="mobile-cart-count" id="mobileCartCount">0 productos</span>
            <strong id="mobileCartTotal">$0.00</strong>
        </div>
        <button class="btn btn-primary" type="button" data-open-cart>Ver pedido <span>→</span></button>
    </div>

    <aside class="guide-widget" aria-label="Ayuda para hacer pedidos">
        <section class="guide-panel" id="guidePanel" aria-labelledby="guideTitle" hidden>
            <header class="guide-panel-head">
                <div>
                    <span class="guide-kicker">Guía de TORO GALLO</span>
                    <h2 id="guideTitle">¿Qué te gustaría pedir?</h2>
                </div>
                <button class="guide-close" type="button" data-guide-close aria-label="Cerrar ayuda">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
                </button>
            </header>
            <div class="guide-messages" id="guideMessages" role="log" aria-live="polite" aria-relevant="additions text">
                <div class="guide-message guide-message-assistant">
                    <p>¡Hola! Puedo orientarte y buscar platos en el menú.</p>
                    <ol>
                        <li>Elige un plato y pulsa <strong>+</strong> para ver opciones y agregarlo.</li>
                        <li>Abre <strong>Ver pedido</strong> para revisar tu selección.</li>
                        <li>Elige entrega, completa tus datos y confirma el pedido.</li>
                    </ol>
                    <div class="guide-actions">
                        <button class="guide-action" type="button" data-guide-filter="">Explorar menú</button>
                        <button class="guide-action guide-action-secondary" type="button" data-guide-cart>Ver pedido</button>
                    </div>
                </div>
            </div>
            <div class="guide-suggestions" aria-label="Preguntas sugeridas">
                <button type="button" data-guide-prompt="¿Cómo hago un pedido?">¿Cómo pido?</button>
                <button type="button" data-guide-prompt="Ver parrillas">Parrillas</button>
                <button type="button" data-guide-prompt="Ver bebidas">Bebidas</button>
            </div>
            <form class="guide-form" id="guideForm">
                <label class="sr-only" for="guideInput">Pregunta o plato que buscas</label>
                <input id="guideInput" name="question" type="search" maxlength="120" placeholder="Busca un plato o pregunta…" autocomplete="off">
                <button type="submit" aria-label="Enviar pregunta">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 16-8-5 16-3-7-8-1Z"/><path d="m12 13 4-5"/></svg>
                </button>
            </form>
            <p class="guide-privacy">Consulta el menú cargado aquí; no envía datos ni pedidos.</p>
        </section>
        <button class="guide-toggle" id="guideToggle" type="button" data-guide-toggle aria-controls="guidePanel" aria-expanded="false" aria-label="Abrir guía de pedidos">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a10 10 0 1 0-5.3-1.5L3 22l1.5-3.7A9.9 9.9 0 0 0 12 22Z"/><path d="M9.6 9a2.5 2.5 0 1 1 4.5 1.5c-1.2 1.2-2.1 1.5-2.1 3M12 17.5v.1"/></svg>
            <span>Ayuda</span>
        </button>
    </aside>

    <nav class="bottom-nav" aria-label="Navegación de app">
        <a href="#inicio" class="bottom-nav-item is-active" data-nav-home>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z"/></svg>
            <span>Inicio</span>
        </a>
        <a href="#menu" class="bottom-nav-item" data-nav-menu>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v7a3 3 0 0 0 3 3v6M7 4v7M11 4v7M17 4c-2 2-2 6 0 8v8"/></svg>
            <span>Menú</span>
        </a>
        <button type="button" class="bottom-nav-item" data-open-orders>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/></svg>
            <span>Pedidos</span>
        </button>
        <button type="button" class="bottom-nav-item" data-open-account>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
            <span>Cuenta</span>
        </button>
    </nav>

    <div class="photo-lightbox" id="photoLightbox" hidden role="dialog" aria-modal="true" aria-label="Foto del local">
        <button class="lightbox-close" type="button" data-lightbox-close aria-label="Cerrar foto">✕</button>
        <figure class="lightbox-figure">
            <img id="lightboxImage" src="" alt="">
            <figcaption id="lightboxCaption"></figcaption>
        </figure>
    </div>

    <div class="modal-root" id="modalRoot" hidden></div>
    <div class="toast-stack" id="toastStack" aria-live="polite" aria-atomic="true"></div>
    <div class="offline-banner" id="offlineBanner" hidden>Sin conexión. Revisa tu internet para enviar el pedido.</div>
</div>

<noscript>
    <div class="noscript">Activa JavaScript para armar tu pedido y disfrutar de TORO GALLO.</div>
</noscript>

<script>
    window.TG_CONFIG = {
        version: <?= json_encode($version) ?>,
        whatsapp: '584125887722'
    };
</script>
<script src="assets/js/app.js?v=<?= $version ?>" defer></script>
</body>
</html>
