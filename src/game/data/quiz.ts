/**
 * Ten SSN, Chennai, and engineering trivia items for the campus quiz mini-game.
 * Zero real personal names; every note avoids naming its own answer so the quiz stays fair.
 */
export interface Trivia { name: string; years: string; note: string }

export const TRIVIA: readonly Trivia[] = [
  { name: 'SSN College of Engineering', years: '1996', note: 'A 250-acre green engineering campus established on Old Mahabalipuram Road in Kalavakkam.' },
  { name: 'First Transistor', years: '1947', note: 'Tiny semiconductor switch that replaced vacuum tubes and launched modern electronics.' },
  { name: 'ARPANET', years: '1969', note: 'Packet-switched network linking four research computers, laying the base for the internet.' },
  { name: 'Ethernet Protocol', years: '1973–1983', note: 'Local-area networking standard that let college lab PCs talk over a shared cable.' },
  { name: 'World Wide Web', years: '1989–1991', note: 'Hypertext pages and browsers that turned isolated networks into a linked global library.' },
  { name: 'Linux Kernel', years: '1991', note: 'Open-source operating system core powering cloud servers, routers, and lab workstations.' },
  { name: 'Python 1.0', years: '1994', note: 'Readable, indentation-first programming language beloved in first-year coding labs.' },
  { name: 'Git Version Control', years: '2005', note: 'Distributed tool that rescued project teams from folders named final_v9_really_final.' },
  { name: 'Mars Orbiter Mission', years: '2013–2014', note: 'Indian interplanetary spacecraft that reached Martian orbit on its very first attempt.' },
  { name: 'Chennai Metro Rail', years: '2015', note: 'Rapid-transit line across the city built to glide straight past peak-hour road traffic.' },
]
