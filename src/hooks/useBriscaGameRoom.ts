import { joinRoom } from 'trystero'
import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  BriscaCard,
  GameStat,
  PlayedCard,
} from '../spanishDeck/games/brisca/brisca'
import { briscaDeck } from '../spanishDeck/games/brisca/brisca'

export type PrivateHandMessage = {
  type: 'private-hand'
  playerId: number
  playerName: string
  cards: BriscaCard[]
}

export type BriscaPublicView = {
  cards: PlayedCard[]
  lastWonHand: PlayedCard[]
  turnOrder: string[]
  turnOrderPlayerIds: number[]
  deckCount: number
  gameSuitCard: BriscaCard | null
  currentPlayerId: number | null
  isPlayingHand: boolean
  isGameOver: boolean
  currentPlayerName: string | null
  handWinnerName: string | null
  lastHandWinnerName: string | null
  winningCardId: BriscaCard['id'] | null
  gameStats: GameStat[]
}

type BriscaGameMessage =
  | PrivateHandMessage
  | { type: 'public-view'; view: BriscaPublicView }
  | { type: 'clear' }

type CardId = BriscaCard['id']
type CompactGameStat = {
  playerId: number
  name: string
  points: number
  isWinner: boolean
  wonCardIds: CardId[]
}
type BriscaWireMessage =
  | {
      type: 'private-hand'
      playerId: number
      playerName: string
      cardIds: CardId[]
    }
  | {
      type: 'public-view'
      view: Omit<BriscaPublicView, 'cards' | 'lastWonHand' | 'gameSuitCard' | 'gameStats'> & {
        tableCards: [CardId, number][]
        lastWonHandCards: [CardId, number][]
        gameSuitCardId: CardId | null
        gameStats: CompactGameStat[]
      }
    }
  | { type: 'clear' }

export type PlayCardRequest = { cardId: BriscaCard['id'] }
export type PlayCardResponse = { accepted: boolean; reason?: string }
export type PlayCardRequestHandler = (
  request: PlayCardRequest,
  sender: { userId: string; peerId: string },
) => PlayCardResponse | Promise<PlayCardResponse>

type Room = ReturnType<typeof joinRoom>
type SendMessage = (message: BriscaGameMessage, targetUserId?: string) => Promise<void>
type RequestPlayCard = (cardId: BriscaCard['id'], hostUserId: string) => Promise<PlayCardResponse>

type ReceivedGameData = {
  room: Room
  privateHand: PrivateHandMessage | null
  publicView: BriscaPublicView | null
}

const cardsById = new Map<CardId, BriscaCard>(briscaDeck.map((card) => [card.id, card]))

function cardFromId(cardId: CardId): BriscaCard {
  const card = cardsById.get(cardId)
  if (!card) throw new Error(`Unknown Brisca card ID: ${cardId}`)
  return card
}

function encodeMessage(message: BriscaGameMessage): BriscaWireMessage {
  if (message.type === 'clear') return message
  if (message.type === 'private-hand') {
    return {
      type: message.type,
      playerId: message.playerId,
      playerName: message.playerName,
      cardIds: message.cards.map((card) => card.id),
    }
  }

  const { cards, lastWonHand, gameSuitCard, gameStats, ...publicFields } = message.view
  return {
    type: 'public-view',
    view: {
      ...publicFields,
      tableCards: cards.map((card) => [card.id, card.playerId] as [CardId, number]),
      lastWonHandCards: lastWonHand.map((card) => [card.id, card.playerId] as [CardId, number]),
      gameSuitCardId: gameSuitCard?.id ?? null,
      gameStats: gameStats.map(({ playerId, name, points, isWinner, wonCards }) => ({
        playerId,
        name,
        points,
        isWinner,
        wonCardIds: wonCards.map((card) => card.id),
      })),
    },
  }
}

function decodeMessage(message: BriscaWireMessage): BriscaGameMessage {
  if (message.type === 'clear') return message
  if (message.type === 'private-hand') {
    return {
      type: message.type,
      playerId: message.playerId,
      playerName: message.playerName,
      cards: message.cardIds.map(cardFromId),
    }
  }

  const { tableCards, lastWonHandCards, gameSuitCardId, gameStats, ...publicFields } = message.view
  return {
    type: 'public-view',
    view: {
      ...publicFields,
      cards: tableCards.map(([cardId, playerId]) => ({ ...cardFromId(cardId), playerId })),
      lastWonHand: lastWonHandCards.map(([cardId, playerId]) => ({ ...cardFromId(cardId), playerId })),
      gameSuitCard: gameSuitCardId ? cardFromId(gameSuitCardId) : null,
      gameStats: gameStats.map(({ wonCardIds, ...stat }) => ({
        ...stat,
        wonCards: wonCardIds.map(cardFromId),
      })),
    },
  }
}

function getPayloadBytes(message: BriscaWireMessage): number {
  return new TextEncoder().encode(JSON.stringify(message)).byteLength
}

