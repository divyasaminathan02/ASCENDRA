import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  FileText,
  Gauge,
  MessageSquareText,
  Mic,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Badge, Button, Card, CardContent, Stepper } from '@/components/ui';
import Aurora from '@/components/reactbits/Aurora';
import BlurText from '@/components/reactbits/BlurText';
import GradientText from '@/components/reactbits/GradientText';
import SpotlightCard from '@/components/reactbits/SpotlightCard';
import CountUp from '@/components/reactbits/CountUp';

const FEATURES = [
  {
    icon: MessageSquareText,
    title: 'Placement Insights',
    description:
      'Browse verified alumni round breakdowns, real interview questions, and campus-specific prep tips before you step in.',
    accent: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    icon: FileText,
    title: 'AI Resume Analysis',
    description:
      'Upload your PDF resume for instant ATS checks, keyword gap detection, and friendly bullet-point suggestions.',
    accent: 'text-violet-600 dark:text-violet-400',
  },
  {
    icon: Gauge,
    title: 'Readiness Score',
    description:
      'See where you stand across DSA, core CS, resume impact, and practice tasks in one clear, motivating score.',
    accent: 'text-amber-600 dark:text-amber-400',
  },
  {
    icon: Mic,
    title: 'Live Mock Interview',
    description:
      'Rehearse technical, system design, and HR conversations at your own pace with structured feedback.',
    accent: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    icon: Briefcase,
    title: 'Placement Tracker',
    description:
      'Keep every campus drive, eligibility check, deadline, and round status organized so nothing slips through.',
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    icon: BookOpen,
    title: 'Guided Study Plan',
    description:
      'Turn overwhelming placement prep into calm weekly milestones and bite-sized daily tasks.',
    accent: 'text-violet-600 dark:text-violet-400',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    title: 'Join your college',
    description: 'Sign up with your campus workspace so drives and stories match your college.',
  },
  {
    title: 'Baseline your readiness',
    description: 'Upload your resume PDF and add target roles to get clear focus areas.',
  },
  {
    title: 'Practice with purpose',
    description: 'Work through daily tasks, verified alumni stories, and mock interviews.',
  },
  {
    title: 'Track & land offers',
    description: 'Apply to open drives and stay calm through every shortlist and final round.',
  },
];

const FAQS = [
  {
    q: 'Is ASCENDRA built for specific colleges?',
    a: 'Yes. Every student, alumni, and placement officer belongs to a college workspace so drives, eligibility rules, and interview stories stay relevant to your campus.',
  },
  {
    q: 'How does the AI Resume Analysis work?',
    a: 'Upload a PDF resume in your workspace. ASCENDRA extracts the text, checks role-relevant keywords, and gives you actionable feedback on impact metrics and formatting.',
  },
  {
    q: 'Can alumni contribute after graduating?',
    a: 'Yes! Alumni accounts can publish verified interview experience posts to guide juniors preparing for upcoming campus drives.',
  },
  {
    q: 'Are the stats on this demo real?',
    a: 'All demo numbers and sample profiles in the seeded preview are clearly marked SAMPLE so you can test every feature safely before onboarding your college.',
  },
];

export function LandingPage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Navbar */}
      <header className="sticky top-0 z-40 glass-surface border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="ASCENDRA Home">
            <AscendraLogo size="md" showTagline />
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              How it works
            </a>
            <a href="#faq" className="hover:text-indigo-600 dark:hover:text-indigo-400">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleTheme(false)}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm">Open Workspace</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section with React Bits Aurora, BlurText, GradientText & CountUp */}
        <section className="relative overflow-hidden py-20 sm:py-28">
          <div className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-65">
            <Aurora
              colorStops={['#4f46e5', '#7c3aed', '#f59e0b']}
              blend={0.55}
              amplitude={0.9}
              speed={0.6}
              lightMode={resolvedTheme === 'light'}
            />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 dark:border-indigo-500/30 bg-white/80 dark:bg-slate-900/80 px-4 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 shadow-sm backdrop-blur-md mb-6">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>AI-Powered Campus Placement Prep</span>
            </div>

            <div className="max-w-4xl mx-auto space-y-5">
              <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08]">
                <BlurText
                  text="Walk into every placement round calm and confident."
                  delay={60}
                  animateBy="words"
                  direction="bottom"
                  className="justify-center"
                />
                <span className="block mt-3">
                  <GradientText
                    colors={['#4f46e5', '#7c3aed', '#f59e0b', '#4f46e5']}
                    animationSpeed={6}
                    className="font-extrabold"
                  >
                    Rise ready.
                  </GradientText>
                </span>
              </h1>

              <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                ASCENDRA brings your resume feedback, verified alumni interview stories, live mock
                interviews, and campus drive tracker together in one clear student workspace.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                  <Button size="lg">
                    {isAuthenticated ? 'Go to Dashboard' : 'Start Preparing Free'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button size="lg" variant="outline">
                    Explore Sample Demo
                  </Button>
                </Link>
              </div>
            </div>

            {/* CountUp Demo Stats (clearly labelled SAMPLE benchmarks) */}
            <div className="mt-14 max-w-4xl mx-auto">
              <div className="flex justify-center mb-3">
                <Badge variant="amber">SAMPLE BENCHMARK METRICS</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Sample Resume Score Lift', value: 28, suffix: '%' },
                  { label: 'Sample Practice Prompts', value: 240, suffix: '+' },
                  { label: 'Sample Readiness Target', value: 85, suffix: '/100' },
                ].map((stat) => (
                  <Card key={stat.label} glass>
                    <CardContent className="p-5 text-center">
                      <div className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                        <CountUp to={stat.value} duration={1.6} suffix={stat.suffix} />
                      </div>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                        {stat.label}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid with React Bits SpotlightCard */}
        <section id="features" className="py-20 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <Badge variant="primary">Everything in one workspace</Badge>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                Built for how students actually prepare
              </h2>
              <p className="text-slate-600 dark:text-slate-400">
                No scattered spreadsheets or confusing jargon—just friendly tools that show what to do next.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <SpotlightCard
                    key={feature.title}
                    theme={resolvedTheme}
                    spotlightColor={resolvedTheme === 'dark' ? '#6366f1' : '#4f46e5'}
                    className="rounded-2xl p-6"
                  >
                    <div className="space-y-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/15">
                        <Icon className={`h-5 w-5 ${feature.accent}`} aria-hidden="true" />
                      </div>
                      <h3 className="text-lg font-bold">{feature.title}</h3>
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {feature.description}
                      </p>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="py-20 bg-slate-100/70 dark:bg-slate-900/40 border-y border-slate-200/70 dark:border-slate-800/80"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-3">
              <Badge variant="amber">Simple 4-step flow</Badge>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                From first resume draft to offer day
              </h2>
            </div>
            <Stepper steps={HOW_IT_WORKS_STEPS} currentStep={1} />
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight">Frequently asked questions</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Clear answers for students, alumni, and campus placement officers.
              </p>
            </div>

            <div className="space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <Card key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left font-bold text-sm sm:text-base"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <AscendraLogo size="sm" showTagline />
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              Multi-college ready
            </span>
            <span>&copy; {new Date().getFullYear()} ASCENDRA. Rise ready.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
