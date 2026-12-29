"use client";

import { useMemo, useState } from "react";
import { LITURGICAL_ITEMS, LITURGICAL_ITEM_CATEGORIES } from "@/lib/liturgical-items";

export function LiturgicalItemsGuide() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LITURGICAL_ITEMS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, category]);

  return (
    <section className="bg-white border border-warmgrey-border p-5 sm:p-6 space-y-5">
      <div className="border-b border-warmgrey-border pb-3 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
            Altar Server Study Reference
          </p>
          <h2 className="font-serif text-2xl font-semibold text-burgundy mt-0.5">
            Items Used at Mass &amp; Liturgies
          </h2>
          <p className="text-xs text-warmgrey mt-1">
            Objects within the Church, Sacred Vessels, Vestments, Liturgical Books &amp; Special
            Places (Compiled by Deacon Michael DeVivo).
          </p>
        </div>

        <input
          type="search"
          placeholder="Search item (e.g. Thurible, Chalice)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-warmgrey-border bg-white px-3 py-1.5 text-sm w-full sm:w-64"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider border ${
            category === "all"
              ? "bg-burgundy text-white border-burgundy"
              : "bg-ivory text-charcoal border-warmgrey-border hover:border-burgundy"
          }`}
        >
          All ({LITURGICAL_ITEMS.length})
        </button>
        {LITURGICAL_ITEM_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider border ${
              category === cat
                ? "bg-burgundy text-white border-burgundy"
                : "bg-ivory text-charcoal border-warmgrey-border hover:border-burgundy"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="editorial-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Purpose &amp; Meaning</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={3} className="text-sm text-warmgrey text-center py-6">
                  No matching liturgical items found.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={`${item.category}-${item.name}`}>
                  <td className="font-medium text-sm text-burgundy whitespace-nowrap">
                    {item.name}
                  </td>
                  <td className="text-xs uppercase text-warmgrey whitespace-nowrap">
                    {item.category}
                  </td>
                  <td className="text-sm text-charcoal/90 leading-relaxed">{item.description}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
