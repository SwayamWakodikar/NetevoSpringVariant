import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info)
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' })
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-bg-primary text-text-primary flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-border-default bg-bg-secondary p-6 text-center flex flex-col items-center gap-4 shadow-2xl">
            <div className="w-12 h-12 rounded-xl bg-[rgba(220,59,59,0.12)] border border-[rgba(220,59,59,0.3)] text-[#f87171] flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-text-primary">Something went wrong</h2>
              <p className="text-xs text-text-muted mt-1.5 leading-relaxed">
                {this.state.message}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-accent-primary text-accent-fg hover:bg-accent-hover"
            >
              <RefreshCw size={13} /> Reload app
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
