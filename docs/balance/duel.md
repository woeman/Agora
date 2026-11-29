# Balance simulation report (duel combat)

Generated 2026-11-29T13:15:45.667Z · 3000 battles · seed 7 · 91.8s headless.

**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.

- Timeouts (48s limit, decided on remaining Conviction): 0.3%
- Battle length: p10 10.48s · median 15.66s · p90 24.4s
- Ability errors caught: 0
- Champions that never cast: none

## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)

| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |
|---|---|---|---|---|---|
| Socrates | 5 | 63.4% | 57.7%–68.7% | +9.4 | 1604 |
| Locke | 3 | 57.4% | 52.5%–62.2% | +8.0 | 562 |
| Berkeley | 1 | 40.4% | 36.2%–44.7% | -8.5 | 589 |
| Avicenna | 3 | 39.8% | 35.1%–44.7% | -9.6 | 513 |

## By cost

| Cost | n | Win rate |
|---|---|---|
| 1 | 6892 | 48.9% |
| 2 | 5887 | 48.3% |
| 3 | 5607 | 49.4% |
| 4 | 4671 | 51.1% |
| 5 | 3947 | 53.9% |

## By faction

| Faction | n | Win rate | Survival |
|---|---|---|---|
| The Inner Citadel | 2002 | 53.2% | 37.4% |
| The Sovereign Council | 2021 | 52.4% | 39.4% |
| The Hellenic Order | 1981 | 52.4% | 32.3% |
| The Revolutionary Vanguard | 2057 | 52.0% | 28.2% |
| The Abyss | 1983 | 50.6% | 31.5% |
| The Deconstructors | 1961 | 50.4% | 29.1% |
| The Spectacle | 2900 | 50.1% | 33.0% |
| The Eastern Sages | 2012 | 49.9% | 30.4% |
| The Logical Vanguard | 2004 | 49.3% | 38.8% |
| The Architects of Reason | 1998 | 48.9% | 33.0% |
| The Invisible Hand | 2039 | 47.5% | 36.4% |
| The Enlightened | 2044 | 47.0% | 35.1% |
| The Celestial Covenant | 2002 | 46.4% | 33.7% |

## By role

| Role | n | Win rate | Avg damage |
|---|---|---|---|
| Bulwark | 4016 | 53.2% | 901 |
| Questioner | 4741 | 53.0% | 783 |
| Agitator | 4378 | 50.8% | 983 |
| Reformer | 4479 | 49.9% | 708 |
| Scholar | 4721 | 47.0% | 1181 |
| Visionary | 4669 | 46.6% | 1121 |

## Motion: how often the team arguing "your" side wins

| Motion | n | Team-0 win rate |
|---|---|---|
| Is human nature good? | 217 | 53.0% |
| Is pleasure the highest good? | 241 | 51.9% |
| Does knowledge come from reason? | 219 | 51.6% |
| Is the image more real than the thing? | 196 | 51.5% |
| Can we know anything for certain? | 223 | 51.1% |
| Is morality objective? | 225 | 51.1% |
| Is the state necessary? | 198 | 50.5% |
| Does history have a direction? | 209 | 50.2% |
| Should markets be free? | 198 | 50.0% |
| Are our choices truly free? | 219 | 49.8% |
| Is death the end? | 202 | 49.0% |
| Is there a self? | 222 | 47.7% |
| Does God exist? | 229 | 47.2% |
| Is desire the root of suffering? | 202 | 44.1% |

## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)

Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: Seneca 33.3%, Avicenna 33.3%, Ricardo 50.0%, Gramsci 0.0%, Sartre 33.3%, Nietzsche 33.3%, Foucault 33.3%, Zhuangzi 50.0%, Watts 50.0%.

## Entanglements: the same match-ups with the system on and off (80 each)

For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).

