"use client";

export type ChatChartItem = {
  label: string;
  value: number;
  formattedValue?: string;
  secondaryValue?: number;
  secondaryFormattedValue?: string;
};

export type ChatChartData = {
  title: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  items: ChatChartItem[];
};

export default function ChatMiniChart({ chart }: { chart: ChatChartData }) {
  if (!chart || !Array.isArray(chart.items) || chart.items.length === 0) {
    return null;
  }

  const hasSecondary = chart.items.some(
    (item) => typeof item.secondaryValue === "number" && item.secondaryValue > 0,
  );

  const maxValue = Math.max(
    1,
    ...chart.items.flatMap((item) => [
      item.value || 0,
      item.secondaryValue || 0,
    ]),
  );

  return (
    <div className="mt-2.5 rounded-xl border border-gray-200 bg-gray-50/80 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-700">
          {chart.title}
        </p>

        {hasSecondary && (
          <div className="flex items-center gap-2.5 text-[10px] text-gray-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-[#014c24]" />
              {chart.primaryLabel || "Actual"}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-[#86c9a0]" />
              {chart.secondaryLabel || "Budget"}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {chart.items.map((item, idx) => {
          const primaryPct = Math.max(
            item.value > 0 ? 4 : 0,
            Math.round((item.value / maxValue) * 100),
          );
          const secondaryPct =
            typeof item.secondaryValue === "number" && item.secondaryValue > 0
              ? Math.max(4, Math.round((item.secondaryValue / maxValue) * 100))
              : 0;

          return (
            <div key={`${item.label}-${idx}`} className="space-y-0.5">
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="truncate font-medium text-gray-700">
                  {item.label}
                </span>
                <span className="shrink-0 tabular-nums text-gray-600">
                  {item.formattedValue ?? item.value.toLocaleString("en-NG")}
                  {hasSecondary && item.secondaryFormattedValue
                    ? ` / ${item.secondaryFormattedValue}`
                    : ""}
                </span>
              </div>

              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200/80">
                  <div
                    className="h-full rounded-full bg-[#014c24] transition-all duration-500"
                    style={{ width: `${primaryPct}%` }}
                  />
                </div>

                {hasSecondary && secondaryPct > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200/70">
                    <div
                      className="h-full rounded-full bg-[#86c9a0] transition-all duration-500"
                      style={{ width: `${secondaryPct}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
