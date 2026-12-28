// Strona główna: menu na telefonie, zakładki i galeria.
(function () {
    var burger = document.querySelector('.hm-burger'), root = document.documentElement;
    function menu(open) {
        root.classList.toggle('hm-menu-open', open);
        burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        burger.setAttribute('aria-label', open ? 'Zamknij menu' : 'Menu');
    }
    burger.addEventListener('click', function () { menu(!root.classList.contains('hm-menu-open')); });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && root.classList.contains('hm-menu-open')) { menu(false); burger.focus(); }
    });
    window.matchMedia('(min-width: 1061px)').addEventListener('change', function (e) { if (e.matches) menu(false); });

    // Usługi i tematy pytań: przycisk pokazuje blok o id z data-cel
    document.querySelectorAll('[data-przelacznik]').forEach(function (grupa) {
        var przyciski = grupa.querySelectorAll('button');
        grupa.addEventListener('click', function (e) {
            var b = e.target.closest('button');
            if (!b) return;
            przyciski.forEach(function (p) {
                p.setAttribute('aria-pressed', p === b ? 'true' : 'false');
                document.getElementById(p.dataset.cel).hidden = p !== b;
            });
        });
    });

    var duze = document.getElementById('hm-duze'), miniatury = document.querySelectorAll('.hm-miniatury button');
    miniatury.forEach(function (m) {
        m.addEventListener('click', function () {
            miniatury.forEach(function (x) { x.setAttribute('aria-pressed', x === m ? 'true' : 'false'); });
            duze.src = m.dataset.foto; duze.alt = m.dataset.alt;
        });
    });
})();
