'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  GameMapClickEvent,
  GameMapDisplay,
  GameMapPadding,
  GameMapRefHandle,
  QuestionFeedback,
} from '@meridiani/components';
import {
  Card,
  CardsModal,
  CountryGuessPanel,
  GameMap,
  FloatingPanel,
  GameButton,
  GameplayInstructions,
  Leaderboards,
  LoadingSpinner,
  Overlay,
  PlayerScore,
  QuestionPanel,
  ResultSummary,
  ThemeToggle,
  WORLD_MAP_CONFIG,
} from '@meridiani/components';
import type { ResultSummaryContent } from '@meridiani/components';
import { getBundledMapGeoData } from '@/api/apiGeoService';
import {
  checkCountryGuess,
  createCountryGuessGame,
  finishCountryGuessGame,
  pauseCountryGuessGame,
  resumeCountryGuessGame,
  skipCountry,
} from '@/service/countryGuessService';
import {
  checkQuestionAnswer,
  createQuestionGame,
  finishQuestionGame,
} from '@/service/questionsService';
import {
  checkMixedAnswer,
  createDailyGame,
  createMixedGame,
  finishMixedGame,
  skipMixedQuestion,
} from '@/service/mixedGameService';
import { startChallenge } from '@/service/challengeService';
import type { MixedAnswerInput, MixedQuestion } from '@/api/mixedTypes';
import { formatCoordinates, formatPlaceName, formatTime, gameText } from './gameText';
import {
  DAILY_MODE,
  FRIEND_CHALLENGE_MODE,
  GAME_MODES,
  type GameMode,
  type GamePhase,
  type QuestionResult,
  useGame,
} from './useGame';
import { useGameModes } from './useGameModes';
import { useAuth } from './AuthProvider';
import { LEADERBOARD_CONTENT, leaderboardTabs, useLeaderboard } from './useLeaderboard';
import { NavLinks } from './NavBar';
import AppLoadingSpinner from './AppLoadingSpinner';
import PointsAward from './PointsAward';
import AchievementAward from './AchievementAward';
import { useAchievements } from './useAchievements';
import GuestSavePrompt from './GuestSavePrompt';
import QuestionStage from './QuestionStage';
import DailyHomeCard from './DailyHomeCard';
import { useDailyStatus } from './useDailyStatus';
import styles from './page.module.css';
import { CONTINENTS, type Continent } from '@/api/types';

import { LngLat as MapLngLat, Marker, setWorkerUrl } from 'maplibre-gl';
setWorkerUrl('maplibre-gl-worker.mjs');

const RESULT_SUMMARY_CONTENT: ResultSummaryContent = {
  ...gameText.results,
  correctAnswerLabel: (answer) => gameText.results.correctAnswerLabel(String(answer)),
};
const COUNTRY_GUESS_SUMMARY_CONTENT: ResultSummaryContent = {
  ...RESULT_SUMMARY_CONTENT,
  ...gameText.countryGuess.results,
};

const maxPointsPerQuestion = 1000;
const pointsPerCountryHit = 1;
const STOPWATCH_INTERVAL_MS = 100;
const DEFAULT_DISPLAY: GameMapDisplay = { country: true };

const LeaderboardIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 20V11M12 20V4M19 20v-6" />
  </svg>
);

const getPanelFocusPadding = (): GameMapPadding | undefined => {
  if (!window.matchMedia('(max-width: 1100px), (max-height: 500px)').matches) return undefined;
  const panel = document.querySelector<HTMLElement>('[data-game-panel]');
  if (!panel) return undefined;

  const rect = panel.getBoundingClientRect();
  const gap = 12;
  const topControls = 64;
  const isBottomSheet = rect.width >= window.innerWidth * 0.5;

  return isBottomSheet
    ? { top: topControls, bottom: window.innerHeight - rect.top + gap }
    : { top: topControls, left: rect.right + gap };
};

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : gameText.errors.unknown);

function Game() {
  const [game, dispatch] = useGame();
  const auth = useAuth();
  const daily = useDailyStatus(auth.user?.id);
  const refreshDaily = daily.refresh;
  const dailyAutoStarted = useRef(false);
  const challengeAutoStarted = useRef(false);
  const challengeAuthPrompted = useRef(false);
  const currentPlayer = auth.user?.username ?? gameText.playerName;
  const mapRef = useRef<GameMapRefHandle>(null);
  const selectedMarker = useRef<Marker | null>(null);
  const checkingAnswer = useRef(false);
  const modeRequestId = useRef(0);
  const answerRequestId = useRef(0);
  const profileLinkHandled = useRef(false);
  const [geojson] = useState(() => getBundledMapGeoData());
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isMixedAnswerBusy, setIsMixedAnswerBusy] = useState(false);
  const [continent, setContinent] = useState<Continent | null>(null);
  const leaderboard = useLeaderboard(auth.user?.id);
  const currentGameId = game.mixedGameId ?? game.mapGameId ?? game.countryGuessGameId;
  const achievements = useAchievements(auth.user?.id, currentGameId, game.phase);
  const { modes: gameModes, isLoading: isLoadingModes, error: modesError } = useGameModes();
  const gameState = game.phase;
  const display = game.activeMode?.display ?? DEFAULT_DISPLAY;
  const currentQuestion = game.questions[game.questionIndex];
  const isAnswerSubmitted = game.questionResults[game.questionIndex] !== undefined;
  const feedback = game.answerFeedbacks[game.questionIndex];
  const isQuizComplete = game.phase === 'completed';
  const isPaused = game.phase === 'paused';
  const isModalOpen = game.phase === 'selecting' || isPaused;
  const isCountryGuess = game.activeMode?.kind === 'countryGuess';
  const isMixedMode = game.activeMode?.kind === 'mixed';
  const mapQuestion = currentQuestion && 'fact' in currentQuestion ? currentQuestion : null;
  const mixedQuestion: MixedQuestion | null =
    currentQuestion && 'format' in currentQuestion ? currentQuestion : null;
  const isCountryGuessRunning = isCountryGuess && game.phase === 'started';
  const highlightedCountries =
    (isCountryGuessRunning || (isCountryGuess && isPaused)) && currentQuestion && 'mapCountries' in currentQuestion
      ? currentQuestion.mapCountries
      : isMixedMode && game.phase === 'started' && mixedQuestion?.format === 'text'
        ? mixedQuestion.highlight ?? null
        : null;
  const lastResult = game.questionResults[game.questionResults.length - 1];
  const mixedFeedbackMessage =
    isMixedMode && isAnswerSubmitted
      ? feedback === 'correct'
        ? gameText.feedback.correctWithName
        : feedback === 'close'
          ? gameText.feedback.partialWithName
          : gameText.feedback.revealedName
      : undefined;
  const notices = [leaderboard.error, game.error, daily.error].filter(
    (notice): notice is string => notice !== null,
  );

  const clearMap = () => {
    selectedMarker.current = null;
    mapRef.current?.clear();
  };

  const resetGame = (phase: GamePhase) => {
    modeRequestId.current += 1;
    answerRequestId.current += 1;
    checkingAnswer.current = false;
    setIsMixedAnswerBusy(false);
    clearMap();
    dispatch({ type: 'reset', phase });
  };

  const start = () => {
    dispatch({ type: 'error', message: null });
    dispatch({ type: 'phase', phase: 'selecting' });
  };

  const back = () => resetGame('ready');
  const stop = () => {
    if (isCountryGuess) {
      void finishCountryGuess();
      return;
    }
    resetGame('ready');
  };
  const newGame = () => resetGame('selecting');
  const pause = async () => {
    dispatch({ type: 'phase', phase: 'paused' });
    if (!game.countryGuessGameId) return;
    try {
      await pauseCountryGuessGame(game.countryGuessGameId);
    } catch (error) {
      dispatch({ type: 'error', message: gameText.errors.updateGame(errorMessage(error)) });
    }
  };
  const resume = async () => {
    try {
      if (game.countryGuessGameId) {
        await resumeCountryGuessGame(game.countryGuessGameId);
      }
      dispatch({ type: 'error', message: null });
      dispatch({ type: 'phase', phase: 'started' });
    } catch (error) {
      dispatch({ type: 'error', message: gameText.errors.updateGame(errorMessage(error)) });
    }
  };

  const selectMode = async (mode: GameMode) => {
    const startedAsGuest = !auth.user;
    resetGame('selecting');
    const requestId = ++modeRequestId.current;
    dispatch({ type: 'loading', modeId: mode.id });
    try {
      const countryGuessGame = mode.kind === 'countryGuess' ? await createCountryGuessGame() : null;
      const questionGame = mode.kind === 'map' ? await createQuestionGame(mode.type, continent) : null;
      const mixedGame =
        mode.kind === 'mixed'
          ? mode.id === DAILY_MODE.id
            ? await createDailyGame()
            : await createMixedGame(mode.categoryId, continent)
          : null;
      const questions = countryGuessGame?.questions ?? questionGame?.questions ?? mixedGame?.questions ?? [];
      if (requestId !== modeRequestId.current) return;
      if (questions.length === 0) {
        dispatch({ type: 'error', message: gameText.errors.noQuestions });
        return;
      }
      dispatch({
        type: 'modeLoaded',
        mode,
        questions,
        startedAsGuest,
        mapGameId: questionGame?.id,
        countryGuessGameId: countryGuessGame?.id,
        mixedGameId: mixedGame?.id,
      });
    } catch (error) {
      if (requestId === modeRequestId.current) {
        dispatch({
          type: 'error',
          message: gameText.errors.loadQuestions(errorMessage(error)),
        });
      }
    } finally {
      if (requestId === modeRequestId.current) {
        dispatch({ type: 'loading', modeId: null });
      }
    }
  };

  const selectMapLocation = (data: GameMapClickEvent) => {
    if (
      game.phase !== 'started' ||
      isCountryGuess ||
      (isMixedMode && mixedQuestion?.format !== 'map') ||
      isAnswerSubmitted ||
      checkingAnswer.current
    ) {
      return;
    }
    const coordinates = { lng: data.lngLat.lng, lat: data.lngLat.lat };
    const answer = formatPlaceName(data.city, data.country, coordinates);
    if (selectedMarker.current) {
      mapRef.current?.remove(selectedMarker.current);
    }
    selectedMarker.current = mapRef.current?.addMarker(data.lngLat) ?? null;
    dispatch({ type: 'selectAnswer', coordinates, answer });
  };

  const submitAnswer = async (answer: string) => {
    if (
      game.phase !== 'started' ||
      !mapQuestion ||
      isCountryGuess ||
      !game.mapGameId ||
      !game.selectedCoordinates ||
      !answer ||
      isAnswerSubmitted ||
      checkingAnswer.current
    ) {
      return;
    }

    checkingAnswer.current = true;
    const requestId = ++answerRequestId.current;
    dispatch({ type: 'error', message: null });
    try {
      const result = await checkQuestionAnswer({
        gameId: game.mapGameId,
        questionId: mapQuestion.id,
        answer: game.selectedCoordinates,
      });
    if (requestId !== answerRequestId.current) return;

  const correctLocation = new MapLngLat(
    result.correctAnswer.lng,
    result.correctAnswer.lat,
  );

  const guessedLocation = selectedMarker.current?.getLngLat();

  if (guessedLocation) {
    mapRef.current?.addDottedLine(guessedLocation, correctLocation);
  }

  mapRef.current?.showAnswerLocation(correctLocation, guessedLocation);
  mapRef.current?.addAnswerMarker(correctLocation);

  const distance = result.distanceKm;

  const distanceLabel =
    distance < 1
      ? `${Math.round(distance * 1000)} m`
      : `${Math.round(distance)} km`;

  const locationName =
    mapQuestion.locationName ??
    mapQuestion.prompt.replace(/^Poišči\s+/i, '').trim();

  mapRef.current?.addAnswerPopup(
    correctLocation,
    locationName,
    mapQuestion.fact,
    distanceLabel,
    result.correctness === 'yes'
      ? 'good'
      : result.correctness === 'partially'
        ? 'medium'
        : 'far',
  );

      const answerFeedback: QuestionFeedback =
        result.correctness === 'yes' ? 'correct' : result.correctness === 'partially' ? 'close' : 'incorrect';
      const feedbackMessage =
        result.correctness === 'yes'
          ? gameText.feedback.correct
          : result.correctness === 'partially'
            ? gameText.feedback.partiallyCorrect
            : gameText.feedback.correctLocation(formatCoordinates(result.correctAnswer));

      const questionResult: QuestionResult = {
        prompt: mapQuestion.prompt,
        submittedAnswer: answer,
        correctAnswer: formatCoordinates(result.correctAnswer),
        isCorrect: result.correctness === 'yes',
        pointsEarned: result.points,
        quality:
          result.correctness === 'yes'
            ? 'good'
            : result.correctness === 'partially'
              ? 'medium'
              : 'bad',
        distanceKm: result.distanceKm,
      };
      dispatch({
        type: 'submitAnswer',
        feedback: answerFeedback,
        result: questionResult,
      });
    } catch (error) {
      if (requestId === answerRequestId.current) {
        dispatch({
          type: 'error',
          message: gameText.errors.checkAnswer(errorMessage(error)),
        });
      }
    } finally {
      if (requestId === answerRequestId.current) {
        checkingAnswer.current = false;
      }
    }
  };

  const nextQuestion = async () => {
    if (!isAnswerSubmitted || checkingAnswer.current) return;
    if (game.questionIndex === game.questions.length - 1) {
      const gameId = isMixedMode ? game.mixedGameId : game.mapGameId;
      if (!gameId) return;

      checkingAnswer.current = true;
      setIsMixedAnswerBusy(true);
      const requestId = ++answerRequestId.current;
      dispatch({ type: 'error', message: null });
      try {
        if (isMixedMode) {
          await finishMixedGame(gameId);
        } else {
          await finishQuestionGame(gameId);
        }
        if (requestId === answerRequestId.current) {
          dispatch({ type: 'phase', phase: 'completed' });
        }
      } catch (error) {
        if (requestId === answerRequestId.current) {
          dispatch({
            type: 'error',
            message: gameText.errors.updateGame(errorMessage(error)),
          });
        }
      } finally {
        if (requestId === answerRequestId.current) {
          checkingAnswer.current = false;
          setIsMixedAnswerBusy(false);
        }
      }
      return;
    }
    clearMap();
    dispatch({ type: 'nextQuestion' });
  };

  const answerMixedQuestion = async (answer?: MixedAnswerInput) => {
    const gameId = game.mixedGameId;
    if (
      !isMixedMode ||
      game.phase !== 'started' ||
      !gameId ||
      !mixedQuestion ||
      checkingAnswer.current ||
      isAnswerSubmitted
    ) {
      return;
    }

    checkingAnswer.current = true;
    setIsMixedAnswerBusy(true);
    const requestId = ++answerRequestId.current;
    dispatch({ type: 'error', message: null });
    try {
      const round = { gameId, questionId: mixedQuestion.id };
      const result = answer
        ? await checkMixedAnswer({ ...round, answer })
        : await skipMixedQuestion(round);
      if (requestId !== answerRequestId.current) return;

      if (!result.isFinal) {
        if (answer?.kind === 'text') {
          dispatch({ type: 'wrongGuess', answer: answer.text });
        }
        return;
      }

      if (result.correctLocation) {
        const correctLocation = new MapLngLat(result.correctLocation.lng, result.correctLocation.lat);
        const guessedLocation = selectedMarker.current?.getLngLat();
        if (guessedLocation) mapRef.current?.addDottedLine(guessedLocation, correctLocation);
        mapRef.current?.showAnswerLocation(correctLocation, guessedLocation);
        mapRef.current?.addAnswerMarker(correctLocation);
        const distanceLabel =
          result.distanceKm === null
            ? ''
            : result.distanceKm < 1
              ? `${Math.round(result.distanceKm * 1000)} m`
              : `${Math.round(result.distanceKm)} km`;
        mapRef.current?.addAnswerPopup(
          correctLocation,
          result.correctName ?? '',
          result.fact ?? '',
          distanceLabel,
          result.correctness === 'yes' ? 'good' : result.correctness === 'partially' ? 'medium' : 'far',
        );
      }

      const submittedAnswer =
        answer?.kind === 'text'
          ? answer.text
          : answer?.kind === 'map'
            ? formatCoordinates(answer.point)
            : game.selectedAnswer ?? '';
      const quality = result.correctness === 'yes' ? 'good' : result.correctness === 'partially' ? 'medium' : 'bad';
      dispatch({
        type: 'submitAnswer',
        feedback: result.correctness === 'yes' ? 'correct' : result.correctness === 'partially' ? 'close' : 'incorrect',
        result: {
          prompt: mixedQuestion.prompt,
          submittedAnswer,
          correctAnswer: result.correctName ?? '',
          isCorrect: result.correctness === 'yes',
          pointsEarned: result.points,
          quality,
          distanceKm: result.distanceKm ?? undefined,
        },
      });
    } catch (error) {
      if (requestId === answerRequestId.current) {
        dispatch({
          type: 'error',
          message: gameText.errors.checkAnswer(errorMessage(error)),
        });
      }
    } finally {
      if (requestId === answerRequestId.current) {
        checkingAnswer.current = false;
        setIsMixedAnswerBusy(false);
      }
    }
  };

  const showCountryGuessResult = async (gameId: string, requestId: number) => {
    const result = await finishCountryGuessGame(gameId);
    if (requestId !== answerRequestId.current) return;
    dispatch({
      type: 'countryGuessFinished',
      hits: result.hits,
      elapsedMs: result.elapsedMs,
      questionResults: result.rounds.map((round) => ({
        prompt: gameText.countryGuess.prompt,
        submittedAnswer: round.submittedAnswer
          ? gameText.countryGuess.submittedAnswer(round.submittedAnswer)
          : gameText.countryGuess.skippedAnswer,
        correctAnswer: round.correctAnswer,
        isCorrect: round.isCorrect,
        pointsEarned: round.isCorrect ? pointsPerCountryHit : 0,
        quality: round.isCorrect ? 'good' : 'bad',
      })),
    });
  };

  // Brez odgovora je to preskok države
  const answerCountryGuess = async (answer?: string) => {
    const gameId = game.countryGuessGameId;
    if (
      !isCountryGuessRunning ||
      !gameId ||
      !currentQuestion ||
      !('mapCountries' in currentQuestion) ||
      checkingAnswer.current
    ) return;

    checkingAnswer.current = true;
    const requestId = ++answerRequestId.current;
    dispatch({ type: 'error', message: null });
    try {
      const round = { gameId, questionId: currentQuestion.id };
      const result = answer ? await checkCountryGuess({ ...round, answer }) : await skipCountry(round);
      if (requestId !== answerRequestId.current) return;

      // Napačen poskus ne konča vprašanja; igralec lahko poskuša znova ali gre naprej
      if (answer && !result.isCorrect) {
        dispatch({ type: 'wrongGuess', answer });
        return;
      }

      dispatch({
        type: 'submitAnswer',
        feedback: result.isCorrect ? 'correct' : 'incorrect',
        result: {
          prompt: currentQuestion.prompt,
          submittedAnswer: answer ?? '',
          correctAnswer: result.correctAnswer ?? '',
          isCorrect: result.isCorrect,
          pointsEarned: result.isCorrect ? pointsPerCountryHit : 0,
          quality: result.isCorrect ? 'good' : 'bad',
        },
      });
      if (result.finished) {
        await showCountryGuessResult(gameId, requestId);
      } else {
        dispatch({ type: 'nextQuestion' });
      }
    } catch (error) {
      if (requestId === answerRequestId.current) {
        dispatch({
          type: 'error',
          message: gameText.errors.checkAnswer(errorMessage(error)),
        });
      }
    } finally {
      if (requestId === answerRequestId.current) {
        checkingAnswer.current = false;
      }
    }
  };

  const finishCountryGuess = async () => {
    const gameId = game.countryGuessGameId;
    if (!gameId || checkingAnswer.current) return;

    checkingAnswer.current = true;
    const requestId = ++answerRequestId.current;
    dispatch({ type: 'error', message: null });
    try {
      await showCountryGuessResult(gameId, requestId);
    } catch (error) {
      if (requestId === answerRequestId.current) {
        dispatch({
          type: 'error',
          message: gameText.errors.updateGame(errorMessage(error)),
        });
      }
    } finally {
      if (requestId === answerRequestId.current) {
        checkingAnswer.current = false;
      }
    }
  };

  useEffect(() => {
    if (!isCountryGuessRunning) return;
    let lastTick = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      dispatch({ type: 'tick', milliseconds: now - lastTick });
      lastTick = now;
    }, STOPWATCH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isCountryGuessRunning, dispatch]);

  useEffect(() => {
    if (isQuizComplete && game.activeMode?.id === DAILY_MODE.id) refreshDaily();
  }, [isQuizComplete, game.activeMode, refreshDaily]);

  // Povezava /?daily=1 s strani dnevnega izziva takoj zažene današnji izziv
  useEffect(() => {
    if (dailyAutoStarted.current || !daily.ready) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('daily')) return;
    dailyAutoStarted.current = true;
    window.history.replaceState(null, '', window.location.pathname);
    if (!daily.alreadyPlayed) void selectMode(DAILY_MODE);
  }, [daily.ready, daily.alreadyPlayed]);

  useEffect(() => {
    if (challengeAutoStarted.current) return;
    const params = new URLSearchParams(window.location.search);
    const challengeId = params.get('challenge');
    if (!challengeId) return;

    if (!auth.user) {
      if (!challengeAuthPrompted.current) {
        challengeAuthPrompted.current = true;
        auth.openAuthDialog();
      }
      return;
    }

    challengeAutoStarted.current = true;
    window.history.replaceState(null, '', window.location.pathname);
    const requestId = ++modeRequestId.current;
    dispatch({ type: 'reset', phase: 'selecting' });
    dispatch({ type: 'loading', modeId: FRIEND_CHALLENGE_MODE.id });

    void startChallenge(challengeId)
      .then((challengeGame) => {
        if (requestId !== modeRequestId.current) return;
        dispatch({
          type: 'modeLoaded',
          mode: FRIEND_CHALLENGE_MODE,
          questions: challengeGame.questions,
          mixedGameId: challengeGame.id,
        });
      })
      .catch((error: unknown) => {
        if (requestId === modeRequestId.current) {
          dispatch({
            type: 'error',
            message: gameText.errors.loadQuestions(errorMessage(error)),
          });
        }
      })
      .finally(() => {
        if (requestId === modeRequestId.current) {
          dispatch({ type: 'loading', modeId: null });
        }
      });
  }, [auth.user, auth.openAuthDialog, dispatch]);

  useEffect(() => {
    if (profileLinkHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    const linkedMode = GAME_MODES.find(({ id }) => String(id) === params.get('mode'));
    const linkedContinent = CONTINENTS.find((option) => option === params.get('continent'));
    if (!linkedMode && !linkedContinent) return;
    profileLinkHandled.current = true;
    window.history.replaceState(null, '', window.location.pathname);
    if (linkedMode) {
      void selectMode(linkedMode);
      return;
    }
    if (linkedContinent) {
      setContinent(linkedContinent);
      start();
    }
  }, []);

  useEffect(() => {
    mapRef.current?.highlightCountries(highlightedCountries);
  }, [highlightedCountries]);

  return (
    <main className={styles.shell}>
      <div className={styles.map}>
        <GameMap
          ref={mapRef}
          geojson={geojson}
          config={WORLD_MAP_CONFIG}
          display={display}
          style={{ width: '100%', height: '100%' }}
          getFocusPadding={getPanelFocusPadding}
          onClick={selectMapLocation}
          onLoaded={() => setIsMapLoaded(true)}
        />
      </div>
      {gameState !== 'started' && (
        <Overlay blur className={styles.mapBlurOverlay}>
          {gameState === 'ready' && !isHelpOpen && (
            <div className={styles.startButton}>
              <GameButton
                type="start"
                ariaLabel={gameText.controls.start}
                disabled={!isMapLoaded}
                onClick={() => {
                  setIsHelpOpen(false);
                  start();
                }}
              />
              {!isMapLoaded && (
                <LoadingSpinner
                  className={styles.startSpinner}
                  role="status"
                  aria-label={gameText.map.loadingState}
                />
              )}
            </div>
          )}
          {isQuizComplete && (
            <ResultSummary
              points={game.points}
              correctAnswers={game.correctAnswers}
              totalQuestions={game.questions.length}
              maxPointsPerQuestion={isCountryGuess ? pointsPerCountryHit : maxPointsPerQuestion}
              questionResults={game.questionResults}
              onReplay={newGame}
              content={isCountryGuess ? COUNTRY_GUESS_SUMMARY_CONTENT : RESULT_SUMMARY_CONTENT}
              stat={
                isCountryGuess
                  ? { label: gameText.countryGuess.timeLabel, value: formatTime(game.elapsedMs) }
                  : undefined
              }
              banner={
                game.activeMode && (
                  <GuestSavePrompt
                    modeId={game.activeMode.id}
                    points={game.points}
                    hasLeaderboard={game.activeMode.kind === 'map'}
                    user={auth.user}
                    startedAsGuest={game.startedAsGuest}
                    onRegister={auth.openRegisterDialog}
                    onLogin={auth.openAuthDialog}
                  />
                )
              }
            />
          )}
        </Overlay>
      )}
      <GameplayInstructions
        isOpen={gameState === 'ready' && isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        backLabel={gameText.instructions.backLabel}
        eyebrow={gameText.instructions.eyebrow}
        title={gameText.instructions.title}
        description={gameText.instructions.description}
        steps={[...gameText.instructions.steps]}
      />
      {notices.length > 0 && (
        <div className={styles.notices}>
          {notices.map((notice) => (
            <p key={notice}>{notice}</p>
          ))}
        </div>
      )}
      {gameState === 'ready' && !isHelpOpen && (
        <FloatingPanel position="top-left" priority="high" className={styles.readyControls}>
          <GameButton
            type="help"
            label={gameText.instructions.eyebrow}
            hover
            onClick={() => setIsHelpOpen(true)}
          />
          <NavLinks variant="floating" />
        </FloatingPanel>
      )}
      {gameState === 'ready' && !isHelpOpen && daily.ready && (
        <FloatingPanel position="bottom-center" mobilePosition="bottom-center" priority="high" className={styles.dailyPanel}>
          <DailyHomeCard
            dateKey={daily.dateKey}
            record={daily.record}
            alreadyPlayed={daily.alreadyPlayed}
            remainingMs={daily.remainingMs}
            isLoading={game.loadingModeId === DAILY_MODE.id}
            onStart={() => void selectMode(DAILY_MODE)}
          />
        </FloatingPanel>
      )}
      <FloatingPanel
        position="bottom-right"
        priority="high"
        className={`${styles.bottomControls} ${gameState === 'started' ? styles.bottomControlsPlaying : ''}`}
      >
        <ThemeToggle label={gameText.controls.themeToggleLabel} />
      </FloatingPanel>
      {gameState === 'started' && (
        <FloatingPanel position="top-left" priority="high" className={styles.gameControls}>
          <span className={styles.activeMode}>{game.activeMode?.name}</span>
          {isCountryGuess && (
            <span className={styles.stopwatch} role="timer" aria-label={gameText.countryGuess.timeLabel}>
              {formatTime(game.elapsedMs)}
            </span>
          )}
          <GameButton type="pause" label={gameText.controls.pause} hover onClick={() => void pause()} />
          <GameButton type="stop" label={gameText.controls.stop} hover onClick={stop} />
        </FloatingPanel>
      )}
      {game.activeMode && (
        <>
          {!isQuizComplete && (
            <PlayerScore
              name={currentPlayer}
              points={game.points}
              pointsLabel={isCountryGuess ? gameText.countryGuess.hitsLabel : gameText.playerPointsLabel}
            />
          )}
          {isAnswerSubmitted && !isCountryGuess && (
            <PointsAward points={game.questionResults[game.questionIndex].pointsEarned} />
          )}
          {achievements && currentGameId && (
            <AchievementAward
              key={currentGameId}
              achievements={achievements.achievements}
              xpGained={achievements.xpGained}
            />
          )}
          {isCountryGuessRunning && currentQuestion && (
            <FloatingPanel position="left-center" mobilePosition="bottom-center" data-game-panel>
              <CountryGuessPanel
                key={currentQuestion.id}
                prompt={currentQuestion.prompt}
                questionLabel={gameText.countryGuess.label(game.questionIndex + 1, game.questions.length)}
                inputLabel={gameText.countryGuess.inputLabel}
                placeholder={gameText.countryGuess.placeholder}
                skipLabel={gameText.countryGuess.skipLabel}
                wrongAnswer={game.selectedAnswer}
                wrongAnswerMessage={gameText.countryGuess.wrongAnswer}
                previousResult={
                  lastResult && {
                    isCorrect: lastResult.isCorrect,
                    message: lastResult.isCorrect
                      ? gameText.countryGuess.previousCorrect(String(lastResult.correctAnswer))
                      : gameText.countryGuess.previousSkipped(String(lastResult.correctAnswer)),
                  }
                }
                onSubmit={(answer) => void answerCountryGuess(answer)}
                onSkip={() => void answerCountryGuess()}
              />
            </FloatingPanel>
          )}
          {gameState === 'started' && isMixedMode && mixedQuestion && (
            <FloatingPanel position="left-center" mobilePosition="bottom-center" data-game-panel>
              <QuestionStage
                question={mixedQuestion}
                questionLabel={gameText.question.label(game.questionIndex + 1, game.questions.length)}
                selectedAnswer={game.selectedAnswer ?? undefined}
                feedback={feedback}
                feedbackPrefix={mixedFeedbackMessage}
                correctAnswer={isAnswerSubmitted ? game.questionResults[game.questionIndex].correctAnswer : undefined}
                wrongGuess={game.selectedAnswer}
                isBusy={isMixedAnswerBusy}
                onSubmitMap={() => {
                  if (game.selectedCoordinates) {
                    void answerMixedQuestion({ kind: 'map', point: game.selectedCoordinates });
                  }
                }}
                onSubmitText={(answer) => void answerMixedQuestion({ kind: 'text', text: answer })}
                onSkip={() => void answerMixedQuestion()}
                onNext={() => void nextQuestion()}
              />
            </FloatingPanel>
          )}
          {gameState === 'started' && !isCountryGuess && !isMixedMode && mapQuestion && (
            <FloatingPanel position="left-center" mobilePosition="bottom-center" data-game-panel>
              <QuestionPanel
                question={mapQuestion}
                selectedAnswer={game.selectedAnswer ?? undefined}
                onSubmit={submitAnswer}
                feedback={feedback}
                onNext={nextQuestion}
                questionLabel={gameText.question.label(game.questionIndex + 1, game.questions.length)}
              />
            </FloatingPanel>
          )}
        </>
      )}
      {isQuizComplete && (
        <>
          <FloatingPanel position="top-left" priority="high">
            <GameButton type="back" label={gameText.resultsNav.backToMap} hover onClick={back} />
          </FloatingPanel>
          <FloatingPanel position="top-right" priority="high">
            <Link
              href={
                game.activeMode?.id === DAILY_MODE.id || game.activeMode?.id === FRIEND_CHALLENGE_MODE.id
                  ? '/daily'
                  : '/leaderboard'
              }
              className={styles.pillLink}
            >
              <LeaderboardIcon />
              {game.activeMode?.id === DAILY_MODE.id
                ? gameText.resultsNav.dailyRanking
                : game.activeMode?.id === FRIEND_CHALLENGE_MODE.id
                  ? gameText.dailyPage.duels.title
                  : gameText.resultsNav.classLeaderboard}
            </Link>
          </FloatingPanel>
        </>
      )}
      {!game.activeMode && (
        <Leaderboards
          entries={leaderboard.entries}
          currentPlayerName={currentPlayer}
          content={LEADERBOARD_CONTENT}
          tabs={leaderboardTabs(gameModes)}
          activeTabId={leaderboard.activeTabId}
          onTabChange={leaderboard.selectTab}
          isLoading={leaderboard.isLoading}
          loadingLabel={<AppLoadingSpinner label={gameText.leaderboard.loadingState} />}
        />
      )}
      <CardsModal
        isOpen={isModalOpen}
        backButton={
          gameState === 'selecting'
            ? {
                onClick: back,
                label: gameText.controls.back,
              }
            : undefined
        }
        eyebrow={isPaused ? gameText.controls.pausedEyebrow : gameText.controls.readyEyebrow}
        title={isPaused ? gameText.controls.pausedTitle : gameText.controls.chooseModeTitle}
        description={isPaused ? gameText.controls.pausedDescription : gameText.controls.chooseModeDescription}
        footer={
          game.activeMode && (
            <div className={styles.pauseActions}>
              <GameButton type="resume" label={gameText.controls.resume} onClick={() => void resume()} />
              <GameButton type="new-game" label={gameText.controls.newGame} onClick={newGame} />
            </div>
          )
        }
      >
        {!game.activeMode && (
          <div className={styles.continentFilter} role="group" aria-label={gameText.controls.continentLabel}>
            {[null, ...CONTINENTS].map((option) => (
              <button
                key={option ?? 'world'}
                type="button"
                className={styles.continentOption}
                aria-pressed={continent === option}
                onClick={() => setContinent(option)}
              >
                {gameText.controls.continents[option ?? 'world']}
              </button>
            ))}
          </div>
        )}

        {!game.activeMode && game.error && (
          <p className={styles.menuNotice} role="alert">
            {game.error}
          </p>
        )}
        {!game.activeMode && modesError && (
          <p className={styles.menuNotice} role="alert">
            {modesError}
          </p>
        )}
        {!game.activeMode && isLoadingModes && (
          <AppLoadingSpinner label={gameText.modes.loadingAction} />
        )}
        {!game.activeMode && !isLoadingModes && !modesError && gameModes.length === 0 && (
          <p className={styles.menuNotice}>{gameText.modes.emptyState}</p>
        )}
        
        {!game.activeMode &&
          gameModes.map((mode) => (
            <Card key={mode.name} onClick={() => void selectMode(mode)}>
              <span className={styles.cardIcon}>{mode.icon}</span>
              <span className={styles.cardTitle}>{mode.name}</span>
              <span className={styles.cardDescription}>{mode.description}</span>
              <span className={styles.cardAction}>
                {game.loadingModeId === mode.id ? gameText.modes.loadingAction : gameText.modes.startAction}
                {game.loadingModeId !== mode.id && <span> {gameText.modes.actionArrow}</span>}
              </span>
            </Card>
          ))}
      </CardsModal>
      <footer className={`${styles.projectFooter} ${gameState === 'started' ? styles.footerPlaying : ''}`}>
        <strong>{gameText.footer.name}</strong>
        <span>{gameText.footer.description}</span>
      </footer>
    </main>
  );
}

export default Game;
