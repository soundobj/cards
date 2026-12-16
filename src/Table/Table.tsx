import { useState } from "react";
import Card from "../Card/Card";
import Avatar from "../Avatar/Avatar";
import GameResults from "../GameResults/GameResults";
import SuitIndicator from "../SuitIndicator/SuitIndicator";
import PlayerTurn, { type TurnPlayer } from "../PlayerTurn/PlayerTurn";
import type { BriscaCard, GameStat } from "../spanishDeck/games/brisca/brisca";
import "./Table.css";

export type TableProps = {
  cards: BriscaCard[];
  lastWonHand: (BriscaCard & { playerId: number })[];
  deckCount: number;
  gameSuitCard: BriscaCard | null;
  currentPlayerName: string | null;
  handWinnerName: string | null;
  lastHandWinnerName: string | null;
  winningCardId: BriscaCard["id"] | null;
  gameStats: GameStat[];
  turnPlayers: TurnPlayer[];
};

export function Table({
  cards,
  lastWonHand,
  deckCount,
  gameSuitCard,
  currentPlayerName,
  handWinnerName,
  lastHandWinnerName,
  winningCardId,
  gameStats,
  turnPlayers,
}: TableProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const isDeckEmpty = deckCount === 0;

  return (
    <div
      className={isDeckEmpty ? "card-table card-table--deck-empty" : "card-table"}
      role="group"
      aria-label="Cards played this hand"
    >
      <button
        aria-label="Show last won hand"
        className="card-table__history-button"
        disabled={lastWonHand.length === 0}
        onClick={() => setIsHistoryOpen(true)}
        type="button"
      >
        <span aria-hidden="true">↶</span>
      </button>
      <section className="card-table__played-area" aria-label="Played cards">
        <PlayedCards cards={cards} winningCardId={winningCardId} />
      </section>
      <PlayerTurn players={turnPlayers} currentPlayerName={currentPlayerName} />
      {handWinnerName && (
        <p className="card-table__hand-winner" aria-live="assertive">
          {handWinnerName} wins the hand!
        </p>
      )}
      <GameResults stats={gameStats} />
      {isHistoryOpen && (
        <div className="card-table__history-backdrop" onClick={() => setIsHistoryOpen(false)}>
          <section
            aria-label="Last won hand"
            aria-modal="true"
            className="card-table__history-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <button
              aria-label="Close last won hand"
              className="card-table__history-close"
              onClick={() => setIsHistoryOpen(false)}
              type="button"
            >×</button>
            <h2>Last hand won by {lastHandWinnerName ?? "Unknown player"}</h2>
            <div className="card-table__history-cards">
              <PlayedCards
                cards={lastWonHand}
                className="card-table__history-played-cards"
                players={turnPlayers}
                winningCardId={null}
              />
            </div>
          </section>
        </div>
      )}
      {isDeckEmpty && gameSuitCard && (
        <div className="card-table__suit-area">
          <SuitIndicator gameSuitCard={gameSuitCard} />
        </div>
      )}
      {!isDeckEmpty && (
        <section className="card-table__deck-area" aria-label="Deck and game suit card">
          {gameSuitCard && (
            <div className="card-table__trump-card">
              <Card img={gameSuitCard.img} rank={gameSuitCard.rank} suit={gameSuitCard.suit} />
            </div>
          )}
          <div
            aria-label={`${deckCount} cards left in the deck`}
            className="card-table__deck"
            role="img"
          >
            <span className="card-table__deck-count">{deckCount}</span>
          </div>
        </section>
      )}
    </div>
  );
}

type PlayedCardsProps = {
  cards: (BriscaCard & { playerId?: number })[];
  className?: string;
  players?: TurnPlayer[];
  winningCardId: BriscaCard["id"] | null;
};

function PlayedCards({ cards, className, players = [], winningCardId }: PlayedCardsProps) {
  return (
    <div className={['card-table__played-cards', className].filter(Boolean).join(' ')}>
      {cards.map((card) => {
        const playedBy = players.find((player) => player.playerId === card.playerId)

        return (
          <div
            className={card.id === winningCardId
              ? "card-table__played-card card-table__played-card--winner"
              : "card-table__played-card"}
            key={card.id}
          >
            <Card img={card.img} rank={card.rank} suit={card.suit} />
            {playedBy && (
              <span
                aria-label={`Played by ${playedBy.name}`}
                className="card-table__played-by"
                title={`Played by ${playedBy.name}`}
              >
                <Avatar avatarId={playedBy.avatar} />
              </span>
            )}
          </div>
        )
      })}
    </div>
  );
}

export default Table;
