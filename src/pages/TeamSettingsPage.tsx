import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FAVORITE_TEAM_GROUPS } from '../constants/favoriteTeams'
import { useSettings } from '../utils/settings'
import './TeamSettingsPage.css'

function TeamSettingsPage() {
  const navigate = useNavigate()
  const { settings, update } = useSettings()
  const [selected, setSelected] = useState(settings.favoriteTeam ?? '')
  const [message, setMessage] = useState<string | null>(null)

  function save() {
    const ok = update(selected ? { ...settings, favoriteTeam: selected } : {})
    if (!ok) {
      setMessage('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.')
      return
    }
    navigate(-1)
  }

  return (
    <section className="page team-settings">
      <p className="team-settings-intro">
        응원팀을 정하면 홈 화면과 티켓에 ⭐로 표시돼요. 진행도 계산은 그대로
        모든 EPL 경기를 세요.
      </p>
      {FAVORITE_TEAM_GROUPS.map(({ league, teams }) => (
        <section className="team-settings-group" key={league}>
          <h2>{league}</h2>
          <div className="team-settings-grid">
            {teams.map((team) => (
              <button
                aria-pressed={selected === team}
                className="team-settings-option"
                key={team}
                onClick={() => setSelected(selected === team ? '' : team)}
                type="button"
              >
                {selected === team && <span aria-hidden="true">⭐ </span>}
                {team}
              </button>
            ))}
          </div>
        </section>
      ))}
      {message && (
        <p className="team-settings-error" role="alert">
          {message}
        </p>
      )}
      <div className="team-settings-actions">
        <button className="team-settings-save" onClick={save} type="button">
          {selected ? `${selected}(으)로 저장` : '응원팀 없이 저장'}
        </button>
      </div>
    </section>
  )
}

export default TeamSettingsPage
