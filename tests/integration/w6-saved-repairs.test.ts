import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { getTestPayload } from '../setup/payload'
import { createBooking } from '../../src/tasks/book-slot/createBooking'

it('saves two selected repairs and lists the booking on each repair', async () => {
  const p = await getTestPayload()
  const clinic = await p.create({
    collection: 'clinics',
    data: {
      name: 'Test clinic',
      slug: 'test-w6',
      day: 'Saturday',
      startTime: '15:00',
      endTime: '17:00',
      summary: 'Test',
    },
  })
  const slot = await p.create({
    collection: 'timeSlots',
    data: {
      clinic: clinic.id,
      startsAt: new Date(Date.now() + 604800000).toISOString(),
      places: 2,
    },
  })
  const data = new FormData()
  for (const [k, v] of Object.entries({
    clinic: clinic.slug,
    timeSlot: String(slot.id),
    requestId: randomUUID(),
    name: 'Test Rider',
    email: 'rider@example.test',
  }))
    data.set(k, v)
  const ids = []
  for (const name of ['Brake check', 'Gear check']) {
    const repair = await p.create({ collection: 'repairs', data: { name, price: 5 } })
    ids.push(repair.id)
    data.append('repairs', String(repair.id))
  }
  expect((await createBooking(data, { payload: p, ip: '192.0.2.1', now: new Date() })).ok).toBe(
    true,
  )
  const [booking] = (
    await p.find({
      collection: 'bookings',
      where: { requestId: { equals: data.get('requestId') } },
      depth: 0,
    })
  ).docs
  expect(booking.repairs).toEqual(ids)
  for (const id of ids) {
    const repair = await p.findByID({ collection: 'repairs', id, depth: 0 })
    expect(repair.bookings?.docs).toContain(booking.id)
  }
})
