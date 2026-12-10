const invalid = () => { throw new Error('No pudimos confirmar las cantidades recibidas. Reintenta la consulta.'); };

export function stockSummaryFromDto(row, expectedId) {
  if (!row || typeof row.supplementId !== 'string' || !row.supplementId.trim()
      || expectedId !== undefined && row.supplementId !== expectedId
      || typeof row.name !== 'string' || !row.name.trim()
      || !Number.isSafeInteger(row.currentStock) || row.currentStock < 0) return invalid();
  return { ...row };
}

export function stockSummariesFromDto(rows) {
  if (!Array.isArray(rows)) return invalid();
  const ids = new Set();
  return rows.map(row => {
    const summary = stockSummaryFromDto(row);
    if (ids.has(summary.supplementId)) return invalid();
    ids.add(summary.supplementId);
    return summary;
  });
}
