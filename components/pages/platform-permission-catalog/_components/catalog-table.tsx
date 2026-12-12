import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CatalogModule, CatalogLevel } from "@/lib/permissions/types";

type CatalogTableProps = { levels: CatalogLevel[]; modules: CatalogModule[] };

// One row per module; under each level, the actions that need at least that level.
const CatalogTable = ({ levels, modules }: CatalogTableProps) => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead className="px-4">Module</TableHead>
        {levels.map((level) => (
          <TableHead key={level.code}>{level.name}</TableHead>
        ))}
      </TableRow>
    </TableHeader>
    <TableBody>
      {modules.map((mod) => (
        <TableRow key={mod.code}>
          <TableCell className="px-4 align-top font-bold">{mod.name}</TableCell>
          {levels.map((level) => (
            <TableCell
              key={level.code}
              className="max-w-60 min-w-44 align-top whitespace-normal"
            >
              {mod.levels[level.code].map((action) => action.name).join(", ") ||
                "-"}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export default CatalogTable;
