"use client";

import { useState } from "react";
import { Wallet, ClipboardCheck, Star, Ruler } from "lucide-react";

const ICONS = { tuition: Wallet, attendance: ClipboardCheck, evaluation: Star, more: Ruler };

/**
 * فضای کار یک کلاس: به‌جای ۶ آکاردئون تو‌در‌تو، چهار تب ثابت.
 * محتوای هر تب از سمت سرور (props) می‌آید تا منطق فرم‌ها دست‌نخورده بماند.
 * tabs: [{ key, label, badge?: { text, tone }, content }]
 */
export default function ClassWorkspace({ classId, defaultTab, tabs }) {
  const initial = tabs.some((t) => t.key === defaultTab) ? defaultTab : tabs[0]?.key;
  const [active, setActive] = useState(initial);
  const current = tabs.find((t) => t.key === active) || tabs[0];

  const tones = {
    warning: "bg-warning-100 text-warning-800",
    danger: "bg-danger-100 text-danger-800",
    success: "bg-success-100 text-success-800",
  };

  return (
    <div id={`workspace-${classId}`} className="scroll-mt-24">
      <div role="tablist" aria-label="عملیات کلاس" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-border-soft px-3 pt-2">
        {tabs.map((tab) => {
          const Icon = ICONS[tab.key] || Wallet;
          const isActive = tab.key === current.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(tab.key)}
              className={`relative flex shrink-0 items-center gap-2 rounded-t-xl px-4 py-3 text-[13px] font-bold transition-colors ${
                isActive ? "text-primary-900" : "text-text-muted hover:text-foreground"
              }`}
            >
              <Icon size={17} />
              {tab.label}
              {tab.badge && (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tones[tab.badge.tone] || tones.warning}`}>
                  {tab.badge.text}
                </span>
              )}
              {isActive && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary-800" />}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="p-4 sm:p-5">
        {current.content}
      </div>
    </div>
  );
}
