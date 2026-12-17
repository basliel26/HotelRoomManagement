import { useRef } from 'react'
import type { ChangeEvent } from 'react'
import { Upload } from 'lucide-react'
import type { Rental } from '@hrm/domain'
import type { IdScanSide } from '../lib/idScans'
import { Button, Dialog, PageHeader } from './ui'

export function RentalScansDialog({
  rental,
  scanUrls,
  busy,
  onClose,
  onUpload
}: {
  rental: Rental | null
  scanUrls: Record<IdScanSide, string | null>
  busy: boolean
  onClose: () => void
  onUpload: (rental: Rental, side: IdScanSide, event: ChangeEvent<HTMLInputElement>) => void
}) {
  const fileInputs = useRef<Record<IdScanSide, HTMLInputElement | null>>({ front: null, back: null })
  if (!rental) return null

  return (
    <Dialog open onClose={onClose} label="ID scans">
      <PageHeader title="ID scans" />
      <div className="mb-4 text-sm text-brand-muted">{rental.customer_name}</div>
      {(['front', 'back'] as const).map(side => {
        const url = scanUrls[side]
        const label = side === 'front' ? 'Front' : 'Back'
        return (
          <div key={side} className="mb-4 rounded-xl border border-brand-line p-3 last:mb-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-brand-text">{label} of ID</span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => fileInputs.current[side]?.click()}
                disabled={busy}
              >
                <Upload className="mr-1.5 h-3.5 w-3.5" />{url ? 'Replace scan' : 'Upload scan'}
              </Button>
            </div>
            <input
              ref={element => { fileInputs.current[side] = element }}
              type="file"
              accept="image/*"
              onChange={event => onUpload(rental, side, event)}
              disabled={busy}
              className="hidden"
            />
            {url && (
              <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-brand-line bg-brand-panel2">
                <img src={url} alt={`${label} of ${rental.customer_name}'s ID`} className="max-h-80 w-full object-contain" />
              </a>
            )}
            {!url && <p className="rounded-lg border border-dashed border-brand-line px-3 py-6 text-center text-sm text-brand-muted">No {label.toLowerCase()} ID scan saved yet.</p>}
          </div>
        )
      })}
    </Dialog>
  )
}
