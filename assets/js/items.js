const SLOTS = [
    { id: 'all', name: 'Все аксессуары', short: 'Все', icon: 'grid' },
    { id: 'Над головой', name: 'Над головой', num: 1, icon: 'hat' },
    { id: 'Голова и лицо', name: 'Голова и лицо', num: 2, icon: 'glasses' },
    { id: 'Рука', name: 'Рука', num: 3, icon: 'watch' },
    { id: 'Грудь и шея', name: 'Грудь и шея', num: 4, icon: 'necklace' },
    { id: 'Плечо', name: 'Плечо', num: 5, icon: 'shoulder' },
    { id: 'Спина', name: 'Спина', num: 6, icon: 'backpack' },
    { id: 'Бронежилет', name: 'Бронежилет', num: 7, icon: 'vest' },
    { id: 'Правая обувь', name: 'Правая обувь', num: 8, icon: 'shoeR' },
    { id: 'Левая обувь', name: 'Левая обувь', num: 9, icon: 'shoeL' },
    { id: 'Нож и оружие', name: 'Нож и оружие', num: 10, icon: 'knife' },
    { id: 'Чемодан и сумки', name: 'Чемодан и сумки', num: 11, icon: 'case' },
    { id: 'Наручи и доп.', name: 'Наручи и доп.', num: 12, icon: 'bracer' },
    { id: 'Пояс и кобура', name: 'Пояс и кобура', num: 13, icon: 'belt' }
];

const ItemsManager = {
    PLACEHOLDER: 'data:image/svg+xml;utf8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.4 -1.4 2.8 2.8">' +
        '<g fill="none" stroke="#2cdddc" stroke-opacity=".35" stroke-width=".09" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M-0.17,-0.5 A0.17,0.17 0 1 1 0.12,-0.38 L0,-0.24"/><path d="M0,-0.24 L-0.66,0.24 L0.66,0.24 Z"/></g>' +
        '<polygon points="-0.22,0.42 -0.12,0.34 0.12,0.34 0.22,0.42 0,0.7" fill="#2cdddc" fill-opacity=".35"/></svg>'
    ),

    items: [],
    atlas: null,
    filtered: [],
    page: 0,
    perPage: 96,
    state: { slot: 'all', status: 'all', query: '', sort: 'slot' },
    current: -1,

    slotIndex(name) {
        const i = SLOTS.findIndex(s => s.id === name);
        return i < 0 ? 99 : i;
    },

    slotOf(name) {
        return SLOTS.find(s => s.id === name) || null;
    },

    norm(s) {
        return String(s ?? '').toLowerCase().replace(/ё/g, 'е').trim();
    },

    esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },

    plural(n, one, few, many) {
        const a = Math.abs(n) % 100, b = a % 10;
        if (a > 10 && a < 20) return many;
        if (b > 1 && b < 5) return few;
        if (b === 1) return one;
        return many;
    },

    async loadAtlas() {
        try {
            const r = await fetch('assets/atlas/atlas.json', { cache: 'no-cache' });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            this.atlas = await r.json();
            this.render();
            const open = document.getElementById('overlay').classList.contains('open');
            if (open) this.openModal(this.current);
        } catch (e) {
            console.error('Атлас не загружен:', e);
        }
    },

    sprite(item) {
        const a = this.atlas;
        const e = a && a.items[String(item.model)];
        if (!e) return `background-image:url('${this.PLACEHOLDER.replace(/'/g, '%27')}');background-size:contain`;
        const p = a.pages[e[0]];
        const cols = p.w / a.cell, rows = p.h / a.cell;
        const x = cols > 1 ? e[1] / (cols - 1) * 100 : 0;
        const y = rows > 1 ? e[2] / (rows - 1) * 100 : 0;
        return `background-image:url('assets/atlas/${p.file}?v=${p.sha}');background-size:${cols * 100}% ${rows * 100}%;background-position:${x}% ${y}%`;
    },

    load() {
        let raw = [];
        try {
            raw = Array.isArray(itemsData) ? itemsData : [];
        } catch (e) {
            console.error('Ошибка загрузки данных:', e);
        }
        this.items = raw.map((it, i) => {
            const name = String(it.name ?? '').trim();
            return {
                ...it,
                name,
                UID: String(it.UID ?? ''),
                slot: it.slot || 'Другое',
                _i: i,
                _n: this.norm(name)
            };
        });
        this.renderSlots();
        this.renderStats();
        this.apply(false);
        this.loadAtlas();
    },

    counts() {
        const c = {};
        for (const s of SLOTS) c[s.id] = { all: 0 };
        for (const it of this.items) {
            for (const key of ['all', it.slot]) {
                if (!c[key]) c[key] = { all: 0 };
                c[key].all++;
            }
        }
        return c;
    },

    renderStats() {
        const total = this.items.length;
        document.getElementById('stTotal').textContent = total;
        document.getElementById('pillCount').textContent = total;
    },

    renderSlots() {
        const nav = document.getElementById('slots');
        const c = this.counts();
        nav.innerHTML = '';
        for (const s of SLOTS) {
            const cnt = c[s.id] || { all: 0 };
            const b = document.createElement('button');
            b.className = 'slot' + (this.state.slot === s.id ? ' active' : '');
            b.dataset.slot = s.id;
            const sub = s.id === 'all' ? 'Все слоты' : `Слот ${s.num}`;
            b.innerHTML = `
                <span class="slot-badge">${Icons.svg(s.icon)}</span>
                <span class="slot-text">
                    <span class="slot-name">${this.esc(s.name)}</span>
                    <span class="slot-sub">${sub}</span>
                </span>
                <span class="slot-count">${cnt.all}</span>`;
            b.addEventListener('click', () => this.setSlot(s.id));
            nav.appendChild(b);
        }
    },

    setSlot(id) {
        this.state.slot = id;
        document.querySelectorAll('.slot').forEach(el => el.classList.toggle('active', el.dataset.slot === id));
        this.apply();
    },

    setStatus(st) {
        this.state.status = st;
        document.querySelectorAll('#statusSeg button').forEach(b => b.classList.toggle('active', b.dataset.status === st));
        this.apply();
    },

    applySearch(q) {
        this.state.query = q;
        document.querySelector('.search').classList.toggle('has-value', q.length > 0);
        this.apply();
    },

    apply(resetPage = true) {
        const { slot, sort } = this.state;
        const q = this.norm(this.state.query);
        const isNum = /^\d+$/.test(q);

        let list = this.items.filter(it => {
            if (slot !== 'all' && it.slot !== slot) return false;
            if (!q) return true;
            return it._n.includes(q) ||
                this.norm(it.UID).includes(q) ||
                String(it.model).includes(q) ||
                (it.img != null && String(it.img).includes(q));
        });

        const byName = (a, b) => a.name.localeCompare(b.name, 'ru', { sensitivity: 'base', numeric: true });
        if (sort === 'name') list.sort(byName);
        else if (sort === 'model') list.sort((a, b) => Number(a.model) - Number(b.model));
        else list.sort((a, b) => (this.slotIndex(a.slot) - this.slotIndex(b.slot)) || byName(a, b));

        if (isNum) {
            list.sort((a, b) => (String(b.model) === q) - (String(a.model) === q));
        }

        this.filtered = list;
        if (resetPage) this.page = 0;
        this.render();
        if (typeof App !== 'undefined') App.saveHash();
    },

    highlight(name) {
        const q = this.state.query.trim();
        const safe = this.esc(name);
        if (!q || /^\d+$/.test(q)) return safe;
        const n = this.norm(name);
        const idx = n.indexOf(this.norm(q));
        if (idx < 0) return safe;
        return this.esc(name.slice(0, idx)) + '<mark>' + this.esc(name.slice(idx, idx + q.length)) + '</mark>' + this.esc(name.slice(idx + q.length));
    },

    renderHead() {
        const s = this.slotOf(this.state.slot) || SLOTS[0];
        document.getElementById('headIcon').innerHTML = Icons.svg(s.icon);
        document.getElementById('headTitle').textContent = s.id === 'all' ? 'Все аксессуары' : `Слот ${s.num}: ${s.name}`;
        const c = this.counts()[s.id] || { all: 0 };
        const p = this.plural(c.all, 'предмет', 'предмета', 'предметов');
        document.getElementById('headSub').textContent = `${c.all} ${p}`;
        const n = this.filtered.length;
        document.getElementById('found').innerHTML = `Найдено: <b>${n}</b>`;
    },

    render() {
        this.perPage = Number(document.getElementById('perpage').value) || 96;
        this.renderHead();
        const grid = document.getElementById('grid');

        if (this.filtered.length === 0) {
            this.showEmptyState();
            document.getElementById('pager').innerHTML = '';
            return;
        }

        const pages = Math.max(1, Math.ceil(this.filtered.length / this.perPage));
        if (this.page >= pages) this.page = pages - 1;
        const start = this.page * this.perPage;
        const pageItems = this.filtered.slice(start, start + this.perPage);

        const frag = document.createDocumentFragment();
        pageItems.forEach((item, k) => {
            const slot = this.slotOf(item.slot);
            const card = document.createElement('div');
            card.className = 'card';
            card.tabIndex = 0;
            card.style.animationDelay = Math.min(k, 24) * 12 + 'ms';
            card.innerHTML = `
                <div class="card-img">
                    <div class="sprite" role="img" aria-label="${this.esc(item.name)}" style="${this.sprite(item)}"></div>
                    <span class="chip-id">ID ${this.esc(item.model)}</span>
                </div>
                <div class="card-body">
                    <h3 class="card-name" title="${this.esc(item.name)}">${this.highlight(item.name)}</h3>
                    <div class="card-meta">
                        <span class="chip-slot">${Icons.svg(slot ? slot.icon : 'grid')}${this.esc(item.slot)}</span>
                        <span class="card-uid">${this.esc(item.UID)}</span>
                    </div>
                </div>`;
            const open = () => this.openModal(start + k);
            card.addEventListener('click', open);
            card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
            frag.appendChild(card);
        });
        grid.innerHTML = '';
        grid.appendChild(frag);
        this.renderPager(pages);
    },

    showEmptyState() {
        const q = this.state.query.trim();
        document.getElementById('grid').innerHTML = `
            <div class="empty-state">
                ${Icons.svg('search')}
                <h3>Ничего не найдено</h3>
                <p>${q ? `По запросу «${this.esc(q)}» в этом разделе пусто. Попробуйте другой слот.` : 'В этом разделе пока нет предметов.'}</p>
            </div>`;
    },

    renderPager(pages) {
        const pager = document.getElementById('pager');
        pager.innerHTML = '';
        if (pages <= 1) return;

        const go = p => {
            this.page = p;
            this.render();
            document.querySelector('.content').scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        const btn = (label, p, opts = {}) => {
            const b = document.createElement('button');
            b.innerHTML = label;
            if (opts.active) b.classList.add('active');
            if (opts.disabled) b.disabled = true;
            if (opts.title) b.title = opts.title;
            b.addEventListener('click', () => go(p));
            pager.appendChild(b);
        };
        const gap = () => { const s = document.createElement('span'); s.textContent = '…'; pager.appendChild(s); };

        btn(Icons.svg('chevl'), this.page - 1, { disabled: this.page === 0, title: 'Назад' });
        const set = new Set([0, pages - 1, this.page - 1, this.page, this.page + 1]);
        let last = -1;
        for (let i = 0; i < pages; i++) {
            if (!set.has(i)) continue;
            if (last >= 0 && i - last > 1) gap();
            btn(String(i + 1), i, { active: i === this.page });
            last = i;
        }
        btn(Icons.svg('chevr'), this.page + 1, { disabled: this.page === pages - 1, title: 'Вперёд' });
    },

    openModal(index) {
        const item = this.filtered[index];
        if (!item) return;
        this.current = index;
        const slot = this.slotOf(item.slot);

        document.getElementById('modalIcon').innerHTML = Icons.svg(slot ? slot.icon : 'grid');
        document.getElementById('modalTitle').textContent = item.name;
        document.getElementById('modalSlot').textContent = slot && slot.num ? `Слот ${slot.num} · ${slot.name}` : item.slot;
        document.getElementById('modalSlotVal').textContent = item.slot;
        document.getElementById('modal-model').textContent = item.model;
        document.getElementById('modal-uid').textContent = item.UID || '—';

        const where = slot && slot.num ? `слот «${this.esc(slot.name)}»` : 'нужный слот';
        document.getElementById('modalNote').innerHTML = `${Icons.svg('info')}<p>Как надеть: <b>/acsw</b> → Аксессуары → ${where} → найдите по названию или по ID <b>${this.esc(item.model)}</b>.</p>`;

        const desc = document.getElementById('modal-desc');
        desc.textContent = item.description && String(item.description).trim() ? item.description : '';

        document.getElementById('modal-img').style.cssText = this.sprite(item);

        document.getElementById('prevBtn').disabled = index <= 0;
        document.getElementById('nextBtn').disabled = index >= this.filtered.length - 1;

        const ov = document.getElementById('overlay');
        ov.classList.add('open');
        ov.setAttribute('aria-hidden', 'false');
        document.body.classList.add('lock');
        if (typeof App !== 'undefined') App.saveHash(item.UID);
    },

    step(d) {
        if (this.current < 0) return;
        const n = this.current + d;
        if (n >= 0 && n < this.filtered.length) this.openModal(n);
    },

    closeModal() {
        const ov = document.getElementById('overlay');
        if (!ov.classList.contains('open')) return;
        ov.classList.remove('open');
        ov.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('lock');
        this.current = -1;
        if (typeof App !== 'undefined') App.saveHash();
    }
};
