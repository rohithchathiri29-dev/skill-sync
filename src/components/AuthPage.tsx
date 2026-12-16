import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  CheckCircle2,
  HelpCircle,
  Info,
  Lock,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  authenticateLocalUser,
  DEV_MODE,
  registerLocalUser,
  savePendingRedirect,
} from '../dev/seedData';
import type { AuthMode, AuthUser, UserRole, ValidationErrors } from '../types/auth';
import { FloatingInput } from './FloatingInput';
import {
  ContactSection,
  LandingFooter,
  PublicEventsSection,
  RtProjectsSection,
  type LockedActionPayload,
} from './LandingSections';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

export interface AuthNotice {
  type: 'error' | 'success' | 'info';
  message: string;
}

interface AuthPageProps {
  mode: AuthMode;
  initialModalOpen: boolean;
  initialNotice?: AuthNotice | null;
  onModeChange: (nextMode: AuthMode, keepModalOpen?: boolean) => void;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'events', label: 'Events' },
  { id: 'rt-projects', label: 'RT Projects' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
] as const;

const SECTION_IDS = ['home', 'events', 'rt-projects', 'contact', 'about'] as const;

export function AuthPage({
  mode,
  initialModalOpen,
  initialNotice = null,
  onModeChange,
  onAuthSuccess,
  onToast,
}: AuthPageProps) {
  const [modalOpen, setModalOpen] = useState<boolean>(initialModalOpen);
  const [activeView, setActiveView] = useState<'login' | 'register' | 'forgot'>(
    mode === 'register' ? 'register' : 'login'
  );
  const [modalNotice, setModalNotice] = useState<AuthNotice | null>(initialNotice);

  // Sticky navbar, scroll-spy, mobile drawer, back-to-top, Sign-In pulse highlight
  const [scrolled, setScrolled] = useState<boolean>(false);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<string>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [signInPulse, setSignInPulse] = useState<boolean>(false);

  // Bottom-right UI-only floating help chat popup
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [helpTopic, setHelpTopic] = useState<'general' | 'trouble' | 'request'>('general');

  // Sign In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loginErrors, setLoginErrors] = useState<ValidationErrors>({});
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Sign Up state
  const [fullName, setFullName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [registerPassword, setRegisterPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [registerErrors, setRegisterErrors] = useState<ValidationErrors>({});
  const [registerSubmitting, setRegisterSubmitting] = useState(false);

  // Forgot password UI-only state
  const [forgotEmail, setForgotEmail] = useState('');
  const [logoFallback, setLogoFallback] = useState(false);

  const modalCardRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const rippleTimeoutRef = useRef<number | null>(null);
  const lockedTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  // Sync modal state when parent route changes (/login vs /register)
  useEffect(() => {
    setActiveView(mode === 'register' ? 'register' : 'login');
    setModalOpen(initialModalOpen);
  }, [mode, initialModalOpen]);

  useEffect(() => {
    if (initialNotice) {
      setModalNotice(initialNotice);
      setModalOpen(true);
    }
  }, [initialNotice]);

  // Sticky navbar glass effect, back-to-top visibility, and scroll-spy
  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 32);
      setShowBackToTop(y > 380);

      const scrollOffset = y + 140;
      let current = 'home';
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollOffset) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Scroll fade-up reveal observer
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.ss-reveal'));
    if (elements.length === 0) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('ss-revealed'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('ss-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (lockedTimerRef.current) window.clearTimeout(lockedTimerRef.current);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      if (rippleTimeoutRef.current) window.clearTimeout(rippleTimeoutRef.current);
    };
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setModalNotice(null);
    if (window.location.pathname === '/register') {
      window.history.replaceState({}, '', '/login');
    }
    previousFocusRef.current?.focus();
  }, []);

  const openModal = useCallback(
    (targetView: 'login' | 'register', notice?: AuthNotice | null) => {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setActiveView(targetView);
      if (notice !== undefined) {
        setModalNotice(notice);
      }
      setModalOpen(true);
      setHelpOpen(false);
      setMobileMenuOpen(false);
      onModeChange(targetView, true);
    },
    [onModeChange]
  );

  const scrollToSection = useCallback((sectionId: string) => {
    setMobileMenuOpen(false);
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (sectionId === 'home') {
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
  }, []);

  /**
   * Unified locked action flow for Event cards, RT Projects buttons, and Navbar Login pill:
   * 1. Persist validated internal redirect target (if any)
   * 2. Smoothly scroll to the #home login area
   * 3. Play a short pulse/glow highlight on the primary Sign in button
   * 4. Open the Sign In modal with contextual banner message
   */
  const triggerLockedFlow = useCallback(
    (payload?: LockedActionPayload) => {
      setMobileMenuOpen(false);
      setHelpOpen(false);

      if (payload?.redirectPath) {
        savePendingRedirect(payload.redirectPath);
      } else {
        savePendingRedirect(null);
      }

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const startY = window.scrollY;
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });

      if (lockedTimerRef.current) window.clearTimeout(lockedTimerRef.current);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);

      if (prefersReduced) {
        openModal(
          'login',
          payload?.message ? { type: 'info', message: payload.message } : null
        );
        return;
      }

      // Trigger short pulse highlight on the primary Sign In button
      const highlightDelay = startY > 260 ? 320 : 40;
      const modalDelay = startY > 260 ? 820 : 460;

      pulseTimerRef.current = window.setTimeout(() => {
        setSignInPulse(false);
        window.requestAnimationFrame(() => {
          setSignInPulse(true);
        });
      }, highlightDelay);

      lockedTimerRef.current = window.setTimeout(() => {
        setSignInPulse(false);
        openModal(
          'login',
          payload?.message ? { type: 'info', message: payload.message } : null
        );
      }, modalDelay);
    },
    [openModal]
  );

  // Accessible focus trap & Escape handling for Auth Modal, Mobile Drawer, and Help Popup
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (modalOpen) {
          event.preventDefault();
          closeModal();
          return;
        }
        if (mobileMenuOpen) {
          event.preventDefault();
          setMobileMenuOpen(false);
          return;
        }
        if (helpOpen) {
          event.preventDefault();
          setHelpOpen(false);
        }
      }

      if (event.key === 'Tab' && modalOpen && modalCardRef.current) {
        const focusable = modalCardRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, mobileMenuOpen, helpOpen, closeModal]);

  // Move initial focus into modal when opened
  useEffect(() => {
    if (!modalOpen) return;
    const timer = window.setTimeout(() => {
      const firstInput = modalCardRef.current?.querySelector<HTMLElement>('input, button');
      firstInput?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [modalOpen, activeView]);

  const spawnRipple = (event: MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = button.getBoundingClientRect();
    const diameter = Math.max(rect.width, rect.height);
    const radius = diameter / 2;

    const circle = document.createElement('span');
    circle.style.width = `${diameter}px`;
    circle.style.height = `${diameter}px`;
    circle.style.left = `${event.clientX - rect.left - radius}px`;
    circle.style.top = `${event.clientY - rect.top - radius}px`;
    circle.className = 'ss-ripple';

    const existing = button.querySelector('.ss-ripple');
    if (existing) existing.remove();
    button.appendChild(circle);

    if (rippleTimeoutRef.current) {
      window.clearTimeout(rippleTimeoutRef.current);
    }
    rippleTimeoutRef.current = window.setTimeout(() => circle.remove(), 600);
  };

  // Validation helpers (unchanged from Module 1)
  const validateLoginField = (field: 'email' | 'password', value: string): string | undefined => {
    if (field === 'email') {
      if (!value.trim()) return 'Email address is required.';
      if (!EMAIL_REGEX.test(value.trim())) return 'Enter a valid email address.';
    }
    if (field === 'password') {
      if (!value) return 'Password is required.';
    }
    return undefined;
  };

  const validateRegisterField = (
    field: keyof ValidationErrors,
    value: string | boolean
  ): string | undefined => {
    switch (field) {
      case 'fullName': {
        const text = String(value).trim();
        if (text.length < 2) return 'Enter your full name (at least 2 characters).';
        return undefined;
      }
      case 'email': {
        const text = String(value).trim();
        if (!text) return 'Email address is required.';
        if (!EMAIL_REGEX.test(text)) return 'Enter a valid email address.';
        return undefined;
      }
      case 'organization': {
        const text = String(value).trim();
        if (text.length < 2) return 'Enter your college or organization.';
        return undefined;
      }
      case 'password': {
        const text = String(value);
        if (text.length < 8 || !/[A-Za-z]/.test(text) || !/[0-9]/.test(text)) {
          return 'Use at least 8 characters with a letter and a number.';
        }
        return undefined;
      }
      case 'confirmPassword': {
        if (String(value) !== registerPassword) return 'Passwords do not match.';
        return undefined;
      }
      case 'acceptTerms': {
        if (value !== true) return 'Please accept the Terms & Privacy Policy.';
        return undefined;
      }
      default:
        return undefined;
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setModalNotice(null);

    const errors: ValidationErrors = {
      email: validateLoginField('email', loginEmail),
      password: validateLoginField('password', loginPassword),
    };
    const cleaned = Object.fromEntries(
      Object.entries(errors).filter(([, v]) => Boolean(v))
    ) as ValidationErrors;
    setLoginErrors(cleaned);
    if (Object.keys(cleaned).length > 0) return;

    setLoginSubmitting(true);
    try {
      if (DEV_MODE) {
        const localResult = authenticateLocalUser(loginEmail.trim(), loginPassword, rememberMe);
        if (!localResult.ok) {
          setModalNotice({ type: 'error', message: localResult.message });
          onToast('error', 'Sign In Failed', localResult.message);
          return;
        }
        onToast('success', 'Signed In', `Welcome back, ${localResult.user.fullName}!`);
        onAuthSuccess(localResult.token, localResult.user);
        return;
      }

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
          rememberMe,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        const errMsg = data.message || 'Invalid email or password.';
        setModalNotice({ type: 'error', message: errMsg });
        onToast('error', 'Sign In Failed', errMsg);
        return;
      }

      onToast('success', 'Signed In', data.message || 'Welcome to SKILL-SYNC!');
      onAuthSuccess(data.token, data.user);
    } catch {
      onToast('error', 'Connection Error', 'Unable to reach the server. Please try again.');
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setModalNotice(null);

    const errors: ValidationErrors = {
      fullName: validateRegisterField('fullName', fullName),
      email: validateRegisterField('email', registerEmail),
      organization: validateRegisterField('organization', organization),
      password: validateRegisterField('password', registerPassword),
      confirmPassword: validateRegisterField('confirmPassword', confirmPassword),
      acceptTerms: validateRegisterField('acceptTerms', acceptTerms),
    };
    const cleaned = Object.fromEntries(
      Object.entries(errors).filter(([, v]) => Boolean(v))
    ) as ValidationErrors;
    setRegisterErrors(cleaned);
    if (Object.keys(cleaned).length > 0) return;

    setRegisterSubmitting(true);
    try {
      if (DEV_MODE) {
        const localRes = registerLocalUser({
          fullName: fullName.trim(),
          email: registerEmail.trim(),
          organization: organization.trim(),
          role,
          password: registerPassword,
        });
        if (!localRes.ok) {
          if (localRes.errors) {
            setRegisterErrors(localRes.errors);
          }
          setModalNotice({ type: 'error', message: localRes.message });
          onToast(
            'error',
            localRes.status === 409 ? 'Email Already Exists' : 'Registration Error',
            localRes.message
          );
          return;
        }
      } else {
        const response = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: registerEmail.trim(),
            organization: organization.trim(),
            role,
            password: registerPassword,
            confirmPassword,
            acceptTerms,
          }),
        });
        const data = await response.json();

        if (!response.ok) {
          if (data.errors) {
            setRegisterErrors(data.errors);
          }
          const msg = data.message || 'Could not create your account.';
          setModalNotice({ type: 'error', message: msg });
          onToast(
            'error',
            response.status === 409 ? 'Email Already Exists' : 'Registration Error',
            msg
          );
          return;
        }
      }

      const registeredAddress = registerEmail.trim();
      onToast(
        'success',
        'Registration Successful',
        'Your SKILL-SYNC account is ready. Sign in to continue.'
      );
      setLoginEmail(registeredAddress);
      setLoginPassword('');
      setFullName('');
      setRegisterEmail('');
      setOrganization('');
      setRole('STUDENT');
      setRegisterPassword('');
      setConfirmPassword('');
      setAcceptTerms(false);
      setRegisterErrors({});
      setModalNotice({
        type: 'success',
        message: 'Account created successfully! Sign in with your new credentials.',
      });
      setActiveView('login');
      onModeChange('login', true);
    } catch {
      onToast('error', 'Connection Error', 'Unable to reach the server. Please try again.');
    } finally {
      setRegisterSubmitting(false);
    }
  };

  const handleForgotSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_REGEX.test(forgotEmail.trim())) {
      onToast('error', 'Invalid Email', 'Please enter a valid email address for reset instructions.');
      return;
    }
    onToast(
      'info',
      'Reset Link Preview',
      `Password reset flow is UI-only right now (target: ${forgotEmail.trim()}).`
    );
    setForgotEmail('');
    setActiveView('login');
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* 1. Top Info Bar (thin navy bar; phone hidden on mobile) */}
      <div className="relative z-30 border-b border-white/10 bg-[#07061F]/90 text-xs text-indigo-100/80">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-end gap-5 px-5 py-2 sm:px-8">
          <a
            href="mailto:hello@skillsync.io"
            className="inline-flex items-center gap-1.5 hover:text-[#FACC15] transition-colors whitespace-nowrap"
          >
            <Mail className="h-3.5 w-3.5 text-[#FACC15]" aria-hidden="true" />
            <span>hello@skillsync.io</span>
          </a>
          <span className="hidden items-center gap-1.5 tabular-nums sm:inline-flex whitespace-nowrap">
            <Phone className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
            <span>+91 00000 00000</span>
          </span>
        </div>
      </div>

      {/* 2. Sticky Navigation Header */}
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-200 ${
          scrolled
            ? 'border-b border-white/12 bg-[#0B0A2A]/85 shadow-[0_14px_36px_-10px_rgba(4,4,22,0.82)] backdrop-blur-xl'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 sm:h-[72px] sm:px-8">
          {/* Left: SKILL-SYNC Logo */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('home');
            }}
            className="flex shrink-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded-lg"
          >
            {!logoFallback ? (
              <img
                src="/static/images/logo.svg"
                alt="SKILL-SYNC logo"
                width={38}
                height={38}
                referrerPolicy="no-referrer"
                onError={() => setLogoFallback(true)}
                className="h-9 w-9 shrink-0"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-xs font-bold text-white">
                SS
              </div>
            )}
            <span className="text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">
              <span className="text-white">SKILL</span>
              <span className="mx-0.5 text-indigo-300/75">-</span>
              <span className="ss-wordmark-sync">SYNC</span>
            </span>
          </a>

          {/* Desktop Navigation + Yellow Login Pill */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 lg:flex"
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.id);
                  }}
                  aria-current={isActive ? 'location' : undefined}
                  className={`ss-nav-link whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded ${
                    isActive
                      ? 'ss-nav-active text-white'
                      : 'text-indigo-100/80 hover:text-white'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}

            <button
              type="button"
              onClick={() => triggerLockedFlow()}
              className="ml-2 inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-full bg-[#FACC15] px-5 py-2 text-xs font-bold tracking-wide text-[#0B0A2A] shadow-[0_8px_22px_-6px_rgba(250,204,21,0.55)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#FDE047] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A2A] whitespace-nowrap"
            >
              Login
            </button>
          </nav>

          {/* Mobile Controls: Compact Login Pill + Hamburger */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => triggerLockedFlow()}
              className="inline-flex min-h-[38px] items-center justify-center rounded-full bg-[#FACC15] px-4 py-1.5 text-xs font-bold text-[#0B0A2A] hover:bg-[#FDE047] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-In Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#050416]/75 backdrop-blur-sm lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="ss-glass-card flex h-full w-72 max-w-[82vw] flex-col justify-between border-l border-white/15 bg-[#0B0A2A]/95 p-6"
          >
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="text-base font-bold tracking-tight">
                  <span className="text-white">SKILL</span>
                  <span className="mx-0.5 text-indigo-300/75">-</span>
                  <span className="ss-wordmark-sync">SYNC</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-indigo-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav aria-label="Mobile links" className="mt-5 flex flex-col gap-1.5">
                {NAV_LINKS.map((link) => {
                  const isActive = activeSection === link.id;
                  return (
                    <a
                      key={link.id}
                      href={`#${link.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(link.id);
                      }}
                      className={`rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#4F46E5]/25 text-white border border-[#06B6D4]/35'
                          : 'text-indigo-100/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {link.label}
                    </a>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => triggerLockedFlow()}
                className="w-full min-h-[44px] rounded-full bg-[#FACC15] px-5 py-2.5 text-sm font-bold text-[#0B0A2A] hover:bg-[#FDE047]"
              >
                Sign in to SKILL-SYNC
              </button>
              <p className="text-center text-xs text-indigo-200/70">hello@skillsync.io</p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Single-Page Website Content */}
      <main className="relative z-10 flex-1">
        {/* 3A. HERO / LOGIN AREA (#home) */}
        <section
          id="home"
          aria-labelledby="hero-heading"
          className="mx-auto flex min-h-[calc(100vh-116px)] w-full max-w-3xl flex-col items-center justify-center px-5 py-14 text-center sm:px-8 sm:py-20"
        >
          <div className="ss-fade-up w-full">
            <h1
              id="hero-heading"
              className="text-balance text-4xl font-light tracking-tight text-white sm:text-5xl lg:text-[3.6rem] lg:leading-[1.12]"
            >
              Welcome to <span className="font-normal">SKILL-SYNC</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm font-normal leading-relaxed text-indigo-100/85 sm:text-base sm:leading-7">
              SKILL-SYNC is your personalized hub for hackathons, ideathons, summits, RT project
              teams and project ideas, helping you grow your skills and build your future.
            </p>
          </div>

          {/* High-Contrast Wide White Rectangular Sign In Button */}
          <div className="ss-fade-up-delay mt-10 flex w-full flex-col items-center">
            <button
              type="button"
              onClick={() => openModal('login', null)}
              className={`min-h-[54px] w-full max-w-[470px] rounded-md bg-white px-8 py-3.5 text-base font-bold tracking-wide text-[#0B0A2A] shadow-[0_12px_34px_-10px_rgba(255,255,255,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#F8FAFC] hover:shadow-[0_16px_42px_-8px_rgba(6,182,212,0.55),0_0_24px_rgba(255,255,255,0.4)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A2A] ${
                signInPulse ? 'ss-signin-highlight ring-2 ring-[#FACC15]' : ''
              }`}
            >
              Sign in
            </button>

            {/* Horizontal Divider */}
            <div className="my-8 h-px w-full max-w-[470px] bg-white/20" role="separator" />

            {/* No account? Circular Outlined Create One Button */}
            <div className="flex flex-col items-center">
              <p className="text-sm font-normal text-indigo-100/85">No account?</p>

              <button
                type="button"
                onClick={() => openModal('register', null)}
                aria-label="Create a SKILL-SYNC account"
                className="group mt-3.5 flex flex-col items-center gap-2.5 focus-visible:outline-none"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/60 bg-white/[0.04] text-white backdrop-blur-sm transition-all duration-200 group-hover:scale-105 group-hover:border-[#22D3EE] group-hover:bg-[#4F46E5]/25 group-hover:shadow-[0_0_24px_-4px_rgba(6,182,212,0.65)] group-focus-visible:ring-2 group-focus-visible:ring-[#06B6D4] group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-[#0B0A2A]">
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-white transition-colors group-hover:text-[#22D3EE]">
                  Create one!
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Subtle Dark Readability Layer behind below-the-fold sections while preserving Bokeh */}
        <div className="relative bg-gradient-to-b from-transparent via-[#0B0A2A]/72 to-[#07061F]/92">
          {/* 3B. DYNAMIC EVENTS SECTION (#events) */}
          <PublicEventsSection onLockedAction={triggerLockedFlow} />

          {/* 3E. RT PROJECTS SECTION (#rt-projects) */}
          <RtProjectsSection onLockedAction={triggerLockedFlow} />

          {/* 3F. CONTACT SECTION (#contact) */}
          <ContactSection onToast={onToast} />
        </div>
      </main>

      {/* 3G. DARK 3-COLUMN FOOTER */}
      <LandingFooter onSectionNavigate={scrollToSection} />

      {/* Bottom-Right Floating Controls: Back-to-Top (above) + Warm Yellow Chat/Help Button */}
      <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3 sm:right-7 sm:bottom-7">
        {/* Back-to-Top Button (appears after scrolling) */}
        {showBackToTop && (
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            aria-label="Back to top"
            className="ss-panel-enter flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#1E1B4B]/85 text-white shadow-lg backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#06B6D4] hover:bg-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
          >
            <ArrowUp className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        )}

        {/* Help Popup */}
        {helpOpen && (
          <div
            role="dialog"
            aria-label="SKILL-SYNC Sign-In Assistance"
            className="ss-glass-card ss-panel-enter absolute right-0 bottom-16 mb-2 w-80 max-w-[calc(100vw-2.5rem)] rounded-2xl p-5 text-left"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4.5 w-4.5 text-[#FACC15]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-white">Need Help?</h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help popup"
                className="rounded-lg p-1 text-indigo-200/75 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-indigo-100/85">
              {helpTopic === 'trouble' ? (
                <p>
                  Make sure you are using your registered college or organization email. Passwords
                  require at least 8 characters with 1 letter and 1 number.
                </p>
              ) : helpTopic === 'request' ? (
                <p>
                  Send us a message in the{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setHelpOpen(false);
                      scrollToSection('contact');
                    }}
                    className="font-semibold text-[#FACC15] underline underline-offset-2"
                  >
                    Contact section
                  </button>{' '}
                  and our team will get back to you.
                </p>
              ) : (
                <p>
                  Welcome to SKILL-SYNC! Click <strong>Sign in</strong> to access your dashboard, or{' '}
                  <strong>Create one!</strong> to register a Student or Admin account.
                </p>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => openModal('login', null)}
                  className="ss-btn-gradient min-h-[38px] w-full rounded-lg px-3 py-2 text-xs font-semibold text-white"
                >
                  Open Sign In Modal
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Warm Yellow (#FACC15) Chat / Help Button */}
        <button
          type="button"
          onClick={() => {
            setHelpTopic('general');
            setHelpOpen((prev) => !prev);
          }}
          aria-label={helpOpen ? 'Close help chat' : 'Open help chat'}
          aria-expanded={helpOpen}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FACC15] text-[#0B0A2A] shadow-[0_12px_30px_-6px_rgba(250,204,21,0.55)] transition-transform duration-200 hover:scale-105 hover:bg-[#FDE047] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A2A]"
        >
          {helpOpen ? (
            <X className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <MessageCircle className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Centered Glassmorphism Authentication Modal (Sign In / Sign Up / Forgot) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06051A]/75 p-4 backdrop-blur-md overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-heading"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}
        >
          <div
            ref={modalCardRef}
            className="ss-glass-card ss-panel-enter relative my-auto w-full max-w-[475px] rounded-2xl p-6 sm:p-8"
          >
            {/* Close X Button */}
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close authentication modal"
              className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-xl text-indigo-200/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Compact Modal Brand Lockup */}
            <div className="mb-5 flex items-center gap-2.5">
              <img
                src="/static/images/logo.svg"
                alt=""
                aria-hidden="true"
                width={30}
                height={30}
                className="h-7.5 w-7.5"
              />
              <span className="text-base font-bold tracking-tight">
                <span className="text-white">SKILL</span>
                <span className="mx-0.5 text-indigo-300/75">-</span>
                <span className="ss-wordmark-sync">SYNC</span>
              </span>
            </div>

            {/* Inline Contextual / Server / Query Notice Banner */}
            {modalNotice && (
              <div
                role="alert"
                className={`mb-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  modalNotice.type === 'success'
                    ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                    : modalNotice.type === 'info'
                      ? 'border-[#06B6D4]/45 bg-[#06B6D4]/12 text-[#BAE6FD]'
                      : 'border-red-400/45 bg-red-500/12 text-red-200'
                }`}
              >
                {modalNotice.type === 'success' ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                    aria-hidden="true"
                  />
                ) : modalNotice.type === 'info' ? (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                ) : (
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-300"
                    aria-hidden="true"
                  />
                )}
                <span>{modalNotice.message}</span>
              </div>
            )}

            {/* SIGN IN VIEW */}
            {activeView === 'login' && (
              <div key="view-login" className="ss-panel-enter">
                <div className="mb-5">
                  <h2 id="auth-modal-heading" className="text-xl font-semibold text-white">
                    Sign in to SKILL-SYNC
                  </h2>
                  <p className="mt-1 text-xs text-indigo-200/75">
                    Enter your credentials to continue to your personalized hub.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                  <FloatingInput
                    id="login-email"
                    name="email"
                    type="email"
                    label="Email address"
                    value={loginEmail}
                    onChange={(val) => {
                      setLoginEmail(val);
                      if (loginErrors.email) {
                        setLoginErrors((prev) => ({
                          ...prev,
                          email: validateLoginField('email', val),
                        }));
                      }
                    }}
                    onBlur={() =>
                      setLoginErrors((prev) => ({
                        ...prev,
                        email: validateLoginField('email', loginEmail),
                      }))
                    }
                    icon={<Mail className="h-4 w-4" />}
                    error={loginErrors.email}
                    autoComplete="email"
                    required
                  />

                  <FloatingInput
                    id="login-password"
                    name="password"
                    type="password"
                    label="Password"
                    value={loginPassword}
                    onChange={(val) => {
                      setLoginPassword(val);
                      if (loginErrors.password) {
                        setLoginErrors((prev) => ({
                          ...prev,
                          password: validateLoginField('password', val),
                        }));
                      }
                    }}
                    onBlur={() =>
                      setLoginErrors((prev) => ({
                        ...prev,
                        password: validateLoginField('password', loginPassword),
                      }))
                    }
                    icon={<Lock className="h-4 w-4" />}
                    error={loginErrors.password}
                    autoComplete="current-password"
                    showPasswordToggle
                    required
                  />

                  <div className="flex items-center justify-between pt-0.5 text-xs sm:text-[13px]">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-indigo-100/85 select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-indigo-300/40 bg-[#0B0A2A] accent-[#06B6D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
                      />
                      <span>Remember me</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setModalNotice(null);
                        setActiveView('forgot');
                      }}
                      className="font-medium text-[#22D3EE] hover:text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loginSubmitting}
                    onClick={spawnRipple}
                    className="ss-btn-gradient mt-1 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A2A]"
                  >
                    <span>{loginSubmitting ? 'Signing in...' : 'Sign in'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>

                <p className="mt-5 text-center text-xs text-indigo-200/80">
                  No account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setModalNotice(null);
                      setActiveView('register');
                      onModeChange('register', true);
                    }}
                    className="font-semibold text-[#22D3EE] hover:text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded"
                  >
                    Create one!
                  </button>
                </p>
              </div>
            )}

            {/* SIGN UP VIEW */}
            {activeView === 'register' && (
              <div key="view-register" className="ss-panel-enter">
                <div className="mb-4">
                  <h2 id="auth-modal-heading" className="text-xl font-semibold text-white">
                    Create your SKILL-SYNC account
                  </h2>
                  <p className="mt-1 text-xs text-indigo-200/75">
                    Join students and organizers across hackathons, summits, and RT projects.
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3.5">
                  <FloatingInput
                    id="register-fullname"
                    name="fullName"
                    label="Full name"
                    value={fullName}
                    onChange={(val) => {
                      setFullName(val);
                      if (registerErrors.fullName) {
                        setRegisterErrors((prev) => ({
                          ...prev,
                          fullName: validateRegisterField('fullName', val),
                        }));
                      }
                    }}
                    onBlur={() =>
                      setRegisterErrors((prev) => ({
                        ...prev,
                        fullName: validateRegisterField('fullName', fullName),
                      }))
                    }
                    icon={<User className="h-4 w-4" />}
                    error={registerErrors.fullName}
                    autoComplete="name"
                    required
                  />

                  <FloatingInput
                    id="register-email"
                    name="email"
                    type="email"
                    label="Email address"
                    value={registerEmail}
                    onChange={(val) => {
                      setRegisterEmail(val);
                      if (registerErrors.email) {
                        setRegisterErrors((prev) => ({
                          ...prev,
                          email: validateRegisterField('email', val),
                        }));
                      }
                    }}
                    onBlur={() =>
                      setRegisterErrors((prev) => ({
                        ...prev,
                        email: validateRegisterField('email', registerEmail),
                      }))
                    }
                    icon={<Mail className="h-4 w-4" />}
                    error={registerErrors.email}
                    autoComplete="email"
                    required
                  />

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                      <FloatingInput
                        id="register-organization"
                        name="organization"
                        label="College or organization"
                        value={organization}
                        onChange={(val) => {
                          setOrganization(val);
                          if (registerErrors.organization) {
                            setRegisterErrors((prev) => ({
                              ...prev,
                              organization: validateRegisterField('organization', val),
                            }));
                          }
                        }}
                        onBlur={() =>
                          setRegisterErrors((prev) => ({
                            ...prev,
                            organization: validateRegisterField('organization', organization),
                          }))
                        }
                        icon={<Building2 className="h-4 w-4" />}
                        error={registerErrors.organization}
                        autoComplete="organization"
                        required
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <div className="relative">
                        <span
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-200/70"
                          aria-hidden="true"
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                        <select
                          id="register-role"
                          name="role"
                          value={role}
                          onChange={(e) => setRole(e.target.value as UserRole)}
                          aria-label="Account role"
                          className="ss-input-field w-full appearance-none rounded-xl pl-10 pr-8 pt-5 pb-2 text-[14px] text-white"
                        >
                          <option value="STUDENT" className="bg-[#1E1B4B] text-white">
                            Student
                          </option>
                          <option value="ADMIN" className="bg-[#1E1B4B] text-white">
                            Admin
                          </option>
                        </select>
                        <label
                          htmlFor="register-role"
                          className="pointer-events-none absolute left-10 top-1.5 text-[11px] font-medium tracking-wide text-indigo-200/80"
                        >
                          Role
                        </label>
                      </div>
                    </div>
                  </div>

                  <FloatingInput
                    id="register-password"
                    name="password"
                    type="password"
                    label="Password"
                    value={registerPassword}
                    onChange={(val) => {
                      setRegisterPassword(val);
                      if (registerErrors.password) {
                        setRegisterErrors((prev) => ({
                          ...prev,
                          password: validateRegisterField('password', val),
                        }));
                      }
                      if (confirmPassword && registerErrors.confirmPassword) {
                        setRegisterErrors((prev) => ({
                          ...prev,
                          confirmPassword:
                            confirmPassword !== val ? 'Passwords do not match.' : undefined,
                        }));
                      }
                    }}
                    onBlur={() =>
                      setRegisterErrors((prev) => ({
                        ...prev,
                        password: validateRegisterField('password', registerPassword),
                      }))
                    }
                    icon={<Lock className="h-4 w-4" />}
                    error={registerErrors.password}
                    autoComplete="new-password"
                    showPasswordToggle
                    required
                  />

                  <PasswordStrengthMeter password={registerPassword} />

                  <FloatingInput
                    id="register-confirm-password"
                    name="confirmPassword"
                    type="password"
                    label="Confirm password"
                    value={confirmPassword}
                    onChange={(val) => {
                      setConfirmPassword(val);
                      if (registerErrors.confirmPassword) {
                        setRegisterErrors((prev) => ({
                          ...prev,
                          confirmPassword:
                            val !== registerPassword ? 'Passwords do not match.' : undefined,
                        }));
                      }
                    }}
                    onBlur={() =>
                      setRegisterErrors((prev) => ({
                        ...prev,
                        confirmPassword: validateRegisterField('confirmPassword', confirmPassword),
                      }))
                    }
                    icon={<Lock className="h-4 w-4" />}
                    error={registerErrors.confirmPassword}
                    autoComplete="new-password"
                    showPasswordToggle
                    required
                  />

                  <div className="space-y-1 pt-0.5">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-indigo-100/85 select-none">
                      <input
                        id="register-terms"
                        type="checkbox"
                        checked={acceptTerms}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setAcceptTerms(checked);
                          if (registerErrors.acceptTerms) {
                            setRegisterErrors((prev) => ({
                              ...prev,
                              acceptTerms: validateRegisterField('acceptTerms', checked),
                            }));
                          }
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-indigo-300/40 bg-[#0B0A2A] accent-[#06B6D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
                      />
                      <span>
                        I agree to the{' '}
                        <span className="font-medium text-[#22D3EE]">Terms of Service</span> and{' '}
                        <span className="font-medium text-[#22D3EE]">Privacy Policy</span>.
                      </span>
                    </label>
                    {registerErrors.acceptTerms && (
                      <p role="alert" className="pl-6 text-[11.5px] font-medium text-red-300">
                        {registerErrors.acceptTerms}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={registerSubmitting}
                    onClick={spawnRipple}
                    className="ss-btn-gradient mt-1 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A2A]"
                  >
                    <span>{registerSubmitting ? 'Creating account...' : 'Create Account'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>

                <p className="mt-4 text-center text-xs text-indigo-200/80">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setModalNotice(null);
                      setActiveView('login');
                      onModeChange('login', true);
                    }}
                    className="font-semibold text-[#22D3EE] hover:text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded"
                  >
                    Sign in
                  </button>
                </p>
              </div>
            )}

            {/* FORGOT PASSWORD VIEW (UI-only) */}
            {activeView === 'forgot' && (
              <div key="view-forgot" className="ss-panel-enter">
                <button
                  type="button"
                  onClick={() => setActiveView('login')}
                  className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#22D3EE] hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to Sign in</span>
                </button>

                <h2 id="auth-modal-heading" className="text-xl font-semibold text-white">
                  Reset your password
                </h2>
                <p className="mt-1 mb-5 text-xs leading-relaxed text-indigo-200/75">
                  Enter the email address associated with your SKILL-SYNC account and we will send
                  reset instructions (UI preview).
                </p>

                <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                  <FloatingInput
                    id="forgot-email"
                    name="forgotEmail"
                    type="email"
                    label="Account email address"
                    value={forgotEmail}
                    onChange={setForgotEmail}
                    icon={<Mail className="h-4 w-4" />}
                    autoComplete="email"
                    required
                  />

                  <button
                    type="submit"
                    className="ss-btn-gradient flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
                  >
                    <span>Send Reset Link</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
