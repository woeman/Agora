# Balance simulation report (duel combat)

Generated 2026-11-29T02:03:17.494Z · 3000 battles · seed 7 · 36.9s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.4%
- Battle length: p10 10.08s · median 14.64s · p90 23.6s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Plato | 4 | 62.4% | 57.7%–66.8% | +10.5 | 1642 |
| Adorno | 1 | 56.6% | 52.4%–60.8% | +8.5 | 664 |
| Kant | 5 | 62.3% | 56.9%–67.4% | +8.1 | 1739 |
| Russell | 5 | 45.8% | 40.6%–51.1% | -8.4 | 1920 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.1% |
| 2 | 6074 | 48.9% |
| 3 | 5337 | 48.9% |
| 4 | 4890 | 51.7% |
| 5 | 4017 | 54.1% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Sovereign Council | 2174 | 52.9% | 36.9% |
| The Hellenic Order | 2248 | 52.8% | 38.8% |
| The Inner Citadel | 2256 | 52.2% | 40.6% |
| The Abyss | 2265 | 51.5% | 36.2% |
| The Deconstructors | 2268 | 50.8% | 32.8% |
| The Celestial Covenant | 2180 | 50.0% | 31.3% |
| The Revolutionary Vanguard | 2255 | 49.7% | 33.9% |
| The Eastern Sages | 2288 | 49.0% | 32.6% |
| The Enlightened | 2244 | 48.4% | 30.4% |
| The Architects of Reason | 2272 | 48.2% | 30.9% |
| The Invisible Hand | 2222 | 47.4% | 29.7% |
| The Logical Vanguard | 2246 | 47.1% | 32.6% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 52.3% | 1031 |
| Questioner | 4894 | 51.8% | 963 |
| Reformer | 4419 | 50.9% | 671 |
| Agitator | 4422 | 50.2% | 1144 |
| Visionary | 4379 | 48.0% | 1010 |
| Scholar | 4737 | 47.0% | 1068 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is desire the root of suffering? | 256 | 51.2% |
| Is morality objective? | 214 | 50.5% |
| Does history have a direction? | 236 | 50.4% |
| Can we know anything for certain? | 225 | 50.2% |
| Is pleasure the highest good? | 232 | 50.0% |
| Does knowledge come from reason? | 203 | 49.3% |
| Are our choices truly free? | 242 | 47.9% |
| Does God exist? | 218 | 47.2% |
| Is there a self? | 231 | 46.8% |
| Is death the end? | 239 | 44.4% |
| Should markets be free? | 251 | 44.2% |
| Is human nature good? | 227 | 44.1% |
| Is the state necessary? | 226 | 42.9% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 16.7%, Aristotle 50.0%, Seneca 33.3%, Leibniz 50.0%, Hegel 33.3%, Machiavelli 33.3%, Bacon 50.0%, Hume 50.0%, Keynes 33.3%, Smith 33.3%, Gramsci 50.0%, Marx 33.3%, Nietzsche 33.3%, Foucault 50.0%, Popper 16.7%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 100.0% | 95.0% | +5.0 |
| alliance | The Manifesto | 80.0% | 62.5% | +17.5 |
| alliance | The Scottish Enlightenment | 46.3% | 37.5% | +8.8 |
| alliance | The Stoic Succession | 77.5% | 68.8% | +8.8 |
| alliance | Radical Freedom | 48.8% | 33.8% | +15.0 |
| alliance | The Way | 55.0% | 50.0% | +5.0 |
| alliance | Faith and Reason | 61.3% | 56.3% | +5.0 |
| alliance | The Commentator | 46.3% | 36.3% | +10.0 |
| alliance | The Greatest Happiness | 61.3% | 57.5% | +3.8 |
| alliance | Principia and Tractatus | 71.3% | 72.5% | -1.3 |
| alliance | The Open Society | 21.3% | 16.3% | +5.0 |
| alliance | The Middle Way | 67.5% | 58.8% | +8.8 |
| alliance | The Continental Rationalists | 36.3% | 32.5% | +3.8 |
| rivalry | Duty against Self-overcoming | 66.3% | 57.5% | +8.8 |
| rivalry | Market against Class | 38.8% | 35.0% | +3.8 |
| rivalry | Order against Intervention | 27.5% | 26.3% | +1.3 |
| rivalry | Forms against Substances | 81.3% | 68.8% | +12.5 |
| rivalry | Reason against Experience | 22.5% | 25.0% | -2.5 |
| rivalry | Leviathan against Consent | 47.5% | 50.0% | -2.5 |
| rivalry | The Quarrel over The Rebel | 62.5% | 63.7% | -1.3 |
| rivalry | The Poker | 82.5% | 71.3% | +11.3 |
| rivalry | The Quarrel of 1766 | 22.5% | 32.5% | -10.0 |
| rivalry | The Cogito and Madness | 71.3% | 73.8% | -2.5 |
| rivalry | The Poverty of Philosophy | 12.5% | 15.0% | -2.5 |
| rivalry | The Corn Laws | 47.5% | 47.5% | +0.0 |
| rivalry | The System and the Individual | 77.5% | 77.5% | +0.0 |
| rivalry | The Same Hour in Berlin | 66.3% | 62.5% | +3.8 |
| rivalry | Duty against Consequence | 76.3% | 81.3% | -5.0 |
| rivalry | Matter and Perception | 71.3% | 78.8% | -7.5 |
| rivalry | Ritual and the Uncarved Block | 52.5% | 57.5% | -5.0 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Plato | 4 | 425 | 62.4% | 10.5 |
| Kant | 5 | 326 | 62.3% | 8.1 |
| Keynes | 4 | 374 | 59.4% | 7.5 |
| The Buddha | 5 | 325 | 58.8% | 4.6 |
| Nietzsche | 5 | 322 | 58.7% | 4.5 |
| Hume | 5 | 338 | 58.3% | 4.1 |
| Aquinas | 4 | 364 | 58.2% | 6.4 |
| Socrates | 5 | 335 | 58.2% | 4.0 |
| Marx | 5 | 333 | 56.8% | 2.6 |
| Adorno | 1 | 542 | 56.6% | 8.5 |
| Epicurus | 3 | 462 | 56.3% | 7.3 |
| Wittgenstein | 4 | 384 | 56.0% | 4.1 |
| Epictetus | 2 | 499 | 55.9% | 7.0 |
| Rousseau | 2 | 498 | 55.8% | 7.0 |
| Locke | 3 | 427 | 55.5% | 6.5 |
| Hobbes | 5 | 335 | 55.2% | 1.0 |
| Hegel | 4 | 429 | 53.1% | 1.3 |
| Marcus | 5 | 353 | 52.7% | -1.5 |
| Kierkegaard | 1 | 555 | 51.9% | 3.8 |
| Bentham | 3 | 436 | 51.6% | 2.6 |
| Camus | 3 | 431 | 51.0% | 2.1 |
| Averroes | 2 | 498 | 50.6% | 1.7 |
| Sartre | 4 | 452 | 50.2% | -1.6 |
| Gramsci | 3 | 442 | 50.0% | 1.0 |
| Derrida | 2 | 572 | 50.0% | 1.1 |
| Proudhon | 1 | 565 | 49.9% | 1.8 |
| Zhuangzi | 2 | 538 | 49.8% | 0.9 |
| Montesquieu | 1 | 508 | 49.8% | 1.7 |
| Beauvoir | 3 | 424 | 49.8% | 0.8 |
| Seneca | 4 | 402 | 49.8% | -2.1 |
| Augustine | 5 | 317 | 49.5% | -4.7 |
| Nāgārjuna | 1 | 557 | 49.4% | 1.3 |
| Aristotle | 3 | 463 | 49.2% | 0.3 |
| Heraclitus | 2 | 470 | 49.1% | 0.3 |
| Bacon | 2 | 517 | 48.7% | -0.1 |
| Foucault | 4 | 379 | 48.5% | -3.3 |
| Diogenes | 1 | 555 | 48.5% | 0.4 |
| Avicenna | 3 | 444 | 48.4% | -0.5 |
| Machiavelli | 4 | 406 | 48.3% | -3.6 |
| Schopenhauer | 2 | 505 | 48.1% | -0.8 |
| Kuhn | 1 | 591 | 47.9% | -0.2 |
| Smith | 5 | 337 | 47.5% | -6.7 |
| Ricardo | 2 | 501 | 47.3% | -1.6 |
| Engels | 2 | 491 | 46.8% | -2.0 |
| Heidegger | 5 | 351 | 46.7% | -7.5 |
| Luxemburg | 4 | 424 | 46.7% | -5.1 |
| Pyrrho | 1 | 540 | 46.7% | -1.4 |
| Leibniz | 1 | 549 | 46.1% | -2.0 |
| Russell | 5 | 345 | 45.8% | -8.4 |
| Mill | 4 | 427 | 45.7% | -6.2 |
| Ockham | 1 | 557 | 45.6% | -2.5 |
| Confucius | 3 | 444 | 45.5% | -3.5 |
| Descartes | 3 | 455 | 44.4% | -4.6 |
| Laozi | 4 | 424 | 43.9% | -8.0 |
| Malthus | 1 | 555 | 43.6% | -4.5 |
| Rawls | 3 | 454 | 43.4% | -5.6 |
| Popper | 2 | 472 | 43.2% | -5.7 |
| Hayek | 3 | 455 | 42.4% | -6.5 |
| Berkeley | 1 | 526 | 41.4% | -6.7 |
| Spinoza | 2 | 513 | 40.9% | -7.9 |
