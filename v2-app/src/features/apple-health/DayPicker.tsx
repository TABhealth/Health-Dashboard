import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Input } from '../../components/ui'
import { addDays } from '../body/analytics/prepare'
export function DayPicker({
  period,
  day,
  setSelected,
  label,
}: {
  period: { start: string; end: string }
  day: string
  setSelected: (date: string) => void
  label: string
}) {
  return (
    <div className="end-date">
      <button
        aria-label="Vorheriger Tag"
        disabled={day <= period.start}
        onClick={() => setSelected(addDays(day, -1))}
      >
        <ChevronLeft size={17} />
      </button>
      <Input
        lang="de"
        type="date"
        aria-label={label}
        className="w-auto max-w-full"
        min={period.start}
        max={period.end}
        value={day}
        onChange={(event) =>
          event.target.value &&
          event.target.value >= period.start &&
          event.target.value <= period.end &&
          setSelected(event.target.value)
        }
      />
      <button
        aria-label="Nächster Tag"
        disabled={day >= period.end}
        onClick={() => setSelected(addDays(day, 1))}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  )
}
