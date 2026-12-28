// Maile po wysłaniu formularza „Zarezerwuj pobyt”: jeden do hotelu, drugi do klienta (jeśli podał e-mail).
// Netlify uruchamia funkcję sam po zapisaniu zgłoszenia, które przeszło filtr spamu.
// Zmienne w Netlify (Project configuration → Environment variables):
//   POCZTA_HASLO  wymagane: hasło aplikacji Google do skrzynki psotelgracja@gmail.com
//   POCZTA_LOGIN, POCZTA_SERWER, POCZTA_PORT, POCZTA_ODBIORCA  opcjonalne, gdy zmieni się skrzynka
import nodemailer from 'nodemailer';

const TELEFON = '502 194 180';
const env = (k, d) => process.env[k] || d;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const linia = (t, n = 200) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
const mailOk = (m) => m.length <= 120 && /^[^@\s,;:<>"()]+@[^@\s,;:<>"()]+\.[^@\s,;:<>"()]+$/.test(m);

// Do klienta trafiają tylko sprawdzone wartości. Inaczej formularzem dałoby się rozsyłać cudzy tekst na dowolny adres.
const imie = (t) => (/^[\p{L}\p{M} '-]+$/u.test(linia(t, 60)) ? linia(t, 60) : '');
const termin = (t) => (/^(\p{L}+,? )?\d{1,2}\.\d{2}\.\d{4}(,? (o |godz\. )?\d{1,2}:\d{2})?$/u.test(linia(t)) ? linia(t) : '');
const koszt = (t) => (linia(t).match(/^[\d\s]{1,9} zł/) || [''])[0];
const WIELKOSC = ['Mały', 'Średni', 'Duży'];

const POLA = [
   ['imie_psa', 'Pies'], ['wielkosc', 'Wielkość'], ['przyjazd', 'Przyjazd'], ['odjazd', 'Odjazd'], ['liczba_dob', 'Liczba dób'],
   ['termin_wizyty', 'Termin wizyty'], ['potwierdzenie', 'Potwierdzić'], ['orientacyjny_koszt', 'Orientacyjny koszt'], ['rozpiska_kosztu', 'Rozpiska kosztu'],
   ['imie_nazwisko', 'Właściciel'], ['telefon', 'Telefon'], ['email', 'E-mail'], ['uwagi', 'Uwagi'], ['opis_psa', 'Opis psa'], ['zgoda_rodo', 'Zgoda RODO'],
];

function szablon(tytul, akapity, wiersze, stopka) {
   const text = [tytul, ...akapity, wiersze.map(([k, v]) => `${k}: ${v}`).join('\n'), ...stopka].filter(Boolean).join('\n\n');
   const p = (t) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${esc(t)}</p>`;
   const html = `<!doctype html><html lang="pl"><body style="margin:0;padding:24px 12px;background:#f4f1ea;font-family:Arial,sans-serif;color:#222">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:28px 24px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${esc(tytul)}</h1>${akapity.map(p).join('')}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:4px 0 20px">${wiersze.map(([k, v]) =>
      `<tr><td style="padding:9px 12px 9px 0;border-top:1px solid #e5e0d5;font-size:14px;color:#666;vertical-align:top;width:36%">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid #e5e0d5;font-size:16px;vertical-align:top;white-space:pre-line">${esc(v)}</td></tr>`).join('')}</table>
${stopka.map(p).join('')}</div></body></html>`;
   return { text, html };
}

export function przygotuj(d) {
   const pobyt = Boolean(d.przyjazd), wizyta = Boolean(d.termin_wizyty);
   if (!pobyt && !wizyta) return null; // inny formularz, np. kontaktowy
   const login = env('POCZTA_LOGIN', 'psotelgracja@gmail.com'), hotel = env('POCZTA_ODBIORCA', 'psotelgracja@gmail.com');
   const klient = linia(d.email, 200), od = { name: 'Psotel Gracja', address: login };

   const doHotelu = {
      from: { name: 'Formularz psotelgracja.pl', address: login }, to: hotel,
      ...(mailOk(klient) && { replyTo: klient }),
      subject: pobyt ? `Zgłoszenie pobytu: ${linia(d.imie_psa, 60)}, ${linia(d.przyjazd, 40)} – ${linia(d.odjazd, 40)}` : `Wizyta zapoznawcza: ${linia(d.imie_psa, 60)}, ${linia(d.termin_wizyty, 60)}`,
      ...szablon(pobyt ? 'Nowe zgłoszenie pobytu' : 'Nowa wizyta zapoznawcza', ['Klient czeka na odpowiedź w ciągu 24 godzin.'],
         POLA.filter(([k]) => String(d[k] || '').trim()).map(([k, n]) => [n, String(d[k]).trim().slice(0, 3000)]),
         [mailOk(klient) ? 'Klientowi wysyłamy automatyczne potwierdzenie przyjęcia zgłoszenia. Odpowiedz na tę wiadomość, żeby do niego napisać.' : 'Klient nie podał e-maila, trzeba zadzwonić.']),
   };
   if (!mailOk(klient)) return { doHotelu, doKlienta: null };

   const pies = imie(d.imie_psa);
   const wiersze = [['Pies', pies], ['Wielkość', WIELKOSC.includes(d.wielkosc) && d.wielkosc],
      ...(pobyt ? [['Przyjazd', termin(d.przyjazd)], ['Odjazd', termin(d.odjazd)], ['Orientacyjny koszt', koszt(d.orientacyjny_koszt)]] : [['Proponowana wizyta', termin(d.termin_wizyty)]]),
      ['Miejsce', 'Psotel Gracja, ul. Leśna 27, Żabieniec']].filter(([, v]) => v);
   const doKlienta = {
      from: od, to: klient, replyTo: hotel,
      headers: { 'Auto-Submitted': 'auto-replied' },
      subject: pobyt ? 'Mamy Twoje zgłoszenie pobytu – Psotel Gracja' : 'Mamy Twoje zgłoszenie wizyty – Psotel Gracja',
      ...szablon('Dziękujemy za zgłoszenie!', pobyt
         ? ['Sprawdzamy, czy mamy wolne miejsce w tym terminie. W ciągu 24 godzin damy znać, czy pobyt został zatwierdzony.', 'Ta wiadomość nie jest jeszcze potwierdzeniem rezerwacji.']
         : ['Sprawdzamy, czy ten termin wizyty jest wolny, i wkrótce go potwierdzimy.', 'Poczekaj na potwierdzenie, zanim przyjedziecie.'],
      wiersze, [`Chcesz coś zmienić? Odpowiedz na tę wiadomość albo zadzwoń: ${TELEFON}.`, 'Do zobaczenia, zespół Psotel Gracja',
         'Piszemy, bo ten adres podano w formularzu na psotelgracja.pl. Jeśli to nie Ty, zignoruj tę wiadomość.']),
   };
   return { doHotelu, doKlienta };
}

export default {
   async formSubmitted(event) {
      const maile = przygotuj(event.data || {});
      if (!maile) return;
      if (!process.env.POCZTA_HASLO) { console.error('Brak zmiennej POCZTA_HASLO: maile nie zostały wysłane, zgłoszenie jest w Netlify Forms.'); return; }
      const port = Number(env('POCZTA_PORT', '465'));
      const poczta = nodemailer.createTransport({
         host: env('POCZTA_SERWER', 'smtp.gmail.com'), port, secure: port === 465, requireTLS: port !== 465,
         auth: { user: env('POCZTA_LOGIN', 'psotelgracja@gmail.com'), pass: process.env.POCZTA_HASLO.replace(/\s/g, '') },
         connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
      });
      const wyslij = async (kto, mail) => { // jeden błąd nie blokuje drugiego maila
         if (!mail) return;
         try { await poczta.sendMail(mail); console.log(`Mail wysłany: ${kto}`); }
         catch (e) { console.error(`Mail nie wysłany (${kto}): ${e.code || ''} ${e.responseCode || ''}`); }
      };
      await Promise.all([wyslij('hotel', maile.doHotelu), wyslij('klient', maile.doKlienta)]);
   },
};
