import { Aisle } from 'interfaces/Aisle';
import { Item } from 'interfaces/Item';
import { Market } from 'interfaces/Market';
import { ShoppingList } from 'interfaces/ShoppingList';
import { Category } from 'interfaces/Category';

const NATURAL = { numeric: true };

export interface ShoppingSection {
  title: string;
  data: Item[];
}

// Ordering only: the title shows the number as stored. An imported backup may hold a number,
// null or nothing where the type says text.
function readAisleNumber(stored: Aisle['number'] | null | undefined) {
  const text = String(stored ?? '')
    .trim()
    .toUpperCase();
  // Read before the inner spaces are dropped, so that "10 5" is 10 and not 105.
  const leading = /^[+-]?(\d+(\.\d*)?|\.\d+)/.exec(text)?.[0] ?? '';
  const rest = text.slice(leading.length).replace(/\s+/g, '');
  // Numbered aisles come first, then the other texts, then the blank ones.
  const rank = leading ? 0 : text ? 1 : 2;

  return { rank, value: Number(leading), rest };
}

function compareAisleNumbers(first: Aisle['number'], second: Aisle['number']): number {
  const a = readAisleNumber(first);
  const b = readAisleNumber(second);

  return a.rank - b.rank || a.value - b.value || a.rest.localeCompare(b.rest, undefined, NATURAL);
}

export function groupItemsForShopping(
  list: ShoppingList,
  markets: Market[],
  allItems: Item[],
  categories: Category[] = []
): ShoppingSection[] {
  const safeItemsIds = list.itemsIds || [];
  const listItems = allItems.filter((item) => safeItemsIds.includes(item.id));

  const market = markets.find((m) => m.id === list.marketId);

  if (!market) {
    const groupedByCategory = new Map<string, ShoppingSection>();
    const uncategorizedItems: Item[] = [];

    listItems.forEach((item) => {
      if (item.categoryId) {
        const category = categories.find((c) => c.id === item.categoryId);

        if (category) {
          const catKey = category.id;

          if (!groupedByCategory.has(catKey)) {
            groupedByCategory.set(catKey, {
              title: category.name,
              data: [],
            });
          }

          groupedByCategory.get(catKey)!.data.push(item);
        } else {
          uncategorizedItems.push(item);
        }
      } else {
        uncategorizedItems.push(item);
      }
    });

    const categorySections = Array.from(groupedByCategory.values()).sort((a, b) =>
      a.title.localeCompare(b.title)
    );

    categorySections.forEach((section) => {
      section.data.sort((a, b) => a.name.localeCompare(b.name));
    });

    if (uncategorizedItems.length > 0) {
      uncategorizedItems.sort((a, b) => a.name.localeCompare(b.name));
      categorySections.push({
        title: 'Other Items',
        data: uncategorizedItems,
      });
    }

    return categorySections;
  }

  const grouped = new Map<string, { aisle: Aisle; data: Item[] }>();
  const otherItems: Item[] = [];

  listItems.forEach((item) => {
    // The first location with an aisle that still exists in this market decides.
    const aisle = item.locations
      ?.filter((loc) => loc.marketId === market.id && loc.aisleId)
      .map((loc) => market.aisles?.find((a) => a.id === loc.aisleId))
      .find((found) => found !== undefined);

    if (aisle) {
      const aisleKey = aisle.id;

      if (!grouped.has(aisleKey)) {
        grouped.set(aisleKey, { aisle, data: [] });
      }

      grouped.get(aisleKey)!.data.push(item);
    } else {
      otherItems.push(item);
    }
  });

  const sections: ShoppingSection[] = Array.from(grouped.values())
    .sort((a, b) => compareAisleNumbers(a.aisle.number, b.aisle.number))
    .map(({ aisle, data }) => ({ title: `Aisle ${aisle.number} - ${aisle.name}`, data }));

  sections.forEach((section) => {
    section.data.sort((a, b) => a.name.localeCompare(b.name));
  });

  if (otherItems.length > 0) {
    otherItems.sort((a, b) => a.name.localeCompare(b.name));
    sections.push({
      title: 'Other Items',
      data: otherItems,
    });
  }

  return sections;
}
