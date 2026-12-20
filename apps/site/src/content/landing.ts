/**
 * Words for the pages people find through Google (build roadmap Part 7; docs/06-seo-performance.md; boards
 * WebOccasion, WebCity, WebCompare). Long local copy is reviewed like code, so it lives here rather than in the
 * website settings (golden rule 10 covers what admin edits: the home page, reviews, our story, search titles).
 * Rules: plain words, no invented facts, nothing that only swaps a city's name (Google penalises thin pages;
 * content/landing.test.ts checks every city has its own words).
 */
import type { Occasion } from '@linksmyevent/content'

export interface Point {
  title: string
  text: string
}
export interface Question {
  q: string
  a: string
}

export interface OccasionPage {
  /** Its address, e.g. /wedding-website. */
  path: string
  occasion: Occasion
  /** In the breadcrumb: Celebrations / {name}. */
  name: string
  title: string
  description: string
  h1: string
  sub: string
  cta: string
  features: readonly Point[]
  faq: readonly Question[]
}

const PRIVATE: Point = {
  title: 'Private when you want it',
  text: 'Hidden from Google unless you turn it on. Add a password if you like.',
}
const MAPS: Point = {
  title: 'Maps that open in one tap',
  text: 'Guests tap Directions and Google Maps takes them to the right place.',
}

