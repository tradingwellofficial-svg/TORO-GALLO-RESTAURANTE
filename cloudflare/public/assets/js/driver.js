/* =========================================================
   TORO GALLO · Transporte (repartidores)
   Vanilla JS, mobile-first. Sin build.
   ========================================================= */
(() => {
    'use strict';

    const API = (window.DRIVER_CONFIG && window.DRIVER_CONFIG.api) || '../api/index.php?action=';
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const STAGES = {
        unassigned: 'Sin asignar',
        assigned: 'Asignado',
        at_restaurant: 'Recibido en el restaurante',
        on_route: 'En camino al cliente',
        delivered: 'Entregado al cliente',
        confirmed: 'Entrega confirmada'
    };
    const NEXT_STAGE = {
        assigned: { stage: 'at_restaurant', label: 'Confirmar recibido en restaurante', icon: '🏪' },
        at_restaurant: { stage: 'on_route', label: 'Salir en camino', icon: '🛵' },
        on_route: { stage: 'delivered', label: 'Marcar entregado al cliente', icon: '📦' },
        delivered: { stage: 'confirmed', label: 'Confirmar entrega exitosa', icon: '✅' }
    };

    const S = {
        driver: null,
        csrf: '',
        orders: { active: [], history: [] },
        stats: null,
        tab: 'active',
        currentOrder: null,
        busy: false,
        photoData: null,
        docData: null
    };

    /* ================= Utilities ================= */

    function esc(value) {
        return String(value ?? '')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    }

    function usd(value) {
        return '$' + Number(value || 0).toFixed(2);
    }

    function digits(value) {
        return String(value || '').replace(/\D+/g, '');
    }

    function whatsappUrl(phone) {
        const number = digits(phone);
        if (!number) return '';
        const full = number.startsWith('0') && number.length === 11 ? '58' + number.slice(1) : number;
        return `https://wa.me/${full}`;
    }

    function dateLabel(value) {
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

    function toast(message, type = 'info') {
        const node = $('#driverToast');
        if (!node) return;
        node.hidden = false;
        node.className = `driver-toast is-${type}`;
        node.textContent = message;
        window.clearTimeout(toast.timer);
        toast.timer = window.setTimeout(() => { node.hidden = true; }, 4200);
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
        if (method === 'POST' && S.csrf) {
            config.headers['X-CSRF-Token'] = S.csrf;
        }
        const url = new URL(API + encodeURIComponent(action), window.location.href);
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
            });
        }
        let response;
        try {
            response = await fetchRetry(url.toString(), config);
        } catch {
            if (!quiet) toast('No pudimos conectar con el servidor.', 'error');
            const error = new Error('Sin conexión con el servidor.');
            error.status = 0;
            throw error;
        }
        let payload = null;
        try {
            payload = await response.json();
        } catch {
            throw new Error('Respuesta inesperada del servidor.');
        }
        if (!response.ok || !payload?.ok) {
            if (response.status === 401 && !quiet) showLogin('Tu sesión expiró. Inicia sesión nuevamente.');
            const error = new Error(payload?.error || 'No pudimos completar la operación.');
            error.status = response.status;
            throw error;
        }
        return payload.data;
    }

    function readImage(file) {
        return new Promise((resolve, reject) => {
            if (file.size > 5 * 1024 * 1024) {
                reject(new Error('La imagen supera el máximo de 5 MB.'));
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const raw = String(reader.result || '');
                const img = new Image();
                img.onload = () => {
                    try {
                        const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.max(1, Math.round(img.width * scale));
                        canvas.height = Math.max(1, Math.round(img.height * scale));
                        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                        resolve(canvas.toDataURL('image/jpeg', 0.82));
                    } catch (e) { resolve(raw); }
                };
                img.onerror = () => resolve(raw);
                img.src = raw;
            };
            reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
            reader.readAsDataURL(file);
        });
    }

    /* ================= Boot / auth ================= */

    function hideBoot() {
        const boot = $('#driverBoot');
        if (boot) boot.hidden = true;
    }

    async function boot() {
        try {
            const session = await api('driver/session', { quiet: true });
            startSession(session);
        } catch {
            showLogin();
        }
    }

    function showLogin(message = '') {
        hideBoot();
        $('#appScreen').hidden = true;
        $('#loginScreen').hidden = false;
        const box = $('#loginError');
        if (box) {
            box.hidden = !message;
            box.textContent = message;
        }
    }

    function startSession(session) {
        S.driver = session.driver;
        S.csrf = session.csrf || '';
        hideBoot();
        $('#loginScreen').hidden = true;
        $('#appScreen').hidden = false;
        renderDriver();
        loadOrders();
    }

    function renderDriver() {
        const driver = S.driver;
        if (!driver) return;
        const avatar = $('#driverAvatar');
        if (avatar) {
            if (driver.photo_url) {
                avatar.innerHTML = `<img src="${esc(driver.photo_url)}" alt="${esc(driver.name)}">`;
            } else {
                const initials = String(driver.name || 'R').trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
                avatar.textContent = initials || 'R';
            }
        }
        $('#driverName').textContent = driver.name || 'Repartidor';
        $('#driverVehicle').textContent = `${driver.vehicle_type_label || 'Vehículo'} · ${driver.vehicle_plate || 'sin placa'}`;
        setAvailabilityUI(driver.availability);
        setStats(S.orders);
    }

    function setAvailabilityUI(availability) {
        const button = $('#availabilityBtn');
        const label = $('#availabilityLabel');
        if (!button || !label) return;
        const available = availability !== 'off_duty';
        button.classList.toggle('is-off', !available);
        label.textContent = available ? 'Disponible' : 'Fuera de servicio';
    }

    function setStats(orders) {
        const active = Array.isArray(orders?.active) ? orders.active.length : 0;
        const statActive = $('#statActive');
        const statToday = $('#statToday');
        if (statActive) statActive.textContent = String(active);
        const today = S.stats?.delivered_today ?? S.driver?.delivered_today ?? 0;
        if (statToday) statToday.textContent = String(Number(today));
    }

    /* ================= Orders ================= */

    async function loadOrders() {
        const list = $('#ordersList');
        if (list && !S.orders.active.length && !S.orders.history.length) {
            list.innerHTML = '<div class="driver-empty">Cargando tus pedidos…</div>';
        }
        try {
            const data = await api('driver/orders');
            S.orders = {
                active: Array.isArray(data.active) ? data.active : [],
                history: Array.isArray(data.history) ? data.history : []
            };
            S.stats = data.stats || null;
            setStats(S.orders);
            renderOrders();
        } catch (error) {
            if (list) list.innerHTML = `<div class="driver-empty is-error">${esc(error.message)}</div>`;
        }
    }

    function orderCardHTML(order) {
        const next = NEXT_STAGE[order.delivery_status] || null;
        const blocked = order.status === 'pending_confirmation' && next?.stage === 'at_restaurant';
        const wa = whatsappUrl(order.customer_phone);
        return `
            <article class="order-card ${order.delivery_status === 'on_route' ? 'is-route' : ''}">
                <button class="order-card-main" type="button" data-driver-order="${order.id}">
                    <div class="order-card-top">
                        <span class="order-code">${esc(order.code)}</span>
                        <span class="stage-pill stage-${esc(order.delivery_status || 'assigned')}">${esc(order.delivery_stage_label || STAGES[order.delivery_status] || 'Asignado')}</span>
                    </div>
                    <div class="order-customer">${esc(order.customer_name)}</div>
                    <div class="order-address">${esc(order.delivery_address || 'Dirección por confirmar')}</div>
                    <div class="order-meta">
                        <span>${esc(order.delivery_zone_name || 'Delivery')}</span>
                        <span>${order.items_count} ${order.items_count === 1 ? 'producto' : 'productos'}</span>
                        <span>${usd(order.total_usd)}</span>
                    </div>
                </button>
                <div class="order-card-actions">
                    ${wa ? `<a class="driver-chip" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
                    ${next ? `<button class="driver-chip is-next" type="button" data-driver-stage="${next.stage}" data-driver-order-id="${order.id}" ${blocked ? 'disabled' : ''}>${blocked ? '⏳ Esperando confirmación' : `${next.icon} ${esc(next.label)}`}</button>` : ''}
                    <button class="driver-chip" type="button" data-driver-order="${order.id}">Ver detalle</button>
                </div>
            </article>
        `;
    }

    function renderOrders() {
        const list = $('#ordersList');
        if (!list) return;
        const orders = S.tab === 'history' ? S.orders.history : S.orders.active;
        if (!orders.length) {
            list.innerHTML = S.tab === 'history'
                ? '<div class="driver-empty"><span>📜</span>Tu historial aparecerá aquí después de la primera entrega.</div>'
                : '<div class="driver-empty"><span>🛵</span>No tienes pedidos activos. Cuando el restaurante te asigne uno, aparecerá aquí.</div>';
            return;
        }
        list.innerHTML = orders.map(orderCardHTML).join('');
    }

    async function openOrder(orderId) {
        const root = $('#driverModalRoot');
        if (!root) return;
        root.hidden = false;
        document.body.classList.add('driver-lock');
        $('#modalKicker').textContent = 'Pedido';
        $('#modalTitle').textContent = 'Cargando…';
        $('#driverModalBody').innerHTML = '<div class="driver-skeleton"></div>';
        try {
            const order = await api('driver/order', { params: { id: orderId } });
            S.currentOrder = order;
            renderOrderModal(order);
        } catch (error) {
            $('#driverModalBody').innerHTML = `<div class="driver-empty is-error">${esc(error.message)}</div>`;
        }
    }

    function closeOrderModal() {
        const root = $('#driverModalRoot');
        if (!root || root.hidden) return;
        root.hidden = true;
        document.body.classList.remove('driver-lock');
        S.currentOrder = null;
    }

    function renderOrderModal(order) {
        $('#modalKicker').textContent = order.delivery_status_label || STAGES[order.delivery_status] || 'Entrega';
        $('#modalTitle').textContent = order.code;
        const next = NEXT_STAGE[order.delivery_status] || null;
        const wa = whatsappUrl(order.customer_phone);
        const mapUrl = order.delivery_lat !== null && order.delivery_lng !== null
            ? `https://www.google.com/maps?q=${encodeURIComponent(`${order.delivery_lat},${order.delivery_lng}`)}`
            : '';
        const items = (order.items || []).map(item => `
            <div class="order-line">
                <span class="order-line-qty">${item.quantity}x</span>
                <div>
                    <strong>${esc(item.product_name)}${item.variant_name ? ` · ${esc(item.variant_name)}` : ''}</strong>
                    ${(item.options || []).length ? `<span>${esc(item.options.map(option => option.option_name).join(' · '))}</span>` : ''}
                    ${item.notes ? `<span class="order-line-note">Nota: ${esc(item.notes)}</span>` : ''}
                </div>
            </div>
        `).join('');
        const events = (order.delivery_events || []).map(event => `
            <div class="timeline-line">
                <span class="timeline-dot"></span>
                <div>
                    <strong>${esc(event.stage_label || STAGES[event.stage] || event.stage)}</strong>
                    <span>${dateLabel(event.created_at)}${event.note ? ` · ${esc(event.note)}` : ''}</span>
                </div>
            </div>
        `).join('');
        const pending = order.status === 'pending_confirmation';
        const stageAction = next
            ? `<button class="driver-btn driver-btn-primary" type="button" data-driver-stage="${next.stage}" data-driver-order-id="${order.id}" ${pending && next.stage === 'at_restaurant' ? 'disabled' : ''}>
                    ${next.icon} ${esc(next.label)}
               </button>
               ${pending && next.stage === 'at_restaurant' ? '<p class="form-note">Esperando que el restaurante confirme el pedido.</p>' : ''}`
            : '<div class="order-done">✅ Entrega confirmada. ¡Buen trabajo!</div>';

        $('#driverModalBody').innerHTML = `
            <div class="order-detail-head">
                <div>
                    <span class="order-code">${esc(order.code)}</span>
                    <span class="stage-pill stage-${esc(order.delivery_status || 'assigned')}">${esc(order.delivery_status_label || STAGES[order.delivery_status] || '')}</span>
                </div>
                <strong>${usd(order.total_usd)}</strong>
            </div>

            <div class="detail-block">
                <span class="detail-label">Cliente</span>
                <strong>${esc(order.customer_name)}</strong>
                <div class="detail-actions">
                    ${order.customer_phone ? `<a class="driver-chip" href="tel:${esc(digits(order.customer_phone))}">Llamar</a>` : ''}
                    ${wa ? `<a class="driver-chip" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
                </div>
            </div>

            <div class="detail-block">
                <span class="detail-label">Dirección de entrega</span>
                <strong>${esc(order.delivery_address || '—')}</strong>
                ${order.delivery_reference ? `<span class="detail-note">Referencia: ${esc(order.delivery_reference)}</span>` : ''}
                <span class="detail-note">${esc(order.delivery_zone_name || 'Delivery')}</span>
                ${mapUrl ? `<a class="driver-chip is-next" href="${esc(mapUrl)}" target="_blank" rel="noopener">Abrir ruta en el mapa</a>` : ''}
            </div>

            ${order.notes ? `<div class="detail-block is-note"><span class="detail-label">Nota del cliente</span><strong>${esc(order.notes)}</strong></div>` : ''}

            <div class="detail-block">
                <span class="detail-label">Productos · ${order.items_count} und</span>
                ${items || '<span class="detail-note">Sin productos.</span>'}
            </div>

            <div class="detail-block">
                <span class="detail-label">Etapas de la entrega</span>
                <div class="timeline">${events || '<span class="detail-note">Aún no hay movimientos.</span>'}</div>
            </div>

            <div class="detail-stage-action">
                ${stageAction}
            </div>
        `;
    }

    async function updateStage(stage, orderId) {
        if (S.busy) return;
        const order = S.currentOrder && Number(S.currentOrder.id) === Number(orderId)
            ? S.currentOrder
            : [...S.orders.active, ...S.orders.history].find(row => Number(row.id) === Number(orderId));
        if (stage === 'delivered' && !window.confirm('¿Confirmas que entregaste el pedido al cliente?')) return;
        if (stage === 'confirmed' && !window.confirm('¿Confirmas la entrega exitosa y cierras este pedido?')) return;
        S.busy = true;
        const buttons = $$(`[data-driver-stage="${stage}"]`);
        buttons.forEach(button => {
            button.disabled = true;
            button.dataset.original = button.textContent;
            button.textContent = 'Guardando…';
        });
        try {
            const updated = await api('driver/stage', {
                method: 'POST',
                body: { order_id: orderId, stage }
            });
            toast('Etapa registrada: ' + (updated.delivery_status_label || STAGES[stage] || stage), 'success');
            await loadOrders();
            if (S.currentOrder && Number(S.currentOrder.id) === Number(orderId)) {
                S.currentOrder = updated;
                renderOrderModal(updated);
            }
        } catch (error) {
            toast(error.message, 'error');
            buttons.forEach(button => {
                button.disabled = false;
                if (button.dataset.original) button.textContent = button.dataset.original;
            });
        } finally {
            S.busy = false;
        }
    }

    async function toggleAvailability() {
        if (!S.driver || S.busy) return;
        const next = S.driver.availability === 'off_duty' ? 'available' : 'off_duty';
        S.busy = true;
        try {
            const driver = await api('driver/availability', { method: 'POST', body: { availability: next } });
            S.driver = driver;
            setAvailabilityUI(driver.availability);
            toast(driver.availability === 'available' ? 'Estás disponible para entregas.' : 'Quedaste fuera de servicio.', 'success');
        } catch (error) {
            toast(error.message, 'error');
        } finally {
            S.busy = false;
        }
    }

    async function logout() {
        try { await api('driver/logout', { method: 'POST', quiet: true }); } catch { /* noop */ }
        S.driver = null;
        S.csrf = '';
        S.orders = { active: [], history: [] };
        S.stats = null;
        closeOrderModal();
        showLogin();
    }

    /* ================= Auth forms ================= */

    async function handleLogin(event) {
        event.preventDefault();
        const button = $('#loginSubmit');
        const box = $('#loginError');
        const email = $('#loginEmail').value.trim();
        const password = $('#loginPassword').value;
        if (box) box.hidden = true;
        if (button) {
            button.disabled = true;
            button.innerHTML = '<span class="driver-spinner"></span> Verificando…';
        }
        try {
            await api('driver/login', { method: 'POST', body: { email, password } });
            const session = await api('driver/session');
            toast('Bienvenido a tu ruta.', 'success');
            startSession(session);
        } catch (error) {
            if (box) {
                box.hidden = false;
                box.textContent = error.message;
            }
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = 'Entrar a mi ruta';
            }
        }
    }

    async function handleRegister(event) {
        event.preventDefault();
        const button = $('#registerSubmit');
        const box = $('#loginError');
        if (box) box.hidden = true;
        const payload = {
            name: $('#regName').value.trim(),
            document_id: $('#regDocument').value.trim(),
            email: $('#regEmail').value.trim(),
            phone: $('#regPhone').value.trim(),
            password: $('#regPassword').value,
            vehicle_type: $('#regVehicleType').value,
            vehicle_plate: $('#regPlate').value.trim(),
            vehicle_color: $('#regColor').value.trim(),
            vehicle_brand: $('#regBrand').value.trim(),
            vehicle_model: $('#regModel').value.trim(),
            photo_data: S.photoData || null,
            document_photo_data: S.docData || null
        };
        if (!payload.name || !payload.email || !payload.phone || !payload.document_id || !payload.vehicle_plate) {
            if (box) {
                box.hidden = false;
                box.textContent = 'Completa nombre, documento, correo, teléfono y placa.';
            }
            return;
        }
        if (button) {
            button.disabled = true;
            button.innerHTML = '<span class="driver-spinner"></span> Enviando…';
        }
        try {
            const result = await api('driver/register', { method: 'POST', body: payload });
            if (box) {
                box.hidden = false;
                box.textContent = result.message || 'Registro recibido. Espera la activación.';
            }
            $('#registerForm').reset();
            S.photoData = null;
            S.docData = null;
            const preview = $('#registerPreview');
            if (preview) preview.hidden = true;
            $('#regPhotoPreview')?.setAttribute('hidden', '');
            $('#regDocPreview')?.setAttribute('hidden', '');
            switchAuthTab('login');
        } catch (error) {
            if (box) {
                box.hidden = false;
                box.textContent = error.message;
            }
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = 'Enviar registro';
            }
        }
    }

    function switchAuthTab(tab) {
        $$('[data-auth-tab]').forEach(button => button.classList.toggle('is-active', button.dataset.authTab === tab));
        $('#loginForm').hidden = tab !== 'login';
        $('#registerForm').hidden = tab !== 'register';
        const box = $('#loginError');
        if (box) box.hidden = true;
    }

    /* ================= Events ================= */

    function handleClick(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;

        const authTab = target.closest('[data-auth-tab]');
        if (authTab) {
            switchAuthTab(authTab.dataset.authTab);
            return;
        }

        if (target.closest('[data-close-driver-modal]')) {
            closeOrderModal();
            return;
        }

        const tab = target.closest('[data-driver-tab]');
        if (tab) {
            S.tab = tab.dataset.driverTab;
            $$('[data-driver-tab]').forEach(button => button.classList.toggle('is-active', button === tab));
            renderOrders();
            return;
        }

        const stageButton = target.closest('[data-driver-stage]');
        if (stageButton) {
            event.preventDefault();
            updateStage(stageButton.dataset.driverStage, Number(stageButton.dataset.driverOrderId));
            return;
        }

        const orderButton = target.closest('[data-driver-order]');
        if (orderButton) {
            event.preventDefault();
            openOrder(Number(orderButton.dataset.driverOrder));
            return;
        }

        if (target.closest('#refreshBtn')) {
            loadOrders();
            return;
        }

        if (target.closest('#availabilityBtn')) {
            toggleAvailability();
            return;
        }

        if (target.closest('#logoutBtn')) {
            logout();
        }
    }

    function handleChange(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.id === 'regPhoto' && target instanceof HTMLInputElement && target.files?.[0]) {
            readImage(target.files[0]).then(dataUrl => {
                S.photoData = dataUrl;
                const img = $('#regPhotoPreview');
                if (img) {
                    img.src = dataUrl;
                    img.hidden = false;
                }
                $('#registerPreview').hidden = false;
            }).catch(error => toast(error.message, 'error'));
        }
        if (target.id === 'regDocumentPhoto' && target instanceof HTMLInputElement && target.files?.[0]) {
            readImage(target.files[0]).then(dataUrl => {
                S.docData = dataUrl;
                const img = $('#regDocPreview');
                if (img) {
                    img.src = dataUrl;
                    img.hidden = false;
                }
                $('#registerPreview').hidden = false;
            }).catch(error => toast(error.message, 'error'));
        }
    }

    function handleKeydown(event) {
        if (event.key === 'Escape') closeOrderModal();
    }

    function bind() {
        document.addEventListener('click', handleClick);
        document.addEventListener('change', handleChange);
        document.addEventListener('keydown', handleKeydown);
        $('#loginForm')?.addEventListener('submit', handleLogin);
        $('#registerForm')?.addEventListener('submit', handleRegister);
    }

    bind();
    boot();
})();
