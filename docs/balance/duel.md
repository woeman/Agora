# Balance simulation report (duel combat)

Generated 2026-11-29T04:11:36.919Z · 3000 battles · seed 7 · 77.6s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.5%
- Battle length: p10 10.52s · median 15.38s · p90 24.42s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Adorno | 1 | 56.6% | 52.4%–60.8% | +8.5 | 491 |
| Laozi | 4 | 44.6% | 39.9%–49.3% | -8.5 | 1547 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.1% |
| 2 | 6074 | 47.9% |
| 3 | 5337 | 49.8% |
| 4 | 4890 | 52.9% |
| 5 | 4017 | 53.0% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Inner Citadel | 2256 | 53.5% | 38.8% |
| The Hellenic Order | 2248 | 53.3% | 32.8% |
| The Sovereign Council | 2174 | 52.2% | 38.9% |
| The Deconstructors | 2268 | 51.0% | 27.5% |
| The Abyss | 2265 | 50.6% | 31.6% |
| The Revolutionary Vanguard | 2255 | 50.0% | 26.9% |
| The Celestial Covenant | 2180 | 49.4% | 36.1% |
| The Architects of Reason | 2272 | 49.4% | 33.0% |
| The Eastern Sages | 2288 | 48.6% | 29.4% |
| The Logical Vanguard | 2246 | 47.8% | 35.8% |
| The Enlightened | 2244 | 47.3% | 36.4% |
| The Invisible Hand | 2222 | 47.1% | 36.6% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 54.3% | 911 |
| Questioner | 4894 | 52.2% | 812 |
| Agitator | 4422 | 50.9% | 973 |
| Reformer | 4419 | 49.6% | 739 |
| Scholar | 4737 | 46.8% | 1209 |
| Visionary | 4379 | 46.5% | 1085 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is morality objective? | 214 | 52.8% |
| Is desire the root of suffering? | 256 | 49.6% |
| Does history have a direction? | 236 | 49.6% |
| Is pleasure the highest good? | 232 | 49.6% |
| Does knowledge come from reason? | 203 | 49.3% |
| Can we know anything for certain? | 225 | 48.4% |
| Does God exist? | 218 | 48.2% |
| Is death the end? | 239 | 48.1% |
| Is there a self? | 231 | 47.2% |
| Is human nature good? | 227 | 47.1% |
| Are our choices truly free? | 242 | 45.5% |
| Is the state necessary? | 226 | 45.1% |
| Should markets be free? | 251 | 44.2% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 16.7%, Aristotle 50.0%, Seneca 33.3%, Hegel 33.3%, Machiavelli 50.0%, Hume 50.0%, Ricardo 50.0%, Keynes 33.3%, Smith 16.7%, Gramsci 50.0%, Marx 33.3%, Nietzsche 33.3%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 100.0% | 97.5% | +2.5 |
| alliance | The Manifesto | 86.3% | 72.5% | +13.8 |
| alliance | The Scottish Enlightenment | 57.5% | 52.5% | +5.0 |
| alliance | The Stoic Succession | 92.5% | 90.0% | +2.5 |
| alliance | Radical Freedom | 55.0% | 37.5% | +17.5 |
| alliance | The Way | 53.8% | 47.5% | +6.3 |
| alliance | Faith and Reason | 81.3% | 71.3% | +10.0 |
| alliance | The Commentator | 51.2% | 42.5% | +8.8 |
| alliance | The Greatest Happiness | 53.8% | 50.0% | +3.8 |
| alliance | Principia and Tractatus | 80.0% | 68.8% | +11.3 |
| alliance | The Open Society | 32.5% | 25.0% | +7.5 |
| alliance | The Middle Way | 53.8% | 52.5% | +1.3 |
| alliance | The Continental Rationalists | 38.8% | 35.0% | +3.8 |
| rivalry | Duty against Self-overcoming | 56.3% | 56.3% | +0.0 |
| rivalry | Market against Class | 40.0% | 33.8% | +6.3 |
| rivalry | Order against Intervention | 36.3% | 38.8% | -2.5 |
| rivalry | Forms against Substances | 70.0% | 67.5% | +2.5 |
| rivalry | Reason against Experience | 21.3% | 22.5% | -1.3 |
| rivalry | Leviathan against Consent | 65.0% | 60.0% | +5.0 |
| rivalry | The Quarrel over The Rebel | 52.5% | 57.5% | -5.0 |
| rivalry | The Poker | 73.8% | 76.3% | -2.5 |
| rivalry | The Quarrel of 1766 | 22.5% | 22.5% | +0.0 |
| rivalry | The Cogito and Madness | 72.5% | 66.3% | +6.3 |
| rivalry | The Poverty of Philosophy | 22.5% | 17.5% | +5.0 |
| rivalry | The Corn Laws | 43.8% | 43.8% | +0.0 |
| rivalry | The System and the Individual | 76.3% | 75.0% | +1.3 |
| rivalry | The Same Hour in Berlin | 63.7% | 61.3% | +2.5 |
| rivalry | Duty against Consequence | 78.8% | 78.8% | +0.0 |
| rivalry | Matter and Perception | 73.8% | 80.0% | -6.3 |
| rivalry | Ritual and the Uncarved Block | 53.8% | 55.0% | -1.3 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Aquinas | 4 | 364 | 60.7% | 7.7 |
| Kant | 5 | 326 | 60.4% | 7.4 |
| Socrates | 5 | 335 | 59.4% | 6.4 |
| Plato | 4 | 425 | 59.3% | 6.2 |
| Marcus | 5 | 353 | 59.2% | 6.2 |
| Hume | 5 | 338 | 57.7% | 4.7 |
| Adorno | 1 | 542 | 56.6% | 8.5 |
| Marx | 5 | 333 | 56.2% | 3.1 |
| Wittgenstein | 4 | 384 | 56.0% | 2.9 |
| Hegel | 4 | 429 | 55.7% | 2.7 |
| Keynes | 4 | 374 | 55.6% | 2.6 |
| Locke | 3 | 427 | 55.5% | 5.7 |
| Hobbes | 5 | 335 | 55.2% | 2.2 |
| Epictetus | 2 | 499 | 53.7% | 5.8 |
| Seneca | 4 | 402 | 53.5% | 0.4 |
| Epicurus | 3 | 462 | 53.5% | 3.7 |
| Nāgārjuna | 1 | 557 | 53.3% | 5.2 |
| Nietzsche | 5 | 322 | 53.1% | 0.1 |
| Aristotle | 3 | 463 | 52.5% | 2.7 |
| Sartre | 4 | 452 | 52.2% | -0.8 |
| Foucault | 4 | 379 | 52.0% | -1.1 |
| Camus | 3 | 431 | 52.0% | 2.2 |
| Rousseau | 2 | 498 | 51.8% | 3.9 |
| Machiavelli | 4 | 406 | 51.5% | -1.6 |
| Derrida | 2 | 572 | 50.7% | 2.8 |
| Proudhon | 1 | 565 | 50.4% | 2.3 |
| Kierkegaard | 1 | 555 | 50.1% | 2.0 |
| Heraclitus | 2 | 470 | 49.6% | 1.7 |
| Descartes | 3 | 455 | 49.5% | -0.4 |
| Pyrrho | 1 | 540 | 49.4% | 1.3 |
| Luxemburg | 4 | 424 | 49.3% | -3.8 |
| The Buddha | 5 | 325 | 49.2% | -3.8 |
| Averroes | 2 | 498 | 49.2% | 1.3 |
| Rawls | 3 | 454 | 49.1% | -0.7 |
| Diogenes | 1 | 555 | 49.0% | 0.9 |
| Bentham | 3 | 436 | 48.6% | -1.2 |
| Engels | 2 | 491 | 48.3% | 0.4 |
| Montesquieu | 1 | 508 | 48.2% | 0.1 |
| Confucius | 3 | 444 | 47.7% | -2.1 |
| Beauvoir | 3 | 424 | 47.6% | -2.2 |
| Smith | 5 | 337 | 47.5% | -5.5 |
| Gramsci | 3 | 442 | 47.3% | -2.5 |
| Hayek | 3 | 455 | 47.3% | -2.5 |
| Avicenna | 3 | 444 | 47.1% | -2.7 |
| Zhuangzi | 2 | 538 | 47.0% | -0.8 |
| Schopenhauer | 2 | 505 | 46.7% | -1.1 |
| Augustine | 5 | 317 | 46.7% | -6.3 |
| Ricardo | 2 | 501 | 46.5% | -1.4 |
| Mill | 4 | 427 | 46.4% | -6.7 |
| Russell | 5 | 345 | 46.1% | -6.9 |
| Ockham | 1 | 557 | 45.8% | -2.3 |
| Heidegger | 5 | 351 | 45.6% | -7.4 |
| Leibniz | 1 | 549 | 45.4% | -2.8 |
| Bacon | 2 | 517 | 45.3% | -2.6 |
| Kuhn | 1 | 591 | 45.2% | -2.9 |
| Laozi | 4 | 424 | 44.6% | -8.5 |
| Popper | 2 | 472 | 44.3% | -3.6 |
| Berkeley | 1 | 526 | 42.2% | -5.9 |
| Malthus | 1 | 555 | 41.6% | -6.5 |
| Spinoza | 2 | 513 | 41.3% | -6.5 |
