"use client";

import { Phone, TriangleAlert } from "lucide-react";
import { NATIONAL_EMERGENCY, BIHAR_HELPLINES, type Helpline } from "@/lib/helplines";
import { useT } from "@/components/i18n/LanguageProvider";

interface Props {
  /** Show the urgent banner header (use when distress is detected). */
  urgent?: boolean;
  /** Hide Bihar-specific scheme helplines (e.g. on the SOS screen). */
  nationalOnly?: boolean;
}

export default function CrisisPanel({ urgent = false, nationalOnly = false }: Props) {
  const t = useT();
  const lists: { title: string; titleHi: string; items: Helpline[] }[] = [
    { title: "Emergency", titleHi: "आपातकाल", items: NATIONAL_EMERGENCY },
  ];
  if (!nationalOnly) lists.push({ title: "Bihar Helplines", titleHi: "बिहार हेल्पलाइन", items: BIHAR_HELPLINES });

  return (
    <section
      className="rounded-[var(--radius-card)] border overflow-hidden"
      style={{
        background: urgent ? "var(--error-bg)" : "var(--surface)",
        borderColor: urgent ? "color-mix(in srgb, var(--error) 40%, transparent)" : "var(--border)",
      }}
      role={urgent ? "alert" : undefined}
    >
      {urgent && (
        <div className="px-5 py-3 flex items-start gap-3 border-b"
          style={{ borderColor: "color-mix(in srgb, var(--error) 25%, transparent)", color: "var(--error-text)" }}>
          <TriangleAlert size={20} className="shrink-0 mt-0.5" aria-hidden />
          <div>
            <p className="font-bold text-sm">{t("You are not alone — help is one call away.")}</p>
            <p className="text-xs mt-0.5 lang-hi">आप अकेले नहीं हैं — मदद एक कॉल दूर है।</p>
          </div>
        </div>
      )}

      <div className="p-5 space-y-5">
        {lists.map((list) => (
          <div key={list.title}>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-(--muted) mb-2">
              {t(list.title)} <span className="lang-hi">· {list.titleHi}</span>
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {list.items.map((h) => (
                <li key={h.number}>
                  <a
                    href={`tel:${h.number.replace(/[^\d+]/g, "")}`}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-(--border) bg-(--surface) px-3 py-2.5 hover:border-(--accent) transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-(--text) truncate">{h.name}</p>
                      <p className="text-xs text-(--muted) truncate lang-hi">{h.hi}{h.hours ? ` · ${h.hours}` : ""}</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-mono font-semibold shrink-0" style={{ color: "var(--accent)" }}>
                      <Phone size={14} aria-hidden />{h.number}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
