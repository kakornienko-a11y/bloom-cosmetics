'use strict';

/* =========================================================
   1. ВАЛИДАЦИЯ ФОРМ (из ПР 2)
   ========================================================= */

const validators = {
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Введите корректный email',
    phone: (v) => /^\+?\d[\d\s()\-]{9,18}\d$/.test(v) || 'Введите корректный телефон',
    name:  (v) => /^[А-Яа-яA-Za-zЁё\s\-]{2,50}$/.test(v) || 'Только буквы, от 2 символов',
    required: (v) => (v && v.trim().length > 0) || 'Поле обязательно для заполнения',
    message: (v) => (v && v.trim().length >= 10) || 'Сообщение должно содержать минимум 10 символов',
    password: (v) => (v && v.length >= 6) || 'Пароль должен быть не короче 6 символов',
};

function showError(input, message) {
    clearError(input);
    const err = document.createElement('span');
    err.className = 'field-error';
    err.textContent = message;
    input.parentElement.appendChild(err);
    input.classList.add('invalid');
}

function clearError(input) {
    input.classList.remove('invalid');
    const old = input.parentElement.querySelector('.field-error');
    if (old) old.remove();
}

function validateForm(form) {
    let valid = true;
    form.querySelectorAll('[data-rules]').forEach((input) => {
        const rules = input.dataset.rules.split(',');
        let msg = null;
        for (const rule of rules) {
            const res = validators[rule.trim()](input.value);
            if (res !== true) { msg = res; break; }
        }
        if (msg) { showError(input, msg); valid = false; }
        else clearError(input);
    });
    return valid;
}

/* =========================================================
   2. КАТАЛОГ (из ПР 2)
   ========================================================= */

const PRODUCTS = [
    { id: 1, name: 'Увлажняющая сыворотка',  type: 'dry',   purpose: 'moist', price: 2490 },
    { id: 2, name: 'Питательный крем',       type: 'dry',   purpose: 'nutr',  price: 1890 },
    { id: 3, name: 'Матирующий тоник',       type: 'oily',  purpose: 'clean', price: 1290 },
    { id: 4, name: 'Очищающий гель',         type: 'oily',  purpose: 'clean', price: 990  },
    { id: 5, name: 'Балансирующий крем',     type: 'combo', purpose: 'moist', price: 2190 },
    { id: 6, name: 'Успокаивающая маска',    type: 'sens',  purpose: 'prot',  price: 1590 },
];

let currentCurrency = 'RUB';
let exchangeRates = { RUB: 1, EUR: 0.01, USD: 0.011 };

// Корзина
let cart = [];

function renderProducts(list) {
    const grid = document.querySelector('.catalog-grid');
    if (!grid) return;
    grid.innerHTML = list.map(p => {
        const convertedPrice = (p.price * exchangeRates[currentCurrency]).toFixed(2);
        const currencySymbol = currentCurrency === 'RUB' ? '₽' : (currentCurrency === 'EUR' ? '€' : '$');
        return `
            <article class="product-card">
                <h3>${p.name}</h3>
                <p>Тип: ${p.type} | Назначение: ${p.purpose}</p>
                <strong>${convertedPrice} ${currencySymbol}</strong>
                <button class="btn-add-to-cart" data-id="${p.id}">В корзину</button>
            </article>`;
    }).join('') || '<p>Ничего не найдено</p>';

    // Обработчики кнопок "В корзину"
    grid.querySelectorAll('.btn-add-to-cart').forEach(btn => {
        btn.addEventListener('click', () => addToCart(parseInt(btn.dataset.id)));
    });
}

function applyFilters() {
    const type    = document.querySelector('#filter-type')?.value    || 'all';
    const purpose = document.querySelector('#filter-purpose')?.value || 'all';
    const sort    = document.querySelector('#sort-price')?.value     || 'none';

    let list = PRODUCTS.filter(p =>
        (type === 'all' || p.type === type) &&
        (purpose === 'all' || p.purpose === purpose)
    );

    if (sort === 'asc')  list.sort((a, b) => a.price - b.price);
    if (sort === 'desc') list.sort((a, b) => b.price - a.price);

    renderProducts(list);
}

/* =========================================================
   3. КОРЗИНА (новое в ПР 3)
   ========================================================= */

function addToCart(productId) {
    const product = PRODUCTS.find(p => p.id === productId);
    if (!product) return;

    const existing = cart.find(item => item.id === productId);
    if (existing) {
        existing.qty += 1;
    } else {
        cart.push({ ...product, qty: 1 });
    }
    renderCart();
    showNotification(`«${product.name}» добавлен в корзину`, 'success');
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    renderCart();
}

