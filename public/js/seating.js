export function tableSeats(tables, parties) {
  const filledByTable = new Map();
  for (const { tableId, reply } of parties) {
    if (tableId && reply?.attending) {
      filledByTable.set(tableId, (filledByTable.get(tableId) ?? 0) + reply.partySize);
    }
  }
  return tables.map((table) => {
    const filled = filledByTable.get(table.id) ?? 0;
    return { ...table, filled, free: Math.max(0, table.capacity - filled), over: Math.max(0, filled - table.capacity) };
  });
}

export const isSeatingPublished = (d) => d?.seatingPublished === true;
export const TABLE_LIMITS = { name: 80, capacity: 2_147_483_647 };

const trimmedName = ({ name }) => (typeof name === 'string' ? name.trim() : '');

export function invalidTableFields(source) {
  const name = trimmedName(source);
  const { capacity } = source;
  const invalid = [];
  if (!name || [...name].length > TABLE_LIMITS.name || /\p{Cc}/u.test(name)) invalid.push('name');
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > TABLE_LIMITS.capacity) invalid.push('capacity');
  return invalid;
}

export function makeTable(source) {
  if (!source || typeof source !== 'object' || invalidTableFields(source).length) return null;
  return { name: trimmedName(source), capacity: source.capacity };
}
