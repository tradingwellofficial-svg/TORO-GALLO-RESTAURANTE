/* =========================================================
   TORO GALLO · Customer PWA
   Vanilla JS, no build step.
   ========================================================= */
(() => {
    'use strict';

    const API_URL = 'api/index.php?action=';
    const TG_CONFIG = window.TG_CONFIG || { whatsapp: '584125887722', version: '1.0.0' };
    const STORAGE = {
        cart: 'tg_cart_v1',
        currency: 'tg_currency_v1',
        customer: 'tg_customer_v1',
        orders: 'tg_orders_v1'
    };
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const STATUS_STEPS = {
        delivery: [
            ['pending_confirmation', 'Recibido'],
            ['confirmed', 'Confirmado'],
            ['preparing', 'Preparando'],
            ['ready', 'Listo'],
            ['on_the_way', 'En camino'],
            ['delivered', 'Entregado']
        ],
        pickup: [
            ['pending_confirmation', 'Recibido'],
            ['confirmed', 'Confirmado'],
            ['preparing', 'Preparando'],
            ['ready', 'Listo'],
            ['delivered', 'Retirado']
        ],
        dinein: [
            ['pending_confirmation', 'Recibido'],
            ['confirmed', 'Confirmado'],
            ['preparing', 'Preparando'],
            ['ready', 'En mesa'],
            ['delivered', 'Entregado']
        ]
    };

    const PAYMENT_META = {
        pago_movil: { label: 'Pago Móvil', icon: '📱', short: 'Banco · referencia' },
        transferencia: { label: 'Transferencia bancaria', icon: '🏦', short: 'Banco · cuenta destino' },
        zelle: { label: 'Zelle', icon: '💵', short: 'USD digital' },
        efectivo_usd: { label: 'Efectivo USD', icon: '💵', short: 'Paga al recibir' },
        punto_venta: { label: 'Punto de venta', icon: '💳', short: 'Débito / crédito' },
        c2p: { label: 'C2P', icon: '🏦', short: 'Cobro bancario' }
    };

    const SOCIAL_LINKS = [
        ['instagram_url', 'Instagram', 'IG'],
        ['facebook_url', 'Facebook', 'f'],
        ['tiktok_url', 'TikTok', 'TT'],
        ['threads_url', 'Threads', '@'],
        ['telegram_url', 'Telegram', 'TG'],
        ['x_url', 'X', 'X'],
        ['youtube_url', 'YouTube', 'YT'],
        ['twitch_url', 'Twitch', 'TV'],
        ['discord_url', 'Discord', 'DC'],
        ['linkedin_url', 'LinkedIn', 'in']
    ];

    const TG = {
        data: null,
        settings: null,
        categories: [],
        products: [],
        zones: [],
        currency: localStorage.getItem(STORAGE.currency) || 'dual',
        cart: safeParse(localStorage.getItem(STORAGE.cart), []),
        savedOrders: safeParse(localStorage.getItem(STORAGE.orders), []),
        lastOrder: safeParse(localStorage.getItem('tg_last_order'), null),
        favorites: null,
        activeCategory: 'all',
        search: '',
        productConfig: null,
        checkout: null,
        currentModal: null,
        lastTrackedOrder: null,
        installPrompt: null,
        bootstrapLoaded: false,
        modalReturnFocus: null
    };

    /* ================= Utilities ================= */

    function safeParse(value, fallback) {
        try {
            const parsed = JSON.parse(value);
            return parsed ?? fallback;
        } catch {
            return fallback;
        }
    }

    function esc(value) {
        return String(value ?? '')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    }

    function normalizeText(value) {
        return String(value ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    }

    function usd(value) {
        return '$' + Number(value || 0).toFixed(2);
    }

    function bs(value) {
        const numeric = Number(value || 0);
        const formatted = new Intl.NumberFormat('es-VE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(numeric);
        return 'Bs ' + formatted;
    }

    function rate() {
        return Number(TG.settings?.exchange_rate || 0) || 1;
    }

    function toBs(amountUsd) {
        return Number(amountUsd || 0) * rate();
    }

    function priceMarkup(amountUsd, from = false) {
        const prefix = from ? '<span class="product-price-from">Desde</span>' : '';
        if (TG.currency === 'usd') {
            return `${prefix}<span class="product-price">${usd(amountUsd)}</span>`;
        }
        if (TG.currency === 'bs') {
            return `${prefix}<span class="product-price">${bs(toBs(amountUsd))}</span>`;
        }
        return `${prefix}<span class="product-price">${usd(amountUsd)}</span><span class="product-price-secondary">${bs(toBs(amountUsd))}</span>`;
    }

    function moneyInline(amountUsd) {
        if (TG.currency === 'usd') return usd(amountUsd);
        if (TG.currency === 'bs') return bs(toBs(amountUsd));
        return `${usd(amountUsd)} · ${bs(toBs(amountUsd))}`;
    }

    function safeNumber(value, fallback = 0) {
        const n = Number(value);
        return Number.isFinite(n) ? n : fallback;
    }

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function digits(value) {
        return String(value ?? '').replace(/\D+/g, '');
    }

    function setByPath(object, path, value) {
        const parts = path.split('.');
        let target = object;
        for (let i = 0; i < parts.length - 1; i++) {
            const key = parts[i];
            if (!target[key] || typeof target[key] !== 'object') {
                target[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
            }
            target = target[key];
        }
        target[parts[parts.length - 1]] = value;
    }

    function getByPath(object, path, fallback = '') {
        return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), object) ?? fallback;
    }

    function saveCart() {
        localStorage.setItem(STORAGE.cart, JSON.stringify(TG.cart));
        renderCartIndicators();
    }

    function saveSavedOrders() {
        localStorage.setItem(STORAGE.orders, JSON.stringify(TG.savedOrders.slice(0, 15)));
    }

    function cartCount() {
        return TG.cart.reduce((sum, item) => sum + safeNumber(item.qty, 0), 0);
    }

    function cartSubtotal() {
        return TG.cart.reduce((sum, item) => sum + safeNumber(item.unit_price, 0) * safeNumber(item.qty, 0), 0);
    }

    async function loadFavorites() {
        const phone = defaultCustomer().phone;
        if (!phone) return;
        try {
            const data = await api(`favorites/list?phone=${encodeURIComponent(phone)}`, { quiet: true });
            TG.favorites = new Set(Array.isArray(data?.favorites) ? data.favorites : []);
        } catch {
            TG.favorites = new Set();
        }
        renderProducts();
        renderFeatured();
        renderAccountModal();
    }

    async function toggleFavorite(productId, btn) {
        const phone = defaultCustomer().phone;
        if (!phone) {
            toast('Indica tu teléfono en Mi cuenta para usar favoritos.', 'error');
            return;
        }
        try {
            const data = await api('favorites/toggle', {
                method: 'POST',
                body: { phone, product_id: productId }
            });
            if (!TG.favorites) TG.favorites = new Set();
            if (data.favorited) {
                TG.favorites.add(productId);
                toast('Agregado a favoritos ❤️', 'success');
            } else {
                TG.favorites.delete(productId);
                toast('Quitado de favoritos', 'info');
            }
            if (btn) btn.classList.toggle('is-fav', data.favorited);
            renderProducts();
            renderFeatured();
            renderAccountModal();
        } catch (error) {
            toast(error.message || 'No se pudo actualizar favoritos.', 'error');
        }
    }

    function toast(message, type = 'info') {
        const stack = $('#toastStack');
        if (!stack) return;
        const node = document.createElement('div');
        node.className = `toast ${type === 'error' ? 'is-error' : type === 'success' ? 'is-success' : ''}`;
        node.innerHTML = `<span class="toast-icon">${type === 'error' ? '!' : type === 'success' ? '✓' : '◆'}</span><span>${esc(message)}</span>`;
        stack.appendChild(node);
        window.setTimeout(() => {
            node.classList.add('is-leaving');
            window.setTimeout(() => node.remove(), 260);
        }, 3600);
    }

    /* Reintenta ante cortes de red momentáneos (solo lecturas y el inicio de sesión,
       que son seguros de repetir; nunca reenvía pedidos ni cambios). */
    async function fetchRetry(url, config) {
        const safe = String(config.method || 'GET').toUpperCase() === 'GET' || /login/i.test(url);
        const waits = safe ? [500, 1500] : [];
        for (let attempt = 0; ; attempt++) {
            try {
                return await fetch(url, config);
            } catch (error) {
                if (attempt >= waits.length) throw error;
                await new Promise(resolve => window.setTimeout(resolve, waits[attempt]));
            }
        }
    }

    async function api(action, options = {}) {
        const { method = 'GET', body = null, quiet = false, params = null } = options;
        const config = {
            method,
            credentials: 'same-origin',
            headers: { 'Accept': 'application/json' }
        };
        if (body !== null) {
            config.headers['Content-Type'] = 'application/json; charset=utf-8';
            config.body = JSON.stringify(body);
        }
        const url = new URL(API_URL + encodeURIComponent(action), window.location.href);
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
            });
        }
        let response;
        try {
            response = await fetchRetry(url.toString(), config);
        } catch (error) {
            if (!quiet) toast('No pudimos conectar. Revisa tu conexión.', 'error');
            throw new Error('Sin conexión con el servidor.');
        }
        let payload = null;
        try {
            payload = await response.json();
        } catch {
            throw new Error('El servidor respondió de forma inesperada.');
        }
        if (!response.ok || !payload?.ok) {
            throw new Error(payload?.error || 'No pudimos completar la operación.');
        }
        return payload.data;
    }

    function formatDate(value) {
        if (!value) return '—';
        const date = new Date(String(value).replace(' ', 'T'));
        if (Number.isNaN(date.getTime())) return String(value);
        return new Intl.DateTimeFormat('es-VE', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    }

    function copyText(value, successMessage = 'Copiado') {
        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(String(value)).then(() => toast(successMessage, 'success')).catch(() => {
                fallbackCopy(value);
            });
        } else {
            fallbackCopy(value);
        }
    }

    function fallbackCopy(value) {
        const area = document.createElement('textarea');
        area.value = String(value);
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        try {
            document.execCommand('copy');
            toast('Copiado', 'success');
        } catch {
            toast('No se pudo copiar.', 'error');
        }
        area.remove();
    }

    /* ================= Experiencia festiva ================= */
    function caracasDateParts() {
        const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
        return Object.fromEntries(fmt.formatToParts(new Date()).filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
    }

    function countdownParts(ms) {
        const seconds = Math.max(0, Math.floor(ms / 1000));
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        return { days, hours, minutes, seconds: secs };
    }

    function festiveCountdownHTML(ms) {
        const t = countdownParts(ms);
        const clock = (value) => String(value).padStart(2, '0');
        return `<div class="newyear-countdown" aria-label="Cuenta regresiva para Año Nuevo"><div><strong>${clock(t.days)}</strong><span>DÍAS</span></div><i>:</i><div><strong>${clock(t.hours)}</strong><span>HORAS</span></div><i>:</i><div><strong>${clock(t.minutes)}</strong><span>MIN</span></div><i>:</i><div><strong>${clock(t.seconds)}</strong><span>SEG</span></div></div>`;
    }

    function renderSeasonalExperience() {
        const panel = $('#tgFestivePanel');
        const farewell = $('#tgFestiveFarewell');
        if (!panel && !farewell) return;
        const p = caracasDateParts();
        const { year, month, day } = p;
        const isHalloween = month === 10 && (day === 30 || day === 31);
        const isChristmas = month === 12 && day >= 20 && day <= 25;
        const isNewYearCountdown = month === 12 && day >= 26 && day <= 31;
        const isNewYearDay = month === 1 && day === 1;
        let event = 'welcome';
        if (isHalloween) event = 'halloween';
        else if (isChristmas) event = 'christmas';
        else if (isNewYearCountdown || isNewYearDay) event = 'newyear';
        const targetYear = month === 12 ? year + 1 : year;
        const targetAt = Date.UTC(targetYear, 0, 1, 4, 0, 0);
        const remaining = targetAt - Date.now();
        const soundButton = `<button type="button" class="festive-sound-btn" data-festive-sound>${TG.festiveSoundEnabled ? '🔊 Sonido activado' : '🔈 Activar sonido de fuegos artificiales'}</button>`;
        let panelHTML = '';
        if (event === 'halloween') {
            panelHTML = `<div class="festive-card halloween"><span class="festive-label">Una noche especial</span><strong>🎃 ¡Feliz Halloween!</strong><p>Que tu noche esté llena de sorpresas, alegría y mucho sabor. TORO GALLO te espera.</p></div>`;
        } else if (event === 'christmas') {
            panelHTML = `<div class="festive-card christmas"><span class="festive-label">Tradición para compartir</span><strong>🎄 ¡Feliz Navidad!</strong><p>Que la mesa se llene de unión, alegría y buenos momentos. Gracias por celebrar con TORO GALLO.</p></div>`;
        } else if (event === 'newyear' && isNewYearCountdown && remaining > 0) {
            panelHTML = `<div class="festive-card newyear"><span class="festive-label">La cuenta regresiva comenzó</span><strong>✨ Recibamos juntos el 2027</strong><p>Falta poco para celebrar un nuevo año. La cuenta termina a medianoche, hora de Venezuela.</p>${festiveCountdownHTML(remaining)}${soundButton}<small>El sonido se activa solo cuando lo autorizas.</small></div>`;
        } else if (event === 'newyear') {
            panelHTML = `<div class="festive-card newyear"><span class="festive-label">Un nuevo comienzo</span><strong>🎆 ¡Feliz Año Nuevo ${year}!</strong><p>Gracias por acompañarnos. Que este año llegue lleno de salud, prosperidad y grandes momentos alrededor de la mesa.</p>${soundButton}</div>`;
        } else {
            panelHTML = `<div class="festive-card welcome"><span class="festive-label">Desde 1979 · Yaritagua</span><strong>🍽️ Bienvenido a TORO GALLO</strong><p>Nos alegra recibirte. Preparamos cada pedido con tradición, sabor y atención.</p></div>`;
        }
        if (panel) panel.innerHTML = panelHTML;
        if (farewell) {
            const message = event === 'halloween' ? '¡Que tengas una noche de Halloween divertida y deliciosa!' : event === 'christmas' ? 'Gracias por compartir la Navidad con nosotros. ¡Felices fiestas!' : event === 'newyear' ? '¡Gracias por ser parte de nuestra historia! Vamos por un 2027 extraordinario.' : '¡Gracias por visitarnos! Te esperamos pronto para compartir más sabor.';
            farewell.innerHTML = `<div class="festive-farewell-inner"><span>❤️</span><p>${message}</p><small>TORO GALLO · Sabor que viene desde 1979</small></div>`;
        }
        const yearNode = $('#tgCopyrightYear');
        if (yearNode) yearNode.textContent = String(p.year);
        if (event === 'newyear' && isNewYearDay && remaining <= 0 && remaining > -300000) {
            const key = `tg_newyear_${year}_fireworks`;
            try { if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, '1'); launchFestiveFireworks(); } } catch { launchFestiveFireworks(); }
        }
    }

    function festiveAudioContext() {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        if (!TG.festiveAudioContext) TG.festiveAudioContext = new AudioCtor();
        return TG.festiveAudioContext;
    }

    async function toggleFestiveSound() {
        TG.festiveSoundEnabled = !TG.festiveSoundEnabled;
        if (TG.festiveSoundEnabled) {
            const ctx = festiveAudioContext();
            if (!ctx) { TG.festiveSoundEnabled = false; toast('Este navegador no permite reproducir el sonido festivo.', 'error'); return; }
            try { await ctx.resume(); } catch { TG.festiveSoundEnabled = false; toast('No se pudo activar el sonido.', 'error'); }
        }
        renderSeasonalExperience();
        toast(TG.festiveSoundEnabled ? 'Sonido festivo activado.' : 'Sonido festivo silenciado.', 'success');
    }

    function playFestiveFireworksSound() {
        if (!TG.festiveSoundEnabled) return;
        const ctx = festiveAudioContext();
        if (!ctx || ctx.state !== 'running') return;
        const start = ctx.currentTime + 0.04;
        [0, 0.8, 1.55, 2.35, 3.1, 4.0].forEach((offset, index) => {
            const t = start + offset;
            const rocket = ctx.createOscillator();
            const rocketGain = ctx.createGain();
            rocket.type = 'sawtooth';
            rocket.frequency.setValueAtTime(260 + index * 20, t);
            rocket.frequency.exponentialRampToValueAtTime(950 + index * 30, t + 0.42);
            rocketGain.gain.setValueAtTime(0.0001, t);
            rocketGain.gain.exponentialRampToValueAtTime(0.045, t + 0.12);
            rocketGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
            rocket.connect(rocketGain); rocketGain.connect(ctx.destination); rocket.start(t); rocket.stop(t + 0.54);
            const length = Math.floor(ctx.sampleRate * 0.42);
            const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
            const noise = ctx.createBufferSource(); noise.buffer = buffer;
            const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 1100 + index * 120;
            const popGain = ctx.createGain(); popGain.gain.setValueAtTime(0.0001, t + 0.35);
            popGain.gain.exponentialRampToValueAtTime(0.12, t + 0.39); popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
            noise.connect(filter); filter.connect(popGain); popGain.connect(ctx.destination); noise.start(t + 0.35); noise.stop(t + 0.8);
        });
    }

    function launchFestiveFireworks() {
        const canvas = $('#festiveFireworks');
        if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const resize = () => { canvas.width = Math.max(1, window.innerWidth * dpr); canvas.height = Math.max(1, window.innerHeight * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
        resize();
        canvas.classList.add('is-active');
        const rockets = []; const particles = [];
        const started = performance.now(); let lastLaunch = 0; let animationId = 0;
        const width = () => window.innerWidth; const height = () => window.innerHeight;
        function explode(rocket) {
            const count = 48 + Math.floor(Math.random() * 26);
            for (let i = 0; i < count; i++) {
                const angle = Math.PI * 2 * i / count + Math.random() * 0.08;
                const speed = 1.1 + Math.random() * 3.5;
                particles.push({ x: rocket.x, y: rocket.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.1 + Math.random() * 1.2, age: 0, hue: rocket.hue, size: 1.1 + Math.random() * 1.8 });
            }
        }
        function frame(now) {
            const elapsed = now - started;
            ctx.clearRect(0, 0, width(), height());
            if (elapsed < 5600 && now - lastLaunch > 370) {
                rockets.push({ x: width() * (0.12 + Math.random() * 0.76), y: height() + 10, target: height() * (0.16 + Math.random() * 0.42), hue: Math.floor(Math.random() * 360) });
                lastLaunch = now;
            }
            for (let i = rockets.length - 1; i >= 0; i--) {
                const rocket = rockets[i]; rocket.y -= 8.5;
                ctx.beginPath(); ctx.strokeStyle = 'rgba(255,245,220,.85)'; ctx.lineWidth = 2; ctx.moveTo(rocket.x, rocket.y + 16); ctx.lineTo(rocket.x, rocket.y); ctx.stroke();
                if (rocket.y <= rocket.target) { explode(rocket); rockets.splice(i, 1); }
            }
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i]; p.age += 0.016; p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.vx *= 0.992;
                const alpha = Math.max(0, 1 - p.age / p.life);
                ctx.beginPath(); ctx.fillStyle = `hsla(${p.hue},100%,68%,${alpha})`; ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
                if (p.age >= p.life) particles.splice(i, 1);
            }
            if (elapsed < 7200 || rockets.length || particles.length) animationId = requestAnimationFrame(frame);
            else { cancelAnimationFrame(animationId); canvas.classList.remove('is-active'); ctx.clearRect(0, 0, width(), height()); }
        }
        playFestiveFireworksSound();
        animationId = requestAnimationFrame(frame);
    }

    function initSeasonalExperience() {
        renderSeasonalExperience();
        window.setInterval(renderSeasonalExperience, 1000);
        document.addEventListener('click', event => {
            const button = event.target instanceof Element ? event.target.closest('[data-festive-sound]') : null;
            if (button) { event.preventDefault(); toggleFestiveSound(); }
        });
        window.addEventListener('resize', () => { const canvas = $('#festiveFireworks'); if (canvas?.classList.contains('is-active')) { const ctx = canvas.getContext('2d'); const dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = window.innerWidth * dpr; canvas.height = window.innerHeight * dpr; ctx?.setTransform(dpr, 0, 0, dpr, 0, 0); } });
    }

    /* ================= Boot ================= */

    async function init() {
        bindGlobalEvents();
        setupPWA();
        syncCurrencyUI();
        renderCartIndicators();
        setupRevealObserver();
        initSeasonalExperience();
        initHeroGallery();
        initPhotoLightbox();

        try {
            await loadBootstrap();
            TG.bootstrapLoaded = true;
            renderEverything();
            await loadFavorites();
            revalidateCart();
            renderCartIndicators();
            window.setInterval(refreshBootstrap, 10 * 60 * 1000);
        } catch (error) {
            renderBootError(error.message);
        }
    }

    async function loadBootstrap() {
        const data = await api('bootstrap', { quiet: true });
        applyBootstrap(data);
    }

    function applyBootstrap(data) {
        TG.data = data;
        TG.settings = data.settings || {};
        TG.categories = data.categories || [];
        TG.zones = data.zones || [];
        TG.products = TG.categories.flatMap(category =>
            (category.products || []).map(product => ({
                ...product,
                category_name: category.name,
                category_slug: category.slug,
                category_emoji: category.emoji,
                accent: category.accent || '#d94327'
            }))
        );
    }

    async function refreshBootstrap() {
        if (!TG.bootstrapLoaded || document.hidden) return;
        try {
            const data = await api('bootstrap', { quiet: true });
            applyBootstrap(data);
            revalidateCart();
            renderCartIndicators();
            syncCurrencyUI();
            if (!TG.currentModal || TG.currentModal === 'tracker') {
                renderEverything();
            } else {
                renderRateBadge();
                renderOpenStatus();
            }
            if (TG.currentModal === 'account') renderAccountModal();
        } catch {
            // Silent: keep the app usable with the last known catalog.
        }
    }

    function renderBootError(message) {
        const grid = $('#productGrid');
        if (grid) {
            grid.innerHTML = `
                <div class="page-load-error" style="grid-column:1/-1">
                    <span>🔥</span>
                    <h2>No pudimos abrir el menú</h2>
                    <p>${esc(message || 'Revisa tu conexión e intenta nuevamente.')}</p>
                    <button class="btn btn-primary" type="button" onclick="location.reload()">Reintentar</button>
                </div>
            `;
        }
        const announcements = $('#announcementText');
        if (announcements) announcements.textContent = 'Estamos actualizando el menú. Escríbenos por WhatsApp si necesitas ayuda.';
    }

    function renderEverything() {
        renderCategoryBar();
        renderFeatured();
        renderProducts();
        renderOpenStatus();
        renderRateBadge();
        renderFooterDetails();
        syncCurrencyUI();
    }

    /* ================= Public render ================= */

    function productSearchText(product) {
        return normalizeText([
            product.name,
            product.description,
            product.category_name,
            ...(product.option_groups || []).flatMap(group => (group.options || []).map(option => option.name))
        ].join(' '));
    }

    function filteredProducts() {
        const query = normalizeText(TG.search);
        return TG.products.filter(product => {
            const inCategory = TG.activeCategory === 'all' || product.category_slug === TG.activeCategory;
            if (!inCategory) return false;
            if (!query) return true;
            return productSearchText(product).includes(query);
        });
    }

    function renderCategoryBar() {
        const bar = $('#categoryBar');
        if (!bar) return;
        const allCount = TG.products.length;
        const tabs = [
            `<button class="category-tab ${TG.activeCategory === 'all' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${TG.activeCategory === 'all'}" data-category="all"><span class="cat-emoji">🔥</span>Todo <span style="opacity:.55">${allCount}</span></button>`,
            ...TG.categories.filter(category => (category.products || []).length > 0).map(category => `
                <button class="category-tab ${TG.activeCategory === category.slug ? 'is-active' : ''}" type="button" role="tab" aria-selected="${TG.activeCategory === category.slug}" data-category="${esc(category.slug)}">
                    <span class="cat-emoji">${esc(category.emoji)}</span>${esc(category.name)}
                </button>
            `)
        ];
        bar.innerHTML = tabs.join('');
    }

    function productCardHTML(product, index = 0) {
        const price = safeNumber(product.base_price, 0);
        const hasVariants = (product.variants || []).length > 0;
        const inStock = product.in_stock !== false;
        const badge = !inStock
            ? '<span class="product-badge soldout-badge">Agotado</span>'
            : product.badge
                ? `<span class="product-badge">${esc(product.badge)}</span>`
                : '';
        const catTag = `<span class="product-cat-tag">${esc(product.category_emoji)} ${esc(product.category_name.split('·').pop().trim())}</span>`;
        return `
            <article class="product-card${inStock ? '' : ' is-soldout'}" style="--card-accent:${esc(product.accent)};animation-delay:${Math.min(index, 12) * 28}ms" data-product-id="${product.id}" tabindex="0" role="button" aria-label="Ver ${esc(product.name)}">
                <div class="product-visual">
                    ${badge}${catTag}
                    <span class="product-emoji">${esc(product.emoji || '🍽️')}</span>
                </div>
                <div class="product-body">
                    <div class="product-title-row">
                        <h3 class="product-title">${esc(product.name)}</h3>
                    </div>
                    <p class="product-desc">${esc(product.description || 'Preparado al momento con el sabor de TORO GALLO.')}</p>
                    <div class="product-bottom">
                        <div class="product-price-block">
                            ${priceMarkup(price, hasVariants)}
                        </div>
                        ${inStock ? `
                            <button type="button" class="product-add-btn" data-product-id="${product.id}" aria-label="Agregar ${esc(product.name)}">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                            </button>
                            <button type="button" class="product-fav-btn ${TG.favorites?.has(Number(product.id)) ? 'is-fav' : ''}" data-product-id="${product.id}" aria-label="${TG.favorites?.has(Number(product.id)) ? 'Quitar de favoritos' : 'Agregar a favoritos'}">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z"/></svg>
                            </button>
                        ` : '<span class="product-soldout">No disponible</span>'}
                    </div>
                </div>
            </article>
        `;
    }

    function renderProducts() {
        const grid = $('#productGrid');
        const empty = $('#emptyState');
        const count = $('#menuResultCount');
        if (!grid) return;
        const products = filteredProducts();
        if (count) {
            const cat = TG.activeCategory === 'all' ? 'todo el menú' : (TG.categories.find(c => c.slug === TG.activeCategory)?.name || 'esta categoría');
            count.textContent = `${products.length} ${products.length === 1 ? 'plato' : 'platos'} en ${cat}${TG.search ? ` para “${TG.search}”` : ''}`;
        }
        if (!products.length) {
            grid.innerHTML = '';
            if (empty) empty.hidden = false;
        } else {
            if (empty) empty.hidden = true;
            grid.innerHTML = products.map(productCardHTML).join('');
            attachRevealToCards();
        }
    }

    function renderFeatured() {
        const grid = $('#featuredGrid');
        if (!grid) return;
        const featured = TG.products.filter(product => Number(product.featured) === 1).slice(0, 6);
        const items = featured.length ? featured : TG.products.slice(0, 6);
        grid.innerHTML = items.map((product, index) => {
            const markup = productCardHTML(product, index);
            return markup.replace('class="product-card"', 'class="product-card featured-card"');
        }).join('');
    }

    function renderOpenStatus() {
        const status = TG.settings?.open_status;
        if (!status) return;
        const hero = $('#heroStatus');
        if (hero) {
            hero.classList.toggle('is-open', Boolean(status.is_open));
            hero.classList.toggle('is-closed', !status.is_open);
            const strong = $('strong', hero);
            const span = $('span', hero);
            if (strong) strong.textContent = status.is_open ? 'Abierto ahora' : 'Cerrado';
            if (span) span.textContent = status.label || 'Horario de atención';
        }
        const hours = $('#announcementHours');
        if (hours) hours.textContent = status.label || 'Consulta horario';
        const announcement = $('#announcementText');
        if (announcement && TG.settings?.announcement) announcement.textContent = TG.settings.announcement;
    }

    function renderRateBadge() {
        const badge = $('#rateBadge');
        if (badge) {
            badge.textContent = `Tasa: Bs ${new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rate())} / USD`;
        }
    }

    function formatHour(value) {
        if (!value || !/^\d{2}:\d{2}$/.test(value)) return value || '';
        const [h, m] = value.split(':').map(Number);
        const suffix = h < 12 ? 'a. m.' : 'p. m.';
        const hour = h % 12 || 12;
        return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
    }

    function hoursSummary() {
        const hours = TG.settings?.business_hours || {};
        const days = [
            ['mon', 'Lunes'], ['tue', 'Martes'], ['wed', 'Miércoles'], ['thu', 'Jueves'],
            ['fri', 'Viernes'], ['sat', 'Sábado'], ['sun', 'Domingo']
        ];
        const groups = [];
        days.forEach(([key, name]) => {
            const row = hours[key];
            if (!row) return;
            const text = row.closed ? 'Cerrado' : `${formatHour(row.open)} – ${row.close === '00:00' ? '12:00 a. m.' : formatHour(row.close)}`;
            const last = groups[groups.length - 1];
            if (last && last.text === text && last.end === name) {
                // Adjacent days with same schedule are merged below.
            }
            groups.push({ day: name, text, key });
        });
        const merged = [];
        groups.forEach(group => {
            const last = merged[merged.length - 1];
            if (last && last.text === group.text) {
                last.days.push(group.day);
            } else {
                merged.push({ text: group.text, days: [group.day] });
            }
        });
        return merged.map(group => {
            const first = group.days[0];
            const last = group.days[group.days.length - 1];
            const label = group.days.length > 2 ? `${first} a ${last}` : group.days.join(' y ');
            return `${label}: ${group.text}`;
        }).join('<br>');
    }

    function safeExternalUrl(value) {
        const raw = String(value || '').trim();
        return /^https?:\/\//i.test(raw) ? raw : '';
    }

    function activeSocialLinks() {
        return SOCIAL_LINKS
            .map(([key, label, badge]) => ({
                key,
                label,
                badge,
                url: safeExternalUrl(TG.settings?.[key])
            }))
            .filter(item => item.url);
    }

    function socialLinksHTML(variant = 'account') {
        const className = variant === 'footer' ? 'footer-social-link' : 'account-link';
        return activeSocialLinks().map(item => `
            <a class="${className}" href="${esc(item.url)}" target="_blank" rel="noopener" aria-label="${esc(item.label)}">
                <span class="social-badge" aria-hidden="true">${esc(item.badge)}</span>
                <span>${esc(item.label)}</span>
            </a>
        `).join('');
    }

    function settingsMapEmbedUrl() {
        const lat = String(TG.settings?.map_lat ?? '').trim();
        const lng = String(TG.settings?.map_lng ?? '').trim();
        const zoom = Math.min(21, Math.max(3, safeNumber(TG.settings?.map_zoom, 16)));
        if (lat !== '' && lng !== '') {
            const latitude = Number(lat);
            const longitude = Number(lng);
            if (Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
                return `https://maps.google.com/maps?q=${latitude},${longitude}&z=${zoom}&output=embed`;
            }
        }
        const address = String(TG.settings?.address || '').trim();
        return address ? `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=${zoom}&output=embed` : '';
    }

    function settingsMapDirectionsUrl() {
        const lat = String(TG.settings?.map_lat ?? '').trim();
        const lng = String(TG.settings?.map_lng ?? '').trim();
        if (lat !== '' && lng !== '') {
            const latitude = Number(lat);
            const longitude = Number(lng);
            if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
                return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
            }
        }
        const address = String(TG.settings?.address || '').trim();
        return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '';
    }

    function renderFooterDetails() {
        const address = $('#footerAddress');
        if (address && TG.settings?.address) address.textContent = TG.settings.address;
        const hours = $('#footerHours');
        if (hours) hours.innerHTML = hoursSummary() || 'Consulta nuestro horario por WhatsApp.';
        const heroWhatsapp = $('#heroWhatsapp');
        if (heroWhatsapp && TG.settings?.whatsapp_number) {
            heroWhatsapp.href = `https://wa.me/${digits(TG.settings.whatsapp_number)}?text=${encodeURIComponent('Hola TORO GALLO, quiero hacer un pedido.')}`;
        }
        const storyInstagram = $('#storyInstagram');
        if (storyInstagram) {
            const url = safeExternalUrl(TG.settings?.instagram_url);
            if (url) {
                storyInstagram.href = url;
                storyInstagram.hidden = false;
            } else {
                storyInstagram.hidden = true;
            }
        }
        renderLocationSection();
        renderFooterSocial();
    }

    function renderLocationSection() {
        const section = $('#ubicacion');
        if (!section) return;
        const address = String(TG.settings?.address || '').trim();
        const landmark = String(TG.settings?.landmark || '').trim();
        const embed = settingsMapEmbedUrl();
        if (!address && !embed) {
            section.hidden = true;
            return;
        }
        section.hidden = false;
        const addressNode = $('#locationAddress');
        if (addressNode) addressNode.textContent = address;
        const landmarkNode = $('#locationLandmark');
        if (landmarkNode) {
            landmarkNode.textContent = landmark;
            landmarkNode.hidden = !landmark;
        }
        const frame = $('#locationMap');
        if (frame) {
            if (embed) {
                frame.src = embed;
                frame.closest('.location-map')?.removeAttribute('hidden');
            } else {
                frame.removeAttribute('src');
                frame.closest('.location-map')?.setAttribute('hidden', '');
            }
        }
        const directions = $('#locationDirections');
        if (directions) {
            const url = settingsMapDirectionsUrl();
            directions.href = url || '#';
            directions.hidden = !url;
        }
        const locationWhatsapp = $('#locationWhatsapp');
        if (locationWhatsapp) {
            locationWhatsapp.href = `https://wa.me/${digits(TG.settings?.whatsapp_number || TG_CONFIG.whatsapp)}?text=${encodeURIComponent('Hola TORO GALLO, quiero visitarlos.')}`;
        }
        const footerMapLink = $('#footerMapLink');
        if (footerMapLink) {
            const url = settingsMapDirectionsUrl();
            footerMapLink.href = url || '#ubicacion';
            footerMapLink.hidden = !url;
        }
        const googleReview = document.querySelector('.footer-google-review');
        if (googleReview && TG.settings?.google_review_url) {
            googleReview.href = TG.settings.google_review_url;
            googleReview.hidden = false;
        } else if (googleReview) {
            googleReview.hidden = true;
        }
    }

    function renderFooterSocial() {
        const host = $('#footerSocial');
        if (!host) return;
        const links = activeSocialLinks();
        host.innerHTML = socialLinksHTML('footer');
        host.hidden = links.length === 0;
    }

    function renderCartIndicators() {
        const count = cartCount();
        const headerCount = $('#headerCartCount');
        if (headerCount) {
            headerCount.textContent = String(count);
            headerCount.hidden = count === 0;
        }
        const mobileBar = $('#mobileCartBar');
        const mobileCount = $('#mobileCartCount');
        const mobileTotal = $('#mobileCartTotal');
        if (mobileBar) mobileBar.hidden = count === 0;
        if (mobileCount) mobileCount.textContent = `${count} ${count === 1 ? 'producto' : 'productos'}`;
        if (mobileTotal) mobileTotal.textContent = moneyInline(cartSubtotal());
    }

    function syncCurrencyUI() {
        $$('[data-currency]').forEach(button => {
            const active = button.dataset.currency === TG.currency;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    }

    function setCurrency(currency, rerender = true) {
        if (!['usd', 'bs', 'dual'].includes(currency)) return;
        TG.currency = currency;
        localStorage.setItem(STORAGE.currency, currency);
        syncCurrencyUI();
        renderCartIndicators();
        if (!rerender) return;
        if (TG.bootstrapLoaded) {
            renderFeatured();
            renderProducts();
            renderRateBadge();
            if (TG.currentModal === 'cart') renderCartModal();
            if (TG.currentModal === 'checkout') renderCheckout();
            if (TG.currentModal === 'account') renderAccountModal();
        }
    }

    function setupRevealObserver() {
        if (!('IntersectionObserver' in window)) {
            $$('.reveal').forEach(el => el.classList.add('is-visible'));
            return;
        }
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });
        $$('.reveal').forEach(el => observer.observe(el));
    }

    function attachRevealToCards() {
        // Product cards use their own entrance animation; kept as a hook for future reveals.
    }

    /* ================= Product math ================= */

    function productVariant(product, variantId) {
        const variants = product.variants || [];
        if (!variants.length) return null;
        return variants.find(variant => Number(variant.id) === Number(variantId))
            || variants.find(variant => Number(variant.is_default) === 1)
            || variants[0];
    }

    function selectedOptionsForGroup(group, selectedIds) {
        return (group.options || []).filter(option =>
            Number(option.active) !== 0 && selectedIds.map(Number).includes(Number(option.id))
        );
    }

    function groupCharge(group, selected) {
        if (!selected.length) return 0;
        if (group.pricing_rule === 'three_for_2_50' && selected.length === 3) return 2.5;
        return selected.reduce((sum, option) => sum + safeNumber(option.price_delta), 0);
    }

    function calculateConfiguredPrice(product, variantId, optionIds) {
        const variant = productVariant(product, variantId);
        const base = variant ? safeNumber(variant.price) : safeNumber(product.base_price);
        const groups = [];
        let optionsTotal = 0;
        let valid = true;
        (product.option_groups || []).forEach(group => {
            const selected = selectedOptionsForGroup(group, optionIds || []);
            const min = Math.max(Number(group.is_required) ? 1 : 0, safeNumber(group.min_select));
            const max = group.group_type === 'single' ? 1 : safeNumber(group.max_select, 1);
            if (selected.length < min || selected.length > max) valid = false;
            const total = groupCharge(group, selected);
            optionsTotal += total;
            groups.push({ group, selected, total, min, max });
        });
        return {
            variant,
            base,
            groups,
            optionsTotal,
            total: Math.round((base + optionsTotal) * 100) / 100,
            valid
        };
    }

    function productHasRequiredOptions(product) {
        return (product.option_groups || []).some(group => Number(group.is_required) === 1 || safeNumber(group.min_select) > 0);
    }

    function productMaxQty(product) {
        const max = safeNumber(product?.max_quantity, 30);
        if (max <= 0) return 1;
        return Math.max(1, Math.min(30, Math.floor(max)));
    }

    function revalidateCart() {
        if (!TG.products.length) return;
        const updated = [];
        TG.cart.forEach(item => {
            const product = TG.products.find(p => Number(p.id) === Number(item.product_id));
            if (!product || product.in_stock === false) return;
            let variantId = item.variant_id;
            if ((product.variants || []).length) {
                const variant = productVariant(product, variantId);
                if (!variant) return;
                variantId = variant.id;
            } else {
                variantId = null;
            }
            const optionIds = Array.isArray(item.option_ids) ? item.option_ids : [];
            const pricing = calculateConfiguredPrice(product, variantId, optionIds);
            if (!pricing.valid) return;
            updated.push({
                ...item,
                name: product.name,
                emoji: product.emoji,
                variant_id: variantId,
                variant_name: pricing.variant?.name || null,
                unit_price: pricing.total,
                qty: Math.min(productMaxQty(product), Math.max(1, safeNumber(item.qty, 1))),
                available: true
            });
        });
        if (updated.length !== TG.cart.length) {
            toast('Actualizamos tu pedido con los platos disponibles.', 'info');
        }
        TG.cart = updated;
        saveCart();
    }

    /* ================= Modal shell ================= */

    function openModal(html, type, options = {}) {
        const root = $('#modalRoot');
        if (!root) return;
        TG.modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        TG.currentModal = type;
        root.hidden = false;
        root.classList.toggle('is-drawer', Boolean(options.drawer));
        root.innerHTML = `
            <div class="modal-backdrop" data-close-modal></div>
            <div class="modal-panel ${options.panelClass || ''}" role="dialog" aria-modal="true" aria-label="${esc(options.label || 'Ventana')}" tabindex="-1">
                ${html}
            </div>
        `;
        document.body.classList.add('modal-open');
        window.setTimeout(() => {
            const close = $('[data-close-modal]', root);
            if (close && !options.drawer) close.focus({ preventScroll: true });
        }, 40);
    }

    function closeModal() {
        const root = $('#modalRoot');
        if (!root || root.hidden) return;
        destroyCheckoutMap();
        root.hidden = true;
        root.innerHTML = '';
        root.classList.remove('is-drawer');
        document.body.classList.remove('modal-open');
        TG.currentModal = null;
        TG.productConfig = null;
        TG.checkout = null;
        if (TG.modalReturnFocus && document.contains(TG.modalReturnFocus)) {
            TG.modalReturnFocus.focus({ preventScroll: true });
        }
        TG.modalReturnFocus = null;
    }

    function modalCloseButton() {
        return `<button type="button" class="modal-close" data-close-modal aria-label="Cerrar">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>`;
    }

    /* ================= Product configuration ================= */

    function openProduct(productId) {
        const product = TG.products.find(item => Number(item.id) === Number(productId));
        if (!product) {
            toast('Este producto no está disponible.', 'error');
            return;
        }
        if (product.in_stock === false) {
            toast(product.stock_note || 'Este plato está agotado por ahora.', 'error');
            return;
        }
        const defaultVariant = productVariant(product, null);
        const optionIds = [];
        (product.option_groups || []).forEach(group => {
            (group.options || []).forEach(option => {
                if (Number(option.is_default) === 1 && Number(option.active) !== 0) {
                    optionIds.push(Number(option.id));
                }
            });
        });
        TG.productConfig = {
            product,
            variantId: defaultVariant ? Number(defaultVariant.id) : null,
            optionIds,
            qty: 1,
            notes: ''
        };
        renderProductModal();
    }

    function renderProductModal() {
        const config = TG.productConfig;
        if (!config) return;
        const product = config.product;
        const pricing = calculateConfiguredPrice(product, config.variantId, config.optionIds);
        const variantHTML = (product.variants || []).length ? `
            <div class="option-group product-variants">
                <div class="option-group-head">
                    <div>
                        <div class="option-group-title">Elige la presentación</div>
                    </div>
                    <span class="option-group-requirement">Obligatorio</span>
                </div>
                <div class="option-list">
                    ${(product.variants || []).map(variant => `
                        <button type="button" class="option-pill ${Number(config.variantId) === Number(variant.id) ? 'is-selected' : ''}" data-variant-id="${variant.id}">
                            <span class="option-check"></span>
                            ${esc(variant.name)}
                            <span class="option-price">${usd(variant.price)}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
        ` : '';

        const groupsHTML = (product.option_groups || []).map(group => {
            const options = (group.options || []).filter(option => Number(option.active) !== 0);
            if (!options.length) return '';
            const min = Math.max(Number(group.is_required) ? 1 : 0, safeNumber(group.min_select));
            const max = group.group_type === 'single' ? 1 : safeNumber(group.max_select, 1);
            let requirement = 'Opcional';
            if (Number(group.is_required) === 1 || min > 0) {
                requirement = min === max ? `Elige ${min}` : `Elige ${min} a ${max}`;
            } else if (max > 1) {
                requirement = `Hasta ${max}`;
            }
            const helper = group.pricing_rule === 'three_for_2_50'
                ? '1 o 2 sabores: +$1.00 c/u · 3 sabores: +$2.50'
                : (group.helper_text || '');
            return `
                <div class="option-group">
                    <div class="option-group-head">
                        <div class="option-group-title">${esc(group.name)}</div>
                        <span class="option-group-requirement">${esc(requirement)}</span>
                    </div>
                    ${helper ? `<p class="option-group-helper">${esc(helper)}</p>` : ''}
                    <div class="option-list" data-option-group="${group.id}">
                        ${options.map(option => {
                            const selected = config.optionIds.map(Number).includes(Number(option.id));
                            const delta = safeNumber(option.price_delta);
                            return `
                                <button type="button" class="option-pill ${selected ? 'is-selected' : ''}" data-option-id="${option.id}" data-group-id="${group.id}">
                                    <span class="option-check"></span>
                                    ${esc(option.name)}
                                    ${delta > 0 ? `<span class="option-price">+${usd(delta)}</span>` : ''}
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        }).join('');

        const html = `
            ${modalCloseButton()}
            <div class="product-modal">
                <div class="product-modal-visual" style="--card-accent:${esc(product.accent)}">
                    <span class="product-modal-cat">${esc(product.category_name)}</span>
                    <span class="product-modal-emoji">${esc(product.emoji || '🍽️')}</span>
                    ${product.badge ? `<span class="product-modal-badge">${esc(product.badge)}</span>` : ''}
                </div>
                <div class="product-modal-content">
                    <div class="product-modal-head">
                        <h2>${esc(product.name)}</h2>
                        <p>${esc(product.description || 'Preparado al momento con el sabor de TORO GALLO.')}</p>
                        <div class="product-modal-meta">
                            <span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg> ${safeNumber(product.prep_minutes, 20)} min aprox.</span>
                            <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c2-6 6-10 12-12M14 4h6v6"/></svg> Hecho al momento</span>
                        </div>
                    </div>
                    ${variantHTML}
                    ${groupsHTML}
                    <div class="option-group">
                        <label class="product-note-label" for="productNotes">¿Alguna nota para la cocina? <span>Opcional</span></label>
                        <textarea class="textarea" id="productNotes" maxlength="300" placeholder="Ej. sin cebolla, salsa aparte, bien cocido…">${esc(config.notes)}</textarea>
                    </div>
                    <div class="option-group" style="padding-bottom:4px">
                        <div id="productValidation" class="option-group-helper" style="min-height:14px;margin:0"></div>
                    </div>
                    <div class="product-modal-footer">
                        <div class="qty-stepper" aria-label="Cantidad">
                            <button type="button" data-product-qty="-1" aria-label="Quitar uno">−</button>
                            <span id="productQty">${config.qty}</span>
                            <button type="button" data-product-qty="1" aria-label="Agregar uno">+</button>
                        </div>
                        <button type="button" class="btn btn-primary product-modal-add" data-product-add>
                            <span>Agregar al pedido</span>
                            <span class="add-price">${moneyInline(pricing.total)}</span>
                        </button>
                    </div>
                    <button type="button" class="btn btn-ghost" style="width:100%;margin-top:10px;font-size:12px;padding:8px" data-open-product-review data-product-id="${product.id}">
                        <span>⭐</span> Escribir una reseña de este plato
                    </button>
                </div>
            </div>
            <div class="product-reviews-section" id="productReviews${product.id}" hidden>
                <div class="product-reviews-head">
                    <div class="product-reviews-avg" id="productReviewsAvg${product.id}">--</div>
                    <div class="product-reviews-count" id="productReviewsCount${product.id}">0 reseñas</div>
                </div>
                <div id="productReviewsList${product.id}"></div>
            </div>
        `;
        openModal(html, 'product', { panelClass: 'product-modal-panel', label: product.name });
        syncProductModalState();
        loadProductReviews(product.id);
    }

    async function loadProductReviews(productId) {
        try {
            const data = await api(`reviews/product?product_id=${productId}`, { quiet: true });
            const stats = data?.stats || { avg: 0, count: 0 };
            const avgEl = $(`#productReviewsAvg${productId}`);
            const countEl = $(`#productReviewsCount${productId}`);
            const listEl = $(`#productReviewsList${productId}`);
            const section = $(`#productReviews${product.id}`);
            if (avgEl) avgEl.textContent = stats.avg === 0 ? '--' : stats.avg.toFixed(1);
            if (countEl) countEl.textContent = `${stats.count} ${stats.count === 1 ? 'reseña' : 'reseñas'}`;
            if (section) section.hidden = false;
            if (listEl) {
                const reviews = Array.isArray(data?.reviews) ? data.reviews : [];
                if (reviews.length) {
                    listEl.innerHTML = reviews.map(r => `
                        <div class="product-review-item">
                            <div class="product-review-avatar">${esc(r.customer_name).charAt(0)}</div>
                            <div class="product-review-body">
                                <div class="product-review-name">${esc(r.customer_name)}</div>
                                <div class="product-review-stars">${starsHTML(r.rating, true)}</div>
                                <div class="product-review-date">${formatDate(r.created_at)}</div>
                                ${r.comment ? `<div class="product-review-text">${esc(r.comment)}</div>` : ''}
                            </div>
                        </div>
                    `).join('');
                } else {
                    listEl.innerHTML = '<p style="color:var(--muted-2);font-size: 13px;text-align:center;padding:20px 0">Sé el primero en reseñar este plato.</p>';
                }
            }
        } catch {
            // Silently skip review loading.
        }
    }

    function syncProductModalState() {
        const config = TG.productConfig;
        if (!config) return;
        const product = config.product;
        const pricing = calculateConfiguredPrice(product, config.variantId, config.optionIds);
        $$('[data-variant-id]').forEach(button => {
            button.classList.toggle('is-selected', Number(button.dataset.variantId) === Number(config.variantId));
        });
        $$('[data-option-id]').forEach(button => {
            button.classList.toggle('is-selected', config.optionIds.map(Number).includes(Number(button.dataset.optionId)));
        });
        const qty = $('#productQty');
        if (qty) qty.textContent = String(config.qty);
        const price = $('.product-modal-add .add-price');
        if (price) price.textContent = moneyInline(pricing.total);
        const validation = $('#productValidation');
        let missing = '';
        for (const item of pricing.groups) {
            if (pricing.selected?.length) continue;
            const count = item.selected.length;
            if (count < item.min) {
                missing = `Completa “${item.group.name}”.`;
                break;
            }
        }
        const addButton = $('[data-product-add]');
        if (addButton) {
            addButton.disabled = !pricing.valid;
            if (validation) {
                validation.textContent = pricing.valid ? '' : (missing || 'Completa las opciones obligatorias.');
                validation.style.color = pricing.valid ? 'var(--muted-2)' : 'var(--danger)';
            }
        }
    }

    function toggleProductOption(groupId, optionId) {
        const config = TG.productConfig;
        if (!config) return;
        const group = (config.product.option_groups || []).find(item => Number(item.id) === Number(groupId));
        if (!group) return;
        const max = group.group_type === 'single' ? 1 : safeNumber(group.max_select, 1);
        const optionNumber = Number(optionId);
        const selected = config.optionIds.map(Number);
        if (group.group_type === 'single') {
            config.optionIds = config.optionIds.filter(id => {
                const option = (group.options || []).find(item => Number(item.id) === Number(id));
                return !option;
            });
            config.optionIds.push(optionNumber);
        } else if (selected.includes(optionNumber)) {
            config.optionIds = config.optionIds.filter(id => Number(id) !== optionNumber);
        } else {
            const countInGroup = (group.options || []).filter(option =>
                config.optionIds.map(Number).includes(Number(option.id))
            ).length;
            if (countInGroup >= max) {
                toast(`Máximo ${max} opciones en “${group.name}”.`, 'error');
                return;
            }
            config.optionIds.push(optionNumber);
        }
        syncProductModalState();
    }

    function addConfiguredProduct() {
        const config = TG.productConfig;
        if (!config) return;
        const product = config.product;
        const pricing = calculateConfiguredPrice(product, config.variantId, config.optionIds);
        if (!pricing.valid) {
            toast('Completa las opciones obligatorias del plato.', 'error');
            return;
        }
        const optionSnapshots = [];
        pricing.groups.forEach(item => {
            if (!item.selected.length) return;
            if (item.group.pricing_rule === 'three_for_2_50' && item.selected.length === 3) {
                item.selected.forEach(option => {
                    optionSnapshots.push({
                        group_name: item.group.name,
                        option_name: option.name,
                        price_delta: 0
                    });
                });
                optionSnapshots.push({
                    group_name: item.group.name,
                    option_name: '3 sabores adicionales (promo)',
                    price_delta: 2.5
                });
            } else {
                item.selected.forEach(option => {
                    optionSnapshots.push({
                        group_name: item.group.name,
                        option_name: option.name,
                        price_delta: safeNumber(option.price_delta)
                    });
                });
            }
        });
        const notes = config.notes.trim();
        const sortedOptions = [...config.optionIds].map(Number).sort((a, b) => a - b);
        const key = `${product.id}|${config.variantId || 0}|${sortedOptions.join(',')}|${normalizeText(notes)}`;
        const cap = productMaxQty(product);
        const existing = TG.cart.find(item => item.key === key);
        if (existing) {
            existing.qty = Math.min(cap, existing.qty + config.qty);
            existing.unit_price = pricing.total;
        } else {
            TG.cart.push({
                key,
                product_id: Number(product.id),
                variant_id: config.variantId ? Number(config.variantId) : null,
                name: product.name,
                emoji: product.emoji,
                category: product.category_name,
                variant_name: pricing.variant?.name || null,
                option_ids: sortedOptions,
                options: optionSnapshots,
                unit_price: pricing.total,
                qty: Math.min(cap, config.qty),
                notes
            });
        }
        saveCart();
        closeModal();
        toast(`${product.name} agregado a tu pedido.`, 'success');
    }

    /* ================= Cart ================= */

    function openCart() {
        renderCartModal();
    }

    function renderCartModal() {
        if (!TG.currentModal || TG.currentModal !== 'cart') {
            const html = cartModalHTML();
            openModal(html, 'cart', { drawer: true, panelClass: 'is-drawer', label: 'Mi pedido' });
        } else {
            const root = $('#modalRoot');
            const panel = $('.modal-panel', root);
            if (panel) panel.innerHTML = cartModalHTML();
        }
        renderCartIndicators();
    }

    function cartModalHTML() {
        const empty = TG.cart.length === 0;
        const body = empty ? `
            <div class="cart-empty">
                <span class="cart-empty-icon">🛍️</span>
                <h3>Tu pedido está vacío</h3>
                <p>Empieza por un favorito de la casa. Hay sabor para todos.</p>
                <button type="button" class="btn btn-primary" data-close-modal>Ver el menú</button>
            </div>
        ` : `
            <div class="cart-items">
                ${TG.cart.map((item, index) => cartItemHTML(item, index)).join('')}
            </div>
            <div class="cart-upsell">
                <span>🔥</span>
                <p>¿Sumamos una <strong>guasacaca</strong> o una <strong>ración de tequeños</strong>? Se piden en el menú.</p>
            </div>
        `;
        return `
            <div class="cart-modal">
                <div class="cart-drawer-head">
                    <div>
                        <h2>Mi pedido</h2>
                        <p>${empty ? 'Aún no has agregado nada' : `${cartCount()} ${cartCount() === 1 ? 'producto' : 'productos'} · ${TG.zones.length ? 'Delivery o retiro express' : 'Listo para ti'}`}</p>
                    </div>
                    ${modalCloseButton()}
                </div>
                <div class="cart-body">${body}</div>
                ${empty ? '' : `
                    <div class="cart-drawer-footer">
                        <div class="cart-total-row">
                            <span>Subtotal</span>
                            <div>
                                <strong>${TG.currency === 'bs' ? bs(toBs(cartSubtotal())) : usd(cartSubtotal())}</strong>
                                ${TG.currency === 'dual' ? `<small>${bs(toBs(cartSubtotal()))}</small>` : ''}
                            </div>
                        </div>
                        <p class="cart-fee-hint">La tarifa de delivery se calcula en el siguiente paso.</p>
                        <button type="button" class="btn btn-primary cart-checkout-btn" data-checkout-start>
                            Continuar con el pedido
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                        </button>
                        <div class="cart-safe">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
                            Pago seguro · confirmación por WhatsApp
                        </div>
                    </div>
                `}
            </div>
        `;
    }

    function cartItemHTML(item, index) {
        const optionNames = (item.options || []).map(option => option.option_name).filter(Boolean);
        return `
            <div class="cart-item">
                <div class="cart-item-visual">${esc(item.emoji || '🍽️')}</div>
                <div class="cart-item-content">
                    <div class="cart-item-title">${esc(item.name)}</div>
                    ${item.variant_name ? `<div class="cart-item-variant">${esc(item.variant_name)}</div>` : ''}
                    ${optionNames.length ? `<div class="cart-item-options">${esc(optionNames.join(' · '))}</div>` : ''}
                    ${item.notes ? `<div class="cart-item-note">Nota: ${esc(item.notes)}</div>` : ''}
                    <div class="cart-item-bottom">
                        <div class="cart-item-price">
                            ${moneyInline(safeNumber(item.unit_price) * safeNumber(item.qty))}
                        </div>
                        <div class="cart-item-actions">
                            <div class="cart-qty">
                                <button type="button" data-cart-dec="${index}" aria-label="Quitar uno">−</button>
                                <span>${item.qty}</span>
                                <button type="button" data-cart-inc="${index}" aria-label="Agregar uno">+</button>
                            </div>
                            <button type="button" class="cart-remove" data-cart-remove="${index}" aria-label="Eliminar">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function changeCartQty(index, delta) {
        const item = TG.cart[index];
        if (!item) return;
        item.qty = safeNumber(item.qty) + delta;
        if (item.qty <= 0) TG.cart.splice(index, 1);
        if (item.qty > 30) item.qty = 30;
        saveCart();
        renderCartModal();
    }

    function removeCartItem(index) {
        if (!TG.cart[index]) return;
        TG.cart.splice(index, 1);
        saveCart();
        renderCartModal();
        toast('Producto eliminado.', 'info');
    }

    /* ================= Checkout ================= */

    function enabledCheckoutTypes() {
        return {
            delivery: Boolean(TG.settings?.delivery_enabled),
            pickup: Boolean(TG.settings?.pickup_enabled),
            dinein: Boolean(TG.settings?.dinein_enabled)
        };
    }

    function enabledPaymentMethods() {
        const flags = {
            pago_movil: Boolean(TG.settings?.payment_pago_movil_enabled),
            transferencia: Boolean(TG.settings?.payment_transfer_enabled),
            zelle: Boolean(TG.settings?.payment_zelle_enabled),
            efectivo_usd: Boolean(TG.settings?.payment_cash_enabled),
            punto_venta: Boolean(TG.settings?.payment_pos_enabled),
            c2p: Boolean(TG.settings?.payment_c2p_enabled)
        };
        return Object.keys(flags).filter(key => flags[key]);
    }

    function paymentAccountsFor(method) {
        const accounts = Array.isArray(TG.settings?.payment_accounts) ? TG.settings.payment_accounts : [];
        return accounts.filter(account =>
            String(account.method || 'pago_movil') === method && Number(account.active) !== 0
        );
    }

    function defaultPaymentAccountId(method) {
        const accounts = paymentAccountsFor(method);
        return accounts.length ? Number(accounts[0].id) : null;
    }

    function blankPayment(method) {
        return {
            method,
            account_id: defaultPaymentAccountId(method),
            reference: '',
            bank: '',
            phone: '',
            cedula: '',
            proofData: null,
            proofName: '',
            amount_usd: 0
        };
    }

    function defaultCustomer() {
        const saved = safeParse(localStorage.getItem(STORAGE.customer), {});
        const latest = TG.savedOrders[0];
        return {
            name: saved.name || '',
            phone: saved.phone || latest?.phone || '',
            cedula: saved.cedula || '',
            email: saved.email || ''
        };
    }

    function pickupChoices() {
        const min = safeNumber(TG.settings?.pickup_eta_min, 15);
        const max = safeNumber(TG.settings?.pickup_eta_max, 25);
        return [
            `Lo antes posible (${min}-${max} min)`,
            'En 30 minutos',
            'En 45 minutos',
            'En 1 hora',
            'En 1 hora y 30 minutos'
        ];
    }

    function createCheckout(type = 'delivery') {
        const types = enabledCheckoutTypes();
        if (!types[type]) {
            type = Object.keys(types).find(key => types[key]) || 'delivery';
        }
        const methods = enabledPaymentMethods();
        const customer = defaultCustomer();
        return {
            type,
            delivery_fee: 0,
            distance_km: null,
            address: '',
            reference: '',
            lat: null,
            lng: null,
            geo_label: '',
            geo_status: '',
            geo_in_coverage: null,
            geo_busy: false,
            requested_time: pickupChoices()[0],
            dinein_table: '',
            dinein_guests: 2,
            name: customer.name,
            phone: customer.phone,
            cedula: customer.cedula,
            email: customer.email,
            notes: '',
            terms: false,
            loyalty: null,
            mixed: false,
            payments: methods.length ? [blankPayment(methods[0])] : [],
            error: '',
            submitting: false
        };
    }

    function openCheckout(type = 'delivery') {
        if (!TG.cart.length) {
            toast('Agrega algo del menú antes de continuar.', 'error');
            return;
        }
        const previousModal = TG.currentModal;
        if (previousModal) closeModal();
        TG.checkout = createCheckout(type);
        renderCheckout();
    }

    function checkoutTotals() {
        const c = TG.checkout;
        const subtotal = Math.round(cartSubtotal() * 100) / 100;
        const fee = 0;
        return {
            subtotal,
            fee,
            total: Math.round((subtotal + fee) * 100) / 100
        };
    }

    function renderCheckout() {
        const c = TG.checkout;
        if (!c) return;
        destroyCheckoutMap();
        const html = checkoutHTML();
        if (TG.currentModal !== 'checkout') {
            openModal(html, 'checkout', { panelClass: 'is-large checkout-panel', label: 'Confirmar pedido' });
        } else {
            const panel = $('#modalRoot .modal-panel');
            if (panel) panel.innerHTML = html;
        }
        updatePaymentRemaining();
        if (c.type === 'delivery') {
            window.requestAnimationFrame(() => setupCheckoutMap());
        }
    }

    function checkoutHTML() {
        const c = TG.checkout;
        if (!c) return '';
        const totals = checkoutTotals();
        return `
            <div class="cart-modal checkout-modal">
                <header class="checkout-head">
                    <button type="button" class="checkout-back" data-checkout-back aria-label="Volver al pedido">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>
                    </button>
                    <div class="checkout-head-text">
                        <h2>Confirmar pedido</h2>
                        <p>Completa tus datos y el pago. Te confirmamos por WhatsApp.</p>
                    </div>
                    ${modalCloseButton()}
                </header>
                <div class="checkout-layout">
                    <div class="checkout-main">
                        <div class="checkout-error ${c.error ? 'is-visible' : ''}" id="checkoutError">${esc(c.error)}</div>
                        ${checkoutTypeSection()}
                        ${checkoutCustomerSection()}
                        ${checkoutApprovalNoticeHTML()}
                        <section class="checkout-section" style="margin-bottom:0">
                            <div class="checkout-section-head">
                                <div class="checkout-section-title"><span class="checkout-step-num">4</span>¿Algo más?</div>
                            </div>
                            <div class="field">
                                <label for="checkoutNotes">Notas del pedido <span style="color:var(--muted-2);font-weight:400">(opcional)</span></label>
                                <textarea class="textarea checkout-textarea" id="checkoutNotes" maxlength="800" data-co-field="notes" placeholder="Ej. tocar el timbre, llevar salsa extra, cumpleaños…">${esc(c.notes)}</textarea>
                            </div>
                            <label class="terms-check">
                                <input type="checkbox" data-co-field="terms" ${c.terms ? 'checked' : ''}>
                                <span>Confirmo que mis datos son correctos y autorizo el contacto por WhatsApp para coordinar el pedido. Los precios en Bs se calculan con la tasa del día.</span>
                            </label>
                        </section>
                    </div>
                    ${checkoutSummaryHTML(totals)}
                </div>
            </div>
        `;
    }

    function checkoutTypeSection() {
        const c = TG.checkout;
        const enabled = enabledCheckoutTypes();
        const types = [
            ['delivery', '🛵', 'Delivery', enabled.delivery, 'A tu puerta'],
            ['pickup', '🛍️', 'Retiro Express', enabled.pickup, 'Vía de servicio'],
            ['dinein', '🍽️', 'En el local', enabled.dinein, 'Desde tu mesa']
        ].filter(item => item[3]);
        return `
            <section class="checkout-section">
                <div class="checkout-section-head">
                    <div>
                        <div class="checkout-section-title"><span class="checkout-step-num">1</span>¿Cómo lo quieres?</div>
                        <p class="checkout-section-sub">Elige la modalidad y completa los datos de entrega.</p>
                    </div>
                </div>
                <div class="checkout-types">
                    ${types.map(([key, icon, label, isEnabled, helper]) => `
                        <button type="button" class="checkout-type ${c.type === key ? 'is-active' : ''}" data-checkout-type="${key}">
                            <span class="checkout-type-check"></span>
                            <span class="checkout-type-icon">${icon}</span>
                            <strong>${label}</strong>
                            <span>${helper}</span>
                        </button>
                    `).join('')}
                </div>
                ${c.type === 'delivery' ? checkoutDeliveryDetails() : c.type === 'pickup' ? checkoutPickupDetails() : checkoutDineinDetails()}
            </section>
        `;
    }

    function checkoutDeliveryDetails() {
        const c = TG.checkout;
        const geoStatus = c.geo_busy
            ? '<div class="geo-chip is-busy" id="checkoutGeoStatus"><span class="geo-spinner"></span><span>Actualizando la dirección del punto seleccionado…</span></div>'
            : (c.lat !== null && c.lng !== null)
                ? '<div class="geo-chip is-ok" id="checkoutGeoStatus"><span>📍</span><span>Ubicación del mapa confirmada.</span></div>'
                : '<div class="geo-chip" id="checkoutGeoStatus"><span>🗺️</span><span>Selecciona tu dirección directamente en el mapa o comparte tu ubicación GPS.</span></div>';
        const feeLabel = 'Tarifa Delivery pendiente de cotización manual del restaurante.';
        return `
            <div class="checkout-detail-box">
                <div class="checkout-info-banner"><span>🛵</span><span>${esc(TG.settings?.delivery_note || 'Indica tu dirección y selecciona el punto exacto en el mapa.')}</span></div>
                <div class="checkout-geo-card">
                    <div class="checkout-geo-head">
                        <div>
                            <strong>Dirección y ubicación de entrega</strong>
                            <span>Selecciona el punto exacto en el mapa. La dirección se completa automáticamente.</span>
                        </div>
                        <button class="btn btn-outline btn-sm" type="button" data-use-location>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 0 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>
                            Mi ubicación
                        </button>
                    </div>
                    <div class="checkout-geo-search">
                        <input class="input" id="checkoutGeoSearch" placeholder="Busca una calle o dirección…" autocomplete="off">
                        <button class="btn btn-outline" type="button" data-geo-search>Buscar</button>
                    </div>
                    <div class="geo-results" id="checkoutGeoResults" hidden></div>
                    <div class="checkout-map" id="checkoutMap" aria-label="Mapa para fijar tu ubicación de entrega"></div>
                    ${geoStatus}
                    <p class="field-hint">Toca el mapa, arrastra el marcador o utiliza tu GPS. El equipo revisará la dirección y registrará manualmente la tarifa Delivery antes de aprobar el pedido.</p>
                </div>
                <div class="form-grid">
                    <div class="field span-2">
                        <label for="checkoutAddress">Dirección completa <span class="req">*</span></label>
                        <textarea class="textarea" id="checkoutAddress" data-co-field="address" placeholder="Calle, casa/edificio y referencias para llegar…">${esc(c.address)}</textarea>
                    </div>
                    <div class="field span-2">
                        <label for="checkoutReference">Referencia adicional <span style="color:var(--muted-2);font-weight:400">(opcional)</span></label>
                        <input class="input" id="checkoutReference" data-co-field="reference" value="${esc(c.reference)}" placeholder="Color de la casa, portón, punto cercano…">
                    </div>
                </div>
                <div class="zone-fee-line"><span>${feeLabel}</span><strong>Pendiente</strong></div>
            </div>
        `;
    }

    let checkoutMapInstance = null;
    let checkoutMapMarker = null;
    let leafletPromise = null;

    function storeCoords() {
        const lat = Number(TG.settings?.map_lat);
        const lng = Number(TG.settings?.map_lng);
        if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
            return [lat, lng];
        }
        return [10.0786, -69.1265];
    }

    function loadLeaflet() {
        if (window.L) return Promise.resolve(window.L);
        if (leafletPromise) return leafletPromise;
        leafletPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'assets/vendor/leaflet/leaflet.js';
            script.async = true;
            script.onload = () => window.L ? resolve(window.L) : reject(new Error('Mapa no disponible.'));
            script.onerror = () => reject(new Error('Mapa no disponible.'));
            document.head.appendChild(script);
        }).catch(() => null);
        return leafletPromise;
    }

    function destroyCheckoutMap() {
        if (checkoutMapInstance) {
            try { checkoutMapInstance.remove(); } catch { /* noop */ }
        }
        checkoutMapInstance = null;
        checkoutMapMarker = null;
    }

    async function setupCheckoutMap() {
        const c = TG.checkout;
        const node = $('#checkoutMap');
        if (!c || c.type !== 'delivery' || !node || checkoutMapInstance) return;
        const L = await loadLeaflet();
        if (!L || TG.checkout !== c || !$('#checkoutMap')) {
            if (node) {
                node.innerHTML = '<div class="map-fallback">No pudimos cargar el mapa. Puedes usar tu GPS o escribir la dirección manualmente.</div>';
            }
            return;
        }
        const center = (c.lat !== null && c.lng !== null) ? [c.lat, c.lng] : storeCoords();
        const map = L.map(node, {
            zoomControl: true,
            attributionControl: true,
            scrollWheelZoom: false
        }).setView(center, c.lat !== null ? 16 : 15);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap'
        }).addTo(map);

        const marker = c.lat !== null && c.lng !== null
            ? L.marker([c.lat, c.lng], { draggable: true }).addTo(map)
            : null;
        if (marker) {
            marker.on('dragend', () => {
                const position = marker.getLatLng();
                lookupCheckoutCoords(position.lat, position.lng);
            });
        }
        map.on('click', event => {
            const position = event.latlng;
            if (checkoutMapMarker) {
                checkoutMapMarker.setLatLng(position);
            } else {
                checkoutMapMarker = L.marker(position, { draggable: true }).addTo(map);
                checkoutMapMarker.on('dragend', () => {
                    const markerPosition = checkoutMapMarker.getLatLng();
                    lookupCheckoutCoords(markerPosition.lat, markerPosition.lng);
                });
            }
            lookupCheckoutCoords(position.lat, position.lng);
        });
        checkoutMapInstance = map;
        checkoutMapMarker = marker;
        window.setTimeout(() => map.invalidateSize(), 120);
    }

    function useCheckoutLocation() {
        const c = TG.checkout;
        if (!c) return;
        if (!navigator.geolocation) {
            toast('Tu navegador no permite geolocalización. Escribe tu dirección manualmente.', 'error');
            return;
        }
        const button = $('[data-use-location]');
        if (button) {
            button.disabled = true;
            button.innerHTML = '<span class="loading-spinner"></span> Ubicando…';
        }
        toast('Buscando tu ubicación…', 'info');
        navigator.geolocation.getCurrentPosition(
            position => {
                if (button) {
                    button.disabled = false;
                    button.innerHTML = 'Mi ubicación';
                }
                lookupCheckoutCoords(position.coords.latitude, position.coords.longitude);
            },
            error => {
                if (button) {
                    button.disabled = false;
                    button.innerHTML = 'Mi ubicación';
                }
                const message = error.code === 1
                    ? 'Permite el acceso a tu ubicación para calcular la entrega.'
                    : 'No pudimos obtener tu ubicación. Revisa el GPS o escribe la dirección.';
                toast(message, 'error');
            },
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        );
    }

    async function lookupCheckoutCoords(lat, lng) {
        const c = TG.checkout;
        if (!c) return;
        const requestId = (c.geo_request_id || 0) + 1;
        c.geo_request_id = requestId;
        c.lat = Number(lat);
        c.lng = Number(lng);
        c.geo_busy = true;
        c.geo_status = '';
        c.geo_in_coverage = null;
        c.delivery_fee = 0;
        c.distance_km = null;
        renderCheckout();
        try {
            const data = await api('geo/reverse', { params: { lat: c.lat, lng: c.lng }, quiet: true });
            if (TG.checkout !== c || c.geo_request_id !== requestId) return;
            c.lat = Number(data.lat ?? lat);
            c.lng = Number(data.lng ?? lng);
            if (data.address) c.address = data.address;
            c.geo_label = data.label || '';
            c.geo_in_coverage = true;
            c.delivery_fee = 0;
            c.distance_km = null;
        } catch (error) {
            if (TG.checkout !== c || c.geo_request_id !== requestId) return;
            c.geo_status = 'error';
            c.geo_in_coverage = null;
            c.delivery_fee = 0;
            c.distance_km = null;
            toast('No pudimos actualizar la dirección del punto seleccionado. Inténtalo de nuevo.', 'error');
        } finally {
            if (TG.checkout === c && c.geo_request_id === requestId) {
                c.geo_busy = false;
                renderCheckout();
            }
        }
    }

    async function searchCheckoutAddress() {
        const input = $('#checkoutGeoSearch');
        const results = $('#checkoutGeoResults');
        if (!input || !results) return;
        const query = input.value.trim();
        if (query.length < 4) {
            toast('Escribe al menos 4 letras de tu calle o sector.', 'error');
            return;
        }
        results.hidden = false;
        results.innerHTML = '<div class="geo-result-empty"><span class="loading-spinner"></span> Buscando direcciones…</div>';
        try {
            const data = await api('geo/search', { params: { q: query }, quiet: true });
            const items = Array.isArray(data.results) ? data.results : [];
            if (!items.length) {
                results.innerHTML = '<div class="geo-result-empty">No encontramos esa dirección. Prueba con el sector o usa tu GPS.</div>';
                return;
            }
            results.innerHTML = items.map((item, index) => `
                <button type="button" class="geo-result" data-geo-result="${index}" data-lat="${item.lat}" data-lng="${item.lng}" data-label="${esc(item.short || item.label)}">
                    <strong>${esc(item.short || item.label)}</strong>
                    <span>${esc(item.label)}</span>
                </button>
            `).join('');
        } catch (error) {
            results.innerHTML = '<div class="geo-result-empty">No pudimos buscar direcciones. Usa tu GPS o escribe la dirección.</div>';
        }
    }

    function chooseCheckoutGeoResult(button) {
        const results = $('#checkoutGeoResults');
        if (results) results.hidden = true;
        const lat = Number(button.dataset.lat);
        const lng = Number(button.dataset.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        if (TG.checkout) {
            const label = button.dataset.label || '';
            if (label) TG.checkout.address = label;
        }
        lookupCheckoutCoords(lat, lng);
    }

    function checkoutPickupDetails() {
        const c = TG.checkout;
        const min = safeNumber(TG.settings?.pickup_eta_min, 15);
        const max = safeNumber(TG.settings?.pickup_eta_max, 25);
        return `
            <div class="checkout-detail-box">
                <div class="checkout-info-banner is-green"><span>🛍️</span><span>${esc(TG.settings?.pickup_note || 'Retiro Express en nuestra vía de servicio.')}<br><strong>Listo en ${min}-${max} min.</strong></span></div>
                <div class="form-grid">
                    <div class="field span-2">
                        <label for="checkoutPickupTime">¿Cuándo lo retiras?</label>
                        <select class="select" id="checkoutPickupTime" data-co-field="requested_time">
                            ${pickupChoices().map(choice => `<option ${c.requested_time === choice ? 'selected' : ''}>${esc(choice)}</option>`).join('')}
                        </select>
                        <p class="field-hint">Estaciona en la vía de servicio, frente al elevado de Yaritagua. Te avisamos por WhatsApp cuando esté listo.</p>
                    </div>
                </div>
            </div>
        `;
    }

    function checkoutDineinDetails() {
        const c = TG.checkout;
        return `
            <div class="checkout-detail-box">
                <div class="checkout-info-banner is-green"><span>🍽️</span><span>${esc(TG.settings?.dinein_note || 'Te esperamos en el local. Indica tu mesa y llevamos el pedido.')}</span></div>
                <div class="form-grid">
                    <div class="field">
                        <label for="checkoutTable">Mesa / nombre <span class="req">*</span></label>
                        <input class="input" id="checkoutTable" data-co-field="dinein_table" value="${esc(c.dinein_table)}" placeholder="Ej. Mesa 7">
                    </div>
                    <div class="field">
                        <label for="checkoutGuests">Personas</label>
                        <input class="input" id="checkoutGuests" type="number" min="1" max="80" data-co-field="dinein_guests" value="${safeNumber(c.dinein_guests, 2)}">
                    </div>
                </div>
            </div>
        `;
    }

    function checkoutCustomerSection() {
        const c = TG.checkout;
        return `
            <section class="checkout-section">
                <div class="checkout-section-head">
                    <div>
                        <div class="checkout-section-title"><span class="checkout-step-num">2</span>Tus datos</div>
                        <p class="checkout-section-sub">Usaremos tu teléfono para confirmar y sumar puntos de fidelidad.</p>
                    </div>
                </div>
                <div class="form-grid">
                    <div class="field span-2">
                        <label for="checkoutName">Nombre y apellido <span class="req">*</span></label>
                        <input class="input" id="checkoutName" autocomplete="name" data-co-field="name" value="${esc(c.name)}" placeholder="¿Cómo te llamas?">
                    </div>
                    <div class="field">
                        <label for="checkoutPhone">Teléfono / WhatsApp <span class="req">*</span></label>
                        <input class="input" id="checkoutPhone" type="tel" inputmode="tel" autocomplete="tel" data-co-field="phone" value="${esc(c.phone)}" placeholder="0414-0000000">
                    </div>
                    <div class="field">
                        <label for="checkoutCedula">Cédula <span style="color:var(--muted-2);font-weight:400">(opcional)</span></label>
                        <input class="input" id="checkoutCedula" data-co-field="cedula" value="${esc(c.cedula)}" placeholder="V-00000000">
                    </div>
                    <div class="field span-2">
                        <label for="checkoutEmail">Correo <span style="color:var(--muted-2);font-weight:400">(opcional)</span></label>
                        <input class="input" id="checkoutEmail" type="email" autocomplete="email" data-co-field="email" value="${esc(c.email)}" placeholder="tucorreo@email.com">
                    </div>
                </div>
                ${c.loyalty ? `
                    <div class="loyalty-mini"><span>⭐</span><span>${c.loyalty.found ? `${esc(c.loyalty.name)}, tienes <strong>${c.loyalty.points} puntos</strong>.` : 'Aún no tienes puntos. Este pedido empieza tu historial.'}</span></div>
                ` : `
                    <div class="loyalty-mini"><span>⭐</span><span>Consulta tus puntos TORO GALLO con tu teléfono.</span><button type="button" data-checkout-loyalty>Consultar</button></div>
                `}
            </section>
        `;
    }

    function checkoutApprovalNoticeHTML() {
        return `
            <section class="checkout-section">
                <div class="checkout-section-head"><div class="checkout-section-title"><span class="checkout-step-num">3</span>¿Cómo sigue tu pedido?</div></div>
                <div class="checkout-info-banner is-green" style="margin-bottom:8px"><span>1️⃣</span><span>Envías tu pedido y la comanda llega por WhatsApp a TORO GALLO.</span></div>
                <div class="checkout-info-banner is-green" style="margin-bottom:8px"><span>2️⃣</span><span>El local confirma que hay disponibilidad y <strong>aprueba tu pedido</strong>.</span></div>
                <div class="checkout-info-banner is-green" style="margin-bottom:0"><span>3️⃣</span><span>En Delivery, el equipo registra la tarifa manual en USD o Bs y aprueba el total. Después podrás pagar desde <strong>Seguir mi pedido</strong>. No pagues antes de la aprobación.</span></div>
            </section>
        `;
    }

    function checkoutPaymentSection() {
        const c = TG.checkout;
        const methods = enabledPaymentMethods();
        if (!methods.length) {
            return `
                <section class="checkout-section">
                    <div class="checkout-section-head"><div class="checkout-section-title"><span class="checkout-step-num">3</span>Pago</div></div>
                    <div class="checkout-info-banner is-warning"><span>⚠️</span><span>No hay métodos de pago activos. Escríbenos por WhatsApp para coordinar tu pedido.</span></div>
                </section>
            `;
        }
        const mixed = c.mixed && c.payments.length > 1;
        return `
            <section class="checkout-section">
                <div class="checkout-section-head">
                    <div>
                        <div class="checkout-section-title"><span class="checkout-step-num">3</span>Pago</div>
                        <p class="checkout-section-sub">${esc(TG.settings?.payment_instructions || 'Los pagos digitales se verifican antes de confirmar.')}</p>
                    </div>
                </div>
                ${TG.settings?.payment_config_warning ? `
                    <div class="checkout-info-banner is-warning"><span>⚠️</span><span>Los datos de cobro están siendo configurados. Puedes completar el pedido y coordinar el pago por WhatsApp con nuestro equipo.</span></div>
                ` : ''}
                ${mixed ? checkoutMixedPaymentsHTML() : checkoutSinglePaymentHTML(methods)}
                <div class="mixed-toggle">
                    <label><input type="checkbox" data-checkout-mixed ${c.mixed ? 'checked' : ''}> Pagar con dos métodos</label>
                    <span class="mixed-help">${mixed ? 'Ajusta los montos para completar el total.' : 'Efectivo + Pago Móvil, etc.'}</span>
                </div>
                ${mixed ? `<div id="paymentRemaining"></div>` : ''}
            </section>
        `;
    }

    function checkoutSinglePaymentHTML(methods) {
        const c = TG.checkout;
        const payment = c.payments[0];
        return `
            <div class="payment-methods">
                ${methods.map(method => {
                    const meta = PAYMENT_META[method];
                    return `
                        <button type="button" class="payment-method ${payment.method === method ? 'is-active' : ''}" data-checkout-payment="${method}">
                            <span class="payment-method-icon">${meta.icon}</span>
                            <strong>${meta.label}</strong>
                            <span>${meta.short}</span>
                        </button>
                    `;
                }).join('')}
            </div>
            ${paymentFieldsHTML(payment, 0, false)}
        `;
    }

    function checkoutMixedPaymentsHTML() {
        const c = TG.checkout;
        const methods = enabledPaymentMethods();
        return `
            <div class="payment-split">
                ${c.payments.slice(0, 2).map((payment, index) => `
                    <div class="payment-split-card">
                        <div class="payment-split-head">
                            <strong>Pago ${index + 1}</strong>
                            ${index === 1 ? '<button type="button" data-checkout-remove-second>Quitar</button>' : ''}
                        </div>
                        <div class="field">
                            <label>Método</label>
                            <select class="select" data-checkout-method-select="${index}">
                                ${methods.map(method => `<option value="${method}" ${payment.method === method ? 'selected' : ''}>${PAYMENT_META[method].label}</option>`).join('')}
                            </select>
                        </div>
                        <div class="payment-amount-row">
                            <label>Monto en USD</label>
                            <div class="payment-amount-wrap"><span>$</span><input type="number" min="0.01" step="0.01" inputmode="decimal" data-pay-amount="${index}" value="${Number(payment.amount_usd || 0).toFixed(2)}"></div>
                        </div>
                        ${paymentFieldsHTML(payment, index, true)}
                    </div>
                `).join('')}
            </div>
        `;
    }

    function paymentFieldsHTML(payment, index, mixed) {
        const meta = PAYMENT_META[payment.method];
        if (!meta) return '';
        const isDigital = ['pago_movil', 'transferencia', 'zelle', 'c2p'].includes(payment.method);
        return `
            <div class="${mixed ? '' : 'payment-panel'}">
                ${mixed ? '' : `<div class="payment-panel-head"><strong>${meta.icon} ${meta.label}</strong><small>${isDigital ? 'Se verifica antes de confirmar' : 'Pago al recibir'}</small></div>`}
                ${paymentTargetHTML(payment, index)}
                ${payment.method === 'efectivo_usd' ? `
                    <div class="checkout-info-banner is-green" style="margin-bottom:0"><span>💵</span><span>Paga en efectivo USD al recibir tu pedido. Indica el monto exacto si es posible.</span></div>
                ` : payment.method === 'punto_venta' ? `
                    <div class="checkout-info-banner is-green" style="margin-bottom:0"><span>💳</span><span>Llevamos el punto de venta hasta tu mesa o entrega. El cobro se realiza en bolívares a la tasa del día.</span></div>
                ` : `
                    <div class="form-grid">
                        ${payment.method === 'pago_movil' || payment.method === 'c2p' ? `
                            <div class="field">
                                <label>Banco emisor</label>
                                <input class="input" data-pay-index="${index}" data-pay-field="bank" value="${esc(payment.bank)}" placeholder="Ej. Banesco">
                            </div>
                            <div class="field">
                                <label>Teléfono emisor</label>
                                <input class="input" inputmode="tel" data-pay-index="${index}" data-pay-field="phone" value="${esc(payment.phone)}" placeholder="0414…">
                            </div>
                            <div class="field">
                                <label>Cédula / RIF emisor</label>
                                <input class="input" data-pay-index="${index}" data-pay-field="cedula" value="${esc(payment.cedula)}" placeholder="V-…">
                            </div>
                        ` : ''}
                        <div class="field ${payment.method === 'zelle' ? 'span-2' : ''}">
                            <label>Referencia <span class="req">*</span></label>
                            <input class="input" data-pay-index="${index}" data-pay-field="reference" value="${esc(payment.reference)}" placeholder="${payment.method === 'zelle' ? 'Número o código de confirmación' : 'Últimos dígitos o número de referencia'}">
                        </div>
                    </div>
                    <div class="field" style="margin-top:9px">
                        <label>Comprobante <span style="color:var(--muted-2);font-weight:400">(recomendado, máx. 5 MB)</span></label>
                        <label class="upload-zone ${payment.proofName ? 'is-uploaded' : ''}" data-upload-index="${index}">
                            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" data-pay-proof="${index}">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>
                            <span>${payment.proofName ? `<strong>${esc(payment.proofName)}</strong> · listo para enviar` : 'Subir captura o PDF del pago'}</span>
                        </label>
                    </div>
                `}
            </div>
        `;
    }

    function paymentTargetHTML(payment, index) {
        const method = payment.method;
        if (method !== 'pago_movil' && method !== 'zelle' && method !== 'transferencia') return '';
        if (method === 'pago_movil') {
            const accounts = paymentAccountsFor('pago_movil');
            if (accounts.length) {
                const selected = accounts.find(account => Number(account.id) === Number(payment.account_id)) || accounts[0];
                const picker = accounts.length > 1 ? `
                    <div class="field" style="margin-bottom:10px">
                        <label>Cuenta destino</label>
                        <select class="select" data-pay-account="${index}">
                            ${accounts.map(account => `<option value="${account.id}" ${Number(account.id) === Number(selected.id) ? 'selected' : ''}>${esc(account.label || account.bank || 'Pago Móvil')}${account.bank ? ` · ${esc(account.bank)}` : ''}</option>`).join('')}
                        </select>
                    </div>
                ` : '';
                const bank = selected.bank || '';
                const phone = selected.phone || '';
                const cedula = selected.cedula || '';
                const holder = selected.holder || '';
                return `
                    ${picker}
                    <div class="payment-target">
                        ${targetItem('Cuenta', selected.label || 'Pago Móvil', false)}
                        ${targetItem('Banco', bank, bank && !bank.includes('Configurar'))}
                        ${targetItem('Teléfono', phone, phone)}
                        ${targetItem('Cédula / RIF', cedula, cedula && !cedula.includes('Configurar'))}
                        ${targetItem('Titular', holder, holder)}
                    </div>
                `;
            }
            const bank = TG.settings?.payment_pago_movil_bank || '';
            const phone = TG.settings?.payment_pago_movil_phone || '';
            const cedula = TG.settings?.payment_pago_movil_cedula || '';
            const holder = TG.settings?.payment_pago_movil_holder || '';
            return `
                <div class="payment-target">
                    ${targetItem('Banco', bank, bank && !bank.includes('Configurar'))}
                    ${targetItem('Teléfono', phone, phone)}
                    ${targetItem('Cédula / RIF', cedula, cedula && !cedula.includes('Configurar'))}
                    ${targetItem('Titular', holder, holder)}
                </div>
            `;
        }
        if (method === 'transferencia') {
            const bank = TG.settings?.payment_transfer_bank || '';
            const account = TG.settings?.payment_transfer_account || '';
            const type = TG.settings?.payment_transfer_type || '';
            const holder = TG.settings?.payment_transfer_holder || '';
            const document = TG.settings?.payment_transfer_document || '';
            return `<div class="payment-target">${targetItem('Banco destino', bank, bank)}${targetItem('Número de cuenta', account, account)}${targetItem('Tipo de cuenta', type, false)}${targetItem('Titular', holder, false)}${targetItem('Cédula / RIF', document, false)}</div>`;
        }
        const email = TG.settings?.payment_zelle_email || '';
        const holder = TG.settings?.payment_zelle_holder || '';
        return `
            <div class="payment-target">
                ${targetItem('Correo Zelle', email, email && !email.includes('Configurar'))}
                ${targetItem('Titular', holder, holder)}
            </div>
        `;
    }

    function targetItem(label, value, copyable) {
        return `
            <div class="payment-target-item">
                <span>${esc(label)}</span>
                <strong>${esc(value || 'Coordinar por WhatsApp')}</strong>
                ${copyable ? `<button type="button" data-copy-value="${esc(value)}">Copiar</button>` : ''}
            </div>
        `;
    }

    function checkoutSummaryHTML(totals) {
        const c = TG.checkout;
        const typeLabel = c.type === 'delivery' ? 'Delivery' : c.type === 'pickup' ? 'Retiro Express' : 'En el local';
        const itemRows = TG.cart.map(item => `
            <div class="summary-item">
                <span class="summary-qty">${item.qty}x</span>
                <div>
                    <div class="summary-item-name">${esc(item.name)}${item.variant_name ? ` · ${esc(item.variant_name)}` : ''}</div>
                    ${(item.options || []).length ? `<div class="summary-item-options">${esc((item.options || []).map(o => o.option_name).join(' · '))}</div>` : ''}
                </div>
                <span class="summary-item-price">${usd(safeNumber(item.unit_price) * safeNumber(item.qty))}</span>
            </div>
        `).join('');
        return `
            <aside class="checkout-summary">
                <h3>Tu pedido</h3>
                <div class="summary-items">${itemRows}</div>
                <div class="summary-row"><span>Subtotal</span><strong>${usd(totals.subtotal)}</strong></div>
                <div class="summary-row"><span>${typeLabel}</span><strong>${c.type === 'delivery' ? 'Tarifa pendiente de cotización' : 'Gratis'}</strong></div>
                <div class="summary-row total">
                    <span>${c.type === 'delivery' ? 'Total final' : 'Total'}</span>
                    <div class="summary-total">${c.type === 'delivery' ? 'Por confirmar' : `${usd(totals.total)}<small>${bs(toBs(totals.total))}</small>`}</div>
                </div>
                <div class="summary-rate"><span>Tasa del día</span><strong>Bs ${new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rate())} / USD</strong></div>
                <div class="summary-secure">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
                    <span>${c.type === 'delivery' ? 'El restaurante confirmará disponibilidad, fijará la tarifa Delivery y aprobará el total antes de habilitar el pago.' : 'Tu pedido se envía a TORO GALLO para confirmar disponibilidad. El pago se habilita cuando lo aprueben.'}</span>
                </div>
                <button type="button" class="btn btn-primary" data-checkout-submit ${c.submitting ? 'disabled' : ''}>
                    ${c.submitting ? '<span class="loading-spinner"></span> Enviando pedido…' : c.type === 'delivery' ? 'Enviar solicitud de Delivery' : `Enviar pedido · ${usd(totals.total)}`}
                </button>
                <div class="summary-trust"><span>Datos protegidos</span><span>Comanda por WhatsApp</span></div>
            </aside>
        `;
    }

    function updatePaymentRemaining() {
        const c = TG.checkout;
        if (!c || !c.mixed || c.payments.length < 2) return;
        const totals = checkoutTotals();
        const sum = c.payments.reduce((total, payment) => total + safeNumber(payment.amount_usd), 0);
        const remaining = Math.round((totals.total - sum) * 100) / 100;
        const container = $('#paymentRemaining');
        if (!container) return;
        container.innerHTML = `
            <div class="payment-remaining ${Math.abs(remaining) > 0.01 ? 'is-short' : ''}">
                <span>${remaining > 0.01 ? 'Falta por asignar' : remaining < -0.01 ? 'Excede el total' : 'Pago completo'}</span>
                <strong>${remaining > 0.01 ? usd(remaining) : remaining < -0.01 ? usd(Math.abs(remaining)) : '✓'}</strong>
            </div>
        `;
    }

    function rebalanceMixedPayments() {
        const c = TG.checkout;
        if (!c || !c.mixed || c.payments.length < 2) return;
        const totals = checkoutTotals();
        const second = Math.min(safeNumber(c.payments[1].amount_usd, 0), totals.total);
        c.payments[1].amount_usd = Math.round(second * 100) / 100;
        c.payments[0].amount_usd = Math.max(0, Math.round((totals.total - second) * 100) / 100);
    }

    function toggleMixedPayment(enabled) {
        const c = TG.checkout;
        if (!c) return;
        if (enabled) {
            const methods = enabledPaymentMethods();
            if (methods.length < 2) {
                toast('Necesitas dos métodos de pago activos para dividir el pago.', 'error');
                renderCheckout();
                return;
            }
            const secondMethod = methods.find(method => method !== c.payments[0]?.method) || methods[1];
            const total = checkoutTotals().total;
            const secondAmount = Math.round((total / 2) * 100) / 100;
            c.payments = [
                { ...(c.payments[0] || blankPayment(methods[0])), amount_usd: Math.round((total - secondAmount) * 100) / 100 },
                { ...blankPayment(secondMethod), amount_usd: secondAmount }
            ];
            c.mixed = true;
        } else {
            c.payments = [c.payments[0] || blankPayment(enabledPaymentMethods()[0])];
            c.mixed = false;
        }
        renderCheckout();
    }

    function showCheckoutError(message) {
        const c = TG.checkout;
        if (!c) return;
        c.error = message;
        const box = $('#checkoutError');
        if (box) {
            box.textContent = message;
            box.classList.add('is-visible');
            box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        toast(message, 'error');
    }

    function validateCheckout() {
        const c = TG.checkout;
        if (!c) return 'No pudimos preparar el pedido.';
        if (!TG.cart.length) return 'Tu pedido está vacío.';
        if (c.name.trim().length < 2) return 'Escribe tu nombre completo.';
        if (digits(c.phone).length < 10) return 'Escribe un teléfono válido (ej. 0414-0000000).';
        if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return 'Revisa el correo electrónico.';
        if (c.type === 'delivery') {
            if (c.geo_busy) return 'Espera a que termine la lectura de tu ubicación.';
            if (c.lat === null || c.lng === null) return 'Selecciona tu dirección en el mapa o comparte tu ubicación GPS.';
            if (c.geo_in_coverage !== true) return 'La ubicación seleccionada está fuera de nuestra cobertura de delivery. Elige otro punto del mapa o coordina por WhatsApp.';
            if (c.address.trim().length < 8) return 'Escribe una dirección de entrega completa.';
        }
        if (c.type === 'dinein' && !c.dinein_table.trim()) return 'Indica el número o nombre de tu mesa.';
        if (!c.terms) return 'Confirma que tus datos son correctos para continuar.';
        return null;
    }

    function buildOrderPayload() {
        const c = TG.checkout;
        return {
            order_type: c.type,
            customer: {
                name: c.name.trim(),
                phone: c.phone.trim(),
                cedula: c.cedula.trim(),
                email: c.email.trim()
            },
            items: TG.cart.map(item => ({
                product_id: item.product_id,
                variant_id: item.variant_id,
                qty: item.qty,
                option_ids: item.option_ids || [],
                notes: item.notes || ''
            })),
            delivery_address: c.type === 'delivery' ? c.address.trim() : '',
            delivery_reference: c.type === 'delivery' ? c.reference.trim() : '',
            delivery_lat: c.type === 'delivery' && c.lat !== null ? c.lat : null,
            delivery_lng: c.type === 'delivery' && c.lng !== null ? c.lng : null,
            requested_time: c.type === 'pickup' ? c.requested_time : '',
            dinein_table: c.type === 'dinein' ? c.dinein_table.trim() : '',
            dinein_guests: c.type === 'dinein' ? safeNumber(c.dinein_guests, 2) : null,
            notes: c.notes.trim(),
            payments: []
        };
    }

    async function submitOrder() {
        const c = TG.checkout;
        if (!c || c.submitting) return;
        const problem = validateCheckout();
        if (problem) {
            showCheckoutError(problem);
            return;
        }
        c.submitting = true;
        c.error = '';
        const button = $('[data-checkout-submit]');
        if (button) {
            button.disabled = true;
            button.innerHTML = '<span class="loading-spinner"></span> Enviando pedido…';
        }
        try {
            const data = await api('order', { method: 'POST', body: buildOrderPayload() });
            localStorage.setItem(STORAGE.customer, JSON.stringify({
                name: c.name.trim(),
                phone: c.phone.trim(),
                cedula: c.cedula.trim(),
                email: c.email.trim()
            }));
            const summary = {
                code: data.code,
                phone: digits(c.phone),
                total_usd: data.total_usd === null ? null : safeNumber(data.total_usd),
                delivery_quote_status: data.delivery_quote_status || 'not_required',
                status: data.status,
                status_label: data.status_label,
                created_at: new Date().toISOString()
            };
            TG.savedOrders = [summary, ...TG.savedOrders.filter(order => order.code !== data.code)].slice(0, 15);
            saveSavedOrders();
            TG.lastOrder = { ...data, phone: digits(c.phone), saved_at: Date.now() };
            localStorage.setItem('tg_last_order', JSON.stringify(TG.lastOrder));
            TG.cart = [];
            saveCart();
            TG.checkout = null;
            closeModal();
            showSuccess(data);
        } catch (error) {
            c.submitting = false;
            if (button) {
                button.disabled = false;
                button.innerHTML = 'Enviar pedido';
            }
            showCheckoutError(error.message);
        }
    }

    /* ================= Success ================= */

    function showSuccess(order) {
        const totals = {
            total: safeNumber(order.total_usd),
            totalBs: safeNumber(order.total_bs)
        };
        const waMessage = order.whatsapp_message || '';
        const html = `
            ${modalCloseButton()}
            <div class="success-modal">
                <div class="success-check">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>
                </div>
                <span class="section-kicker">Pedido recibido</span>
                <h2>¡Pedido enviado!<br>Falta la aprobación</h2>
                <p>Enviamos tu comanda a TORO GALLO por WhatsApp. El local confirmará la disponibilidad y <strong>aprobará tu pedido</strong>; entonces podrás pagar desde <strong>Seguir mi pedido</strong>.</p>
                <div class="success-code-box">
                    <span>Tu código de pedido</span>
                    <strong>${esc(order.code)}</strong>
                </div>
                ${order.delivery_quote_status === 'pending' ? '<div class="success-payment-note"><span>🛵</span><span><strong>Tarifa Delivery pendiente.</strong> El equipo fijará el monto en USD o Bs y aprobará el total antes de habilitar el pago.</span></div>' : `<div class="success-total"><span>Total: <strong>${usd(totals.total)}</strong></span><span>Bs: <strong>${bs(totals.totalBs)}</strong></span></div>`}
                <div class="success-payment-note"><span>⏳</span><span>Todavía <strong>no hagas el pago</strong>. Te avisaremos cuando tu pedido sea aprobado.</span></div>
                <div class="success-actions">
                    <a class="btn success-wa" href="${esc(order.whatsapp_url || '#')}" target="_blank" rel="noopener" data-success-wa>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 21l2.2-5.2A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.4 7.9c.2-.4.5-.4.7-.4h.6c.2 0 .5 0 .7.5l1 2.4c.1.2.2.5 0 .8l-.7.8c-.2.2-.2.4 0 .7.4.7 1.1 1.4 1.9 1.9.3.2.5.2.7 0l.8-.9c.2-.3.5-.2.7-.1l2.3 1c.3.1.5.3.5.5 0 .3-.2 1.5-.9 2-.6.5-1.4.7-2.3.5-2.7-.6-5.8-3.7-6.4-6.4-.2-.9 0-1.7.4-2.3Z"/></svg>
                        Enviar comanda por WhatsApp
                    </a>
                    <button type="button" class="btn btn-outline" style="width:100%" data-order-image="${esc(order.code)}">Enviar imagen del pedido por WhatsApp</button>
                    <div class="success-actions-secondary">
                        <button type="button" class="btn btn-outline" data-track-order="${esc(order.code)}">Seguir mi pedido</button>
                        <button type="button" class="btn btn-outline" data-success-copy="${esc(order.code)}">Copiar código</button>
                    </div>
                </div>
                <p class="success-footnote">Guarda tu código: con él y tu teléfono puedes consultar el estado cuando quieras.</p>
                <button type="button" class="copy-link" data-success-copy-message="${esc(waMessage.slice(0, 1800))}">Copiar resumen del pedido</button>
            </div>
        `;
        openModal(html, 'success', { label: 'Pedido confirmado' });
        window.setTimeout(() => {
            const wa = $('[data-success-wa]');
            if (wa && order.whatsapp_url) {
                try { window.open(order.whatsapp_url, '_blank', 'noopener'); } catch { /* popup blocked */ }
            }
        }, 320);
    }

    /* ================= Imagen de la orden, comprobante y pago diferido ================= */

    function phoneForCode(code) {
        if (TG.lastOrder && TG.lastOrder.code === code && TG.lastOrder.phone) return TG.lastOrder.phone;
        const saved = (TG.savedOrders || []).find(order => order.code === code);
        if (saved && saved.phone) return saved.phone;
        return $('#trackerPhone')?.value || TG.trackPhone || defaultCustomer().phone || '';
    }

    function wrapLines(ctx, text, maxWidth) {
        const words = String(text || '').split(/\s+/).filter(Boolean);
        const lines = [];
        let line = '';
        for (const word of words) {
            const next = line ? `${line} ${word}` : word;
            if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
        }
        if (line) lines.push(line);
        return lines;
    }

    function renderOrderCanvas(o) {
        const W = 800, PAD = 40, FONT = 'Arial, Helvetica, sans-serif';
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = 7000;
        const ctx = canvas.getContext('2d');
        const quotePending = o.order_type === 'delivery' && o.delivery_quote_status === 'pending';
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, 7000);
        ctx.textBaseline = 'alphabetic';
        const put = (txt, x, size, weight, color, align = 'left', y0 = y) => {
            ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(String(txt), x, y0);
        };
        let y = 0;
        ctx.fillStyle = '#1b1410'; ctx.fillRect(0, 0, W, 132);
        put('TORO GALLO', PAD, 40, 800, '#f0b54d', 'left', 62);
        put('Bar Restaurant · Yaritagua, Yaracuy', PAD, 18, 600, '#e9dccb', 'left', 96);
        put('COMPROBANTE DE PEDIDO', W - PAD, 20, 800, '#f0b54d', 'right', 62);
        put(formatDate(o.created_at), W - PAD, 16, 600, '#e9dccb', 'right', 96);
        y = 184;
        put(`Pedido ${o.code}`, PAD, 34, 800, '#1b1410');
        y += 36;
        put(`Estado: ${o.status_label}   ·   Pago: ${o.payment_status_label}`, PAD, 18, 700, '#8a5a00');
        y += 34;
        const line = () => { ctx.fillStyle = '#e4dccf'; ctx.fillRect(PAD, y, W - PAD * 2, 2); y += 26; };
        line();
        const info = (label, value) => {
            if (!value) return;
            put(label, PAD, 16, 700, '#7a6a58');
            ctx.font = `600 18px ${FONT}`;
            const lines = wrapLines(ctx, value, W - PAD * 2 - 170);
            lines.forEach((l, i) => { put(l, PAD + 170, 18, 600, '#1b1410', 'left', y + i * 24); });
            y += Math.max(1, lines.length) * 24 + 8;
        };
        info('Cliente', o.customer_name);
        info('Tipo', o.type_label);
        if (o.order_type === 'delivery') info('Dirección', o.delivery_address);
        if (o.order_type === 'pickup') info('Hora de retiro', o.requested_time);
        if (o.order_type === 'dinein') info('Mesa', o.dinein_table);
        y += 6; line();
        put('DETALLE', PAD, 16, 800, '#7a6a58'); y += 30;
        for (const item of o.items || []) {
            const title = `${item.quantity}x ${item.product_name}${item.variant_name ? ` (${item.variant_name})` : ''}`;
            ctx.font = `700 19px ${FONT}`;
            const lines = wrapLines(ctx, title, W - PAD * 2 - 130);
            lines.forEach((l, i) => put(l, PAD, 19, 700, '#1b1410', 'left', y + i * 25));
            if (!quotePending) put(usd(item.line_total), W - PAD, 19, 700, '#1b1410', 'right', y);
            y += lines.length * 25;
            const grouped = {};
            for (const op of item.options || []) (grouped[op.group_name] ||= []).push(op.option_name);
            for (const [g, names] of Object.entries(grouped)) {
                ctx.font = `500 15px ${FONT}`;
                wrapLines(ctx, `${g}: ${names.join(', ')}`, W - PAD * 2 - 40).forEach(l => { put(l, PAD + 18, 15, 500, '#6b5b4a'); y += 21; });
            }
            if (item.notes) { ctx.font = `500 15px ${FONT}`; wrapLines(ctx, `Nota: ${item.notes}`, W - PAD * 2 - 40).forEach(l => { put(l, PAD + 18, 15, 500, '#6b5b4a'); y += 21; }); }
            y += 12;
        }
        line();
        const amount = (label, value, strong) => { put(label, PAD, strong ? 22 : 18, strong ? 800 : 600, '#1b1410'); put(value, W - PAD, strong ? 24 : 18, strong ? 800 : 600, '#1b1410', 'right'); y += strong ? 38 : 30; };
        if (quotePending) {
            put('TARIFA DELIVERY PENDIENTE DE COTIZACIÓN', PAD, 20, 800, '#8a5a00'); y += 32;
            put('El equipo del restaurante registrará la tarifa y aprobará el total antes del pago.', PAD, 16, 500, '#6b5b4a'); y += 26;
        } else {
            amount('Subtotal', usd(o.subtotal));
            if (Number(o.delivery_fee) > 0) amount('Delivery', o.delivery_fee_currency === 'VES' ? bs(o.delivery_fee_amount) : usd(o.delivery_fee_amount || o.delivery_fee));
            amount('TOTAL USD', usd(o.total_usd), true);
            amount('TOTAL Bs', bs(o.total_bs), true);
            put(`Tasa del pedido: Bs ${Number(o.exchange_rate || 0).toFixed(2)} por USD`, PAD, 15, 500, '#6b5b4a'); y += 30;
        }
        if ((o.payments || []).length) {
            line(); put('PAGOS', PAD, 16, 800, '#7a6a58'); y += 28;
            for (const p of o.payments) { put(`${p.method_label} · ${usd(p.amount_usd)}`, PAD, 18, 600, '#1b1410'); put(p.status_label, W - PAD, 16, 700, '#8a5a00', 'right'); y += 28; }
        } else if (o.awaiting_approval) {
            y += 4; put('Pedido pendiente de aprobación del local. El pago se habilita al aprobarse.', PAD, 15, 600, '#8a5a00'); y += 28;
        }
        line();
        put('Documento informativo del pedido. No constituye factura fiscal.', W / 2, 14, 500, '#8a7a68', 'center'); y += 24;
        put('¡Gracias por elegir TORO GALLO desde 1979!', W / 2, 16, 700, '#1b1410', 'center'); y += 20;
        const out = document.createElement('canvas');
        out.width = W; out.height = y + 24;
        const octx = out.getContext('2d');
        octx.fillStyle = '#ffffff'; octx.fillRect(0, 0, out.width, out.height);
        octx.drawImage(canvas, 0, 0, W, out.height, 0, 0, W, out.height);
        return out;
    }

    const canvasBlob = (canvas, type, quality) => new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen.'))), type, quality));

    async function canvasToPdfBlob(canvas) {
        const jpeg = new Uint8Array(await (await canvasBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer());
        const pw = 595.28, ph = Math.round(pw * canvas.height / canvas.width * 100) / 100;
        const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
        const push = data => { const b = typeof data === 'string' ? enc.encode(data) : data; parts.push(b); len += b.length; };
        const begin = n => { offs[n] = len; push(`${n} 0 obj\n`); };
        push('%PDF-1.4\n');
        begin(1); push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
        begin(2); push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
        begin(3); push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
        begin(4); push(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); push(jpeg); push('\nendstream\nendobj\n');
        const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
        begin(5); push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
        const xref = len;
        push('xref\n0 6\n0000000000 65535 f \n');
        for (let n = 1; n <= 5; n++) push(`${String(offs[n]).padStart(10, '0')} 00000 n \n`);
        push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
        return new Blob(parts, { type: 'application/pdf' });
    }

    function downloadBlob(blob, name) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    }

    async function loadOrderForImage(code) {
        const phone = phoneForCode(code);
        if (digits(phone).length < 10) throw new Error('Abre "Seguir mi pedido" e indica tu teléfono para generar el comprobante.');
        return api('order-status', { params: { code, phone }, quiet: true });
    }

    async function downloadInvoice(code, format) {
        toast('Generando comprobante…');
        try {
            const order = await loadOrderForImage(code);
            const canvas = renderOrderCanvas(order);
            const base = `TORO-GALLO-${code}`;
            if (format === 'pdf') downloadBlob(await canvasToPdfBlob(canvas), `${base}.pdf`);
            else if (format === 'jpg') downloadBlob(await canvasBlob(canvas, 'image/jpeg', 0.92), `${base}.jpg`);
            else downloadBlob(await canvasBlob(canvas, 'image/png'), `${base}.png`);
            toast('Comprobante descargado.', 'success');
        } catch (error) { toast(error.message || 'No se pudo generar el comprobante.', 'error'); }
    }

    async function shareOrderImage(code) {
        try {
            const order = await loadOrderForImage(code);
            const blob = await canvasBlob(renderOrderCanvas(order), 'image/png');
            const file = new File([blob], `TORO-GALLO-${code}.png`, { type: 'image/png' });
            const number = digits(TG.settings?.whatsapp_number || TG_CONFIG.whatsapp);
            if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
                try {
                    await navigator.share({ files: [file], title: `Pedido ${code}`, text: `Pedido ${code} · TORO GALLO` });
                    toast('En WhatsApp elige el chat de TORO GALLO para enviarla.', 'success');
                } catch (error) { if (error && error.name !== 'AbortError') throw error; }
                return;
            }
            downloadBlob(blob, `TORO-GALLO-${code}.png`);
            toast('Imagen descargada. Adjúntala en el chat de WhatsApp de TORO GALLO.', 'success');
            window.open(`https://wa.me/${number}?text=${encodeURIComponent(`Hola TORO GALLO, te envío la imagen de mi pedido ${code}.`)}`, '_blank', 'noopener');
        } catch (error) { toast(error.message || 'No se pudo preparar la imagen.', 'error'); }
    }

    async function sendPaymentToWhatsApp(code) {
        try {
            const order = await loadOrderForImage(code);
            const pays = (order.payments || []).filter(p => p.status !== 'rejected');
            const lines = ['*TORO GALLO · PAGO DEL PEDIDO*', `Pedido: *${order.code}*`, `Cliente: ${order.customer_name}`];
            pays.forEach(p => lines.push(`${p.method_label}: ${usd(p.amount_usd)}${p.reference ? ` · Ref. ${p.reference}` : ''}`));
            lines.push(`Total: ${usd(order.total_usd)} / ${bs(order.total_bs)}`, 'Te envío la captura de mi pago.');
            const text = lines.join('\n');
            const number = digits(TG.settings?.whatsapp_number || TG_CONFIG.whatsapp);
            const proof = TG.lastPayProof && TG.lastPayProof.code === code ? TG.lastPayProof : null;
            if (proof) {
                const blob = await (await fetch(proof.dataUrl)).blob();
                const ext = blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/png' ? 'png' : 'jpg';
                const file = new File([blob], `Pago-${code}.${ext}`, { type: blob.type });
                if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
                    try {
                        await navigator.share({ files: [file], title: `Pago ${code}`, text });
                        toast('En WhatsApp elige el chat de TORO GALLO para enviarla.', 'success');
                    } catch (error) { if (error && error.name !== 'AbortError') throw error; }
                    return;
                }
                downloadBlob(blob, file.name);
                toast('Captura descargada. Adjúntala en el chat de WhatsApp.', 'success');
            } else {
                toast('Adjunta la captura de tu pago en el chat de WhatsApp.');
            }
            window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        } catch (error) { toast(error.message || 'No se pudo preparar el envío.', 'error'); }
    }

    function sendPaymentBoxHTML(order) {
        const pending = (order.payments || []).some(p => p.status !== 'rejected' && p.status !== 'verified');
        if (!pending) return '';
        return `
            <div class="checkout-info-banner is-green" style="margin-top:14px;display:block">
                <div style="margin-bottom:8px"><strong>📲 Último paso:</strong> envía la captura de tu pago por WhatsApp para que lo validemos más rápido.</div>
                <button type="button" class="btn btn-primary" style="width:100%;font-size:13px;padding:10px" data-send-payment="${esc(order.code)}">Enviar captura de pago por WhatsApp</button>
            </div>
        `;
    }

    function invoiceButtonsHTML(code) {
        return `
            <div class="tracker-invoice" style="margin-top:14px;padding:14px;border:1px solid rgba(240,181,77,.25);border-radius:10px;background:rgba(240,181,77,.06)">
                <div style="font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--amber);margin-bottom:8px">Comprobante de tu pedido</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button type="button" class="btn btn-outline" style="flex:1;min-width:84px;font-size:13px;padding:10px" data-invoice="pdf" data-code="${esc(code)}">PDF</button>
                    <button type="button" class="btn btn-outline" style="flex:1;min-width:84px;font-size:13px;padding:10px" data-invoice="png" data-code="${esc(code)}">PNG</button>
                    <button type="button" class="btn btn-outline" style="flex:1;min-width:84px;font-size:13px;padding:10px" data-invoice="jpg" data-code="${esc(code)}">JPG</button>
                </div>
                <button type="button" class="btn btn-primary" style="width:100%;margin-top:8px;font-size:13px;padding:10px" data-order-image="${esc(code)}">Enviar imagen del pedido por WhatsApp</button>
            </div>
        `;
    }

    /* ---- Pago después de la aprobación ---- */

    function startPayForm(order) {
        const methods = enabledPaymentMethods();
        if (!methods.length) { TG.payForm = null; return; }
        const keep = TG.payForm && TG.payForm.code === order.code ? TG.payForm.payment : null;
        TG.payForm = { code: order.code, phone: phoneForCode(order.code), total: Number(order.total_usd), payment: keep || { ...blankPayment(methods[0]), amount_usd: Number(order.total_usd) } };
    }

    function payFormHTML(order) {
        const f = TG.payForm;
        if (!f || f.code !== order.code) return '';
        const methods = enabledPaymentMethods();
        return `
            <div class="payform" id="payFormRoot" style="margin-top:14px">
                <div class="checkout-info-banner is-green"><span>✅</span><span><strong>¡Tu pedido fue aprobado!</strong> Hay disponibilidad. ${order.pay_rejected ? 'Tu pago anterior fue rechazado: regístralo de nuevo.' : 'Ahora puedes realizar el pago.'}</span></div>
                <div class="payment-methods">
                    ${methods.map(method => `
                        <button type="button" class="payment-method ${f.payment.method === method ? 'is-active' : ''}" data-payform-method="${method}">
                            <span class="payment-method-icon">${PAYMENT_META[method].icon}</span>
                            <strong>${PAYMENT_META[method].label}</strong>
                            <span>${PAYMENT_META[method].short}</span>
                        </button>`).join('')}
                </div>
                ${paymentFieldsHTML(f.payment, 0, false)}
                <button type="button" class="btn btn-primary" style="width:100%;margin-top:12px" data-payform-submit>Registrar pago · ${usd(f.total)} / ${bs(safeNumber(order.total_bs))}</button>
            </div>
        `;
    }

    function rerenderPayForm() {
        const root = $('#payFormRoot');
        if (!root || !TG.lastTrackedOrder) return;
        const tmp = document.createElement('div');
        tmp.innerHTML = payFormHTML(TG.lastTrackedOrder);
        if (tmp.firstElementChild) root.replaceWith(tmp.firstElementChild);
    }

    async function submitPayForm(button) {
        const f = TG.payForm;
        if (!f || f.submitting) return;
        const p = f.payment;
        if (['pago_movil', 'transferencia', 'zelle', 'c2p'].includes(p.method) && !String(p.reference || '').trim()) { toast(`Indica la referencia de ${PAYMENT_META[p.method].label}.`, 'error'); return; }
        f.submitting = true;
        const label = button.innerHTML;
        button.disabled = true; button.innerHTML = '<span class="loading-spinner"></span> Enviando pago…';
        try {
            await api('order-pay', { method: 'POST', body: { code: f.code, phone: f.phone, payments: [{
                method: p.method, account_id: p.account_id || null, amount_usd: f.total, reference: String(p.reference || '').trim(),
                bank: String(p.bank || '').trim(), phone: String(p.phone || '').trim(), cedula: String(p.cedula || '').trim(), proof_data: p.proofData || null } ] } });
            TG.lastPayProof = p.proofData ? { code: f.code, dataUrl: p.proofData } : null;
            TG.payForm = null;
            toast('Pago registrado. Lo verificaremos y te avisaremos.', 'success');
            await trackOrder(f.code, f.phone);
        } catch (error) {
            f.submitting = false; button.disabled = false; button.innerHTML = label;
            toast(error.message, 'error');
        }
    }

    function scheduleTrackPoll(order) {
        if (TG.trackTimer) { window.clearTimeout(TG.trackTimer); TG.trackTimer = null; }
        if (!order || !order.awaiting_approval) return;
        TG.trackTimer = window.setTimeout(async () => {
            if (TG.currentModal !== 'tracker' || !$('#trackerResult')) return;
            try {
                const data = await api('order-status', { params: { code: order.code, phone: TG.trackPhone }, quiet: true });
                if (!data.awaiting_approval) { toast('¡Tu pedido fue aprobado! Ya puedes pagar.', 'success'); await trackOrder(order.code, TG.trackPhone); return; }
                scheduleTrackPoll(data);
            } catch { scheduleTrackPoll(order); }
        }, 15000);
    }

    document.addEventListener('click', event => {
        const t = event.target;
        if (!(t instanceof Element)) return;
        const inv = t.closest('[data-invoice]');
        if (inv) { event.preventDefault(); downloadInvoice(inv.dataset.code, inv.dataset.invoice); return; }
        const img = t.closest('[data-order-image]');
        if (img) { event.preventDefault(); shareOrderImage(img.dataset.orderImage); return; }
        const m = t.closest('[data-payform-method]');
        if (m && TG.payForm) {
            event.preventDefault();
            const method = m.dataset.payformMethod;
            TG.payForm.payment = { ...blankPayment(method), amount_usd: TG.payForm.total };
            rerenderPayForm();
            return;
        }
        const sp = t.closest('[data-send-payment]');
        if (sp) { event.preventDefault(); sendPaymentToWhatsApp(sp.dataset.sendPayment); return; }
        const sub = t.closest('[data-payform-submit]');
        if (sub) { event.preventDefault(); submitPayForm(sub); }
    });
    document.addEventListener('input', event => {
        const t = event.target;
        if (!(t instanceof HTMLElement) || !TG.payForm || !t.closest('#payFormRoot')) return;
        const field = t.dataset.payField;
        if (field) TG.payForm.payment[field] = t.value;
    });
    document.addEventListener('change', async event => {
        const t = event.target;
        if (!(t instanceof HTMLElement) || !TG.payForm || !t.closest('#payFormRoot')) return;
        if (t.dataset.payAccount !== undefined) { TG.payForm.payment.account_id = Number(t.value); rerenderPayForm(); return; }
        if (t.dataset.payProof !== undefined) {
            const file = t.files && t.files[0];
            if (!file) return;
            try {
                TG.payForm.payment.proofData = await readFileAsDataUrl(file);
                TG.payForm.payment.proofName = file.name;
                const zone = t.closest('.upload-zone');
                if (zone) { zone.classList.add('is-uploaded'); const span = zone.querySelector('span'); if (span) span.innerHTML = `<strong>${esc(file.name)}</strong> · listo para enviar`; }
                toast('Comprobante cargado.', 'success');
            } catch (error) { t.value = ''; toast(error.message, 'error'); }
        }
    });

    /* ================= Order tracking ================= */

    function statusSteps(type) {
        return STATUS_STEPS[type] || STATUS_STEPS.delivery;
    }

    function openTracker(code = '') {
        const html = trackerHTML(code);
        openModal(html, 'tracker', { panelClass: 'tracker-panel', label: 'Seguir pedido' });
    }

    function trackerHTML(prefillCode = '') {
        const saved = TG.savedOrders.slice(0, 5);
        return `
            ${modalCloseButton()}
            <div class="tracker-modal">
                <div class="tracker-head">
                    <span class="section-kicker">Estado del pedido</span>
                    <h2>Sigue tu pedido</h2>
                    <p>Ingresa el código y el teléfono con el que hiciste la compra.</p>
                </div>
                <div class="tracker-search">
                    <input class="input" id="trackerCode" placeholder="Código · TG-…" value="${esc(prefillCode)}" autocomplete="off">
                    <input class="input" id="trackerPhone" type="tel" inputmode="tel" placeholder="Teléfono" value="${esc(defaultCustomer().phone)}" autocomplete="tel">
                    <button class="btn btn-primary" type="button" data-track-submit>Consultar</button>
                </div>
                ${saved.length ? `
                    <div class="saved-orders">
                        <div class="saved-orders-title">Tus últimos pedidos</div>
                        ${saved.map(order => `
                            <button type="button" class="saved-order" data-track-order="${esc(order.code)}">
                                <div>
                                    <strong>${esc(order.code)}</strong>
                                    <span>${formatDate(order.created_at)} · ${order.status === 'cancelled' ? 'Pedido cancelado' : order.delivery_quote_status === 'pending' ? 'Tarifa por cotizar' : usd(order.total_usd)}</span>
                                </div>
                                <span class="saved-order-status">${esc(order.status_label || 'Ver estado')}</span>
                            </button>
                        `).join('')}
                    </div>
                ` : ''}
                <div id="trackerResult">
                    <div class="tracker-placeholder">
                        <span>🧾</span>
                        Aquí verás el avance de tu pedido en tiempo real.
                    </div>
                </div>
            </div>
        `;
    }

    async function trackOrder(code, phone) {
        const result = $('#trackerResult');
        if (!result) return;
        if (!code || digits(phone).length < 10) {
            toast('Indica el código y un teléfono válido.', 'error');
            return;
        }
        result.innerHTML = '<div class="tracker-placeholder"><span class="loading-spinner"></span><br>Consultando tu pedido…</div>';
        try {
            const data = await api('order-status', { params: { code, phone } });
            TG.lastTrackedOrder = data;
            TG.trackPhone = phone;
            if (data.can_pay) startPayForm({ ...data, phone }); else TG.payForm = null;
            result.innerHTML = trackerResultHTML(data);
            scheduleTrackPoll(data);
        } catch (error) {
            result.innerHTML = `
                <div class="tracker-placeholder">
                    <span>🔎</span>
                    ${esc(error.message)}
                </div>
            `;
        }
    }

    function trackerResultHTML(order) {
        const steps = statusSteps(order.order_type);
        const currentIndex = steps.findIndex(step => step[0] === order.status);
        const cancelled = order.status === 'cancelled';
        const timeline = steps.map((step, index) => {
            const done = !cancelled && currentIndex > index;
            const current = !cancelled && currentIndex === index;
            return `
                <div class="tracker-step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}">
                    <div class="tracker-dot">${done ? '✓' : ''}</div>
                    <span>${step[1]}</span>
                </div>
            `;
        }).join('');
        const quoteUnpriced = order.order_type === 'delivery' && order.delivery_quote_status === 'pending';
        const quotePending = quoteUnpriced && order.status === 'pending_confirmation';
        const items = (order.items || []).map(item => `
            <div class="tracker-item">
                <span><strong>${item.quantity}x</strong> ${esc(item.product_name)}${item.variant_name ? ` · ${esc(item.variant_name)}` : ''}</span>
                ${quoteUnpriced ? '' : `<span>${usd(item.line_total)}</span>`}
            </div>
        `).join('');
        return `
            <div class="tracker-result">
                <div class="tracker-order-head">
                    <div class="tracker-order-top">
                        <h3>${esc(order.code)}</h3>
                        <span class="status-chip ${esc(order.status)}">${esc(order.status_label)}</span>
                    </div>
                    <div class="tracker-meta">${esc(order.type_label)} · ${formatDate(order.created_at)}</div>
                </div>
                ${cancelled ? `
                    <div class="tracker-body">
                        <div class="checkout-info-banner is-warning" style="margin-bottom:0"><span>⚠️</span><span>Este pedido fue cancelado. Escríbenos por WhatsApp si necesitas ayuda.</span></div>
                    </div>
                ` : `<div class="tracker-timeline">${timeline}</div>`}
                <div class="tracker-body">
                    <div class="tracker-items">${items}</div>
                    ${quotePending ? '<div class="checkout-info-banner is-warning"><span>🛵</span><span>Tarifa Delivery pendiente de cotización manual. El importe final aparecerá cuando el restaurante apruebe el pedido.</span></div>' : quoteUnpriced ? '<div class="checkout-info-banner is-warning"><span>ℹ️</span><span>El pedido fue cancelado antes de establecer la tarifa Delivery; no se generó un total final.</span></div>' : `<div class="tracker-total"><span>Total (${order.exchange_rate ? `tasa Bs ${Number(order.exchange_rate).toFixed(2)}` : 'USD'})</span><div style="text-align:right"><strong>${usd(order.total_usd)}</strong><div style="color:var(--amber);font-size:12px">${bs(order.total_bs)}</div></div></div>`}
                    <div class="tracker-payment">
                        <span>Pago · ${esc(order.payment_status_label)}</span>
                        <strong>${esc(order.type_label)}</strong>
                    </div>
                    ${order.awaiting_approval ? `<div class="checkout-info-banner is-warning" style="margin-top:14px"><span>⏳</span><span><strong>${quotePending ? 'Esperando tarifa y aprobación del local.' : 'Esperando aprobación del local.'}</strong> ${quotePending ? 'El equipo está revisando la solicitud y fijará la tarifa Delivery.' : 'Estamos confirmando la disponibilidad.'} Esta pantalla se actualiza sola; no pagues todavía.</span></div>` : ''}
                    ${order.can_pay ? payFormHTML(order) : ''}
                    ${sendPaymentBoxHTML(order)}
                    ${invoiceButtonsHTML(order.code)}
                    ${order.status === 'delivered' ? `
                    <div class="tracker-review-invite" style="margin-top:14px;padding:14px;border:1px solid rgba(240,181,77,.25);border-radius:10px;background:rgba(240,181,77,.08)">
                        <div style="font-size: 12px;font-weight: 800;letter-spacing:.1em;text-transform:uppercase;color:var(--amber);margin-bottom:8px">¿Cómo estuvo tu pedido?</div>
                        <button type="button" class="btn btn-primary" style="width:100%;font-size:13px;padding:10px" data-review-order data-order-id="${order.id}">
                            ⭐ Calificar comida, atención y delivery
                        </button>
                    </div>
                    ` : ''}
                    <div class="tracker-result-actions">
                        <button type="button" class="btn btn-outline" data-track-refresh="${esc(order.code)}">Actualizar</button>
                        <button type="button" class="btn btn-ghost" data-open-account>Mis puntos</button>
                    </div>
                </div>
            </div>
        `;
    }

    /* ================= Account ================= */

    function openAccount() {
        renderAccountModal();
    }

    function accountLoyaltyHTML() {
        return `
            <div class="account-card">
                <div class="account-card-label"><span>Programa de fidelidad</span><span>⭐</span></div>
                <form class="account-loyalty-form" data-loyalty-form>
                    <input class="input" id="loyaltyPhone" type="tel" inputmode="tel" placeholder="Tu teléfono" value="${esc(defaultCustomer().phone)}" autocomplete="tel">
                    <button class="btn btn-primary" type="submit">Consultar</button>
                </form>
                <div class="loyalty-result" id="loyaltyResult"></div>
            </div>
        `;
    }

    function renderAccountModal() {
        const saved = TG.savedOrders.slice(0, 4);
        const html = `
            ${modalCloseButton()}
            <div class="account-modal">
                <div class="account-head">
                    <span class="section-kicker">Tu cuenta</span>
                    <h2>Mi TORO GALLO</h2>
                    <p>Puntos, pedidos y preferencias en un solo lugar.</p>
                </div>
                ${accountLoyaltyHTML()}
                <div class="account-card">
                    <div class="account-card-label">Moneda de visualización</div>
                    <div class="account-currency">
                        <button type="button" data-currency="usd" class="${TG.currency === 'usd' ? 'is-active' : ''}">USD</button>
                        <button type="button" data-currency="bs" class="${TG.currency === 'bs' ? 'is-active' : ''}">Bolívares</button>
                        <button type="button" data-currency="dual" class="${TG.currency === 'dual' ? 'is-active' : ''}">Dual</button>
                    </div>
                    <div class="account-rate">Tasa del día: Bs ${Number(rate()).toFixed(2)} por USD</div>
                </div>
                ${saved.length ? `
                    <div class="account-card">
                        <div class="account-card-label"><span>Últimos pedidos</span><span>🧾</span></div>
                        ${saved.map(order => `
                            <button type="button" class="saved-order" data-track-order="${esc(order.code)}">
                                <div><strong>${esc(order.code)}</strong><span>${formatDate(order.created_at)} · ${usd(order.total_usd)}</span></div>
                                <span class="saved-order-status">${esc(order.status_label || 'Ver')}</span>
                            </button>
                        `).join('')}
                    </div>
                ` : ''}
                <div class="account-card">
                    <div class="account-card-label">Enlaces rápidos</div>
                    <div class="account-links">
                        <button type="button" class="account-link" data-open-orders><span>🚚</span> Seguir un pedido</button>
                        <a class="account-link" href="https://wa.me/${digits(TG.settings?.whatsapp_number || TG_CONFIG.whatsapp)}" target="_blank" rel="noopener"><span>💬</span> WhatsApp</a>
                        ${socialLinksHTML('account')}
                    </div>
                </div>
                ${renderAccountFavoritesHTML()}
                <div class="account-foot"><a href="#" data-close-modal>Volver al menú</a></div>
            </div>
        `;
        openModal(html, 'account', { panelClass: 'account-panel', label: 'Mi cuenta' });
    }

    function renderAccountFavoritesHTML() {
        const favs = Array.isArray(TG.favorites) ? [...TG.favorites] : (TG.favorites ? [...TG.favorites] : []);
        if (!favs.length) {
            return `
                <div class="account-card account-favorites-section">
                    <div class="account-card-label"><span>Mis favoritos</span><span>❤️</span></div>
                    <div class="account-favorites-empty">Aún no tienes platos favoritos. Toca el corazón en el menú para guardarlos aquí.</div>
                </div>
            `;
        }
        return `
            <div class="account-card account-favorites-section">
                <div class="account-card-label"><span>Mis favoritos</span><span>❤️</span></div>
                <div class="account-fav-list">
                    ${favs.map(id => {
                        const product = TG.products.find(p => Number(p.id) === Number(id));
                        if (!product) return '';
                        return `
                            <button type="button" class="account-fav-item" data-remove-fav="${product.id}">
                                <span class="account-fav-emoji">${esc(product.emoji || '🍽️')}</span>
                                <div class="account-fav-info">
                                    <div class="account-fav-name">${esc(product.name)}</div>
                                </div>
                                <button type="button" class="account-fav-remove" data-remove-fav="${product.id}" style="margin-left:auto">Quitar</button>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    /* ================= Reseñas ================= */

    function starsHTML(selected = 0, readonly = false) {
        return Array.from({ length: 5 }, (_, i) => {
            const n = i + 1;
            const cls = readonly
                ? `star-readonly ${n <= selected ? 'is-selected' : 'is-empty'}`
                : `star ${n <= selected ? 'is-selected' : ''}`;
            return `<span class="${cls}" data-star="${n}" aria-label="${n} estrellas">${n <= selected ? '★' : '☆'}</span>`;
        }).join('');
    }

    function renderProductReviewModal(productId) {
        const product = TG.products.find(p => Number(p.id) === Number(productId));
        if (!product) return;
        let selected = 0;
        const html = `
            ${modalCloseButton()}
            <div class="review-modal">
                <div class="review-modal-head">
                    <h2>Califica "${esc(product.name)}"</h2>
                    <p>¿Cómo estuvo tu experiencia con este plato?</p>
                </div>
                <div class="review-stars-group">
                    <div class="review-stars-label">Calificación</div>
                    <div class="stars" id="productReviewStars">${starsHTML(0)}</div>
                </div>
                <div class="review-comment-group">
                    <div class="review-comment-label">Comentario</div>
                    <textarea class="textarea review-textarea" id="productReviewComment" maxlength="500" placeholder="Cuéntanos qué te gustó o qué podemos mejorar…"></textarea>
                </div>
                <div class="review-modal-footer" style="display:flex;gap:10px;justify-content:flex-end">
                    <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
                    <button type="button" class="btn btn-primary" data-submit-product-review data-product-id="${product.id}" disabled>Enviar reseña</button>
                </div>
            </div>
        `;
        openModal(html, 'product-review', { panelClass: 'review-modal-panel', label: 'Calificar plato' });

        const starEls = document.querySelectorAll('#productReviewStars .star');
        starEls.forEach(el => {
            el.addEventListener('click', () => {
                selected = Number(el.dataset.star);
                starEls.forEach((e, i) => {
                    const n = i + 1;
                    e.classList.toggle('is-selected', n <= selected);
                });
                updateSubmitBtn();
            });
        });
        const comment = $('#productReviewComment');
        if (comment) {
            comment.addEventListener('input', updateSubmitBtn);
        }
        function updateSubmitBtn() {
            const btn = document.querySelector('[data-submit-product-review]');
            if (btn) btn.disabled = selected === 0;
        }
    }

    async function submitProductReview(productId, rating, comment) {
        const phone = defaultCustomer().phone;
        if (!phone) {
            toast('Indica tu teléfono en Mi cuenta para dejar reseñas.', 'error');
            return;
        }
        try {
            await api('reviews/product', {
                method: 'POST',
                body: { phone, product_id: productId, rating, comment }
            });
            toast('Gracias por tu reseña ⭐', 'success');
            closeModal();
            renderProductModal();
        } catch (error) {
            toast(error.message || 'No se pudo enviar la reseña.', 'error');
        }
    }

    function renderOrderReviewModal(order) {
        let food = 5, service = 5, delivery = 5;
        const html = `
            ${modalCloseButton()}
            <div class="review-modal">
                <div class="review-modal-head">
                    <h2>Valora tu pedido ${esc(order.code)}</h2>
                    <p>Nos ayuda mucho saber cómo estuvo la comida, la atención y el delivery.</p>
                </div>
                <div class="order-review-grid">
                    <div class="order-review-item">
                        <label>Comida</label>
                        <div class="stars" id="orderReviewFood">${starsHTML(food)}</div>
                    </div>
                    <div class="order-review-item">
                        <label>Atención al cliente</label>
                        <div class="stars" id="orderReviewService">${starsHTML(service)}</div>
                    </div>
                    <div class="order-review-item" style="grid-column: 1 / -1;">
                        <label>Servicio de delivery</label>
                        <div class="stars" id="orderReviewDelivery">${starsHTML(delivery)}</div>
                    </div>
                </div>
                <div class="review-comment-group">
                    <div class="review-comment-label">Comentario general</div>
                    <textarea class="textarea review-textarea" id="orderReviewComment" maxlength="500" placeholder="¿Qué estuvo bien y qué podemos mejorar?…"></textarea>
                </div>
                <div class="review-modal-footer" style="display:flex;gap:10px;justify-content:flex-end">
                    <button type="button" class="btn btn-ghost" data-close-modal>Más tarde</button>
                    <button type="button" class="btn btn-primary" data-submit-order-review data-order-id="${order.id}">Enviar valoración</button>
                </div>
            </div>
        `;
        openModal(html, 'order-review', { panelClass: 'review-modal-panel', label: 'Valorar pedido' });

        const setupStars = (containerId, setter) => {
            const starEls = document.querySelectorAll(`#${containerId} .star`);
            starEls.forEach(el => {
                el.addEventListener('click', () => {
                    const n = Number(el.dataset.star);
                    setter(n);
                    starEls.forEach((e, i) => {
                        e.classList.toggle('is-selected', i + 1 <= n);
                    });
                });
            });
        };
        setupStars('orderReviewFood', (n) => { food = n; });
        setupStars('orderReviewService', (n) => { service = n; });
        setupStars('orderReviewDelivery', (n) => { delivery = n; });
    }

    async function submitOrderReview(orderId, food, service, delivery, comment) {
        const phone = defaultCustomer().phone;
        if (!phone) {
            toast('Indica tu teléfono en Mi cuenta para dejar reseñas.', 'error');
            return;
        }
        try {
            await api('reviews/order', {
                method: 'POST',
                body: { phone, order_id: orderId, rating_food: food, rating_service: service, rating_delivery: delivery, comment }
            });
            toast('Gracias por valorar tu pedido ⭐', 'success');
            closeModal();
        } catch (error) {
            toast(error.message || 'No se pudo enviar la valoración.', 'error');
        }
    }

    async function lookupLoyalty(phone) {
        const box = $('#loyaltyResult');
        if (!box) return;
        if (digits(phone).length < 10) {
            toast('Escribe un teléfono válido.', 'error');
            return;
        }
        box.classList.add('is-visible');
        box.innerHTML = '<div class="loading-spinner"></div>';
        try {
            const data = await api('loyalty', { params: { phone } });
            if (!data.found) {
                box.innerHTML = `<p style="color:var(--muted);font-size: 13px;line-height:1.6">Aún no tienes puntos con este teléfono. <strong style="color:var(--amber)">Cada pedido suma.</strong></p>`;
                return;
            }
            box.innerHTML = `
                <div class="loyalty-points"><strong>${data.points}</strong><span>puntos disponibles</span></div>
                <div class="loyalty-meta">
                    <span>Hola, <strong>${esc(data.name)}</strong></span>
                    <span><strong>${data.orders_count}</strong> pedidos</span>
                    <span><strong>${usd(data.total_spent)}</strong> en total</span>
                </div>
            `;
        } catch (error) {
            box.innerHTML = `<p style="color:var(--danger);font-size: 13px">${esc(error.message)}</p>`;
        }
    }

    /* ================= Payment input helpers ================= */

    function readRawDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
            reader.readAsDataURL(file);
        });
    }

    /* Los comprobantes de imagen se reducen a JPEG (máx. 1280 px) para que
       pesen poco y entren en el límite del servidor (~1,4 MB). */
    async function readFileAsDataUrl(file) {
        const isImage = /^image\/(jpeg|png|webp)$/i.test(file.type || '');
        if (!isImage) {
            if (file.size > 1000 * 1024) {
                throw new Error('El PDF supera 1 MB. Envía una captura/foto del comprobante en su lugar.');
            }
            return readRawDataUrl(file);
        }
        if (file.size > 12 * 1024 * 1024) {
            throw new Error('La imagen es demasiado grande (máx. 12 MB).');
        }
        const raw = await readRawDataUrl(file);
        try {
            const img = await new Promise((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error('imagen inválida'));
                el.src = raw;
            });
            const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            for (const q of [0.82, 0.65, 0.5]) {
                const out = canvas.toDataURL('image/jpeg', q);
                if (out.length * 0.75 < 1300 * 1024) return out;
            }
            throw new Error('No se pudo reducir el comprobante. Intenta con otra captura.');
        } catch (error) {
            if (file.size <= 1000 * 1024) return raw;
            throw error instanceof Error ? error : new Error('No se pudo procesar la imagen.');
        }
    }

    function syncPaymentAmounts(index) {
        const c = TG.checkout;
        if (!c || !c.mixed || c.payments.length < 2) return;
        const totals = checkoutTotals();
        const amount = Math.max(0, safeNumber(c.payments[index].amount_usd));
        c.payments[index].amount_usd = Math.round(amount * 100) / 100;
        const other = index === 0 ? 1 : 0;
        c.payments[other].amount_usd = Math.max(0, Math.round((totals.total - c.payments[index].amount_usd) * 100) / 100);
        const otherInput = $(`[data-pay-amount="${other}"]`);
        if (otherInput) otherInput.value = c.payments[other].amount_usd.toFixed(2);
        updatePaymentRemaining();
    }

    /* ================= Event wiring ================= */

    function bindGlobalEvents() {
        document.addEventListener('click', handleClick);
        document.addEventListener('input', handleInput);
        document.addEventListener('change', handleChange);
        document.addEventListener('submit', handleSubmit);
        document.addEventListener('keydown', handleKeydown);
        window.addEventListener('scroll', handleScroll, { passive: true });
    }

    function handleClick(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;

        const closeTrigger = target.closest('[data-close-modal]');
        if (closeTrigger) {
            event.preventDefault();
            closeModal();
            return;
        }

        const currencyBtn = target.closest('[data-currency]');
        if (currencyBtn) {
            setCurrency(currencyBtn.dataset.currency);
            return;
        }

        if (target.closest('[data-open-cart]')) {
            event.preventDefault();
            openCart();
            return;
        }

        if (target.closest('[data-open-account]')) {
            event.preventDefault();
            openAccount();
            return;
        }

        if (target.closest('[data-open-orders]')) {
            event.preventDefault();
            openTracker();
            return;
        }

        const modeBtn = target.closest('[data-order-mode]');
        if (modeBtn) {
            const mode = modeBtn.dataset.orderMode;
            if (TG.cart.length) {
                openCheckout(mode);
            } else {
                const section = $('#menu');
                if (section) section.scrollIntoView({ behavior: 'smooth' });
                toast('Elige tus platos y luego continúa con el pedido.', 'info');
            }
            return;
        }

        const categoryBtn = target.closest('[data-category]');
        if (categoryBtn) {
            TG.activeCategory = categoryBtn.dataset.category;
            renderCategoryBar();
            renderProducts();
            return;
        }

        const addBtn = target.closest('.product-add-btn');
        if (addBtn) {
            event.stopPropagation();
            openProduct(addBtn.dataset.productId);
            return;
        }

        const favBtn = target.closest('.product-fav-btn');
        if (favBtn) {
            event.stopPropagation();
            toggleFavorite(Number(favBtn.dataset.productId), favBtn);
            return;
        }

        const submitProductReviewBtn = target.closest('[data-submit-product-review]');
        if (submitProductReviewBtn) {
            event.preventDefault();
            const productId = Number(submitProductReviewBtn.dataset.productId);
            const starEls = document.querySelectorAll('#productReviewStars .star');
            let rating = 0;
            starEls.forEach((e, i) => { if (e.classList.contains('is-selected')) rating = i + 1; });
            const comment = $('#productReviewComment')?.value?.trim() || '';
            if (rating === 0) {
                toast('Selecciona una calificación.', 'error');
                return;
            }
            submitProductReview(productId, rating, comment);
            return;
        }

        const submitOrderReviewBtn = target.closest('[data-submit-order-review]');
        if (submitOrderReviewBtn) {
            event.preventDefault();
            const orderId = Number(submitOrderReviewBtn.dataset.orderId);
            const getStars = (id) => {
                const els = document.querySelectorAll(`#${id} .star`);
                let s = 0;
                els.forEach((e, i) => { if (e.classList.contains('is-selected')) s = i + 1; });
                return s;
            };
            const food = getStars('orderReviewFood');
            const service = getStars('orderReviewService');
            const delivery = getStars('orderReviewDelivery');
            const comment = $('#orderReviewComment')?.value?.trim() || '';
            if (food === 0 || service === 0 || delivery === 0) {
                toast('Califica los tres aspectos.', 'error');
                return;
            }
            submitOrderReview(orderId, food, service, delivery, comment);
            return;
        }

        const openProductReviewBtn = target.closest('[data-open-product-review]');
        if (openProductReviewBtn) {
            event.preventDefault();
            renderProductReviewModal(Number(openProductReviewBtn.dataset.productId));
            return;
        }

        const reviewOrderBtn = target.closest('[data-review-order]');
        if (reviewOrderBtn) {
            event.preventDefault();
            const orderId = Number(reviewOrderBtn.dataset.orderId);
            const order = TG.savedOrders.find(o => Number(o.id) === orderId);
            if (order) {
                renderOrderReviewModal(order);
            } else {
                toast('Busca tu pedido primero para poder calificarlo.', 'error');
            }
            return;
        }

        const removeFavBtn = target.closest('[data-remove-fav]');
        if (removeFavBtn) {
            event.preventDefault();
            event.stopPropagation();
            toggleFavorite(Number(removeFavBtn.dataset.removeFav));
            return;
        }

        const productCard = target.closest('.product-card');
        if (productCard) {
            openProduct(productCard.dataset.productId);
            return;
        }

        const variantBtn = target.closest('[data-variant-id]');
        if (variantBtn) {
            if (TG.productConfig) {
                TG.productConfig.variantId = Number(variantBtn.dataset.variantId);
                syncProductModalState();
            }
            return;
        }

        const optionBtn = target.closest('[data-option-id]');
        if (optionBtn) {
            toggleProductOption(optionBtn.dataset.groupId, optionBtn.dataset.optionId);
            return;
        }

        const qtyBtn = target.closest('[data-product-qty]');
        if (qtyBtn && TG.productConfig) {
            const cap = productMaxQty(TG.productConfig.product);
            TG.productConfig.qty = Math.min(cap, Math.max(1, TG.productConfig.qty + Number(qtyBtn.dataset.productQty)));
            syncProductModalState();
            return;
        }

        if (target.closest('[data-product-add]')) {
            addConfiguredProduct();
            return;
        }

        const cartInc = target.closest('[data-cart-inc]');
        if (cartInc) {
            changeCartQty(Number(cartInc.dataset.cartInc), 1);
            return;
        }
        const cartDec = target.closest('[data-cart-dec]');
        if (cartDec) {
            changeCartQty(Number(cartDec.dataset.cartDec), -1);
            return;
        }
        const cartRemove = target.closest('[data-cart-remove]');
        if (cartRemove) {
            removeCartItem(Number(cartRemove.dataset.cartRemove));
            return;
        }

        if (target.closest('[data-checkout-start]')) {
            event.preventDefault();
            openCheckout();
            return;
        }

        if (target.closest('[data-checkout-back]')) {
            event.preventDefault();
            closeModal();
            window.setTimeout(openCart, 60);
            return;
        }

        const typeBtn = target.closest('[data-checkout-type]');
        if (typeBtn && TG.checkout) {
            const type = typeBtn.dataset.checkoutType;
            if (TG.checkout.type !== type) {
                TG.checkout.type = type;
                TG.checkout.error = '';
                renderCheckout();
            }
            return;
        }

        if (target.closest('[data-use-location]')) {
            event.preventDefault();
            useCheckoutLocation();
            return;
        }

        if (target.closest('[data-geo-search]')) {
            event.preventDefault();
            searchCheckoutAddress();
            return;
        }

        const geoResult = target.closest('[data-geo-result]');
        if (geoResult) {
            event.preventDefault();
            chooseCheckoutGeoResult(geoResult);
            return;
        }

        const payBtn = target.closest('[data-checkout-payment]');
        if (payBtn && TG.checkout) {
            const method = payBtn.dataset.checkoutPayment;
            const prev = TG.checkout.payments[0] || blankPayment(method);
            TG.checkout.payments = [{ ...blankPayment(method), amount_usd: safeNumber(prev.amount_usd) }];
            renderCheckout();
            return;
        }

        if (target.closest('[data-checkout-remove-second]') && TG.checkout) {
            TG.checkout.mixed = false;
            TG.checkout.payments = [TG.checkout.payments[0] || blankPayment(enabledPaymentMethods()[0])];
            renderCheckout();
            return;
        }

        const copyBtn = target.closest('[data-copy-value]');
        if (copyBtn) {
            copyText(copyBtn.dataset.copyValue, 'Dato copiado');
            return;
        }

        const checkoutLoyalty = target.closest('[data-checkout-loyalty]');
        if (checkoutLoyalty && TG.checkout) {
            lookupCheckoutLoyalty();
            return;
        }

        if (target.closest('[data-checkout-submit]')) {
            event.preventDefault();
            submitOrder();
            return;
        }

        const trackSubmit = target.closest('[data-track-submit]');
        if (trackSubmit) {
            const code = ($('#trackerCode')?.value || '').trim();
            const phone = ($('#trackerPhone')?.value || '').trim();
            trackOrder(code, phone);
            return;
        }

        const trackOrderBtn = target.closest('[data-track-order]');
        if (trackOrderBtn) {
            const code = trackOrderBtn.dataset.trackOrder;
            const known = TG.savedOrders.find(order => order.code === code);
            const phoneGuess = ($('#trackerPhone')?.value || known?.phone || defaultCustomer().phone || '').trim();
            if (TG.currentModal !== 'tracker') openTracker(code);
            const codeInput = $('#trackerCode');
            if (codeInput) codeInput.value = code;
            const phoneInput = $('#trackerPhone');
            if (phoneInput && !phoneInput.value) phoneInput.value = phoneGuess;
            trackOrder(code, phoneInput?.value || phoneGuess);
            return;
        }

        const refreshBtn = target.closest('[data-track-refresh]');
        if (refreshBtn) {
            const code = refreshBtn.dataset.trackRefresh;
            const phone = ($('#trackerPhone')?.value || defaultCustomer().phone || '');
            trackOrder(code, phone);
            return;
        }

        const copyCodeBtn = target.closest('[data-success-copy]');
        if (copyCodeBtn) {
            copyText(copyCodeBtn.dataset.successCopy, 'Código copiado');
            return;
        }

        const copyMessageBtn = target.closest('[data-success-copy-message]');
        if (copyMessageBtn) {
            copyText(copyMessageBtn.dataset.successCopyMessage, 'Resumen copiado');
            return;
        }

        if (target.closest('#clearSearch')) {
            TG.search = '';
            TG.activeCategory = 'all';
            const search = $('#menuSearch');
            if (search) search.value = '';
            renderCategoryBar();
            renderProducts();
            return;
        }

        if (target.closest('#installAppBtn')) {
            installApp();
            return;
        }

        if (target.closest('[data-nav-home]')) {
            setActiveNav('[data-nav-home]');
        } else if (target.closest('[data-nav-menu]')) {
            setActiveNav('[data-nav-menu]');
        }
    }

    function handleInput(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;

        if (target.id === 'menuSearch') {
            TG.search = target.value;
            renderProducts();
            return;
        }

        if (target.matches('[data-co-field]') && TG.checkout) {
            if (target instanceof HTMLInputElement && (target.type === 'checkbox' || target.type === 'radio')) return;
            setByPath(TG.checkout, target.dataset.coField, target.value);
            return;
        }

        if (target.matches('[data-pay-field]')) {
            const index = Number(target.dataset.payIndex);
            const field = target.dataset.payField;
            if (TG.checkout?.payments[index]) TG.checkout.payments[index][field] = target.value;
            return;
        }

        if (target.matches('[data-pay-amount]')) {
            const index = Number(target.dataset.payAmount);
            if (!TG.checkout?.payments[index]) return;
            TG.checkout.payments[index].amount_usd = safeNumber(target.value);
            syncPaymentAmounts(index);
            return;
        }

    }

    function handleChange(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;

        if (target.matches('[data-co-field]') && TG.checkout) {
            const value = target instanceof HTMLInputElement && target.type === 'checkbox' ? target.checked : target.value;
            setByPath(TG.checkout, target.dataset.coField, value);
            return;
        }

        if (target.matches('[data-checkout-mixed]')) {
            toggleMixedPayment(target.checked);
            return;
        }

        if (target.matches('[data-pay-account]') && TG.checkout) {
            const index = Number(target.dataset.payAccount);
            if (TG.checkout.payments[index]) {
                TG.checkout.payments[index].account_id = Number(target.value);
                renderCheckout();
            }
            return;
        }

        if (target.matches('[data-checkout-method-select]') && TG.checkout) {
            const index = Number(target.dataset.checkoutMethodSelect);
            if (TG.checkout.payments[index]) {
                TG.checkout.payments[index] = {
                    ...blankPayment(target.value),
                    amount_usd: safeNumber(TG.checkout.payments[index].amount_usd)
                };
                renderCheckout();
            }
            return;
        }

        if (target.matches('[data-pay-proof]')) {
            handleProofUpload(target, Number(target.dataset.payProof));
        }
    }

    function handleSubmit(event) {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        if (form.matches('[data-loyalty-form]')) {
            event.preventDefault();
            const phone = $('#loyaltyPhone')?.value || '';
            lookupLoyalty(phone);
        }
    }

    function handleKeydown(event) {
        if (event.key === 'Escape' && TG.currentModal) {
            closeModal();
            return;
        }
        if (event.key === 'Enter' && event.target instanceof Element && event.target.id === 'checkoutGeoSearch') {
            event.preventDefault();
            searchCheckoutAddress();
            return;
        }
        if (event.key === '/' && !event.target.matches('input, textarea, select')) {
            const search = $('#menuSearch');
            if (search) {
                event.preventDefault();
                search.focus();
                search.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }

    let scrollFrame = null;
    function handleScroll() {
        if (scrollFrame) return;
        scrollFrame = window.requestAnimationFrame(() => {
            scrollFrame = null;
            const header = $('#siteHeader');
            if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
        });
    }

    function setActiveNav(selector) {
        $$('.bottom-nav-item').forEach(item => item.classList.remove('is-active'));
        const item = $(selector);
        if (item) item.classList.add('is-active');
    }

    async function lookupCheckoutLoyalty() {
        const c = TG.checkout;
        if (!c) return;
        if (digits(c.phone).length < 10) {
            toast('Escribe tu teléfono para consultar los puntos.', 'error');
            return;
        }
        try {
            const data = await api('loyalty', { params: { phone: c.phone } });
            c.loyalty = data;
            renderCheckout();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function handleProofUpload(input, index) {
        const file = input.files?.[0];
        const c = TG.checkout;
        if (!file || !c?.payments[index]) return;
        try {
            const dataUrl = await readFileAsDataUrl(file);
            c.payments[index].proofData = dataUrl;
            c.payments[index].proofName = file.name;
            const zone = input.closest('.upload-zone');
            if (zone) {
                zone.classList.add('is-uploaded');
                const label = $('span', zone);
                if (label) label.innerHTML = `<strong>${esc(file.name)}</strong> · listo para enviar`;
            }
            toast('Comprobante cargado.', 'success');
        } catch (error) {
            input.value = '';
            toast(error.message, 'error');
        }
    }

    /* ================= Local photos ================= */

    function initHeroGallery() {
        const slides = Array.from(document.querySelectorAll('.hero-photo'));
        if (slides.length < 2) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        let index = 0;
        window.setInterval(() => {
            if (document.hidden) return;
            slides[index].classList.remove('is-active');
            index = (index + 1) % slides.length;
            slides[index].classList.add('is-active');
        }, 7000);
    }

    function initPhotoLightbox() {
        const root = $('#photoLightbox');
        if (!root) return;

        const image = $('#lightboxImage');
        const caption = $('#lightboxCaption');
        const closeBtn = root.querySelector('[data-lightbox-close]');
        let lastTrigger = null;

        const close = () => {
            if (root.hidden) return;
            root.hidden = true;
            document.body.classList.remove('lightbox-open');
            image.removeAttribute('src');
            if (lastTrigger) lastTrigger.focus();
        };

        const open = trigger => {
            const src = trigger.dataset.lightbox;
            if (!src) return;
            lastTrigger = trigger;
            image.src = src;
            image.alt = trigger.querySelector('img')?.alt || '';
            caption.textContent = trigger.dataset.caption || '';
            root.hidden = false;
            document.body.classList.add('lightbox-open');
            closeBtn.focus();
        };

        document.querySelectorAll('[data-lightbox]').forEach(trigger => {
            trigger.addEventListener('click', () => open(trigger));
        });

        closeBtn.addEventListener('click', close);
        root.addEventListener('click', event => {
            if (event.target === root) close();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !root.hidden) close();
        });
    }

    /* ================= PWA ================= */

    function setupPWA() {
        if ('serviceWorker' in navigator && location.protocol !== 'file:') {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('sw.js').catch(() => {});
            });
        }
        window.addEventListener('beforeinstallprompt', event => {
            event.preventDefault();
            TG.installPrompt = event;
            const button = $('#installAppBtn');
            if (button) button.hidden = false;
        });
        window.addEventListener('appinstalled', () => {
            TG.installPrompt = null;
            const button = $('#installAppBtn');
            if (button) button.hidden = true;
            toast('App instalada. ¡Bienvenido a TORO GALLO!', 'success');
        });
        const updateOnline = () => {
            const banner = $('#offlineBanner');
            if (banner) banner.hidden = navigator.onLine;
        };
        window.addEventListener('online', () => {
            updateOnline();
            toast('Volviste a estar en línea.', 'success');
        });
        window.addEventListener('offline', () => {
            updateOnline();
            toast('Sin conexión. Tus datos se guardan en el teléfono.', 'error');
        });
        updateOnline();
    }

    async function installApp() {
        if (!TG.installPrompt) {
            toast('Para instalar, usa el menú del navegador → “Agregar a pantalla de inicio”.', 'info');
            return;
        }
        TG.installPrompt.prompt();
        try {
            await TG.installPrompt.userChoice;
        } catch {
            // Ignore prompt errors.
        }
        TG.installPrompt = null;
        const button = $('#installAppBtn');
        if (button) button.hidden = true;
    }

    /* ================= Start ================= */

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
