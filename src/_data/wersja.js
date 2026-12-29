// Skrót zawartości stylów i skryptów. Dopisywany do ich adresów, żeby po wdrożeniu
// przeglądarka pobrała nowe pliki zamiast starych z pamięci podręcznej.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function pliki(katalog) {
  return fs.readdirSync(katalog, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((p) => (p.isDirectory() ? pliki(path.join(katalog, p.name)) : [path.join(katalog, p.name)]));
}

module.exports = () => {
  const skrot = crypto.createHash('sha256');
  for (const k of ['sass', 'js']) {
    for (const p of pliki(path.join(__dirname, '../assets', k))) skrot.update(fs.readFileSync(p));
  }
  return skrot.digest('hex').slice(0, 10);
};