export const OCCASION_PAGES: readonly OccasionPage[] = [
  {
    path: '/wedding-website',
    occasion: 'wedding',
    name: 'Weddings',
    title: 'Wedding website for every function | Linksmyevent',
    description:
      'One link with your wedding invitation, every function, venue maps, replies and photos. Free to start and easy for every relative to open.',
    h1: 'A wedding website for every function',
    sub: 'One link with your invitation, every function, maps, replies and photos. Free to start, ready in minutes, and easy for every relative to open.',
    cta: 'Make your wedding page, free',
    features: [
      {
        title: 'Every function on one page',
        text: 'Haldi, mehendi, sangeet, wedding and reception, each with its time and place.',
      },
      { ...MAPS, text: 'Guests tap Directions and Google Maps takes them to the right hall.' },
      {
        title: 'Replies for each function',
        text: 'See who is coming to what, and how many, without a single phone call.',
      },
      { title: 'A countdown to the day', text: 'Your page counts down, then says “Today is the day”.' },
      {
        title: 'Photos after the wedding',
        text: 'Add your favourite photos to the same link. Guests can look, not upload.',
      },
      PRIVATE,
    ],
    faq: [
      {
        q: 'Do our guests need an app?',
        a: 'No. Your page opens in the phone’s browser, from WhatsApp, SMS or a QR code on a printed card.',
      },
      {
        q: 'Can elderly relatives read it?',
        a: 'Yes. Every page has a “Bigger text” button that makes words and buttons larger.',
      },
      {
        q: 'Can we change a time after sharing?',
        a: 'Yes, change it any time. Everyone who opens the link sees the new time at once.',
      },
      {
        q: 'Will our page show up on Google?',
        a: 'Not unless you turn it on. Pages are private to people with the link by default.',
      },
    ],
  },
  {
    path: '/engagement-invitation',
    occasion: 'engagement',
    name: 'Engagements',
    title: 'Engagement invitation link with replies | Linksmyevent',
    description:
      'Share your engagement or ring ceremony on one link: the time, the place with a map, and a reply button so you know how many are coming.',
    h1: 'An engagement invitation everyone can open',
    sub: 'The ring ceremony, the lunch or dinner after it, the map and a reply button, on one link you send on WhatsApp.',
    cta: 'Make your engagement page, free',
    features: [
      {
        title: 'The ceremony and the meal',
        text: 'Add the ring ceremony and the lunch or dinner as two functions, each with its own time.',
      },
      MAPS,
      {
        title: 'A headcount for the caterer',
        text: 'Guests say how many are coming, so you can give the caterer a real number.',
      },
      {
        title: 'Your story, in a few lines',
        text: 'How you met, or how the families met. Short is fine.',
      },
      {
        title: 'Photos from the day',
        text: 'Add the best photos afterwards, on the same link guests already have.',
      },
      PRIVATE,
    ],
    faq: [
      {
        q: 'Can we make the wedding page later?',
        a: 'Yes. Make another page for the wedding from your account when you are ready. Your engagement page stays as it is.',
      },
      {
        q: 'Our engagement is small. Is this too much?',
        a: 'No. Add one function and a reply button, and leave the rest out. The page shows only what you fill in.',
      },
      {
        q: 'Can both families add details?',
        a: 'Yes, on a paid plan you can invite a helper who signs in with their own email and changes the page with you.',
      },
      {
        q: 'Do guests have to sign up to reply?',
        a: 'No. They type their name, say if they are coming and how many, and that’s it.',
      },
    ],
  },
  {
    path: '/birthday-invitation-link',
    occasion: 'birthday',
    name: 'Birthdays',
    title: 'Birthday invitation link with replies | Linksmyevent',
    description:
      'A birthday invitation as one link: the party time, the place with a map, and replies, so you know how many children and adults are coming.',
    h1: 'A birthday invitation that answers every question',
    sub: 'When, where, how to get there and a reply button, on one link that parents can open from WhatsApp.',
    cta: 'Make a birthday page, free',
    features: [
      {
        title: 'When and where, clearly',
        text: 'The party time and the place, with the end time if you want parents to know when to pick up.',
      },
      MAPS,
      {
        title: 'Replies with a count',
        text: 'Parents say how many are coming, so the cake and return gifts are enough for everyone.',
      },
      {
        title: 'A countdown the child will love',
        text: 'The page counts the days to the party.',
      },
      {
        title: 'Photos after the party',
        text: 'Share the best photos with the families who came, on the same link.',
      },
      PRIVATE,
    ],
    faq: [
      {
        q: 'Is it only for children’s birthdays?',
        a: 'No. It works for a first birthday, a 50th or a 75th. Pick a design and write it your way.',
      },
      {
        q: 'Can we add a note about food or what to bring?',
        a: 'Yes. Each function has a note, and you can ask guests for food choices when they reply.',
      },
      {
        q: 'How do I share it with the school parents’ group?',
        a: 'Copy the link and paste it in the WhatsApp group. It opens on any phone, without an app.',
      },
      {
        q: 'Is a birthday page free?',
        a: 'Yes. The Free plan covers one live page with two functions and 50 replies.',
      },
    ],
  },
  {
    path: '/baby-shower-invitation',
    occasion: 'baby_shower',
    name: 'Baby showers',
    title: 'Baby shower invitation link with replies | Linksmyevent',
    description:
      'Invite family to a godh bharai, valaikaappu, seemantham or baby shower with one link: the time, the place with a map, and replies.',
    h1: 'A baby shower invitation, on one link',
    sub: 'For a godh bharai, valaikaappu, seemantham or a modern shower: the time, the place, the map and a reply button.',
    cta: 'Make a baby shower page, free',
    features: [
      {
        title: 'Name it your way',
        text: 'Call the function what your family calls it. The page shows your words.',
      },
      MAPS,
      {
        title: 'Know who is coming',
        text: 'Replies come to one list, so you aren’t counting on the phone the day before.',
      },
      {
        title: 'Easy for elders',
        text: 'A “Bigger text” button makes the page easy to read for grandparents.',
      },
      {
        title: 'Photos for family far away',
        text: 'Add photos after the function for relatives who couldn’t travel.',
      },
      PRIVATE,
    ],
    faq: [
      {
        q: 'Can we keep it private?',
        a: 'Yes. Pages are hidden from Google by default, and you can add a password that guests type once.',
      },
      {
        q: 'Can the mother-to-be’s family help set it up?',
        a: 'Yes, on a paid plan you can invite helpers who change the page with their own sign-in.',
      },
      {
        q: 'Do guests need to download anything?',
        a: 'No. The page opens in the phone’s browser from WhatsApp or SMS.',
      },
      {
        q: 'Can I write it in Malayalam, Tamil or Hindi?',
        a: 'Yes. Type your words in any language your family reads; the designs show them as typed.',
      },
    ],
  },
  {
    path: '/anniversary-invitation',
    occasion: 'anniversary',
    name: 'Anniversaries',
    title: 'Anniversary invitation link with replies | Linksmyevent',
    description:
      'Invite family to a wedding anniversary, a 25th or a 50th, with one link: the years together, the time and place, a map and replies.',
    h1: 'An anniversary invitation worth sharing',
    sub: 'The years together, the time and place, a map and a reply button, on one link the whole family can open.',
    cta: 'Make an anniversary page, free',
    features: [
      {
        title: 'The years, counted for you',
        text: 'Add the year you married and the page shows how many years you are celebrating.',
      },
      MAPS,
      {
        title: 'Replies in one list',
        text: 'See who is coming and how many, ready for the caterer.',
      },
      {
        title: 'Then and now photos',
        text: 'Add a wedding photo and photos from today, on the same page.',
      },
      {
        title: 'Made by the children, often',
        text: 'Sons and daughters can set it up, and invite a helper to change it with them.',
      },
      PRIVATE,
    ],
    faq: [
      {
        q: 'Can we plan a surprise?',
        a: 'Yes. The page is private to people with the link, so share it only with the guests, not the couple.',
      },
      {
        q: 'Our parents married in 1985. Is that shown?',
        a: 'Yes. Add the year and the page shows the years together, like “40 years”.',
      },
      {
        q: 'Can relatives abroad see it?',
        a: 'Yes. One link on WhatsApp reaches family anywhere, at once.',
      },
      {
        q: 'Do guests need an account to reply?',
        a: 'No. They type their name, say if they are coming and how many.',
      },
    ],
  },
]

