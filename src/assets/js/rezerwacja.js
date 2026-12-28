// Okno „Zarezerwuj pobyt” (includes/rezerwacja.njk)
(function () {
    'use strict';
    var dlg = document.getElementById('rezerwacja');
    if (!dlg) return;

    // Ceny za dobę w Box Standard. Zmieniaj razem z cennikiem (cennik.njk).
    var PRICES = { maly: 70, sredni: 80, duzy: 100 };
    var CARE = 20;            // opieka indywidualna, zł/doba
    var HOLIDAY = 0.5;        // dopłata świąteczna
    var SIZE = { maly: 'Mały', sredni: 'Średni', duzy: 'Duży' };
    var MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
    var DOW = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
    var OFFLINE = 'Nie udało się wysłać zgłoszenia. Spróbuj ponownie albo zadzwoń: 502 194 180.';

    var s, policyBack = 'owner', sending = false;

    // --- daty: klucz RRRRMMDD w czasie lokalnym ---
    function keyOf(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
    function dateOf(k, t) { var p = (t || '0:00').split(':'); return new Date(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100, +p[0], +p[1]); }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function fmt(k) { return pad(k % 100) + '.' + pad(Math.floor(k / 100) % 100) + '.' + Math.floor(k / 10000); }
    function today() { return keyOf(new Date()); }
    function daysBetween(a, b) { return Math.round((dateOf(b) - dateOf(a)) / 86400000); }
    function plural(n, one, few, many) { return n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many); }
    function zl(v) { return Math.round(v).toLocaleString('pl-PL') + ' zł'; }

    function fresh() {
        var n = new Date();
        return { view: 'choose', name: '', size: '', tin: '', tout: '', start: 0, end: 0, y: n.getFullYear(), m: n.getMonth(),
            phone: '', owner: '', mail: '', note: '', desc: '', care: false, two: false, twoMode: 'sep', via: 'tel', vday: 0, vtime: '',
            consent: false, policyOk: false };
    }

    function easter(y) {
        var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
            h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
        return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
    }
    function holiday(d) {
        var y = d.getFullYear(), E = easter(y);
        function plus(n) { return keyOf(new Date(y, E.getMonth(), E.getDate() + n)); }
        var list = {};
        list[y * 10000 + 101] = 'Nowy Rok'; list[y * 10000 + 106] = 'Trzech Króli';
        list[plus(0)] = 'Wielkanoc'; list[plus(1)] = 'Poniedziałek Wielkanocny';
        list[y * 10000 + 501] = 'Święto Pracy'; list[y * 10000 + 503] = 'Święto 3 Maja';
        list[plus(49)] = 'Zesłanie Ducha Świętego'; list[plus(60)] = 'Boże Ciało';
        list[y * 10000 + 815] = 'Wniebowzięcie NMP'; list[y * 10000 + 1101] = 'Wszystkich Świętych'; list[y * 10000 + 1111] = 'Święto Niepodległości';
        list[y * 10000 + 1225] = 'Boże Narodzenie'; list[y * 10000 + 1226] = 'Drugi dzień świąt';
        return list[keyOf(d)] || '';
    }

    // --- koszt: doby liczone po godzinach (w górę), +50% za dobę w święto ---
    function cost() {
        if (!s.size || !s.start || !s.end || !s.tin || !s.tout) return null;
        var extraHours = dateOf(20200101, s.tout) - dateOf(20200101, s.tin);
        var doby = Math.max(1, daysBetween(s.start, s.end) + (extraHours > 0 ? 1 : 0));
        var daily = PRICES[s.size], base = 0, hol = 0, names = [];
        for (var i = 0; i < doby; i++) {
            var d = dateOf(s.start); d.setDate(d.getDate() + i);
            var h = holiday(d);
            base += daily;
            if (h) { hol += daily * HOLIDAY; names.push(h + ' ' + pad(d.getDate()) + '.' + pad(d.getMonth() + 1)); }
        }
        var care = s.care ? CARE * doby : 0, one = base + hol + care, total = one;
        var lines = [[doby + ' × ' + daily + ' zł (Box Standard, ' + SIZE[s.size].toLowerCase() + ')', zl(base)]];
        if (hol) lines.push(['Święta +50%: ' + names.join(', '), '+' + zl(hol)]);
        if (care) lines.push(['Opieka indywidualna', '+' + zl(care)]);
        if (s.two) {
            var disc = s.twoMode === 'sep' ? 2 * one * 0.1 : one * 0.5;
            lines.push([s.twoMode === 'sep' ? 'Drugi pies, osobny boks' : 'Drugi pies w tym samym boksie', '+' + zl(one)]);
            lines.push([s.twoMode === 'sep' ? 'Rabat −10% (dwa psy)' : 'Rabat −50% za drugiego psa', '−' + zl(disc)]);
            total = 2 * one - disc;
        }
        return { doby: doby, dobyText: doby + ' ' + plural(doby, 'dobę', 'doby', 'dób'), total: total, lines: lines };
    }

    // --- walidacja ---
    function phoneOk() { var d = s.phone.replace(/\D/g, ''); return d.length === 9 || (d.length === 11 && d.indexOf('48') === 0); }
    function mailOk() { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.mail.trim()); }
    function missing(view) {
        var m = [];
        if (view === 'stay' || view === 'owner') {
            if (!s.name.trim()) m.push('imię psa');
            if (!s.size) m.push('wielkość');
            if (!s.start || !s.end) m.push('termin pobytu');
            if (!s.tin) m.push('godzinę przyjazdu');
            if (!s.tout) m.push('godzinę odjazdu');
        }
        if (view === 'first' || view === 'visit') {
            if (!s.name.trim()) m.push('imię psa');
            if (!s.size) m.push('wielkość');
            if (!s.desc.trim()) m.push('opis psiaka');
            if (!s.owner.trim()) m.push('imię i nazwisko');
        }
        if (view !== 'stay') {
            if (!phoneOk()) m.push(s.phone.trim() ? 'poprawny numer telefonu (9 cyfr)' : 'numer telefonu');
            var mailNeeded = (view === 'first' || view === 'visit') && s.via === 'mail';
            if ((mailNeeded || s.mail.trim()) && !mailOk()) m.push('poprawny e-mail');
        }
        if (view === 'visit') {
            if (!s.vday) m.push('dzień wizyty');
            if (!s.vtime) m.push('godzinę');
        }
        if (view === 'owner' || view === 'visit') {
            if (!s.consent) m.push('zgodę na przetwarzanie danych');
            if (!s.policyOk) m.push('potwierdzenie polityki prywatności');
        }
        return m;
    }
    var READY = { stay: 'Wszystko gotowe. Możesz przejść dalej.', owner: 'Wszystko gotowe. Możesz zgłosić pobyt.', first: 'Wszystko gotowe. Możesz wybrać termin wizyty.', visit: 'Wszystko gotowe. Możesz zgłosić wizytę.' };

    // --- rysowanie ---
    function out(key, text) { dlg.querySelectorAll('[data-out="' + key + '"]').forEach(function (n) { n.textContent = text; }); }
    function visitWhen() { return (s.vday ? DOW[dateOf(s.vday).getDay()] + ', ' + fmt(s.vday) : '') + (s.vtime ? (s.vday ? ', ' : '') + s.vtime : ''); }
    function phoneText() { return s.phone.trim().replace(/\s+/g, '\u00a0'); }
    function accText() { return 'Box Standard' + (s.two ? (s.twoMode === 'sep' ? ', 2 psy w osobnych boksach' : ', 2 psy w jednym boksie') : '') + (s.care ? ', opieka indywidualna' : ''); }

    function drawCal(box) {
        var visit = box.dataset.cal === 'visit', now = new Date(), t = today();
        box.querySelector('.rez-cal-label').textContent = MONTHS[s.m] + ' ' + s.y;
        box.querySelector('[data-month="-1"]').disabled = s.y === now.getFullYear() && s.m === now.getMonth();
        var grid = box.querySelector('.rez-cal-days'), focused = document.activeElement && grid.contains(document.activeElement) ? document.activeElement.dataset.day : null;
        grid.textContent = '';
        for (var i = (new Date(s.y, s.m, 1).getDay() + 6) % 7; i > 0; i--) grid.appendChild(document.createElement('span'));
        for (var d = 1, n = new Date(s.y, s.m + 1, 0).getDate(); d <= n; d++) {
            var k = s.y * 10000 + (s.m + 1) * 100 + d, b = document.createElement('button');
            var edge = visit ? k === s.vday : (k === s.start || k === s.end);
            var inside = !visit && s.start && s.end && k > s.start && k < s.end;
            b.type = 'button'; b.textContent = d; b.dataset.day = k;
            b.disabled = visit ? k <= t : k < t;
            b.className = edge ? 'is-edge' : inside ? 'is-inside' : '';
            b.setAttribute('aria-pressed', edge || inside ? 'true' : 'false');
            b.setAttribute('aria-label', DOW[dateOf(k).getDay()] + ', ' + fmt(k));
            grid.appendChild(b);
            if (String(k) === focused) b.focus();
        }
    }

    function render() {
        dlg.querySelectorAll('[data-view]').forEach(function (v) { v.hidden = v.dataset.view !== s.view; });
        dlg.querySelectorAll('[data-bind]').forEach(function (el) {
            var v = s[el.dataset.bind];
            if (el.type === 'checkbox') el.checked = v;
            else if (el.type === 'radio') el.checked = el.value === v;
            else if (el.value !== v) el.value = v;
            if (el.type === 'tel') el.classList.toggle('is-bad', !!v.trim() && !phoneOk());
        });
        dlg.querySelectorAll('[data-show="two"]').forEach(function (n) { n.hidden = !s.two; });
        dlg.querySelectorAll('[data-cal]').forEach(drawCal);

        var c = cost(), range = 'Kliknij dzień przyjazdu, potem dzień odjazdu.';
        if (s.start && !s.end) range = 'Przyjazd ' + fmt(s.start) + '. Teraz wybierz dzień odjazdu.';
        if (s.start && s.end) { var dn = c ? c.doby : daysBetween(s.start, s.end); range = fmt(s.start) + ' – ' + fmt(s.end) + ' · ' + dn + ' ' + plural(dn, 'doba', 'doby', 'dób'); }
        out('range', range);
        out('name', s.name.trim()); out('owner', s.owner.trim()); out('phone', phoneText());
        out('dog', s.name.trim() + (s.size ? ' · ' + SIZE[s.size] : ''));
        out('staysum', s.name.trim() + (s.start && s.end ? ', ' + fmt(s.start).slice(0, 5) + '–' + fmt(s.end).slice(0, 5) : ''));
        out('arrive', s.start ? fmt(s.start) + ', ' + s.tin : ''); out('leave', s.end ? fmt(s.end) + ', ' + s.tout : ''); out('acc', accText());
        out('mailhint', s.via === 'mail' ? '(wymagany)' : '(opcjonalnie)');
        out('visit', visitWhen() ? 'Twój wybór: ' + visitWhen() : 'Wybierz dzień i godzinę wizyty.'); out('visitwhen', visitWhen());
        out('via', s.via === 'mail' ? 'mailowo na adres ' + s.mail.trim() : 'telefonicznie pod numerem ' + phoneText());
        if (c) {
            out('total', zl(c.total)); out('doby', c.dobyText);
            var ul = dlg.querySelector('[data-out="lines"]'); ul.textContent = '';
            c.lines.forEach(function (l) { var li = document.createElement('li'); l.forEach(function (t) { var sp = document.createElement('span'); sp.textContent = t; li.appendChild(sp); }); ul.appendChild(li); });
        }
        dlg.querySelectorAll('form[data-view]').forEach(function (f) {
            var m = missing(f.dataset.view), msg = f.querySelector('.rez-msg');
            f.querySelector('.rez-cta').disabled = m.length > 0 || sending;
            msg.textContent = sending ? 'Wysyłamy zgłoszenie…' : m.length ? 'Uzupełnij: ' + m.join(', ') + '.' : READY[f.dataset.view];
            msg.className = 'rez-msg' + (m.length ? '' : ' is-ok');
        });
    }

    function go(view) {
        s.view = view; render();
        dlg.scrollTop = 0;
        var h = dlg.querySelector('[data-view="' + view + '"] .rez-title');
        if (h) h.focus({ preventScroll: true });
    }

    // --- wysyłka do Netlify Forms ---
    function payload() {
        var p = { 'bot-field': '', imie_psa: s.name.trim(), wielkosc: SIZE[s.size], telefon: s.phone.trim(), imie_nazwisko: s.owner.trim(), email: s.mail.trim(), zgoda_rodo: 'tak, ' + new Date().toLocaleString('pl-PL') };
        if (s.view === 'owner') {
            var c = cost();
            p['form-name'] = 'zgloszenie-pobytu';
            p.subject = 'Zgłoszenie pobytu: ' + p.imie_psa + ', ' + fmt(s.start) + '–' + fmt(s.end);
            p.przyjazd = fmt(s.start) + ', ' + s.tin; p.odjazd = fmt(s.end) + ', ' + s.tout; p.liczba_dob = c.doby;
            p.orientacyjny_koszt = zl(c.total) + ' (' + accText() + ')';
            p.rozpiska_kosztu = c.lines.map(function (l) { return l.join(': '); }).join('\n');
            p.uwagi = s.note.trim();
        } else {
            p['form-name'] = 'wizyta-zapoznawcza';
            p.subject = 'Wizyta zapoznawcza: ' + p.imie_psa + ', ' + visitWhen();
            p.opis_psa = s.desc.trim(); p.termin_wizyty = visitWhen(); p.potwierdzenie = s.via === 'mail' ? 'mailowo' : 'telefonicznie';
        }
        return p;
    }
    function send(next) {
        if (sending) return;
        var body = new URLSearchParams(payload()).toString(), form = dlg.querySelector('[data-view="' + s.view + '"]');
        sending = true; render();
        fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
            .then(function (r) { if (!r.ok) throw new Error(r.status); sending = false; go(next); })
            .catch(function () {
                sending = false; render();
                var msg = form.querySelector('.rez-msg'); msg.textContent = OFFLINE; msg.className = 'rez-msg is-bad';
            });
    }

    // --- polityka prywatności: treść z podstrony ---
    function openPolicy() {
        var box = dlg.querySelector('.rez-policy');
        policyBack = s.view; go('policy');
        if (box.childElementCount) return;
        box.textContent = 'Wczytujemy treść…';
        fetch('/polityka-prywatnosci/').then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (t) {
            var src = new DOMParser().parseFromString(t, 'text/html').getElementById('polityka-tresc');
            if (!src) throw new Error('brak treści');
            box.textContent = '';
            Array.prototype.slice.call(src.children).forEach(function (n) { box.appendChild(document.importNode(n, true)); });
        }).catch(function () {
            box.innerHTML = '<p>Nie udało się wczytać treści. <a href="/polityka-prywatnosci/" target="_blank" rel="noopener">Otwórz politykę prywatności w nowej karcie</a>.</p>';
        });
    }

    // --- zdarzenia ---
    function open(sciezka) {
        if (dlg.open) return;
        document.documentElement.classList.add('rez-open');
        dlg.showModal(); go(sciezka && s.view === 'choose' ? sciezka : s.view);
    }
    dlg.addEventListener('close', function () {
        document.documentElement.classList.remove('rez-open');
        if (s.view === 'sent' || s.view === 'visitsent') s = fresh();
        if (s.view === 'policy') s.view = policyBack;
    });
    document.addEventListener('click', function (e) {
        var otw = e.target.closest('[data-rezerwacja]');
        if (!otw) return;
        e.preventDefault(); e.stopPropagation(); // przed animacją przejścia między stronami z header.njk
        open(otw.dataset.rezerwacja); // data-rezerwacja="first" lub "stay" otwiera od razu właściwą ścieżkę
    }, true);
    dlg.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-close')) dlg.close();
        else if (b.dataset.go) go(b.dataset.go);
        else if (b.hasAttribute('data-policy')) openPolicy();
        else if (b.hasAttribute('data-policy-back')) go(policyBack);
        else if (b.hasAttribute('data-policy-ok')) { s.policyOk = true; go(policyBack); }
        else if (b.dataset.month) { var d = new Date(s.y, s.m + (+b.dataset.month), 1); s.y = d.getFullYear(); s.m = d.getMonth(); render(); }
        else if (b.dataset.day) {
            var k = +b.dataset.day;
            if (b.closest('[data-cal]').dataset.cal === 'visit') s.vday = k;
            else if (!s.start || s.end || k <= s.start) { s.start = k; s.end = 0; }
            else s.end = k;
            render();
        }
    });
    function bind(e) {
        var el = e.target;
        if (!el.dataset || !el.dataset.bind) return;
        if (el.type === 'radio' && !el.checked) return;
        s[el.dataset.bind] = el.type === 'checkbox' ? el.checked : el.value;
        render();
    }
    dlg.addEventListener('input', bind);
    dlg.addEventListener('change', bind);
    dlg.addEventListener('submit', function (e) {
        e.preventDefault();
        if (missing(s.view).length) return;
        if (s.view === 'stay') go('owner');
        else if (s.view === 'first') go('visit');
        else if (s.view === 'owner') send('sent');
        else if (s.view === 'visit') send('visitsent');
    });

    s = fresh();
})();
