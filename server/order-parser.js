const MAX_ORDER_ITEMS = 20;
const MAX_MENU_LENGTH = 120;
const MAX_NOTE_LENGTH = 120;
const MIN_QTY = 1;
const MAX_QTY = 10;

const ITEM_SEPARATOR_PATTERN =
  /\s*(?:[,&+]|\s+(?:dan|sama|serta|plus|tambah)\s+)\s*/i;
const QUANTITY_TOKEN_PATTERN =
  /(?:^|\s)(?:(\d{1,3})\s*(?:x|porsi|buah|gelas|botol)?|x\s*(\d{1,3}))(?=\s|$)/gi;

function stripLeadingPhrases(text) {
  let result = text.trim();
  const patterns = [
    /^(?:tolong|boleh|bisa)\s+/i,
    /^(?:saya|aku)\s+(?:mau|ingin|pengen|pingin)\s+(?:pesan\s+|order\s+)?/i,
    /^(?:mau|ingin|pengen|pingin)\s+(?:pesan\s+|order\s+)?/i,
    /^(?:saya|aku)\s+(?:pesan|order)\s+/i,
    /^(?:pesan|order)\s+/i
  ];

  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of patterns) {
      if (!pattern.test(result)) continue;
      result = result.replace(pattern, '').trim();
      changed = true;
    }
  }

  return result;
}

function stripListPrefix(segment) {
  return segment.replace(/^\s*(?:\d{1,2}[.)]|[-*•])\s+/, '').trim();
}

function extractQuantity(main) {
  let match = main.match(
    /^(.*?)\s+(\d{1,3})\s*(?:x|porsi|buah|gelas|botol)?$/i
  );

  if (match && match[1].trim()) {
    return { menu: match[1].trim(), qtyText: match[2] };
  }

  match = main.match(/^(.*?)\s+x\s*(\d{1,3})$/i);

  if (match && match[1].trim()) {
    return { menu: match[1].trim(), qtyText: match[2] };
  }

  match = main.match(/^(\d{1,3})(?:\s*(?:x|porsi))?\s+(.+)$/i);

  if (match) {
    return { menu: match[2].trim(), qtyText: match[1] };
  }

  return { menu: main, qtyText: null };
}

function collectQuantityTokens(main) {
  return [...main.matchAll(QUANTITY_TOKEN_PATTERN)];
}

function segmentByQuantityTokens(main, tokens) {
  const result = [];
  let cursor = 0;

  for (const token of tokens) {
    const leadingSpace = /^\s/.test(token[0]) ? 1 : 0;
    const quantityStart = token.index + leadingSpace;
    const menu = main.slice(cursor, quantityStart).trim();
    const qtyText = token[1] || token[2];

    if (!menu) {
      throw new Error('Nama menu kosong.');
    }

    result.push({ menu, qtyText });
    cursor = token.index + token[0].length;
  }

  const remainder = main.slice(cursor).trim();

  if (remainder) {
    result.push({ menu: remainder, qtyText: null });
  }

  return result;
}

function splitPartIntoRawItems(main) {
  const tokens = collectQuantityTokens(main);

  if (tokens.length > 1) {
    return segmentByQuantityTokens(main, tokens);
  }

  const extracted = extractQuantity(main);

  if (extracted.qtyText !== null) {
    return [extracted];
  }

  if (tokens.length === 1) {
    return segmentByQuantityTokens(main, tokens);
  }

  return [extracted];
}

export function parseOrderItemsFromText(text, options = {}) {
  const includeMeta = Boolean(options && options.includeMeta);
  const normalized = stripLeadingPhrases(
    String(text || '').replace(/\r\n/g, '\n')
  );

  const segments = normalized
    .split(/[\n;]+/)
    .map(segment => segment.trim())
    .filter(Boolean);

  if (!segments.length) {
    throw new Error('Pesanan masih kosong.');
  }

  const items = [];

  for (const segment of segments) {
    const cleanedSegment = stripListPrefix(segment);
    const noteParts = cleanedSegment.split('|');
    const noteProvided = noteParts.length > 1;
    const head = noteParts[0].trim();
    const catatan = noteParts
      .slice(1)
      .join('|')
      .trim()
      .slice(0, MAX_NOTE_LENGTH);

    if (!head) {
      throw new Error('Nama menu kosong.');
    }

    const parts = head
      .split(ITEM_SEPARATOR_PATTERN)
      .map(part => part.trim().replace(/[.!?]+$/, '').trim())
      .filter(Boolean);

    if (!parts.length) {
      throw new Error(`Nama menu kosong pada: ${segment}`);
    }

    for (const part of parts) {
      if (/^\d{1,3}\s*(?:x|porsi)?$/i.test(part)) {
        throw new Error(`Nama menu kosong pada: ${segment}`);
      }

      let rawItems;

      try {
        rawItems = splitPartIntoRawItems(part);
      } catch (error) {
        throw new Error(`Nama menu kosong pada: ${segment}`);
      }

      for (const rawItem of rawItems) {
        const menu = rawItem.menu.trim();
        const qty =
          rawItem.qtyText === null ? 1 : Number(rawItem.qtyText);

        if (!menu) {
          throw new Error(`Nama menu kosong pada: ${segment}`);
        }

        if (menu.length > MAX_MENU_LENGTH) {
          throw new Error('Nama menu terlalu panjang (maks 120 karakter).');
        }

        if (!Number.isInteger(qty) || qty < MIN_QTY || qty > MAX_QTY) {
          throw new Error(
            `Jumlah harus ${MIN_QTY} sampai ${MAX_QTY} pada: ${segment}`
          );
        }

        const item = { menu, qty, catatan };

        if (includeMeta) {
          item.qtyExplicit = rawItem.qtyText !== null;
          item.noteProvided = noteProvided;
        }

        items.push(item);

        if (items.length > MAX_ORDER_ITEMS) {
          throw new Error('Maksimal 20 item dalam satu pesan.');
        }
      }
    }
  }

  if (!items.length) {
    throw new Error('Tidak ada item pesanan.');
  }

  return items;
}
