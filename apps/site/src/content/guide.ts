/** The invitation guide (board WebGuide; build roadmap Part 7): what to gather, when to send what, and words to use. */
export const GUIDE = {
  seoTitle: 'Invitation guide: what to send and when | Linksmyevent',
  description:
    'Everything to gather for your invitation, when to send the save-the-date and the full page, wording you can copy, and the mistakes to avoid.',
  h1: 'Your invitation, step by step',
  sub: 'Everything to gather, when to send what, and words you can use.',
  checklist: [
    'Your names, the way you want them shown',
    'Date and time of every function',
    'Venue names and Google Maps links',
    'Dress code for each function, if any',
    'A reply-by date',
    'Who guests can call with questions',
    'A photo of you two (optional)',
    'Your story in a few lines (optional)',
  ],
  when: [
    { when: '4 to 6 months before', what: 'Send a save-the-date with the date and city' },
    { when: '2 to 3 months before', what: 'Make the full page: every function, maps and replies' },
    { when: '6 weeks before', what: 'Share the link on WhatsApp, family first' },
    { when: '3 weeks before', what: 'One gentle reminder to those who haven’t replied' },
    { when: '1 week before', what: 'Send the headcount to the caterer' },
    { when: 'After the day', what: 'Add your photos to the same page for everyone who came' },
  ],
  wording: [
    {
      name: 'Formal',
      text: 'Together with our families, we request the pleasure of your company at the wedding of Anu and Rahul.',
    },
    {
      name: 'Warm',
      text: 'We’re getting married! Come celebrate with us in Kochi, from the haldi to the reception.',
    },
    {
      name: 'WhatsApp message',
      text: 'Namaste! All the details, the map and the reply button are here: linksmyevent.com/anu-rahul',
    },
  ],
  mistakes: [
    { title: 'Starting late', text: 'Relatives abroad need weeks to plan. Share the date early.' },
    { title: 'Too many questions', text: 'Ask for a name and who is coming. Keep the rest optional.' },
    { title: 'No map links', text: 'Halls are easy to miss. Add a Google Maps link to every function.' },
    { title: 'Not testing on a phone', text: 'Open your page on your own phone before sending it.' },
  ],
} as const
