import Dexie from 'dexie'

export const complaintDb = new Dexie('complaintAddressableDb')

complaintDb.version(1).stores({
  complaints: 'id, department, priority, createdAt',
})