// ---------------------------------------------------------------- city pages

export interface CityPage {
  slug: string
  city: string
  title: string
  description: string
  h1: string
  sub: string
  timeline: readonly { when: string; what: string; note: string }[]
  tips: readonly Point[]
  faq: readonly Question[]
}

export const CITY_PAGES: readonly CityPage[] = [
  {
    slug: 'kochi',
    city: 'Kochi',
    title: 'Wedding website for Kochi weddings | Linksmyevent',
    description:
      'One link for a Kochi wedding: every function, maps to halls in Kakkanad or Edappally, replies from relatives in the Gulf, in Malayalam or English.',
    h1: 'Wedding websites for Kochi weddings',
    sub: 'From the engagement to the reception, share every function with one link that relatives in Fort Kochi, Kakkanad or the Gulf can open on any phone.',
    timeline: [
      {
        when: '2 months before',
        what: 'Engagement',
        note: 'Share the page early so relatives in the Gulf can plan their leave from work.',
      },
      {
        when: 'The day before',
        what: 'Mehendi or haldi',
        note: 'At home: add a short note on where to park in your lane.',
      },
      {
        when: 'The big day',
        what: 'Wedding',
        note: 'The temple, church or hall in Kochi, with a one-tap map link.',
      },
      {
        when: 'The same evening',
        what: 'Reception',
        note: 'A separate time and venue, so nobody goes to the wrong place across the city.',
      },
    ],
    tips: [
      {
        title: 'Rain from June to September',
        text: 'Kochi weddings in the monsoon: add where to park and which part of the venue is covered.',
      },
      {
        title: 'Halls off busy roads',
        text: 'Venues along the Edappally and Vyttila stretches are easy to miss. A map link for every function helps.',
      },
      {
        title: 'Malayalam and English',
        text: 'Write your page in the words your elders read. Malayalam text works in every design.',
      },
      {
        title: 'Relatives in the Gulf',
        text: 'One link on WhatsApp reaches family in Dubai, Doha or Muscat at once, and they can reply from there.',
      },
    ],
    faq: [
      {
        q: 'Can we add both a church wedding and a hall reception in Kochi?',
        a: 'Yes. Add each as its own function with its own time, place and map, and guests reply to each.',
      },
      {
        q: 'Will Malayalam names and words show correctly?',
        a: 'Yes. Type them as you write them; the page shows them on every phone.',
      },
      {
        q: 'Can relatives in the Gulf reply before booking flights?',
        a: 'Yes. Share the page early; their replies come to your list as soon as they decide.',
      },
    ],
  },
  {
    slug: 'thiruvananthapuram',
    city: 'Thiruvananthapuram',
    title: 'Wedding website for Thiruvananthapuram | Linksmyevent',
    description:
      'A wedding page for Thiruvananthapuram: an early muhurtham at the temple, the reception later, maps for every venue and replies on one list.',
    h1: 'Wedding websites for Thiruvananthapuram weddings',
    sub: 'Early temple muhurthams, a reception across town and guests from Technopark to Kovalam: one link keeps every time and place in order.',
    timeline: [
      {
        when: '6 weeks before',
        what: 'Share the page',
        note: 'Family first, then friends and colleagues in Thiruvananthapuram.',
      },
      {
        when: 'The evening before',
        what: 'Mehendi at home',
        note: 'A short function for close family; add the house’s map pin.',
      },
      {
        when: 'Early morning',
        what: 'Muhurtham at the temple',
        note: 'Put the exact muhurtham time on the page; temple slots in the capital start early.',
      },
      {
        when: 'Later that day',
        what: 'Reception',
        note: 'At a hall or hotel, with its own time so guests don’t wait between the two.',
      },
    ],
    tips: [
      {
        title: 'Two rainy seasons',
        text: 'Thiruvananthapuram gets rain from June to September and again in October and November. Say if the venue is covered.',
      },
      {
        title: 'Muhurtham times matter',
        text: 'Guests who arrive at the usual time can miss an early muhurtham. Show the time big, and remind once.',
      },
      {
        title: 'Guests from IT parks',
        text: 'Colleagues from Technopark often come straight from work: an evening reception time on the page helps them plan.',
      },
      {
        title: 'Dress for the temple',
        text: 'Add a note on the dress code for temple functions, so out-of-town guests come prepared.',
      },
    ],
    faq: [
      {
        q: 'Can we show the muhurtham and the reception separately?',
        a: 'Yes. Each is its own function with a time and a map, and guests reply to each one.',
      },
      {
        q: 'Can I add a dress code for the temple?',
        a: 'Yes. Every function has a note where you can write what to wear.',
      },
      {
        q: 'Our relatives are spread across Kerala. Can they all use one link?',
        a: 'Yes. Send the same link to everyone; it opens on any phone, from WhatsApp or SMS.',
      },
    ],
  },
  {
    slug: 'kozhikode',
    city: 'Kozhikode',
    title: 'Wedding website for Kozhikode weddings | Linksmyevent',
    description:
      'A wedding page for Kozhikode: the nikah and the reception on different days, Malabar food choices, maps, and replies from family in the Gulf.',
    h1: 'Wedding websites for Kozhikode weddings',
    sub: 'The nikah, the reception and the family visits often fall on different days. One link keeps every function, time and map in one place.',
    timeline: [
      {
        when: 'A month before',
        what: 'Share the page',
        note: 'Send it early: many relatives in Malabar work in the Gulf and need time to travel.',
      },
      {
        when: 'The first day',
        what: 'Nikah',
        note: 'At the mosque or hall, with the exact time and a map pin.',
      },
      {
        when: 'The next day or the same evening',
        what: 'Reception',
        note: 'Its own time and venue, so guests know which day to come.',
      },
      {
        when: 'Afterwards',
        what: 'Photos',
        note: 'Add the best photos for relatives who watched from abroad.',
      },
    ],
    tips: [
      {
        title: 'Functions on different days',
        text: 'When the nikah and the reception are on different days, list both clearly so no one comes on the wrong one.',
      },
      {
        title: 'Food choices for the feast',
        text: 'Ask guests if they want biryani or vegetarian when they reply, and give the caterer real numbers.',
      },
      {
        title: 'Family in the Gulf',
        text: 'Kozhikode families often have relatives in Saudi, the UAE and Qatar. One WhatsApp link reaches all of them.',
      },
      {
        title: 'Separate seating, if you have it',
        text: 'If your venue has separate areas or entrances, say so in the function’s note.',
      },
    ],
    faq: [
      {
        q: 'Can we add the nikah and the reception on different days?',
        a: 'Yes. Each function has its own date, time and place; the page shows them in order.',
      },
      {
        q: 'Can guests choose their food when they reply?',
        a: 'Yes. Turn on food choices, and each reply says what the guest wants.',
      },
      {
        q: 'Can we keep the page private?',
        a: 'Yes. It is hidden from Google by default, and you can add a password guests type once.',
      },
    ],
  },
  {
    slug: 'thrissur',
    city: 'Thrissur',
    title: 'Wedding website for Thrissur weddings | Linksmyevent',
    description:
      'A wedding page for Thrissur: a short Guruvayur temple slot, the reception at a hall in town, maps for both and replies in one list.',
    h1: 'Wedding websites for Thrissur weddings',
    sub: 'Many Thrissur families marry at Guruvayur and hold the reception in town. One link tells every guest where to be, and when.',
    timeline: [
      {
        when: 'When the slot is booked',
        what: 'Share the date',
        note: 'Temple slots are fixed early; share the page as soon as yours is confirmed.',
      },
      {
        when: 'The wedding morning',
        what: 'Guruvayur temple',
        note: 'Slots are short: put the exact time and tell close family to come early.',
      },
      {
        when: 'Late morning',
        what: 'Sadya and reception',
        note: 'At a hall in Thrissur or nearby, with its own map link.',
      },
      {
        when: 'Afterwards',
        what: 'Photos',
        note: 'Share the photos on the same page for those who only came to the reception.',
      },
    ],
    tips: [
      {
        title: 'Short temple slots',
        text: 'Guruvayur weddings happen in quick turns. Guests need the exact time, not just the morning.',
      },
      {
        title: 'Two places, two maps',
        text: 'The temple and the reception hall are often far apart. Give each its own map link.',
      },
      {
        title: 'Pooram season crowds',
        text: 'Around Thrissur Pooram in April or May, roads into town are busy. Add travel time to your note.',
      },
      {
        title: 'Sadya numbers',
        text: 'Replies with a headcount help you tell the caterer how many leaves to lay for the sadya.',
      },
    ],
    faq: [
      {
        q: 'Can we show a temple wedding and a hall reception?',
        a: 'Yes. Add both as functions, each with its time and map; guests reply to each.',
      },
      {
        q: 'Can we tell close family to come earlier than other guests?',
        a: 'Yes. Write it in the function’s note, or send the family a separate WhatsApp message with the same link.',
      },
      {
        q: 'How do we get a headcount for the sadya?',
        a: 'Guests say how many are coming when they reply, and your guest list adds it up.',
      },
    ],
  },
  {
    slug: 'chennai',
    city: 'Chennai',
    title: 'Wedding website for Chennai weddings | Linksmyevent',
    description:
      'A wedding page for Chennai: the reception the evening before, the early muhurtham, maps to halls in Mylapore or on OMR, and replies in one list.',
    h1: 'Wedding websites for Chennai weddings',
    sub: 'Many Chennai weddings hold the reception the evening before the muhurtham. One link shows both, in order, with a map for each hall.',
    timeline: [
      {
        when: '6 weeks before',
        what: 'Share the page',
        note: 'Send it on WhatsApp to family first, then friends and colleagues.',
      },
      {
        when: 'The evening before',
        what: 'Reception',
        note: 'Often at the same hall as the wedding: say so, so guests know which day to come.',
      },
      {
        when: 'Early next morning',
        what: 'Muhurtham',
        note: 'Put the exact time; early muhurthams start before many guests expect.',
      },
      {
        when: 'After the muhurtham',
        what: 'Lunch',
        note: 'Add it as its own function if you want a separate headcount.',
      },
    ],
    tips: [
      {
        title: 'Rain from October to December',
        text: 'Chennai gets most of its rain in the northeast monsoon. For a wedding in those months, add a note on parking and covered areas.',
      },
      {
        title: 'Traffic across the city',
        text: 'Halls in Mylapore, T. Nagar and on OMR can be an hour apart. A map link for each function saves calls.',
      },
      {
        title: 'Tamil and English',
        text: 'Write your page in Tamil, English or both. Every design shows Tamil text as you type it.',
      },
      {
        title: 'Reception first',
        text: 'If your reception is the evening before, put it first on the page so guests don’t mix up the days.',
      },
    ],
    faq: [
      {
        q: 'Can the reception come before the wedding on the page?',
        a: 'Yes. Functions show in order of time, so a reception the evening before appears first.',
      },
      {
        q: 'Can we write the invitation in Tamil?',
        a: 'Yes. Type your words in Tamil; they show correctly on every phone.',
      },
      {
        q: 'Our muhurtham is very early. How do we make sure people come on time?',
        a: 'Show the exact time on the page, and send one reminder the day before from your own WhatsApp.',
      },
    ],
  },
  {
    slug: 'bangalore',
    city: 'Bangalore',
    title: 'Wedding website for Bangalore weddings | Linksmyevent',
    description:
      'A wedding page for Bangalore: travel time across the city, guests from many states, maps for every venue and replies on one list.',
    h1: 'Wedding websites for Bangalore weddings',
    sub: 'Friends from work, family from home towns and a city where an hour can go in traffic: one link gives everyone the time, the place and the map.',
    timeline: [
      {
        when: '2 months before',
        what: 'Save-the-date',
        note: 'Many guests fly in from other cities: a save-the-date helps them book early.',
      },
      {
        when: '6 weeks before',
        what: 'The full page',
        note: 'Every function, its venue and a map; share it with family, then friends.',
      },
      {
        when: 'The wedding day',
        what: 'Wedding',
        note: 'Add a suggested arrival time, not just the start time.',
      },
      {
        when: 'The same evening',
        what: 'Reception',
        note: 'If it’s at another venue, give it its own map so guests don’t cross the city twice.',
      },
    ],
    tips: [
      {
        title: 'Leave time for traffic',
        text: 'Outer Ring Road and Silk Board can add an hour. Tell guests when to leave, not just when to arrive.',
      },
      {
        title: 'Guests from many states',
        text: 'Write in English, and add a line in Kannada or your family’s language for elders.',
      },
      {
        title: 'Rain from May to October',
        text: 'Bangalore evenings can turn wet. For a garden venue, say what happens if it rains.',
      },
      {
        title: 'Out-of-town guests',
        text: 'Add the nearest landmark and where to stay in the function’s note for guests coming from other cities.',
      },
    ],
    faq: [
      {
        q: 'Can we send a save-the-date first?',
        a: 'Yes. Turn on save-the-date: guests see the names, date and city now, and the full invitation later on the same link.',
      },
      {
        q: 'Can friends from work and family both use the same page?',
        a: 'Yes. Everyone gets one link; each guest replies to the functions they are coming to.',
      },
      {
        q: 'Can we add hotel or travel notes?',
        a: 'Yes. Every function has a note for things like parking, stay or the nearest metro station.',
      },
    ],
  },
  {
    slug: 'hyderabad',
    city: 'Hyderabad',
    title: 'Wedding website for Hyderabad weddings | Linksmyevent',
    description:
      'A wedding page for Hyderabad: exact muhurtham times, functions across the city, maps for every venue and replies in Telugu, Urdu or English.',
    h1: 'Wedding websites for Hyderabad weddings',
    sub: 'Muhurthams that can be very early or late at night, functions in different parts of the city: one link keeps every guest on time.',
    timeline: [
      {
        when: '6 weeks before',
        what: 'Share the page',
        note: 'Send it to family on WhatsApp, then to friends and colleagues.',
      },
      {
        when: 'Days before',
        what: 'Pellikuthuru or haldi',
        note: 'Smaller functions at home: add them so close family knows the times.',
      },
      {
        when: 'The muhurtham',
        what: 'Wedding',
        note: 'Show the exact muhurtham time, even if it is late at night or before sunrise.',
      },
      {
        when: 'After the wedding',
        what: 'Reception',
        note: 'With its own venue and map, since many receptions are at a different hall.',
      },
    ],
    tips: [
      {
        title: 'Exact times, even at night',
        text: 'A muhurtham at 3 in the morning surprises guests who didn’t read closely. Put the time big and remind once.',
      },
      {
        title: 'Hot summers',
        text: 'Hyderabad is very hot from April to June. For a day function, say if the venue has air conditioning.',
      },
      {
        title: 'Telugu, Urdu and English',
        text: 'Write in the language your family reads; every design shows it as typed.',
      },
      {
        title: 'Across the city',
        text: 'From the Old City to HITEC City can take a long time. A map link for each venue helps guests plan.',
      },
    ],
    faq: [
      {
        q: 'Can we show a muhurtham late at night?',
        a: 'Yes. Set the exact time and date; the page and the countdown follow it.',
      },
      {
        q: 'Can we add functions at home before the wedding?',
        a: 'Yes. Add as many functions as your plan includes, each with its own time and place.',
      },
      {
        q: 'Can the page be in Telugu or Urdu?',
        a: 'Yes. Type in any language; the page shows it on every phone.',
      },
    ],
  },
  {
    slug: 'mumbai',
    city: 'Mumbai',
    title: 'Wedding website for Mumbai weddings | Linksmyevent',
    description:
      'A wedding page for Mumbai: banquet slots, monsoon dates, parking and train tips, maps for every venue and replies on one list.',
    h1: 'Wedding websites for Mumbai weddings',
    sub: 'Banquet halls with fixed slots, guests coming by local train and car: one link tells everyone the time, the place and how to get there.',
    timeline: [
      {
        when: '6 weeks before',
        what: 'Share the page',
        note: 'Send it on WhatsApp; many Mumbai guests plan around work, so earlier helps.',
      },
      {
        when: 'Days before',
        what: 'Mehendi and sangeet',
        note: 'Often at a smaller venue or home: give each its own map pin.',
      },
      {
        when: 'The wedding',
        what: 'Ceremony',
        note: 'Banquet slots are fixed: ask guests to arrive on time with a clear start time.',
      },
      {
        when: 'The evening',
        what: 'Reception',
        note: 'If it’s in another suburb, say so, so guests plan the travel.',
      },
    ],
    tips: [
      {
        title: 'Heavy rain from June to September',
        text: 'For a monsoon wedding, add a note on parking and a backup way to reach the venue if roads flood.',
      },
      {
        title: 'Nearest station',
        text: 'Many guests come by local train. Add the nearest station and how far the venue is from it.',
      },
      {
        title: 'Parking is scarce',
        text: 'Say if the venue has valet or where to park, so guests don’t circle the block.',
      },
      {
        title: 'Fixed banquet slots',
        text: 'Halls often have the next event booked: a clear start and end time helps everyone.',
      },
    ],
    faq: [
      {
        q: 'Can we add the nearest station and parking?',
        a: 'Yes. Every function has a note for travel tips, and a map link opens Google Maps.',
      },
      {
        q: 'Can we show the mehendi, sangeet and wedding at different venues?',
        a: 'Yes. Each function has its own place, time and map.',
      },
      {
        q: 'How do we remind guests who haven’t replied?',
        a: 'From your guest list, send each a friendly WhatsApp reminder with one tap from your own phone.',
      },
    ],
  },
  {
    slug: 'delhi',
    city: 'Delhi',
    title: 'Wedding website for Delhi weddings | Linksmyevent',
    description:
      'A wedding page for Delhi: winter season dates, the baraat time, farmhouse venues with maps, and replies for every function on one list.',
    h1: 'Wedding websites for Delhi weddings',
    sub: 'The baraat, the pheras and the reception, often at a farmhouse on the city’s edge: one link gives every guest the time, the place and the map.',
    timeline: [
      {
        when: '2 months before',
        what: 'Save-the-date',
        note: 'Winter is busy; tell guests early, especially those flying in.',
      },
      {
        when: 'Days before',
        what: 'Mehendi, haldi and sangeet',
        note: 'Each with its time and venue, so the family knows where to be.',
      },
      {
        when: 'The evening',
        what: 'Baraat',
        note: 'Give the baraat’s start time and meeting point separately from the venue.',
      },
      {
        when: 'Late night',
        what: 'Pheras',
        note: 'Say when the pheras are, so elders who leave early know what they will miss.',
      },
    ],
    tips: [
      {
        title: 'The November to February season',
        text: 'Most Delhi weddings are in winter. Popular dates fill fast, so share your date early.',
      },
      {
        title: 'Winter fog',
        text: 'In December and January, fog can delay trains and flights. Remind travelling guests to leave extra time.',
      },
      {
        title: 'Farmhouse venues',
        text: 'Farmhouses on the city’s edge are easy to miss at night. A map link for each function saves calls.',
      },
      {
        title: 'Hindi, Punjabi and English',
        text: 'Write in the words your family uses; every design shows them as typed.',
      },
    ],
    faq: [
      {
        q: 'Can we add the baraat as its own function?',
        a: 'Yes. Give it its own start time and meeting point, with a map.',
      },
      {
        q: 'Can we share the date before we have all the details?',
        a: 'Yes. Turn on save-the-date now and the full invitation later, on the same link.',
      },
      {
        q: 'How do we know how many are coming to each function?',
        a: 'Guests reply to each function, and your guest list shows the count for each.',
      },
    ],
  },
  {
    slug: 'pune',
    city: 'Pune',
    title: 'Wedding website for Pune weddings | Linksmyevent',
    description:
      'A wedding page for Pune: lawns and mangal karyalays, Marathi wording, monsoon dates, maps for every venue and replies in one list.',
    h1: 'Wedding websites for Pune weddings',
    sub: 'Day weddings at a mangal karyalay, evening receptions on a lawn: one link shows every function, the time and the way there.',
    timeline: [
      {
        when: '6 weeks before',
        what: 'Share the page',
        note: 'Family first on WhatsApp, then friends and colleagues.',
      },
      {
        when: 'The day before',
        what: 'Haldi',
        note: 'Often at home or at the karyalay: give it its own time and map.',
      },
      {
        when: 'The wedding',
        what: 'Muhurtham',
        note: 'At the mangal karyalay, with the exact muhurtham time.',
      },
      {
        when: 'The evening',
        what: 'Reception',
        note: 'On a lawn or at a hall, with a note on what happens if it rains.',
      },
    ],
    tips: [
      {
        title: 'Lawns and karyalays',
        text: 'Lawns can be hard to find at night. A map link and a landmark in the note help guests arrive.',
      },
      {
        title: 'Marathi wording',
        text: 'Write your invitation in Marathi, English or both. Every design shows Marathi as you type it.',
      },
      {
        title: 'Lawn functions in the monsoon',
        text: 'Pune gets its rain from June to September. For an outdoor function then, say where guests can shelter.',
      },
      {
        title: 'Guests from Mumbai',
        text: 'Many come by the expressway. Add the expected arrival time so lunch isn’t rushed.',
      },
    ],
    faq: [
      {
        q: 'Can we write the invitation in Marathi?',
        a: 'Yes. Type your words in Marathi; they show correctly on every phone.',
      },
      {
        q: 'Can we add a lawn reception and a karyalay wedding?',
        a: 'Yes. Add the karyalay for the muhurtham and the lawn for the reception, each with its own map.',
      },
      {
        q: 'Can we add a rain plan?',
        a: 'Yes. Write it in the function’s note; change it any time and everyone sees the update.',
      },
    ],
  },
]

// ---------------------------------------------------------------- comparison

export const COMPARE = {
  title: 'Wedding website or printed cards? | Linksmyevent',
  description:
    'Printed wedding cards or a wedding website: what each costs, how changes and replies work, and why many couples use both.',
  h1: 'Wedding website or printed cards?',
  sub: 'An honest look at both. Many couples use both, and that’s often the best answer.',
  rows: [
    [
      'What it costs',
      'Printing, plus posting or delivering each card',
      'Free to start. Plus for premium designs',
    ],
    ['Changing a time or place', 'Reprint, or call everyone', 'Change it once; everyone sees it'],
    ['Knowing who is coming', 'Phone calls and guesses', 'Replies for each function, in one list'],
    ['Directions', 'An address on the card', 'One-tap Google Maps for every function'],
    ['Family abroad', 'A courier that takes days', 'One link on WhatsApp, at once'],
    ['Photos after the day', 'Not possible', 'Your photos on a thank-you page'],
    ['Something to hold', 'A card elders love to keep', 'Not on paper. Print a QR card for them'],
  ] as const,
  adviceTitle: 'Our honest advice',
  advice:
    'Print a few cards for the elders who like to hold one, and send one link to everyone. Put a QR code on each printed card so it opens your page, with every function, map and the reply button.',
  ctaTitle: 'Make your page, then print the QR',
  ctaSub: 'Your page comes with a QR card ready for printing.',
} as const
