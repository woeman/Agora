# Balance simulation report

Generated 2026-11-29T02:29:55.515Z · 3000 battles · seed 7 · 60.4s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.4%
- Battle length: p10 11.42s · median 16.5s · p90 25.52s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Wittgenstein | 4 | 61.2% | 56.2%–65.9% | +8.5 | 1144 |
| Heidegger | 5 | 44.4% | 39.3%–49.7% | -8.1 | 1768 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 47.8% |
| 2 | 6074 | 48.6% |
| 3 | 5337 | 50.0% |
| 4 | 4890 | 52.6% |
| 5 | 4017 | 52.5% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Inner Citadel | 2256 | 54.7% | 36.0% |
| The Hellenic Order | 2248 | 52.7% | 31.5% |
| The Sovereign Council | 2174 | 52.2% | 40.0% |
| The Deconstructors | 2268 | 51.0% | 27.0% |
| The Abyss | 2265 | 50.9% | 29.7% |
| The Logical Vanguard | 2246 | 49.6% | 37.5% |
| The Architects of Reason | 2272 | 49.5% | 34.7% |
| The Celestial Covenant | 2180 | 49.4% | 38.7% |
| The Revolutionary Vanguard | 2255 | 48.9% | 23.1% |
| The Eastern Sages | 2288 | 48.3% | 28.5% |
| The Enlightened | 2244 | 46.7% | 38.1% |
| The Invisible Hand | 2222 | 46.1% | 37.8% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 54.7% | 834 |
| Questioner | 4894 | 52.3% | 791 |
| Agitator | 4422 | 50.3% | 944 |
| Reformer | 4419 | 50.2% | 736 |
| Scholar | 4737 | 46.5% | 1184 |
| Visionary | 4379 | 46.4% | 1107 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is pleasure the highest good? | 232 | 51.7% |
| Is morality objective? | 214 | 50.0% |
| Is desire the root of suffering? | 256 | 50.0% |
| Should markets be free? | 251 | 49.8% |
| Is death the end? | 239 | 49.8% |
| Can we know anything for certain? | 225 | 49.3% |
| Is the state necessary? | 226 | 48.7% |
| Is human nature good? | 227 | 48.5% |
| Does history have a direction? | 236 | 48.3% |
| Does knowledge come from reason? | 203 | 48.3% |
| Does God exist? | 218 | 47.2% |
| Are our choices truly free? | 242 | 45.5% |
| Is there a self? | 231 | 42.9% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 33.3%, Aristotle 33.3%, Seneca 16.7%, Leibniz 33.3%, Hegel 50.0%, Kant 50.0%, Machiavelli 33.3%, Hume 33.3%, Malthus 50.0%, Ricardo 50.0%, Keynes 16.7%, Smith 33.3%, Gramsci 50.0%, Marx 33.3%, Kierkegaard 50.0%, Nietzsche 33.3%, Foucault 33.3%, Popper 16.7%, Russell 50.0%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 98.8% | 98.8% | +0.0 |
| alliance | The Manifesto | 73.8% | 68.8% | +5.0 |
| alliance | The Scottish Enlightenment | 55.0% | 47.5% | +7.5 |
| alliance | The Stoic Succession | 86.3% | 85.0% | +1.3 |
| alliance | Radical Freedom | 52.5% | 42.5% | +10.0 |
| alliance | The Way | 58.8% | 48.8% | +10.0 |
| alliance | Faith and Reason | 77.5% | 73.8% | +3.8 |
| alliance | The Commentator | 62.5% | 48.8% | +13.8 |
| alliance | The Greatest Happiness | 57.5% | 43.8% | +13.8 |
| alliance | Principia and Tractatus | 77.5% | 75.0% | +2.5 |
| alliance | The Open Society | 31.3% | 25.0% | +6.3 |
| alliance | The Middle Way | 56.3% | 57.5% | -1.3 |
| alliance | The Continental Rationalists | 35.0% | 21.3% | +13.8 |
| rivalry | Duty against Self-overcoming | 47.5% | 50.0% | -2.5 |
| rivalry | Market against Class | 40.0% | 32.5% | +7.5 |
| rivalry | Order against Intervention | 36.3% | 36.3% | +0.0 |
| rivalry | Forms against Substances | 56.3% | 66.3% | -10.0 |
| rivalry | Reason against Experience | 21.3% | 18.8% | +2.5 |
| rivalry | Leviathan against Consent | 66.3% | 62.5% | +3.8 |
| rivalry | The Quarrel over The Rebel | 60.0% | 62.5% | -2.5 |
| rivalry | The Poker | 77.5% | 80.0% | -2.5 |
| rivalry | The Quarrel of 1766 | 37.5% | 26.3% | +11.3 |
| rivalry | The Cogito and Madness | 66.3% | 68.8% | -2.5 |
| rivalry | The Poverty of Philosophy | 18.8% | 17.5% | +1.3 |
| rivalry | The Corn Laws | 41.3% | 45.0% | -3.8 |
| rivalry | The System and the Individual | 77.5% | 75.0% | +2.5 |
| rivalry | The Same Hour in Berlin | 65.0% | 63.7% | +1.3 |
| rivalry | Duty against Consequence | 70.0% | 67.5% | +2.5 |
| rivalry | Matter and Perception | 75.0% | 78.8% | -3.8 |
| rivalry | Ritual and the Uncarved Block | 55.0% | 57.5% | -2.5 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Wittgenstein | 4 | 384 | 61.2% | 8.5 |
| Plato | 4 | 425 | 60.7% | 8.0 |
| Kant | 5 | 326 | 59.8% | 7.3 |
| Marcus | 5 | 353 | 59.5% | 7.0 |
| Nietzsche | 5 | 322 | 59.3% | 6.8 |
| Hobbes | 5 | 335 | 58.5% | 6.0 |
| Aquinas | 4 | 364 | 58.2% | 5.5 |
| Keynes | 4 | 374 | 57.0% | 4.2 |
| Hegel | 4 | 429 | 56.4% | 3.7 |
| Locke | 3 | 427 | 56.2% | 6.2 |
| Epictetus | 2 | 499 | 55.7% | 7.1 |
| Epicurus | 3 | 462 | 55.6% | 5.6 |
| Hume | 5 | 338 | 55.3% | 2.8 |
| Adorno | 1 | 542 | 55.0% | 7.1 |
| Marx | 5 | 333 | 54.7% | 2.2 |
| Socrates | 5 | 335 | 54.6% | 2.1 |
| Beauvoir | 3 | 424 | 53.5% | 3.5 |
| Seneca | 4 | 402 | 53.0% | 0.2 |
| Rousseau | 2 | 498 | 52.4% | 3.8 |
| Rawls | 3 | 454 | 52.2% | 2.2 |
| Nāgārjuna | 1 | 557 | 51.7% | 3.9 |
| Aristotle | 3 | 463 | 51.6% | 1.6 |
| Pyrrho | 1 | 540 | 50.9% | 3.1 |
| Sartre | 4 | 452 | 50.9% | -1.9 |
| Averroes | 2 | 498 | 50.8% | 2.2 |
| Derrida | 2 | 572 | 50.3% | 1.8 |
| Camus | 3 | 431 | 50.3% | 0.3 |
| Foucault | 4 | 379 | 49.6% | -3.1 |
| Heraclitus | 2 | 470 | 49.6% | 1.0 |
| Kierkegaard | 1 | 555 | 49.5% | 1.7 |
| Zhuangzi | 2 | 538 | 49.1% | 0.5 |
| Diogenes | 1 | 555 | 49.0% | 1.2 |
| Engels | 2 | 491 | 48.9% | 0.3 |
| Descartes | 3 | 455 | 48.6% | -1.5 |
| Bentham | 3 | 436 | 48.4% | -1.6 |
| Montesquieu | 1 | 508 | 48.2% | 0.4 |
| Proudhon | 1 | 565 | 48.1% | 0.3 |
| Machiavelli | 4 | 406 | 47.5% | -5.2 |
| Gramsci | 3 | 442 | 47.5% | -2.5 |
| Ockham | 1 | 557 | 47.4% | -0.5 |
| Schopenhauer | 2 | 505 | 47.3% | -1.3 |
| The Buddha | 5 | 325 | 47.1% | -5.4 |
| Luxemburg | 4 | 424 | 46.7% | -6.0 |
| Confucius | 3 | 444 | 46.4% | -3.6 |
| Augustine | 5 | 317 | 46.4% | -6.1 |
| Kuhn | 1 | 591 | 46.2% | -1.7 |
| Ricardo | 2 | 501 | 45.9% | -2.7 |
| Mill | 4 | 427 | 45.9% | -6.8 |
| Bacon | 2 | 517 | 45.8% | -2.8 |
| Laozi | 4 | 424 | 45.8% | -7.0 |
| Leibniz | 1 | 549 | 45.7% | -2.1 |
| Avicenna | 3 | 444 | 45.5% | -4.5 |
| Russell | 5 | 345 | 45.2% | -7.3 |
| Popper | 2 | 472 | 45.1% | -3.5 |
| Smith | 5 | 337 | 45.1% | -7.4 |
| Heidegger | 5 | 351 | 44.4% | -8.1 |
| Hayek | 3 | 455 | 44.4% | -5.6 |
| Spinoza | 2 | 513 | 42.1% | -6.5 |
| Berkeley | 1 | 526 | 41.3% | -6.6 |
| Malthus | 1 | 555 | 41.1% | -6.8 |
