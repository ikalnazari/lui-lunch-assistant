import { parseOrderItemsFromText } from './order-parser.js';

const MAX_ORDER_ITEMS = 20;
const REMOVE_COMMAND_PATTERN =
  /^(?:tolong\s+)?(?:hapus|hapuskan|buang)\s+(.+)$/i;
const REMOVE_COMMAND_PREFIX = /^(?:tolong\s+)?(?:hapus|hapuskan|buang)(?:\s|$)/i;
const REMOVE_SPLIT_PATTERN =
  /\s*(?:[,&+]|\s+(?:dan|sama|serta)\s+)\s*/i;

export function normalizeMenuName(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMenuCandidates(items, targetMenu) {
  const target = normalizeMenuName(targetMenu);
  if (!target) return [];

  const paddedTarget = ` ${target} `;
  const scored = items
    .map((item, index) => {
      const normalized = normalizeMenuName(item.menu);
      if (!normalized) return null;

      if (normalized === target) {
        return { index, score: 1000 + normalized.length };
      }

      const padded = ` ${normalized} `;

      if (
        padded.includes(paddedTarget) ||
        paddedTarget.includes(padded)
      ) {
        return {
          index,
          score: Math.min(normalized.length, target.length)
        };
      }

      return null;
    })
    .filter(Boolean);

  if (!scored.length) return [];

  const bestScore = Math.max(...scored.map(candidate => candidate.score));
  return scored
    .filter(candidate => candidate.score === bestScore)
    .map(candidate => candidate.index);
}

export function parseOrderEditText(text) {
  const segments = String(text || '')
    .replace(/\r\n/g, '\n')
    .split(/[\n;]+/)
    .map(segment => segment.trim())
    .filter(Boolean);

  if (!segments.length) {
    throw new Error('Pesanan masih kosong.');
  }

  const operations = [];

  for (const segment of segments) {
    if (REMOVE_COMMAND_PREFIX.test(segment)) {
      const match = segment.match(REMOVE_COMMAND_PATTERN);
      const names = match
        ? match[1]
            .split(REMOVE_SPLIT_PATTERN)
            .map(name => name.trim().replace(/[.!?]+$/, '').trim())
            .filter(Boolean)
        : [];

      if (!names.length) {
        throw new Error(
          'Tulis nama menu yang mau dihapus, contoh: HAPUS es teh'
        );
      }

      for (const menu of names) {
        operations.push({ type: 'remove', menu });
      }
      continue;
    }

    const parsedItems = parseOrderItemsFromText(segment, {
      includeMeta: true
    });

    for (const item of parsedItems) {
      operations.push({ type: 'edit', ...item });
    }
  }

  return operations;
}

export function applyOrderEdits(existingItems, operations) {
  const items = existingItems.map(item => ({
    menu: item.menu,
    qty: item.qty,
    catatan: item.catatan || ''
  }));
  const changes = [];

  function resolveMenuItem(targetMenu) {
    const matches = findMenuCandidates(items, targetMenu);

    if (matches.length > 1) {
      const names = matches.map(index => items[index].menu).join(', ');
      throw new Error(
        `Menu "${targetMenu}" cocok dengan lebih dari satu menu: ${names}. Tulis nama menu yang lebih spesifik.`
      );
    }

    return matches.length === 1 ? matches[0] : -1;
  }

  for (const operation of operations) {
    if (operation.type === 'remove') {
      const index = resolveMenuItem(operation.menu);

      if (index < 0) {
        throw new Error(
          `Menu "${operation.menu}" tidak ditemukan di pesanan.`
        );
      }

      if (items.length === 1) {
        throw new Error(
          'Pesanan tidak boleh kosong. Ketik BATAL untuk membatalkan.'
        );
      }

      const [removed] = items.splice(index, 1);
      changes.push({ type: 'remove', before: { ...removed } });
      continue;
    }

    const index = resolveMenuItem(operation.menu);

    if (index < 0) {
      if (items.length >= MAX_ORDER_ITEMS) {
        throw new Error('Maksimal 20 item dalam satu pesanan.');
      }

      const added = {
        menu: operation.menu,
        qty: operation.qty,
        catatan: operation.catatan || ''
      };
      items.push(added);
      changes.push({ type: 'add', after: { ...added } });
      continue;
    }

    const before = { ...items[index] };
    const next = {
      menu: operation.menu,
      qty: operation.qtyExplicit ? operation.qty : before.qty,
      catatan: operation.noteProvided
        ? operation.catatan || ''
        : before.catatan
    };

    if (
      before.menu === next.menu &&
      before.qty === next.qty &&
      before.catatan === next.catatan
    ) {
      continue;
    }

    items[index] = next;
    changes.push({
      type: 'update',
      before,
      after: { ...next }
    });
  }

  return { items, changes };
}

export function formatOrderChanges(changes) {
  return changes
    .map(change => {
      if (change.type === 'add') {
        return `• Tambah: ${change.after.menu} (${change.after.qty}x)`;
      }

      if (change.type === 'remove') {
        return `• Hapus: ${change.before.menu} (${change.before.qty}x)`;
      }

      const { before, after } = change;
      const parts = [];

      if (before.menu !== after.menu) {
        parts.push(`${before.menu} → ${after.menu}`);
      } else {
        parts.push(after.menu);
      }

      if (before.qty !== after.qty) {
        parts.push(`jumlah ${before.qty}x → ${after.qty}x`);
      }

      if (before.catatan !== after.catatan) {
        parts.push(
          after.catatan
            ? `catatan: ${after.catatan}`
            : 'catatan dihapus'
        );
      }

      return `• ${parts.join(' — ')}`;
    })
    .join('\n');
}
