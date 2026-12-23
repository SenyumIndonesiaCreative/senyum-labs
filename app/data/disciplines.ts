import type { ContributorGroup, Discipline } from './types'

export const disciplines: Discipline[] = [
  { id: 'photography', name: { id: 'Fotografi', en: 'Photography' } },
  { id: 'video', name: { id: 'Produksi Video', en: 'Video Production' } },
  { id: 'graphic-design', name: { id: 'Desain Grafis', en: 'Graphic Design' } },
  { id: 'motion-graphics', name: { id: 'Motion Graphics', en: 'Motion Graphics' } },
  { id: 'other', name: { id: 'Lainnya', en: 'Other' } },
]

export const groups: ContributorGroup[] = [
  { id: 'pkl', name: { id: 'PKL', en: 'PKL students' } },
  { id: 'intern', name: { id: 'Magang', en: 'Interns' } },
  { id: 'team', name: { id: 'Tim SIC', en: 'SIC team' } },
  { id: 'collaborator', name: { id: 'Kolaborator', en: 'Collaborators' } },
]