function renderCart() {
    const cartList = document.querySelector('#cart-list');
    const cartTotal = document.querySelector('#cart-total');
    const cartCount = document.querySelector('#cart-count');

    if (!cartList) return;

    if (cart.length === 0) {
        cartList.innerHTML = '<p class="empty-cart">Корзина пуста</p>';
        if (cartTotal) cartTotal.textContent = '0 ₽';
        if (cartCount) cartCount.textContent = '0';
        return;
    }

    cartList.innerHTML = cart.map(item => {
        const itemTotal = item.price * item.qty;
        return `
            <li class="cart-item">
                <div class="cart-item-info">
                    <strong>${item.name}</strong>
                    <span>${item.price} ₽ × ${item.qty}</span>
                </div>
                <div class="cart-item-actions">
                    <span>${itemTotal} ₽</span>
                    <button class="btn-remove" data-id="${item.id}">✕</button>
                </div>
            </li>`;
    }).join('');

    const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const count = cart.reduce((sum, item) => sum + item.qty, 0);

    if (cartTotal) cartTotal.textContent = `${total} ₽`;
    if (cartCount) cartCount.textContent = count;

    cartList.querySelectorAll('.btn-remove').forEach(btn => {
        btn.addEventListener('click', () => removeFromCart(parseInt(btn.dataset.id)));
    });
}

/* =========================================================
   4. АВТОРИЗАЦИЯ (новое в ПР 3)
   ========================================================= */

   const API_BASE = window.location.hostname.includes('onrender.com')
    ? 'https://bloom-api-jech.onrender.com'
    : 'http://127.0.0.1:8000';
function getToken() {
    return localStorage.getItem('bloom_token');
}

function setToken(token) {
    localStorage.setItem('bloom_token', token);
}

function getUser() {
    const user = localStorage.getItem('bloom_user');
    return user ? JSON.parse(user) : null;
}

function setUser(user) {
    localStorage.setItem('bloom_user', JSON.stringify(user));
}

function clearAuth() {
    localStorage.removeItem('bloom_token');
    localStorage.removeItem('bloom_user');
}

async function apiRequest(path, options = {}) {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Ошибка сети' }));
        throw new Error(err.detail || `HTTP ${res.status}`);
    }
    return res.json();
}

async function registerUser(email, name, password) {
    const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, name, password }),
    });
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
}

async function loginUser(email, password) {
    const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
}

function logoutUser() {
    clearAuth();
    updateAuthUI();
    showNotification('Вы вышли из аккаунта', 'info');
}

function updateAuthUI() {
    const user = getUser();
    const guestBlock = document.querySelector('#auth-guest');
    const userBlock = document.querySelector('#auth-user');
    const userName = document.querySelector('#user-name');

    if (!guestBlock || !userBlock) return;

    if (user) {
        guestBlock.style.display = 'none';
        userBlock.style.display = 'block';
        if (userName) userName.textContent = user.name || user.email;
    } else {
        guestBlock.style.display = 'block';
        userBlock.style.display = 'none';
    }
}

/* =========================================================
   5. ЛИЧНЫЙ КАБИНЕТ И ЗАКАЗЫ (новое в ПР 3)
   ========================================================= */

async function loadOrders() {
    const ordersBlock = document.querySelector('#orders-list');
    if (!ordersBlock) return;

    ordersBlock.innerHTML = '<p class="loading">Загрузка заказов…</p>';

    try {
        const data = await apiRequest('/api/orders');
        if (data.orders.length === 0) {
            ordersBlock.innerHTML = '<p class="empty-orders">У вас пока нет заказов</p>';
            return;
        }
        ordersBlock.innerHTML = data.orders.map(order => {
            const date = new Date(order.created_at).toLocaleString('ru-RU');
            const productsList = order.products.map(p => `${p.name} × ${p.qty}`).join(', ');
            return `
                <article class="order-card">
                    <div class="order-header">
                        <strong>Заказ №${order.id}</strong>
                        <span class="order-date">${date}</span>
                    </div>
                    <p class="order-products">${productsList}</p>
                    <p class="order-address">📍 ${order.address}</p>
                    <p class="order-total">Итого: <strong>${order.total} ₽</strong></p>
                </article>`;
        }).join('');
    } catch (e) {
        ordersBlock.innerHTML = `<p class="error">Не удалось загрузить заказы: ${e.message}</p>`;
    }
}

async function submitOrder() {
    if (!getToken()) {
        showNotification('Для оформления заказа войдите в аккаунт', 'error');
        return;
    }
    if (cart.length === 0) {
        showNotification('Корзина пуста', 'error');
        return;
    }

    const addressInput = document.querySelector('#order-address');
    if (!addressInput || !addressInput.value.trim()) {
        showNotification('Укажите адрес доставки', 'error');
        return;
    }

    try {
        const orderData = await apiRequest('/api/orders', {
            method: 'POST',
            body: JSON.stringify({
                products: cart.map(item => ({
                    id: item.id,
                    name: item.name,
                    price: item.price,
                    qty: item.qty,
                })),
                address: addressInput.value.trim(),
            }),
        });
        showNotification(`Заказ №${orderData.id} успешно оформлен!`, 'success');
        cart = [];
        renderCart();
        addressInput.value = '';
    } catch (e) {
        showNotification(`Ошибка: ${e.message}`, 'error');
    }
}

