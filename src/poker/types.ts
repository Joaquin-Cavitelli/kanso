export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; // 11=J, 12=Q, 13=K, 14=A

export interface Card {
  suit: Suit;
  rank: Rank;
  id: string;
}

export type HandCategory =
  | 0 // High Card
  | 1 // One Pair
  | 2 // Two Pair
  | 3 // Three of a Kind
  | 4 // Straight
  | 5 // Flush
  | 6 // Full House
  | 7 // Four of a Kind
  | 8 // Straight Flush
  | 9; // Royal Flush

export interface HandEvaluation {
  category: HandCategory;
  categoryName: string;
  tiebreakers: number[];
  score: number;
  bestCards: Card[];
}

export type BotStyle = 'calm' | 'balanced' | 'intuitive';

export type LastActionType =
  | 'Pasar'
  | 'Igualar'
  | 'Apostar'
  | 'Subir'
  | 'Retirarse'
  | 'Todo'
  | 'Ciega P.'
  | 'Ciega G.'
  | null;

export interface Player {
  id: number;
  name: string;
  initial: string;
  isHuman: boolean;
  style?: BotStyle;
  chips: number;
  holeCards: Card[];
  hasHiddenCards?: boolean;
  connected?: boolean;
  bet: number;
  totalContributed: number;
  folded: boolean;
  allIn: boolean;
  eliminated: boolean;
  hasActed: boolean;
  lastAction: LastActionType;
}

export type GamePhase =
  | 'IDLE'
  | 'PREFLOP'
  | 'FLOP'
  | 'TURN'
  | 'RIVER'
  | 'RUNOUT'
  | 'SHOWDOWN'
  | 'SESSION_OVER';

export interface WinnerSummary {
  playerId: number;
  playerName: string;
  amount: number;
  handName: string;
  winningCardIds: string[];
  wonByFold: boolean;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface PokerGameState {
  phase: GamePhase;
  handNumber: number;
  players: Player[];
  deck: Card[];
  communityCards: Card[];
  pot: number;
  dealerIndex: number;
  smallBlindIndex: number;
  bigBlindIndex: number;
  activePlayerIndex: number;
  currentBet: number;
  minRaiseIncrement: number;
  smallBlind: number;
  bigBlind: number;
  winners: WinnerSummary[];
  statusNote: string;
  difficulty?: Difficulty;
}

export type PlayerAction =
  | { type: 'fold' }
  | { type: 'check' }
  | { type: 'call' }
  | { type: 'raise'; amount: number };

// --- Multiplayer Room Types ---

export interface RoomMemberView {
  seatIndex: number;
  name: string;
  initial: string;
  connected: boolean;
  isHost: boolean;
  chips: number;
}

export type SanitizedPokerGameState = Omit<PokerGameState, 'deck'>;

export interface RoomStateView {
  code: string;
  status: 'LOBBY' | 'PLAYING';
  startingStack: number;
  mySeatIndex: number;
  isHost: boolean;
  members: RoomMemberView[];
  game: SanitizedPokerGameState | null;
}

export type ClientToServerMessage =
  | { type: 'room:create'; name: string; token: string; startingStack?: number }
  | { type: 'room:join'; code: string; name: string; token: string }
  | { type: 'room:reconnect'; code: string; token: string }
  | { type: 'room:start'; code: string; token: string }
  | { type: 'room:action'; code: string; token: string; action: PlayerAction }
  | { type: 'room:next_hand'; code: string; token: string }
  | { type: 'room:restart'; code: string; token: string }
  | { type: 'room:leave'; code: string; token: string };

export type ServerToClientMessage =
  | { type: 'room:state'; room: RoomStateView }
  | { type: 'room:error'; message: string }
  | { type: 'room:left' };
