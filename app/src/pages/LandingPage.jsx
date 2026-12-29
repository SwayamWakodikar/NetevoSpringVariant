import { Link } from 'react-router-dom'
import { ArrowRight, Zap, Users, FileText, CheckSquare, FolderKanban, Shield } from 'lucide-react'

const features = [
  {
    icon: Users,
    title: 'Team Workspaces',
    description: 'Create workspaces for your teams, manage members, and assign Owner, Admin, or Member roles.',
  },
  {
    icon: FolderKanban,
    title: 'Projects',
    description: 'Organize work into focused projects inside each workspace with clear ownership and descriptions.',
  },
  {
    icon: CheckSquare,
    title: 'Task Tracking',
    description: 'Create, assign, prioritize, and track tasks across To Do, In Progress, and Done statuses.',
  },
  {
    icon: FileText,
    title: 'Collaborative Docs',
    description: 'Each project includes a shared rich-text document powered by Yjs CRDT synchronization.',
  },
  {
    icon: Zap,
    title: 'Real-Time Sync',
    description: 'Edits stream live over WebSockets so teammates always see up-to-date project notes together.',
  },
  {
    icon: Shield,
    title: 'Token-Secured Access',
    description: 'JWT authentication protects your workspaces, projects, tasks, and WebSocket document sessions.',
  },
]