/* =========================================================
   6. КУРСЫ ВАЛЮТ (из ПР 2)
   ========================================================= */

async function loadCurrency() {
    const block = document.querySelector('#currency-block');
    if (!block) return;

    block.innerHTML = '<p class="loading">Загружаем курсы валют…</p>';

    try {
        const res = await fetch(`${API_BASE}/api/currency`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();

        if (data.rates.EUR) exchangeRates.EUR = 1 / (data.rates.EUR.value / 100);
        if (data.rates.USD) exchangeRates.USD = 1 / (data.rates.USD.value / 100);

        const ratesHtml = Object.entries(data.rates).map(([code, info]) => {
            const diff = info.value - info.previous;
            const arrow = diff > 0 ? '↑' : (diff < 0 ? '↓' : '→');
            const color = diff > 0 ? '#c0392b' : (diff < 0 ? '#27ae60' : '#7f8c8d');
            return `
                <div class="currency-item">
                    <span class="currency-code">${code}</span>
                    <span class="currency-value">${info.value.toFixed(2)} ₽</span>
                    <span class="currency-change" style="color:${color}">${arrow} ${Math.abs(diff).toFixed(2)}</span>
                </div>`;
        }).join('');

        block.innerHTML = `
            <h3>Курсы валют на ${new Date(data.date).toLocaleDateString('ru-RU')}</h3>
            <div class="currency-rates">${ratesHtml}</div>
            <p class="tip">Цены на импортные компоненты стабильны благодаря прямым контрактам с поставщиками.</p>`;

        applyFilters();
    } catch (e) {
        block.innerHTML =
            '<p class="error">Не удалось загрузить курсы валют. ' +
            'Проверьте подключение к сети.</p>';
        console.error('Currency error:', e);
    }
}

/* =========================================================
   7. УВЕДОМЛЕНИЯ (новое в ПР 3)
   ========================================================= */

function showNotification(message, type = 'info') {
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.classList.add('show'), 10);
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3500);
}

/* =========================================================
   8. ИНИЦИАЛИЗАЦИЯ
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
    // Формы с валидацией (из ПР 2)
    document.querySelectorAll('form[data-validate]').forEach(form => {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (validateForm(form)) {
                // Специальная обработка для форм авторизации
                if (form.id === 'register-form') {
                    handleRegister(form);
                } else if (form.id === 'login-form') {
                    handleLogin(form);
                } else if (form.id === 'checkout-form') {
                    submitOrder();
                } else {
                    showNotification('✓ Данные проверены', 'success');
                }
            }
        });
    });

    // Фильтры каталога
    ['#filter-type', '#filter-purpose', '#sort-price'].forEach(sel => {
        const el = document.querySelector(sel);
        if (el) el.addEventListener('change', applyFilters);
    });

    // Конвертер валют
    const currencySelect = document.querySelector('#currency-select');
    if (currencySelect) {
        currencySelect.addEventListener('change', (e) => {
            currentCurrency = e.target.value;
            applyFilters();
        });
    }

    // Кнопка выхода
    const logoutBtn = document.querySelector('#logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logoutUser);
    }

    // Переключение между формами входа/регистрации
    const showRegister = document.querySelector('#show-register');
    const showLogin = document.querySelector('#show-login');
    if (showRegister) {
        showRegister.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelector('#register-form').style.display = 'flex';
            document.querySelector('#login-form').style.display = 'none';
        });
    }
    if (showLogin) {
        showLogin.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelector('#register-form').style.display = 'none';
            document.querySelector('#login-form').style.display = 'flex';
        });
    }

    // Инициализация корзины и авторизации
    renderCart();
    updateAuthUI();
    if (getUser()) loadOrders();

    // Загрузка курсов валют
    loadCurrency();
});

/* =========================================================
   9. ОБРАБОТЧИКИ ФОРМ АВТОРИЗАЦИИ
   ========================================================= */

async function handleRegister(form) {
    const email = form.querySelector('[name="email"]').value;
    const name = form.querySelector('[name="name"]').value;
    const password = form.querySelector('[name="password"]').value;

    try {
        const user = await registerUser(email, name, password);
        showNotification(`Добро пожаловать, ${user.name}!`, 'success');
        updateAuthUI();
        form.reset();
    } catch (e) {
        showNotification(`Ошибка регистрации: ${e.message}`, 'error');
    }
}

async function handleLogin(form) {
    const email = form.querySelector('[name="email"]').value;
    const password = form.querySelector('[name="password"]').value;

    try {
        const user = await loginUser(email, password);
        showNotification(`С возвращением, ${user.name}!`, 'success');
        updateAuthUI();
        loadOrders();
        form.reset();
    } catch (e) {
        showNotification(`Ошибка входа: ${e.message}`, 'error');
    }
}