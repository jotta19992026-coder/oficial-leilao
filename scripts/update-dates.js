// Redistribui TODOS os lotes nas 4 datas dos próximos leilões (Dez 2026).
// Round-robin por categoria para equilibrar cada dia.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'js', 'lots-data.js');
const content = fs.readFileSync(file, 'utf8');

const DATES = [
  { date: '02/12/2026', dm: '02/12', iso: '2026-12-02', num: 1, time: '10:00' },
  { date: '03/12/2026', dm: '03/12', iso: '2026-12-03', num: 2, time: '10:00' },
  { date: '04/12/2026', dm: '04/12', iso: '2026-12-04', num: 3, time: '10:00' },
  { date: '07/12/2026', dm: '07/12', iso: '2026-12-07', num: 4, time: '10:00' },
];

const CAT_ORDER = ['carro', 'moto', 'pesado', 'nautico', 'imovel', 'equipamento'];

const lotsStr = content.match(/window\.NL_REAL_LOTS\s*=\s*(\[[\s\S]*\]);?\s*$/);
if (!lotsStr) { console.error('NL_REAL_LOTS não encontrado'); process.exit(1); }

let lots;
try {
  lots = JSON.parse(lotsStr[1]);
} catch (e) {
  console.error('Erro ao parsear:', e.message);
  process.exit(1);
}

console.log(`Total de lotes: ${lots.length}`);

// Agrupar por categoria
const byCat = {};
lots.forEach(l => {
  (byCat[l.cat] = byCat[l.cat] || []).push(l);
});

// Round-robin por categoria: cada lote da categoria vai para o próximo dia
const counters = {};
DATES.forEach(d => { counters[d.dm] = {}; });

for (const cat of CAT_ORDER) {
  const group = byCat[cat] || [];
  group.forEach((lot, i) => {
    const dest = DATES[i % DATES.length];
    lot.auctionNum = dest.num;
    lot.auctionDate = dest.date;
    lot.auctionTime = dest.time;
    lot.auction = `Leilão ${dest.num} — ${dest.dm}`;
    lot.endsAt = Date.parse(dest.iso + 'T19:00:00Z');
    lot.ends = '+30d 6h';
    counters[dest.dm][cat] = (counters[dest.dm][cat] || 0) + 1;
  });
}

// Reescrever o arquivo
const output = `window.NL_REAL_LOTS = ${JSON.stringify(lots)};\n`;
fs.writeFileSync(file, output, 'utf8');

console.log('\nDistribuição por dia:');
for (const d of DATES) {
  const cats = counters[d.dm];
  const total = Object.values(cats).reduce((a, b) => a + b, 0);
  const detail = Object.entries(cats).map(([c, n]) => `${c}:${n}`).join(', ');
  console.log(`  ${d.dm} (Leilão ${d.num}): ${total} lotes — ${detail}`);
}
