import type { Filters } from '../store';

interface FilterBarProps {
  filters: Filters;
  onFilterChange: (key: keyof Filters, value: string) => void;
  categories: string[];
  clients: string[];
  projects: string[];
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-text-muted uppercase tracking-wider">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-bg-surface-2 border border-border rounded px-2 py-1 text-sm text-text-primary font-mono outline-none focus:border-accent cursor-pointer"
      >
        <option value="all">All</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FilterBar({
  filters,
  onFilterChange,
  categories,
  clients,
  projects,
}: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-4 mb-4">
      <Select
        label="Category"
        value={filters.category}
        options={categories}
        onChange={(v) => onFilterChange('category', v)}
      />
      <Select
        label="Client"
        value={filters.client}
        options={clients}
        onChange={(v) => onFilterChange('client', v)}
      />
      {projects.length > 0 && (
        <Select
          label="Project"
          value={filters.project}
          options={projects}
          onChange={(v) => onFilterChange('project', v)}
        />
      )}
    </div>
  );
}
