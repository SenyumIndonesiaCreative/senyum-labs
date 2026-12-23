import { index, route, type RouteConfig } from '@react-router/dev/routes'

export default [
  index('routes/home.tsx'),
  route('people', 'routes/people.tsx'),
  route('people/:username/:post?', 'routes/person.tsx'),
  route('drive-test', 'routes/drive-test.tsx'),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig
