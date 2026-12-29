import type { Episode, Story } from './types.ts';

export const collection = {
  name: 'American Revolution',
  question: 'What brought France into the war?',
  further: 'alliances',
};

const treaty: [string, string] = [
  'National Archives  ·  Treaty of Alliance',
  'https://www.archives.gov/milestone-documents/treaty-of-alliance-with-france',
];

// Grouped by story. Only the dated acts are attested. Marks are rounded to place a label.
// Reference points for the cities and town: GeoNames (https://www.geonames.org).
// For the battlefields and village, the National Park Service's present-day walks and events:
// https://www.nps.gov/planyourvisit/event-details.htm?id=5953AECD-F448-60B5-4B87CFEF32966B8E
// https://www.nps.gov/planyourvisit/event-details.htm?id=59BBA365-D014-03AD-84F3275AD1D3A41E
// https://www.nps.gov/planyourvisit/event-details.htm?id=A9B87E7D-BD34-23D2-8D4F93804AD6D545
export const episodes: readonly Episode[] = [
  {
    id: 'franklin-philadelphia',
    story: 'benjamin-franklin',
    title: 'Congress chooses Franklin',
    place: 'Philadelphia',
    date: '1776-09-26',
    lat: 39.95,
    lon: -75.16,
    extent: 'City marker  ·  Philadelphia, Pennsylvania',
    text: 'The Continental Congress chose Benjamin Franklin as one of three envoys to the French court. Delegates could say that Congress was seeking an ally. They had to keep the rest of the plan secret.',
    sources: [
      [
        'Library of Congress  ·  Journal, p. 827 (PDF)',
        'https://tile.loc.gov/storage-services/service/ll/llscd/lljc005/lljc005.pdf#page=412',
      ],
      [
        'U.S. House  ·  Where Congress met',
        'https://history.house.gov/People/Continental-Congress/Meeting-Places/',
      ],
    ],
  },
  {
    id: 'franklin-auray',
    story: 'benjamin-franklin',
    title: 'Ashore in Brittany',
    place: 'Auray',
    date: '1776-12-04',
    lat: 47.67,
    lon: -2.98,
    extent: 'Town marker  ·  Auray, Brittany, France',
    text: 'Franklin had hoped to sail straight to Nantes. For days the wind kept his ship, the Reprisal, in Quiberon Bay. From Auray he wrote to Silas Deane that he would go on by land. His luggage was still aboard.',
    sources: [
      ['Franklin to Deane  ·  4 December 1776', 'https://www.navydocs.org/node/9931'],
      [
        'Morbihan Archives  ·  The landing (French)',
        'https://patrimoines-archives.morbihan.fr/decouvrir/instants-dhistoire/zoom-sur-un-personnage/benjamin-franklin-a-auray',
      ],
    ],
  },
  {
    id: 'franklin-nantes',
    story: 'benjamin-franklin',
    title: 'A private letter',
    place: 'Nantes',
    date: '1776-12-07',
    lat: 47.22,
    lon: -1.55,
    extent: 'City marker  ·  Nantes, France',
    text: 'Still waiting for his luggage, Franklin sent his fellow envoy Silas Deane a copy of their orders. He kept his official role quiet in Nantes. If they asked for a public welcome at court, he wrote, they risked “a disgraceful Refusal”.',
    sources: [
      [
        'Franklin to Deane  ·  7 December 1776',
        'https://fromthepage.com/ct-museum/silas-deane-memorials-to-congress-1778-1842/benjamin-franklin-in-nantes-letter-about-lodging-arrangements-to-silas-deane-1776-december-7/display/35780939',
      ],
    ],
  },
  {
    id: 'paris-treaties',
    story: 'benjamin-franklin',
    title: 'Two treaties in Paris',
    place: 'Paris',
    date: '1778-02-06',
    lat: 48.85,
    lon: 2.35,
    extent: 'City marker  ·  Paris, France',
    text: 'Franklin, Silas Deane and Arthur Lee signed two treaties with France. One recognised American independence and encouraged trade. The other pledged mutual help if France and Britain went to war during the American Revolution.',
    sources: [
      ['Office of the Historian  ·  French recognition', 'https://history.state.gov/countries/france'],
      treaty,
    ],
  },
  {
    id: 'freemans-farm',
    story: 'battles-of-saratoga',
    title: 'The road stays blocked',
    place: 'Freeman’s Farm',
    date: '1777-09-19',
    lat: 43.01,
    lon: -73.64,
    extent: 'Battlefield area  ·  Near Stillwater, New York',
    text: 'By nightfall the British held the fields around Freeman’s Farm. Hundreds of General John Burgoyne’s troops lay dead or wounded. The American army still blocked the way south to Albany.',
    sources: [
      [
        'National Park Service  ·  Freeman’s Farm',
        'https://www.nps.gov/sara/learn/historyculture/battle-of-freemans-farm.htm',
      ],
    ],
  },
  {
    id: 'bemis-heights',
    story: 'battles-of-saratoga',
    title: 'The second battle',
    place: 'Bemis Heights',
    date: '1777-10-07',
    lat: 43,
    lon: -73.65,
    extent: 'Battlefield area  ·  Near Stillwater, New York',
    text: 'Burgoyne sent troops to test the American defences. They stopped beside two wheat fields to gather food. American forces drove them back and captured a fortified camp guarding one side of the British army.',
    sources: [
      [
        'National Park Service  ·  The second battle',
        'https://www.nps.gov/sara/learn/historyculture/battle-of-bemus-heights.htm',
      ],
    ],
  },
  {
    id: 'saratoga-surrender',
    story: 'battles-of-saratoga',
    title: 'Burgoyne surrenders',
    place: 'Saratoga',
    date: '1777-10-17',
    lat: 43.1,
    lon: -73.58,
    extent: 'Village area  ·  Present-day Schuylerville, New York',
    text: 'Burgoyne retreated north to Saratoga, where American forces cut off his escape. Ten days after the second battle, British and German soldiers laid down their weapons. News of the surrender reached Paris in December.',
    sources: [
      ['National Park Service  ·  The surrender', 'https://www.nps.gov/places/saratoga-surrender-site.htm'],
      [
        'National Archives  ·  News reaches Paris',
        'https://www.archives.gov/publications/prologue/2003/spring/treaty-of-alliance-with-france-1778',
      ],
    ],
  },
];

export const stories: readonly Story[] = [
  {
    id: 'benjamin-franklin',
    kind: 'Journey',
    title: 'Benjamin Franklin',
    lead: 'At seventy, the Philadelphia printer and scientist sailed to France to win support for American independence.',
    question: 'How much could fame do for a diplomat?',
    text: 'In France people wore Franklin’s face on rings and carried it on snuffboxes. His fame won friends for the American cause. The French government still hesitated to risk war with Britain. News of a British surrender at Saratoga, an ocean away, helped Franklin and his fellow envoys secure an alliance.',
    sources: [
      [
        'Library of Congress  ·  Franklin’s life',
        'https://www.loc.gov/exhibits/franklin/franklin-intro.html',
      ],
      [
        'Office of the Historian  ·  Franklin in France',
        'https://history.state.gov/milestones/1776-1783/b-franklin',
      ],
    ],
    related: ['battles-of-saratoga', 'alliances'],
  },
  {
    id: 'battles-of-saratoga',
    kind: 'Battle',
    title: 'The Battles of Saratoga',
    lead: 'In 1777 a British army marched south from Canada towards Albany. Two battles along the Hudson River stopped its advance.',
    question: 'Why did a surrender in New York matter in Paris?',
    text: 'France was already helping the Americans in secret. Saratoga showed that they could defeat a British army. The French foreign minister, Vergennes, had also heard rumours of British peace offers to Franklin. If he waited, Britain and the Americans might settle the war without France.',
    sources: [
      [
        'National Park Service  ·  The campaign',
        'https://www.nps.gov/sara/learn/historyculture/campaign-timeline.htm',
      ],
      [
        'Office of the Historian  ·  The French alliance',
        'https://history.state.gov/milestones/1776-1783/french-alliance',
      ],
    ],
    related: ['benjamin-franklin', 'alliances'],
  },
  {
    id: 'alliances',
    kind: 'Idea',
    title: 'Alliances',
    lead: 'One problem of wartime diplomacy is keeping allies together. Imagine one country receives an offer of peace. If it accepts, its ally may have to fight on alone.',
    question: 'Why give an ally a say in making peace?',
    text: 'Each side can ask for the same promise in return. Under Article 8 of their 1778 treaty, France and the United States each needed the other’s consent to make peace or even a truce with Britain. That gave each ally a reason to press for terms both could accept.',
    sources: [treaty],
    related: ['benjamin-franklin', 'battles-of-saratoga'],
  },
];
