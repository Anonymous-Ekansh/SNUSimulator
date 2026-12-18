import { O, RR, OS, IM, URL } from './hunt_facts.mjs';

export default [
  {
    placeId: 'r-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Find the science building with two towers and teal glass. Its letter starts the word robot.',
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
        text: 'Behind teal glass, scientists run experiments and students run out of time. Look for the two towers on the eastern side of campus.',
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
        text: 'It worked on my machine. Better try it in the labs between two towers. The letter you need starts both report and results.',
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
        text: 'A lecture theatre downstairs, a PhD workspace upstairs. Look for the glass entrance across the planted courtyard from the wing marked B.',
        hints: [
          'Look for a wing with offices upstairs.',
          'Look across from B Block for the wing with a department office upstairs.',
          'Check the entrance for the first letter of the alphabet.',
        ],
        reveal: 'A Block has two playable levels with a classroom, a lecture theatre, a PhD workspace, a seminar room and a departmental office.',
        facts: [
          IM('A002 lecture theatre, A101 PhD workspace, A102 seminar room and A104 Department office.', 'src/interiors/buildings.ts'),
          IM('Research Scholars sign, whiteboard and two desk rows.', 'src/interiors/templatesRooms.ts'),
          RR('Glazed entrance and planted court paired with B.', 'research/academic.md'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'My PhD scholars and the department office share a floor. A seminar room is handy for explaining why the thesis is still called “final draft”. Which wing has all three upstairs?',
        hints: [
          'Try the courtyard with the AnB food court.',
          'Look across from B Block for the wing with a department office upstairs.',
          'Check the entrance for the first letter of the alphabet.',
        ],
        reveal: 'The modelled A Block groups a lecture theatre, classrooms and PhD workspace, with a departmental office on the upper level. Room assignments are estimates.',
        facts: [
          IM('A002 lecture theatre, A101 PhD workspace, A102 seminar room and A104 Department office.', 'src/interiors/buildings.ts'),
          IM('Research Scholars sign, whiteboard and two desk rows.', 'src/interiors/templatesRooms.ts'),
          RR('Glazed entrance and planted court paired with B.', 'research/academic.md'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'One flight up, a sign reads “Research Scholars”. Below it, two rows of desks await a breakthrough. Find the wing across the courtyard from the big lecture halls of B.',
        hints: [
          'Try the courtyard with the AnB food court.',
          'Look across from B Block for the wing with a department office upstairs.',
          'Check the entrance for the first letter of the alphabet.',
        ],
        reveal: 'The simulator puts the PhD workspace in A101 and the department office in A104. Look for the green Research Scholars sign above the whiteboard.',
        facts: [
          IM('A002 lecture theatre, A101 PhD workspace, A102 seminar room and A104 Department office.', 'src/interiors/buildings.ts'),
          IM('Research Scholars sign, whiteboard and two desk rows.', 'src/interiors/templatesRooms.ts'),
          RR('Glazed entrance and planted court paired with B.', 'research/academic.md'),
        ],
      },
    ],
  },
  {
    placeId: 'b-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Look for the two big classrooms numbered 012 and 016 on the ground floor. Upstairs, the research labs have blue and white cabinets.',
        hints: [
          'Find a lecture hall on the top floor.',
          'It has a covered link on the A Block side and another on the C Block side.',
          'Check the letter between A and C on the entrance.',
        ],
        reveal: 'B Block is modelled with four levels including large ground classrooms, wet and computing labs, and a large lecture hall on the top floor.',
        facts: [
          IM('B012 and B016 large classrooms, B101 and B102 labs, B201 Instrumentation, B202 wet lab and B315 lecture hall.', 'src/interiors/buildings.ts'),
          IM('Research lab cabinets and sinks.', 'src/interiors/templatesAcademic.ts'),
          RR('Mapped links to A and C.', 'research/academic.md'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'Your class fills a huge lecture hall in room 315. On the way up you pass the floors with computing and instrumentation labs. Which wing sits between A and C?',
        hints: [
          'Look for a wing with lecture halls and research labs.',
          'It has a covered link on the A Block side and another on the C Block side.',
          'Check the letter between A and C on the entrance.',
        ],
        reveal: 'B012 and B016 are large ground-floor classrooms and B315 is a large top-floor lecture hall. The laboratory assignments are estimates.',
        facts: [
          IM('B012 and B016 large classrooms, B101 and B102 labs, B201 Instrumentation, B202 wet lab and B315 lecture hall.', 'src/interiors/buildings.ts'),
          IM('Research lab cabinets and sinks.', 'src/interiors/templatesAcademic.ts'),
          RR('Mapped links to A and C.', 'research/academic.md'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'My wet lab has sinks. My computing lab has bugs. They share a floor, so please think twice before trying to wash one away. Which wing has the big lecture hall on top?',
        hints: [
          'Look for a wing with lecture halls and research labs.',
          'It has a covered link on the A Block side and another on the C Block side.',
          'Check the letter between A and C on the entrance.',
        ],
        reveal: 'The model puts a research lab in B101 and a computing lab in B102. The big lecture hall is B315 on the top floor.',
        facts: [
          IM('B012 and B016 large classrooms, B101 and B102 labs, B201 Instrumentation, B202 wet lab and B315 lecture hall.', 'src/interiors/buildings.ts'),
          IM('Research lab cabinets and sinks.', 'src/interiors/templatesAcademic.ts'),
          RR('Mapped links to A and C.', 'research/academic.md'),
        ],
      },
    ],
  },
  {
    placeId: 'c-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Look for little pendulums and rows of lenses on the ground-floor physics benches. The wing faces D across the planted court.',
        hints: [
          'The electronics lab is downstairs too.',
          'Follow the raised link from D Block across the courtyard.',
          'The entrance letter matches the first letter of circuit.',
        ],
        reveal: 'C Block is modelled as a teaching-laboratory wing with physics, electronics, engineering and computing labs on two levels.',
        facts: [
          IM('C001 Physics, C002 Electronics, C101 computing and C102 Engineering.', 'src/interiors/buildings.ts'),
          IM('Physics benches with optics rails, lenses and pendulums.', 'src/interiors/templatesAcademic.ts'),
          RR('Planted courtyard and raised link to D.', 'research/academic.md'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'Your physics practical is in 001 and electronics is in 002. Both are downstairs. Which wing lets you get to both labs without climbing a single stair?',
        hints: [
          'Look for a teaching wing full of labs.',
          'Follow the raised link from D Block across the courtyard.',
          'The entrance letter matches the first letter of circuit.',
        ],
        reveal: 'C Block is primarily teaching laboratories, with physics, electronics, engineering and computing rooms. Room-by-room assignments are estimates.',
        facts: [
          IM('C001 Physics, C002 Electronics, C101 computing and C102 Engineering.', 'src/interiors/buildings.ts'),
          IM('Physics benches with optics rails, lenses and pendulums.', 'src/interiors/templatesAcademic.ts'),
          RR('Planted courtyard and raised link to D.', 'research/academic.md'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'My lenses bring things into focus. My pendulums go back and forth, just like my lab partner deciding who writes the report. Which wing has this physics lab downstairs?',
        hints: [
          'Look for a teaching wing full of labs.',
          'Follow the raised link from D Block across the courtyard.',
          'The entrance letter matches the first letter of circuit.',
        ],
        reveal: 'In the simulator, C001 and C002 hold the physics and electronics labs. Upstairs, C101 and C102 are for computing and engineering.',
        facts: [
          IM('C001 Physics, C002 Electronics, C101 computing and C102 Engineering.', 'src/interiors/buildings.ts'),
          IM('Physics benches with optics rails, lenses and pendulums.', 'src/interiors/templatesAcademic.ts'),
          RR('Planted courtyard and raised link to D.', 'research/academic.md'),
        ],
      },
    ],
  },
  {
    placeId: 'd-block',
    items: [
      {
        difficulty: 'easy', style: 'observational',
        text: 'Look for the Academic Office in room 016 on the ground floor. Its wing is the one closest to the curved Library.',
        hints: [
          'Computing and electronics share its top floor.',
          'Look across the courtyard from C Block, towards the Library.',
          'The letter over the entrance also starts the word deadline.',
        ],
        reveal: 'D Block rooms include D016 Academic Office, a computing lab, an electronics lab and a lecture theatre across four levels.',
        facts: [
          IM('D016 Academic Office with computing in D317 and electronics in D319.', 'src/interiors/buildings.ts'),
          RR('Courtyard shared with C and entrance treatment.', 'research/academic.md'),
          RR('D and Central Library mapped footprints, compared by local centroid distance.', 'data/campus.geojson'),
        ],
      },
      {
        difficulty: 'medium', style: 'lore',
        text: 'You have a form for the Academic Office downstairs and a practical in the electronics lab on the top floor. Which wing near the Library gives your legs a practical too?',
        hints: [
          'Think paperwork and practicals in the same building.',
          'Look across the courtyard from C Block, towards the Library.',
          'The letter over the entrance also starts the word deadline.',
        ],
        reveal: 'D Block combines classrooms with D016 Academic Office and upper-floor labs. The room schedule is an estimate.',
        facts: [
          IM('D016 Academic Office with computing in D317 and electronics in D319.', 'src/interiors/buildings.ts'),
          RR('Courtyard shared with C and entrance treatment.', 'research/academic.md'),
          RR('D and Central Library mapped footprints, compared by local centroid distance.', 'data/campus.geojson'),
        ],
      },
      {
        difficulty: 'hard', style: 'wordplay',
        text: 'Up in 317, you debug code. In 319, you check circuits. Down in 016, you check whether you filled in the form correctly. Which wing has all three?',
        hints: [
          'Think paperwork and practicals in the same building.',
          'Look across the courtyard from C Block, towards the Library.',
          'The letter over the entrance also starts the word deadline.',
        ],
        reveal: 'The model places the Academic Office in D016. The computing and electronics labs share the top floor in D317 and D319.',
        facts: [
          IM('D016 Academic Office with computing in D317 and electronics in D319.', 'src/interiors/buildings.ts'),
          RR('Courtyard shared with C and entrance treatment.', 'research/academic.md'),
          RR('D and Central Library mapped footprints, compared by local centroid distance.', 'data/campus.geojson'),
        ],
      },
    ],
  },
];