export default function LandingPage() {
  return (
    <div
      className="min-h-screen text-text-primary"
      style={{
        background: `
          repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.025) 0px, rgba(255, 255, 255, 0.025) 1px, transparent 1px, transparent 40px),
          repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.025) 0px, rgba(255, 255, 255, 0.025) 1px, transparent 1px, transparent 40px),
          var(--color-bg-primary)
        `,
      }}
    >
      {/* ---- Navbar ---- */}
      <div className="fixed top-0 left-0 right-0 z-[100] pt-4 pb-6 px-4 bg-gradient-to-b from-bg-primary via-bg-primary/85 to-transparent pointer-events-none">
        <nav className="pointer-events-auto max-w-[960px] mx-auto flex items-center justify-between px-4 py-2.5 rounded-2xl border border-border-default bg-[rgba(17,17,19,0.92)] backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-[0.9375rem] font-semibold text-text-primary transition-opacity duration-150 hover:opacity-90"
          >
            <span className="w-7 h-7 rounded-lg bg-accent-primary text-accent-fg flex items-center justify-center shrink-0">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 4L12 8L20 4V16L12 20L4 16V4Z" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" />
                <path d="M12 8V20" stroke="currentColor" strokeWidth="2.3" />
                <path d="M4 4L12 8" stroke="currentColor" strokeWidth="2.3" />
                <path d="M20 4L12 8" stroke="currentColor" strokeWidth="2.3" />
              </svg>
            </span>
            <span className="tracking-[-0.015em]">Netevo</span>
          </Link>

          <div className="hidden md:flex items-center gap-1 rounded-full border border-border-muted bg-bg-tertiary/60 p-1">
            <a
              href="#top"
              className="px-3.5 py-1 rounded-full text-xs font-medium text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
            >
              Overview
            </a>
            <a
              href="#preview"
              className="px-3.5 py-1 rounded-full text-xs font-medium text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
            >
              Preview
            </a>
            <a
              href="#features"
              className="px-3.5 py-1 rounded-full text-xs font-medium text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
            >
              Features
            </a>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to="/login"
              className="inline-flex items-center justify-center font-medium rounded-lg transition-colors whitespace-nowrap text-xs text-text-secondary hover:text-text-primary hover:bg-bg-elevated px-3.5 py-2"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-lg transition-all whitespace-nowrap text-xs gap-1.5 bg-accent-primary text-accent-fg font-semibold hover:bg-accent-hover shadow-[0_0_0_1px_rgba(59,130,246,0.4),0_4px_16px_-4px_rgba(37,99,235,0.6)] px-3.5 py-2"
            >
              Get Started <ArrowRight size={14} />
            </Link>
          </div>
        </nav>
      </div>

      {/* ---- Hero Section ---- */}
      <section id="top" className="relative px-6 pt-40 pb-20 text-center overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.14)_0%,rgba(37,99,235,0.04)_40%,transparent_70%)] pointer-events-none" />
        <div className="relative max-w-[720px] mx-auto">
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-border-default bg-bg-secondary text-xs font-medium text-text-secondary mb-8 animate-[fadeInUp_0.6s_ease_both]">
            <Zap size={14} className="text-status-orange" />
            <span>Real-time collaborative editing with Yjs</span>
          </div>

          <h1 className="text-4xl md:text-[3.5rem] font-extrabold leading-[1.1] tracking-[-0.03em] text-text-primary mb-6 animate-[fadeInUp_0.7s_ease_0.1s_both]">
            The workspace where
            <br />
            <span className="bg-clip-text text-transparent bg-[linear-gradient(135deg,#fafafa_0%,#3b82f6_55%,#2563eb_100%)]">
              teams think together.
            </span>
          </h1>

          <p className="text-lg leading-[1.7] text-text-muted max-w-[540px] mx-auto mb-8 animate-[fadeInUp_0.7s_ease_0.2s_both]">
            Workspaces, projects, tasks, and live collaborative docs in one focused app for engineering teams.
          </p>

          <div className="flex flex-col md:flex-row items-center justify-center gap-4 mb-12 animate-[fadeInUp_0.7s_ease_0.3s_both]">
            <Link
              to="/register"
              className="w-full md:w-auto inline-flex items-center justify-center font-medium rounded-md transition-colors whitespace-nowrap bg-accent-primary text-accent-fg font-semibold hover:bg-accent-hover shadow-sm px-6 py-3 text-[0.9375rem] gap-2.5"
            >
              Get started <ArrowRight size={18} />
            </Link>
            <Link
              to="/login"
              className="w-full md:w-auto inline-flex items-center justify-center font-medium rounded-md transition-colors whitespace-nowrap border border-border-default bg-transparent text-text-primary hover:bg-border-muted px-6 py-3 text-[0.9375rem]"
            >
              Sign in to workspace
            </Link>
          </div>
        </div>

        {/* Workspace Preview */}
        <div id="preview" className="scroll-mt-28 max-w-[960px] mx-auto mt-10 perspective-1000 animate-[fadeInUp_0.8s_ease_0.4s_both]">
          <div className="rounded-xl border border-border-default bg-bg-secondary overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.6),0_0_80px_rgba(37,99,235,0.08)]">
            <div className="flex items-center gap-4 px-4 py-3 bg-bg-tertiary border-b border-border-muted">
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-status-red" />
                <span className="w-2.5 h-2.5 rounded-full bg-status-orange" />
                <span className="w-2.5 h-2.5 rounded-full bg-status-green" />
              </div>
              <span className="text-xs text-text-faint">Netevo Workspace</span>
            </div>
            <div className="flex min-h-[280px]">
              <div className="hidden md:flex flex-col gap-1 w-[210px] border-r border-border-muted p-4 text-left">
                <div className="text-[11px] uppercase tracking-wider text-text-faint px-2 mb-1">
                  Workspaces
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-md text-xs bg-bg-elevated text-text-primary">
                  <FolderKanban size={14} />
                  <span>Projects</span>
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-md text-xs text-text-muted">
                  <CheckSquare size={14} />
                  <span>Tasks</span>
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-md text-xs text-text-muted">
                  <Users size={14} />
                  <span>Members</span>
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-md text-xs text-text-muted">
                  <FileText size={14} />
                  <span>Collaborative Doc</span>
                </div>
              </div>
              <div className="flex-1 p-6 md:p-8 text-left">
                <div className="flex items-center justify-between mb-6">
                  <div className="h-5 w-48 rounded bg-bg-elevated" />
                  <div className="h-6 w-20 rounded-full bg-[rgba(63,185,80,0.12)] border border-[rgba(63,185,80,0.3)]" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                  <div className="h-20 rounded-lg border border-border-muted bg-bg-tertiary p-3">
                    <div className="h-2.5 w-14 rounded bg-bg-elevated mb-3" />
                    <div className="h-2 w-full rounded bg-bg-elevated mb-2" />
                    <div className="h-2 w-2/3 rounded bg-bg-elevated" />
                  </div>
                  <div className="h-20 rounded-lg border border-border-muted bg-bg-tertiary p-3">
                    <div className="h-2.5 w-20 rounded bg-bg-elevated mb-3" />
                    <div className="h-2 w-full rounded bg-bg-elevated mb-2" />
                    <div className="h-2 w-1/2 rounded bg-bg-elevated" />
                  </div>
                  <div className="h-20 rounded-lg border border-border-muted bg-bg-tertiary p-3">
                    <div className="h-2.5 w-12 rounded bg-bg-elevated mb-3" />
                    <div className="h-2 w-full rounded bg-bg-elevated mb-2" />
                    <div className="h-2 w-3/4 rounded bg-bg-elevated" />
                  </div>
                </div>
                <div className="h-3 bg-bg-elevated rounded w-full mb-2.5" />
                <div className="h-3 bg-bg-elevated rounded w-[85%] mb-2.5" />
                <div className="h-3 bg-bg-elevated rounded w-[60%]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---- Features Section ---- */}
      <section className="scroll-mt-24 max-w-[1200px] mx-auto px-6 py-24 border-t border-border-muted" id="features">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-[2.25rem] font-extrabold tracking-[-0.02em] mb-4 text-text-primary">
            Built for focused teamwork
          </h2>
          <p className="text-[1.0625rem] text-text-muted max-w-[520px] mx-auto leading-[1.65]">
            Everything you need to organize workspaces, manage projects and tasks, and edit documents live.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {features.map((feature, i) => {
            const Icon = feature.icon
            return (
              <div
                key={feature.title}
                className="p-8 rounded-xl border border-border-muted bg-bg-secondary transition-all duration-250 animate-[fadeInUp_0.6s_ease_both] hover:border-border-default hover:bg-bg-tertiary hover:-translate-y-1 hover:shadow-lg"
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <div className="w-11 h-11 flex items-center justify-center rounded-md bg-[rgba(37,99,235,0.12)] text-accent-primary mb-4">
                  <Icon size={22} />
                </div>
                <h3 className="text-base font-semibold mb-2 text-text-primary">{feature.title}</h3>
                <p className="text-[0.8125rem] leading-[1.6] text-text-muted">{feature.description}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* ---- CTA Section ---- */}
      <section className="relative px-6 py-24 text-center overflow-hidden border-t border-border-muted">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.14)_0%,transparent_70%)] pointer-events-none" />
        <div className="relative">
          <h2 className="text-[2.25rem] font-extrabold tracking-[-0.02em] mb-4">Ready to get started?</h2>
          <p className="text-[1.0625rem] text-text-muted mb-8">
            Create your account and set up your first workspace in seconds.
          </p>
          <div className="flex justify-center">
            <Link
              to="/register"
              className="inline-flex items-center justify-center font-medium rounded-md transition-colors whitespace-nowrap bg-accent-primary text-accent-fg font-semibold hover:bg-accent-hover shadow-sm px-6 py-3 text-[0.9375rem] gap-2.5"
            >
              Create an account <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* ---- Footer ---- */}
      <footer className="max-w-[1200px] mx-auto border-t border-border-muted py-10 px-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-text-faint">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-text-primary">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M4 4L12 8L20 4V16L12 20L4 16V4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M12 8V20" stroke="currentColor" strokeWidth="2" />
              <path d="M4 4L12 8" stroke="currentColor" strokeWidth="2" />
              <path d="M20 4L12 8" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span>Netevo</span>
          </Link>
          <span>© 2026 Netevo.</span>
        </div>
      </footer>
    </div>
  )
}
