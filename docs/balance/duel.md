# Balance simulation report (duel combat)

Generated 2026-11-29T02:29:34.108Z · 3000 battles · seed 7 · 39.0s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.4%
- Battle length: p10 10.1s · median 14.64s · p90 23.68s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Plato | 4 | 60.7% | 56.0%–65.2% | +9.1 | 1605 |
| Adorno | 1 | 56.8% | 52.6%–60.9% | +8.6 | 665 |
| Keynes | 4 | 59.9% | 54.8%–64.7% | +8.2 | 696 |
| Laozi | 4 | 43.6% | 39.0%–48.4% | -8.0 | 1329 |
| Spinoza | 2 | 40.7% | 36.6%–45.0% | -8.1 | 713 |
| Russell | 5 | 45.5% | 40.3%–50.8% | -8.8 | 1926 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.2% |
| 2 | 6074 | 48.8% |
| 3 | 5337 | 49.0% |
| 4 | 4890 | 51.5% |
| 5 | 4017 | 54.3% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Sovereign Council | 2174 | 52.8% | 36.8% |
| The Hellenic Order | 2248 | 52.8% | 38.8% |
| The Inner Citadel | 2256 | 52.3% | 40.7% |
| The Abyss | 2265 | 51.4% | 36.2% |
| The Deconstructors | 2268 | 50.8% | 32.8% |
| The Celestial Covenant | 2180 | 49.9% | 31.3% |
| The Revolutionary Vanguard | 2255 | 49.7% | 34.1% |
| The Eastern Sages | 2288 | 49.1% | 32.8% |
| The Enlightened | 2244 | 48.5% | 30.4% |
| The Architects of Reason | 2272 | 48.3% | 30.9% |
| The Invisible Hand | 2222 | 47.5% | 29.9% |
| The Logical Vanguard | 2246 | 47.0% | 32.5% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 52.4% | 1030 |
| Questioner | 4894 | 51.9% | 964 |
| Reformer | 4419 | 50.9% | 672 |
| Agitator | 4422 | 50.2% | 1144 |
| Visionary | 4379 | 47.8% | 1006 |
| Scholar | 4737 | 47.0% | 1069 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is desire the root of suffering? | 256 | 51.2% |
| Is pleasure the highest good? | 232 | 50.9% |
| Is morality objective? | 214 | 50.5% |
| Does history have a direction? | 236 | 50.4% |
| Can we know anything for certain? | 225 | 50.2% |
| Does knowledge come from reason? | 203 | 49.8% |
| Are our choices truly free? | 242 | 47.9% |
| Does God exist? | 218 | 46.8% |
| Is there a self? | 231 | 46.8% |
| Is death the end? | 239 | 44.8% |
| Should markets be free? | 251 | 44.2% |
| Is human nature good? | 227 | 44.1% |
| Is the state necessary? | 226 | 42.9% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 16.7%, Aristotle 50.0%, Seneca 33.3%, Leibniz 50.0%, Hegel 33.3%, Machiavelli 33.3%, Bacon 50.0%, Hume 50.0%, Keynes 33.3%, Smith 33.3%, Gramsci 50.0%, Marx 33.3%, Nietzsche 33.3%, Foucault 50.0%, Popper 16.7%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 98.8% | 91.3% | +7.5 |
| alliance | The Manifesto | 80.0% | 65.0% | +15.0 |
| alliance | The Scottish Enlightenment | 46.3% | 37.5% | +8.8 |
| alliance | The Stoic Succession | 77.5% | 68.8% | +8.8 |
| alliance | Radical Freedom | 48.8% | 32.5% | +16.3 |
| alliance | The Way | 55.0% | 51.2% | +3.8 |
| alliance | Faith and Reason | 61.3% | 55.0% | +6.3 |
| alliance | The Commentator | 46.3% | 36.3% | +10.0 |
| alliance | The Greatest Happiness | 61.3% | 57.5% | +3.8 |
| alliance | Principia and Tractatus | 71.3% | 72.5% | -1.3 |
| alliance | The Open Society | 22.5% | 16.3% | +6.3 |
| alliance | The Middle Way | 67.5% | 60.0% | +7.5 |
| alliance | The Continental Rationalists | 37.5% | 31.3% | +6.3 |
| rivalry | Duty against Self-overcoming | 66.3% | 57.5% | +8.8 |
| rivalry | Market against Class | 38.8% | 35.0% | +3.8 |
| rivalry | Order against Intervention | 27.5% | 26.3% | +1.3 |
| rivalry | Forms against Substances | 78.8% | 67.5% | +11.3 |
| rivalry | Reason against Experience | 22.5% | 25.0% | -2.5 |
| rivalry | Leviathan against Consent | 48.8% | 51.2% | -2.5 |
| rivalry | The Quarrel over The Rebel | 62.5% | 63.7% | -1.3 |
| rivalry | The Poker | 82.5% | 71.3% | +11.3 |
| rivalry | The Quarrel of 1766 | 22.5% | 32.5% | -10.0 |
| rivalry | The Cogito and Madness | 71.3% | 73.8% | -2.5 |
| rivalry | The Poverty of Philosophy | 12.5% | 15.0% | -2.5 |
| rivalry | The Corn Laws | 47.5% | 47.5% | +0.0 |
| rivalry | The System and the Individual | 77.5% | 77.5% | +0.0 |
| rivalry | The Same Hour in Berlin | 66.3% | 62.5% | +3.8 |
| rivalry | Duty against Consequence | 76.3% | 81.3% | -5.0 |
| rivalry | Matter and Perception | 72.5% | 77.5% | -5.0 |
| rivalry | Ritual and the Uncarved Block | 51.2% | 57.5% | -6.3 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Kant | 5 | 326 | 62.3% | 7.9 |
| Plato | 4 | 425 | 60.7% | 9.1 |
| Keynes | 4 | 374 | 59.9% | 8.2 |
| The Buddha | 5 | 325 | 59.1% | 4.7 |
| Socrates | 5 | 335 | 58.8% | 4.5 |
| Hume | 5 | 338 | 58.6% | 4.2 |
| Nietzsche | 5 | 322 | 58.4% | 4.0 |
| Aquinas | 4 | 364 | 58.0% | 6.3 |
| Marx | 5 | 333 | 57.1% | 2.7 |
| Adorno | 1 | 542 | 56.8% | 8.6 |
| Epicurus | 3 | 462 | 56.5% | 7.5 |
| Epictetus | 2 | 499 | 56.1% | 7.3 |
| Wittgenstein | 4 | 384 | 56.0% | 4.3 |
| Hobbes | 5 | 335 | 55.8% | 1.5 |
| Rousseau | 2 | 498 | 55.6% | 6.8 |
| Locke | 3 | 427 | 55.5% | 6.5 |
| Hegel | 4 | 429 | 53.1% | 1.5 |
| Marcus | 5 | 353 | 53.0% | -1.4 |
| Kierkegaard | 1 | 555 | 52.1% | 3.9 |
| Bentham | 3 | 436 | 51.6% | 2.6 |
| Camus | 3 | 431 | 51.0% | 2.0 |
| Averroes | 2 | 498 | 50.6% | 1.8 |
| Proudhon | 1 | 565 | 50.3% | 2.1 |
| Sartre | 4 | 452 | 50.2% | -1.4 |
| Seneca | 4 | 402 | 50.0% | -1.6 |
| Derrida | 2 | 572 | 49.8% | 1.0 |
| Zhuangzi | 2 | 538 | 49.8% | 1.0 |
| Gramsci | 3 | 442 | 49.8% | 0.8 |
| Beauvoir | 3 | 424 | 49.8% | 0.8 |
| Montesquieu | 1 | 508 | 49.6% | 1.4 |
| Nāgārjuna | 1 | 557 | 49.6% | 1.4 |
| Augustine | 5 | 317 | 49.5% | -4.8 |
| Aristotle | 3 | 463 | 49.2% | 0.2 |
| Heraclitus | 2 | 470 | 49.1% | 0.3 |
| Diogenes | 1 | 555 | 49.0% | 0.8 |
| Bacon | 2 | 517 | 48.9% | 0.1 |
| Foucault | 4 | 379 | 48.5% | -3.1 |
| Avicenna | 3 | 444 | 48.4% | -0.6 |
| Kuhn | 1 | 591 | 47.9% | -0.3 |
| Machiavelli | 4 | 406 | 47.8% | -3.9 |
| Schopenhauer | 2 | 505 | 47.7% | -1.1 |
| Ricardo | 2 | 501 | 47.5% | -1.3 |
| Smith | 5 | 337 | 47.5% | -6.9 |
| Heidegger | 5 | 351 | 46.7% | -7.6 |
| Pyrrho | 1 | 540 | 46.7% | -1.5 |
| Engels | 2 | 491 | 46.6% | -2.2 |
| Luxemburg | 4 | 424 | 46.5% | -5.2 |
| Leibniz | 1 | 549 | 46.1% | -2.1 |
| Confucius | 3 | 444 | 45.7% | -3.3 |
| Russell | 5 | 345 | 45.5% | -8.8 |
| Mill | 4 | 427 | 45.4% | -6.2 |
| Ockham | 1 | 557 | 45.4% | -2.8 |
| Descartes | 3 | 455 | 44.8% | -4.2 |
| Laozi | 4 | 424 | 43.6% | -8.0 |
| Malthus | 1 | 555 | 43.4% | -4.8 |
| Popper | 2 | 472 | 43.2% | -5.6 |
| Rawls | 3 | 454 | 43.2% | -5.8 |
| Hayek | 3 | 455 | 42.4% | -6.6 |
| Berkeley | 1 | 526 | 41.4% | -6.7 |
| Spinoza | 2 | 513 | 40.7% | -8.1 |
