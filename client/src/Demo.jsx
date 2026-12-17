import React from 'react'
import { useSettings } from './settings'

// До: два промежуточных компонента только пересылают значение.
function Header({ theme }) { return <Menu theme={theme} /> }
function Menu({ theme }) { return <Badge theme={theme} /> }
function Badge({ theme }) { return <code>{theme}</code> }

// После: конечный компонент сам получает тему из контекста.
function NewHeader() { return <NewMenu /> }
function NewMenu() { return <ThemeBadge /> }
function ThemeBadge() {
  const { theme } = useSettings()
  return <code>{theme}</code>
}

export function Demo() {
  const { t, theme } = useSettings()
  return <section className="panel">
    <h1>{t('Передача темы', 'Passing the theme')}</h1>
    <p>{t('Переключите тему в меню и сравните значения.',
      'Switch the theme in the menu and compare the values.')}</p>
    <h2>Props</h2>
    <p>Demo → Header → Menu → Badge · <Header theme={theme} /></p>
    <h2>Context</h2>
    <p>SettingsContext → ThemeBadge · <NewHeader /></p>
    <p>{t('Header и Menu пересылают свойство theme. В новой цепочке ThemeBadge читает тему самостоятельно.',
      'Header and Menu forward the theme prop. ThemeBadge reads it directly from context.')}</p>
  </section>
}
