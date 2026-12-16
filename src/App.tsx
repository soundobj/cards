
import { useState, useEffect, useRef } from 'react'
import './App.css'

import { useGetGameRoom } from './hooks/useGetGameRoom'
import { useBriscaGameRoom } from './hooks/useBriscaGameRoom'
import type { BriscaPublicView } from './hooks/useBriscaGameRoom'
import { briscaMachine } from './machines/briscaMachine'
import { useMachine } from '@xstate/react'
import { getGameStats, type BriscaCard, type Player } from './spanishDeck/games/brisca/brisca'
import PlayerHand from './PlayerHand/PlayerHand'
import Table from './Table/Table'
import AvatarPicker from './AvatarPicker/AvatarPicker'
import Avatar from './Avatar/Avatar'

function App() {
  const isDevMode = new URLSearchParams(window.location.search).get('dev') === 'true'
  const [hasLeftRoom, setHasLeftRoom] = useState(false)
  const [fastForwardToFinalHand, setFastForwardToFinalHand] = useState(false)
  const [pendingOnPublicView, setPendingOnPublicView] = useState<BriscaPublicView | null>(null)
  const [playRequestError, setPlayRequestError] = useState<string | null>(null)
  const gamePlayerUserIdsRef = useRef<Record<number, string>>({})
  const lastSentHandSignaturesRef = useRef<Record<number, string>>({})

  const {
    connect,
    selectAvatar,
    disconnect,
    room,
    isHost,
    inviteLink,
    loading,
    error,
    players,
    myUserId,
  } = useGetGameRoom('github.soundobj/cards', 4)
  const {
    privateHand,
    publicView: receivedPublicView,
    sendPrivatePlayerMessage,
    sendPublicView,
    clearGameView,
    requestPlayCard,
    setPlayCardRequestHandler,
  } = useBriscaGameRoom(room)

  const [state, send, actorRef] = useMachine(briscaMachine);

  useEffect(() => {
    console.log("🎮 Initial state:", actorRef.getSnapshot().value);

    const subscription = actorRef.subscribe((snapshot) => {
      console.log("🎮 STATE:", snapshot.value);
      console.log("📦 CONTEXT:", snapshot.context);
    });

    return () => subscription.unsubscribe();
  }, [actorRef]);

  const connected = !!room
  const myAvatar = players.find((player) => player.userId === myUserId)?.avatar ?? null
  const unavailableAvatarIds = players
    .filter((player) => player.userId !== myUserId)
    .map((player) => player.avatar)

  useEffect(() => {
    if (!isHost && !hasLeftRoom && !connected && !loading && !error) void connect()
  }, [connect, connected, error, hasLeftRoom, isHost, loading])
  const authoritativePlayers = state.context.players ?? []
  const isPlayingHand = state.matches({ PLAYING_GAME: 'PLAYING_HAND' })
  const isAnnouncingHandWinner = state.matches({ PLAYING_GAME: 'ANNOUNCING_HAND_WINNER' })
  const isGameOver = state.matches({ PLAYING_GAME: 'GAME_OVER' })
  const isGameInProgress = (state.matches('PLAYING_GAME') && !isGameOver)
  const currentPlayerName = isPlayingHand
    ? authoritativePlayers.find((player) => player.id === state.context.currentPlayerId)?.name ?? null
    : null
  const handWinnerName = isAnnouncingHandWinner
    ? authoritativePlayers.find((player) => player.id === state.context.handWinnerId)?.name ?? null
    : null
  const lastHandWinnerName = authoritativePlayers.find(
    (player) => player.id === state.context.lastHandWinnerId,
  )?.name ?? null
  const gameStats = state.matches({ PLAYING_GAME: 'GAME_OVER' })
    ? getGameStats(state.context.players ?? [])
    : []

  const myPlayerId = isHost && myUserId
    ? Object.entries(gamePlayerUserIdsRef.current)
        .find(([, userId]) => userId === myUserId)?.[0]
    : privateHand?.playerId?.toString()
  const localPlayer = authoritativePlayers.find(
    (player) => player.id === Number(myPlayerId),
  )
  const localPlayerCards = isHost
    ? localPlayer?.cards ?? []
    : privateHand?.cards ?? []
  const hasLocalHand = isHost ? Boolean(localPlayer) : Boolean(privateHand)
  const hostUserId = players.find((player) => player.isHost)?.userId ?? null
  const peerCanPlay = Boolean(
    !isHost &&
    privateHand &&
    receivedPublicView?.isPlayingHand &&
    receivedPublicView.currentPlayerId === privateHand.playerId,
  )
  const playRequestPending = Boolean(
    pendingOnPublicView && pendingOnPublicView === receivedPublicView,
  )
  const tableView: BriscaPublicView | null = isHost
    ? state.matches('PLAYING_GAME')
      ? {
          cards: state.context.tableHand,
          lastWonHand: state.context.lastWonHand,
          turnOrder: authoritativePlayers.map((player) => player.name),
          turnOrderPlayerIds: authoritativePlayers.map((player) => player.id),
          deckCount: state.context.deck.length,
          gameSuitCard: state.context.gameSuitCard,
          currentPlayerId: state.context.currentPlayerId,
          isPlayingHand,
          isGameOver,
          currentPlayerName,
          handWinnerName,
          lastHandWinnerName,
          winningCardId: state.context.handWinningCardId,
          gameStats,
        }
      : null
    : receivedPublicView
  const turnPlayers = tableView?.turnOrder.flatMap((name, index) => {
    const roomPlayer = players.find((player) => player.name === name)
    return roomPlayer
      ? [{ name: roomPlayer.name, avatar: roomPlayer.avatar, playerId: tableView.turnOrderPlayerIds[index] }]
      : []
  }) ?? []

  const startGame = (type: 'prepareGame' | 'newGame') => {
    if (players.length < 2) return

    const gamePlayers: Player[] = players.map((roomPlayer, id) => ({
      id,
      name: roomPlayer.name,
      wonCards: [],
      cards: [],
    }))

    gamePlayerUserIdsRef.current = Object.fromEntries(
      players.map((roomPlayer, id) => [id, roomPlayer.userId]),
    )
    lastSentHandSignaturesRef.current = {}
    if (type === 'newGame') {
      void clearGameView().catch((sendError) => {
        console.warn('Could not clear previous Brisca view', sendError)
      })
    }
    send({ type, players: gamePlayers, fastForwardToFinalHand: isDevMode && fastForwardToFinalHand })
  }

  const cancelGame = () => {
    void clearGameView().catch((sendError) => {
      console.warn('Could not clear the guest Brisca view', sendError)
    })
    gamePlayerUserIdsRef.current = {}
    lastSentHandSignaturesRef.current = {}
    send({ type: 'cancelGame' })
  }

  useEffect(() => {
    if (state.matches('GAME_PREP')) {
      lastSentHandSignaturesRef.current = {}
      return
    }
    if (!isHost || !state.matches('PLAYING_GAME')) return

    const playersToDeal = state.context.players ?? []
    if (playersToDeal.length < 2) return

    for (const player of playersToDeal) {
      const targetUserId = gamePlayerUserIdsRef.current[player.id]
      if (!targetUserId || targetUserId === myUserId) continue

      const signature = player.cards.map((card) => card.id).join(',')
      if (lastSentHandSignaturesRef.current[player.id] === signature) continue
      lastSentHandSignaturesRef.current[player.id] = signature

      void sendPrivatePlayerMessage(targetUserId, {
        type: 'private-hand',
        playerId: player.id,
        playerName: player.name,
        cards: player.cards,
      }).catch((sendError) => {
        console.error(`Could not send player ${player.id}'s hand`, sendError)
      })
    }
  }, [state, isHost, myUserId, sendPrivatePlayerMessage])

  useEffect(() => {
    if (!isHost) return

    return setPlayCardRequestHandler((request, { userId }) => {
      const playerEntry = Object.entries(gamePlayerUserIdsRef.current)
        .find(([, playerUserId]) => playerUserId === userId)
      if (!playerEntry) {
        return { accepted: false, reason: 'You are not assigned to a player seat.' }
      }

      const playerId = Number(playerEntry[0])
      const game = actorRef.getSnapshot()
      if (!game.matches({ PLAYING_GAME: 'PLAYING_HAND' })) {
        return { accepted: false, reason: 'It is not a valid time to play a card.' }
      }
      if (game.context.currentPlayerId !== playerId) {
        return { accepted: false, reason: 'It is not your turn.' }
      }

      const player = game.context.players?.find((candidate) => candidate.id === playerId)
      if (!player?.cards.some((card) => card.id === request.cardId)) {
        return { accepted: false, reason: 'That card is not in your hand.' }
      }

      send({ type: 'playCard', playerId, cardId: request.cardId })
      return { accepted: true }
    })
  }, [isHost, actorRef, send, setPlayCardRequestHandler])

  useEffect(() => {
    if (!isHost || !state.matches('PLAYING_GAME')) return

    const publicView: BriscaPublicView = {
      cards: state.context.tableHand,
      lastWonHand: state.context.lastWonHand,
      turnOrder: authoritativePlayers.map((player) => player.name),
      turnOrderPlayerIds: authoritativePlayers.map((player) => player.id),
      deckCount: state.context.deck.length,
      gameSuitCard: state.context.gameSuitCard,
      currentPlayerId: state.context.currentPlayerId,
      isPlayingHand,
      isGameOver,
      currentPlayerName,
      handWinnerName,
      lastHandWinnerName,
      winningCardId: state.context.handWinningCardId,
      gameStats: isGameOver ? getGameStats(state.context.players ?? []) : [],
    }

    void sendPublicView(publicView).catch((sendError) => {
      console.error('Could not send the public Brisca view', sendError)
    })
  }, [state, isHost, isGameOver, isPlayingHand, currentPlayerName, handWinnerName, sendPublicView])

  const handleCardClick = (cardId: BriscaCard['id']) => {
    if (isHost && localPlayer) {
      send({ type: 'playCard', playerId: localPlayer.id, cardId })
      return
    }
    if (!peerCanPlay || !hostUserId) return

    setPendingOnPublicView(receivedPublicView)
    setPlayRequestError(null)
    void requestPlayCard(cardId, hostUserId).then((response) => {
      if (!response.accepted) {
        setPendingOnPublicView(null)
        setPlayRequestError(response.reason ?? 'The host rejected that move.')
      }
    }).catch((requestError: unknown) => {
      setPendingOnPublicView(null)
      setPlayRequestError(
        requestError instanceof Error ? requestError.message : 'Could not send your move.',
      )
    })
  }

  return (
    <>
      <section className={`game-layout${tableView ? '' : ' game-layout--home'}`}>
        {tableView && (
          <div className="table-area">
            <Table
              {...tableView}
              turnPlayers={turnPlayers}
            />
          </div>
        )}

        <div className="game-bottom">
          {hasLocalHand && (
            <div className="player-hands">
              <section className="player-seat" key={localPlayer?.id ?? privateHand?.playerId}>
                <PlayerHand
                  cards={localPlayerCards}
                  disabled={isHost
                    ? !isPlayingHand || state.context.currentPlayerId !== localPlayer?.id
                    : !peerCanPlay || playRequestPending}
                  onCardClick={(card) => handleCardClick(card.id)}
                />
                {playRequestError && <p role="alert">{playRequestError}</p>}
              </section>
            </div>
          )}

          <div className={tableView && !tableView.isGameOver
            ? 'game-controls game-controls--playing'
            : 'game-controls'}>
        {tableView?.isGameOver && (
          <p role="status" aria-live="polite">Game over. Final scores are shown above.</p>
        )}

        <div className="game-heading">
          {isHost && isDevMode && (
            <label className="fast-forward-option">
              <input
                type="checkbox"
                checked={fastForwardToFinalHand}
                onChange={(event) => setFastForwardToFinalHand(event.target.checked)}
              />
              Fast-forward to final hand
            </label>
          )}
          </div>
        {isHost && (
          <button
            onClick={() => {
              if (isGameOver) {
                startGame('newGame')
              } else if (isGameInProgress) {
                cancelGame()
              } else {
                startGame('prepareGame')
              }
            }}
            disabled={!isGameInProgress && players.length < 2}
          >
            {isGameOver ? 'New game' : isGameInProgress ? 'Cancel game' : players.length < 2 ? 'Waiting for player' : 'Start game'}
          </button>
        )}
        {!myAvatar && (
          <>
            <p>
              {isHost ? 'Choose an avatar to create the room.' : 'Choose an avatar to join the game.'}
            </p>
            <AvatarPicker
              disabled={loading}
              onSelect={selectAvatar}
              unavailableAvatarIds={unavailableAvatarIds}
            />
          </>
        )}

        {error && <p role="alert">{error.message}</p>}

        {connected && (
          <>
            {!tableView && (
              <ul className='player-list'>
                {players.map(player => (
                  <li key={player.userId} className='player-list-item'>
                    <Avatar avatarId={player.avatar} className="player-list-avatar" />
                  </li>
                ))}
              </ul>
            )}

            {inviteLink && (
              <div>
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(inviteLink)
                  }
                >
                  Copy invite link
                </button>
              </div>
            )}

            <button onClick={() => {
              setHasLeftRoom(true)
              disconnect()
            }}>
              Leave room
            </button>
          </>
        )}
          </div>
        </div>
      </section>
      {myAvatar && (
        <div aria-label="Your avatar" className="my-avatar" role="img">
          <Avatar avatarId={myAvatar} />
        </div>
      )}
    </>
  )
}

export default App
