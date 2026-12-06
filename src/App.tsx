import { useState, useEffect, useRef, type FormEvent, type MouseEvent, type ChangeEvent } from 'react';
import {
  Search, Play, X, Info, ChevronLeft, ChevronRight, Film, Heart,
  LogOut, History, Plus, Check, Eye, EyeOff, Loader2, CheckSquare, Sparkles, Send
} from 'lucide-react';

// --- FIREBASE İMPORTLARI ---
import { initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  type User as FirebaseUser
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc
} from "firebase/firestore";

// --- FIREBASE AYARLARI ---
const firebaseConfig = {
  apiKey: "AIzaSyCVeQ-Rj8Kx-YAJtEZs7bqzLkr2hwQrNlo",
  authDomain: "gen-lang-client-0259328350.firebaseapp.com",
  projectId: "gen-lang-client-0259328350",
  storageBucket: "gen-lang-client-0259328350.firebasestorage.app",
  messagingSenderId: "632827008516",
  appId: "1:632827008516:web:a612a17fe4d257df458751",
  measurementId: "G-ZDYLM2DQCV"
};

// Firebase Başlatma
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- TİP TANIMLAMALARI ---
interface Movie {
  id: number;
  title?: string;
  name?: string;
  poster_path?: string;
  backdrop_path?: string;
  overview?: string;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  media_type?: string;
  original_language?: string;
  aiReason?: string;
}

interface AIRecommendation {
  title: string;
  year?: number;
  media_type?: 'movie' | 'tv';
  reason: string;
}

interface UserProfile {
  uid: string;
  name: string;
  surname: string;
  email: string;
  avatar: string;
}

interface Genre {
  id: number | string;
  name: string;
  url?: string;
}

// --- AYARLAR VE SABİTLER ---
const DIRECT_API_KEY = "5ce0f456cb4bc3a7c6a9e7dd5b954ff0";
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;

const AI_EXAMPLES = [
  "Zindan Adası gibi ters köşe psikolojik gerilim filmleri",
  "Interstellar tadında uzay ve zaman temalı bilim kurgu",
  "Tek mekanda geçen zekice kurgulanmış gizem filmleri",
  "Breaking Bad sevenler için sürükleyici suç dizileri"
];

const GENRES: Genre[] = [
  { id: 'trending', name: '🔥 Trendler', url: '/trending/all/week' },
  { id: 'top_rated', name: '⭐ IMDb Top 250', url: '/movie/top_rated' },
  { id: 28, name: 'Aksiyon' },
  { id: 12, name: 'Macera' },
  { id: 16, name: 'Animasyon' },
  { id: 35, name: 'Komedi' },
  { id: 878, name: 'Bilim Kurgu' },
  { id: 18, name: 'Dram' },
  { id: 27, name: 'Korku' },
  { id: 80, name: 'Suç' },
  { id: 10751, name: 'Aile' },
  { id: 14, name: 'Fantastik' },
];

