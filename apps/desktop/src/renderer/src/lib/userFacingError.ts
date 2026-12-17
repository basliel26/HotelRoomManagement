import { translateCurrent } from '../context/LocaleContext'

export function userFacingError(error: unknown, fallback: string, context: string): string {
  console.error(`[${context}]`, error)

  const message = error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : String(error)
  const code = error && typeof error === 'object' && 'code' in error
    ? String(error.code)
    : ''
  const normalized = `${code} ${message}`.toLowerCase()

  if (code === '23505' || /unique constraint|duplicate key|already exists/.test(normalized)) {
    return translateCurrent('A record with these details already exists. Review the information and try again.')
  }
  if (/cannot delete this branch while it has rooms, room types, or rentals/.test(normalized)) {
    return translateCurrent('This branch still has rooms, room types, or reservations. Remove or reassign them before deleting the branch.')
  }
  if (/cannot delete a room type that is used by rooms/.test(normalized)) {
    return translateCurrent('This room type is assigned to rooms. Reassign or remove those rooms before deleting it.')
  }
  if (/cannot delete a room with an active rental/.test(normalized)) {
    return translateCurrent('This room has an active reservation and can’t be deleted until checkout is complete.')
  }
  if (/picked-up breakfast records cannot be removed/.test(normalized)) {
    return translateCurrent('A breakfast record that has already been picked up can’t be removed.')
  }
  if (/not configured|service is unavailable/.test(normalized)) {
    return translateCurrent('This service is unavailable right now. Contact an administrator for help.')
  }
  if (code === '23503' || /foreign key|still has .*used|cannot delete.*used|referenced by/.test(normalized)) {
    return translateCurrent('This item is still in use and can’t be removed. Remove or reassign its related records first.')
  }
  if (code === '23502' || /not-null constraint|null value/.test(normalized)) {
    return translateCurrent('Some required information is missing. Check the form and try again.')
  }
  if (/invalid login credentials|invalid email or password|email or password is incorrect/.test(normalized)) {
    return translateCurrent('The email or password is incorrect. Check your details and try again.')
  }
  if (/row-level security|permission denied|not authorized|unauthorized|\b403\b/.test(normalized)) {
    return translateCurrent('You don’t have permission to complete this action. Contact an administrator if you need access.')
  }
  if (/failed to fetch|fetch failed|network|offline|connection|\b(502|503|504)\b/.test(normalized)) {
    return translateCurrent('We couldn’t connect to the service. Check your internet connection and try again.')
  }

  return translateCurrent(fallback)
}
