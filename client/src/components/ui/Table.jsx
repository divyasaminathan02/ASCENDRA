import { cn } from '@/utils/cn';

export function Table({ columns = [], data = [], keyField = 'id', emptyState = null, className = '' }) {
  if (!data.length && emptyState) {
    return emptyState;
  }

  return (
    <div
      className={cn(
        'w-full overflow-x-auto rounded-2xl border border-[#82715D]/25 dark:border-[#D5C4A1]/15 bg-[#FAF6EE] dark:bg-[#211D19]',
        className
      )}
    >
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-[#82715D]/20 dark:border-[#D5C4A1]/15 bg-[#EAE1D0]/60 dark:bg-[#302B25]/70">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#5A4D3E] dark:text-[#D5C4A1] whitespace-nowrap"
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#82715D]/15 dark:divide-[#D5C4A1]/10">
          {data.map((row, idx) => (
            <tr
              key={row[keyField] || row._id || idx}
              className="hover:bg-[#EAE1D0]/40 dark:hover:bg-[#302B25]/50 transition-colors"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className="px-4 py-3.5 text-[#211D19] dark:text-[#E9E1D3] align-middle"
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
