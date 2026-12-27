import { useLanguage } from "@/hooks/use-language";
import { CARRIERS, WILAYAS } from "@/lib/coddz";
import { hasActiveFilters, type OrderFilterView, type OrderFilters } from "@/lib/order-filters";
import { filterButtonClass, filterFieldClass } from "./field-classes";

export function OrdersFilters({
  filters,
  search,
  views,
  activeView,
  viewName,
  onPatch,
  onClearAll,
  onViewNameChange,
  onApplyView,
  onSaveView,
  onDeleteView,
}: {
  filters: OrderFilters;
  search: string;
  views: OrderFilterView[];
  activeView: string;
  viewName: string;
  onPatch: (patch: Partial<OrderFilters>) => void;
  onClearAll: () => void;
  onViewNameChange: (value: string) => void;
  onApplyView: (view: OrderFilterView) => void;
  onSaveView: () => void;
  onDeleteView: () => void;
}) {
  const { t, lang } = useLanguage();
  return (
    <div
      className="flex flex-wrap items-end gap-gutter-sm"
      role="group"
      aria-label={t.orders.filtersLabel}
    >
      <label className="flex flex-col gap-1">
        <span className="font-body text-label-sm text-on-surface-variant">{t.orders.carrier}</span>
        <select
          value={filters.carrier}
          onChange={(event) => onPatch({ carrier: event.target.value })}
          aria-label={t.orders.carrier}
          className={filterFieldClass}
        >
          <option value="">{t.orders.allCarriers}</option>
          {CARRIERS.map((carrier) => (
            <option key={carrier} value={carrier}>
              {carrier}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-body text-label-sm text-on-surface-variant">{t.orders.wilaya}</span>
        <select
          value={filters.wilaya}
          onChange={(event) => onPatch({ wilaya: event.target.value })}
          aria-label={t.orders.wilaya}
          className={filterFieldClass}
        >
          <option value="">{t.orders.allWilayas}</option>
          {WILAYAS.map((wilaya) => (
            <option key={wilaya.code} value={wilaya.code}>
              {wilaya.code} - {lang === "ar" ? wilaya.ar : wilaya.latin}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-body text-label-sm text-on-surface-variant">{t.orders.dateFrom}</span>
        <input
          type="date"
          value={filters.from}
          onChange={(event) => onPatch({ from: event.target.value })}
          aria-label={t.orders.dateFrom}
          className={filterFieldClass}
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-body text-label-sm text-on-surface-variant">{t.orders.dateTo}</span>
        <input
          type="date"
          value={filters.to}
          onChange={(event) => onPatch({ to: event.target.value })}
          aria-label={t.orders.dateTo}
          className={filterFieldClass}
        />
      </label>

      {(hasActiveFilters(filters) || Boolean(search)) && (
        <button type="button" onClick={onClearAll} className={filterButtonClass}>
          <span className="material-symbols-outlined text-[16px]">filter_alt_off</span>
          {t.orders.clearFilters}
        </button>
      )}

      <div className="flex w-full flex-wrap items-end gap-2 sm:ms-auto sm:w-auto">
        <label className="flex min-w-0 flex-auto flex-col gap-1 sm:flex-none">
          <span className="sr-only">{t.orders.viewsLabel}</span>
          <select
            value={activeView}
            onChange={(event) => {
              const view = views.find((item) => item.name === event.target.value);
              if (view) onApplyView(view);
            }}
            aria-label={t.orders.viewsLabel}
            className={`${filterFieldClass} w-full sm:w-auto`}
          >
            <option value="">{t.orders.viewsLabel}</option>
            {views.map((view) => (
              <option key={view.name} value={view.name}>
                {view.name}
              </option>
            ))}
          </select>
        </label>

        <input
          type="text"
          value={viewName}
          onChange={(event) => onViewNameChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onSaveView();
            }
          }}
          placeholder={t.orders.viewNamePlaceholder}
          aria-label={t.orders.viewNamePlaceholder}
          className={`${filterFieldClass} w-full sm:w-40`}
        />

        <button
          type="button"
          onClick={onSaveView}
          disabled={!viewName.trim()}
          className={filterButtonClass}
        >
          <span className="material-symbols-outlined text-[16px]">bookmark_add</span>
          {t.orders.saveView}
        </button>

        <button
          type="button"
          onClick={onDeleteView}
          disabled={!activeView}
          aria-label={t.orders.deleteView}
          title={t.orders.deleteView}
          className={`${filterButtonClass} px-2.5`}
        >
          <span className="material-symbols-outlined text-[16px]">delete</span>
        </button>
      </div>
    </div>
  );
}
