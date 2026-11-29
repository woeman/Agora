# Balance simulation report

Generated 2026-11-29T02:01:37.432Z · 3000 battles · seed 7 · 57.8s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.4%
- Battle length: p10 11.24s · median 16.42s · p90 25.34s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Kant | 5 | 65.3% | 60.0%–70.3% | +12.9 | 1599 |
| Wittgenstein | 4 | 63.5% | 58.6%–68.2% | +10.9 | 1274 |
| Adorno | 1 | 59.2% | 55.0%–63.3% | +10.9 | 550 |
| Plato | 4 | 63.3% | 58.6%–67.7% | +10.6 | 1852 |
| Epictetus | 2 | 57.3% | 52.9%–61.6% | +9.1 | 709 |
| Laozi | 4 | 44.6% | 39.9%–49.3% | -8.1 | 1303 |
| Spinoza | 2 | 40.0% | 35.8%–44.3% | -8.2 | 762 |
| The Buddha | 5 | 43.7% | 38.4%–49.1% | -8.7 | 732 |
| Smith | 5 | 43.0% | 37.8%–48.4% | -9.4 | 1581 |
| Mill | 4 | 42.2% | 37.6%–46.9% | -10.5 | 739 |
| Berkeley | 1 | 37.8% | 33.8%–42.1% | -10.5 | 579 |
| Heidegger | 5 | 39.6% | 34.6%–44.8% | -12.8 | 1618 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.4% |
| 2 | 6074 | 48.2% |
| 3 | 5337 | 50.0% |
| 4 | 4890 | 52.5% |
| 5 | 4017 | 52.4% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Inner Citadel | 2256 | 54.5% | 36.7% |
| The Hellenic Order | 2248 | 53.0% | 32.6% |
| The Sovereign Council | 2174 | 52.3% | 40.3% |
| The Abyss | 2265 | 50.5% | 30.2% |
| The Logical Vanguard | 2246 | 50.5% | 38.4% |
| The Deconstructors | 2268 | 50.2% | 27.2% |
| The Architects of Reason | 2272 | 50.0% | 36.6% |
| The Celestial Covenant | 2180 | 50.0% | 40.1% |
| The Revolutionary Vanguard | 2255 | 49.4% | 23.2% |
| The Eastern Sages | 2288 | 47.7% | 27.6% |
| The Invisible Hand | 2222 | 46.3% | 38.0% |
| The Enlightened | 2244 | 45.7% | 37.9% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 55.3% | 865 |
| Questioner | 4894 | 52.7% | 815 |
| Agitator | 4422 | 50.2% | 948 |
| Reformer | 4419 | 49.3% | 698 |
| Scholar | 4737 | 47.7% | 1173 |
| Visionary | 4379 | 45.1% | 1073 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is pleasure the highest good? | 232 | 53.9% |
| Is morality objective? | 214 | 50.5% |
| Does history have a direction? | 236 | 50.4% |
| Should markets be free? | 251 | 48.6% |
| Is death the end? | 239 | 48.1% |
| Can we know anything for certain? | 225 | 48.0% |
| Are our choices truly free? | 242 | 47.9% |
| Is the state necessary? | 226 | 47.8% |
| Is desire the root of suffering? | 256 | 46.5% |
| Does God exist? | 218 | 46.3% |
| Is there a self? | 231 | 45.5% |
| Does knowledge come from reason? | 203 | 44.8% |
| Is human nature good? | 227 | 44.5% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 33.3%, Aristotle 33.3%, Seneca 16.7%, Leibniz 33.3%, Hegel 50.0%, Kant 50.0%, Machiavelli 33.3%, Hume 33.3%, Malthus 50.0%, Ricardo 50.0%, Keynes 16.7%, Gramsci 50.0%, Marx 33.3%, Kierkegaard 50.0%, Nietzsche 33.3%, Foucault 33.3%, Popper 16.7%, Russell 50.0%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 97.5% | 95.0% | +2.5 |
| alliance | The Manifesto | 76.3% | 71.3% | +5.0 |
| alliance | The Scottish Enlightenment | 53.8% | 45.0% | +8.8 |
| alliance | The Stoic Succession | 82.5% | 81.3% | +1.3 |
| alliance | Radical Freedom | 56.3% | 50.0% | +6.3 |
| alliance | The Way | 55.0% | 51.2% | +3.8 |
| alliance | Faith and Reason | 82.5% | 71.3% | +11.3 |
| alliance | The Commentator | 61.3% | 41.3% | +20.0 |
| alliance | The Greatest Happiness | 47.5% | 37.5% | +10.0 |
| alliance | Principia and Tractatus | 78.8% | 73.8% | +5.0 |
| alliance | The Open Society | 30.0% | 20.0% | +10.0 |
| alliance | The Middle Way | 46.3% | 41.3% | +5.0 |
| alliance | The Continental Rationalists | 30.0% | 22.5% | +7.5 |
| rivalry | Duty against Self-overcoming | 60.0% | 61.3% | -1.3 |
| rivalry | Market against Class | 37.5% | 31.3% | +6.3 |
| rivalry | Order against Intervention | 31.3% | 37.5% | -6.3 |
| rivalry | Forms against Substances | 63.7% | 71.3% | -7.5 |
| rivalry | Reason against Experience | 20.0% | 20.0% | +0.0 |
| rivalry | Leviathan against Consent | 57.5% | 55.0% | +2.5 |
| rivalry | The Quarrel over The Rebel | 63.7% | 63.7% | +0.0 |
| rivalry | The Poker | 81.3% | 83.8% | -2.5 |
| rivalry | The Quarrel of 1766 | 37.5% | 28.7% | +8.8 |
| rivalry | The Cogito and Madness | 62.5% | 70.0% | -7.5 |
| rivalry | The Poverty of Philosophy | 23.8% | 18.8% | +5.0 |
| rivalry | The Corn Laws | 46.3% | 48.8% | -2.5 |
| rivalry | The System and the Individual | 76.3% | 78.8% | -2.5 |
| rivalry | The Same Hour in Berlin | 65.0% | 58.8% | +6.3 |
| rivalry | Duty against Consequence | 78.8% | 80.0% | -1.3 |
| rivalry | Matter and Perception | 71.3% | 86.3% | -15.0 |
| rivalry | Ritual and the Uncarved Block | 53.8% | 63.7% | -10.0 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Kant | 5 | 326 | 65.3% | 12.9 |
| Wittgenstein | 4 | 384 | 63.5% | 10.9 |
| Plato | 4 | 425 | 63.3% | 10.6 |
| Aquinas | 4 | 364 | 60.2% | 7.5 |
| Nietzsche | 5 | 322 | 59.6% | 7.2 |
| Adorno | 1 | 542 | 59.2% | 10.9 |
| Marx | 5 | 333 | 58.3% | 5.8 |
| Socrates | 5 | 335 | 57.9% | 5.5 |
| Epictetus | 2 | 499 | 57.3% | 9.1 |
| Marcus | 5 | 353 | 56.9% | 4.5 |
| Locke | 3 | 427 | 56.9% | 6.9 |
| Hume | 5 | 338 | 56.8% | 4.4 |
| Hobbes | 5 | 335 | 56.4% | 4.0 |
| Keynes | 4 | 374 | 56.1% | 3.5 |
| Epicurus | 3 | 462 | 55.8% | 5.9 |
| Hegel | 4 | 429 | 55.7% | 3.0 |
| Rousseau | 2 | 498 | 53.2% | 5.0 |
| Rawls | 3 | 454 | 53.1% | 3.1 |
| Nāgārjuna | 1 | 557 | 52.6% | 4.2 |
| Seneca | 4 | 402 | 52.2% | -0.4 |
| Beauvoir | 3 | 424 | 52.1% | 2.2 |
| Aristotle | 3 | 463 | 52.1% | 2.1 |
| Sartre | 4 | 452 | 51.1% | -1.6 |
| Pyrrho | 1 | 540 | 50.9% | 2.6 |
| Descartes | 3 | 455 | 50.3% | 0.4 |
| Averroes | 2 | 498 | 50.0% | 1.8 |
| Camus | 3 | 431 | 49.7% | -0.3 |
| Engels | 2 | 491 | 49.3% | 1.1 |
| Proudhon | 1 | 565 | 49.2% | 0.8 |
| Kierkegaard | 1 | 555 | 49.2% | 0.8 |
| Ockham | 1 | 557 | 48.8% | 0.5 |
| Machiavelli | 4 | 406 | 48.8% | -3.9 |
| Zhuangzi | 2 | 538 | 48.7% | 0.5 |
| Bentham | 3 | 436 | 48.6% | -1.3 |
| Derrida | 2 | 572 | 48.6% | 0.4 |
| Kuhn | 1 | 591 | 48.6% | 0.2 |
| Heraclitus | 2 | 470 | 47.7% | -0.5 |
| Montesquieu | 1 | 508 | 47.6% | -0.7 |
| Diogenes | 1 | 555 | 47.6% | -0.8 |
| Foucault | 4 | 379 | 47.5% | -5.2 |
| Luxemburg | 4 | 424 | 46.9% | -5.7 |
| Ricardo | 2 | 501 | 46.9% | -1.3 |
| Bacon | 2 | 517 | 46.8% | -1.4 |
| Schopenhauer | 2 | 505 | 46.3% | -1.8 |
| Confucius | 3 | 444 | 46.2% | -3.8 |
| Augustine | 5 | 317 | 46.1% | -6.4 |
| Avicenna | 3 | 444 | 45.7% | -4.2 |
| Gramsci | 3 | 442 | 45.7% | -4.3 |
| Russell | 5 | 345 | 45.5% | -6.9 |
| Leibniz | 1 | 549 | 45.4% | -3.0 |
| Laozi | 4 | 424 | 44.6% | -8.1 |
| The Buddha | 5 | 325 | 43.7% | -8.7 |
| Popper | 2 | 472 | 43.4% | -4.8 |
| Malthus | 1 | 555 | 43.4% | -4.9 |
| Hayek | 3 | 455 | 43.3% | -6.7 |
| Smith | 5 | 337 | 43.0% | -9.4 |
| Mill | 4 | 427 | 42.2% | -10.5 |
| Spinoza | 2 | 513 | 40.0% | -8.2 |
| Heidegger | 5 | 351 | 39.6% | -12.8 |
| Berkeley | 1 | 526 | 37.8% | -10.5 |
