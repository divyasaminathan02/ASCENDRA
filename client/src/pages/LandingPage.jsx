import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  FileText,
  Gauge,
  GraduationCap,
  MapPin,
  Menu,
  MessageSquareText,
  Mic,
  Moon,
  Search,
  Sparkles,
  Sun,
  Users,
  Video,
  X,
} from 'lucide-react';
import { api } from '@/api/client';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { CompanyLogo } from '@/components/brand/CompanyLogo';
import { Badge, Button, Modal } from '@/components/ui';
import CountUp from '@/components/reactbits/CountUp';

export function LandingPage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroSearch, setHeroSearch] = useState('');
  const [legalModal, setLegalModal] = useState(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const { data: summary } = useQuery({
    queryKey: ['landing-summary'],
    queryFn: async () => {
      const { data } = await api.get('/colleges/landing/summary');
      return data.data;
    },
    staleTime: 60_000,
  });

  const stats = summary?.stats || {
    collegesCount: 0,
    companiesCount: 0,
    verifiedRecordsCount: 0,
    approvedExperiencesCount: 0,
    membersCount: 0,
  };
  const featuredColleges = summary?.featuredColleges || [];
  const featuredCompanies = summary?.featuredCompanies || [];
  const featuredExperiences = summary?.featuredExperiences || [];

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/colleges?search=${encodeURIComponent(q)}` : '/colleges');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#171613] text-[#E9E1D3] selection:bg-[#D5C4A1] selection:text-[#171613]">
      {/* Editorial Navigation Bar */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-[#171613]/95 backdrop-blur-md border-b border-[#D5C4A1]/20 shadow-lg shadow-black/40'
            : 'bg-gradient-to-b from-[#171613]/85 via-[#171613]/45 to-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link to="/" aria-label="ASCENDRA Home">
            <AscendraLogo size="md" showTagline lightText />
          </Link>

          <nav
            aria-label="Primary site navigation"
            className="hidden lg:flex items-center gap-7 text-xs font-semibold uppercase tracking-[0.12em] text-[#E9E1D3]/85"
          >
            <Link to="/colleges" className="hover:text-[#D5C4A1] transition-colors">
              Discover Colleges
            </Link>
            <a href="#companies" className="hover:text-[#D5C4A1] transition-colors">
              Companies
            </a>
            <Link to="/community" className="hover:text-[#D5C4A1] transition-colors">
              Community
            </Link>
            <Link to="/experiences" className="hover:text-[#D5C4A1] transition-colors">
              Alumni Experiences
            </Link>
            <a href="#about" className="hover:text-[#D5C4A1] transition-colors">
              About
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleTheme(false)}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} workspace theme`}
              className="hidden sm:inline-flex rounded-xl p-2 text-[#D5C4A1] hover:bg-[#302B25]/80 transition-colors"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm" variant="amber">
                  Open Workspace <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <div className="hidden sm:flex items-center gap-2.5">
                <Link to="/login">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-[#E9E1D3] hover:text-[#D5C4A1] hover:bg-[#302B25]/70"
                  >
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" variant="amber">
                    Join ASCENDRA
                  </Button>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile navigation"
              className="lg:hidden rounded-xl p-2 text-[#E9E1D3] hover:bg-[#302B25]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#171613]/98 border-b border-[#D5C4A1]/20 px-5 py-5 space-y-3">
            <div className="grid gap-2 text-sm font-medium text-[#E9E1D3]">
              <Link to="/colleges" className="py-2 hover:text-[#D5C4A1]">
                Discover Colleges
              </Link>
              <a
                href="#companies"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#D5C4A1]"
              >
                Companies
              </a>
              <Link to="/community" className="py-2 hover:text-[#D5C4A1]">
                Community
              </Link>
              <Link to="/experiences" className="py-2 hover:text-[#D5C4A1]">
                Alumni Experiences
              </Link>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#D5C4A1]"
              >
                About
              </a>
            </div>
            {!isAuthenticated && (
              <div className="pt-2 flex gap-2">
                <Link to="/login" className="flex-1">
                  <Button variant="outline" className="w-full text-[#E9E1D3] border-[#D5C4A1]/40">
                    Login
                  </Button>
                </Link>
                <Link to="/register" className="flex-1">
                  <Button variant="amber" className="w-full">
                    Join ASCENDRA
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* FULL-SCREEN CINEMATIC HERO */}
      <section className="relative min-h-screen flex items-end lg:items-center pt-28 pb-20 overflow-hidden">
        <img
          src="/images/hero-campus.jpg"
          alt="Modern university architectural campus at golden hour"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#171613] via-[#171613]/72 to-[#171613]/45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#171613]/92 via-[#171613]/55 to-transparent"
        />
        <div aria-hidden="true" className="absolute inset-0 editorial-grain opacity-60" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="max-w-3xl space-y-7"
          >
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#D5C4A1]/35 bg-[#211D19]/75 backdrop-blur-md px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D5C4A1]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ASCENDRA • University Discovery & Placement Intelligence</span>
            </div>

            <h1 className="font-editorial text-4xl sm:text-6xl lg:text-[4.25rem] font-semibold tracking-tight leading-[1.05] text-[#E9E1D3]">
              Your Journey.{' '}
              <span className="italic font-normal text-[#D5C4A1]">Your Ambition.</span>{' '}
              Your Ascent.
            </h1>

            <p className="text-base sm:text-xl text-[#E9E1D3]/85 leading-relaxed max-w-2xl font-normal">
              Discover universities. Connect with students and alumni. Explore real placement
              opportunities. Prepare for your future with intelligent AI-powered guidance.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link to="/colleges">
                <Button size="lg" variant="amber" className="shadow-xl shadow-black/40">
                  Explore ASCENDRA
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/register">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-[#D5C4A1]/50 text-[#E9E1D3] bg-[#211D19]/50 backdrop-blur-sm hover:bg-[#302B25]"
                >
                  Join the Community
                </Button>
              </Link>
            </div>

            {/* Integrated Hero Discovery Search */}
            <form
              onSubmit={handleHeroSearch}
              className="max-w-xl flex items-center gap-2 rounded-2xl border border-[#D5C4A1]/25 bg-[#211D19]/85 backdrop-blur-md p-1.5 shadow-2xl"
            >
              <Search className="h-4 w-4 text-[#D5C4A1] ml-3 shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder="Search universities by name, degree, or city (e.g., IIT, Chennai, B.Tech)..."
                aria-label="Search universities"
                className="w-full bg-transparent text-sm text-[#E9E1D3] placeholder:text-[#9B8D7A] px-2 py-2.5 focus:outline-none"
              />
              <Button type="submit" size="sm" variant="amber">
                Search
              </Button>
            </form>
          </motion.div>
        </div>
      </section>

      {/* GENUINE PLATFORM COUNTS STRIP */}
      <section className="border-y border-[#D5C4A1]/15 bg-[#211D19] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1 border-l border-[#D5C4A1]/30 pl-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#82715D] font-semibold">
              Universities Indexed
            </p>
            <p className="text-3xl font-extrabold text-[#D5C4A1]">
              <CountUp to={stats.collegesCount} />
            </p>
            <p className="text-xs text-[#A99B87]">Verified institutions in directory</p>
          </div>
          <div className="space-y-1 border-l border-[#D5C4A1]/30 pl-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#82715D] font-semibold">
              Global & Indian Employers
            </p>
            <p className="text-3xl font-extrabold text-[#E9E1D3]">
              <CountUp to={stats.companiesCount} />
            </p>
            <p className="text-xs text-[#A99B87]">Companies tracked across 12 sectors</p>
          </div>
          <div className="space-y-1 border-l border-[#D5C4A1]/30 pl-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#82715D] font-semibold">
              Verified Hiring Records
            </p>
            <p className="text-3xl font-extrabold text-[#D5C4A1]">
              <CountUp to={stats.verifiedRecordsCount} />
            </p>
            <p className="text-xs text-[#A99B87]">College-wise published records</p>
          </div>
          <div className="space-y-1 border-l border-[#D5C4A1]/30 pl-4">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#82715D] font-semibold">
              Alumni Interview Stories
            </p>
            <p className="text-3xl font-extrabold text-[#E9E1D3]">
              <CountUp to={stats.approvedExperiencesCount} />
            </p>
            <p className="text-xs text-[#A99B87]">Approved real round breakdowns</p>
          </div>
        </div>
      </section>

      {/* SECTION A — EDITORIAL COLLEGE DISCOVERY */}
      <section id="college-discovery" className="py-24 bg-[#171613] editorial-grain">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
                01 / College Discovery
              </p>
              <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#E9E1D3] leading-tight">
                Compare Universities by Verified Placement Reality
              </h2>
              <p className="text-base text-[#C8BCA8] leading-relaxed">
                Incoming students explore degrees, academic departments, historical placement
                statistics, and verified recruiting companies side by side — with unavailable figures
                honestly marked instead of estimated.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link to="/colleges">
                  <Button variant="amber">
                    Explore College Directory <Compass className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/colleges/compare">
                  <Button variant="outline" className="text-[#E9E1D3]">
                    Compare Institutions
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 relative">
              <div className="relative rounded-3xl overflow-hidden border border-[#D5C4A1]/20 shadow-2xl">
                <img
                  src="/images/campus-library.jpg"
                  alt="Contemporary university academic atrium"
                  loading="lazy"
                  className="w-full h-80 sm:h-96 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#171613] via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-4 rounded-2xl bg-[#211D19]/90 backdrop-blur-md border border-[#D5C4A1]/25 px-5 py-3.5">
                  <div>
                    <p className="text-[11px] uppercase tracking-widest text-[#D5C4A1]">
                      For Incoming & Current Students
                    </p>
                    <p className="text-sm font-semibold text-[#E9E1D3]">
                      Shortlist colleges • View real recruiters • Connect with alumni
                    </p>
                  </div>
                  <GraduationCap className="h-6 w-6 text-[#D5C4A1] shrink-0" />
                </div>
              </div>
            </div>
          </div>

          {featuredColleges.length > 0 && (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredColleges.map((col) => (
                <Link
                  key={col.id}
                  to={`/colleges/${col.id}`}
                  className="group rounded-2xl border border-[#D5C4A1]/18 bg-[#211D19] hover:border-[#D5C4A1]/50 transition-all overflow-hidden flex flex-col justify-between p-6 space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <Badge variant="amber">{col.collegeType || col.code}</Badge>
                      <span className="text-xs font-semibold text-[#D5C4A1]">{col.code}</span>
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#E9E1D3] group-hover:text-[#D5C4A1] transition-colors">
                      {col.name}
                    </h3>
                    <p className="text-xs text-[#A99B87] flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#D5C4A1]" />
                      {col.location || 'India'}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-4 border-t border-[#D5C4A1]/12 text-xs">
                    <div>
                      <p className="text-[#82715D]">Recruiters</p>
                      <p className="font-bold text-[#E9E1D3] mt-0.5">
                        {col.recruitingCompaniesCount || 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#82715D]">Avg Package</p>
                      <p className="font-bold text-[#D5C4A1] mt-0.5">
                        {col.latestPlacementStat?.averagePackageLpa != null
                          ? `${col.latestPlacementStat.averagePackageLpa} LPA`
                          : 'Not Available'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#82715D]">Stories</p>
                      <p className="font-bold text-[#E9E1D3] mt-0.5">
                        {col.alumniExperiencesCount || 0}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="editorial-divider" />

      {/* SECTION B — COMPANY INTELLIGENCE */}
      <section id="companies" className="py-24 bg-[#211D19]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
                02 / Company Intelligence
              </p>
              <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#E9E1D3]">
                Official Employer Hiring Records Across Campuses
              </h2>
              <p className="text-sm sm:text-base text-[#C8BCA8]">
                Every company record pairs official brand identity with college-wise selection
                counts, documented recruitment rounds, job roles, and verified package data.
              </p>
            </div>
            <Link to={isAuthenticated ? '/companies' : '/register'}>
              <Button variant="amber">
                View All Employers <Building2 className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {featuredCompanies.slice(0, 12).map((company) => (
              <Link
                key={company.id}
                to={isAuthenticated ? `/companies/${company.id}` : '/register'}
                className="group rounded-2xl border border-[#D5C4A1]/15 bg-[#171613] hover:border-[#D5C4A1]/45 p-4 flex flex-col items-center text-center gap-3 transition-all"
              >
                <div className="h-12 w-12 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-sm">
                  <CompanyLogo company={company} size={36} />
                </div>
                <div className="min-w-0 w-full">
                  <p className="text-xs font-bold text-[#E9E1D3] truncate group-hover:text-[#D5C4A1]">
                    {company.name}
                  </p>
                  <p className="text-[11px] text-[#82715D] truncate mt-0.5">{company.category}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="editorial-divider" />

      {/* SECTION C — ALUMNI EXPERIENCES */}
      <section className="py-24 bg-[#171613]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
              03 / Alumni Network & Interview Vault
            </p>
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#E9E1D3] leading-tight">
              Learn Directly From Graduates Who Cleared the Rounds
            </h2>
            <p className="text-base text-[#C8BCA8] leading-relaxed">
              Alumni share authentic round sequences, coding problems, aptitude sections, HR prompts,
              and preparation notes — clearly separating community submissions from college-verified
              experiences.
            </p>
            <div className="rounded-2xl overflow-hidden border border-[#D5C4A1]/20">
              <img
                src="/images/mentorship-lounge.jpg"
                alt="Alumni mentor guiding a college student"
                loading="lazy"
                className="w-full h-64 object-cover"
              />
            </div>
            <Link to="/experiences" className="inline-block">
              <Button variant="outline" className="text-[#E9E1D3]">
                Browse Alumni Experiences <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-5">
            {featuredExperiences.map((exp) => (
              <div
                key={exp.id}
                className="rounded-2xl border border-[#D5C4A1]/18 bg-[#211D19] p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={exp.isVerifiedAlumni ? 'success' : 'primary'}>
                      {exp.isVerifiedAlumni ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Verified Alumni
                        </>
                      ) : (
                        'Community Experience'
                      )}
                    </Badge>
                    <span className="text-xs text-[#82715D]">{exp.year}</span>
                  </div>
                  <div>
                    <h3 className="font-editorial text-xl font-semibold text-[#E9E1D3]">
                      {exp.companyName}
                    </h3>
                    <p className="text-xs text-[#D5C4A1] font-semibold mt-0.5">{exp.role}</p>
                  </div>
                  <p className="text-sm text-[#C8BCA8] line-clamp-3 leading-relaxed">
                    {exp.tips || 'Full round-by-round technical and HR notes shared on ASCENDRA.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#D5C4A1]/12 flex items-center justify-between gap-2 text-xs text-[#A99B87]">
                  <div>
                    <p className="font-semibold text-[#E9E1D3]">{exp.authorName}</p>
                    <p className="text-[11px] text-[#82715D]">
                      {exp.collegeCode || exp.collegeName || 'Campus Member'}
                      {exp.authorCompany ? ` • ${exp.authorCompany}` : ''}
                    </p>
                  </div>
                  <Link
                    to="/experiences"
                    className="text-[#D5C4A1] font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    Read <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="editorial-divider" />

      {/* SECTION D — AI-POWERED PREPARATION */}
      <section className="py-24 bg-[#211D19]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-3xl overflow-hidden border border-[#D5C4A1]/20 shadow-2xl">
              <img
                src="/images/interview-prep.jpg"
                alt="Student preparing with AI placement intelligence tools"
                loading="lazy"
                className="w-full h-80 object-cover"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[#D5C4A1]/18 bg-[#171613] p-5 space-y-2">
                <FileText className="h-5 w-5 text-[#D5C4A1]" />
                <p className="text-sm font-bold text-[#E9E1D3]">AI Resume Analyzer</p>
                <p className="text-xs text-[#A99B87]">
                  ATS keyword scoring, bullet-point rewrites, and zero fabricated claims.
                </p>
              </div>
              <div className="rounded-2xl border border-[#D5C4A1]/18 bg-[#171613] p-5 space-y-2">
                <Video className="h-5 w-5 text-[#D5C4A1]" />
                <p className="text-sm font-bold text-[#E9E1D3]">Live Interview Room</p>
                <p className="text-xs text-[#A99B87]">
                  Voice AI interviewer, RAG company prompts, screen sharing & MediaPipe feedback.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
              04 / AI Preparation Suite
            </p>
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#E9E1D3] leading-tight">
              Explainable Readiness, Personalized Roadmaps & Adaptive Practice
            </h2>
            <p className="text-base text-[#C8BCA8] leading-relaxed">
              Current college students unify skill assessments, resume analysis, text & voice mock
              interviews, English proficiency diagnostics, and daily study tasks inside one calm
              editorial workspace.
            </p>
            <div className="space-y-3 text-sm text-[#E9E1D3]/90">
              <div className="flex items-start gap-3">
                <Gauge className="h-5 w-5 text-[#D5C4A1] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#D5C4A1]">Placement Readiness Engine:</strong> Separates
                  claimed resume skills from demonstrated assessment performance.
                </span>
              </div>
              <div className="flex items-start gap-3">
                <Mic className="h-5 w-5 text-[#D5C4A1] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#D5C4A1]">RAG Mock Interviews:</strong> Grounded in real
                  company questions and approved campus interview records.
                </span>
              </div>
              <div className="flex items-start gap-3">
                <BookOpen className="h-5 w-5 text-[#D5C4A1] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#D5C4A1]">College Assessments & DSA Planner:</strong>{' '}
                  College-specific scheduled mock tests plus personalized weak-topic study plans.
                </span>
              </div>
            </div>
            <Link to={isAuthenticated ? '/ai/readiness' : '/register'} className="inline-block">
              <Button size="lg" variant="amber">
                Enter Preparation Suite <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION E — STUDENT ECOSYSTEM & COMMUNITY */}
      <section id="about" className="relative py-24 bg-[#171613] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
              05 / One Student Ecosystem
            </p>
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#E9E1D3] leading-tight">
              Built Exclusively for Incoming Students, Enrolled Students & Alumni
            </h2>
            <p className="text-base text-[#C8BCA8] leading-relaxed">
              Every member enters ASCENDRA cleanly: incoming aspirants research and shortlist
              universities, current students prepare for campus drives, and graduated alumni return
              to mentor and share verified interview insights.
            </p>
            <div className="grid sm:grid-cols-3 gap-4 pt-2">
              <div className="rounded-2xl border border-[#D5C4A1]/20 bg-[#211D19] p-4">
                <Compass className="h-5 w-5 text-[#D5C4A1] mb-2" />
                <p className="text-sm font-bold text-[#E9E1D3]">Incoming Students</p>
                <p className="text-xs text-[#A99B87] mt-1">
                  Discover colleges, compare placement records, shortlist targets.
                </p>
              </div>
              <div className="rounded-2xl border border-[#D5C4A1]/20 bg-[#211D19] p-4">
                <Award className="h-5 w-5 text-[#D5C4A1] mb-2" />
                <p className="text-sm font-bold text-[#E9E1D3]">Current Students</p>
                <p className="text-xs text-[#A99B87] mt-1">
                  Practice assessments, AI interviews, readiness analytics & tracker.
                </p>
              </div>
              <div className="rounded-2xl border border-[#D5C4A1]/20 bg-[#211D19] p-4">
                <Users className="h-5 w-5 text-[#D5C4A1] mb-2" />
                <p className="text-sm font-bold text-[#E9E1D3]">Alumni</p>
                <p className="text-xs text-[#A99B87] mt-1">
                  Mentor juniors, publish round breakdowns, and stay connected.
                </p>
              </div>
            </div>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link to="/community">
                <Button variant="amber">
                  Visit Student Community <MessageSquareText className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="outline" className="text-[#E9E1D3]">
                  Create Free Account
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-3xl overflow-hidden border border-[#D5C4A1]/25 shadow-2xl">
              <img
                src="/images/students-collab.jpg"
                alt="Students collaborating in a campus commons"
                loading="lazy"
                className="w-full h-80 sm:h-96 object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* EDITORIAL FOOTER */}
      <footer className="border-t border-[#D5C4A1]/20 bg-[#211D19] text-[#A99B87]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <AscendraLogo size="md" showTagline lightText />
            <p className="text-xs max-w-md leading-relaxed text-[#A99B87]">
              ASCENDRA — Rise ready. A unified student career networking, university discovery, and
              AI-powered placement intelligence platform.
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-widest text-[#D5C4A1]">Platform</p>
            <div className="flex flex-col gap-1.5">
              <Link to="/colleges" className="hover:text-[#E9E1D3]">
                Discover Colleges
              </Link>
              <Link to="/companies" className="hover:text-[#E9E1D3]">
                Company Intelligence
              </Link>
              <Link to="/community" className="hover:text-[#E9E1D3]">
                Student Community
              </Link>
              <Link to="/experiences" className="hover:text-[#E9E1D3]">
                Alumni Experiences
              </Link>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-widest text-[#D5C4A1]">
              Governance & Legal
            </p>
            <div className="flex flex-col gap-1.5 items-start">
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-[#E9E1D3]"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-[#E9E1D3]"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('contact')}
                className="hover:text-[#E9E1D3]"
              >
                Contact Placement Support
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[#D5C4A1]/12 py-5 px-4 text-center text-xs text-[#82715D]">
          ASCENDRA — Rise ready. • Built exclusively for incoming students, enrolled students,
          alumni, and university placement offices.
        </div>
      </footer>

      <Modal
        open={Boolean(legalModal)}
        onClose={() => setLegalModal(null)}
        title={
          legalModal === 'privacy'
            ? 'ASCENDRA Privacy Policy'
            : legalModal === 'terms'
              ? 'ASCENDRA Terms of Use'
              : 'Contact ASCENDRA'
        }
      >
        <div className="space-y-3 text-sm text-[#C8BCA8] leading-relaxed">
          {legalModal === 'privacy' && (
            <>
              <p>
                Student contact details and academic GPAs remain private by default and are never
                shared publicly. Video and webcam MediaPipe framing metrics in the Live Interview
                Room run client-side on consent only.
              </p>
              <p>
                Official college placement records are strictly isolated per campus and sourced from
                authorized university placement teams or clearly marked community submissions.
              </p>
            </>
          )}
          {legalModal === 'terms' && (
            <p>
              ASCENDRA serves incoming students, enrolled college students, alumni, and college
              administrators. Members agree to share honest academic and interview experiences and
              respect campus moderation standards.
            </p>
          )}
          {legalModal === 'contact' && (
            <p>
              To onboard your college placement office or verify official university recruitment
              records, sign in with an Institutional Admin workspace or reach out via your campus
              placement officer portal.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
