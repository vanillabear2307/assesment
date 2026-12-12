import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Language = 'en' | 'hi' | 'es';

export interface Translations {
  nav: {
    events: string;
    myBookings: string;
    logout: string;
    toggleTheme: string;
    selectLanguage: string;
  };
  auth: {
    signInTitle: string;
    signInSubtitle: string;
    signInButton: string;
    signingIn: string;
    noAccount: string;
    createOne: string;
    registerTitle: string;
    registerSubtitle: string;
    createAccountButton: string;
    creatingAccount: string;
    haveAccount: string;
    signInLink: string;
    fullName: string;
    email: string;
    password: string;
    minChars: string;
    demoTitle: string;
    demoAdmin: string;
    demoAlice: string;
    demoCharlie: string;
  };
  events: {
    badge: string;
    title: string;
    subtitle: string;
    eventShownSingular: string;
    eventsShownPlural: string;
    seatsAvailableLabel: string;
    createEvent: string;
    searchPlaceholder: string;
    allCities: string;
    cityPrefix: string;
    cities: Record<string, string>;
    categories: Record<string, string>;
    venuePlaceholder: string;
    categoryPlaceholder: string;
    minPricePlaceholder: string;
    maxPricePlaceholder: string;
    from: string;
    to: string;
    reset: string;
    search: string;
    noEventsTitle: string;
    noEventsSubtitle: string;
    clearFilters: string;
    price: string;
    free: string;
    soldOut: string;
    seatsLeft: string;
    book: string;
    started: string;
    cancelled: string;
    edit: string;
    addSeats: string;
    cancelEvent: string;
    delete: string;
    confirmCancelEvent: string;
    confirmDeleteEvent: string;
  };
  bookings: {
    title: string;
    subtitle: string;
    total: string;
    confirmed: string;
    cancelled: string;
    emptyTitle: string;
    emptySubtitle: string;
    browseEvents: string;
    eventCancelled: string;
    viewEntryPass: string;
    cancelBooking: string;
    cancelling: string;
    bookingId: string;
    bookedOn: string;
    confirmCancelBooking: string;
  };
}

