import {
  BLOCK_STATUS_LABELS,
  type BlockStatus,
} from "@/lib/supervision";

const OPTIONS: { value: BlockStatus; className: string }[] = [
  {
    value: "OK",
    className:
      "data-[on=true]:bg-good data-[on=true]:text-white data-[on=true]:border-good border-bg-soft text-text-soft",
  },
  {
    value: "ATENCAO",
    className:
      "data-[on=true]:bg-attention data-[on=true]:text-white data-[on=true]:border-attention border-bg-soft text-text-soft",
  },
  {
    value: "NA",
    className:
      "data-[on=true]:bg-navy data-[on=true]:text-white data-[on=true]:border-navy border-bg-soft text-text-soft",
  },
];

export default function StatusPills({
  value,
  onChange,
  disabled,
  compact,
}: {
  value: BlockStatus | "";
  onChange?: (next: BlockStatus) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-wrap gap-1.5 ${compact ? "" : "w-full"}`}>
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          disabled={disabled}
          data-on={value === opt.value}
          onClick={() => onChange?.(opt.value)}
          className={`flex-1 min-w-[5.5rem] px-3 ${
            compact ? "py-1.5 text-xs" : "py-2.5 text-sm"
          } rounded-xl border font-semibold transition-all duration-200 ease-out disabled:opacity-70 ${opt.className}`}
        >
          {BLOCK_STATUS_LABELS[opt.value]}
        </button>
      ))}
    </div>
  );
}
