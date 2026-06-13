import { ref, computed, onMounted } from 'vue'
import type { Room, Topic, Member, TopicType } from '@/types'
import { TOPIC_COLORS } from '@/types'
import { 
  getRooms, getRoomById, getRoomByCode, saveRoom, deleteRoom,
  getCurrentUserId, setCurrentUserId, addRenewalNotice
} from '@/utils/storage'
import { 
  generateId, generateRoomCode, addDays, getRandomItem, shuffleArray, formatDate
} from '@/utils/helpers'
import { AVATAR_EMOJIS } from '@/types'

export function useRoom() {
  const rooms = ref<Room[]>([])
  const currentRoom = ref<Room | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const renewalSuccess = ref(false)
  const renewalInfo = ref<{ roomName: string; newExpiry: string } | null>(null)

  const currentUserId = ref<string | null>(getCurrentUserId())

  const isCurrentUserHost = computed(() => {
    if (!currentRoom.value || !currentUserId.value) return false
    const member = currentRoom.value.members.find(m => m.id === currentUserId.value)
    return member?.isHost ?? false
  })

  const loadRooms = () => {
    rooms.value = getRooms()
  }

  const createRoom = (name: string, hostName: string): Room => {
    const now = new Date()
    const expiresAt = addDays(now, 7)
    
    const hostMember: Member = {
      id: generateId(),
      roomId: '',
      name: hostName,
      avatar: getRandomItem(AVATAR_EMOJIS),
      isHost: true
    }

    const room: Room = {
      id: generateId(),
      name,
      code: generateRoomCode(),
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      status: 'preparing',
      currentTurn: 0,
      members: [hostMember],
      topics: [],
      shuffledTopics: []
    }
    
    room.members.forEach(m => m.roomId = room.id)
    saveRoom(room)
    setCurrentUserId(hostMember.id)
    currentUserId.value = hostMember.id
    loadRooms()
    return room
  }

  const joinRoomByCode = (code: string, memberName: string): Room | null => {
    const room = getRoomByCode(code.toUpperCase())
    if (!room) {
      error.value = '房间不存在'
      return null
    }
    
    let member = room.members.find(m => m.name === memberName)
    if (!member) {
      member = {
        id: generateId(),
        roomId: room.id,
        name: memberName,
        avatar: getRandomItem(AVATAR_EMOJIS),
        isHost: false
      }
      room.members.push(member)
      saveRoom(room)
    }
    
    setCurrentUserId(member.id)
    currentUserId.value = member.id
    loadRooms()
    currentRoom.value = room
    return room
  }

  const loadRoom = (id: string): boolean => {
    const room = getRoomById(id)
    if (room) {
      currentRoom.value = room
      return true
    }
    error.value = '房间不存在'
    return false
  }

  const addTopic = (
    roomId: string, 
    content: string, 
    type: TopicType, 
    author: string,
    isAnonymous: boolean = false
  ): Topic | null => {
    const room = getRoomById(roomId)
    if (!room) return null

    const topic: Topic = {
      id: generateId(),
      roomId,
      content,
      type,
      author,
      isAnonymous,
      isFlipped: false,
      createdAt: new Date().toISOString(),
      color: TOPIC_COLORS[type]
    }

    room.topics.push(topic)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return topic
  }

  const removeTopic = (roomId: string, topicId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.topics = room.topics.filter(t => t.id !== topicId)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const startGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.topics.length < 1) {
      error.value = '至少需要1个话题才能开始'
      return false
    }

    room.status = 'playing'
    room.currentTurn = 0
    room.shuffledTopics = shuffleArray(room.topics.map(t => t.id))
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const endGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.status = 'ended'
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const resetGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.status = 'preparing'
    room.currentTurn = 0
    room.shuffledTopics = []
    room.topics.forEach(t => t.isFlipped = false)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const removeRoom = (id: string): boolean => {
    deleteRoom(id)
    loadRooms()
    if (currentRoom.value?.id === id) {
      currentRoom.value = null
    }
    return true
  }

  const renewRoom = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    const now = new Date()
    const currentExpiry = new Date(room.expiresAt)
    const newBaseDate = currentExpiry > now ? currentExpiry : now
    const newExpiresAt = addDays(newBaseDate, 7)
    
    room.expiresAt = newExpiresAt.toISOString()
    saveRoom(room)
    
    addRenewalNotice({
      roomId: room.id,
      roomName: room.name,
      newExpiresAt: room.expiresAt,
      timestamp: new Date().toISOString()
    })
    
    renewalInfo.value = {
      roomName: room.name,
      newExpiry: formatDate(room.expiresAt)
    }
    renewalSuccess.value = true
    setTimeout(() => {
      renewalSuccess.value = false
    }, 3000)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const isHostOfRoom = (room: Room): boolean => {
    if (!currentUserId.value) return false
    const member = room.members.find(m => m.id === currentUserId.value)
    return member?.isHost ?? false
  }

  const activeRooms = computed(() => 
    rooms.value.filter(r => r.status !== 'ended')
  )

  onMounted(() => {
    loadRooms()
  })

  return {
    rooms,
    currentRoom,
    loading,
    error,
    renewalSuccess,
    renewalInfo,
    currentUserId,
    isCurrentUserHost,
    activeRooms,
    loadRooms,
    createRoom,
    joinRoomByCode,
    loadRoom,
    addTopic,
    removeTopic,
    startGame,
    endGame,
    resetGame,
    removeRoom,
    renewRoom,
    isHostOfRoom,
  }
}
