# Balance simulation report (duel combat)

Generated 2026-11-28T06:13:04.069Z · 3000 battles · seed 7 · 48.8s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.4%
- Battle length: p10 10.16s · median 14.8s · p90 23.68s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Plato | 4 | 60.7% | 56.0%–65.2% | +8.5 | 1643 |
| Keynes | 4 | 60.7% | 55.7%–65.5% | +8.5 | 691 |
| Epicurus | 3 | 56.9% | 52.4%–61.4% | +8.4 | 602 |
| Hayek | 3 | 40.4% | 36.0%–45.0% | -8.1 | 569 |
| Spinoza | 2 | 39.4% | 35.2%–43.7% | -9.0 | 707 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.8% |
| 2 | 6074 | 48.3% |
| 3 | 5337 | 48.5% |
| 4 | 4890 | 52.1% |
| 5 | 4017 | 53.9% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Hellenic Order | 2248 | 53.4% | 39.0% |
| The Inner Citadel | 2256 | 53.0% | 41.7% |
| The Sovereign Council | 2174 | 52.2% | 36.1% |
| The Deconstructors | 2268 | 50.8% | 32.4% |
| The Abyss | 2265 | 50.8% | 35.5% |
| The Revolutionary Vanguard | 2255 | 50.3% | 34.4% |
| The Celestial Covenant | 2180 | 49.9% | 31.0% |
| The Eastern Sages | 2288 | 49.0% | 33.1% |
| The Enlightened | 2244 | 48.3% | 30.6% |
| The Architects of Reason | 2272 | 47.7% | 30.1% |
| The Invisible Hand | 2222 | 47.6% | 30.0% |
| The Logical Vanguard | 2246 | 47.1% | 32.5% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 52.2% | 1036 |
| Questioner | 4894 | 51.8% | 957 |
| Agitator | 4422 | 50.8% | 1149 |
| Reformer | 4419 | 50.6% | 669 |
| Visionary | 4379 | 47.5% | 1005 |
| Scholar | 4737 | 47.2% | 1078 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is desire the root of suffering? | 256 | 51.6% |
| Is pleasure the highest good? | 232 | 51.3% |
| Does history have a direction? | 236 | 49.6% |
| Can we know anything for certain? | 225 | 48.9% |
| Does knowledge come from reason? | 203 | 48.8% |
| Is morality objective? | 214 | 48.6% |
| Are our choices truly free? | 242 | 47.5% |
| Is human nature good? | 227 | 46.7% |
| Is death the end? | 239 | 46.4% |
| Is there a self? | 231 | 46.3% |
| Is the state necessary? | 226 | 45.6% |
| Should markets be free? | 251 | 44.6% |
| Does God exist? | 218 | 43.6% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 16.7%, Aristotle 50.0%, Seneca 33.3%, Leibniz 50.0%, Hegel 33.3%, Machiavelli 33.3%, Bacon 50.0%, Hume 50.0%, Keynes 33.3%, Smith 33.3%, Gramsci 50.0%, Marx 33.3%, Nietzsche 33.3%, Foucault 50.0%, Popper 16.7%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 100.0% | 95.0% | +5.0 |
| alliance | The Manifesto | 80.0% | 67.5% | +12.5 |
| alliance | The Scottish Enlightenment | 47.5% | 41.3% | +6.3 |
| alliance | The Stoic Succession | 75.0% | 70.0% | +5.0 |
| alliance | Radical Freedom | 43.8% | 35.0% | +8.8 |
| alliance | The Way | 50.0% | 42.5% | +7.5 |
| alliance | Faith and Reason | 63.7% | 56.3% | +7.5 |
| alliance | The Commentator | 46.3% | 31.3% | +15.0 |
| alliance | The Greatest Happiness | 62.5% | 60.0% | +2.5 |
| alliance | Principia and Tractatus | 70.0% | 67.5% | +2.5 |
| alliance | The Open Society | 21.3% | 15.0% | +6.3 |
| alliance | The Middle Way | 68.8% | 58.8% | +10.0 |
| alliance | The Continental Rationalists | 36.3% | 28.7% | +7.5 |
| rivalry | Duty against Self-overcoming | 62.5% | 57.5% | +5.0 |
| rivalry | Market against Class | 35.0% | 37.5% | -2.5 |
| rivalry | Order against Intervention | 26.3% | 26.3% | +0.0 |
| rivalry | Forms against Substances | 77.5% | 68.8% | +8.8 |
| rivalry | Reason against Experience | 21.3% | 30.0% | -8.8 |
| rivalry | Leviathan against Consent | 50.0% | 48.8% | +1.3 |
| rivalry | The Quarrel over The Rebel | 61.3% | 62.5% | -1.3 |
| rivalry | The Poker | 83.8% | 71.3% | +12.5 |
| rivalry | The Quarrel of 1766 | 23.8% | 28.7% | -5.0 |
| rivalry | The Cogito and Madness | 71.3% | 71.3% | +0.0 |
| rivalry | The Poverty of Philosophy | 13.8% | 13.8% | +0.0 |
| rivalry | The Corn Laws | 46.3% | 46.3% | +0.0 |
| rivalry | The System and the Individual | 76.3% | 71.3% | +5.0 |
| rivalry | The Same Hour in Berlin | 63.7% | 60.0% | +3.8 |
| rivalry | Duty against Consequence | 77.5% | 81.3% | -3.8 |
| rivalry | Matter and Perception | 71.3% | 76.3% | -5.0 |
| rivalry | Ritual and the Uncarved Block | 47.5% | 52.5% | -5.0 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Plato | 4 | 425 | 60.7% | 8.5 |
| Keynes | 4 | 374 | 60.7% | 8.5 |
| Kant | 5 | 326 | 60.1% | 6.1 |
| Nietzsche | 5 | 322 | 58.7% | 4.7 |
| Aquinas | 4 | 364 | 58.5% | 6.3 |
| Marx | 5 | 333 | 57.1% | 3.1 |
| Epicurus | 3 | 462 | 56.9% | 8.4 |
| Adorno | 1 | 542 | 56.6% | 7.9 |
| Hume | 5 | 338 | 56.5% | 2.5 |
| The Buddha | 5 | 325 | 56.3% | 2.3 |
| Hobbes | 5 | 335 | 55.5% | 1.5 |
| Marcus | 5 | 353 | 54.7% | 0.7 |
| Socrates | 5 | 335 | 54.6% | 0.6 |
| Rousseau | 2 | 498 | 54.4% | 6.1 |
| Locke | 3 | 427 | 54.3% | 5.8 |
| Epictetus | 2 | 499 | 54.1% | 5.8 |
| Hegel | 4 | 429 | 53.8% | 1.6 |
| Wittgenstein | 4 | 384 | 53.6% | 1.4 |
| Nāgārjuna | 1 | 557 | 52.6% | 3.8 |
| Seneca | 4 | 402 | 52.2% | 0.0 |
| Kierkegaard | 1 | 555 | 51.9% | 3.1 |
| Diogenes | 1 | 555 | 51.5% | 2.8 |
| Heraclitus | 2 | 470 | 51.1% | 2.7 |
| Gramsci | 3 | 442 | 50.9% | 2.3 |
| Augustine | 5 | 317 | 50.8% | -3.2 |
| Aristotle | 3 | 463 | 50.3% | 1.8 |
| Beauvoir | 3 | 424 | 50.2% | 1.7 |
| Bentham | 3 | 436 | 50.2% | 1.7 |
| Averroes | 2 | 498 | 50.0% | 1.7 |
| Proudhon | 1 | 565 | 49.7% | 1.0 |
| Camus | 3 | 431 | 49.7% | 1.1 |
| Sartre | 4 | 452 | 49.6% | -2.7 |
| Derrida | 2 | 572 | 49.3% | 1.0 |
| Montesquieu | 1 | 508 | 49.2% | 0.4 |
| Luxemburg | 4 | 424 | 49.1% | -3.2 |
| Russell | 5 | 345 | 49.0% | -5.0 |
| Foucault | 4 | 379 | 48.8% | -3.4 |
| Zhuangzi | 2 | 538 | 48.5% | 0.2 |
| Machiavelli | 4 | 406 | 48.3% | -4.0 |
| Pyrrho | 1 | 540 | 48.1% | -0.6 |
| Ricardo | 2 | 501 | 47.9% | -0.4 |
| Bacon | 2 | 517 | 47.8% | -0.6 |
| Smith | 5 | 337 | 47.5% | -6.5 |
| Heidegger | 5 | 351 | 47.3% | -6.7 |
| Avicenna | 3 | 444 | 47.1% | -1.5 |
| Kuhn | 1 | 591 | 46.9% | -1.9 |
| Engels | 2 | 491 | 46.8% | -1.5 |
| Mill | 4 | 427 | 46.8% | -5.4 |
| Schopenhauer | 2 | 505 | 46.5% | -1.8 |
| Ockham | 1 | 557 | 45.8% | -3.0 |
| Descartes | 3 | 455 | 45.3% | -3.3 |
| Leibniz | 1 | 549 | 45.2% | -3.6 |
| Laozi | 4 | 424 | 44.6% | -7.7 |
| Malthus | 1 | 555 | 44.5% | -4.3 |
| Popper | 2 | 472 | 44.3% | -4.1 |
| Confucius | 3 | 444 | 43.9% | -4.6 |
| Rawls | 3 | 454 | 43.4% | -5.2 |
| Berkeley | 1 | 526 | 43.2% | -5.6 |
| Hayek | 3 | 455 | 40.4% | -8.1 |
| Spinoza | 2 | 513 | 39.4% | -9.0 |
