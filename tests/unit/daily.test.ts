import { describe, expect, it } from 'vitest'
import { addDays, describeEntry, durationLabel, localDateTime, sinceLabel, sleepMinutesOn, summarize, timeLabel } from '~~/shared/daily'
import type { DailyEntry } from '~~/shared/daily'

let id = 0
const entry = (over: Partial<DailyEntry>): DailyEntry => ({ id: ++id, at: '2026-12-04T10:00', kind: 'tetee', ...over })

describe('sleepMinutesOn', () => {
  const night = { at: '2026-12-03T21:30', endAt: '2026-12-04T06:30' }

  it('splits a night across the two days it touches', () => {
    expect(sleepMinutesOn(night, '2026-12-03')).toBe(150)
    expect(sleepMinutesOn(night, '2026-12-04')).toBe(390)
    expect(sleepMinutesOn(night, '2026-12-05')).toBe(0)
    expect(sleepMinutesOn(night, '2026-12-02')).toBe(0)
  })

  it('counts a nap inside its day', () => {
    expect(sleepMinutesOn({ at: '2026-12-04T13:00', endAt: '2026-12-04T14:30' }, '2026-12-04')).toBe(90)
  })

  it('counts a sleep still in progress up to now, never past the end of the day', () => {
    const ongoing = { at: '2026-12-04T20:00', endAt: null }
    expect(sleepMinutesOn(ongoing, '2026-12-04', '2026-12-04T21:15')).toBe(75)
    expect(sleepMinutesOn(ongoing, '2026-12-04', '2026-12-05T03:00')).toBe(240)
    expect(sleepMinutesOn(ongoing, '2026-12-05', '2026-12-05T03:00')).toBe(180)
  })
})

describe('summarize', () => {
  const day = '2026-12-04'
  const entries: DailyEntry[] = [
    entry({ kind: 'tetee', at: `${day}T02:10`, side: 'gauche', durationMin: 15 }),
    entry({ kind: 'tetee', at: `${day}T09:00`, side: 'droit', durationMin: 20 }),
    entry({ kind: 'biberon', at: `${day}T05:40`, volumeMl: 90, milk: 'infantile' }),
    entry({ kind: 'biberon', at: `${day}T12:00`, volumeMl: 120 }),
    entry({ kind: 'couche', at: `${day}T02:30`, urine: true, stool: true }),
    entry({ kind: 'couche', at: `${day}T06:00`, urine: true, stool: false }),
    entry({ kind: 'couche', at: `${day}T08:00`, urine: false, stool: true }),
    entry({ kind: 'pleurs', at: `${day}T18:30`, durationMin: 25 }),
    entry({ kind: 'sommeil', at: '2026-12-03T21:30', endAt: `${day}T02:00` }),
    entry({ kind: 'sommeil', at: `${day}T10:00`, endAt: `${day}T11:30` }),
    // Events of other days must be ignored, except sleep that overlaps.
    entry({ kind: 'biberon', at: '2026-12-03T18:00', volumeMl: 200 }),
    entry({ kind: 'couche', at: '2026-12-05T01:00', urine: true }),
  ]

  it('totals feeds, nappies, sleep and crying of one day', () => {
    expect(summarize(entries, day, `${day}T23:00`)).toEqual({
      feeds: 4, breastfeeds: 2, breastMinutes: 35, bottles: 2, bottleMl: 210,
      nappies: 3, urines: 2, stools: 2,
      sleepMinutes: 210, sleeps: 2, cries: 1, cryMinutes: 25,
    })
  })

  it('attributes the evening part of a night to the day it started', () => {
    const s = summarize(entries, '2026-12-03', `${day}T23:00`)
    expect(s.sleepMinutes).toBe(150)
    expect(s.sleeps).toBe(1)
    expect(s.bottles).toBe(1)
    expect(s.bottleMl).toBe(200)
  })

  it('returns zeros for an empty day', () => {
    const s = summarize([], day)
    expect(Object.values(s).every(v => v === 0)).toBe(true)
  })
})

describe('labels', () => {
  it('describes each kind of entry', () => {
    expect(describeEntry(entry({ kind: 'tetee', side: 'gauche', durationMin: 15 }))).toBe('Sein gauche · 15 min')
    expect(describeEntry(entry({ kind: 'tetee' }))).toBe('Tétée')
    expect(describeEntry(entry({ kind: 'biberon', volumeMl: 120, milk: 'maternel' }))).toBe('120 ml · Lait maternel tiré')
    expect(describeEntry(entry({ kind: 'couche', urine: true, stool: true, stoolAspect: 'molle' }))).toBe('Urines et selles (molles)')
    expect(describeEntry(entry({ kind: 'couche', urine: false, stool: true }))).toBe('Selles')
    expect(describeEntry(entry({ kind: 'couche', urine: true, stool: false }))).toBe('Urines')
    expect(describeEntry(entry({ kind: 'pleurs', durationMin: 75 }))).toBe('1 h 15')
    expect(describeEntry(entry({ kind: 'sommeil', at: '2026-12-04T13:00', endAt: '2026-12-04T14:30' }))).toBe('jusqu\'à 14 h 30 · 1 h 30')
    expect(describeEntry(entry({ kind: 'sommeil', at: '2026-12-03T21:30', endAt: '2026-12-04T06:30' }))).toBe('jusqu\'à 06 h 30 le lendemain · 9 h')
    expect(describeEntry(entry({ kind: 'sommeil', at: '2026-12-04T20:00', endAt: null }), '2026-12-04T20:40')).toBe('En cours depuis 40 min')
  })

  it('formats durations and times', () => {
    expect(durationLabel(0)).toBe('0 min')
    expect(durationLabel(45)).toBe('45 min')
    expect(durationLabel(60)).toBe('1 h')
    expect(durationLabel(125)).toBe('2 h 05')
    expect(timeLabel('2026-12-04T09:05')).toBe('09 h 05')
  })

  it('says how long ago something happened', () => {
    const now = new Date('2026-12-04T12:00:00')
    expect(sinceLabel('2026-12-04T12:00', now)).toBe('à l\'instant')
    expect(sinceLabel('2026-12-04T11:35', now)).toBe('il y a 25 min')
    expect(sinceLabel('2026-12-04T09:50', now)).toBe('il y a 2 h 10')
    expect(sinceLabel('2026-12-02T12:00', now)).toBe('il y a 2 jours')
    expect(sinceLabel('2026-12-04T13:00', now)).toBe('')
  })

  it('handles local dates', () => {
    expect(localDateTime(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05T07:03')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    // Daylight saving changes must not shift the date.
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
  })
})
