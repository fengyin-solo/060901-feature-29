import type { Room } from '@/types'

const STORAGE_KEY = 'party_topic_bag_rooms'
const CURRENT_USER_KEY = 'party_topic_bag_current_user'
const RENEWAL_NOTICE_KEY = 'party_topic_bag_renewal_notice'

export interface RenewalNotice {
  roomId: string
  roomName: string
  newExpiresAt: string
  timestamp: string
}

export function getRooms(): Room[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    return data ? JSON.parse(data) : []
  } catch {
    return []
  }
}

export function saveRooms(rooms: Room[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms))
}

export function getRoomById(id: string): Room | undefined {
  return getRooms().find(room => room.id === id)
}

export function getRoomByCode(code: string): Room | undefined {
  return getRooms().find(room => room.code === code)
}

export function saveRoom(room: Room): void {
  const rooms = getRooms()
  const index = rooms.findIndex(r => r.id === room.id)
  if (index >= 0) {
    rooms[index] = room
  } else {
    rooms.push(room)
  }
  saveRooms(rooms)
}

export function deleteRoom(id: string): void {
  const rooms = getRooms().filter(room => room.id !== id)
  saveRooms(rooms)
}

export function getCurrentUserId(): string | null {
  return localStorage.getItem(CURRENT_USER_KEY)
}

export function setCurrentUserId(memberId: string): void {
  localStorage.setItem(CURRENT_USER_KEY, memberId)
}

export function addRenewalNotice(notice: RenewalNotice): void {
  try {
    const notices = getRenewalNotices()
    notices.push(notice)
    localStorage.setItem(RENEWAL_NOTICE_KEY, JSON.stringify(notices))
  } catch {
    console.error('Failed to save renewal notice')
  }
}

export function getRenewalNotices(): RenewalNotice[] {
  try {
    const data = localStorage.getItem(RENEWAL_NOTICE_KEY)
    return data ? JSON.parse(data) : []
  } catch {
    return []
  }
}

export function clearRenewalNotices(): void {
  localStorage.removeItem(RENEWAL_NOTICE_KEY)
}

export function clearRenewalNoticeForRoom(roomId: string): void {
  try {
    const notices = getRenewalNotices().filter(n => n.roomId !== roomId)
    localStorage.setItem(RENEWAL_NOTICE_KEY, JSON.stringify(notices))
  } catch {
    console.error('Failed to clear renewal notice')
  }
}
