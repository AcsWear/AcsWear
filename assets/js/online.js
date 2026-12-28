const Meta = {
    VERSION_URL: 'https://raw.githubusercontent.com/AcsWear/AcsWear-Data/main/version.json',
    KEY: 'acsw_ver',

    show(v) {
        const txt = v ? 'v' + v : 'v…';
        for (const id of ['verPill', 'footVer']) {
            const el = document.getElementById(id);
            if (el) el.textContent = txt;
        }
        document.getElementById('verPill')?.classList.toggle('is-loading', !v);
    },

    async load() {
        let cached = '';
        try { cached = localStorage.getItem(this.KEY) || ''; } catch (e) { cached = ''; }
        if (cached) this.show(cached);
        try {
            const r = await fetch(this.VERSION_URL + '?t=' + Date.now(), { cache: 'no-store' });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const j = JSON.parse((await r.text()).trim());
            const v = String(j.latest ?? '').trim();
            if (!/^[\w.\-]{1,16}$/.test(v)) throw new Error('bad version');
            this.show(v);
            try { localStorage.setItem(this.KEY, v); } catch (e) {}
            const url = String(j.updateurl ?? '').trim();
            if (/^https:\/\//.test(url)) {
                document.querySelectorAll('[data-dl]').forEach(a => { a.href = url; });
            }
        } catch (e) {
            if (!cached) {
                this.show('');
                document.getElementById('verPill')?.classList.add('is-off');
            }
        }
    }
};

