// Redistribui TODOS os lotes nas 4 datas dos próximos leilões (Dez 2026).
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'js', 'lots-data.js');
let content = fs.readFileSync(file, 'utf8');

const DATES = [
  { date: '01/12/2026', dm: '01/12', iso: '2026-12-01', num: 1, time: '10:00' },
  { date: '04/12/2026', dm: '04/12', iso: '2026-12-04', num: 2, time: '10:00' },
  { date: '07/12/2026', dm: '07/12', iso: '2026-12-07', num: 3, time: '10:00' },
  { date: '11/12/2026', dm: '11/12', iso: '2026-12-11', num: 4, time: '10:00' },
];

// Descobrir todos os auctionNum distintos
const auctionNums = new Set();
let m;
const re = /"auctionNum":\s*(\d+)/g;
while ((m = re.exec(content)) !== null) auctionNums.add(parseInt(m[1], 10));
const sortedNums = [...auctionNums].sort((a, b) => a - b);

// Mapear cada auctionNum para uma data (round-robin)
const NUM_TO_DATE = {};
sortedNums.forEach((num, i) => {
  NUM_TO_DATE[num] = DATES[i % DATES.length];
});

console.log(`${sortedNums.length} leilões -> ${DATES.length} datas`);

// Processar cada objeto JSON individualmente (cada {...} no array)
// Pegar o auctionNum de cada lote e reescrever todos os campos de data
const objects = [];
let lotCount = 0;

// Extrair cada objeto do array
const arrMatch = content.match(/\[(\{[\s\S]*\})\]/);
if (!arrMatch) { console.error('Array não encontrado'); process.exit(1); }

const prefix = content.slice(0, content.indexOf('['));

// Parse como JSON para manipular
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

const dist = {};
for (const lot of lots) {
  const oldNum = lot.auctionNum;
  const dest = NUM_TO_DATE[oldNum];
  if (!dest) {
    console.warn(`auctionNum ${oldNum} sem mapeamento, usando data 1`);
    const d = DATES[0];
    lot.auctionNum = d.num;
    lot.auctionDate = d.date;
    lot.auctionTime = d.time;
    lot.auction = `Leilão ${d.num} — ${d.dm}`;
    lot.endsAt = Date.parse(d.iso + 'T19:00:00Z');
    lot.ends = '+30d 6h';
    dist[d.dm] = (dist[d.dm] || 0) + 1;
    continue;
  }
  lot.auctionNum = dest.num;
  lot.auctionDate = dest.date;
  lot.auctionTime = dest.time;
  lot.auction = `Leilão ${dest.num} — ${dest.dm}`;
  lot.endsAt = Date.parse(dest.iso + 'T19:00:00Z');
  lot.ends = '+30d 6h';
  dist[dest.dm] = (dist[dest.dm] || 0) + 1;
  lotCount++;
}

// Reescrever o arquivo
const output = `window.NL_REAL_LOTS = ${JSON.stringify(lots)};\n`;
fs.writeFileSync(file, output, 'utf8');

console.log(`\nAtualizados ${lotCount} lotes.`);
console.log('Distribuição:');
for (const [dm, count] of Object.entries(dist).sort()) {
  console.log(`  ${dm}: ${count} lotes`);
}
