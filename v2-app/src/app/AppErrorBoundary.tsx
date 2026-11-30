import { Component, type ReactNode } from 'react'
import { AppErrorPage } from '../pages/AppErrorPage'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export class AppErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false }

  public static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  public componentDidCatch(): void {
    // Keine Fehlerdetails protokollieren: künftige Fehler können private Eingaben enthalten.
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return <AppErrorPage />
    }

    return this.props.children
  }
}