const Online = {
    URLS: ['https://acs.capfight.xyz/', 'https://acswear-stats.luffichtaro.workers.dev/'],
    EVERY: 60000,
    ORDER: [
        { key: 'central', name: 'Центральный', short: 'округ' },
        { key: 'southern', name: 'Южный', short: 'округ' },
        { key: 'northern', name: 'Северный', short: 'округ' },
        { key: 'eastern', name: 'Восточный', short: 'округ' },
        { key: 'western', name: 'Западный', short: 'округ' },
        { key: 'primorsky', name: 'Приморский', short: 'округ' },
        { key: 'federal', name: 'Федеральный', short: 'округ' }
    ],
    timer: 0,
    busy: false,
    shown: {},
    last: 0,

    el(id) { return document.getElementById(id); },

    fmt(n) { return Number(n || 0).toLocaleString('ru-RU'); },

    players(n) { return ItemsManager.plural(n, 'игрок', 'игрока', 'игроков'); },

    count(el, to, key) {
        if (!el) return;
        const from = this.shown[key] ?? 0;
        this.shown[key] = to;
        if (from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            el.textContent = this.fmt(to);
            return;
        }
        const t0 = performance.now();
        const dur = 700;
        const step = now => {
            const k = Math.min(1, (now - t0) / dur);
            const e = 1 - Math.pow(1 - k, 3);
            el.textContent = this.fmt(Math.round(from + (to - from) * e));
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    },

    skeleton() {
        const g = this.el('srvGrid');
        g.innerHTML = [...this.ORDER, { name: 'Другие серверы', short: 'вне Rodina' }].map(s => `
            <div class="srv is-loading">
                <div class="srv-top"><span class="srv-name">${s.name}</span><span class="srv-num">—</span></div>
                <div class="srv-bar"><i style="width:0%"></i></div>
                <div class="srv-sub">${s.short}</div>
            </div>`).join('');
    },

    render(data) {
        const total = Math.max(0, Number(data.online) || 0);
        const map = {};
        for (const s of (Array.isArray(data.servers) ? data.servers : [])) map[s.key] = s;
        const list = this.ORDER.map(s => ({ ...s, name: (map[s.key] && map[s.key].name) || s.name, online: Math.max(0, Number(map[s.key]?.online) || 0) }));
        const other = Math.max(0, Number(data.other) || 0);
        list.push({ key: 'other', name: 'Другие серверы', short: 'вне Rodina', online: other });
        const max = Math.max(1, ...list.map(s => s.online));
        const sum = list.reduce((a, s) => a + s.online, 0) || 1;
        const top = list.reduce((a, s) => (s.online > a.online ? s : a), { online: 0 });

        this.count(this.el('onTotal'), total, 'total');
        this.count(this.el('stOnline'), total, 'stat');
        this.count(this.el('pillOnlineNum'), total, 'pill');
        this.el('pillOnline').classList.remove('is-off');
        this.el('online').classList.remove('is-error');
        this.el('onSub').textContent = total > 0
            ? `${this.players(total)} с AcsWear прямо сейчас в игре`
            : 'Сейчас никого нет в игре с AcsWear';
        const active = list.filter(x => x.key !== 'other' && x.online > 0).length;
        this.el('onActive').innerHTML = `Активных округов: <b>${active}</b> из ${this.ORDER.length}`;
        this.el('onMix').innerHTML = list.filter(x => x.online > 0).map((x, i) => {
            const w = (x.online / sum * 100).toFixed(2);
            return `<i class="${x.key === 'other' ? 'o' : ''}" style="width:${w}%;--k:${Math.max(.35, 1 - i * .14)}" title="${ItemsManager.esc(x.name)}: ${x.online}"></i>`;
        }).join('');
        this.el('onTop').innerHTML = top.online > 0
            ? `${Icons.svg('trophy')}<span>Лидер: <b>${ItemsManager.esc(top.name)}</b></span>`
            : '';

        const g = this.el('srvGrid');
        g.innerHTML = list.map(s => {
            const pct = Math.round(s.online / sum * 100);
            const w = s.online > 0 ? Math.max(4, Math.round(s.online / max * 100)) : 0;
            const lead = top.online > 0 && s.key === top.key;
            return `
            <div class="srv${lead ? ' is-top' : ''}${s.online ? '' : ' is-empty'}${s.key === 'other' ? ' is-other' : ''}" title="${ItemsManager.esc(s.name)}: ${s.online} ${this.players(s.online)}">
                <div class="srv-top">
                    <span class="srv-name">${lead ? Icons.svg('crown', 'srv-crown') : ''}${ItemsManager.esc(s.name)}</span>
                    <span class="srv-num" data-k="${s.key}">${this.fmt(this.shown['s_' + s.key] ?? 0)}</span>
                </div>
                <div class="srv-bar"><i style="width:${w}%"></i></div>
                <div class="srv-sub"><span>${ItemsManager.esc(s.short)}</span><span>${s.online ? pct + '%' : 'нет игроков'}</span></div>
            </div>`;
        }).join('');
        g.querySelectorAll('.srv-num').forEach(el => {
            const s = list.find(x => x.key === el.dataset.k);
            if (s) this.count(el, s.online, 's_' + s.key);
        });
        this.last = Date.now();
        this.tick();
    },

    fail() {
        this.el('online').classList.add('is-error');
        if (!this.last) {
            this.el('onTotal').textContent = '—';
            this.el('onSub').textContent = 'Статистика временно недоступна';
            this.el('onUpd').textContent = 'нет связи';
            this.el('srvGrid').querySelectorAll('.srv').forEach(c => c.classList.remove('is-loading'));
        }
    },

    tick() {
        if (!this.last) return;
        const s = Math.round((Date.now() - this.last) / 1000);
        this.el('onUpd').textContent = s < 10 ? 'обновлено только что'
            : s < 60 ? `обновлено ${s} сек назад`
            : `обновлено ${Math.floor(s / 60)} мин назад`;
    },

    async load() {
        if (this.busy) return;
        this.busy = true;
        const btn = this.el('onRefresh');
        btn.classList.add('spin');
        try {
            let data = null;
            for (const base of this.URLS) {
                try {
                    const r = await fetch(base + '?servers=1&t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(8000) });
                    if (r.ok) data = await r.json();
                } catch (e) {}
                if (data) break;
            }
            if (!data) throw new Error('offline');
            this.render(data);
        } catch (e) {
            this.fail();
        } finally {
            this.busy = false;
            setTimeout(() => btn.classList.remove('spin'), 500);
        }
    },

    schedule() {
        clearInterval(this.timer);
        this.timer = setInterval(() => { if (!document.hidden) this.load(); }, this.EVERY);
    },

    init() {
        this.skeleton();
        this.el('onRefresh').addEventListener('click', () => { this.load(); this.schedule(); });
        this.el('pillOnline').addEventListener('click', () => {
            this.el('online').scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && Date.now() - this.last > this.EVERY) this.load();
        });
        setInterval(() => this.tick(), 5000);
        this.load();
        this.schedule();
    }
};