const DICTIONARIES: Record<Language, Translations> = {
  en: {
    nav: {
      events: 'Events',
      myBookings: 'My Bookings',
      logout: 'Log out',
      toggleTheme: 'Toggle theme',
      selectLanguage: 'Select language',
    },
    auth: {
      signInTitle: 'Sign in to your account',
      signInSubtitle: 'Log in to browse upcoming events and manage your bookings.',
      signInButton: 'Sign In',
      signingIn: 'Signing in...',
      noAccount: "Don't have an account?",
      createOne: 'Create one',
      registerTitle: 'Create your account',
      registerSubtitle: 'Register to discover events and book tickets instantly.',
      createAccountButton: 'Create Account',
      creatingAccount: 'Creating account...',
      haveAccount: 'Already have an account?',
      signInLink: 'Sign in',
      fullName: 'Full Name',
      email: 'Email',
      password: 'Password',
      minChars: 'Minimum 8 characters.',
      demoTitle: 'Demo Accounts (Quick Fill)',
      demoAdmin: 'Demo Admin',
      demoAlice: 'User Alice',
      demoCharlie: 'User Charlie (Empty)',
    },
    events: {
      badge: 'Live Box Office',
      title: 'Upcoming Events',
      subtitle: 'Browse, filter by city or price, and book tickets with instant QR venue entry passes.',
      eventShownSingular: 'event shown',
      eventsShownPlural: 'events shown',
      seatsAvailableLabel: 'seats available',
      createEvent: 'Create Event',
      searchPlaceholder: 'Search by name...',
      allCities: 'All Cities',
      cityPrefix: 'City',
      cities: {},
      categories: {
        concert: 'concert',
        conference: 'conference',
        sports: 'sports',
        theatre: 'theatre',
      },
      venuePlaceholder: 'Venue...',
      categoryPlaceholder: 'Category (concert, sports...)',
      minPricePlaceholder: 'Min ₹',
      maxPricePlaceholder: 'Max ₹',
      from: 'From',
      to: 'To',
      reset: 'Reset',
      search: 'Search',
      noEventsTitle: 'No upcoming events found',
      noEventsSubtitle: 'Try adjusting your city, category, or price filters.',
      clearFilters: 'Clear all filters',
      price: 'Price',
      free: 'Free',
      soldOut: 'Sold out',
      seatsLeft: 'seats left',
      book: 'Book',
      started: 'Started',
      cancelled: 'Cancelled',
      edit: 'Edit',
      addSeats: 'Add Seats',
      cancelEvent: 'Cancel Event',
      delete: 'Delete',
      confirmCancelEvent: 'Cancel this event? All confirmed bookings will be cancelled and refunded.',
      confirmDeleteEvent: 'Permanently delete this event?',
    },
    bookings: {
      title: 'My Bookings',
      subtitle: 'Access your QR venue entry passes, booking IDs, cancellations, and refunds.',
      total: 'Total',
      confirmed: 'Confirmed',
      cancelled: 'Cancelled',
      emptyTitle: 'You have no bookings yet',
      emptySubtitle: 'Explore upcoming events and reserve your first seat.',
      browseEvents: 'Browse Events',
      eventCancelled: 'Event Cancelled',
      viewEntryPass: 'View Entry Pass',
      cancelBooking: 'Cancel Booking',
      cancelling: 'Cancelling...',
      bookingId: 'Booking ID:',
      bookedOn: 'Booked on',
      confirmCancelBooking: 'Are you sure you want to cancel this booking?',
    },
  },
  hi: {
    nav: {
      events: 'कार्यक्रम',
      myBookings: 'मेरी बुकिंग',
      logout: 'लॉग आउट',
      toggleTheme: 'Toggle theme',
      selectLanguage: 'Select language',
    },
    auth: {
      signInTitle: 'अपने खाते में साइन इन करें',
      signInSubtitle: 'आगामी कार्यक्रम देखने और अपनी बुकिंग प्रबंधित करने के लिए लॉग इन करें।',
      signInButton: 'साइन इन करें',
      signingIn: 'साइन इन हो रहा है...',
      noAccount: 'क्या आपका खाता नहीं है?',
      createOne: 'नया खाता बनाएं',
      registerTitle: 'अपना खाता बनाएं',
      registerSubtitle: 'कार्यक्रम खोजने और तुरंत टिकट बुक करने के लिए पंजीकरण करें।',
      createAccountButton: 'खाता बनाएं',
      creatingAccount: 'खाता बन रहा है...',
      haveAccount: 'क्या पहले से खाता है?',
      signInLink: 'साइन इन करें',
      fullName: 'पूरा नाम',
      email: 'ईमेल',
      password: 'पासवर्ड',
      minChars: 'कम से कम 8 अक्षर।',
      demoTitle: 'डेमो खाते (त्वरित भरें)',
      demoAdmin: 'डेमो एडमिन',
      demoAlice: 'उपयोगकर्ता एलिस',
      demoCharlie: 'उपयोगकर्ता चार्ली (खाली)',
    },
    events: {
      badge: 'लाइव बॉक्स ऑफिस',
      title: 'आगामी कार्यक्रम',
      subtitle: 'शहर या कीमत के अनुसार फ़िल्टर करें और तुरंत QR एंट्री पास के साथ टिकट बुक करें।',
      eventShownSingular: 'कार्यक्रम दिखाया गया',
      eventsShownPlural: 'कार्यक्रम दिखाए गए',
      seatsAvailableLabel: 'सीटें उपलब्ध',
      createEvent: 'कार्यक्रम बनाएं',
      searchPlaceholder: 'नाम से खोजें...',
      allCities: 'सभी शहर',
      cityPrefix: 'शहर',
      cities: {
        Bengaluru: 'बेंगलुरु',
        Chennai: 'चेन्नई',
        Delhi: 'दिल्ली',
        Hyderabad: 'हैदराबाद',
        Kolkata: 'कोलकाता',
        Mumbai: 'मुंबई',
        'Navi Mumbai': 'नवी मुंबई',
        Pune: 'पुणे',
      },
      categories: {
        concert: 'कॉन्सर्ट',
        conference: 'सम्मेलन',
        sports: 'खेल',
        theatre: 'थिएटर',
      },
      venuePlaceholder: 'स्थान...',
      categoryPlaceholder: 'श्रेणी (कॉन्सर्ट, खेल...)',
      minPricePlaceholder: 'न्यूनतम ₹',
      maxPricePlaceholder: 'अधिकतम ₹',
      from: 'से',
      to: 'तक',
      reset: 'रीसेट',
      search: 'खोजें',
      noEventsTitle: 'कोई आगामी कार्यक्रम नहीं मिला',
      noEventsSubtitle: 'अपना शहर, श्रेणी या मूल्य फ़िल्टर बदलकर देखें।',
      clearFilters: 'सभी फ़िल्टर हटाएं',
      price: 'मूल्य',
      free: 'निःशुल्क',
      soldOut: 'बिक चुका',
      seatsLeft: 'सीटें शेष',
      book: 'बुक करें',
      started: 'शुरू हो चुका',
      cancelled: 'रद्द',
      edit: 'संपादित करें',
      addSeats: 'सीटें जोड़ें',
      cancelEvent: 'कार्यक्रम रद्द करें',
      delete: 'हटाएं',
      confirmCancelEvent: 'क्या आप इस कार्यक्रम को रद्द करना चाहते हैं? सभी पुष्ट बुकिंग रद्द कर दी जाएंगी और रिफंड की जाएंगी।',
      confirmDeleteEvent: 'क्या आप इस कार्यक्रम को स्थायी रूप से हटाना चाहते हैं?',
    },
    bookings: {
      title: 'मेरी बुकिंग',
      subtitle: 'अपने QR एंट्री पास, बुकिंग आईडी, रद्दीकरण और रिफंड देखें।',
      total: 'कुल',
      confirmed: 'पुष्ट',
      cancelled: 'रद्द',
      emptyTitle: 'अभी तक कोई बुकिंग नहीं है',
      emptySubtitle: 'आगामी कार्यक्रम देखें और अपनी पहली सीट बुक करें।',
      browseEvents: 'कार्यक्रम देखें',
      eventCancelled: 'कार्यक्रम रद्द',
      viewEntryPass: 'एंट्री पास देखें',
      cancelBooking: 'बुकिंग रद्द करें',
      cancelling: 'रद्द हो रहा है...',
      bookingId: 'बुकिंग आईडी:',
      bookedOn: 'बुक किया गया',
      confirmCancelBooking: 'क्या आप वाकई इस बुकिंग को रद्द करना चाहते हैं?',
    },
  },
  es: {
    nav: {
      events: 'Eventos',
      myBookings: 'Mis Reservas',
      logout: 'Cerrar sesión',
      toggleTheme: 'Toggle theme',
      selectLanguage: 'Select language',
    },
    auth: {
      signInTitle: 'Inicia sesión en tu cuenta',
      signInSubtitle: 'Accede para explorar próximos eventos y gestionar tus reservas.',
      signInButton: 'Iniciar sesión',
      signingIn: 'Iniciando sesión...',
      noAccount: '¿No tienes cuenta?',
      createOne: 'Crear una',
      registerTitle: 'Crea tu cuenta',
      registerSubtitle: 'Regístrate para descubrir eventos y reservar entradas al instante.',
      createAccountButton: 'Crear cuenta',
      creatingAccount: 'Creando cuenta...',
      haveAccount: '¿Ya tienes cuenta?',
      signInLink: 'Iniciar sesión',
      fullName: 'Nombre completo',
      email: 'Correo electrónico',
      password: 'Contraseña',
      minChars: 'Mínimo 8 caracteres.',
      demoTitle: 'Cuentas Demo (Relleno rápido)',
      demoAdmin: 'Admin Demo',
      demoAlice: 'Usuario Alice',
      demoCharlie: 'Usuario Charlie (Vacío)',
    },
    events: {
      badge: 'Taquilla en Vivo',
      title: 'Próximos Eventos',
      subtitle: 'Explora, filtra por ciudad o precio y reserva entradas con pases QR al instante.',
      eventShownSingular: 'evento mostrado',
      eventsShownPlural: 'eventos mostrados',
      seatsAvailableLabel: 'asientos disponibles',
      createEvent: 'Crear Evento',
      searchPlaceholder: 'Buscar por nombre...',
      allCities: 'Todas las ciudades',
      cityPrefix: 'Ciudad',
      cities: {
        Delhi: 'Nueva Delhi',
        Kolkata: 'Calcuta',
        Mumbai: 'Bombay',
      },
      categories: {
        concert: 'concierto',
        conference: 'conferencia',
        sports: 'deportes',
        theatre: 'teatro',
      },
      venuePlaceholder: 'Lugar...',
      categoryPlaceholder: 'Categoría (concierto, deportes...)',
      minPricePlaceholder: 'Mín ₹',
      maxPricePlaceholder: 'Máx ₹',
      from: 'Desde',
      to: 'Hasta',
      reset: 'Restablecer',
      search: 'Buscar',
      noEventsTitle: 'No se encontraron eventos próximos',
      noEventsSubtitle: 'Intenta ajustar los filtros de ciudad, categoría o precio.',
      clearFilters: 'Limpiar filtros',
      price: 'Precio',
      free: 'Gratis',
      soldOut: 'Agotado',
      seatsLeft: 'asientos disponibles',
      book: 'Reservar',
      started: 'Iniciado',
      cancelled: 'Cancelado',
      edit: 'Editar',
      addSeats: 'Añadir Asientos',
      cancelEvent: 'Cancelar Evento',
      delete: 'Eliminar',
      confirmCancelEvent: '¿Cancelar este evento? Todas las reservas confirmadas se cancelarán y reembolsarán.',
      confirmDeleteEvent: '¿Eliminar permanentemente este evento?',
    },
    bookings: {
      title: 'Mis Reservas',
      subtitle: 'Consulta tus pases QR de entrada, IDs de reserva, cancelaciones y reembolsos.',
      total: 'Total',
      confirmed: 'Confirmadas',
      cancelled: 'Canceladas',
      emptyTitle: 'Aún no tienes reservas',
      emptySubtitle: 'Explora los próximos eventos y reserva tu primer asiento.',
      browseEvents: 'Ver Eventos',
      eventCancelled: 'Evento Cancelado',
      viewEntryPass: 'Ver Pase de Entrada',
      cancelBooking: 'Cancelar Reserva',
      cancelling: 'Cancelando...',
      bookingId: 'ID de Reserva:',
      bookedOn: 'Reservado el',
      confirmCancelBooking: '¿Seguro que deseas cancelar esta reserva?',
    },
  },
};

export const LANGUAGE_OPTIONS: Array<{ code: Language; label: string }> = [
  { code: 'en', label: 'EN · English' },
  { code: 'hi', label: 'HI · हिन्दी' },
  { code: 'es', label: 'ES · Español' },
];

const LOCALES: Record<Language, string> = {
  en: 'en-US',
  hi: 'hi-IN',
  es: 'es-ES',
};

interface LanguageContextValue {
  language: Language;
  locale: string;
  setLanguage: (lang: Language) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(): Language {
  const stored = localStorage.getItem('app_language');
  if (stored === 'hi' || stored === 'es' || stored === 'en') {
    return stored;
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => readInitialLanguage());

  useEffect(() => {
    localStorage.setItem('app_language', language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      locale: LOCALES[language],
      setLanguage,
      t: DICTIONARIES[language],
    }),
    [language, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
