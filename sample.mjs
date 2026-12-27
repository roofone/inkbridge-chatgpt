const sampleNotes = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    title: 'Sample meeting — onboarding pilot',
    notebook: 'Synthetic examples',
    excerpt: 'Decisions\n• Start with one team and compare against the current process.\nActions\n[ ] Record the time spent reviewing each summary.\nOpen questions\n• What errors should trigger a pause?',
    url: null,
    limited: false,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    title: 'Sample meeting — weekly review',
    notebook: 'Synthetic examples',
    excerpt: 'Follow-ups\n• Review the first week’s examples before expanding the pilot.\n[ ] Bring two summaries that needed a correction.',
    url: null,
    limited: false,
  },
];

export const demoNotes = {
  async search({ title, limit }) {
    const found = sampleNotes.filter((note) => note.title.toLowerCase().includes(title.toLowerCase()));
    return {
      notes: found.slice(0, limit).map(({ id, title, notebook, url }) => ({ id, title, notebook, url })),
      moreMatches: found.length > limit,
    };
  },
  async read({ noteId }) {
    return sampleNotes.find((note) => note.id === noteId) ?? null;
  },
};
