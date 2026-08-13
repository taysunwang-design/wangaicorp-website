type DisplayField = {
  key: string;
  label: string;
};

type OfficeRecordListProps = {
  records: Record<string, unknown>[];
  fields: DisplayField[];
  emptyTitle: string;
  emptyDescription: string;
};

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function OfficeRecordList({
  records,
  fields,
  emptyTitle,
  emptyDescription
}: OfficeRecordListProps) {
  if (records.length === 0) {
    return (
      <div className="office-empty-state">
        <strong>{emptyTitle}</strong>
        <p>{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="office-live-record-list">
      {records.map((record, index) => (
        <article
          className="office-live-record-card"
          key={String(record.id || record.email || record.name || index)}
        >
          {fields.map((field, fieldIndex) => (
            <div
              className={fieldIndex === 0 ? "office-live-record-primary" : ""}
              key={field.key}
            >
              <span>{field.label}</span>
              <strong>{displayValue(record[field.key])}</strong>
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}
