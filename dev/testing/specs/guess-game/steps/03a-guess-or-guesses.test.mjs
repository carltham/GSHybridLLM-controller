// Top-down TDD step 3a (micro-step, split from the original step 3) for guess-game. Leaf: only the guess/guesses word.
import { test } from "node:test";
import assert from "node:assert/strict";
import { play } from "../src/game.mjs";

test("the win line says 'guess' after 1 guess and 'guesses' after 2 or more", () => {
  assert.deepEqual(play(7, ["7"]), ["Guess a number from 1 to 100.", "Correct! You got it in 1 guess."]);
  assert.deepEqual(play(7, ["3", "7"]), ["Guess a number from 1 to 100.", "Too low.", "Correct! You got it in 2 guesses."]);
});
