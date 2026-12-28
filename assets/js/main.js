const App = {
    hashLock: false,

    paintIcons(root = document) {
        root.querySelectorAll('[data-icon]').forEach(el => {
            if (!el.firstElementChild) el.innerHTML = Icons.svg(el.dataset.icon);
        });
        root.querySelectorAll('[data-logo]').forEach(el => {
            if (!el.firstElementChild) el.innerHTML = Icons.logo();
        });
    },

    toast(title, body, icon = 'check', time = 2400) {
        const box = document.getElementById('toasts');
        const t = document.createElement('div');
        t.className = 'toast';
        t.innerHTML = `
            <span class="t-ico">${Icons.svg(icon)}</span>
            <span><div class="t-title">${ItemsManager.esc(title)}</div><div class="t-body">${body}</div></span>
            <span class="t-bar" style="animation-duration:${time}ms"></span>`;
        box.appendChild(t);
        while (box.children.length > 3) box.firstElementChild.remove();
        setTimeout(() => {
            t.classList.add('out');
            setTimeout(() => t.remove(), 260);
        }, time);
    },

    async copy(text) {
        text = String(text);
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (e) {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;opacity:0;left:-9999px';
            document.body.appendChild(ta);
            ta.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
            ta.remove();
            return ok;
        }
    },

    saveHash(uid) {
        if (this.hashLock) return;
        const s = ItemsManager.state;
        const p = new URLSearchParams();
        if (typeof Gallery !== 'undefined' && Gallery.open) p.set('view', Gallery.view);
        if (s.slot !== 'all') p.set('slot', s.slot);
        if (s.status !== 'all') p.set('status', s.status);
        if (s.query.trim()) p.set('q', s.query.trim());
        if (s.sort !== 'slot') p.set('sort', s.sort);
        if (uid) p.set('item', uid);
        const h = p.toString();
        const url = location.pathname + location.search + (h ? '#' + h : '');
        history.replaceState(null, '', url);
    },

    readHash() {
        const p = new URLSearchParams(location.hash.replace(/^#/, ''));
        const s = ItemsManager.state;
        const slot = p.get('slot');
        if (slot && SLOTS.some(x => x.id === slot)) s.slot = slot;
        const st = p.get('status');
        if (st === 'ok' || st === 'bad') s.status = st;
        const q = p.get('q');
        if (q) s.query = q;
        const sort = p.get('sort');
        if (sort === 'name' || sort === 'model') s.sort = sort;
        return p.get('item');
    },

    syncControls() {
        const s = ItemsManager.state;
        document.getElementById('search').value = s.query;
        document.querySelector('.search').classList.toggle('has-value', s.query.length > 0);
        document.getElementById('sort').value = s.sort;
        document.querySelectorAll('#statusSeg button').forEach(b => b.classList.toggle('active', b.dataset.status === s.status));
    },

    init() {
        this.paintIcons();
        Meta.load();
        Online.init();

        this.hashLock = true;
        const view = new URLSearchParams(location.hash.slice(1)).get('view');
        const openUid = this.readHash();
        this.syncControls();
        ItemsManager.load();
        this.hashLock = false;
        Gallery.init(view);
        if (openUid) {
            const i = ItemsManager.filtered.findIndex(it => it.UID === openUid);
            if (i >= 0) {
                ItemsManager.page = Math.floor(i / ItemsManager.perPage);
                ItemsManager.render();
                ItemsManager.openModal(i);
            }
        }

        const search = document.getElementById('search');
        let timer = 0;
        search.addEventListener('input', e => {
            clearTimeout(timer);
            timer = setTimeout(() => ItemsManager.applySearch(e.target.value), 120);
        });
        document.getElementById('searchClear').addEventListener('click', e => {
            e.preventDefault();
            search.value = '';
            ItemsManager.applySearch('');
            search.focus();
        });

        document.querySelectorAll('#statusSeg button').forEach(b => {
            b.addEventListener('click', () => ItemsManager.setStatus(b.dataset.status));
        });

        document.getElementById('sort').addEventListener('change', e => {
            ItemsManager.state.sort = e.target.value;
            ItemsManager.apply();
        });

        document.getElementById('perpage').addEventListener('change', () => {
            ItemsManager.page = 0;
            ItemsManager.render();
        });

        document.getElementById('closeBtn').addEventListener('click', () => ItemsManager.closeModal());
        document.getElementById('overlay').addEventListener('click', e => {
            if (e.target.id === 'overlay') ItemsManager.closeModal();
        });
        document.getElementById('prevBtn').addEventListener('click', () => ItemsManager.step(-1));
        document.getElementById('nextBtn').addEventListener('click', () => ItemsManager.step(1));

        document.getElementById('copyModel').addEventListener('click', async () => {
            const it = ItemsManager.filtered[ItemsManager.current];
            if (!it) return;
            const ok = await this.copy(it.model);
            this.toast('Скопировано', ok ? `Model ID <b>${ItemsManager.esc(it.model)}</b> в буфере обмена` : 'Не удалось скопировать', ok ? 'check' : 'cross');
        });
        document.getElementById('copyName').addEventListener('click', async () => {
            const it = ItemsManager.filtered[ItemsManager.current];
            if (!it) return;
            const ok = await this.copy(it.name);
            this.toast('Скопировано', ok ? `<b>${ItemsManager.esc(it.name)}</b>` : 'Не удалось скопировать', ok ? 'check' : 'cross');
        });

        document.getElementById('logoLink').addEventListener('click', e => {
            e.preventDefault();
            const s = ItemsManager.state;
            s.query = '';
            s.status = 'all';
            s.sort = 'slot';
            this.syncControls();
            ItemsManager.setSlot('all');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        const toTop = document.getElementById('toTop');
        toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        window.addEventListener('scroll', () => toTop.classList.toggle('show', window.scrollY > 600), { passive: true });

        document.addEventListener('keydown', e => {
            const open = document.getElementById('overlay').classList.contains('open');
            if (open) {
                if (e.key === 'Escape') ItemsManager.closeModal();
                else if (e.key === 'ArrowLeft') ItemsManager.step(-1);
                else if (e.key === 'ArrowRight') ItemsManager.step(1);
                return;
            }
            const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
            if (e.key === '/' && !typing && !Gallery.open) {
                e.preventDefault();
                search.focus();
                search.select();
            } else if (e.key === 'Escape' && document.activeElement === search) {
                search.blur();
            }
        });
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());
