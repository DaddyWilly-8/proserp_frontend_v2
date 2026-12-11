export const signedValue = (row) => (row.operator === '+' ? row.value : -row.value);

export const totalValue = (rows) => rows.reduce((sum, row) => sum + signedValue(row), 0);

// Added, removed and net quantity (and net value) per station, tank and product
export const summarizeAdjustments = (rows) => {
  const groups = new Map();
  rows.forEach((row) => {
    const key = `${row.station}|${row.tank}|${row.product}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        station: row.station,
        tank: row.tank,
        product: row.product,
        unit: row.unit,
        added: 0,
        removed: 0,
        netValue: 0,
      });
    }
    groups.get(key)[row.operator === '+' ? 'added' : 'removed'] += row.quantity;
    groups.get(key).netValue += signedValue(row);
  });

  return Array.from(groups.values())
    .map((group) => ({ ...group, net: group.added - group.removed }))
    .sort((a, b) => a.key.localeCompare(b.key));
};

// Totals per product - litres of different fuels are never added together
export const totalsByProduct = (rows) => {
  const products = new Map();
  rows.forEach((row) => {
    if (!products.has(row.product)) {
      products.set(row.product, { product: row.product, unit: row.unit, added: 0, removed: 0, netValue: 0 });
    }
    products.get(row.product)[row.operator === '+' ? 'added' : 'removed'] += row.quantity;
    products.get(row.product).netValue += signedValue(row);
  });

  return Array.from(products.values()).map((p) => ({ ...p, net: p.added - p.removed }));
};

export const groupByStation = (rows) => {
  const stations = new Map();
  rows.forEach((row) => {
    if (!stations.has(row.station)) stations.set(row.station, []);
    stations.get(row.station).push(row);
  });

  return Array.from(stations.entries())
    .sort(([a], [b]) => String(a).localeCompare(String(b)))
    .map(([station, items]) => ({ station, items }));
};

export const formatQuantity = (value) =>
  (value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatSigned = (value) =>
  `${value > 0 ? '+' : value < 0 ? '-' : ''}${formatQuantity(Math.abs(value))}`;
