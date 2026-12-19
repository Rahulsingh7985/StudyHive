import { STATUS_META } from "../../utils/exams";

export default function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.upcoming;
  return (
    <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full border ${meta.cls}`}>
      {meta.label}
    </span>
  );
}
