export const MODES = {
  hoop: { name: 'Shoot at a hoop', short: 'Hoop shooting', move: 'shoot', need: 'Ball and hoop', about: 'Counts every shot, tells makes from misses and scores your form.',
    place: 'Put the phone on a stand to the side, so you and the rim are both in the picture the whole time. Keep it still.' },
  form: { name: 'Shooting form', short: 'Form shooting', move: 'shoot', need: 'No hoop needed', about: 'Counts your shooting motions and checks knees, elbow, release and follow-through. Works with or without a ball.',
    place: 'Stand side-on, with your shooting arm nearest the phone, about 3 metres away. Your whole body should be visible, with space above your hands.' },
  dribble: { name: 'Dribbling', short: 'Dribbling', move: 'dribble', need: 'Ball only', about: 'Counts dribbles for each hand, plus pace, rhythm, crossovers and stance.',
    place: 'Face the phone from 2 to 3 metres away, with both hands and your knees in the picture. Stay on one spot, because swinging arms can count too.' },
  jump: { name: 'Vertical jump', short: 'Jumps', move: 'jump', need: 'No equipment', about: 'Counts your jumps and estimates how high you get.',
    place: 'Stand about 3 metres away with your feet and head in the picture. Stand tall for a second before each jump.' }
};
export const SPOTS = { ft: 'Free throw', close: 'Close range', lw: 'Left wing', rw: 'Right wing', lc: 'Left corner', rc: 'Right corner', top: 'Top of the arc' };

// goal: [what, how many]
export const DRILLS = [
  { id: 'freeze', name: 'Frozen follow-through', mode: 'form', kit: 'No ball', goal: ['shots', 15], steps: ['Go through your full shot without a ball.', 'Finish with a straight arm and a relaxed wrist, fingers pointing down at the rim.', 'Hold the finish for one full second before you lower your arm.'] },
  { id: 'onehand', name: 'One-hand form shots', mode: 'form', kit: 'Ball', goal: ['shots', 20], skip: ['knee', 'rhythm'], steps: ['Rest the ball on your shooting hand with your elbow bent to about 90°.', 'Keep the other hand behind your back.', 'Push straight up with backspin and catch the ball again.'] },
  { id: 'wall', name: 'High wall shots', mode: 'form', kit: 'Ball and wall', goal: ['shots', 25], steps: ['Pick a mark on a wall, about 3 metres up.', 'Stand 2 metres back and shoot at the mark with a high arc.', 'Reach full extension every time.'] },
  { id: 'chair', name: 'Legs first', mode: 'form', kit: 'No ball', goal: ['shots', 15], steps: ['Bend your knees as if you were about to sit on a chair.', 'Drive up and let the shot follow from your legs in one motion.', 'Land on the same spot you left.'] },
  { id: 'close', name: 'Close-range 25', mode: 'hoop', kit: 'Hoop', goal: ['shots', 25], spot: 'close', steps: ['Start one big step from the rim.', 'Aim for clean makes that do not touch the rim.', 'Take a step back after five makes in a row.'] },
  { id: 'free', name: 'Free throw set', mode: 'hoop', kit: 'Hoop', goal: ['shots', 20], spot: 'ft', steps: ['Use the same routine before every shot: breathe, dribble, look, shoot.', 'Shoot in pairs, as you would in a game.', 'Write a target in your head and beat your last session.'] },
  { id: 'ten', name: 'First to ten', mode: 'hoop', kit: 'Hoop', goal: ['makes', 10], steps: ['Pick one spot and stay there.', 'Shoot until you have ten makes.', 'Next time, try to need fewer shots.'] },
  { id: 'poundr', name: 'Right-hand pounds', mode: 'dribble', kit: 'Ball', goal: ['dribbles', 60], steps: ['Stay low with your chest up.', 'Dribble hard at knee height with your right hand.', 'Look at the phone and not at the ball.'] },
  { id: 'poundl', name: 'Left-hand pounds', mode: 'dribble', kit: 'Ball', goal: ['dribbles', 60], steps: ['Stay low with your chest up.', 'Dribble hard at knee height with your left hand.', 'Keep the same rhythm as with your right.'] },
  { id: 'cross', name: 'Crossover rhythm', mode: 'dribble', kit: 'Ball', goal: ['dribbles', 80], steps: ['Dribble once on the right, cross over, dribble once on the left.', 'Keep the crossover below your knees.', 'Speed up only while the rhythm stays even.'] },
  { id: 'max', name: 'Max jumps', mode: 'jump', kit: 'No equipment', goal: ['jumps', 10], steps: ['Stand tall, dip quickly and swing your arms.', 'Jump as high as you can and land softly with bent knees.', 'Rest a few seconds between jumps.'] }
];
// Challenges: `secs` ends on the clock, `sudden` ends at the first bad rep or miss.
export const CHALLENGES = [
  { id: 'heat', name: '60-second heat', mode: 'form', secs: 60, about: 'As many good reps as you can in one minute. Bad form does not count.', unit: 'reps', score: s => s.shots },
  { id: 'run', name: 'Perfect run', mode: 'form', sudden: true, about: 'One bad rep and it is over. How far can you go?', unit: 'in a row', score: s => s.streak },
  { id: 'nomiss', name: 'No-miss run', mode: 'hoop', sudden: true, about: 'Real hoop. One miss or one bad rep ends the run.', unit: 'in a row', score: s => s.streak },
  { id: 'pound', name: '30-second pound', mode: 'dribble', secs: 30, about: 'How many dribbles can you fit into half a minute?', unit: 'dribbles', score: s => s.dribbles }
];
export const plan = id => DRILLS.find(d => d.id === id) || CHALLENGES.find(d => d.id === id);
export const LEVELS = [[0, 'Rookie'], [150, 'Bench player'], [500, 'Sixth man'], [1200, 'Starter'], [3000, 'Captain'], [7000, 'All-star'], [15000, 'Legend']];
