// Three goals at a time. Finish all three to unlock the next board.
const BOARDS = [
  { name: 'Driftwood', deck: '#5a2b2f', scarf: '#ff5f57' },
  { name: 'Amber', deck: '#c9731c', scarf: '#ffc24b' },
  { name: 'Orchid', deck: '#7b2d8e', scarf: '#e879f9' },
  { name: 'Ember', deck: '#a1191f', scarf: '#ff8a3d' },
  { name: 'Moonstone', deck: '#d9d3ea', scarf: '#8fd3ff' },
];

// [stat, target, text]. Stats count within a single run.
const GOAL_SETS = [
  [['distance', 300, 'Travel 300 m'], ['flips', 1, 'Land a backflip'], ['grabs', 1, 'Land a grab']],
  [['distance', 800, 'Travel 800 m'], ['grind', 30, 'Grind 30 m'], ['chasms', 2, 'Clear 2 chasms']],
  [['flips', 5, 'Land 5 flips'], ['walls', 2, 'Ride 2 ruined walls'], ['score', 3000, 'Score 3000']],
  [['double', 1, 'Land a double flip'], ['distance', 1500, 'Travel 1500 m'], ['grind', 100, 'Grind 100 m']],
  [['chasms', 8, 'Clear 8 chasms'], ['grabs', 8, 'Land 8 grabs'], ['score', 12000, 'Score 12000']],
];

const Progress = (() => {
  let data = { level: 0, board: 0, done: [], best: 0 };
  try { Object.assign(data, JSON.parse(localStorage.getItem('dykuma') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('dykuma', JSON.stringify(data)); } catch (e) {} };

  return {
    data,
    current: () => GOAL_SETS[data.level] || [],
    isDone: i => data.done.includes(i),
    board: () => BOARDS[data.board],
    unlocked: () => Math.min(data.level + 1, BOARDS.length),
    cycleBoard() { data.board = (data.board + 1) % this.unlocked(); save(); },
    // Returns messages for anything newly completed.
    check(stats) {
      const messages = [];
      this.current().forEach(([stat, target, text], i) => {
        if (!data.done.includes(i) && stats[stat] >= target) {
          data.done.push(i);
          messages.push('Goal: ' + text);
        }
      });
      if (messages.length) save();
      return messages;
    },
    // Called between runs, so a new set never completes mid-run.
    endRun(score) {
      data.best = Math.max(data.best, Math.floor(score));
      let unlocked = null;
      if (GOAL_SETS[data.level] && data.done.length === 3) {
        data.level++;
        data.done = [];
        if (BOARDS[data.level]) { data.board = data.level; unlocked = BOARDS[data.level].name; }
      }
      save();
      return unlocked;
    },
  };
})();
