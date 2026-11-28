# Balance simulation report

Generated 2026-11-28T06:14:22.503Z · 3000 battles · seed 7 · 78.1s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.2%
- Battle length: p10 11.24s · median 16.48s · p90 25.36s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Kant | 5 | 66.6% | 61.3%–71.5% | +14.3 | 1562 |
| Wittgenstein | 4 | 64.1% | 59.1%–68.7% | +10.9 | 1197 |
| Adorno | 1 | 59.2% | 55.0%–63.3% | +10.7 | 540 |
| Nietzsche | 5 | 61.5% | 56.1%–66.6% | +9.2 | 1753 |
| Laozi | 4 | 45.0% | 40.4%–49.8% | -8.1 | 1295 |
| Berkeley | 1 | 39.5% | 35.5%–43.8% | -9.0 | 615 |
| Smith | 5 | 43.0% | 37.8%–48.4% | -9.2 | 1556 |
| Mill | 4 | 43.8% | 39.2%–48.5% | -9.3 | 745 |
| The Buddha | 5 | 42.8% | 37.5%–48.2% | -9.5 | 723 |
| Heidegger | 5 | 40.7% | 35.7%–46.0% | -11.5 | 1607 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.6% |
| 2 | 6074 | 47.7% |
| 3 | 5337 | 50.0% |
| 4 | 4890 | 52.9% |
| 5 | 4017 | 52.2% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Inner Citadel | 2256 | 55.4% | 38.1% |
| The Hellenic Order | 2248 | 52.8% | 33.1% |
| The Sovereign Council | 2174 | 52.2% | 40.2% |
| The Abyss | 2265 | 50.5% | 30.2% |
| The Logical Vanguard | 2246 | 50.2% | 38.6% |
| The Deconstructors | 2268 | 50.1% | 26.8% |
| The Celestial Covenant | 2180 | 49.8% | 40.5% |
| The Architects of Reason | 2272 | 49.5% | 36.3% |
| The Revolutionary Vanguard | 2255 | 49.4% | 23.9% |
| The Eastern Sages | 2288 | 46.9% | 27.4% |
| The Invisible Hand | 2222 | 46.9% | 38.4% |
| The Enlightened | 2244 | 46.4% | 39.0% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 55.8% | 859 |
| Questioner | 4894 | 52.2% | 798 |
| Agitator | 4422 | 50.7% | 945 |
| Reformer | 4419 | 48.8% | 688 |
| Scholar | 4737 | 47.9% | 1188 |
| Visionary | 4379 | 44.9% | 1076 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is pleasure the highest good? | 232 | 53.9% |
| Is morality objective? | 214 | 51.9% |
| Does history have a direction? | 236 | 50.8% |
| Is the state necessary? | 226 | 50.0% |
| Does God exist? | 218 | 49.5% |
| Is there a self? | 231 | 48.5% |
| Should markets be free? | 251 | 48.2% |
| Is death the end? | 239 | 48.1% |
| Can we know anything for certain? | 225 | 47.1% |
| Is desire the root of suffering? | 256 | 46.5% |
| Are our choices truly free? | 242 | 46.3% |
| Does knowledge come from reason? | 203 | 44.8% |
| Is human nature good? | 227 | 43.6% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 33.3%, Aristotle 33.3%, Seneca 16.7%, Leibniz 33.3%, Hegel 50.0%, Kant 50.0%, Machiavelli 33.3%, Hume 33.3%, Malthus 50.0%, Ricardo 50.0%, Keynes 16.7%, Gramsci 50.0%, Marx 33.3%, Kierkegaard 50.0%, Nietzsche 33.3%, Foucault 33.3%, Popper 16.7%, Russell 50.0%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 98.8% | 98.8% | +0.0 |
| alliance | The Manifesto | 77.5% | 72.5% | +5.0 |
| alliance | The Scottish Enlightenment | 53.8% | 48.8% | +5.0 |
| alliance | The Stoic Succession | 85.0% | 80.0% | +5.0 |
| alliance | Radical Freedom | 48.8% | 43.8% | +5.0 |
| alliance | The Way | 51.2% | 42.5% | +8.8 |
| alliance | Faith and Reason | 82.5% | 68.8% | +13.8 |
| alliance | The Commentator | 58.8% | 38.8% | +20.0 |
| alliance | The Greatest Happiness | 46.3% | 38.8% | +7.5 |
| alliance | Principia and Tractatus | 75.0% | 76.3% | -1.3 |
| alliance | The Open Society | 30.0% | 21.3% | +8.8 |
| alliance | The Middle Way | 48.8% | 43.8% | +5.0 |
| alliance | The Continental Rationalists | 32.5% | 20.0% | +12.5 |
| rivalry | Duty against Self-overcoming | 65.0% | 61.3% | +3.8 |
| rivalry | Market against Class | 40.0% | 31.3% | +8.8 |
| rivalry | Order against Intervention | 30.0% | 37.5% | -7.5 |
| rivalry | Forms against Substances | 63.7% | 70.0% | -6.3 |
| rivalry | Reason against Experience | 25.0% | 21.3% | +3.8 |
| rivalry | Leviathan against Consent | 60.0% | 62.5% | -2.5 |
| rivalry | The Quarrel over The Rebel | 63.7% | 63.7% | +0.0 |
| rivalry | The Poker | 80.0% | 85.0% | -5.0 |
| rivalry | The Quarrel of 1766 | 33.8% | 23.8% | +10.0 |
| rivalry | The Cogito and Madness | 61.3% | 62.5% | -1.3 |
| rivalry | The Poverty of Philosophy | 18.8% | 21.3% | -2.5 |
| rivalry | The Corn Laws | 45.0% | 47.5% | -2.5 |
| rivalry | The System and the Individual | 78.8% | 75.0% | +3.8 |
| rivalry | The Same Hour in Berlin | 63.7% | 61.3% | +2.5 |
| rivalry | Duty against Consequence | 80.0% | 80.0% | +0.0 |
| rivalry | Matter and Perception | 73.8% | 83.8% | -10.0 |
| rivalry | Ritual and the Uncarved Block | 52.5% | 60.0% | -7.5 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Kant | 5 | 326 | 66.6% | 14.3 |
| Wittgenstein | 4 | 384 | 64.1% | 10.9 |
| Nietzsche | 5 | 322 | 61.5% | 9.2 |
| Aquinas | 4 | 364 | 60.7% | 7.6 |
| Plato | 4 | 425 | 60.2% | 7.1 |
| Adorno | 1 | 542 | 59.2% | 10.7 |
| Locke | 3 | 427 | 57.8% | 7.9 |
| Marcus | 5 | 353 | 57.8% | 5.5 |
| Marx | 5 | 333 | 57.1% | 4.8 |
| Keynes | 4 | 374 | 57.0% | 3.8 |
| Hobbes | 5 | 335 | 55.8% | 3.6 |
| Epictetus | 2 | 499 | 55.7% | 8.0 |
| Epicurus | 3 | 462 | 55.6% | 5.7 |
| Seneca | 4 | 402 | 55.5% | 2.3 |
| Hume | 5 | 338 | 55.3% | 3.1 |
| Socrates | 5 | 335 | 54.9% | 2.7 |
| Aristotle | 3 | 463 | 53.8% | 3.8 |
| Rawls | 3 | 454 | 53.3% | 3.3 |
| Pyrrho | 1 | 540 | 53.1% | 4.6 |
| Hegel | 4 | 429 | 52.9% | -0.2 |
| Nāgārjuna | 1 | 557 | 52.4% | 3.9 |
| Rousseau | 2 | 498 | 52.4% | 4.7 |
| Camus | 3 | 431 | 52.2% | 2.2 |
| Sartre | 4 | 452 | 50.4% | -2.7 |
| Machiavelli | 4 | 406 | 50.2% | -2.9 |
| Ockham | 1 | 557 | 49.9% | 1.3 |
| Foucault | 4 | 379 | 49.6% | -3.5 |
| Descartes | 3 | 455 | 49.2% | -0.7 |
| Proudhon | 1 | 565 | 49.0% | 0.5 |
| Heraclitus | 2 | 470 | 48.9% | 1.2 |
| Beauvoir | 3 | 424 | 48.8% | -1.2 |
| Bentham | 3 | 436 | 48.6% | -1.3 |
| Derrida | 2 | 572 | 48.6% | 0.9 |
| Averroes | 2 | 498 | 48.4% | 0.6 |
| Diogenes | 1 | 555 | 48.3% | -0.3 |
| Luxemburg | 4 | 424 | 48.1% | -5.0 |
| Engels | 2 | 491 | 48.1% | 0.3 |
| Bacon | 2 | 517 | 48.0% | 0.2 |
| Kierkegaard | 1 | 555 | 47.6% | -1.0 |
| Ricardo | 2 | 501 | 47.1% | -0.6 |
| Kuhn | 1 | 591 | 47.0% | -1.5 |
| Gramsci | 3 | 442 | 46.6% | -3.4 |
| Zhuangzi | 2 | 538 | 46.5% | -1.3 |
| Montesquieu | 1 | 508 | 46.5% | -2.1 |
| Augustine | 5 | 317 | 46.4% | -5.9 |
| Confucius | 3 | 444 | 45.5% | -4.5 |
| Malthus | 1 | 555 | 45.2% | -3.3 |
| Russell | 5 | 345 | 45.2% | -7.0 |
| Schopenhauer | 2 | 505 | 45.1% | -2.6 |
| Laozi | 4 | 424 | 45.0% | -8.1 |
| Leibniz | 1 | 549 | 45.0% | -3.6 |
| Avicenna | 3 | 444 | 44.6% | -5.4 |
| Mill | 4 | 427 | 43.8% | -9.3 |
| Hayek | 3 | 455 | 43.5% | -6.5 |
| Popper | 2 | 472 | 43.4% | -4.3 |
| Smith | 5 | 337 | 43.0% | -9.2 |
| The Buddha | 5 | 325 | 42.8% | -9.5 |
| Heidegger | 5 | 351 | 40.7% | -11.5 |
| Spinoza | 2 | 513 | 40.7% | -7.0 |
| Berkeley | 1 | 526 | 39.5% | -9.0 |