export function useBriscaGameRoom(room: Room | null) {
  const [receivedData, setReceivedData] = useState<ReceivedGameData | null>(null)
  const sendMessageRef = useRef<SendMessage | null>(null)
  const requestPlayCardRef = useRef<RequestPlayCard | null>(null)
  const playCardRequestHandlerRef = useRef<PlayCardRequestHandler | null>(null)

  useEffect(() => {
    if (!room) {
      sendMessageRef.current = null
      requestPlayCardRef.current = null
      return
    }

    const gameAction = room.makeAction<BriscaWireMessage>('brisca-game')
    const unsubscribe = gameAction.onMessage((wireMessage, { userId, peerId }) => {
      let message: BriscaGameMessage
      try {
        message = decodeMessage(wireMessage)
      } catch (decodeError) {
        console.error('[TRYSTERO RECEIVE] invalid brisca-game payload', decodeError, wireMessage)
        return
      }
      if (import.meta.env.DEV) {
        console.log('[TRYSTERO RECEIVE] brisca-game', {
          from: { userId, peerId },
          payloadBytes: getPayloadBytes(wireMessage),
          message: wireMessage,
        })
      }

      setReceivedData((previous) => {
        const current = previous?.room === room
          ? previous
          : { room, privateHand: null, publicView: null }

        if (message.type === 'clear') {
          return { ...current, privateHand: null, publicView: null }
        }
        if (message.type === 'private-hand') {
          return { ...current, privateHand: message }
        }
        return { ...current, publicView: message.view }
      })
    })

    sendMessageRef.current = (message, targetUserId) => {
      const wireMessage = encodeMessage(message)
      if (import.meta.env.DEV) {
        console.log('[TRYSTERO SEND] brisca-game', {
          to: targetUserId ?? 'room',
          payloadBytes: getPayloadBytes(wireMessage),
          message: wireMessage,
        })
      }
      return targetUserId
        ? gameAction.send(wireMessage, { target: targetUserId })
        : gameAction.send(wireMessage)
    }

    const playRequestAction = room.makeAction<PlayCardRequest, PlayCardResponse>(
      'brisca-play',
      { kind: 'request' },
    )
    const unsubscribePlayRequest = playRequestAction.onRequest(async (request, sender) => {
      if (import.meta.env.DEV) {
        console.log('[TRYSTERO RECEIVE] brisca-play request', { from: sender, request })
      }

      const handler = playCardRequestHandlerRef.current
      const response = handler
        ? await handler(request, sender)
        : { accepted: false, reason: 'The host is not ready to accept moves.' }

      if (import.meta.env.DEV) {
        console.log('[TRYSTERO SEND] brisca-play response', {
          to: { userId: sender.userId, peerId: sender.peerId },
          response,
        })
      }
      return response
    })

    requestPlayCardRef.current = async (cardId, hostUserId) => {
      const request = { cardId }
      if (import.meta.env.DEV) {
        console.log('[TRYSTERO SEND] brisca-play request', {
          to: hostUserId,
          request,
        })
      }
      const response = await playRequestAction.request(request, {
        target: hostUserId,
        timeoutMs: 5000,
      })
      if (import.meta.env.DEV) {
        console.log('[TRYSTERO RECEIVE] brisca-play response', {
          from: hostUserId,
          response,
        })
      }
      return response
    }

    return () => {
      unsubscribe()
      unsubscribePlayRequest()
      sendMessageRef.current = null
      requestPlayCardRef.current = null
    }
  }, [room])

  const sendPrivatePlayerMessage = useCallback(
    (targetUserId: string, message: PrivateHandMessage) => {
      const sendMessage = sendMessageRef.current
      if (!sendMessage) return Promise.reject(new Error('The game room is not connected.'))
      return sendMessage(message, targetUserId)
    },
    [],
  )

  const sendPublicView = useCallback((view: BriscaPublicView) => {
    const sendMessage = sendMessageRef.current
    if (!sendMessage) return Promise.reject(new Error('The game room is not connected.'))
    return sendMessage({ type: 'public-view', view })
  }, [])

  const clearGameView = useCallback(() => {
    const sendMessage = sendMessageRef.current
    if (!sendMessage) return Promise.reject(new Error('The game room is not connected.'))
    return sendMessage({ type: 'clear' })
  }, [])

  const requestPlayCard = useCallback((cardId: BriscaCard['id'], hostUserId: string) => {
    const request = requestPlayCardRef.current
    if (!request) return Promise.reject(new Error('The game room is not connected.'))
    return request(cardId, hostUserId)
  }, [])

  const setPlayCardRequestHandler = useCallback((handler: PlayCardRequestHandler) => {
    playCardRequestHandlerRef.current = handler
    return () => {
      if (playCardRequestHandlerRef.current === handler) {
        playCardRequestHandlerRef.current = null
      }
    }
  }, [])

  const currentRoomData = receivedData?.room === room ? receivedData : null

  return {
    privateHand: currentRoomData?.privateHand ?? null,
    publicView: currentRoomData?.publicView ?? null,
    sendPrivatePlayerMessage,
    sendPublicView,
    clearGameView,
    requestPlayCard,
    setPlayCardRequestHandler,
  }
}
