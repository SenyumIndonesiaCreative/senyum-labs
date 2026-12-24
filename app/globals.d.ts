declare const __SITE_ORIGIN__: string
// Made while building, so it isn't always there. See scripts/house.ts.
declare module '*/house.json' {
  const house: unknown
  export default house
}
