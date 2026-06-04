import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface Column<T> {
  /** stable key for the column */
  key: string;
  header: React.ReactNode;
  align?: "left" | "right" | "center";
  /** cell renderer */
  cell: (row: T, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
}

/**
 * Generic, compact data table matching the design's table pattern: 11px
 * uppercase header cells, hover rows, optional per-row tinting (e.g. the
 * pending/expected block), and an empty state. The node caps lists at 100
 * rows/page (MAX_API_RECORDS) — pagination is built around that.
 *
 * Server-component friendly: columns carry render functions, so it can be used
 * directly inside RSC pages. Client-side sorting is a Phase-1 enhancement.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  rowClassName,
  empty = "No records",
  className,
}: {
  columns: Column<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => string;
  rowClassName?: (row: T, index: number) => string | undefined;
  empty?: React.ReactNode;
  className?: string;
}) {
  const alignClass = (a?: Column<T>["align"]) =>
    a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left";

  return (
    <Table className={className}>
      <TableHeader>
        <TableRow className="hover:bg-transparent border-line">
          {columns.map((c) => (
            <TableHead
              key={c.key}
              className={cn(
                "h-auto py-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-text-low",
                alignClass(c.align),
                c.headerClassName,
              )}
            >
              {c.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell
              colSpan={columns.length}
              className="py-8 text-center text-sm text-text-low"
            >
              {empty}
            </TableCell>
          </TableRow>
        ) : (
          rows.map((row, i) => (
            <TableRow
              key={getRowKey(row, i)}
              className={cn(
                "border-line hover:bg-raised",
                rowClassName?.(row, i),
              )}
            >
              {columns.map((c) => (
                <TableCell
                  key={c.key}
                  className={cn("py-2.5", alignClass(c.align), c.className)}
                >
                  {c.cell(row, i)}
                </TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
