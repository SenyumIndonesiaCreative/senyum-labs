import { route, type RouteConfig } from '@react-router/dev/routes'

export default [
  // The same page at both addresses, so that a change of language doesn't start it again.
  route('id?', 'routes/home.tsx'),
  route('id?/people', 'routes/people.tsx'),
  route('id?/people/:username/:post?', 'routes/person.tsx'),
  route('join', 'routes/join.tsx'),
  route('door', 'routes/door.tsx'),
  route('drive-test', 'routes/drive-test.tsx'),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig
