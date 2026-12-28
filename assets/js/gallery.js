const Gallery = {
    open: false, sort: 'new', page: 0, list: [], more: false, seq: 0, skins: null, byCid: {},
    cp: new TextDecoder('windows-1251'),

    text(hex) {
        const b = (String(hex || '').match(/[0-9a-f]{2}/gi) || []).map(h => parseInt(h, 16));
        return this.cp.decode(new Uint8Array(b)).replace(/\{[0-9a-f]{6}\}|[\x00-\x1f]/gi, '');
    },

    uid() {
        let id = '';
        try { id = localStorage.getItem('acsw_web_id') || ''; } catch (e) {}
        if (!/^[0-9a-f]{16}$/.test(id)) {
            id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
            try { localStorage.setItem('acsw_web_id', id); } catch (e) {}
        }
        return id;
    },

    parse(code) {
        const p = String(code).split(';');
        const tail = p.length - 14;
        if (tail < 0 || tail > 2) return null;
        const extra = p.splice(14, tail);
        const tokens = [...p.slice(0, 11), extra[0] || '1:1', extra[1] || '1:1'];
        const items = tokens.map((t, i) => {
            const m = t.match(/^([@#]?)(\d+):/);
            if (!m) return null;
            const n = Number(m[2]), inSlot = ItemsManager.items.filter(x => x.slot === SLOTS[i + 1].id);
            if (m[1] === '@') return this.byCid[n] || null;
            if (m[1] === '#') return inSlot.find(x => Number(x.model) === n) || null;
            return n > 1 ? inSlot[n - 2] || null : null;
        });
        return { items, skin: Number(p[11]) % 100000 };
    },

    skinName(id) {
        this.names ||= new Map((this.skins?.list || []).map(e => [Number(e[0]), e[1]]));
        return this.names.get(Number(id)) || 'Скин ' + id;
    },

    skinStyle(id) {
        const a = this.skins, e = a && a.items[id];
        if (!e) return '';
        const pg = a.pages[e[0]], cols = pg.w / a.cw, rows = pg.h / a.ch;
        return `background-image:url('assets/atlas/${pg.file}?v=${pg.sha}');background-size:${cols * 100}% ${rows * 100}%;background-position:${e[1] / (cols - 1 || 1) * 100}% ${e[2] / (rows - 1 || 1) * 100}%`;
    },

    async load(reset = true) {
        const seq = ++this.seq;
        if (reset) { this.page = 0; this.list = []; this.more = false; }
        this.note('Загружаем образы…');
        const q = `g=list&sort=${this.sort}&p=${this.page}&id=${this.uid()}&t=${Date.now()}`;
        for (const base of Online.URLS) {
            try {
                const r = await fetch(base + '?' + q, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
                const d = await r.json();
                if (!d.ok) throw new Error(d.error);
                if (seq !== this.seq) return;
                const seen = new Set(this.list.map(l => l.i));
                this.list.push(...d.items.filter(l => !seen.has(l.i)));
                this.more = d.more;
                return this.render();
            } catch (e) {}
        }
        if (seq === this.seq) this.note('Сервер галереи не отвечает. Нажмите «Обновить» чуть позже.');
    },

    note(t) {
        document.getElementById('galNote').textContent = t;
        document.getElementById('galMore').hidden = true;
    },

    render() {
        const esc = s => ItemsManager.esc(s), q = ItemsManager.norm(document.getElementById('galSearch').value);
        const grid = document.getElementById('looks');
        grid.innerHTML = '';
        for (const l of this.list) {
            const look = this.parse(l.c);
            if (!look) continue;
            const title = this.text(l.t), nick = this.text(l.n);
            const hay = ItemsManager.norm([title, nick, look.skin, this.skinName(look.skin), ...look.items.map(x => x && x.name)].join(' '));
            if (q && !hay.includes(q)) continue;
            const el = document.createElement('article');
            el.className = 'look';
            el.innerHTML = `
                <header><span data-icon="user"></span><div><h3>${esc(title)}</h3><p>${esc(nick)}, ${new Date(l.ts * 1000).toLocaleDateString('ru-RU')}</p></div><span class="look-likes" title="Лайки из игры">${Icons.svg('heart')}${Number(l.l) || 0}</span></header>
                <div class="look-body">
                    <div class="look-skin"><div style="${this.skinStyle(look.skin)}"></div><span>${esc(this.skinName(look.skin))}</span><span>ID ${look.skin}</span></div>
                    <div class="look-slots">${look.items.map((it, i) => it
                        ? `<button class="cell" data-i="${i}" title="${esc(SLOTS[i + 1].name)}: ${esc(it.name)}"><span class="sprite" style="${ItemsManager.sprite(it)}"></span></button>`
                        : `<span class="cell off" title="${esc(SLOTS[i + 1].name)}: пусто">${Icons.svg(SLOTS[i + 1].icon)}</span>`).join('')}</div>
                </div>
                <footer><button class="btn btn-primary btn-sm" data-copy="code">${Icons.svg('copy')}Скопировать пресет</button>${l.c.length <= 115 ? '<button class="btn btn-soft btn-sm" data-copy="cmd">Команда</button>' : ''}</footer>`;
            el.addEventListener('click', async e => {
                const cell = e.target.closest('button.cell'), btn = e.target.closest('[data-copy]');
                if (cell) {
                    ItemsManager.filtered = [look.items[cell.dataset.i]];
                    ItemsManager.openModal(0);
                } else if (btn) {
                    const ok = await App.copy(btn.dataset.copy === 'cmd' ? '/acsw.load ' + l.c : l.c);
                    App.toast(ok ? 'Скопировано' : 'Не удалось скопировать', ok ? 'В игре: <b>/acsw.load код</b>' : 'Браузер не дал доступ к буферу', ok ? 'check' : 'cross');
                }
            });
            grid.appendChild(el);
        }
        App.paintIcons(grid);
        this.note(grid.children.length ? '' : q ? 'Среди загруженных образов ничего не найдено.' : 'Образов пока нет. Выложите свой из игры.');
        document.getElementById('galMore').hidden = !this.more;
    },

    show(view) {
        this.view = view;
        this.open = view !== 'catalog';
        document.body.classList.remove('view-gallery', 'view-skins', 'view-build', 'view-sets', 'view-player', 'view-alt');
        if (this.open) document.body.classList.add('view-' + view, 'view-alt');
        document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
        if (!this.open) ItemsManager.apply(false);
        App.saveHash();
        if (view === 'gallery' && !this.list.length) this.load();
        Tools.show(view);
    },

    async init(view) {
        for (const x of ItemsManager.items) { this.byCid[x.img] = x; }
        document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => this.show(b.dataset.view)));
        document.getElementById('galSearch').addEventListener('input', () => this.render());
        document.getElementById('galSort').addEventListener('change', e => { this.sort = e.target.value; this.load(); });
        document.getElementById('galReload').addEventListener('click', () => this.load());
        document.getElementById('galMore').addEventListener('click', () => { this.page++; this.load(false); });
        try { this.skins = await (await fetch('assets/atlas/skins.json', { cache: 'no-cache' })).json(); this.names = null; } catch (e) {}
        Tools.init();
        Player.init();
        if (['gallery', 'skins', 'build', 'sets', 'player'].includes(view)) this.show(view);
    }
};
