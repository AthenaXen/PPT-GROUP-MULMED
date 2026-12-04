import React from 'react'
import { useHubStore } from './store/useHubStore'
import { Lobby } from './components/Lobby'
import { Workspace } from './components/Workspace'
import { ToastStack } from './components/ToastStack'

export const App: React.FC = () => {
  const session = useHubStore((s) => s.session)

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#111214] text-[#f2f3f5]">
      {session ? <Workspace /> : <Lobby />}
      <ToastStack />
    </div>
  )
}

export default App
