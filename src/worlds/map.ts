export const MAP = {
  cortex: { title: 'Home', a: '#9160ff', b: '#34debc' },
  work: { title: 'Work', a: '#9160ff', b: '#ff9ad0' },
  about: { title: 'About', a: '#ff8f7a', b: '#ffcf7a' },
  toolkit: { title: 'Toolkit', a: '#2fe0c4', b: '#5b8dff' },
  milestones: { title: 'Milestones', a: '#ffad43', b: '#ff5f86' },
  notes: { title: 'Blog', a: '#a97bff', b: '#ffd9a0' },
  contact: { title: 'Contact', a: '#6cb8ff', b: '#c8a2ff' },
} as const;
export type Place = keyof typeof MAP;
export const ORDER: Place[] = ['work', 'about', 'toolkit', 'milestones', 'notes', 'contact'];
