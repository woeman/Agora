# Balance simulation report

Generated 2026-11-29T04:11:20.446Z · 3000 battles · seed 7 · 61.1s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.4%
- Battle length: p10 11.24s · median 16.5s · p90 25.58s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Adorno | 1 | 56.6% | 52.4%–60.8% | +8.5 | 432 |
| Wittgenstein | 4 | 60.4% | 55.4%–65.2% | +8.0 | 1116 |
| Mill | 4 | 43.3% | 38.7%–48.1% | -9.0 | 896 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.2% |
| 2 | 6074 | 48.3% |
| 3 | 5337 | 50.1% |
| 4 | 4890 | 52.2% |
| 5 | 4017 | 52.8% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Inner Citadel | 2256 | 53.9% | 35.9% |
| The Sovereign Council | 2174 | 52.3% | 39.7% |
| The Hellenic Order | 2248 | 51.7% | 30.5% |
| The Deconstructors | 2268 | 51.4% | 26.9% |
| The Abyss | 2265 | 50.4% | 29.1% |
| The Celestial Covenant | 2180 | 50.0% | 38.8% |
| The Logical Vanguard | 2246 | 49.6% | 37.7% |
| The Revolutionary Vanguard | 2255 | 49.1% | 22.2% |
| The Architects of Reason | 2272 | 49.1% | 33.9% |
| The Eastern Sages | 2288 | 48.4% | 28.7% |
| The Invisible Hand | 2222 | 47.2% | 38.7% |
| The Enlightened | 2244 | 47.0% | 39.7% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 54.4% | 837 |
| Questioner | 4894 | 52.2% | 787 |
| Agitator | 4422 | 49.8% | 938 |
| Reformer | 4419 | 49.8% | 739 |
| Scholar | 4737 | 47.7% | 1205 |
| Visionary | 4379 | 46.3% | 1114 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is desire the root of suffering? | 256 | 52.7% |
| Is morality objective? | 214 | 51.9% |
| Is pleasure the highest good? | 232 | 51.3% |
| Can we know anything for certain? | 225 | 50.7% |
| Does history have a direction? | 236 | 50.4% |
| Does God exist? | 218 | 50.0% |
| Is death the end? | 239 | 49.8% |
| Is the state necessary? | 226 | 49.6% |
| Should markets be free? | 251 | 48.6% |
| Is human nature good? | 227 | 48.5% |
| Does knowledge come from reason? | 203 | 47.8% |
| Is there a self? | 231 | 45.5% |
| Are our choices truly free? | 242 | 44.6% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 33.3%, Aristotle 33.3%, Seneca 16.7%, Leibniz 33.3%, Hegel 50.0%, Kant 50.0%, Machiavelli 33.3%, Hume 33.3%, Malthus 50.0%, Ricardo 50.0%, Keynes 16.7%, Smith 16.7%, Gramsci 50.0%, Marx 33.3%, Kierkegaard 50.0%, Nietzsche 33.3%, Adorno 50.0%, Foucault 33.3%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 97.5% | 97.5% | +0.0 |
| alliance | The Manifesto | 80.0% | 71.3% | +8.8 |
| alliance | The Scottish Enlightenment | 60.0% | 53.8% | +6.3 |
| alliance | The Stoic Succession | 88.8% | 90.0% | -1.3 |
| alliance | Radical Freedom | 50.0% | 45.0% | +5.0 |
| alliance | The Way | 52.5% | 43.8% | +8.8 |
| alliance | Faith and Reason | 76.3% | 71.3% | +5.0 |
| alliance | The Commentator | 58.8% | 46.3% | +12.5 |
| alliance | The Greatest Happiness | 52.5% | 38.8% | +13.8 |
| alliance | Principia and Tractatus | 76.3% | 66.3% | +10.0 |
| alliance | The Open Society | 40.0% | 30.0% | +10.0 |
| alliance | The Middle Way | 58.8% | 53.8% | +5.0 |
| alliance | The Continental Rationalists | 36.3% | 25.0% | +11.3 |
| rivalry | Duty against Self-overcoming | 48.8% | 52.5% | -3.8 |
| rivalry | Market against Class | 37.5% | 27.5% | +10.0 |
| rivalry | Order against Intervention | 43.8% | 36.3% | +7.5 |
| rivalry | Forms against Substances | 60.0% | 70.0% | -10.0 |
| rivalry | Reason against Experience | 21.3% | 17.5% | +3.8 |
| rivalry | Leviathan against Consent | 65.0% | 62.5% | +2.5 |
| rivalry | The Quarrel over The Rebel | 63.7% | 60.0% | +3.8 |
| rivalry | The Poker | 76.3% | 77.5% | -1.3 |
| rivalry | The Quarrel of 1766 | 35.0% | 25.0% | +10.0 |
| rivalry | The Cogito and Madness | 63.7% | 67.5% | -3.8 |
| rivalry | The Poverty of Philosophy | 13.8% | 20.0% | -6.3 |
| rivalry | The Corn Laws | 37.5% | 47.5% | -10.0 |
| rivalry | The System and the Individual | 80.0% | 75.0% | +5.0 |
| rivalry | The Same Hour in Berlin | 65.0% | 63.7% | +1.3 |
| rivalry | Duty against Consequence | 67.5% | 63.7% | +3.8 |
| rivalry | Matter and Perception | 71.3% | 75.0% | -3.8 |
| rivalry | Ritual and the Uncarved Block | 58.8% | 60.0% | -1.3 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Wittgenstein | 4 | 384 | 60.4% | 8.0 |
| Aquinas | 4 | 364 | 59.3% | 7.0 |
| Kant | 5 | 326 | 59.2% | 6.4 |
| Marcus | 5 | 353 | 58.4% | 5.6 |
| Hobbes | 5 | 335 | 57.9% | 5.1 |
| Plato | 4 | 425 | 57.9% | 5.5 |
| Nietzsche | 5 | 322 | 57.8% | 5.0 |
| Hume | 5 | 338 | 57.7% | 4.9 |
| Adorno | 1 | 542 | 56.6% | 8.5 |
| Keynes | 4 | 374 | 56.1% | 3.8 |
| Marx | 5 | 333 | 55.6% | 2.8 |
| Locke | 3 | 427 | 55.3% | 5.1 |
| Socrates | 5 | 335 | 55.2% | 2.4 |
| Epicurus | 3 | 462 | 55.0% | 4.8 |
| Hegel | 4 | 429 | 54.8% | 2.4 |
| Seneca | 4 | 402 | 54.2% | 1.9 |
| Epictetus | 2 | 499 | 53.5% | 5.3 |
| Beauvoir | 3 | 424 | 53.1% | 2.9 |
| Machiavelli | 4 | 406 | 52.2% | -0.2 |
| Rawls | 3 | 454 | 52.0% | 1.9 |
| Nāgārjuna | 1 | 557 | 51.9% | 3.7 |
| Rousseau | 2 | 498 | 51.8% | 3.6 |
| Derrida | 2 | 572 | 51.6% | 3.3 |
| Averroes | 2 | 498 | 50.6% | 2.4 |
| Camus | 3 | 431 | 50.6% | 0.4 |
| Aristotle | 3 | 463 | 50.5% | 0.4 |
| Sartre | 4 | 452 | 50.2% | -2.2 |
| Pyrrho | 1 | 540 | 50.2% | 2.0 |
| Kierkegaard | 1 | 555 | 50.1% | 1.9 |
| Proudhon | 1 | 565 | 49.4% | 1.2 |
| Ockham | 1 | 557 | 49.2% | 1.0 |
| Engels | 2 | 491 | 48.9% | 0.6 |
| Heraclitus | 2 | 470 | 48.7% | 0.5 |
| Descartes | 3 | 455 | 48.6% | -1.6 |
| Diogenes | 1 | 555 | 48.5% | 0.3 |
| Confucius | 3 | 444 | 48.0% | -2.2 |
| Bacon | 2 | 517 | 48.0% | -0.3 |
| Gramsci | 3 | 442 | 48.0% | -2.2 |
| Hayek | 3 | 455 | 47.9% | -2.2 |
| Russell | 5 | 345 | 47.5% | -5.3 |
| Laozi | 4 | 424 | 47.4% | -5.0 |
| Foucault | 4 | 379 | 47.2% | -5.1 |
| The Buddha | 5 | 325 | 47.1% | -5.7 |
| Montesquieu | 1 | 508 | 46.9% | -1.3 |
| Bentham | 3 | 436 | 46.8% | -3.3 |
| Zhuangzi | 2 | 538 | 46.7% | -1.6 |
| Smith | 5 | 337 | 46.6% | -6.2 |
| Avicenna | 3 | 444 | 45.9% | -4.2 |
| Schopenhauer | 2 | 505 | 45.9% | -2.3 |
| Heidegger | 5 | 351 | 45.6% | -7.2 |
| Popper | 2 | 472 | 45.6% | -2.7 |
| Ricardo | 2 | 501 | 45.3% | -2.9 |
| Luxemburg | 4 | 424 | 45.3% | -7.1 |
| Kuhn | 1 | 591 | 45.2% | -3.0 |
| Leibniz | 1 | 549 | 45.2% | -3.0 |
| Augustine | 5 | 317 | 45.1% | -7.7 |
| Mill | 4 | 427 | 43.3% | -9.0 |
| Malthus | 1 | 555 | 42.5% | -5.6 |
| Spinoza | 2 | 513 | 42.5% | -5.8 |
| Berkeley | 1 | 526 | 42.2% | -5.9 |
