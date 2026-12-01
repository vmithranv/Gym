import React, { useState } from 'react';
import { X, ShoppingCart, Check, Plus, RotateCcw, Share2, Copy } from 'lucide-react';
import { loadFromStorage, saveToStorage } from '../utils/storage';

const DEFAULT_GROCERY_ITEMS = [
  // Proteins & Dairy
  { id: 'g-eggs', name: 'Eggs', category: 'Proteins & Dairy', qty: '30 pcs' },
  { id: 'g-chicken', name: 'Chicken Breast', category: 'Proteins & Dairy', qty: '1.5 kg' },
  { id: 'g-fish', name: 'Fish (Ayala / Mathi)', category: 'Proteins & Dairy', qty: '1 kg' },
  { id: 'g-paneer', name: 'Paneer', category: 'Proteins & Dairy', qty: '400 g' },
  { id: 'g-soya', name: 'Soya Chunks', category: 'Proteins & Dairy', qty: '500 g' },
  { id: 'g-curd', name: 'Curd / Yogurt', category: 'Proteins & Dairy', qty: '1 L' },
  // Grains, Pulses & Carbs
  { id: 'g-puttu', name: 'Puttu Podi', category: 'Grains, Pulses & Carbs', qty: '1 kg' },
  { id: 'g-rice', name: 'Rice / Matta Rice', category: 'Grains, Pulses & Carbs', qty: '2 kg' },
  { id: 'g-idiyappam', name: 'Idiyappam Flour / Atta', category: 'Grains, Pulses & Carbs', qty: '1 kg' },
  { id: 'g-oats', name: 'Oats', category: 'Grains, Pulses & Carbs', qty: '500 g' },
  { id: 'g-sweetpotato', name: 'Sweet Potato', category: 'Grains, Pulses & Carbs', qty: '1 kg' },
  { id: 'g-kadala', name: 'Kadala (Black Chickpeas)', category: 'Grains, Pulses & Carbs', qty: '500 g' },
  { id: 'g-cherupayar', name: 'Cherupayar (Green Gram)', category: 'Grains, Pulses & Carbs', qty: '500 g' },
  // Produce & Healthy Fats
  { id: 'g-banana', name: 'Bananas', category: 'Produce & Healthy Fats', qty: '12 pcs' },
  { id: 'g-carrot', name: 'Carrots', category: 'Produce & Healthy Fats', qty: '500 g' },
  { id: 'g-cucumber', name: 'Cucumbers', category: 'Produce & Healthy Fats', qty: '500 g' },
  { id: 'g-thoran', name: 'Thoran Vegetables (Cabbage / Beans)', category: 'Produce & Healthy Fats', qty: '1 kg' },
  { id: 'g-almonds', name: 'Almonds', category: 'Produce & Healthy Fats', qty: '250 g' },
  { id: 'g-cashews', name: 'Cashews', category: 'Produce & Healthy Fats', qty: '200 g' }
];

const CATEGORIES = [
  'Proteins & Dairy',
  'Grains, Pulses & Carbs',
  'Produce & Healthy Fats'
];

export default function GroceryListModal({ isOpen, onClose }) {
  const [items, setItems] = useState(() => loadFromStorage('kerala_grocery_items', DEFAULT_GROCERY_ITEMS));
  const [checkedIds, setCheckedIds] = useState(() => loadFromStorage('kerala_grocery_checked', {}));
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState(CATEGORIES[0]);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const toggleItem = (id) => {
    const next = { ...checkedIds, [id]: !checkedIds[id] };
    setCheckedIds(next);
    saveToStorage('kerala_grocery_checked', next);
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const newItem = {
      id: `g-custom-${Date.now()}`,
      name: trimmed,
      category: customCategory,
      qty: '1x'
    };
    const next = [newItem, ...items];
    setItems(next);
    saveToStorage('kerala_grocery_items', next);
    setCustomName('');
  };

  const handleReset = () => {
    setItems(DEFAULT_GROCERY_ITEMS);
    setCheckedIds({});
    saveToStorage('kerala_grocery_items', DEFAULT_GROCERY_ITEMS);
    saveToStorage('kerala_grocery_checked', {});
  };

  const buildShareText = () => {
    const lines = ['🛒 *RepKraft Weekly Kerala Grocery List*'];
    CATEGORIES.forEach((cat) => {
      const catItems = items.filter((i) => i.category === cat);
      if (catItems.length > 0) {
        lines.push(`\n*${cat}:*`);
        catItems.forEach((i) => {
          const mark = checkedIds[i.id] ? '✅' : '⬜';
          lines.push(`${mark} ${i.name}${i.qty ? ` (${i.qty})` : ''}`);
        });
      }
    });
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(buildShareText())}`;
  const checkedCount = items.filter((i) => checkedIds[i.id]).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
      <div className="bg-white dark:bg-[#181B20] text-slate-900 dark:text-white border border-slate-200 dark:border-[#2D333B] w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-teal-700 to-blue-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="w-5 h-5" />
            <div>
              <h3 className="font-black text-sm leading-tight">Weekly Kerala Grocery List</h3>
              <p className="text-[11px] text-teal-100 font-medium">
                {checkedCount} of {items.length} items checked
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white cursor-pointer"
            aria-label="Close Grocery List"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Add Custom Item */}
        <form onSubmit={handleAddCustom} className="p-3 border-b border-slate-100 dark:border-[#2D333B] flex gap-2 bg-slate-50 dark:bg-[#20242C]">
          <input
            type="text"
            placeholder="Add custom item (e.g. Coconut Oil)..."
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#181B20] border border-slate-200 dark:border-[#2D333B] text-xs outline-none"
          />
          <select
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value)}
            className="px-2 py-2 rounded-xl bg-white dark:bg-[#181B20] border border-slate-200 dark:border-[#2D333B] text-[11px] font-bold outline-none max-w-[120px]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c.split('&')[0].trim()}</option>
            ))}
          </select>
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </form>

        {/* Scrollable Categories */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {CATEGORIES.map((cat) => {
            const catItems = items.filter((i) => i.category === cat);
            if (catItems.length === 0) return null;
            return (
              <div key={cat} className="space-y-1.5">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-teal-700 dark:text-[#A3E635]">
                  {cat}
                </h4>
                <div className="space-y-1.5">
                  {catItems.map((item) => {
                    const isChecked = Boolean(checkedIds[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                          isChecked
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50 opacity-75'
                            : 'bg-white dark:bg-[#22262E]/60 border-slate-200 dark:border-[#2D333B]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                            isChecked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}>
                            {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </span>
                          <span className={`text-xs font-bold truncate ${isChecked ? 'line-through text-slate-400' : ''}`}>
                            {item.name}
                          </span>
                        </div>
                        {item.qty && (
                          <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0">
                            {item.qty}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="p-3 border-t border-slate-100 dark:border-[#2D333B] flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#20242C]">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#181B20] border border-slate-200 dark:border-[#2D333B] text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-[#2D333B] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy'}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#20BD5A] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              <Share2 className="w-3.5 h-3.5" /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