export default function App() {
  // --- STATE TANIMLAMALARI ---
  const [query, setQuery] = useState<string>('');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);

  // AI Arama State'leri
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiMovies, setAiMovies] = useState<Movie[]>([]);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');
  const [lastAiPrompt, setLastAiPrompt] = useState<string>('');

  const [movies, setMovies] = useState<Movie[]>([]);
  const [page, setPage] = useState<number>(1);

  const [heroMovie, setHeroMovie] = useState<Movie | null>(null);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeServer, setActiveServer] = useState<'binge' | 'vidlink' | 'vidsrc'>('binge');
  const [season, setSeason] = useState<number>(1);
  const [episode, setEpisode] = useState<number>(1);

  const [activeCategory, setActiveCategory] = useState<string | number>('trending');
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [scrolled, setScrolled] = useState<boolean>(false);

  // Üyelik Sistemi State'leri (Firebase)
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showProfileMenu, setShowProfileMenu] = useState<boolean>(false);

  // Form State'leri
  const [formData, setFormData] = useState({
    name: '',
    surname: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [authError, setAuthError] = useState<string>('');
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [captchaVerified, setCaptchaVerified] = useState<boolean>(false);

  // Kullanıcı Listeleri
  const [myList, setMyList] = useState<Movie[]>([]);
  const [watchHistory, setWatchHistory] = useState<Movie[]>([]);

  const categoryScrollRef = useRef<HTMLDivElement>(null);

  // --- BAŞLANGIÇ AYARLARI ---
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const userDocRef = doc(db, "users", currentUser.uid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const data = userDocSnap.data();
          setUserProfile(data.profile as UserProfile);
          setMyList(data.myList || []);
          setWatchHistory(data.watchHistory || []);
        }
      } else {
        setUserProfile(null);
        setMyList([]);
        setWatchHistory([]);
      }
    });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      unsubscribe();
    };
  }, []);

  // --- API İŞLEMLERİ ---
  useEffect(() => {
    if (activeCategory === 'ai') {
      setMovies(aiMovies);
      return;
    }
    if (activeCategory === 'mylist') {
      setMovies(myList);
      return;
    }
    if (activeCategory === 'history') {
      setMovies(watchHistory);
      return;
    }

    setPage(1);

    if (query.trim().length === 0) {
      fetchContent(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, myList, watchHistory]);

  // Normal Arama Debounce
  useEffect(() => {
    if (activeCategory === 'ai') return;

    const delayDebounceFn = setTimeout(() => {
      if (query.trim().length > 0) {
        setPage(1);
        searchMovies(1);
      } else if (query.trim().length === 0 && activeCategory !== 'mylist' && activeCategory !== 'history') {
        fetchContent(1);
      }
    }, 500);
    return () => clearTimeout(delayDebounceFn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const fetchContent = async (pageNum: number) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const category = GENRES.find(c => c.id === activeCategory);
      if (!category) return;

      const url = category.url
        ? `https://api.themoviedb.org/3${category.url}?api_key=${DIRECT_API_KEY}&language=tr-TR&page=${pageNum}`
        : `https://api.themoviedb.org/3/discover/movie?api_key=${DIRECT_API_KEY}&with_genres=${activeCategory}&language=tr-TR&sort_by=popularity.desc&page=${pageNum}`;

      const res = await fetch(url);
      const data = await res.json();
      const results: Movie[] = data.results || [];

      if (pageNum === 1) {
        setMovies(results);
        if (activeCategory === 'trending' || !heroMovie) {
          const validBackdrops = results.filter(m => m.backdrop_path);
          if (validBackdrops.length > 0) {
            setHeroMovie(validBackdrops[Math.floor(Math.random() * Math.min(5, validBackdrops.length))]);
          }
        }
      } else {
        setMovies(prev => [...prev, ...results]);
      }
    } catch (error) {
      console.error("API Hatası:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const searchMovies = async (pageNum: number) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const res = await fetch(
        `https://api.themoviedb.org/3/search/multi?api_key=${DIRECT_API_KEY}&language=tr-TR&query=${encodeURIComponent(query)}&page=${pageNum}`
      );
      const data = await res.json();
      const results: Movie[] = (data.results || []).filter(
        (i: Movie) => i.media_type === 'movie' || i.media_type === 'tv'
      );

      if (pageNum === 1) {
        setMovies(results);
      } else {
        setMovies(prev => [...prev, ...results]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // --- AI İLE FILM/DIZI ARAMA (GEMINI + TMDB) ---
  const handleAiSearch = async (e?: FormEvent, customPrompt?: string) => {
    if (e) e.preventDefault();
    const promptText = (customPrompt ?? aiPrompt).trim();
    if (!promptText) return;

    if (!GEMINI_API_KEY) {
      setAiError('Gemini API anahtarı tanımlı değil. Proje ana dizinindeki .env dosyasına VITE_GEMINI_API_KEY ekleyin.');
      return;
    }

    setAiPrompt(promptText);
    setLastAiPrompt(promptText);
    setActiveCategory('ai');
    setQuery('');
    setIsMobileSearchOpen(false);
    setAiLoading(true);
    setAiError('');

    try {
      const systemPrompt = `Sen uzman bir sinema ve dizi öneri asistanısın. Kullanıcının isteğine en uygun 12 film veya dizi öner.
Sadece geçerli bir JSON dizisi döndür, ekstra açıklama ekleme.
Format:
[
  {
    "title": "TMDB'de kolayca bulunacak orijinal İngilizce veya yaygın film/dizi adı",
    "year": 2010,
    "media_type": "movie",
    "reason": "Bu isteğe neden uyduğunu anlatan en fazla 12 kelimelik çarpıcı Türkçe açıklama"
  }
]
media_type sadece "movie" veya "tv" olabilir.
Kullanıcı isteği: "${promptText}"`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.7
            }
          })
        }
      );

      if (!response.ok) {
        throw new Error(`Gemini API Hatası (${response.status})`);
      }

      const data = await response.json();
      const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('Yapay zekadan yanıt alınamadı.');

      const recommendations: AIRecommendation[] = JSON.parse(rawText);

      const tmdbResults = await Promise.all(
        recommendations.map(async (rec) => {
          try {
            const searchType = rec.media_type === 'tv' ? 'tv' : 'movie';
            const yearParam = rec.year
              ? searchType === 'tv'
                ? `&first_air_date_year=${rec.year}`
                : `&year=${rec.year}`
              : '';

            let tmdbRes = await fetch(
              `https://api.themoviedb.org/3/search/${searchType}?api_key=${DIRECT_API_KEY}&language=tr-TR&query=${encodeURIComponent(rec.title)}${yearParam}`
            );
            let tmdbData = await tmdbRes.json();

            if (!tmdbData.results || tmdbData.results.length === 0) {
              tmdbRes = await fetch(
                `https://api.themoviedb.org/3/search/multi?api_key=${DIRECT_API_KEY}&language=tr-TR&query=${encodeURIComponent(rec.title)}`
              );
              tmdbData = await tmdbRes.json();
            }

            const match: Movie | undefined = (tmdbData.results || []).find(
              (item: Movie) => !item.media_type || item.media_type === 'movie' || item.media_type === 'tv'
            );

            if (!match) return null;

            return {
              ...match,
              media_type: match.media_type || searchType,
              aiReason: rec.reason
            } as Movie;
          } catch {
            return null;
          }
        })
      );

      const uniqueMovies: Movie[] = [];
      const seenIds = new Set<number>();
      for (const item of tmdbResults) {
        if (item && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          uniqueMovies.push(item);
        }
      }

      setAiMovies(uniqueMovies);
      setMovies(uniqueMovies);

      if (uniqueMovies.length === 0) {
        setAiError('Bu açıklamaya uygun içerik bulunamadı. İsteğinizi biraz farklı ifade etmeyi deneyin.');
      }
    } catch (err) {
      console.error("AI Arama Hatası:", err);
      setAiError('Yapay zeka araması başarısız oldu. API anahtarınızı veya internet bağlantınızı kontrol edin.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);

    if (query.trim().length > 0) {
      searchMovies(nextPage);
    } else {
      fetchContent(nextPage);
    }
  };

  // --- FIREBASE AUTHENTICATION (KAYIT, GİRİŞ & GOOGLE) ---
  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setAuthError('');
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');

    if (formData.password !== formData.confirmPassword) {
      setAuthError('Şifreler eşleşmiyor.');
      setAuthLoading(false);
      return;
    }
    if (formData.password.length < 6) {
      setAuthError('Şifre en az 6 karakter olmalıdır.');
      setAuthLoading(false);
      return;
    }
    if (!captchaVerified) {
      setAuthError('Lütfen robot olmadığınızı doğrulayın.');
      setAuthLoading(false);
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      const createdUser = userCredential.user;

      await updateProfile(createdUser, {
        displayName: `${formData.name} ${formData.surname}`
      });

      const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.name + '+' + formData.surname)}&background=db0000&color=fff`;
      const newProfile: UserProfile = {
        uid: createdUser.uid,
        name: formData.name,
        surname: formData.surname,
        email: formData.email,
        avatar: avatarUrl
      };

      await setDoc(doc(db, "users", createdUser.uid), {
        profile: newProfile,
        myList: [],
        watchHistory: []
      });

      setUserProfile(newProfile);
      setShowAuthModal(false);
      resetForm();
    } catch (error: unknown) {
      const fbError = error as { code?: string; message?: string };
      console.error(fbError);
      if (fbError.code === 'auth/email-already-in-use') {
        setAuthError('Bu e-posta adresi zaten kullanımda.');
      } else {
        setAuthError('Kayıt olurken bir hata oluştu: ' + (fbError.message || ''));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');

    try {
      await signInWithEmailAndPassword(auth, formData.email, formData.password);
      setShowAuthModal(false);
      resetForm();
    } catch (error: unknown) {
      const fbError = error as { code?: string; message?: string };
      console.error(fbError);
      if (fbError.code === 'auth/invalid-credential') {
        setAuthError('E-posta veya şifre hatalı.');
      } else {
        setAuthError('Giriş başarısız: ' + (fbError.message || ''));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError('');

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const loggedInUser = result.user;

      const userDocRef = doc(db, "users", loggedInUser.uid);
      const userDocSnap = await getDoc(userDocRef);

      if (!userDocSnap.exists()) {
        const nameParts = (loggedInUser.displayName || 'CineAlp Kullanıcısı').trim().split(' ');
        const firstName = nameParts[0] || 'Kullanıcı';
        const lastName = nameParts.slice(1).join(' ') || '';

        const newProfile: UserProfile = {
          uid: loggedInUser.uid,
          name: firstName,
          surname: lastName,
          email: loggedInUser.email || '',
          avatar:
            loggedInUser.photoURL ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName + '+' + lastName)}&background=db0000&color=fff`
        };

        await setDoc(userDocRef, {
          profile: newProfile,
          myList: [],
          watchHistory: []
        });

        setUserProfile(newProfile);
        setMyList([]);
        setWatchHistory([]);
      } else {
        const data = userDocSnap.data();
        setUserProfile(data.profile as UserProfile);
        setMyList(data.myList || []);
        setWatchHistory(data.watchHistory || []);
      }

      setShowAuthModal(false);
      resetForm();
    } catch (error: unknown) {
      const fbError = error as { code?: string; message?: string };
      console.error("Google giriş hatası:", fbError);
      if (fbError.code === 'auth/popup-closed-by-user') {
        setAuthError('Google giriş penceresi kapatıldı.');
      } else if (fbError.code === 'auth/unauthorized-domain') {
        setAuthError('Bu domain Firebase yetkili domain listesine eklenmemiş.');
      } else {
        setAuthError('Google ile giriş başarısız: ' + (fbError.message || ''));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setShowProfileMenu(false);
      setActiveCategory('trending');
    } catch (error) {
      console.error("Çıkış hatası:", error);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', surname: '', email: '', password: '', confirmPassword: '' });
    setCaptchaVerified(false);
  };

  // --- LİSTE YÖNETİMİ (FIREBASE) ---
  const toggleMyList = async (movie: Movie, e?: MouseEvent) => {
    e?.stopPropagation();
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    const exists = myList.some(m => m.id === movie.id);
    // Firestore'a kaydederken aiReason gibi geçici alanları temizleyelim
    const { aiReason: _unused, ...cleanMovie } = movie;
    void _unused;

    const newList = exists
      ? myList.filter(m => m.id !== movie.id)
      : [cleanMovie, ...myList];

    setMyList(newList);

    const userDocRef = doc(db, "users", user.uid);
    try {
      await setDoc(userDocRef, { myList: newList }, { merge: true });
    } catch (err) {
      console.error("Liste güncellenemedi:", err);
    }
  };

  const addToHistory = async (movie: Movie) => {
    if (!user) return;

    const { aiReason: _unused, ...cleanMovie } = movie;
    void _unused;

    const filtered = watchHistory.filter(m => m.id !== movie.id);
    const newHistory = [cleanMovie, ...filtered];
    setWatchHistory(newHistory);

    const userDocRef = doc(db, "users", user.uid);
    try {
      await setDoc(userDocRef, { watchHistory: newHistory }, { merge: true });
    } catch (err) {
      console.error("Geçmiş kaydedilemedi:", err);
    }
  };

  // --- UI & OYNATICI YARDIMCILARI ---
  const isTvShow = (movie: Movie | null) => {
    if (!movie) return false;
    return movie.media_type === 'tv' || (!movie.media_type && !movie.title);
  };

  const handleMovieClick = (movie: Movie) => {
    setSelectedMovie(movie);
    setIsPlaying(false);
    setActiveServer('binge');
    setSeason(1);
    setEpisode(1);
  };

  const startVideo = () => {
    setIsPlaying(true);
    if (selectedMovie) {
      addToHistory(selectedMovie);
    }
  };

  const getVideoSource = (movie: Movie | null) => {
    if (!movie) return "";
    const isTv = isTvShow(movie);
    const id = movie.id;

    if (activeServer === 'binge') {
      return isTv
        ? `https://bingeapi.st/embed/tv/${id}/${season}/${episode}?color=dc2626`
        : `https://bingeapi.st/embed/movie/${id}?color=dc2626`;
    }

    if (activeServer === 'vidlink') {
      return isTv
        ? `https://vidlink.pro/tv/${id}/${season}/${episode}`
        : `https://vidlink.pro/movie/${id}`;
    }

    return isTv
      ? `https://vidsrc.xyz/embed/tv/${id}/${season}-${episode}`
      : `https://vidsrc.xyz/embed/movie/${id}`;
  };

  const getImage = (path?: string, size = 'original') => path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

  const getYear = (movie: Movie) => {
    return movie.release_date?.split('-')[0] || movie.first_air_date?.split('-')[0] || '';
  };

  const scrollCategories = (direction: 'left' | 'right') => {
    if (categoryScrollRef.current) {
      const { current } = categoryScrollRef;
      const scrollAmount = 300;
      current.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    }
  };

  const isInList = (movieId: number) => myList.some(m => m.id === movieId);

  const showHero = !query && heroMovie && activeCategory !== 'mylist' && activeCategory !== 'history' && activeCategory !== 'ai';

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans selection:bg-red-600 selection:text-white pb-10">

      {/* --- HEADER --- */}
      <header className={`fixed top-0 w-full z-[60] transition-all duration-300 flex flex-col ${scrolled || isMobileSearchOpen || activeCategory === 'ai' ? 'bg-[#141414]/95 backdrop-blur-xl shadow-lg shadow-black/50' : 'bg-gradient-to-b from-black via-black/80 to-transparent'}`}>
        <div className="px-4 md:px-10 h-16 flex items-center justify-between">

          {/* LOGO */}
          <div
            className="flex flex-col cursor-pointer select-none"
            onClick={() => { setActiveCategory('trending'); setQuery(''); setIsMobileSearchOpen(false); }}
          >
            <div className="text-2xl md:text-3xl font-black text-red-600 tracking-tighter flex items-center gap-1 hover:scale-105 transition">
              CINE<span className="text-white">ALP</span>
            </div>
          </div>

          {/* SAĞ TARAF */}
          <div className="flex gap-2.5 md:gap-4 items-center">

            {/* AI ARAMA BUTONU */}
            <button
              onClick={() => {
                setActiveCategory(activeCategory === 'ai' ? 'trending' : 'ai');
                setQuery('');
                setIsMobileSearchOpen(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs md:text-sm font-bold transition border ${
                activeCategory === 'ai'
                  ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-transparent shadow-lg shadow-red-600/30'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
              }`}
            >
              <Sparkles size={15} className={activeCategory === 'ai' ? 'animate-pulse' : 'text-amber-400'} />
              <span>AI Ara</span>
            </button>

            {/* MOBİL ARAMA İKONU */}
            <button
              onClick={() => setIsMobileSearchOpen(!isMobileSearchOpen)}
              className="md:hidden text-white hover:text-red-500 transition p-1"
            >
              {isMobileSearchOpen ? <X size={22} /> : <Search size={22} />}
            </button>

            {/* MASAÜSTÜ ARAMA */}
            <div className={`hidden md:flex items-center bg-black/40 border ${query ? 'border-red-600' : 'border-white/20'} rounded-full px-3 py-1.5 transition-all duration-300 focus-within:border-red-600 w-64 backdrop-blur-sm`}>
              <Search className="text-gray-400 w-4 h-4" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  if (activeCategory === 'ai') setActiveCategory('trending');
                  setQuery(e.target.value);
                }}
                placeholder="İçerik ara..."
                className="bg-transparent border-none outline-none text-sm text-white placeholder-gray-500 ml-2 w-full"
              />
              {query && <button onClick={() => setQuery('')}><X className="text-gray-400 w-4 h-4" /></button>}
            </div>

            {/* Profil */}
            {user && userProfile ? (
              <div className="relative">
                <div onClick={() => setShowProfileMenu(!showProfileMenu)} className="flex items-center gap-2 cursor-pointer hover:bg-white/10 p-1.5 rounded-full transition">
                  <img src={userProfile.avatar} alt="Profile" className="w-8 h-8 rounded object-cover" referrerPolicy="no-referrer" />
                  <span className="text-sm font-medium hidden md:block">{userProfile.name}</span>
                </div>
                {showProfileMenu && (
                  <div className="absolute right-0 top-12 w-48 bg-[#181818] border border-gray-700 rounded-lg shadow-xl py-2 animate-in fade-in zoom-in-95 duration-200">
                    <div className="px-4 py-2 border-b border-gray-700 mb-2">
                      <p className="text-xs text-gray-400">Hoşgeldin,</p>
                      <p className="font-bold truncate">{userProfile.name} {userProfile.surname}</p>
                    </div>
                    <button onClick={() => { setActiveCategory('mylist'); setShowProfileMenu(false); setIsMobileSearchOpen(false); }} className="w-full text-left px-4 py-2 hover:bg-gray-700 flex items-center gap-2 text-sm"><Heart size={16} /> Listem ({myList.length})</button>
                    <button onClick={() => { setActiveCategory('history'); setShowProfileMenu(false); setIsMobileSearchOpen(false); }} className="w-full text-left px-4 py-2 hover:bg-gray-700 flex items-center gap-2 text-sm"><History size={16} /> Geçmiş</button>
                    <div className="border-t border-gray-700 my-1"></div>
                    <button onClick={handleLogout} className="w-full text-left px-4 py-2 hover:bg-red-900/30 text-red-500 flex items-center gap-2 text-sm"><LogOut size={16} /> Çıkış Yap</button>
                  </div>
                )}
              </div>
            ) : (
              <button onClick={() => { setShowAuthModal(true); setAuthMode('login'); setAuthError(''); }} className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded text-xs md:text-sm font-bold transition">Giriş Yap</button>
            )}
          </div>
        </div>

        {/* --- MOBİL ARAMA INPUTU --- */}
        {isMobileSearchOpen && (
          <div className="md:hidden px-4 pb-4 animate-in slide-in-from-top-2 fade-in duration-200">
            <div className="flex items-center bg-gray-800 border border-gray-700 rounded-lg px-3 py-2">
              <Search className="text-gray-400 w-5 h-5" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  if (activeCategory === 'ai') setActiveCategory('trending');
                  setQuery(e.target.value);
                }}
                placeholder="CineAlp'te ara..."
                className="bg-transparent border-none outline-none text-white placeholder-gray-500 ml-2 w-full"
                autoFocus
              />
              {query && <button onClick={() => setQuery('')}><X className="text-gray-400 w-5 h-5" /></button>}
            </div>
          </div>
        )}

        {/* Kategoriler */}
        {!query && (
          <div className="relative px-4 md:px-10 pb-3 group w-full border-b border-white/5">
            <div className="flex items-center">
              <button onClick={() => scrollCategories('left')} className="absolute left-0 z-20 bg-gradient-to-r from-[#141414] to-transparent px-4 h-full hidden md:flex items-center opacity-0 group-hover:opacity-100 transition"><ChevronLeft size={24} /></button>
              <div ref={categoryScrollRef} className="flex gap-3 overflow-x-auto scrollbar-hide scroll-smooth w-full pr-4 md:pr-0">
                <button
                  onClick={() => setActiveCategory('ai')}
                  className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs md:text-sm font-bold transition-all duration-200 border flex items-center gap-1.5 ${
                    activeCategory === 'ai'
                      ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-transparent shadow-md'
                      : 'bg-white/10 text-amber-300 border-amber-500/30 hover:bg-white/20'
                  }`}
                >
                  <Sparkles size={14} /> AI Öneri
                </button>
                {GENRES.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs md:text-sm font-medium transition-all duration-200 border ${
                      activeCategory === cat.id
                        ? 'bg-white text-black border-white font-bold shadow-md'
                        : 'bg-white/10 text-gray-300 border-transparent hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
                {user && (
                  <>
                    <button onClick={() => setActiveCategory('mylist')} className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs md:text-sm font-medium border flex items-center gap-1 ${activeCategory === 'mylist' ? 'bg-white text-black' : 'bg-white/10 text-gray-300 border-transparent'}`}>Listem</button>
                    <button onClick={() => setActiveCategory('history')} className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs md:text-sm font-medium border flex items-center gap-1 ${activeCategory === 'history' ? 'bg-white text-black' : 'bg-white/10 text-gray-300 border-transparent'}`}>Geçmiş</button>
                  </>
                )}
              </div>
              <button onClick={() => scrollCategories('right')} className="absolute right-0 z-20 bg-gradient-to-l from-[#141414] to-transparent px-4 h-full hidden md:flex items-center opacity-0 group-hover:opacity-100 transition"><ChevronRight size={24} /></button>
            </div>
          </div>
        )}
      </header>

      {/* --- AUTH MODAL --- */}
      {showAuthModal && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-black border border-white/10 rounded-lg w-full max-w-md relative shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 pb-2">
              <button onClick={() => setShowAuthModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white transition"><X /></button>
              <h2 className="text-3xl font-bold mb-1">{authMode === 'login' ? 'Oturum Aç' : 'Kayıt Ol'}</h2>
              {authError && (
                <div className="bg-red-500/10 border border-red-500 text-red-500 text-xs p-3 rounded mt-4 flex items-center gap-2">
                  <Info size={16} className="shrink-0" /> <span>{authError}</span>
                </div>
              )}
            </div>

            <div className="p-6 pt-2 overflow-y-auto custom-scrollbar">
              {/* GOOGLE İLE GİRİŞ */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading}
                className="w-full bg-white text-black hover:bg-gray-200 disabled:opacity-60 font-bold py-3 rounded transition flex items-center justify-center gap-3 text-sm"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Google ile Devam Et
              </button>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-800"></div></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-black px-3 text-gray-500">veya e-posta ile</span></div>
              </div>

              <form onSubmit={authMode === 'login' ? handleLogin : handleRegister} className="space-y-4">
                {authMode === 'register' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <input type="text" name="name" required placeholder="Adınız" value={formData.name} onChange={handleInputChange} className="w-full bg-[#333] rounded px-4 py-3 text-white placeholder-gray-400 focus:bg-[#444] outline-none border border-transparent focus:border-white/20 transition text-sm" />
                    </div>
                    <div>
                      <input type="text" name="surname" required placeholder="Soyadınız" value={formData.surname} onChange={handleInputChange} className="w-full bg-[#333] rounded px-4 py-3 text-white placeholder-gray-400 focus:bg-[#444] outline-none border border-transparent focus:border-white/20 transition text-sm" />
                    </div>
                  </div>
                )}
                <div>
                  <input type="email" name="email" required placeholder="E-posta adresi" value={formData.email} onChange={handleInputChange} className="w-full bg-[#333] rounded px-4 py-3 text-white placeholder-gray-400 focus:bg-[#444] outline-none border border-transparent focus:border-white/20 transition text-sm" />
                </div>
                <div className="relative">
                  <input type={showPassword ? "text" : "password"} name="password" required placeholder="Parola" value={formData.password} onChange={handleInputChange} className="w-full bg-[#333] rounded px-4 py-3 text-white placeholder-gray-400 focus:bg-[#444] outline-none border border-transparent focus:border-white/20 transition text-sm pr-10" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-gray-400 hover:text-white">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {authMode === 'register' && (
                  <div className="relative">
                    <input type={showPassword ? "text" : "password"} name="confirmPassword" required placeholder="Parolayı Doğrula" value={formData.confirmPassword} onChange={handleInputChange} className={`w-full bg-[#333] rounded px-4 py-3 text-white placeholder-gray-400 focus:bg-[#444] outline-none border transition text-sm ${formData.confirmPassword && formData.password !== formData.confirmPassword ? 'border-red-500' : 'border-transparent focus:border-white/20'}`} />
                  </div>
                )}
                {authMode === 'register' && (
                  <div onClick={() => setCaptchaVerified(!captchaVerified)} className="bg-[#f9f9f9] border border-[#d3d3d3] rounded p-2 flex items-center gap-3 cursor-pointer w-fit pr-8 select-none">
                    <div className={`w-6 h-6 border-2 rounded-sm flex items-center justify-center transition ${captchaVerified ? 'border-transparent' : 'border-[#c1c1c1] bg-white'}`}>
                      {captchaVerified && <CheckSquare className="text-green-600 w-7 h-7" />}
                    </div>
                    <span className="text-[#222] text-sm font-medium">Ben robot değilim</span>
                    <div className="flex flex-col items-center ml-4">
                      <img src="https://www.gstatic.com/recaptcha/api2/logo_48.png" className="w-5 h-5 opacity-60" alt="captcha" />
                      <span className="text-[8px] text-[#555]">reCAPTCHA</span>
                    </div>
                  </div>
                )}
                <button type="submit" disabled={authLoading} className="w-full bg-red-600 hover:bg-red-700 disabled:bg-red-900 disabled:cursor-not-allowed text-white font-bold py-3 rounded mt-2 transition flex justify-center items-center gap-2">
                  {authLoading && <Loader2 className="animate-spin" size={20} />}
                  {authMode === 'login' ? 'Oturum Aç' : 'Kayıt Ol'}
                </button>
              </form>

              <div className="mt-6 text-gray-400 text-sm text-center">
                {authMode === 'login' ? (
                  <>CineAlp'e yeni misiniz? <button onClick={() => { setAuthMode('register'); setAuthError(''); }} className="text-white hover:underline ml-1 font-medium">Şimdi kaydolun.</button></>
                ) : (
                  <>Zaten üye misiniz? <button onClick={() => { setAuthMode('login'); setAuthError(''); }} className="text-white hover:underline ml-1 font-medium">Oturum açın.</button></>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- HERO SECTION --- */}
      {showHero && (
        <div className="relative h-[70vh] md:h-[85vh] w-full animate-in fade-in duration-700">
          <div className="absolute inset-0">
            <img src={getImage(heroMovie.backdrop_path, 'original') || ''} alt="Hero" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/30 to-transparent"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/10 to-transparent"></div>
          </div>

          <div className="absolute bottom-[25%] left-4 md:left-10 max-w-3xl space-y-5 z-10">
            <h1 className="text-4xl md:text-7xl font-black drop-shadow-2xl leading-none tracking-tight">{heroMovie.title || heroMovie.name}</h1>
            <p className="text-sm md:text-xl text-gray-100 drop-shadow-lg line-clamp-3 font-medium">{heroMovie.overview}</p>
            <div className="flex items-center gap-3 pt-2">
              <button onClick={() => handleMovieClick(heroMovie)} className="bg-white text-black px-8 py-3 rounded-lg hover:bg-gray-200 transition flex items-center gap-2 font-bold text-lg shadow-lg">
                <Play fill="currentColor" size={24} /> Oynat
              </button>
              <button onClick={(e) => toggleMyList(heroMovie, e)} className="bg-gray-600/60 text-white px-6 py-3 rounded-lg hover:bg-gray-600/40 backdrop-blur-md transition flex items-center gap-2 font-bold text-lg border border-white/10">
                {isInList(heroMovie.id) ? <Check size={24} /> : <Plus size={24} />} Listem
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- ANA İÇERİK --- */}
      <div className={`px-4 md:px-10 min-h-screen transition-all duration-500 ${showHero ? '-mt-24 relative z-20' : 'pt-36'}`}>

        {/* AI ARAMA PANELİ */}
        {activeCategory === 'ai' && !query && (
          <div className="mb-10 bg-gradient-to-br from-[#1f1616] via-[#181818] to-[#1a1625] border border-white/10 rounded-2xl p-5 md:p-8 shadow-2xl">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="p-2 rounded-lg bg-gradient-to-r from-red-600 to-amber-500">
                <Sparkles size={20} className="text-white" />
              </div>
              <h2 className="text-xl md:text-2xl font-black tracking-tight">CineAlp AI Film Asistanı</h2>
            </div>
            <p className="text-gray-400 text-xs md:text-sm mb-5">
              Ruh halini, sevdiğin bir filmi veya aradığın sahne tarzını doğal dille yaz; yapay zeka en uygun filmleri ve dizileri getirsin.
            </p>

            <form onSubmit={(e) => handleAiSearch(e)} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Örn: Zindan Adası gibi ters köşe bir film izlemek istiyorum..."
                className="flex-grow bg-black/50 border border-white/15 focus:border-amber-500 rounded-xl px-4 py-3.5 text-sm md:text-base text-white placeholder-gray-500 outline-none transition"
              />
              <button
                type="submit"
                disabled={aiLoading || !aiPrompt.trim()}
                className="bg-gradient-to-r from-red-600 to-amber-500 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold px-6 py-3.5 rounded-xl transition flex items-center justify-center gap-2 shrink-0"
              >
                {aiLoading ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
                {aiLoading ? 'Öneriliyor...' : 'AI ile Bul'}
              </button>
            </form>

            {/* Örnek İstemler */}
            <div className="flex flex-wrap gap-2 mt-4">
              {AI_EXAMPLES.map((example, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={aiLoading}
                  onClick={() => handleAiSearch(undefined, example)}
                  className="text-xs bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white border border-white/10 px-3 py-1.5 rounded-full transition text-left"
                >
                  ✨ {example}
                </button>
              ))}
            </div>

            {aiError && (
              <div className="mt-4 bg-red-500/10 border border-red-500/50 text-red-400 text-xs md:text-sm p-3 rounded-lg flex items-center gap-2">
                <Info size={16} className="shrink-0" /> {aiError}
              </div>
            )}
          </div>
        )}

        {/* Başlıklar */}
        {query && <div className="flex items-center gap-2 mb-6 text-gray-400"><Search size={20} className="text-red-500" /><span className="text-white font-bold text-2xl">"{query}"</span> sonuçları</div>}
        {activeCategory === 'ai' && !query && lastAiPrompt && aiMovies.length > 0 && !aiLoading && (
          <div className="flex items-center gap-2 mb-6 text-gray-400">
            <Sparkles size={20} className="text-amber-400 shrink-0" />
            <span className="text-white font-bold text-lg md:text-xl">"{lastAiPrompt}"</span>
            <span className="text-sm">için AI önerileri</span>
          </div>
        )}
        {activeCategory === 'mylist' && <div className="flex items-center gap-2 mb-6 text-gray-400"><Heart size={20} className="text-red-500" /><span className="text-white font-bold text-2xl">Listem</span></div>}
        {activeCategory === 'history' && <div className="flex items-center gap-2 mb-6 text-gray-400"><History size={20} className="text-red-500" /><span className="text-white font-bold text-2xl">İzleme Geçmişi</span></div>}

        {loading || aiLoading ? (
          <div>
            {aiLoading && (
              <div className="flex items-center justify-center gap-3 mb-8 text-amber-400 text-sm font-medium">
                <Loader2 className="animate-spin" size={20} />
                <span>Yapay zeka isteğini analiz edip en uygun filmleri seçiyor...</span>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 animate-pulse">
              {[...Array(12)].map((_, i) => <div key={i} className="aspect-[2/3] bg-gray-800 rounded-lg"></div>)}
            </div>
          </div>
        ) : (
          <>
            {movies.length === 0 ? (
              <div className="text-center py-20 text-gray-500 flex flex-col items-center gap-4">
                {activeCategory === 'ai' ? <Sparkles size={56} className="opacity-20 text-amber-400" /> : <Film size={64} className="opacity-20" />}
                <p className="text-xl md:text-2xl font-light">
                  {activeCategory === 'ai' ? 'Yukarıya ne izlemek istediğini yaz, hemen bulalım.' : 'Burada henüz bir içerik yok.'}
                </p>
                {activeCategory === 'mylist' && <p className="text-sm">Filmleri beğenerek listenize ekleyebilirsiniz.</p>}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-10">
                  {movies.map((movie) => (
                    <div key={movie.id} onClick={() => handleMovieClick(movie)} className="group cursor-pointer flex flex-col gap-2 relative">
                      <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-gray-800 transition-all duration-300 group-hover:scale-105 group-hover:shadow-2xl group-hover:z-30">
                        <img src={movie.poster_path ? getImage(movie.poster_path, 'w500') || '' : "https://via.placeholder.com/500x750?text=No+Poster"} alt={movie.title || movie.name} className="w-full h-full object-cover" loading="lazy" />

                        {/* Yıl Etiketi */}
                        {getYear(movie) && (
                          <div className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-lg z-20">
                            {getYear(movie)}
                          </div>
                        )}

                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3 backdrop-blur-[2px]">
                          <div className="bg-white p-3 rounded-full shadow-lg transform scale-0 group-hover:scale-100 transition duration-300 hover:bg-gray-200">
                            <Play fill="black" size={24} className="text-black ml-1" />
                          </div>
                          <div className="flex gap-2">
                            <button onClick={(e) => toggleMyList(movie, e)} className="p-2 rounded-full border-2 border-gray-400 hover:border-white hover:bg-white/20 transition text-white" title="Listeme Ekle">
                              {isInList(movie.id) ? <Check size={16} /> : <Plus size={16} />}
                            </button>
                          </div>
                        </div>
                        {movie.vote_average !== undefined && movie.vote_average > 0 && (
                          <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-1.5 py-0.5 rounded text-[10px] font-bold text-green-400 border border-green-500/30">
                            {movie.vote_average.toFixed(1)}
                          </div>
                        )}
                      </div>
                      <div className="px-1 mt-1">
                        <h3 className="text-sm font-medium text-gray-200 truncate group-hover:text-red-500 transition-colors">{movie.title || movie.name}</h3>
                        {movie.aiReason && (
                          <p className="text-[11px] text-amber-300/90 mt-1 line-clamp-2 leading-snug">
                            ✨ {movie.aiReason}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* DAHA FAZLA GÖSTER BUTONU */}
                {activeCategory !== 'mylist' && activeCategory !== 'history' && activeCategory !== 'ai' && (
                  <div className="w-full flex justify-center py-10">
                    <button
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      className="bg-gray-800 hover:bg-gray-700 text-white px-8 py-3 rounded-full font-bold transition flex items-center gap-2 disabled:opacity-50"
                    >
                      {loadingMore ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} />}
                      {loadingMore ? 'Yükleniyor...' : 'Daha Fazla Göster'}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* --- DETAY MODALI --- */}
      {selectedMovie && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="bg-[#181818] w-full max-w-6xl h-[90vh] rounded-xl overflow-hidden shadow-2xl relative flex flex-col ring-1 ring-white/10">
            <button onClick={() => setSelectedMovie(null)} className="absolute top-3 right-3 z-50 bg-black/60 text-white p-2 rounded-full hover:bg-red-600 hover:text-white transition backdrop-blur-md group"><X size={22} className="group-hover:rotate-90 transition duration-300" /></button>

            {isPlaying ? (
              <div className="w-full h-full bg-black flex flex-col">
                {/* KAYNAK & SEZON/BÖLÜM ÇUBUĞU */}
                <div className="bg-[#141414] border-b border-white/10 px-4 py-2.5 pr-16 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-gray-400">Kaynak:</span>
                    <button
                      onClick={() => setActiveServer('binge')}
                      className={`px-3 py-1 rounded text-xs font-bold transition ${activeServer === 'binge' ? 'bg-red-600 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                    >
                      BingeAPI
                    </button>
                    <button
                      onClick={() => setActiveServer('vidlink')}
                      className={`px-3 py-1 rounded text-xs font-bold transition ${activeServer === 'vidlink' ? 'bg-red-600 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                    >
                      VidLink
                    </button>
                    <button
                      onClick={() => setActiveServer('vidsrc')}
                      className={`px-3 py-1 rounded text-xs font-bold transition ${activeServer === 'vidsrc' ? 'bg-red-600 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                    >
                      Yedek
                    </button>
                  </div>

                  {/* Sadece Diziler İçin Sezon/Bölüm Seçici */}
                  {isTvShow(selectedMovie) && (
                    <div className="flex items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5 text-gray-400">
                        Sezon:
                        <input
                          type="number"
                          min={1}
                          value={season}
                          onChange={(e) => setSeason(Math.max(1, Number(e.target.value) || 1))}
                          className="w-14 bg-[#222] border border-white/10 rounded px-2 py-1 text-white text-center outline-none focus:border-red-600"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-gray-400">
                        Bölüm:
                        <input
                          type="number"
                          min={1}
                          value={episode}
                          onChange={(e) => setEpisode(Math.max(1, Number(e.target.value) || 1))}
                          className="w-14 bg-[#222] border border-white/10 rounded px-2 py-1 text-white text-center outline-none focus:border-red-600"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* VİDEO OYNATICI */}
                <iframe
                  key={getVideoSource(selectedMovie)}
                  src={getVideoSource(selectedMovie)}
                  className="w-full flex-grow"
                  allowFullScreen
                  allow="autoplay; encrypted-media"
                  title="Player"
                ></iframe>
              </div>
            ) : (
              <div className="flex flex-col h-full overflow-y-auto custom-scrollbar">
                <div className="relative h-[55vh] shrink-0 w-full">
                  <img src={getImage(selectedMovie.backdrop_path || selectedMovie.poster_path, 'original') || ''} className="w-full h-full object-cover" alt="cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-transparent to-transparent"></div>

                  <div className="absolute bottom-0 left-0 p-6 md:p-12 w-full z-10 flex flex-col gap-4">
                    <h2 className="text-4xl md:text-6xl font-black text-white drop-shadow-2xl leading-none tracking-tight">{selectedMovie.title || selectedMovie.name}</h2>
                    <div className="flex items-center gap-4 mt-2">
                      <button onClick={startVideo} className="bg-red-600 text-white px-8 py-3 rounded-lg font-bold hover:bg-red-700 hover:scale-105 transition transform flex items-center gap-3 shadow-xl shadow-red-900/40 text-lg">
                        <Play fill="currentColor" size={24} /> HEMEN İZLE
                      </button>
                      <button onClick={(e) => toggleMyList(selectedMovie, e)} className="bg-white/10 backdrop-blur-md border border-white/20 text-white px-4 py-3 rounded-lg font-bold hover:bg-white/20 transition flex items-center gap-2">
                        {isInList(selectedMovie.id) ? <Check size={24} /> : <Plus size={24} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-6 md:p-12 grid md:grid-cols-[2fr_1fr] gap-10 bg-[#181818] flex-grow">
                  <div>
                    {selectedMovie.aiReason && (
                      <div className="mb-5 bg-amber-500/10 border border-amber-500/30 text-amber-200 px-4 py-3 rounded-xl text-sm flex items-start gap-2.5">
                        <Sparkles size={18} className="text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-amber-400 block text-xs uppercase mb-0.5">AI Öneri Sebebi</span>
                          {selectedMovie.aiReason}
                        </div>
                      </div>
                    )}
                    <h3 className="text-xl font-bold text-white mb-3 flex items-center gap-2"><Info size={20} className="text-red-500" /> Özet</h3>
                    <p className="text-gray-300 leading-relaxed text-lg font-light">{selectedMovie.overview || "Özet bulunamadı."}</p>
                  </div>
                  <div className="space-y-4 bg-[#202020] p-6 rounded-xl h-fit border border-white/5">
                    <div className="flex justify-between items-center border-b border-gray-700 pb-3"><span className="text-gray-400 text-sm">Yıl</span><span className="text-white font-medium">{selectedMovie.release_date?.split('-')[0] || selectedMovie.first_air_date?.split('-')[0]}</span></div>
                    <div className="flex justify-between items-center border-b border-gray-700 pb-3"><span className="text-gray-400 text-sm">Dil</span><span className="uppercase text-white font-medium bg-white/10 px-2 py-0.5 rounded text-xs">{selectedMovie.original_language}</span></div>
                    <div className="flex justify-between items-center"><span className="text-gray-400 text-sm">Puan</span><span className="text-green-400 font-bold">{selectedMovie.vote_average?.toFixed(1)}</span></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- FOOTER --- */}
      <footer className="py-8 text-center text-gray-500 text-xs mt-12 border-t border-gray-800 bg-[#141414]">
        <p>&copy; 2026 <span className="text-red-600 font-bold">cinealp</span>. Tüm hakları saklıdır.</p>
        <p className="mt-2 flex items-center justify-center gap-2">Geliştirici: <span className="text-white font-medium border border-gray-700 px-2 py-0.5 rounded bg-gray-800">Alperen Ceylan</span></p>
      </footer>
    </div>
  );
}