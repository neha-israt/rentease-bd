import { Select } from "@/components/ui/input";
import { buttonClasses } from "@/components/ui/button-classes";
import Link from "next/link";

export type FilterOption = { value: string; label: string };

export function LandlordFilters({
  basePath,
  month,
  monthOptions,
  propertyId,
  propertyOptions,
  status,
  statusOptions,
  showStatus = true,
  showMonth = true,
  showProperty = true,
  allowAllMonths = false,
  search,
  searchPlaceholder = "Search…",
  extra,
}: {
  basePath: string;
  month?: string;
  monthOptions?: FilterOption[];
  propertyId?: string;
  propertyOptions?: FilterOption[];
  status?: string;
  statusOptions?: FilterOption[];
  showStatus?: boolean;
  showMonth?: boolean;
  showProperty?: boolean;
  allowAllMonths?: boolean;
  search?: string;
  searchPlaceholder?: string;
  extra?: React.ReactNode;
}) {
  return (
    <form method="get" action={basePath} className="flex flex-wrap items-end gap-2">
      {showMonth && monthOptions ? (
        <div>
          <label htmlFor="filter-month" className="mb-1 block text-xs font-medium text-navy-500">
            Month
          </label>
          <Select id="filter-month" name="month" defaultValue={month} className="h-9 min-w-[150px] text-xs">
            {allowAllMonths ? <option value="">All months</option> : null}
            {monthOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      {showProperty && propertyOptions ? (
        <div>
          <label htmlFor="filter-property" className="mb-1 block text-xs font-medium text-navy-500">
            Property
          </label>
          <Select id="filter-property" name="property" defaultValue={propertyId ?? ""} className="h-9 min-w-[160px] text-xs">
            <option value="">All properties</option>
            {propertyOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      {showStatus && statusOptions ? (
        <div>
          <label htmlFor="filter-status" className="mb-1 block text-xs font-medium text-navy-500">
            Status
          </label>
          <Select id="filter-status" name="status" defaultValue={status ?? ""} className="h-9 min-w-[140px] text-xs">
            <option value="">All statuses</option>
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      {search !== undefined ? (
        <div>
          <label htmlFor="filter-search" className="mb-1 block text-xs font-medium text-navy-500">
            Search
          </label>
          <input
            id="filter-search"
            name="search"
            defaultValue={search}
            placeholder={searchPlaceholder}
            className="field-input h-9 min-w-[170px] text-xs"
          />
        </div>
      ) : null}
      {extra}
      <button type="submit" className={buttonClasses({ variant: "outline", size: "sm" })}>
        Apply filters
      </button>
      <Link href={basePath} className="pb-2 text-xs text-navy-400 hover:text-navy-700">
        Reset
      </Link>
    </form>
  );
}
