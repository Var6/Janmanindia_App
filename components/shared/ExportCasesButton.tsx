"use client";

import { Download } from "lucide-react";
import Button from "@/components/ui/Button";
import { downloadCsv } from "@/lib/csv";
import { useT } from "@/components/i18n/LanguageProvider";

/** Generic "download as Excel" (CSV) button. Server pages pass already-shaped
 *  rows; the click builds a UTF-8 BOM CSV that Excel opens with Hindi intact. */
export default function ExportCasesButton({
  filename, headers, rows, label,
}: {
  filename: string;
  headers: string[];
  rows: (string | number)[][];
  label?: string;
}) {
  const t = useT();
  return (
    <Button variant="outline" size="sm" leftIcon={<Download size={14} aria-hidden />}
      onClick={() => downloadCsv(`${filename}-${rows.length}`, headers, rows)}
      disabled={rows.length === 0} title={t("Export to Excel")}>
      {label ?? t("Excel")}
    </Button>
  );
}
