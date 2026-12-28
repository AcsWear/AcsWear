const Tools = {
    quality: 'parts', skin: 13735, picked: {}, slot: 1, skinPage: 0,

    $(id) { return document.getElementById(id); },

    code(items) {
        const t = i => (items[i] ? '@' + items[i].img : '1') + ':1';
        const out = Array.from({ length: 11 }, (_, i) => t(i + 1));
        out.push(this.skin + ';0;0');
        const extra = items[13] ? [t(12), t(13)] : items[12] ? [t(12)] : [];
        return out.concat(extra).join(';');
    },

    async copy(text, what) {
        const ok = await App.copy(text);
        App.toast(ok ? 'Скопировано' : 'Не удалось скопировать', ok ? what : 'Браузер не дал доступ к буферу', ok ? 'check' : 'cross');
    },

    cell(it, i) {
        const name = SLOTS[i].name + ': ' + (it ? it.name : 'пусто');
        return `<button type="button" class="cell${it ? '' : ' off'}${this.slot === i ? ' sel' : ''}" data-i="${i}" title="${ItemsManager.esc(name)}" aria-label="${ItemsManager.esc(name)}">${it ? `<span class="sprite" style="${ItemsManager.sprite(it)}"></span>` : Icons.svg(SLOTS[i].icon)}</button>`;
    },

    skins() {
        const all = Object.keys(Gallery.skins?.items || {});
        const q = ItemsManager.norm(this.$('skinSearch').value);
        const list = all.filter(id => id.includes(q) || ItemsManager.norm(Gallery.skinName(id)).includes(q));
        const pages = Math.max(1, Math.ceil(list.length / 60));
        this.skinPage = Math.min(this.skinPage, pages - 1);
        this.$('skinGrid').innerHTML = list.slice(this.skinPage * 60, (this.skinPage + 1) * 60).map(id =>
            `<div class="skin"><div class="skin-img" style="${Gallery.skinStyle(id)}"></div><b class="skin-name">${ItemsManager.esc(Gallery.skinName(id))}</b><button class="btn btn-soft btn-sm" data-copy="${id}" title="Скопировать ID">ID ${id}</button><button class="btn btn-sm skin-use" data-use="${id}">В конструктор</button></div>`).join('');
        this.$('skinInfo').textContent = list.length ? `${this.skinPage + 1} из ${pages}` : all.length ? 'Такого скина нет' : 'Список скинов не загрузился';
        this.$('skinPrev').disabled = this.skinPage === 0;
        this.$('skinNext').disabled = this.skinPage >= pages - 1;
    },

    build() {
        this.$('buildSlots').innerHTML = SLOTS.slice(1).map((s, k) => this.cell(this.picked[k + 1], k + 1)).join('');
        this.$('buildSkin').value = this.skin;
        this.$('buildSkinName').textContent = Gallery.skinName(this.skin);
        this.$('buildSkinImg').style.cssText = Gallery.skinStyle(this.skin);
        this.$('buildCode').value = this.code(this.picked);
        this.pick();
    },

    pick() {
        const slot = SLOTS[this.slot], q = ItemsManager.norm(this.$('pickSearch').value);
        const list = ItemsManager.items.filter(x => x.slot === slot.id && (x._n.includes(q) || String(x.model).includes(q)));
        this.$('pickTitle').textContent = `${slot.name}: ${list.length}${list.length > 60 ? ', показаны первые 60, уточните поиск' : ''}`;
        this.$('pickList').innerHTML = list.slice(0, 60).map(x =>
            `<button type="button" class="pick${this.picked[this.slot] === x ? ' sel' : ''}" data-cid="${x.img}"><span class="sprite" style="${ItemsManager.sprite(x)}"></span><span>${ItemsManager.esc(x.name)}</span></button>`).join('');
    },

    setItems(set) {
        const items = {};
        for (const [slot, cid] of set[this.quality] || []) items[slot] = Gallery.byCid[cid];
        return items;
    },

    sets() {
        this.$('setGrid').innerHTML = SETS.map((s, n) => {
            if (!s[this.quality]?.length) return '';
            const items = this.setItems(s);
            const rows = Object.entries(items).filter(([, x]) => x);
            return `<article class="look"><h3>${ItemsManager.esc(s.name)}</h3>
                <ul class="set-parts">${rows.map(([i, x]) => `<li><span class="cell"><span class="sprite" style="${ItemsManager.sprite(x)}"></span></span><span>${ItemsManager.esc(x.name)}<small>${SLOTS[i].name}</small></span></li>`).join('')}</ul>
                <footer><button class="btn btn-primary btn-sm" data-set="${n}">Скопировать пресет</button><button class="btn btn-soft btn-sm" data-edit="${n}">В конструктор</button></footer></article>`;
        }).join('');
    },

    show(view) {
        if (view === 'skins') this.skins();
        if (view === 'build') this.build();
        if (view === 'sets') this.sets();
    },

    init() {
        const on = (id, ev, fn) => this.$(id).addEventListener(ev, fn);
        const hit = (e, sel) => e.target.closest(sel);
        on('skinSearch', 'input', () => { this.skinPage = 0; this.skins(); });
        on('skinPrev', 'click', () => { this.skinPage--; this.skins(); });
        on('skinNext', 'click', () => { this.skinPage++; this.skins(); });
        on('skinGrid', 'click', e => {
            const c = hit(e, '[data-copy]'), u = hit(e, '[data-use]');
            if (c) this.copy(c.dataset.copy, `ID скина <b>${c.dataset.copy}</b>`);
            if (u) { this.skin = Number(u.dataset.use); Gallery.show('build'); }
        });
        on('buildSlots', 'click', e => {
            const c = hit(e, '[data-i]');
            if (!c) return;
            this.slot = Number(c.dataset.i);
            this.$('pickSearch').value = '';
            this.build();
        });
        on('pickSearch', 'input', () => this.pick());
        on('pickList', 'click', e => {
            const b = hit(e, '[data-cid]');
            if (!b) return;
            const x = Gallery.byCid[b.dataset.cid];
            this.picked[this.slot] = this.picked[this.slot] === x ? null : x;
            const top = this.$('pickList').scrollTop;
            this.build();
            this.$('pickList').scrollTop = top;
        });
        on('buildSkin', 'change', e => {
            const v = Number(e.target.value);
            if (Gallery.skins?.items[v]) this.skin = v;
            else App.toast('Нет такого скина', 'Выберите ID на вкладке «Скины»', 'cross');
            this.build();
        });
        on('buildClear', 'click', () => { this.picked = {}; this.build(); });
        on('buildCopy', 'click', () => this.copy(this.code(this.picked), 'В игре: <b>/acsw.load код</b>'));
        on('setQuality', 'change', e => { this.quality = e.target.value; this.sets(); });
        on('setGrid', 'click', e => {
            const c = hit(e, '[data-set]'), d = hit(e, '[data-edit]');
            if (c) this.copy(this.code(this.setItems(SETS[c.dataset.set])), 'В игре: <b>/acsw.load код</b>');
            if (d) { this.picked = this.setItems(SETS[d.dataset.edit]); Gallery.show('build'); }
        });
    }
};
