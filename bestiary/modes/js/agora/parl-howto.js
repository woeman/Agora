// =====================================================================
// PARLIAMENT · HOW TO PLAY — the pages of its tutorial, as a plain script (window.AgoraParlHowto) so the root game
// (classic scripts) and the modes page (modules) can both show them through tutorial.js.
// Pictures are emoji only: the two pages live at different depths and a relative path would break on one of them.
// =====================================================================
(function () {
  'use strict';
  const dot = c => `<i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${c};box-shadow:0 0 8px ${c};margin:0 3px -1px"></i>`;
  window.AgoraParlHowto = [
    {icon: '🏛', title: 'The House sits', text: 'Each round the House debates one motion, a real question such as “Is the state necessary?”. Seven motions make a session.',
      list: [['👍', 'Aye or Nay:', 'tap a side before the debate. Your rivals argue the other.']]},
    {icon: '🪑', title: 'Your crowd', text: 'The shop only offers thinkers from your side of the House, plus crossbenchers who never took a stand on this motion.',
      list: [['⛁', 'Crossbenchers', 'cost 1 gold more than their usual price.'], ['↔', 'Change sides', 'before the debate and the crowd follows you.']]},
    {icon: '✋', title: 'Nobody crosses the floor', text: 'Your members sit on the benches facing the other side. Every argument is a spell cast from the hands, and a persuaded member sinks back onto the bench.',
      dia: `Spell colour by cost: ${dot('#dfe6ee')}1 ${dot('#3dff86')}2 ${dot('#4a9bff')}3 ${dot('#b85cff')}4 ${dot('#ffc21a')}5`},
    {icon: '⭐', title: 'Reputation', text: 'You start with 16 reputation. Lose a debate and you lose some of it.',
      list: [['🏁', 'Win the session', 'by reaching the end of the seven motions with reputation left.'], ['📜', 'Tenets:', 'twice in a session you pick a tenet, a rule that changes which crowds argue best.']]},
    {icon: '🗣', title: 'Ready', text: 'Buy, place and level up as in the other modes: three of the same thinker make a stronger one. Then start the debate and watch the House argue.'},
  ];
})();
