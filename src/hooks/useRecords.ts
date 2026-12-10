import { useCallback, useEffect, useState } from 'react'
import {
  addRecord as persistRecord,
  deleteRecord as removeRecord,
  getRecords,
  updateRecord as persistRecordUpdate,
  type MatchRecordUpdates,
  type NewMatchRecord,
} from '../utils/records'
import type { MatchRecord } from '../types'

const STORAGE_KEY = 'matchday:data'

export function useRecords() {
  const [records, setRecords] = useState<MatchRecord[]>(getRecords)

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        setRecords(getRecords())
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const addRecord = useCallback((record: NewMatchRecord) => {
    try {
      const savedRecord = persistRecord(record)
      setRecords(getRecords())
      return savedRecord
    } catch (error) {
      console.error('Failed to add a Matchday record.', error)
      return null
    }
  }, [])

  const updateRecord = useCallback(
    (id: string, updates: MatchRecordUpdates) => {
      try {
        const updatedRecord = persistRecordUpdate(id, updates)
        if (!updatedRecord) return null
        setRecords(getRecords())
        return updatedRecord
      } catch (error) {
        console.error('Failed to update a Matchday record.', error)
        return null
      }
    },
    [],
  )

  const deleteRecord = useCallback(async (id: string) => {
    try {
      const deleted = await removeRecord(id)
      if (deleted) setRecords(getRecords())
      return deleted
    } catch (error) {
      console.error('Failed to delete a Matchday record.', error)
      setRecords(getRecords())
      return false
    }
  }, [])

  const getRecordById = useCallback(
    (id: string) => records.find((record) => record.id === id),
    [records],
  )

  return { records, addRecord, updateRecord, deleteRecord, getRecordById }
}