| Type | Entanglement | Win rate on | off | Uplift |
|---|---|---|---|---|
| alliance | The Athenian Lineage | 97.5% | 93.8% | +3.8 |
| alliance | The Manifesto | 86.3% | 73.8% | +12.5 |
| alliance | The Scottish Enlightenment | 63.7% | 52.5% | +11.3 |
| alliance | The Stoic Succession | 86.3% | 83.8% | +2.5 |
| alliance | Radical Freedom | 55.0% | 51.2% | +3.8 |
| alliance | The Way | 52.5% | 46.3% | +6.3 |
| alliance | Faith and Reason | 76.3% | 62.5% | +13.8 |
| alliance | The Commentator | 53.8% | 38.8% | +15.0 |
| alliance | The Greatest Happiness | 50.0% | 41.3% | +8.8 |
| alliance | Principia and Tractatus | 78.8% | 71.3% | +7.5 |
| alliance | The Open Society | 45.0% | 37.5% | +7.5 |
| alliance | The Middle Way | 63.7% | 61.3% | +2.5 |
| alliance | The Continental Rationalists | 38.8% | 28.7% | +10.0 |
| alliance | The Commodity Form | 78.8% | 65.0% | +13.8 |
| alliance | The Zen Broadcast | 48.8% | 43.8% | +5.0 |
| alliance | Nothing Outside the Text | 55.0% | 55.0% | +0.0 |
| rivalry | Duty against Self-overcoming | 55.0% | 60.0% | -5.0 |
| rivalry | Market against Class | 51.2% | 35.0% | +16.3 |
| rivalry | Order against Intervention | 36.3% | 40.0% | -3.8 |
| rivalry | Forms against Substances | 67.5% | 63.7% | +3.8 |
| rivalry | Reason against Experience | 26.3% | 33.8% | -7.5 |
| rivalry | Leviathan against Consent | 61.3% | 61.3% | +0.0 |
| rivalry | The Quarrel over The Rebel | 61.3% | 58.8% | +2.5 |
| rivalry | The Poker | 66.3% | 72.5% | -6.3 |
| rivalry | The Quarrel of 1766 | 17.5% | 27.5% | -10.0 |
| rivalry | The Cogito and Madness | 62.5% | 62.5% | +0.0 |
| rivalry | The Poverty of Philosophy | 11.3% | 11.3% | +0.0 |
| rivalry | The Corn Laws | 45.0% | 47.5% | -2.5 |
| rivalry | The System and the Individual | 78.8% | 78.8% | +0.0 |
| rivalry | The Same Hour in Berlin | 72.5% | 75.0% | -2.5 |
| rivalry | Duty against Consequence | 76.3% | 80.0% | -3.8 |
| rivalry | Matter and Perception | 80.0% | 78.8% | +1.3 |
| rivalry | Ritual and the Uncarved Block | 38.8% | 42.5% | -3.8 |
| rivalry | The Cave and the Simulacrum | 45.0% | 48.8% | -3.8 |
| rivalry | The Producers and the Producers | 46.3% | 40.0% | +6.3 |
| rivalry | Message against Meaning | 27.5% | 25.0% | +2.5 |

## All champions

