// Top-down TDD step 3b (micro-step, split from the original step 3) for guess-game. Leaf: only the game-over line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { play } from "../src/game.mjs";

test("running out of input after a hint reveals the number", () => {
  assert.deepEqual(play(60, ["20"]), ["Guess a number from 1 to 100.", "Too low.", "Game over. The number was 60."]);
});
