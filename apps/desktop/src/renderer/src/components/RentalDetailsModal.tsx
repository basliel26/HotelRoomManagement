import { useEffect, useState } from 'react'
import { getIdScanUrl } from '../lib/idScans'
import { Badge, Button, Modal } from './ui'
import { userFacingError } from '../lib/userFacingError'
import { useLocale } from '../context/LocaleContext'
import type { Rental } from '@hrm/domain'

type ScanState = {
  rentalId: string | null
  front: string | null
  back: string | null
  loading: boolean
  error: string
}

function display(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  const text = String(value)
  return /^\d{4}-\d{2}-\d{2}[T ]/.test(text) ? text.replace('T', ' ').slice(0, 19) : text
}

export function RentalDetailsModal({
  rental,
  roomNumber,
  onClose,
  onViewIdScans
}: {
  rental: Rental | null
  roomNumber?: string
  onClose: () => void
  onViewIdScans?: () => void
}) {
  const { t } = useLocale()
  const rentalId = rental?.id
  const frontScanPath = rental?.customer_id_scan_front
  const backScanPath = rental?.customer_id_scan_back
  const [scanState, setScanState] = useState<ScanState>({
    rentalId: null,
    front: null,
    back: null,
    loading: false,
    error: ''
  })

  useEffect(() => {
    if (!rentalId) {
      setScanState({ rentalId: null, front: null, back: null, loading: false, error: '' })
      return
    }
    let active = true
    setScanState({ rentalId, front: null, back: null, loading: true, error: '' })
    Promise.all([
      getIdScanUrl(frontScanPath),
      getIdScanUrl(backScanPath)
    ]).then(([front, back]) => {
      if (active) setScanState({ rentalId, front, back, loading: false, error: '' })
    }).catch(error => {
      if (active) setScanState({
        rentalId,
        front: null,
        back: null,
        loading: false,
        error: userFacingError(error, 'Could not load these ID scans. Check your connection and try again.', 'Load rental ID scans')
      })
    })
    return () => { active = false }
  }, [rentalId, frontScanPath, backScanPath])

  const fields: Array<[string, string]> = rental ? [
    [t('Guest'), display(rental.customer_name)],
    [t('Phone'), display(rental.customer_phone)],
    [t('ID number'), display(rental.customer_id_number)],
    [t('Room'), roomNumber ? t('Room {number}', { number: roomNumber }) : '—'],
    [t('Check-in'), display(rental.check_in)],
    [t('Expected checkout'), display(rental.expected_check_out)],
    [t('Actual checkout'), display(rental.actual_check_out)],
    [t('Daily rate'), `ETB ${Number(rental.daily_rate || 0).toFixed(2)}`],
    [t('Room total'), `ETB ${Number(rental.total_amount || 0).toFixed(2)}`],
    [t('Payment method'), t(rental.payment_method)],
    [t('Notes'), display(rental.notes)]
  ] : []

  return (
    <Modal open={!!rental} onClose={onClose} title={t('Rental details')} description={rental?.customer_name || ''} size="md">
      {rental && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-brand-muted">{t('Reservation status')}</span>
            <Badge variant={rental.status === 'active' ? 'success' : rental.status === 'cancelled' ? 'danger' : 'default'}>{t(rental.status)}</Badge>
          </div>
          <div className="divide-y divide-brand-line border-y border-brand-line">
            {fields.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[8rem_1fr] gap-3 py-2.5 text-sm">
                <span className="text-brand-muted">{label}</span>
                <span className="break-words font-medium text-brand-text">{value}</span>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-brand-text">{t('ID documents')}</h3>
            {scanState.rentalId !== rental.id || scanState.loading ? (
              <p className="text-sm text-brand-muted">{t('Loading ID scans…')}</p>
            ) : scanState.error ? (
              <p role="alert" className="text-sm text-brand-danger">{t('Could not load ID scans: {error}', { error: scanState.error })}</p>
            ) : (
              ([
                ['Front', rental.customer_id_scan_front, scanState.front],
                ['Back', rental.customer_id_scan_back, scanState.back]
              ] as const).map(([label, path, url]) => (
                <div key={label} className="rounded-lg border border-brand-line p-3">
                  <p className="mb-2 text-xs font-medium text-brand-muted">{t('{side} of ID', { side: t(label) })}</p>
                  {url ? (
                    <img src={url} alt={t('{side} of {guest}’s ID', { side: t(label), guest: rental.customer_name })} className="max-h-64 w-full rounded-lg bg-brand-panel2 object-contain" />
                  ) : (
                    <p className="py-3 text-center text-xs text-brand-muted">
                      {t(path ? 'Saved scan is unavailable offline or could not be loaded.' : 'No scan saved.')}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
          {onViewIdScans && (
            <div className="flex justify-end">
              <Button variant="secondary" onClick={onViewIdScans}>{t('View ID scans')}</Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
