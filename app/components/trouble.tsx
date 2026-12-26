import type { Problem } from '~/house'
import { useLanguage } from '~/i18n'

export function Trouble({ problem }: { problem?: Problem }) {
  const { t } = useLanguage()
  return problem ? (
    <p className="help wrong" role="alert">
      {t.join.problems[problem]}
    </p>
  ) : null
}
