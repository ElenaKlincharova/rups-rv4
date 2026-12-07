import {
  checkCountryGuess as checkApiCountryGuess,
  createCountryGuessGame as createApiCountryGuessGame,
  finishCountryGuessGame as finishApiCountryGuessGame,
  pauseCountryGuessGame as pauseApiCountryGuessGame,
  resumeCountryGuessGame as resumeApiCountryGuessGame,
  skipCountry as skipApiCountry,
} from "../api/apiCountryGuessService";

export const {
  checkCountryGuess,
  createCountryGuessGame,
  finishCountryGuessGame,
  pauseCountryGuessGame,
  resumeCountryGuessGame,
  skipCountry,
} = {
  checkCountryGuess: checkApiCountryGuess,
  createCountryGuessGame: createApiCountryGuessGame,
  finishCountryGuessGame: finishApiCountryGuessGame,
  pauseCountryGuessGame: pauseApiCountryGuessGame,
  resumeCountryGuessGame: resumeApiCountryGuessGame,
  skipCountry: skipApiCountry,
};
