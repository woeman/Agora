# Balance simulation report (duel combat)

Generated 2026-11-28T06:08:38.558Z · 3000 battles · seed 7 · 51.7s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.4%
- Battle length: p10 10.16s · median 14.92s · p90 24.02s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Adorno | 1 | 58.9% | 54.7%–62.9% | +10.4 | 689 |
| Plato | 4 | 61.9% | 57.2%–66.4% | +9.8 | 1637 |
| Locke | 3 | 58.3% | 53.6%–62.9% | +9.8 | 702 |
| Kant | 5 | 64.1% | 58.8%–69.1% | +9.3 | 1762 |
| Epicurus | 3 | 57.1% | 52.6%–61.6% | +8.6 | 625 |
| Spinoza | 2 | 39.6% | 35.4%–43.9% | -8.7 | 668 |
| Smith | 5 | 46.0% | 40.7%–51.3% | -8.8 | 1505 |
| Hayek | 3 | 39.3% | 35.0%–43.9% | -9.2 | 539 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6600 | 48.5% |
| 2 | 6074 | 48.3% |
| 3 | 5337 | 48.5% |
| 4 | 4890 | 52.0% |
| 5 | 4017 | 54.8% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Hellenic Order | 2248 | 53.4% | 38.0% |
| The Inner Citadel | 2256 | 52.5% | 43.5% |
| The Sovereign Council | 2174 | 52.5% | 35.7% |
| The Deconstructors | 2268 | 51.3% | 32.8% |
| The Abyss | 2265 | 51.0% | 35.5% |
| The Revolutionary Vanguard | 2255 | 50.0% | 33.5% |
| The Eastern Sages | 2288 | 49.3% | 32.8% |
| The Enlightened | 2244 | 49.2% | 31.0% |
| The Celestial Covenant | 2180 | 49.1% | 30.5% |
| The Architects of Reason | 2272 | 48.1% | 30.3% |
| The Logical Vanguard | 2246 | 46.8% | 33.2% |
| The Invisible Hand | 2222 | 46.6% | 29.3% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4067 | 51.9% | 1024 |
| Questioner | 4894 | 51.9% | 945 |
| Agitator | 4422 | 50.8% | 1131 |
| Reformer | 4419 | 50.4% | 647 |
| Visionary | 4379 | 48.3% | 1002 |
| Scholar | 4737 | 46.9% | 1068 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is desire the root of suffering? | 256 | 53.1% |
| Is pleasure the highest good? | 232 | 51.3% |
| Does history have a direction? | 236 | 49.2% |
| Is morality objective? | 214 | 49.1% |
| Does knowledge come from reason? | 203 | 48.3% |
| Is the state necessary? | 226 | 48.2% |
| Is there a self? | 231 | 46.8% |
| Are our choices truly free? | 242 | 46.7% |
| Can we know anything for certain? | 225 | 45.8% |
| Is human nature good? | 227 | 45.4% |
| Is death the end? | 239 | 45.2% |
| Should markets be free? | 251 | 45.0% |
| Does God exist? | 218 | 42.2% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Socrates 16.7%, Aristotle 16.7%, Seneca 16.7%, Ockham 50.0%, Leibniz 0.0%, Spinoza 50.0%, Hegel 33.3%, Kant 50.0%, Machiavelli 33.3%, Bacon 33.3%, Bentham 50.0%, Hume 0.0%, Malthus 33.3%, Ricardo 16.7%, Keynes 16.7%, Smith 33.3%, Gramsci 50.0%, Marx 33.3%, Kierkegaard 50.0%, Nietzsche 33.3%, Adorno 33.3%, Foucault 33.3%, Kuhn 50.0%, Popper 33.3%, Russell 16.7%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 100.0% | 96.3% | +3.8 |
| alliance | The Manifesto | 81.3% | 66.3% | +15.0 |
| alliance | The Scottish Enlightenment | 45.0% | 40.0% | +5.0 |
| alliance | The Stoic Succession | 73.8% | 70.0% | +3.8 |
| alliance | Radical Freedom | 43.8% | 35.0% | +8.8 |
| alliance | The Way | 56.3% | 43.8% | +12.5 |
| alliance | Faith and Reason | 63.7% | 56.3% | +7.5 |
| alliance | The Commentator | 43.8% | 30.0% | +13.8 |
| alliance | The Greatest Happiness | 58.8% | 60.0% | -1.3 |
| alliance | Principia and Tractatus | 67.5% | 66.3% | +1.3 |
| alliance | The Open Society | 21.3% | 15.0% | +6.3 |
| alliance | The Middle Way | 67.5% | 60.0% | +7.5 |
| alliance | The Continental Rationalists | 33.8% | 30.0% | +3.8 |
| rivalry | Duty against Self-overcoming | 61.3% | 65.0% | -3.8 |
| rivalry | Market against Class | 36.3% | 36.3% | +0.0 |
| rivalry | Order against Intervention | 27.5% | 26.3% | +1.3 |
| rivalry | Forms against Substances | 78.8% | 67.5% | +11.3 |
| rivalry | Reason against Experience | 21.3% | 31.3% | -10.0 |
| rivalry | Leviathan against Consent | 51.2% | 48.8% | +2.5 |
| rivalry | The Quarrel over The Rebel | 60.0% | 61.3% | -1.3 |
| rivalry | The Poker | 83.8% | 70.0% | +13.8 |
| rivalry | The Quarrel of 1766 | 22.5% | 28.7% | -6.3 |
| rivalry | The Cogito and Madness | 71.3% | 72.5% | -1.3 |
| rivalry | The Poverty of Philosophy | 13.8% | 13.8% | +0.0 |
| rivalry | The Corn Laws | 45.0% | 47.5% | -2.5 |
| rivalry | The System and the Individual | 73.8% | 70.0% | +3.8 |
| rivalry | The Same Hour in Berlin | 62.5% | 58.8% | +3.8 |
| rivalry | Duty against Consequence | 80.0% | 82.5% | -2.5 |
| rivalry | Matter and Perception | 70.0% | 76.3% | -6.3 |
| rivalry | Ritual and the Uncarved Block | 51.2% | 51.2% | +0.0 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Kant | 5 | 326 | 64.1% | 9.3 |
| Plato | 4 | 425 | 61.9% | 9.8 |
| The Buddha | 5 | 325 | 60.0% | 5.2 |
| Keynes | 4 | 374 | 59.1% | 7.0 |
| Nietzsche | 5 | 322 | 59.0% | 4.2 |
| Adorno | 1 | 542 | 58.9% | 10.4 |
| Locke | 3 | 427 | 58.3% | 9.8 |
| Marx | 5 | 333 | 58.3% | 3.4 |
| Aquinas | 4 | 364 | 58.0% | 5.9 |
| Epicurus | 3 | 462 | 57.1% | 8.6 |
| Hume | 5 | 338 | 57.1% | 2.3 |
| Socrates | 5 | 335 | 55.8% | 1.0 |
| Rousseau | 2 | 498 | 55.4% | 7.1 |
| Marcus | 5 | 353 | 54.7% | -0.2 |
| Hobbes | 5 | 335 | 54.6% | -0.2 |
| Wittgenstein | 4 | 384 | 53.6% | 1.6 |
| Epictetus | 2 | 499 | 53.5% | 5.2 |
| Hegel | 4 | 429 | 53.1% | 1.1 |
| Gramsci | 3 | 442 | 52.9% | 4.4 |
| Heraclitus | 2 | 470 | 52.3% | 4.0 |
| Bentham | 3 | 436 | 52.3% | 3.8 |
| Diogenes | 1 | 555 | 51.9% | 3.4 |
| Augustine | 5 | 317 | 51.1% | -3.7 |
| Kierkegaard | 1 | 555 | 51.0% | 2.5 |
| Sartre | 4 | 452 | 50.9% | -1.2 |
| Nāgārjuna | 1 | 557 | 50.6% | 2.2 |
| Seneca | 4 | 402 | 50.2% | -1.8 |
| Beauvoir | 3 | 424 | 49.8% | 1.2 |
| Foucault | 4 | 379 | 49.6% | -2.5 |
| Zhuangzi | 2 | 538 | 49.4% | 1.1 |
| Averroes | 2 | 498 | 49.0% | 0.7 |
| Russell | 5 | 345 | 49.0% | -5.9 |
| Camus | 3 | 431 | 49.0% | 0.4 |
| Heidegger | 5 | 351 | 48.4% | -6.4 |
| Montesquieu | 1 | 508 | 48.4% | -0.0 |
| Bacon | 2 | 517 | 48.4% | 0.1 |
| Luxemburg | 4 | 424 | 48.1% | -4.0 |
| Derrida | 2 | 572 | 48.1% | -0.2 |
| Kuhn | 1 | 591 | 48.1% | -0.4 |
| Pyrrho | 1 | 540 | 48.0% | -0.5 |
| Schopenhauer | 2 | 505 | 47.9% | -0.4 |
| Engels | 2 | 491 | 47.7% | -0.6 |
| Mill | 4 | 427 | 47.5% | -4.5 |
| Aristotle | 3 | 463 | 46.9% | -1.7 |
| Laozi | 4 | 424 | 46.7% | -5.4 |
| Avicenna | 3 | 444 | 46.6% | -1.9 |
| Proudhon | 1 | 565 | 46.4% | -2.1 |
| Machiavelli | 4 | 406 | 46.1% | -6.0 |
| Smith | 5 | 337 | 46.0% | -8.8 |
| Descartes | 3 | 455 | 45.7% | -2.8 |
| Malthus | 1 | 555 | 45.6% | -2.9 |
| Ricardo | 2 | 501 | 45.5% | -2.8 |
| Leibniz | 1 | 549 | 44.6% | -3.8 |
| Ockham | 1 | 557 | 44.2% | -4.3 |
| Berkeley | 1 | 526 | 43.9% | -4.5 |
| Popper | 2 | 472 | 42.8% | -5.5 |
| Confucius | 3 | 444 | 42.3% | -6.2 |
| Rawls | 3 | 454 | 42.1% | -6.5 |
| Spinoza | 2 | 513 | 39.6% | -8.7 |
| Hayek | 3 | 455 | 39.3% | -9.2 |