| Champion | Cost | n | Win rate | vs tier |
|---|---|---|---|---|
| Socrates | 5 | 292 | 63.4% | 9.4 |
| Kant | 5 | 296 | 61.5% | 7.5 |
| Plato | 4 | 386 | 59.1% | 7.8 |
| Marx | 5 | 310 | 58.4% | 4.4 |
| Nietzsche | 5 | 295 | 57.6% | 3.7 |
| Wittgenstein | 4 | 337 | 57.6% | 6.3 |
| Locke | 3 | 397 | 57.4% | 8.0 |
| Hume | 5 | 303 | 57.4% | 3.5 |
| Marcus | 5 | 313 | 56.9% | 2.9 |
| Watts | 1 | 487 | 56.1% | 7.1 |
| Keynes | 4 | 339 | 55.8% | 4.5 |
| Aquinas | 4 | 333 | 55.6% | 4.3 |
| Russell | 5 | 285 | 55.4% | 1.5 |
| Barthes | 2 | 462 | 54.8% | 6.4 |
| Pyrrho | 1 | 510 | 54.7% | 5.8 |
| Foucault | 4 | 345 | 54.5% | 3.3 |
| Hobbes | 5 | 312 | 53.8% | -0.1 |
| Epictetus | 2 | 419 | 53.5% | 5.1 |
| Seneca | 4 | 360 | 53.1% | 1.8 |
| Adorno | 1 | 498 | 53.0% | 4.1 |
| Gramsci | 3 | 417 | 53.0% | 3.6 |
| Rousseau | 2 | 477 | 52.8% | 4.5 |
| Proudhon | 1 | 486 | 52.3% | 3.3 |
| Nāgārjuna | 1 | 465 | 52.3% | 3.3 |
| Confucius | 3 | 407 | 52.1% | 2.7 |
| Hegel | 4 | 366 | 51.9% | 0.7 |
| Bentham | 3 | 386 | 51.3% | 1.9 |
| Luxemburg | 4 | 377 | 51.2% | -0.0 |
| Montesquieu | 1 | 486 | 51.0% | 2.1 |
| Schopenhauer | 2 | 441 | 51.0% | 2.7 |
| Rawls | 3 | 426 | 50.7% | 1.3 |
| Kierkegaard | 1 | 472 | 50.4% | 1.5 |
| Camus | 3 | 419 | 49.9% | 0.5 |
| Debord | 3 | 402 | 49.8% | 0.3 |
| The Buddha | 5 | 306 | 49.7% | -4.3 |
| Zhuangzi | 2 | 466 | 49.4% | 1.0 |
| Hayek | 3 | 414 | 48.6% | -0.9 |
| Beauvoir | 3 | 369 | 48.5% | -0.9 |
| Heraclitus | 2 | 446 | 48.4% | 0.1 |
| Epicurus | 3 | 400 | 48.3% | -1.2 |
| Diogenes | 1 | 475 | 48.2% | -0.7 |
| Descartes | 3 | 393 | 47.8% | -1.6 |
| Derrida | 2 | 456 | 47.8% | -0.5 |
| Heidegger | 5 | 293 | 47.8% | -6.2 |
| McLuhan | 3 | 393 | 47.6% | -1.8 |
| Engels | 2 | 467 | 47.3% | -1.0 |
| Aristotle | 3 | 382 | 47.1% | -2.3 |
| Augustine | 5 | 342 | 47.1% | -6.9 |
| Postman | 1 | 495 | 47.1% | -1.9 |
| Ricardo | 2 | 460 | 46.7% | -1.6 |
| Machiavelli | 4 | 349 | 46.7% | -4.5 |
| Bacon | 2 | 466 | 46.6% | -1.8 |
| Smith | 5 | 310 | 46.5% | -7.5 |
| Ockham | 1 | 498 | 46.4% | -2.6 |
| Rand | 4 | 371 | 46.4% | -4.9 |
| Baudrillard | 5 | 290 | 46.2% | -7.8 |
| Kuhn | 1 | 492 | 45.5% | -3.4 |
| Laozi | 4 | 368 | 45.4% | -5.9 |
| Sartre | 4 | 356 | 45.2% | -6.0 |
| Leibniz | 1 | 507 | 45.2% | -3.8 |
| Averroes | 2 | 427 | 44.7% | -3.6 |
| Mill | 4 | 384 | 43.8% | -7.5 |
| Spinoza | 2 | 436 | 43.1% | -5.2 |
| Malthus | 1 | 516 | 42.6% | -6.3 |
| Popper | 2 | 464 | 42.0% | -6.3 |
| Berkeley | 1 | 505 | 40.4% | -8.5 |
| Avicenna | 3 | 402 | 39.8% | -9.6 |
