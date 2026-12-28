const Player = {
    look: null, seq: 0,

    hex(s) {
        const out = [];
        for (const ch of s) {
            const c = ch.charCodeAt(0);
            const b = c < 128 ? c : c >= 0x410 && c <= 0x44f ? c - 0x350 : ch === 'Ё' ? 0xa8 : ch === 'ё' ? 0xb8 : null;
            if (b === null) return '';
            out.push(b.toString(16).padStart(2, '0'));
        }
        return out.join('');
    },

    say(text) {
        document.getElementById('peekNote').textContent = text;
    },

    async find() {
        const nick = document.getElementById('peekNick').value.trim();
        const srv = document.getElementById('peekSrv').value;
        const n = this.hex(nick);
        const box = document.getElementById('peekResult');
        const seq = ++this.seq;
        box.innerHTML = '';
        if (n.length < 6 || n.length > 64) return this.say('Введите ник полностью, от 3 до 32 символов.');
        this.say('Ищем…');
        for (const base of Online.URLS) {
            try {
                const r = await fetch(`${base}?g=peek&s=${srv}.rodina-rp.com&n=${n}&id=${Gallery.uid()}&t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
                const d = await r.json();
                if (!d.ok && !d.error) continue;
                if (seq !== this.seq) return;
                if (!d.ok) return this.say('Образ не найден. Проверьте округ и ник с учётом регистра: игрок должен быть в игре с AcsWear и делиться образом.');
                return this.render(nick, d.c);
            } catch (e) {}
        }
        if (seq === this.seq) this.say('Сервер не отвечает. Попробуйте позже.');
    },

    render(nick, code) {
        const look = Gallery.parse(code);
        if (!look) return this.say('Не удалось прочитать образ этого игрока.');
        const parts = code.split(';');
        const shared = Number(parts[11]) >= 100000;
        parts[11] = shared ? String(look.skin) : '-1';
        this.look = { ...look, shared, code: parts.join(';') };
        const rows = look.items.map((x, i) => [x, i]).filter(([x]) => x);
        const esc = s => ItemsManager.esc(s);
        document.getElementById('peekResult').innerHTML = `<article class="look peek-card">
            <h3>${esc(nick)}</h3>
            ${shared ? `<div class="skin-img" style="${Gallery.skinStyle(look.skin)}"></div><b class="skin-name">${esc(Gallery.skinName(look.skin))}, ID ${look.skin}</b>` : ''}
            <ul class="set-parts">${rows.map(([x, i]) => `<li><button type="button" class="cell" data-item="${i}" aria-label="${esc(x.name)}"><span class="sprite" style="${ItemsManager.sprite(x)}"></span></button><span>${esc(x.name)}<small>${SLOTS[i + 1].name}, ID ${esc(x.model)}</small></span></li>`).join('')}</ul>
            <footer><button type="button" class="btn btn-primary btn-sm" data-act="copy">Скопировать пресет</button><button type="button" class="btn btn-soft btn-sm" data-act="edit">В конструктор</button></footer></article>`;
        this.say(rows.length ? '' : 'На игроке нет аксессуаров из каталога.');
    },

    init() {
        document.getElementById('peekSrv').innerHTML = Online.ORDER.map(s => `<option value="${s.key}">${s.name}</option>`).join('');
        document.getElementById('peekGo').addEventListener('click', () => this.find());
        document.getElementById('peekNick').addEventListener('keydown', e => { if (e.key === 'Enter') this.find(); });
        document.getElementById('peekResult').addEventListener('click', e => {
            const item = e.target.closest('[data-item]'), act = e.target.closest('[data-act]');
            if (item) {
                ItemsManager.filtered = [this.look.items[item.dataset.item]];
                ItemsManager.openModal(0);
            }
            if (act?.dataset.act === 'copy') Tools.copy(this.look.code, 'В игре: <b>/acsw.load код</b>');
            if (act?.dataset.act === 'edit') {
                Tools.picked = Object.fromEntries(this.look.items.map((x, i) => [i + 1, x]));
                if (this.look.shared) Tools.skin = this.look.skin;
                Gallery.show('build');
            }
        });
    }
};
