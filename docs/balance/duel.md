# Balance simulation report (duel combat)

Generated 2026-11-29T02:50:23.366Z · 3000 battles · seed 7 · 40.4s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.5%
- Battle length: p10 10.18s · median 14.74s · p90 23.66s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Keynes | 4 | 62.0% | 57.0%–66.8% | +9.3 | 657 |
| Kant | 5 | 62.0% | 56.6%–67.1% | +8.3 | 1798 |
| Plato | 4 | 60.9% | 56.2%–65.5% | +8.2 | 1598 |
| Adorno | 1 | 55.7% | 51.5%–59.8% | +8.1 | 668 |
| Heidegger | 5 | 45.6% | 40.4%–50.8% | -8.0 | 1607 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 47.7% |
| 2 | 6074 | 48.9% |
| 3 | 5337 | 49.1% |
| 4 | 4890 | 52.6% |
| 5 | 4017 | 53.5% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Sovereign Council | 2174 | 52.8% | 36.8% |
| The Hellenic Order | 2248 | 52.4% | 36.8% |
| The Inner Citadel | 2256 | 52.3% | 41.5% |
| The Abyss | 2265 | 51.9% | 36.2% |
| The Deconstructors | 2268 | 50.4% | 32.5% |
| The Revolutionary Vanguard | 2255 | 49.5% | 32.9% |
| The Celestial Covenant | 2180 | 49.4% | 31.0% |
| The Eastern Sages | 2288 | 49.3% | 33.7% |
| The Enlightened | 2244 | 48.4% | 30.3% |
| The Architects of Reason | 2272 | 48.2% | 31.1% |
| The Invisible Hand | 2222 | 47.9% | 30.6% |
| The Logical Vanguard | 2246 | 47.7% | 33.5% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 52.0% | 1035 |
| Questioner | 4894 | 51.6% | 959 |
| Reformer | 4419 | 51.3% | 668 |
| Agitator | 4422 | 50.4% | 1139 |
| Visionary | 4379 | 48.0% | 997 |
| Scholar | 4737 | 47.0% | 1071 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Does history have a direction? | 236 | 50.8% |
| Is desire the root of suffering? | 256 | 50.8% |
| Does knowledge come from reason? | 203 | 50.7% |
| Does God exist? | 218 | 50.0% |
| Can we know anything for certain? | 225 | 49.8% |
| Is pleasure the highest good? | 232 | 49.1% |
| Is morality objective? | 214 | 48.6% |
| Is there a self? | 231 | 48.1% |
| Are our choices truly free? | 242 | 46.3% |
| Is human nature good? | 227 | 46.3% |
| Should markets be free? | 251 | 45.0% |
| Is the state necessary? | 226 | 44.7% |
| Is death the end? | 239 | 43.5% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 16.7%, Aristotle 50.0%, Seneca 33.3%, Leibniz 50.0%, Hegel 33.3%, Machiavelli 50.0%, Bacon 50.0%, Hume 50.0%, Keynes 33.3%, Smith 16.7%, Gramsci 50.0%, Marx 33.3%, Nietzsche 33.3%, Foucault 50.0%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 98.8% | 92.5% | +6.3 |
| alliance | The Manifesto | 83.8% | 66.3% | +17.5 |
| alliance | The Scottish Enlightenment | 55.0% | 47.5% | +7.5 |
| alliance | The Stoic Succession | 81.3% | 68.8% | +12.5 |
| alliance | Radical Freedom | 46.3% | 33.8% | +12.5 |
| alliance | The Way | 52.5% | 43.8% | +8.8 |
| alliance | Faith and Reason | 66.3% | 55.0% | +11.3 |
| alliance | The Commentator | 48.8% | 38.8% | +10.0 |
| alliance | The Greatest Happiness | 57.5% | 55.0% | +2.5 |
| alliance | Principia and Tractatus | 80.0% | 72.5% | +7.5 |
| alliance | The Open Society | 26.3% | 18.8% | +7.5 |
| alliance | The Middle Way | 67.5% | 63.7% | +3.8 |
| alliance | The Continental Rationalists | 41.3% | 36.3% | +5.0 |
| rivalry | Duty against Self-overcoming | 61.3% | 56.3% | +5.0 |
| rivalry | Market against Class | 43.8% | 40.0% | +3.8 |
| rivalry | Order against Intervention | 23.8% | 21.3% | +2.5 |
| rivalry | Forms against Substances | 73.8% | 73.8% | +0.0 |
| rivalry | Reason against Experience | 22.5% | 20.0% | +2.5 |
| rivalry | Leviathan against Consent | 52.5% | 51.2% | +1.3 |
| rivalry | The Quarrel over The Rebel | 55.0% | 61.3% | -6.3 |
| rivalry | The Poker | 86.3% | 76.3% | +10.0 |
| rivalry | The Quarrel of 1766 | 21.3% | 33.8% | -12.5 |
| rivalry | The Cogito and Madness | 68.8% | 67.5% | +1.3 |
| rivalry | The Poverty of Philosophy | 15.0% | 17.5% | -2.5 |
| rivalry | The Corn Laws | 43.8% | 47.5% | -3.8 |
| rivalry | The System and the Individual | 75.0% | 80.0% | -5.0 |
| rivalry | The Same Hour in Berlin | 66.3% | 65.0% | +1.3 |
| rivalry | Duty against Consequence | 76.3% | 76.3% | +0.0 |
| rivalry | Matter and Perception | 71.3% | 80.0% | -8.8 |
| rivalry | Ritual and the Uncarved Block | 48.8% | 55.0% | -6.3 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Keynes | 4 | 374 | 62.0% | 9.3 |
| Kant | 5 | 326 | 62.0% | 8.3 |
| Plato | 4 | 425 | 60.9% | 8.2 |
| Nietzsche | 5 | 322 | 59.6% | 6.0 |
| The Buddha | 5 | 325 | 57.8% | 4.2 |
| Hume | 5 | 338 | 57.7% | 4.1 |
| Socrates | 5 | 335 | 57.3% | 3.7 |
| Wittgenstein | 4 | 384 | 57.3% | 4.5 |
| Epicurus | 3 | 462 | 57.1% | 8.0 |
| Aquinas | 4 | 364 | 56.6% | 3.8 |
| Epictetus | 2 | 499 | 56.1% | 7.2 |
| Adorno | 1 | 542 | 55.7% | 8.1 |
| Locke | 3 | 427 | 55.3% | 6.1 |
| Marx | 5 | 333 | 55.3% | 1.6 |
| Rousseau | 2 | 498 | 54.6% | 5.8 |
| Hegel | 4 | 429 | 53.8% | 1.1 |
| Hobbes | 5 | 335 | 53.1% | -0.5 |
| Marcus | 5 | 353 | 52.7% | -0.9 |
| Machiavelli | 4 | 406 | 52.2% | -0.5 |
| Kierkegaard | 1 | 555 | 51.9% | 4.2 |
| Camus | 3 | 431 | 51.5% | 2.3 |
| Averroes | 2 | 498 | 51.0% | 2.1 |
| Beauvoir | 3 | 424 | 50.7% | 1.5 |
| Sartre | 4 | 452 | 50.4% | -2.3 |
| Bentham | 3 | 436 | 50.2% | 1.1 |
| Heraclitus | 2 | 470 | 50.2% | 1.3 |
| Derrida | 2 | 572 | 49.8% | 1.0 |
| Nāgārjuna | 1 | 557 | 49.6% | 1.9 |
| Seneca | 4 | 402 | 49.5% | -3.2 |
| Zhuangzi | 2 | 538 | 49.3% | 0.4 |
| Augustine | 5 | 317 | 49.2% | -4.4 |
| Proudhon | 1 | 565 | 49.2% | 1.5 |
| Montesquieu | 1 | 508 | 49.0% | 1.4 |
| Gramsci | 3 | 442 | 48.6% | -0.5 |
| Schopenhauer | 2 | 505 | 48.5% | -0.3 |
| Luxemburg | 4 | 424 | 48.3% | -4.4 |
| Diogenes | 1 | 555 | 48.3% | 0.6 |
| Avicenna | 3 | 444 | 48.2% | -1.0 |
| Foucault | 4 | 379 | 48.0% | -4.7 |
| Aristotle | 3 | 463 | 47.9% | -1.2 |
| Engels | 2 | 491 | 47.7% | -1.2 |
| Mill | 4 | 427 | 47.3% | -5.4 |
| Smith | 5 | 337 | 46.9% | -6.7 |
| Kuhn | 1 | 591 | 46.9% | -0.8 |
| Bacon | 2 | 517 | 46.8% | -2.1 |
| Ricardo | 2 | 501 | 46.5% | -2.4 |
| Laozi | 4 | 424 | 46.5% | -6.3 |
| Russell | 5 | 345 | 46.4% | -7.3 |
| Pyrrho | 1 | 540 | 46.3% | -1.4 |
| Descartes | 3 | 455 | 45.9% | -3.2 |
| Heidegger | 5 | 351 | 45.6% | -8.0 |
| Confucius | 3 | 444 | 45.5% | -3.7 |
| Popper | 2 | 472 | 44.9% | -3.9 |
| Rawls | 3 | 454 | 44.5% | -4.7 |
| Leibniz | 1 | 549 | 44.4% | -3.2 |
| Hayek | 3 | 455 | 44.4% | -4.8 |
| Ockham | 1 | 557 | 44.2% | -3.5 |
| Berkeley | 1 | 526 | 43.3% | -4.3 |
| Malthus | 1 | 555 | 43.1% | -4.6 |
| Spinoza | 2 | 513 | 40.9% | -7.9 |
