import { O, RR, OS, IM, URL } from './hunt_facts.mjs';

export default [
  {
    placeId: 'r-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Cream walls, two towers and a teal curtain wall standing guard over the entrance. Count four storeys and the AC units under the top windows.',
        hints: [
          'It is a tall academic building on the campus edge.',
          'Look for a bright teal glass wall between two towers.',
          'On the eastern side of campus, beyond the academic blocks.',
        ],
        reveal: 'R Block is a four-storey building with a two-storey teal curtain wall, paired windows and two end towers. The facade is estimated from one supplied photo.',
        facts: [
          O('R Block footprint is OSM way/369231611, estimated on an unnamed footprint.', 'way/369231611'),
          RR('Four storeys, teal curtain wall, two towers and top-row AC units are photo estimates.', 'research/uncertainties.md'),
          IM('Facade geometry includes two towers, paired teal windows and top-row AC units.', 'src/landmarks/researchBlock.ts'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'Machines hum here for people who ask questions for a living. Late nights, failed runs and a report due at midnight all live behind the teal glass.',
        hints: [
          'Not a teaching block first; this one is built around laboratories.',
          'Its interior has a research laboratory, instrumentation and a scholars room.',
          'A tall two-towered building at the campus eastern edge.',
        ],
        reveal: 'The official quality report describes a 63,000-square-foot Research Block. Its modelled interior holds research labs, instrumentation and a scholars room.',
        facts: [
          OS('The university quality report refers to a 63,000-square-foot Research Block.', URL.aqar),
          IM('Interior layout includes research laboratory, instrumentation and research scholars rooms.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'Two towers keep watch while teal glass holds the answers. If it worked on your machine, it probably works in here too.',
        hints: [
          'Think of the academic block whose full name means looking things up.',
          'Its front is a central teal curtain wall with white-framed doors.',
          'The two-towered building past A Block on the east side.',
        ],
        reveal: 'The white-framed central doors, paired teal windows, string courses and cornice brackets follow the supplied photo. The rear elevations are inferred.',
        facts: [
          RR('Rear elevations are inferred from OSM shape and symmetry; facade details follow one supplied photo.', 'research/uncertainties.md'),
          IM('Two-storey central teal curtain wall with white-framed doors.', 'src/landmarks/researchBlock.ts'),
        ],
      },
    ],
  },
  {
    placeId: 'a-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Around a planted court, with a glazed stair bay and a lecture theatre behind tall glass. Start with the first letter on the register.',
        hints: [
          'One of four academic wings arranged around planted courtyards.',
          'It pairs with the wing to its north-east across a covered link.',
          'The westernmost of the paired wings, close to the campus road.',
        ],
        reveal: 'A Block has two playable levels with a classroom, a lecture theatre, a PhD workspace, a seminar room and a departmental office.',
        facts: [
          O('A Block footprint is OSM way/369216635.', 'way/369216635'),
          RR('A–D academic wings have four levels with paired courtyard arrangement; elevations are estimated.', 'research/academic.md'),
          IM('A Block interior holds classrooms, lecture theatre, PhD workspace and departmental office.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'In the first academic wing, PhD scholars share a corridor with lecture halls and departmental offices. Somewhere a group project is being born in a room with a projector.',
        hints: [
          'This academic wing mixes research students and departmental offices.',
          'Look for a PhD workspace beside faculty offices on the upper floor.',
          'The wing opposite B Block across the first court.',
        ],
        reveal: 'The modelled A Block groups a lecture theatre, classrooms and PhD workspace, with a departmental office on the upper level. Room assignments are estimates.',
        facts: [
          RR('The academic block room mix is an estimate from the project interior schedule.', 'research/uncertainties.md'),
          IM('Directory includes A101 PhD workspace, A104 Department office and a lecture theatre.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'First in the alphabet, first in the roll call, last to finish its slides. Which wing opens the academic court with a tall glazed stair?',
        hints: [
          'Its letter is also an indefinite article.',
          'It faces the road on the west side of the first academic pair.',
          'South-west of B Block, joined to it by a covered link.',
        ],
        reveal: 'A and B form one courtyard pair, as do C and D. The covered link between A and B follows a mapped building outline.',
        facts: [
          RR('The A/B link follows verified OSM building outline 393954587; the A/B treatment is transferred by analogy.', 'research/academic.md'),
        ],
      },
    ],
  },
  {
    placeId: 'b-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Research benches and computing screens share four floors with a hall that swallows a whole batch. Find the courtyard wing between its two neighbours.',
        hints: [
          'One of the four courtyard academic wings.',
          'It sits between the first and third academic wings.',
          'North-east of A Block and west of C Block.',
        ],
        reveal: 'B Block is modelled with four levels including large ground classrooms, wet and computing labs, and a large lecture hall on the top floor.',
        facts: [
          O('B Block footprint is OSM way/369216634.', 'way/369216634'),
          RR('B012, B016 and B315 are large classrooms or lecture halls from a firsthand report; lab assignments are estimated.', 'research/uncertainties.md'),
          IM('B Block interior includes lecture theatres, wet labs, computing and instrumentation rooms.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'In the second academic wing, ground-floor classrooms fill, then the labs take over upstairs. Somewhere an experiment is always almost done and the lab partner has already left.',
        hints: [
          'A science wing with wet labs and a computing lab.',
          'Its very large lecture hall sits on the top floor.',
          'Between the first and third wings of the academic core.',
        ],
        reveal: 'B012 and B016 are large ground-floor classrooms and B315 is a large top-floor lecture hall. The laboratory assignments are estimates.',
        facts: [
          RR('Large classrooms B012 and B016 and large lecture hall B315 come from a firsthand report.', 'research/uncertainties.md'),
          IM('Interior schedule assigns research laboratories, computing and instrumentation to B Block.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'Second letter, tall ambitions. A big hall, wet labs and a computer room. Where do lab partners mysteriously vanish before submission?',
        hints: [
          'Its letter sits between the first and third of the alphabet.',
          'It is joined to both neighbours by covered links.',
          'The middle wing of the eastern academic court.',
        ],
        reveal: 'The B/C link follows a verified OSM outline. OSM records three levels and a ground passage between them.',
        facts: [
          RR('OSM records three levels and an explicit ground passage at the B/C link.', 'research/academic.md'),
        ],
      },
    ],
  },
  {
    placeId: 'c-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Physics benches, electronics kits and a computing lab fill this teaching-lab wing beside the court. Wires hang like vines and nobody trusts the meter.',
        hints: [
          'One of the four courtyard academic wings.',
          'It sits next to the wing closest to the big curved building.',
          'Between B Block and its partner to the south-west.',
        ],
        reveal: 'C Block is modelled as a teaching-laboratory wing with physics, electronics, engineering and computing labs on two levels.',
        facts: [
          O('C Block footprint is OSM way/369149869.', 'way/369149869'),
          IM('C Block interior has physics lab C001, electronics lab C002, computing lab C101 and engineering lab C102.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'In the third wing, rows of benches, tangled wires and one lab partner who disappears before the viva. Every circuit has a story that starts with “it should work”.',
        hints: [
          'A wing built around teaching laboratories rather than offices.',
          'Its ground floor holds physics and electronics labs.',
          'Joined to its south-west neighbour by a raised connector.',
        ],
        reveal: 'C Block is primarily teaching laboratories, with physics, electronics, engineering and computing rooms. Room-by-room assignments are estimates.',
        facts: [
          RR('C Block is primarily teaching laboratories; room assignments are estimated.', 'research/uncertainties.md'),
          IM('Interior schedule lists physics, electronics, engineering and computing labs.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'Third in line, first in the lab report queue. A connector bridge links it to its neighbour, where the books curve nearby.',
        hints: [
          'Its letter is the third of the alphabet.',
          'It sits beside the wing nearest the campus centre.',
          'Between B Block and the wing nearest the big curved building.',
        ],
        reveal: 'The C/D connector follows verified OSM outline 393954586. The photograph shows a raised connector spanning the court.',
        facts: [
          RR('The C/D link follows verified OSM building outline 393954586.', 'research/academic.md'),
        ],
      },
    ],
  },
  {
    placeId: 'd-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Nearest academic wing to the big curved building, it hides a room full of screens and a lab full of circuits on its top level.',
        hints: [
          'One of four academic wings around the planted courts.',
          'It is the academic block closest to the centre of campus.',
          'South-west of C Block, across the courtyard.',
        ],
        reveal: 'D Block rooms include D016 Academic Office, a computing lab, an electronics lab and a lecture theatre across four levels.',
        facts: [
          O('D Block footprint is OSM way/369149868.', 'way/369149868'),
          IM('D Block interior includes D016 Academic Office, D317 computing lab and D319 electronics lab.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'A classroom and the academic office share the ground floor of the fourth wing. Bring your form. The deadline has already arrived.',
        hints: [
          'A wing that mixes classrooms with an academic office.',
          'Look for the office on the ground floor.',
          'The courtyard wing nearest the campus centre.',
        ],
        reveal: 'D Block combines classrooms with D016 Academic Office and upper-floor labs. The room schedule is an estimate.',
        facts: [
          RR('D016 Academic Office and D317/D319 labs come from a firsthand report; layout is estimated.', 'research/uncertainties.md'),
          IM('D Block directory lists classrooms, Academic Office, seminar, faculty and labs.', 'src/interiors/buildings.ts'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'Fourth letter, closest to the books. Find the academic office and a lab full of circuits before the deadline finds you.',
        hints: [
          'Its letter is the fourth of the alphabet.',
          'It is the academic wing closest to the big curved building.',
          'Across the court from C Block.',
        ],
        reveal: 'D Block is the nearest academic wing to the Central Library. Its ground-floor glazing and entrance follow a supplied close-up photo.',
        facts: [
          RR('The D close-up suggests ten glass divisions; the entrance follows the photograph.', 'research/academic.md'),
        ],
      },
    ],
  },
];
