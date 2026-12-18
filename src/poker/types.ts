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

export type SpadeRating = 0 | 1 | 2 | 3 | 4 | 5;

export type BotStrategyId =
  | 'tight_disciplined'
  | 'balanced_zen'
  | 'intuitive_pressure'
  | 'analytical_fold'
  | 'pot_control'
  | 'loose_aggressive'
  | 'bluff_illusionist'
  | 'unpredictable_gambler'
  | 'math_pure'
  | 'positional_hunter'
  | 'adaptive_observer'
  | 'calling_station'
  | 'trap_slowplay'
  | 'stack_guardian'
  | 'semi_bluff_creative'
  | 'classic_veteran'
  | 'math_precise'
  | 'extreme_aggro'
  | 'selective_opportunist'
  | 'chameleon_tactical';

export interface BotAttributes {
  agresividad: SpadeRating;
  riesgo: SpadeRating; // Preferencia por reducir riesgos (mayor = más cauteloso)
  blufeo: SpadeRating;
  lectura: SpadeRating;
  analitico: SpadeRating;
}

export interface BotPersonality extends BotAttributes {
  strategy: BotStrategyId;
}

export interface DifficultyConfig {
  level: Difficulty;
  label: string;
  equitySimulations: number;
  rangeReadingQuality: number;
  opponentReadQuality: number;
  probabilityAccuracy: number;
  adaptationQuality: number;
  betSizingQuality: number;
  evaluationNoise: number;
  mistakeRate: number;
  bluffSpotSelection: number;
}

export interface BotProfile {
  id: string;
  name: string;
  initial: string;
  archetype: string;
  bio: string;
  strategy: BotStrategyId;
  personality: BotPersonality;
  attributes: BotAttributes;
  difficulty?: Difficulty;
}

export interface PlayerStats {
  hands: number;
  aggressiveActions: number;
  calls: number;
  folds: number;
  checks?: number;
  vpipOpportunities?: number;
  vpipHands?: number;
  pfrOpportunities?: number;
  pfrHands?: number;
  threeBetOpportunities?: number;
  threeBets?: number;
  foldToThreeBetOpportunities?: number;
  foldToThreeBets?: number;
  cbetOpportunities?: number;
  cbets?: number;
  foldToCbetOpportunities?: number;
  foldToCbets?: number;
  showdownsReached?: number;
  bluffAttempts?: number;
  bluffShowdowns?: number;
}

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

export interface PlayerHandFlags {
  vpipOpp?: boolean;
  vpipDone?: boolean;
  pfrOpp?: boolean;
  pfrDone?: boolean;
  threeBetOpp?: boolean;
  foldToThreeBetOpp?: boolean;
  foldToCbetOpp?: boolean;
  aggressiveOnLaterStreets?: boolean;
}

export interface Player {
  id: number;
  name: string;
  initial: string;
  isHuman: boolean;
  style?: BotStyle;
  botProfile?: BotProfile;
  stats?: PlayerStats;
  handFlags?: PlayerHandFlags;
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
  rankTitle?: string;
  rankKanji?: string;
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
  isMainPotWinner?: boolean;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export type RoomGameMode = 'virtual' | 'physical_cards';

export interface PokerGameState {
  sessionId?: string;
  physicalCards?: boolean;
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
  awaitingNextStreet?: boolean;
  awaitingWinnerSelection?: boolean;
  winnerSelectionContenderIds?: number[];
  resolvedContributedCap?: number;
  settledShowdownWinners?: WinnerSummary[];
  remainingSidePotAmount?: number;
  preflopRaiseCount?: number;
  preflopAggressorId?: number | null;
  openRaiserId?: number | null;
  flopBetCount?: number;
  cbetActive?: boolean;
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
  rankTitle?: string;
  rankKanji?: string;
}

export type SanitizedPokerGameState = Omit<PokerGameState, 'deck'>;

export interface RoomStateView {
  code: string;
  status: 'LOBBY' | 'PLAYING';
  startingStack: number;
  mode: RoomGameMode;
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
