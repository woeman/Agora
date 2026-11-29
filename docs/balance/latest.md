# Balance simulation report

Generated 2026-11-29T02:50:43.842Z · 3000 battles · seed 7 · 60.9s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.5%
- Battle length: p10 11.28s · median 16.54s · p90 25.68s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Augustine | 5 | 44.2% | 38.8%–49.7% | -8.0 | 1818 |
| Russell | 5 | 42.9% | 37.8%–48.2% | -9.3 | 2090 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.1% |
| 2 | 6074 | 48.3% |
| 3 | 5337 | 50.2% |
| 4 | 4890 | 52.7% |
| 5 | 4017 | 52.2% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Inner Citadel | 2256 | 54.3% | 35.7% |
| The Sovereign Council | 2174 | 52.7% | 39.7% |
| The Hellenic Order | 2248 | 52.4% | 31.0% |
| The Deconstructors | 2268 | 51.1% | 27.3% |
| The Abyss | 2265 | 50.7% | 29.6% |
| The Architects of Reason | 2272 | 50.0% | 35.1% |
| The Revolutionary Vanguard | 2255 | 49.7% | 23.1% |
| The Celestial Covenant | 2180 | 49.1% | 38.6% |
| The Logical Vanguard | 2246 | 48.8% | 37.4% |
| The Eastern Sages | 2288 | 48.6% | 29.2% |
| The Enlightened | 2244 | 46.9% | 38.6% |
| The Invisible Hand | 2222 | 45.8% | 37.7% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 54.9% | 836 |
| Questioner | 4894 | 52.1% | 790 |
| Agitator | 4422 | 50.5% | 942 |
| Reformer | 4419 | 49.8% | 737 |
| Visionary | 4379 | 46.8% | 1105 |
| Scholar | 4737 | 46.3% | 1194 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is pleasure the highest good? | 232 | 53.0% |
| Is desire the root of suffering? | 256 | 52.3% |
| Is morality objective? | 214 | 50.5% |
| Should markets be free? | 251 | 49.4% |
| Is death the end? | 239 | 49.4% |
| Can we know anything for certain? | 225 | 49.3% |
| Does history have a direction? | 236 | 49.2% |
| Is human nature good? | 227 | 48.5% |
| Is the state necessary? | 226 | 48.2% |
| Does God exist? | 218 | 46.8% |
| Does knowledge come from reason? | 203 | 46.3% |
| Are our choices truly free? | 242 | 45.5% |
| Is there a self? | 231 | 42.4% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 33.3%, Aristotle 33.3%, Seneca 16.7%, Leibniz 33.3%, Hegel 50.0%, Kant 50.0%, Machiavelli 33.3%, Hume 33.3%, Malthus 50.0%, Ricardo 50.0%, Keynes 16.7%, Smith 16.7%, Gramsci 50.0%, Marx 33.3%, Kierkegaard 50.0%, Nietzsche 33.3%, Foucault 33.3%, Russell 50.0%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 98.8% | 98.8% | +0.0 |
| alliance | The Manifesto | 76.3% | 67.5% | +8.8 |
| alliance | The Scottish Enlightenment | 60.0% | 51.2% | +8.8 |
| alliance | The Stoic Succession | 86.3% | 85.0% | +1.3 |
| alliance | Radical Freedom | 52.5% | 42.5% | +10.0 |
| alliance | The Way | 58.8% | 47.5% | +11.3 |
| alliance | Faith and Reason | 78.8% | 70.0% | +8.8 |
| alliance | The Commentator | 62.5% | 48.8% | +13.8 |
| alliance | The Greatest Happiness | 55.0% | 45.0% | +10.0 |
| alliance | Principia and Tractatus | 73.8% | 73.8% | +0.0 |
| alliance | The Open Society | 37.5% | 27.5% | +10.0 |
| alliance | The Middle Way | 55.0% | 56.3% | -1.3 |
| alliance | The Continental Rationalists | 35.0% | 25.0% | +10.0 |
| rivalry | Duty against Self-overcoming | 47.5% | 53.8% | -6.3 |
| rivalry | Market against Class | 40.0% | 30.0% | +10.0 |
| rivalry | Order against Intervention | 43.8% | 37.5% | +6.3 |
| rivalry | Forms against Substances | 56.3% | 66.3% | -10.0 |
| rivalry | Reason against Experience | 23.8% | 17.5% | +6.3 |
| rivalry | Leviathan against Consent | 63.7% | 63.7% | +0.0 |
| rivalry | The Quarrel over The Rebel | 60.0% | 62.5% | -2.5 |
| rivalry | The Poker | 78.8% | 78.8% | +0.0 |
| rivalry | The Quarrel of 1766 | 36.3% | 23.8% | +12.5 |
| rivalry | The Cogito and Madness | 66.3% | 66.3% | +0.0 |
| rivalry | The Poverty of Philosophy | 20.0% | 17.5% | +2.5 |
| rivalry | The Corn Laws | 36.3% | 45.0% | -8.8 |
| rivalry | The System and the Individual | 77.5% | 77.5% | +0.0 |
| rivalry | The Same Hour in Berlin | 62.5% | 63.7% | -1.3 |
| rivalry | Duty against Consequence | 68.8% | 65.0% | +3.8 |
| rivalry | Matter and Perception | 75.0% | 81.3% | -6.3 |
| rivalry | Ritual and the Uncarved Block | 56.3% | 58.8% | -2.5 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Wittgenstein | 4 | 384 | 60.2% | 7.3 |
| Kant | 5 | 326 | 59.8% | 7.6 |
| Aquinas | 4 | 364 | 59.6% | 6.7 |
| Plato | 4 | 425 | 59.5% | 6.6 |
| Marcus | 5 | 353 | 58.9% | 6.7 |
| Hobbes | 5 | 335 | 58.8% | 6.6 |
| Nietzsche | 5 | 322 | 58.7% | 6.5 |
| Locke | 3 | 427 | 56.9% | 6.7 |
| Hume | 5 | 338 | 56.5% | 4.3 |
| Keynes | 4 | 374 | 56.4% | 3.5 |
| Epicurus | 3 | 462 | 55.8% | 5.6 |
| Hegel | 4 | 429 | 55.0% | 2.1 |
| Adorno | 1 | 542 | 54.6% | 6.5 |
| Marx | 5 | 333 | 54.4% | 2.2 |
| Epictetus | 2 | 499 | 54.1% | 5.8 |
| Socrates | 5 | 335 | 54.0% | 1.8 |
| Seneca | 4 | 402 | 53.2% | 0.3 |
| Rawls | 3 | 454 | 53.1% | 2.9 |
| Rousseau | 2 | 498 | 52.4% | 4.1 |
| Beauvoir | 3 | 424 | 52.4% | 2.2 |
| Derrida | 2 | 572 | 51.6% | 3.3 |
| Nāgārjuna | 1 | 557 | 51.5% | 3.5 |
| Camus | 3 | 431 | 51.3% | 1.1 |
| Aristotle | 3 | 463 | 51.2% | 1.0 |
| Pyrrho | 1 | 540 | 51.1% | 3.0 |
| Sartre | 4 | 452 | 50.2% | -2.7 |
| Foucault | 4 | 379 | 49.9% | -3.0 |
| Averroes | 2 | 498 | 49.8% | 1.5 |
| Diogenes | 1 | 555 | 49.7% | 1.7 |
| Engels | 2 | 491 | 49.3% | 1.0 |
| Kierkegaard | 1 | 555 | 49.2% | 1.1 |
| Gramsci | 3 | 442 | 49.1% | -1.1 |
| Proudhon | 1 | 565 | 49.0% | 1.0 |
| Machiavelli | 4 | 406 | 49.0% | -3.9 |
| Descartes | 3 | 455 | 49.0% | -1.2 |
| Heraclitus | 2 | 470 | 48.9% | 0.7 |
| Montesquieu | 1 | 508 | 48.4% | 0.4 |
| Leibniz | 1 | 549 | 48.3% | 0.2 |
| Laozi | 4 | 424 | 48.1% | -4.8 |
| The Buddha | 5 | 325 | 48.0% | -4.2 |
| Bentham | 3 | 436 | 47.9% | -2.3 |
| Luxemburg | 4 | 424 | 47.9% | -5.0 |
| Zhuangzi | 2 | 538 | 47.6% | -0.7 |
| Ockham | 1 | 557 | 47.4% | -0.7 |
| Confucius | 3 | 444 | 47.3% | -2.9 |
| Schopenhauer | 2 | 505 | 47.1% | -1.1 |
| Bacon | 2 | 517 | 46.2% | -2.0 |
| Ricardo | 2 | 501 | 45.9% | -2.4 |
| Smith | 5 | 337 | 45.7% | -6.5 |
| Mill | 4 | 427 | 45.7% | -7.2 |
| Kuhn | 1 | 591 | 45.3% | -2.7 |
| Avicenna | 3 | 444 | 45.3% | -4.9 |
| Heidegger | 5 | 351 | 44.4% | -7.8 |
| Augustine | 5 | 317 | 44.2% | -8.0 |
| Popper | 2 | 472 | 43.9% | -4.4 |
| Hayek | 3 | 455 | 43.1% | -7.1 |
| Russell | 5 | 345 | 42.9% | -9.3 |
| Spinoza | 2 | 513 | 42.5% | -5.8 |
| Berkeley | 1 | 526 | 41.4% | -6.6 |
| Malthus | 1 | 555 | 40.7% | -7.3 |
